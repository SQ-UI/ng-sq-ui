import { mkdir, writeFile, rm, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { consumerDependencies, registry, root, packageDirectory } from './helpers.mjs';
import { fullExample, runCommand, Workspace, Generator } from '../build/index.js';

const temporary = await mkdtemp(path.join(tmpdir(), 'sq-ui-catalog-'));
try {
const catalogWorkspace = await Workspace.open(temporary);
const catalogGenerator = new Generator(registry, catalogWorkspace, path.join(packageDirectory, 'content'));
const catalog = await catalogGenerator.generate({ name: 'catalog-validation', mode: 'example', component: 'input', output: { directory: 'app' } });
await catalogWorkspace.apply(catalog.changesetId);
const absolute = path.join(temporary, 'app');
await consumerDependencies(absolute);
let count = 0;
for (const demo of (await registry.get()).examples) for (const variant of demo.variants) {
  const directory = path.join(absolute, 'src/catalog', demo.id, variant.id);
  await mkdir(directory, { recursive: true });
  const example = fullExample(demo, variant);
  await writeFile(path.join(directory, 'example.component.ts'), example.typescript);
  await writeFile(path.join(directory, 'example.component.html'), example.html);
  count += 1;
}
const result = await runCommand(process.execPath, [path.join(root, 'node_modules/@angular/compiler-cli/bundles/src/bin/ngc.js'), '-p', 'tsconfig.json', '--noEmit'], absolute, new AbortController().signal);
if (result.status !== 'passed') console.error(result.output);
assert.equal(result.status, 'passed', 'All generated examples must pass real strict Angular compilation');
console.log(`Strict Angular compilation passed for all ${count} catalog variants in an isolated consumer.`);

// Exercise code generation into an existing Angular app against public built packages too.
const existing = await Workspace.open(absolute);
const generator = new Generator(registry, existing, path.join(packageDirectory, 'content'));
const generated = await generator.generate({ mode: 'application', name: 'nested-admin', output: {
  mode: 'existing-project', directory: 'src/app/nested-admin', routesFile: 'src/app/routes.ts', stylesFile: 'src/styles.scss',
} });
await existing.apply(generated.changesetId);
await writeFile(path.join(absolute, 'src/typed-header.component.ts'), `import { Component } from '@angular/core';
import { DatatableComponent, DatatableHeaderDirective, DatatableColumnComponent, type DatatableColumnDef } from '@sq-ui/ng-sq-ui';
@Component({ selector: 'app-typed-header', imports: [DatatableComponent, DatatableHeaderDirective, DatatableColumnComponent], template: \`
<sq-datatable #table [items]="items" [columns]="columns" headerMode="replace">
  <ng-template sq-datatable-header [sqDatatableHeaderOf]="table" let-columns let-sort="sortState" let-active="activeSortColumn">
    <tr>@for (column of columns; track column.id) {
      <th sq-datatable-column [name]="column.id" [label]="column.header" [isSortable]="!!column.sortable"
        [activeSortColumn]="active" [activeSortState]="sort" (onSortClicked)="table.sortByField($event)"></th>
    }</tr>
  </ng-template>
</sq-datatable>\` })
export class TypedHeaderComponent {
  readonly items = [{ id: 1, name: 'Typed row' }];
  readonly columns: DatatableColumnDef<{ id: number; name: string }>[] = [{ id: 'name', header: 'Name', field: 'name', sortable: true }];
}
`);
const compile = () => runCommand(process.execPath, [path.join(root, 'node_modules/@angular/compiler-cli/bundles/src/bin/ngc.js'), '-p', 'tsconfig.json', '--noEmit'], absolute, new AbortController().signal);
const integrated = await compile();
if (integrated.status !== 'passed') console.error(integrated.output);
assert.equal(integrated.status, 'passed', 'The existing-project CRUD recipe must compile');

// Guards must reject misspelled properties; a positive-only compilation could silently infer any.
const invalidFile = path.join(absolute, 'src/invalid-table.component.ts');
await writeFile(invalidFile, `import { Component } from '@angular/core';
import { DatatableComponent, DatatableCellDirective, DatatableBodyDirective, DatatableHeaderDirective } from '@sq-ui/ng-sq-ui';
@Component({ selector: 'app-invalid-table', imports: [DatatableComponent, DatatableCellDirective, DatatableBodyDirective, DatatableHeaderDirective], template: \`
<sq-datatable #table [items]="items">
  <ng-template [sqDatatableCell]="table" column="id" let-row>{{ row.misspelledCell }}</ng-template>
  <ng-template sq-datatable-body [sqDatatableBodyOf]="table" let-rows>@for (row of rows; track row.id) { <tr><td>{{ row.misspelledBody }}</td></tr> }</ng-template>
  <ng-template sq-datatable-header [sqDatatableHeaderOf]="table" let-columns><tr>@for (column of columns; track column.id) { <th>{{ column.misspelledColumn }}</th> }</tr></ng-template>
</sq-datatable>\` })
export class InvalidTableComponent { readonly items = [{ id: 1, name: 'Typed row' }]; }
`);
try {
  const invalid = await compile();
  assert.equal(invalid.status, 'failed', 'Incorrect template properties must fail compilation');
  for (const property of ['misspelledCell', 'misspelledBody', 'misspelledColumn']) assert.ok(invalid.output.includes(`Property '${property}' does not exist`), invalid.output);
} finally { await rm(invalidFile, { force: true }); }
console.log('Existing-project CRUD compilation and negative cell/body/header context typing checks passed.');
} finally { await rm(temporary, { recursive: true, force: true }); }
