import { readFile, mkdir } from 'node:fs/promises';
import { createRequire, isBuiltin } from 'node:module';
import path from 'node:path';
import ts from 'typescript';
import { UiError } from './errors';
import { Registry } from './registry';
import { Workspace, type Artifact } from './workspace';
import type { Diagnostic } from './types';
import type { Theme } from './theme';

/** Resolve reexports from the umbrella's location, including nested installations. */
export async function installedPackages(directory: string, packages: string[]) {
  const consumer = createRequire(path.join(directory, 'package.json'));
  const resolve = async (name: string, from = consumer) => {
    try {
      const entry = from.resolve(name);
      let folder = path.dirname(entry);
      for (;;) {
        try {
          const manifest = JSON.parse(await readFile(path.join(folder, 'package.json'), 'utf8'));
          if (manifest.name === name) return { name, version: String(manifest.version), directory: folder, entry };
        } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
        const parent = path.dirname(folder);
        if (parent === folder) return undefined;
        folder = parent;
      }
    } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'MODULE_NOT_FOUND') throw error; return undefined; }
  };
  const umbrella = await resolve('@sq-ui/ng-sq-ui');
  const from = umbrella ? createRequire(umbrella.entry) : consumer;
  return (await Promise.all(packages.map(name => resolve(name, from)))).filter((item): item is NonNullable<typeof item> => !!item);
}

export class Artifacts {
  constructor(readonly workspace: Workspace, readonly registry: Registry) {}

