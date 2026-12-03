import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm, mkdir, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Registry, Generator, Workspace, createTheme, contrast, uiSpecSchema, mergeRoutes, Jobs, runCommand, Artifacts, installedPackages, angularProject, servePreview } from '../build/index.js';

const directory = fileURLToPath(new URL('../', import.meta.url));
const registry = new Registry(path.join(directory, 'content/registry.json'));
const spec = { mode: 'application', name: 'test-admin', output: { directory: 'apps/admin' } };
async function isolated(t) {
  const root = await mkdtemp(path.join(tmpdir(), 'sq-ui-mcp-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const workspace = await Workspace.open(root);
  return { root, workspace, generator: new Generator(registry, workspace, path.join(directory, 'content')) };
}

test('registry follows every public export and exposes signal and inherited contracts', async () => {
  const data = await registry.get();
  for (const module of data.modules) for (const exported of module.exports) assert.ok(data.declarations.some(item => item.declarationId === exported.declarationId), `${module.package}:${exported.name}`);
  const input = await registry.component('input');
  assert.ok(input.inputs.some(item => item.name === 'pattern' && item.type.includes('RegExp')));
  assert.ok(input.outputs.some(item => item.alias === 'valueChange' && item.generated));
  const range = await registry.component('range-slider');
  assert.ok(range.inputs.some(item => item.inherited));
  assert.ok(data.modules.some(item => item.package.endsWith('/temporal')));
  await assert.rejects(registry.get('99.0.0'), { code: 'VERSION_UNAVAILABLE' });
  await assert.rejects(registry.example('input', 'invented'), { code: 'UNKNOWN_VARIANT' });
});

test('registry detects modified snapshot bytes and reloads after its TTL', async t => {
  const { root } = await isolated(t);
  const filename = path.join(root, 'registry.json');
  await writeFile(filename, await readFile(registry.filename));
  const local = new Registry(filename, 0);
  await local.get();
  const record = JSON.parse(await readFile(filename, 'utf8'));
  record.snapshot.version = '99.0.0';
  await writeFile(filename, JSON.stringify(record));
  await assert.rejects(local.get(), { code: 'INVALID_REGISTRY' });
});

test('datatable discovery exposes typed template contracts and keeps historical APIs isolated', async t => {
  const table = await registry.component('datatable');
  assert.ok(table.inputs.some(input => input.name === 'columns'));
  assert.equal(table.templateDirectives.length, 3);
  assert.ok(table.slots.includes('[sqDatatableCell]'));
  const cell = table.templateDirectives.find(directive => directive.name === 'DatatableCellDirective');
  assert.ok(cell.bindings.some(binding => binding.name === 'sqDatatableCell' && binding.required));
  assert.ok(cell.context.some(member => member.name === 'rowIndex' && member.type === 'number'));
  assert.ok(cell.imports.some(entry => entry.package === '@sq-ui/ng-sq-ui'));
  const legacy = await registry.component('datatable', '3.0.2');
  assert.equal(legacy.inputs.some(input => input.name === 'columns'), false);
  assert.equal(legacy.templateDirectives, undefined);
  const previousInput = await registry.component('input', '3.1.0');
  assert.equal(previousInput.inputs.some(input => input.name === 'autocomplete'), false);
  assert.equal((await registry.component('input')).inputs.some(input => input.name === 'autocomplete'), true);
  await assert.rejects(registry.example('datatable', 'custom-cells', '3.0.2'), { code: 'UNKNOWN_VARIANT' });
  await assert.rejects(registry.get('../../outside'), { code: 'VERSION_UNAVAILABLE' });
  const { generator } = await isolated(t);
  const latest = await generator.generate(spec);
  const old = await generator.generate({ ...spec, target: { sqUiVersion: '3.0.2' }, output: { directory: 'apps/legacy' } });
  const content = (result, suffix) => result.files.find(file => file.path.endsWith(suffix)).content;
  assert.match(content(latest, 'users.component.html'), /\[sqDatatableCell\]/);
  assert.doesNotMatch(content(latest, 'users.component.html'), /\[items\]="\[\]"|<sq-paginator/);
  assert.doesNotMatch(content(latest, 'users.component.ts'), /\.slice\(/);
  assert.match(content(old, 'users.component.html'), /sq-datatable-body/);
  assert.doesNotMatch(content(old, 'users.component.html'), /sqDatatableCell/);
});

test('themes derive complete readable modes, reject unknown tokens and flag invalid overrides', async () => {
  const snapshot = await registry.get();
  for (const brand of ['#00c474', '#ffffff', '#000000', '#fa00ff', '#124acc']) {
    const theme = createTheme({ brand }, snapshot);
    assert.ok(theme.checks.every(check => check.passed), JSON.stringify(theme.checks));
    for (const token of snapshot.tokens) assert.ok(token.name in theme.light && token.name in theme.dark);
    assert.ok(contrast(theme.light['color-on-brand'], theme.light['color-brand']) >= 4.5);
  }
  assert.throws(() => createTheme({ overrides: { invented: '#000000' } }, snapshot), { code: 'UNKNOWN_TOKEN' });
  const invalid = createTheme({ overrides: { 'color-text': '#ffffff' } }, snapshot);
  assert.ok(invalid.diagnostics.some(item => item.severity === 'error'));
  for (const tone of ['ok', 'warning', 'critical']) {
    const theme = createTheme({ overrides: { [`color-${tone}`]: '#e45a5a' } }, snapshot);
    assert.ok(contrast(theme.dark[`color-on-${tone}`], theme.dark[`color-${tone}`]) >= 4.5);
    const invalid = createTheme({ overrides: { [`color-${tone}`]: '#e45a5a', [`color-on-${tone}`]: '#ffffff' } }, snapshot);
    assert.ok(invalid.diagnostics.some(item => item.code === 'THEME_CONTRAST' && item.message.includes(`color-on-${tone}/color-${tone}`)));
  }
  assert.ok(createTheme({ overrides: { 'color-selection': '#ffffff' } }, snapshot).checks.some(check => check.mode === 'dark' && check.background === 'color-selection' && !check.passed));
});

test('schemas reject traversal, duplicate pages and unsupported configuration', () => {
  for (const directory of ['../outside', '/absolute', 'a/../../outside', 'a\\outside', 'a//b']) assert.equal(uiSpecSchema.safeParse({ ...spec, output: { directory } }).success, false);
  assert.equal(uiSpecSchema.safeParse({ ...spec, pages: [] }).success, false);
  assert.equal(uiSpecSchema.safeParse({ ...spec, pages: [{ id: 'x', recipe: 'login' }, { id: 'x', recipe: 'login' }] }).success, false);
  assert.equal(uiSpecSchema.safeParse({ ...spec, target: { angularMajor: 21 } }).success, false);
  assert.equal(uiSpecSchema.safeParse({ ...spec, output: { directory: 'app', project: 'ExistingApp', buildTarget: 'buildPreview', configuration: 'previewSmoke' } }).success, true);
});

test('generation is reviewable, persistent and idempotent; user edits and stale plans are preserved', async t => {
  const { root, workspace, generator } = await isolated(t);
  const generated = await generator.generate(spec);
  await assert.rejects(readFile(path.join(root, 'apps/admin/package.json')), { code: 'ENOENT' });
  const applied = await workspace.apply(generated.changesetId);
  assert.ok(applied.written.length > 10);
  assert.equal((await workspace.apply(generated.changesetId)).written.length, 0);
  const repeated = await generator.generate(spec);
  assert.equal((await workspace.apply(repeated.changesetId)).written.length, 0);
  const next = await generator.generate({ ...spec, title: 'Updated' });
  const filename = path.join(root, 'apps/admin/src/app/app.component.ts');
  await writeFile(filename, '// user edit\n' + await readFile(filename, 'utf8'));
  await assert.rejects(workspace.apply(next.changesetId), { code: 'STALE_CHANGESET' });
  await assert.rejects(generator.generate(spec), { code: 'USER_CHANGES' });
  assert.match(await readFile(filename, 'utf8'), /user edit/);
});

test('theme updates preserve ownership and custom page logic', async t => {
  const { root, workspace, generator } = await isolated(t);
  const generated = await generator.generate(spec); await workspace.apply(generated.changesetId);
  const filename = path.join(root, 'apps/admin/src/app/users.component.ts');
  await writeFile(filename, '// custom behavior\n' + await readFile(filename, 'utf8'));
  const update = await generator.updateTheme(generated.artifactId, { brand: '#4455dd' });
  await workspace.apply(update.changesetId);
  assert.match(await readFile(filename, 'utf8'), /custom behavior/);
  const artifact = await workspace.load('artifacts', generated.artifactId);
  assert.ok(artifact.fileHashes['apps/admin/src/app/users.component.ts']);
});

test('workspace rejects symlink escape before creating any generated files', async t => {
  const { root, generator } = await isolated(t);
  const outside = await mkdtemp(path.join(tmpdir(), 'sq-ui-outside-'));
  t.after(() => rm(outside, { recursive: true, force: true }));
  await symlink(outside, path.join(root, 'escape'));
  await assert.rejects(generator.generate({ ...spec, output: { directory: 'escape/admin' } }), { code: 'SYMLINK_PATH' });
  await assert.rejects(readFile(path.join(outside, 'admin/package.json')), { code: 'ENOENT' });
});

test('route merging uses the routes AST, keeps unrelated code and detects conflicts', () => {
  const original = "import { Routes } from '@angular/router';\nexport const appRoutes: Routes = [{path: 'home', redirectTo: 'welcome'}];\nconst other = [1, 2];\n";
  const result = mergeRoutes(original, 'src/app/routes.ts', 'src/app/generated/routes.ts', 'admin');
  assert.match(result, /sqUiRoutes_admin/);
  assert.ok(result.includes("{path: 'home', redirectTo: 'welcome'}"));
  assert.ok(result.includes('const other = [1, 2]'));
  assert.equal(mergeRoutes(result, 'src/app/routes.ts', 'src/app/generated/routes.ts', 'admin'), result);
  assert.throws(() => mergeRoutes('export const routes = [{path: "admin"}];', 'routes.ts', 'generated/routes.ts', 'admin'), { code: 'ROUTES_CONFLICT' });
});

test('existing-project generation extends chosen routes and styles without replacing the application', async t => {
  const { root, generator, workspace } = await isolated(t);
  await mkdir(path.join(root, 'src/app'), { recursive: true });
  await writeFile(path.join(root, 'package.json'), JSON.stringify({ dependencies: { '@angular/core': '^22.0.0' } }));
  await writeFile(path.join(root, 'src/app/routes.ts'), "export const routes = [{path: 'home', redirectTo: 'welcome'}];\n");
  await writeFile(path.join(root, 'src/styles.scss'), 'body { margin: 0; }\n');
  const generated = await generator.generate({ ...spec, output: { mode: 'existing-project', directory: 'src/app/admin', routesFile: 'src/app/routes.ts', stylesFile: 'src/styles.scss' } });
  await workspace.apply(generated.changesetId);
  assert.match(await readFile(path.join(root, 'src/app/routes.ts'), 'utf8'), /home/);
  assert.match(await readFile(path.join(root, 'src/app/admin/ui-config.ts'), 'utf8'), /\/test-admin/);
  assert.equal(JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8')).dependencies['@angular/core'], '^22.0.0');
});

test('jobs expose errors and cancellation terminates an owned long-running process', async t => {
  const { root } = await isolated(t);
  const jobs = new Jobs();
  const failed = jobs.start(async () => { throw new Error('expected failure'); });
  assert.equal((await jobs.wait(failed.id)).status, 'failed');
  const job = jobs.start(signal => runCommand(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], root, signal));
  await new Promise(resolve => setTimeout(resolve, 30));
  jobs.cancel(job.id);
  const result = await jobs.wait(job.id);
  assert.equal(result.status, 'cancelled');
  assert.equal(result.result.status, 'failed');
  jobs.close();
});

test('artifact adoption reviews local import closure without rewriting or surrendering custom source', async t => {
  const { root, generator, workspace } = await isolated(t);
  const generated = await generator.generate(spec);
  await workspace.apply(generated.changesetId);
  const artifacts = new Artifacts(workspace, registry);
  const page = path.join(root, 'apps/admin/src/app/page.component.ts');
  await writeFile(page, (await readFile(page, 'utf8')) + "\nexport { AuthComponent } from './auth.component';\n");
  await writeFile(path.join(root, 'apps/admin/src/app/auth.component.ts'), "import { Component } from '@angular/core';\nimport './icon';\n@Component({templateUrl: './auth.component.html', styleUrl: './auth.scss'}) export class AuthComponent {}\n");
  await writeFile(path.join(root, 'apps/admin/src/app/auth.component.html'), '<p>Custom demo access</p>');
  await writeFile(path.join(root, 'apps/admin/src/app/auth.scss'), "@use './auth-colors';\n");
  await writeFile(path.join(root, 'apps/admin/src/app/_auth-colors.scss'), '$accent: green;');
  await writeFile(path.join(root, 'apps/admin/src/app/icon.ts'), 'export const icon = "custom";');
  const inspection = await artifacts.inspect(generated.artifactId);
  assert.equal(inspection.status, 'failed');
  assert.equal(inspection.untracked.length, 5);
  assert.ok(inspection.diagnostics.some(item => item.code === 'ARTIFACT_FILE_DRIFT'));
  await assert.rejects(artifacts.export(generated.artifactId, 'tar.gz', new AbortController().signal), { code: 'ARTIFACT_DRIFT' });
  const before = await readFile(page, 'utf8');
  const adoption = await artifacts.adopt(generated.artifactId);
  assert.equal(adoption.addedFiles.length, 5);
  assert.equal((await workspace.load('changesets', adoption.changesetId)).files.length, 0);
  assert.equal((await workspace.apply(adoption.changesetId)).written.length, 0);
  assert.equal((await workspace.apply(adoption.changesetId)).written.length, 0);
  assert.equal(await readFile(page, 'utf8'), before);
  assert.equal((await artifacts.inspect(generated.artifactId)).status, 'passed');
  await assert.rejects(generator.generate(spec), { code: 'USER_CHANGES' });
  const exported = await artifacts.export(generated.artifactId, 'tar.gz', new AbortController().signal);
  assert.ok(exported.files.includes('src/app/auth.component.html'));
  assert.ok(exported.files.includes('src/app/_auth-colors.scss'));
});

test('adoption rejects stale hashes and reports missing dependencies instead of exporting partial code', async t => {
  const { root, generator, workspace } = await isolated(t);
  const generated = await generator.generate(spec); await workspace.apply(generated.changesetId);
  const artifacts = new Artifacts(workspace, registry);
  const adoption = await artifacts.adopt(generated.artifactId);
  const page = path.join(root, 'apps/admin/src/app/page.component.ts');
  await writeFile(page, (await readFile(page, 'utf8')) + "\nimport './missing-auth';\n");
  await assert.rejects(workspace.apply(adoption.changesetId), { code: 'STALE_CHANGESET' });
  const inspection = await artifacts.inspect(generated.artifactId);
  assert.ok(inspection.diagnostics.some(item => item.code === 'MISSING_LOCAL_IMPORT'));
  await assert.rejects(artifacts.adopt(generated.artifactId), { code: 'ARTIFACT_INCOMPLETE' });
});

test('installed versions follow the umbrella package into nested dependencies', async t => {
  const { root } = await isolated(t);
  const pkg = async (directory, name, version) => {
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, 'package.json'), JSON.stringify({ name, version, exports: './index.js' }));
    await writeFile(path.join(directory, 'index.js'), '');
  };
  await pkg(path.join(root, 'node_modules/@sq-ui/ng-sq-ui'), '@sq-ui/ng-sq-ui', '3.2.0');
  await pkg(path.join(root, 'node_modules/@sq-ui/ng-datatable'), '@sq-ui/ng-datatable', '3.0.2');
  await pkg(path.join(root, 'node_modules/@sq-ui/ng-sq-ui/node_modules/@sq-ui/ng-datatable'), '@sq-ui/ng-datatable', '3.1.1');
  const packages = await installedPackages(root, ['@sq-ui/ng-sq-ui', '@sq-ui/ng-datatable']);
  assert.equal(packages.find(item => item.name.endsWith('datatable')).version, '3.1.1');
});

test('Angular output discovery handles existing projects, base paths and hash/path routing', async t => {
  const { root, generator, workspace } = await isolated(t);
  const generated = await generator.generate(spec); await workspace.apply(generated.changesetId);
  const artifact = await workspace.load('artifacts', generated.artifactId);
  const project = await angularProject(workspace, artifact);
  assert.equal(project.routerMode, 'hash');
  assert.equal(project.output, path.join(root, 'apps/admin/dist/app/browser'));
  const consumer = await Workspace.open(path.join(root, 'apps/admin'));
  artifact.spec.output = { mode: 'existing-project', directory: 'src/app/admin' };
  const angular = JSON.parse(await readFile(path.join(consumer.root, 'angular.json'), 'utf8'));
  angular.projects['test-admin'].architect.build.options.outputPath = { base: 'dist/preview', browser: 'client' };
  angular.projects['test-admin'].architect.build.options.baseHref = '/review/';
  await writeFile(path.join(consumer.root, 'angular.json'), JSON.stringify(angular));
  const existing = await angularProject(consumer, artifact, { routerMode: 'path' });
  assert.equal(existing.output, path.join(consumer.root, 'dist/preview/client'));
  assert.equal(existing.baseHref, '/review/');
  assert.equal(existing.routerMode, 'path');
  angular.projects.other = angular.projects['test-admin'];
  await writeFile(path.join(consumer.root, 'angular.json'), JSON.stringify(angular));
  await assert.rejects(angularProject(consumer, artifact), { code: 'AMBIGUOUS_PROJECT' });
  assert.equal((await angularProject(consumer, artifact, { project: 'other' })).name, 'other');
});

test('preview serves an owned base-path SPA and closes without touching other servers', async t => {
  const { root } = await isolated(t);
  await writeFile(path.join(root, 'index.html'), '<h1>Preview</h1>');
  const first = await servePreview(root, '/review/');
  const second = await servePreview(root);
  t.after(() => { first.server.closeAllConnections(); first.server.close(); second.server.closeAllConnections(); second.server.close(); });
  assert.match(await (await fetch(first.url + '/admin/users')).text(), /Preview/);
  assert.equal((await fetch(new URL('/outside', first.url))).status, 404);
  first.server.closeAllConnections();
  await new Promise(resolve => first.server.close(resolve));
  assert.equal((await fetch(second.url)).status, 200);
});

test('demo authentication is opt-in, versioned and generates guards plus native password hints', async t => {
  const { generator, workspace } = await isolated(t);
  const plain = await generator.generate(spec);
  assert.equal(plain.files.some(file => file.path.endsWith('demo-auth.service.ts')), false);
  const auth = await generator.generate({ ...spec, auth: 'demo' });
  const file = suffix => auth.files.find(file => file.path.endsWith(suffix))?.content;
  assert.match(file('routes.ts'), /canActivate: \[demoGuard\]/);
  assert.match(file('routes.ts'), /demoGuestGuard/);
  assert.match(file('auth.component.html'), /current-password/);
  assert.match(file('auth.component.html'), /new-password/);
  assert.match(file('auth.component.html'), /passwordMismatch/);
  assert.match(file('demo-auth.service.ts'), /JSON.stringify\(session\)/);
  assert.doesNotMatch(file('demo-auth.service.ts'), /password/);
  await workspace.apply(auth.changesetId);
  assert.equal((await new Artifacts(workspace, registry).inspect(auth.artifactId)).status, 'passed');
  await assert.rejects(generator.generate({ ...spec, auth: 'demo', target: { sqUiVersion: '3.1.0' } }), { code: 'FEATURE_VERSION' });
});

test('artifact closure resolves JSONC TypeScript aliases and fails clearly for dynamic resources', async t => {
  const { root, generator, workspace } = await isolated(t);
  const generated = await generator.generate(spec); await workspace.apply(generated.changesetId);
  const configFile = path.join(root, 'apps/admin/tsconfig.json');
  const config = JSON.parse(await readFile(configFile, 'utf8'));
  config.compilerOptions.paths = { '@local/*': ['./src/app/*'] };
  await writeFile(configFile, '// Alias configuration\n' + JSON.stringify(config));
  const page = path.join(root, 'apps/admin/src/app/page.component.ts');
  await writeFile(page, (await readFile(page, 'utf8')) + "\nimport '@local/helper';\n");
  await writeFile(path.join(root, 'apps/admin/src/app/helper.ts'), 'export const helper = true;');
  const artifacts = new Artifacts(workspace, registry);
  const report = await artifacts.inspect(generated.artifactId);
  assert.ok(report.untracked.includes('apps/admin/src/app/helper.ts'));
  const adoption = await artifacts.adopt(generated.artifactId); await workspace.apply(adoption.changesetId);
  assert.equal((await artifacts.inspect(generated.artifactId)).status, 'passed');
  await writeFile(path.join(root, 'apps/admin/src/app/helper.ts'), "const view = './dynamic'; import(view);\n");
  assert.ok((await artifacts.inspect(generated.artifactId)).diagnostics.some(item => item.code === 'DYNAMIC_IMPORT_UNSUPPORTED'));
  await writeFile(path.join(root, 'apps/admin/src/app/helper.ts'), 'export const helper = true;');
  delete config.compilerOptions.paths;
  await writeFile(configFile, JSON.stringify(config));
  assert.ok((await artifacts.inspect(generated.artifactId)).diagnostics.some(item => item.code === 'UNRESOLVED_IMPORT'));
});

test('regeneration retains adopted extra files and their protection in the artifact manifest', async t => {
  const { root, generator, workspace } = await isolated(t);
  const generated = await generator.generate(spec); await workspace.apply(generated.changesetId);
  const file = 'apps/admin/src/custom-helper.ts';
  await writeFile(path.join(root, file), 'export const custom = true;');
  const artifacts = new Artifacts(workspace, registry);
  const adoption = await artifacts.adopt(generated.artifactId, undefined, [file]); await workspace.apply(adoption.changesetId);
  const regenerated = await generator.generate({ ...spec, title: 'Updated title' }); await workspace.apply(regenerated.changesetId);
  const artifact = await workspace.load('artifacts', generated.artifactId);
  assert.ok(artifact.fileHashes[file]);
  assert.ok(artifact.protectedFiles.includes(file));
  assert.equal((await artifacts.inspect(generated.artifactId)).status, 'passed');
  await assert.rejects(workspace.prepare(artifact.directory, { [file]: 'overwritten' }, artifact), { code: 'USER_CHANGES' });
});
