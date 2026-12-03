# Datatable 3.1 release and migration

`@sq-ui/ng-datatable` and `@sq-ui/ng-sq-ui` 3.1.0 add typed cell rendering, explicit column
definitions, stable row keys, body/header replacement, and independently computed table pages.
`@sq-ui/mcp` 1.1.0 includes discovery metadata, runnable variants and a CRUD recipe using these APIs.
These are source release versions; publication availability is not inferred from this checkout.

Automatic discovery, `DatatableColumn`, legacy sortability inputs, append-mode templates,
`paginatorConfig`, `onSortClicked` and `pageChange` remain available. No backend data contract is added.
New definitions, directives and context types are exported from both public entry points.

## Removed no-op row input

`DatatableRowComponent.width` has been removed. It did not affect cell rendering or sizing.
Remove existing `[width]` bindings from `tr[sq-datatable-row]`; those bindings now fail Angular
template compilation. Use CSS for row or column sizing.

## Replace an application-owned custom body

Previously a custom body might render separately sliced rows under `[items]="[]"`, with a second
`sq-paginator` and application sorting. For table-owned processing, keep only the caller's search
and business filters, pass the real filtered collection and move rich content into cell templates:

```typescript
readonly columns: DatatableColumnDef<User>[] = [
  { id: 'name', header: 'Name', field: 'name', sortable: true },
  { id: 'status', header: 'Status', field: 'active', sortable: true },
  { id: 'actions', header: 'Actions' },
];
```

```html
<sq-datatable #table [items]="filteredUsers()" [columns]="columns" rowKey="id"
  [paginatorConfig]="{ itemsPerPage: 6 }">
  <ng-template [sqDatatableCell]="table" column="status" let-user>
    <span>{{ user.active ? 'Active' : 'Inactive' }}</span>
  </ng-template>
  <ng-template [sqDatatableCell]="table" column="actions" let-user>
    <button type="button" (click)="edit(user)">Edit {{ user.name }}</button>
  </ng-template>
</sq-datatable>
```

Import `DatatableComponent`, `DatatableCellDirective` and the `DatatableColumnDef` type.
Remove the application row slicing, duplicate paginator and application collection sorting.
Special sorting belongs in column `compare`/`sortAccessor`; filters stay in the application.
For full body markup, choose `bodyMode="replace"` and iterate the anchored body's `let-rows` instead.
See [complete contracts and contexts](datatable-module.md).

## Processing and compatibility details

- Sorting now resets page 1, including for existing automatic tables. This is an intentional
  behavior correction; sorting emits the existing sort event without a second navigation event.
  Header `activeSortState` keeps `aria-sort` and the next header click synchronized with toolbar
  or other programmatic sorts; the automatic header binds it internally.
- Filtering/deletion silently clamps the effective page as before. The requested page is retained,
  so a growing collection can make that page available again. External `currentPage` changes select
  a page; changing other config properties does not reset user navigation.
- Default/undefined/zero/NaN page sizes remain 10. Negative and infinite sizes previously produced
  invalid ranges; they now also fall back to 10. Positive fractional sizes are truncated.
- `lastPage` still overrides the page count for nonempty supplied collections. Pages beyond loaded
  rows remain empty until more items arrive; this does not reinterpret data as server pages.
- To show all supplied rows, set `itemsPerPage` to at least their count. `showPaginator=false` only
  hides controls; it preserves paging and sorting. There is no new pagination-disable sentinel.
- Replacement without a template falls back to automatic content. Append is still the default.
  An empty replacement body receives an empty row list and configured `emptyText` appears once;
  a legacy append body continues to own its empty presentation.
- Duplicate columns, row keys and invalid template ownership produce documented `SQ_DATATABLE_*`
  errors. Column IDs can differ from fields and display labels. Specialized comparisons never read DOM text.

MCP retains an integrity-checked compressed 3.0.2 snapshot extracted from source commit
`26434fa03bddc79404cc38d2b510635ac7172a3b`, together with its older CRUD templates. Requests pinned
to that version do not expose or generate 3.1 datatable APIs. The default snapshot is 3.1.0.

## Verification commands

Run `npm run build:libs`, `npm run check:exports`, `npm run check:styles`, `npm run typecheck`,
`npm run lint`, `npm test` and `npm run build`. MCP checks are `npm run mcp:build`,
`npm run mcp:typecheck`, `npm run mcp:lint`, `npm run mcp:test`, `npm run mcp:check:examples`,
`npm run mcp:test:browser` and `npm run mcp:test:cross-browser`.

The datatable tests cover legacy defaults/events, custom cells, sorting before slicing, row identity,
replacement/empty rendering, hidden controls and configuration diagnostics. The example compiler
uses copied public build outputs, compiles generation into an existing Angular application, and
asserts that misspelled cell/body/header context properties fail strict Angular compilation.