  async closure(seeds: string[]) {
    const files = new Set<string>();
    const diagnostics: Diagnostic[] = [];
    const queue = [...seeds];
    const configurations = new Map<string, ts.CompilerOptions>();
    const packages = new Map<string, Set<string>>();
    const declaredPackages = async (source: string) => {
      let folder = path.dirname(await this.workspace.resolve(source));
      for (;;) {
        const filename = path.join(folder, 'package.json');
        if (packages.has(filename)) return packages.get(filename)!;
        try {
          const manifest = JSON.parse(await readFile(filename, 'utf8'));
          const names = new Set<string>(Object.keys({ ...manifest.dependencies, ...manifest.devDependencies, ...manifest.peerDependencies, ...manifest.optionalDependencies }));
          packages.set(filename, names); return names;
        } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
        if (folder === this.workspace.root) return new Set<string>();
        folder = path.dirname(folder);
      }
    };
    const compilerOptions = async (source: string) => {
      let folder = path.dirname(await this.workspace.resolve(source));
      for (;;) {
        const config = path.join(folder, 'tsconfig.json');
        if (configurations.has(config)) return configurations.get(config)!;
        try {
          const parsed = ts.parseConfigFileTextToJson(config, await readFile(config, 'utf8'));
          if (parsed.error) throw new UiError('INVALID_TYPESCRIPT_CONFIG', `Cannot read TypeScript path aliases from ${config}`);
          const json = parsed.config;
          const options = ts.parseJsonConfigFileContent(json, ts.sys, folder).options;
          configurations.set(config, options);
          return options;
        } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
        if (folder === this.workspace.root) return {};
        folder = path.dirname(folder);
      }
    };
    const resolveImport = async (source: string, reference: string, sass = false) => {
      if (!reference.startsWith('.')) {
        if (!sass) {
          const options = await compilerOptions(source);
          const resolved = ts.resolveModuleName(reference, path.join(this.workspace.root, source), options, ts.sys).resolvedModule;
          if (resolved && !resolved.isExternalLibraryImport) {
            const file = path.relative(this.workspace.root, resolved.resolvedFileName).replaceAll('\\', '/');
            await this.workspace.resolve(file); queue.push(file);
          } else if (Object.keys(options.paths ?? {}).some(pattern => pattern.includes('*') ? reference.startsWith(pattern.split('*')[0]) && reference.endsWith(pattern.split('*')[1]) : reference === pattern)) diagnostics.push({ code: 'MISSING_LOCAL_IMPORT', severity: 'error', file: source, message: `Cannot resolve configured TypeScript path alias ${reference}` });
          else if (!resolved && !isBuiltin(reference)) {
            const name = reference.split('/').slice(0, reference.startsWith('@') ? 2 : 1).join('/');
            if (!(await declaredPackages(source)).has(name)) diagnostics.push({ code: 'UNRESOLVED_IMPORT', severity: 'error', file: source, message: `Cannot resolve ${reference}. Declare the external package or expose its local path mapping in the source tsconfig.json before export.` });
          }
        }
        return;
      }
      const base = path.posix.normalize(path.posix.join(path.posix.dirname(source), reference));
      // resolve() checks workspace containment and every path segment for symlinks.
      await this.workspace.resolve(base);
      const candidates = [base, base.replace(/\.m?js$/, '.ts'), ...['.ts', '.tsx', '.js', '.json', '.scss', '.sass', '.css'].map(ext => base + ext), `${base}/index.ts`];
      if (sass) {
        const partial = path.posix.join(path.posix.dirname(base), '_' + path.posix.basename(base));
        candidates.push(partial, partial + '.scss', partial + '.sass', `${base}/_index.scss`);
      }
      for (const candidate of candidates) if (await this.workspace.hash(candidate)) { queue.push(candidate); return; }
      diagnostics.push({ code: 'MISSING_LOCAL_IMPORT', severity: 'error', file: source, message: `Cannot resolve local dependency ${reference} from ${source}` });
    };
    while (queue.length) {
      const file = queue.shift()!;
      if (files.has(file)) continue;
      if (!await this.workspace.hash(file)) { diagnostics.push({ code: 'MISSING_ARTIFACT_FILE', severity: 'error', file, message: `Artifact file is missing: ${file}` }); continue; }
      files.add(file);
      if (!/\.(?:[cm]?[jt]sx?|s[ac]ss|css)$/.test(file)) continue;
      const source = await readFile(await this.workspace.resolve(file), 'utf8');
      if (/\.(?:s[ac]ss|css)$/.test(file)) {
        for (const match of source.matchAll(/@(?:use|forward|import)\s+['"]([^'"]+)['"]|url\(\s*['"]?(\.[^'"\s)]+)['"]?\s*\)/g)) await resolveImport(file, match[1] ?? match[2], true);
        continue;
      }
      const syntax = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
      const references: string[] = [];
      const visit = (node: ts.Node) => {
        if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) references.push(node.moduleSpecifier.text);
        if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.getText(syntax) === 'require') && node.arguments[0]) {
          if (ts.isStringLiteral(node.arguments[0])) references.push(node.arguments[0].text);
          else diagnostics.push({ code: 'DYNAMIC_IMPORT_UNSUPPORTED', severity: 'error', file, message: 'Artifact dependency discovery requires literal dynamic import/require paths.' });
        }
        if (ts.isNewExpression(node) && node.expression.getText(syntax) === 'URL' && node.arguments?.[0] && ts.isStringLiteral(node.arguments[0]) && node.arguments[0].text.startsWith('.')) references.push(node.arguments[0].text);
        if (ts.isPropertyAssignment(node) && ['templateUrl', 'styleUrl', 'styleUrls'].includes(ts.isIdentifier(node.name) || ts.isStringLiteral(node.name) ? node.name.text : node.name.getText(syntax))) {
          const values = ts.isArrayLiteralExpression(node.initializer) ? node.initializer.elements : [node.initializer];
          for (const value of values) {
            if (ts.isStringLiteral(value)) references.push(value.text.startsWith('.') ? value.text : './' + value.text);
            else diagnostics.push({ code: 'DYNAMIC_RESOURCE_UNSUPPORTED', severity: 'error', file, message: 'Artifact dependency discovery requires literal template/style resource paths.' });
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(syntax);
      for (const reference of references) await resolveImport(file, reference);
    }
    return { files: [...files].sort(), diagnostics };
  }

