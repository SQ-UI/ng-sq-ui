import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import ts from 'typescript';
import { Workspace, type Artifact } from './workspace';
import { UiError } from './errors';

interface BuildOptions { outputPath?: string | { base: string; browser?: string }; browser?: string; main?: string; index?: string | { input: string }; tsConfig?: string; baseHref?: string }
interface Target { builder?: string; defaultConfiguration?: string; options?: BuildOptions; configurations?: Record<string, BuildOptions> }
interface Project { projectType?: string; root?: string; sourceRoot?: string; architect?: Record<string, Target>; targets?: Record<string, Target> }
export interface ProjectSelection { project?: string; buildTarget?: string; configuration?: string; routerMode?: 'hash' | 'path' }

export async function angularProject(workspace: Workspace, artifact: Artifact, selection: ProjectSelection = {}) {
  const prefix = artifact.spec.output.mode === 'existing-project' ? '' : artifact.directory + '/';
  const relative = (file: string) => path.posix.normalize(prefix + file);
  const directory = prefix ? await workspace.resolve(artifact.directory) : workspace.root;
  let angular: { projects?: Record<string, Project>; defaultProject?: string };
  try { angular = JSON.parse(await readFile(await workspace.resolve(relative('angular.json')), 'utf8')); }
  catch { throw new UiError('ANGULAR_WORKSPACE_REQUIRED', 'Preview and validation require an Angular workspace with angular.json.'); }
  const chosen = { ...artifact.spec.output, ...selection };
  const targetName = chosen.buildTarget ?? 'build';
  const candidates = Object.entries(angular.projects ?? {}).filter(([, project]) => (project.targets ?? project.architect)?.[targetName] && project.projectType !== 'library');
  const name = chosen.project ?? angular.defaultProject ?? (candidates.length === 1 ? candidates[0][0] : undefined);
  if (!name) throw new UiError('AMBIGUOUS_PROJECT', 'Choose output.project when the Angular workspace has multiple application build targets.', { projects: candidates.map(([key]) => key) });
  const project = angular.projects?.[name];
  const target = (project?.targets ?? project?.architect)?.[targetName];
  if (!project || !target || !/(?:application|browser|browser-esbuild)$/.test(target.builder ?? '')) throw new UiError('UNSUPPORTED_BUILD_TARGET', `Expected an Angular application/browser target: ${name}:${targetName}`);
  const configuration = chosen.configuration ?? target.defaultConfiguration;
  if (configuration && !target.configurations?.[configuration]) throw new UiError('UNKNOWN_CONFIGURATION', `Unknown build configuration ${configuration} for ${name}:${targetName}`);
  const options = { ...target.options, ...(configuration ? target.configurations?.[configuration] : {}) };
  if (!options.tsConfig) throw new UiError('TSCONFIG_REQUIRED', `No tsConfig configured for ${name}:${targetName}`);
  const application = target.builder?.endsWith(':application');
  const base = typeof options.outputPath === 'string' ? options.outputPath : options.outputPath?.base ?? `dist/${name}`;
  const browser = application ? (typeof options.outputPath === 'object' ? options.outputPath.browser ?? 'browser' : 'browser') : '';
  const output = await workspace.resolve(relative(path.posix.join(base, browser)));
  const typeConfig = relative(options.tsConfig);
  await workspace.resolve(typeConfig);
  let baseHref = options.baseHref;
  if (!baseHref && options.index) {
    const index = typeof options.index === 'string' ? options.index : options.index.input;
    try { baseHref = (await readFile(await workspace.resolve(relative(index)), 'utf8')).match(/<base\s+href=["']([^"']+)["']/i)?.[1]; } catch { /* Build diagnostics report missing input files. */ }
  }
  baseHref ??= '/';
  if (!/^\/(?:[a-zA-Z0-9_-]+\/)*$/.test(baseHref)) throw new UiError('UNSUPPORTED_BASE_HREF', 'Preview requires a root-relative base href ending in /.', { baseHref });
  let routerMode = chosen.routerMode;
  if (!routerMode) {
    // Inspect providers under this project's source root; callers can override ambiguous custom routing.
    const sourceRoot = relative(project.sourceRoot ?? path.posix.dirname(options.browser ?? options.main ?? `${project.root ?? ''}/src/main.ts`));
    let hash = false;
    const visitDirectory = async (folder: string): Promise<void> => {
      let entries;
      try { entries = await readdir(await workspace.resolve(folder), { withFileTypes: true }); } catch { return; }
      for (const entry of entries) {
        if (entry.isSymbolicLink() || entry.name === 'node_modules') continue;
        const file = `${folder}/${entry.name}`;
        if (entry.isDirectory()) await visitDirectory(file);
        else if (/\.ts$/.test(file) && !/\.spec\.ts$/.test(file)) {
          const syntax = ts.createSourceFile(file, await readFile(await workspace.resolve(file), 'utf8'), ts.ScriptTarget.Latest, true);
          const visit = (node: ts.Node) => {
            if (ts.isCallExpression(node) && node.expression.getText(syntax) === 'withHashLocation') hash = true;
            if (ts.isPropertyAssignment(node) && node.name.getText(syntax) === 'useHash' && node.initializer.kind === ts.SyntaxKind.TrueKeyword) hash = true;
            ts.forEachChild(node, visit);
          };
          visit(syntax);
        }
      }
    };
    await visitDirectory(sourceRoot);
    routerMode = hash ? 'hash' : 'path';
  }
  return { name, target: targetName, configuration, directory, output, typeConfig, baseHref, routerMode, commandTarget: [name, targetName, configuration].filter(Boolean).join(':') };
}

export async function requireBuild(output: string) {
  try { if (!(await stat(path.join(output, 'index.html'))).isFile()) throw new Error('Missing index'); }
  catch { throw new UiError('BUILD_REQUIRED', 'Run validate_ui and resolve its build errors before previewing.'); }
}
