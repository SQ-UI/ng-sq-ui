import assert from 'node:assert/strict';
import { readFile, mkdir, realpath, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);
const config = JSON.parse(await readFile(new URL('./ui-test.config.json', import.meta.url), 'utf8'));
const root = process.cwd();
const consumer = createRequire(path.join(root, 'package.json'));
const umbrella = createRequire(consumer.resolve('@sq-ui/ng-sq-ui'));
const packages = {};
for (const name of Object.keys(config.packages)) {
  let directory = path.dirname(umbrella.resolve(name));
  for (;;) {
    let manifest;
    try { manifest = JSON.parse(await readFile(path.join(directory, 'package.json'), 'utf8')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (manifest?.name === name) { packages[name] = manifest.version; break; }
    const parent = path.dirname(directory);
    assert.notEqual(parent, directory, `Could not read installed version of ${name}`);
    directory = parent;
  }
}
const angular = JSON.parse(await readFile(path.join(root, 'angular.json'), 'utf8'));
const candidates = Object.entries(angular.projects).filter(([, project]) => project.projectType !== 'library' && (project.architect ?? project.targets)?.[config.buildTarget ?? 'build']);
const projectName = config.project ?? (candidates.length === 1 ? candidates[0][0] : undefined);
assert.ok(projectName, 'Set project in ui-test.config.json for a workspace with multiple applications.');
const target = (angular.projects[projectName].architect ?? angular.projects[projectName].targets)[config.buildTarget ?? 'build'];
const configuration = config.configuration ?? target.defaultConfiguration;
const options = { ...target.options, ...(target.configurations?.[configuration] ?? {}) };
if (!process.argv.includes('--no-build')) await new Promise((resolve, reject) => {
  const child = spawn(process.execPath, [consumer.resolve('@angular/cli/bin/ng.js'), 'run', [projectName, config.buildTarget ?? 'build', configuration].filter(Boolean).join(':')], { cwd: root, stdio: 'inherit' });
  child.once('error', reject); child.once('close', code => code === 0 ? resolve() : reject(new Error(`Angular build failed: ${code}`)));
});
const outputBase = typeof options.outputPath === 'string' ? options.outputPath : options.outputPath?.base ?? `dist/${projectName}`;
const output = await realpath(path.join(root, outputBase, target.builder.endsWith(':application') ? typeof options.outputPath === 'object' ? options.outputPath.browser ?? 'browser' : 'browser' : ''));
const index = await readFile(path.join(output, 'index.html'), 'utf8');
const baseHref = options.baseHref ?? index.match(/<base\s+href=["']([^"']+)["']/i)?.[1] ?? '/';
assert.match(baseHref, /^\/(?:[a-zA-Z0-9_-]+\/)*$/);
const routerMode = config.routerMode ?? (/withHashLocation\s*\(/.test(await readFile(path.join(root, options.browser ?? options.main), 'utf8')) ? 'hash' : 'path');
assert.ok(config.routes.length, 'Configure at least one route for UI testing.');
const destination = path.join(root, 'test-results/sq-ui');
await mkdir(destination, { recursive: true });
const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    if (!url.pathname.startsWith(baseHref)) { response.writeHead(404); response.end(); return; }
    let file = path.resolve(output, '.' + '/' + decodeURIComponent(url.pathname.slice(baseHref.length)));
    if (!file.startsWith(output + path.sep) && file !== output) throw new Error('Invalid path');
    try { if (!(await stat(file)).isFile()) file = path.join(output, 'index.html'); } catch { file = path.join(output, 'index.html'); }
    file = await realpath(file);
    if (!file.startsWith(output + path.sep)) throw new Error('Invalid path');
    const type = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.woff2': 'font/woff2' }[path.extname(file)] ?? 'application/octet-stream';
    response.writeHead(200, { 'Content-Type': type }); response.end(await readFile(file));
  } catch { response.writeHead(404); response.end(); }
});
await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
const origin = `http://127.0.0.1:${server.address().port}`;
const baseUrl = origin + baseHref;
const urlFor = route => baseUrl + (routerMode === 'hash' ? '#/' : '') + route.replace(/^\//, '');
const checks = [];
const report = { createdAt: new Date().toISOString(), libraryVersion: packages['@sq-ui/ng-sq-ui'] ?? config.version, packages, expectedPackages: config.packages, project: projectName, baseHref, routerMode, checks, status: 'failed' };
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.SQ_UI_BROWSER, headless: true });
  const widths = process.env.UI_TEST_WIDTHS?.split(',').map(Number) ?? [320, 390, 1440];
  const modes = process.env.UI_TEST_MODES?.split(',') ?? ['light', 'dark', 'system-light', 'system-dark'];
  for (const width of widths) for (const mode of modes) for (const route of config.routes) {
    const theme = mode.startsWith('system') ? 'system' : mode;
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: mode.endsWith('dark') ? 'dark' : 'light' });
    const runtimeErrors = [];
    page.on('pageerror', error => runtimeErrors.push(error.message));
    await page.addInitScript(({ theme, demoAuth }) => {
      localStorage.setItem('sq-ui-theme', theme);
      if (demoAuth) sessionStorage.setItem('sq-ui-demo-session', JSON.stringify({ name: 'UI fixture', email: 'fixture@example.com' }));
    }, { theme, demoAuth: config.demoAuth });
    const snapshot = async state => {
      await page.evaluate(() => document.fonts.ready);
      const expectedTheme = mode.endsWith('dark') ? 'dark' : 'light';
      await page.waitForFunction(expected => document.documentElement.dataset.sqTheme === expected, expectedTheme);
      // Audit the settled visual state, rather than a modal's transparent entrance frame.
      await page.evaluate(() => Promise.all(document.getAnimations().filter(animation => Number.isFinite(animation.effect?.getComputedTiming().endTime)).map(animation => animation.finished.catch(() => {}))));
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      const accessibility = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } })).violations);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      const screenshot = `${route.path.replaceAll('/', '-')}-${width}-${mode}-${state}.png`;
      await page.screenshot({ path: path.join(destination, screenshot), fullPage: true, animations: 'disabled' });
      const check = { route: route.path, url: page.url(), expectedHeading: route.heading, width, theme, effectiveTheme: expectedTheme, systemScheme: mode.endsWith('dark') ? 'dark' : 'light', state, screenshot, runtimeErrors: [...runtimeErrors], overflow, accessibility, status: !overflow && !runtimeErrors.length && !accessibility.some(item => ['serious', 'critical'].includes(item.impact)) ? 'passed' : 'failed' };
      checks.push(check);
      assert.equal(check.status, 'passed', JSON.stringify(check, null, 2));
    };
    try {
      await page.goto(urlFor(route.path));
      await page.getByRole('heading', { name: route.heading, exact: true, level: 1 }).waitFor();
      assert.equal(page.url(), urlFor(route.path), 'The expected route must render instead of a guard redirect.');
      await snapshot('initial');
      if (route.recipe === 'crud-list') {
        const status = page.getByRole('combobox', { name: config.labels.status, exact: true });
        if (await status.count()) {
          await status.click(); await snapshot('dropdown-open');
          await page.getByRole('option').last().hover(); await snapshot('dropdown-hover'); await page.mouse.move(0, 0);
          await status.press('ArrowDown'); await snapshot('dropdown-keyboard');
          await status.press('Enter'); await status.click(); await snapshot('dropdown-selected'); await status.press('Escape');
        }
        const deletion = page.getByRole('button', { name: new RegExp('^' + config.labels.delete + ' ') }).first();
        if (await deletion.count()) {
          await deletion.click(); await page.getByRole('dialog').waitFor();
          await page.mouse.move(0, 0); await snapshot('delete-open');
          await page.keyboard.press('Escape');
          await page.waitForFunction(element => element === document.activeElement, await deletion.elementHandle());
          await deletion.click(); await page.getByRole('button', { name: config.labels.cancel, exact: true }).click();
          await page.waitForFunction(element => element === document.activeElement, await deletion.elementHandle());
          await deletion.click(); await page.getByRole('button', { name: config.labels.confirm, exact: true }).click();
          await page.getByRole('dialog').waitFor({ state: 'hidden' }); await snapshot('delete-confirmed');
        }
      }
      if (width <= 390) {
        const menu = page.getByRole('button', { name: config.labels.menu, exact: true });
        assert.equal(await menu.getAttribute('aria-controls'), 'app-navigation');
        assert.equal(await menu.getAttribute('aria-expanded'), 'false');
        await menu.press('Enter');
        await page.waitForFunction(() => document.querySelector('.mobile-menu button').getAttribute('aria-expanded') === 'true');
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => document.querySelector('.mobile-menu button').getAttribute('aria-expanded') === 'false');
        assert.ok(await menu.evaluate(element => element === document.activeElement));
      }
    } finally { await page.close(); }
    console.log(`UI: ${route.path}, ${width}px, ${mode}`);
  }
  report.status = 'passed';
} catch (error) {
  report.error = { name: error.name, message: error.message };
  throw error;
} finally {
  try { await writeFile(path.join(destination, 'report.json'), JSON.stringify(report, null, 2) + '\n'); }
  finally { await browser?.close(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
}
console.log(`${checks.length} UI state checks passed. Reports: test-results/sq-ui`);