  async inspect(artifactId: string) {
    const artifact = await this.workspace.load<Artifact>('artifacts', artifactId);
    const closure = await this.closure(Object.keys(artifact.fileHashes));
    const diagnostics = [...closure.diagnostics];
    for (const [file, expected] of Object.entries(artifact.fileHashes)) {
      const actual = await this.workspace.hash(file);
      if (actual && actual !== expected) diagnostics.push({ code: 'ARTIFACT_FILE_DRIFT', severity: 'error', file, message: `File differs from the accepted artifact hash: ${file}` });
    }
    const untracked = closure.files.filter(file => !(file in artifact.fileHashes));
    for (const file of untracked) diagnostics.push({ code: 'UNTRACKED_LOCAL_IMPORT', severity: 'error', file, message: `Local dependency is absent from the artifact manifest: ${file}` });
    const directory = artifact.spec.output.mode === 'existing-project' ? this.workspace.root : await this.workspace.resolve(artifact.directory);
    const versions = await installedPackages(directory, [...new Set(['@sq-ui/ng-sq-ui', ...(await this.registry.get(artifact.spec.target.sqUiVersion)).modules.map(module => module.package).filter(name => !name.endsWith('/temporal'))])]);
    const installed = versions.find(item => item.name === '@sq-ui/ng-sq-ui')?.version;
    if (installed && installed !== artifact.spec.target.sqUiVersion) diagnostics.push({ code: 'ARTIFACT_VERSION_DRIFT', severity: 'error', message: `Artifact targets ${artifact.spec.target.sqUiVersion ?? 'an unpinned version'}; installed umbrella resolves to ${installed}` });
    const snapshot = await this.registry.get(artifact.spec.target.sqUiVersion);
    for (const item of versions) {
      const expected = snapshot.modules.find(module => module.package === item.name)?.version;
      if (expected && expected !== item.version) diagnostics.push({ code: 'PACKAGE_VERSION_DRIFT', severity: 'error', message: `${item.name} resolves to ${item.version}; the snapshot records ${expected} (${item.directory})` });
    }
    if (!versions.length && artifact.spec.mode !== 'theme') diagnostics.push({ code: 'DEPENDENCIES_NOT_INSTALLED', severity: 'warning', message: 'SQ packages are not installed; installed versions cannot be verified yet.' });
    const themeFile = `${artifact.directory}/${artifact.spec.mode === 'theme' || artifact.spec.output.mode === 'existing-project' ? '' : 'src/'}theme.json`;
    let theme: Theme | undefined;
    try { theme = JSON.parse(await readFile(await this.workspace.resolve(themeFile), 'utf8')) as Theme; }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
    if (!theme) diagnostics.push({ code: 'MISSING_THEME', severity: 'error', file: themeFile, message: 'Artifact theme.json is missing.' });
    else if (theme.id !== artifact.themeId || theme.version !== artifact.spec.target.sqUiVersion) diagnostics.push({ code: 'ARTIFACT_THEME_DRIFT', severity: 'error', file: themeFile, message: `Theme ${theme.id} targets ${theme.version}; artifact records ${artifact.themeId} / ${artifact.spec.target.sqUiVersion}` });
    return { artifactId, directory: artifact.directory, targetVersion: artifact.spec.target.sqUiVersion, versions, theme, files: closure.files, untracked, diagnostics, status: diagnostics.some(item => item.severity === 'error') ? 'failed' : 'passed' };
  }

  async adopt(artifactId: string, version?: string, additionalFiles: string[] = []) {
    const current = await this.workspace.load<Artifact>('artifacts', artifactId);
    const inspection = await this.inspect(artifactId);
    const snapshot = await this.registry.get(version ?? inspection.versions.find(item => item.name === '@sq-ui/ng-sq-ui')?.version ?? current.spec.target.sqUiVersion);
    if (!inspection.theme || inspection.theme.version !== snapshot.version) throw new UiError('THEME_VERSION', 'Update the on-disk theme to the selected library version before adopting.', inspection.diagnostics);
    for (const installed of inspection.versions) {
      const expected = installed.name === '@sq-ui/ng-sq-ui' ? snapshot.version : snapshot.modules.find(module => module.package === installed.name)?.version;
      if (expected && installed.version !== expected) throw new UiError('PACKAGE_VERSION_DRIFT', `${installed.name} resolves to ${installed.version}; selected snapshot requires ${expected}`);
    }
    const closure = await this.closure([...Object.keys(current.fileHashes), ...additionalFiles]);
    if (closure.diagnostics.some(item => item.severity === 'error')) throw new UiError('ARTIFACT_INCOMPLETE', 'Resolve missing local imports before adopting.', closure.diagnostics);
    const fileHashes = Object.fromEntries(await Promise.all(closure.files.map(async file => [file, (await this.workspace.hash(file))!] as const)));
    const protectedFiles = [...new Set([...(current.protectedFiles ?? []), ...closure.files.filter(file => current.fileHashes[file] !== fileHashes[file])])];
    const artifact = { ...current, spec: { ...current.spec, target: { ...current.spec.target, sqUiVersion: snapshot.version }, theme: inspection.theme.spec }, themeId: inspection.theme.id, fileHashes, protectedFiles, report: undefined };
    await this.workspace.saveTheme(inspection.theme);
    const changeset = await this.workspace.prepareAdoption(artifact);
    return { artifactId, changesetId: changeset.id, version: snapshot.version, files: closure.files, addedFiles: closure.files.filter(file => !(file in current.fileHashes)), protectedFiles, diagnostics: changeset.diagnostics };
  }

  async export(artifactId: string, format: 'directory' | 'tar.gz', signal: AbortSignal) {
    const inspection = await this.inspect(artifactId);
    if (inspection.status === 'failed') throw new UiError('ARTIFACT_DRIFT', 'Inspect and adopt the current artifact before exporting.', inspection.diagnostics);
    const artifact = await this.workspace.load<Artifact>('artifacts', artifactId);
    const overlay = artifact.spec.output.mode === 'existing-project';
    if (!overlay && inspection.files.some(file => !file.startsWith(artifact.directory + '/'))) throw new UiError('EXPORT_OUTSIDE_DIRECTORY', 'Standalone exports must keep all local imports inside the artifact directory.');
    if (format === 'directory') return { directory: await this.workspace.resolve(artifact.directory), baseDirectory: this.workspace.root, files: inspection.files, kind: overlay ? 'workspace-overlay' : 'project' };
    const destination = await this.workspace.resolve(`.sq-ui-mcp/exports/${artifact.id}.tar.gz`, true);
    await mkdir(path.dirname(destination), { recursive: true });
    const files = overlay ? inspection.files : inspection.files.map(file => file.slice(artifact.directory.length + 1));
    const { runCommand } = await import('./runner');
    const result = await runCommand('tar', ['-czf', destination, '-C', overlay ? this.workspace.root : await this.workspace.resolve(artifact.directory), '--', ...files], this.workspace.root, signal);
    if (result.status !== 'passed') throw new UiError('EXPORT_FAILED', 'Could not create archive', result);
    return { filename: destination, files, kind: overlay ? 'workspace-overlay' : 'project', dependencies: inspection.versions.map(({ name, version }) => ({ name, version })), sourceMode: artifact.spec.target.sourceMode, note: overlay ? 'Apply these workspace-relative files to a compatible Angular host, including the route and style integrations. This overlay is not a standalone application.' : artifact.spec.target.sourceMode === 'workspace' ? 'Replace workspace file dependencies with published versions or tarballs before moving the project.' : undefined };
  }
}
