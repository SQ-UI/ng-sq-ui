# DatatableModule

> Applies to **3.x** (Angular 22).

A small data table with automatic or explicit columns, typed cell templates, table-owned sorting
and pagination, and optional full-header/body replacement. The additions below ship in **3.1.0**;
automatic rendering and legacy append templates remain supported.

!> Available as standalone package [`@sq-ui/ng-datatable`](https://www.npmjs.com/package/@sq-ui/ng-datatable) — it depends on `@sq-ui/ng-sq-common`.

[Open the interactive demo](https://sq-ui.dev/#/datatable) · [Standalone code examples](examples.md)

<div class="docs-preview" data-demo-preview="tables">
  <div class="docs-preview-toolbar"><span>Live preview</span><a href="https://sq-ui.dev/#/embed/tables" target="_blank" rel="noopener">Open example ↗</a></div>
  <iframe src="https://sq-ui.dev/#/embed/tables" title="Sortable table interactive preview" loading="lazy" height="560"></iframe>
</div>

## sq-datatable

The component is generic over the row type, so `items`, `paginatedCollection` and `pageChange` keep the
type of the collection you pass in:

```html
<sq-datatable
  [items]="items()"
  [paginatorConfig]="paginatorConfig"
  [sortByColumns]="['id', 'title']"
  (pageChange)="loadNextPage($event)">
</sq-datatable>
```

```typescript
import type { PageChangeEvent, PaginatorConfig } from '@sq-ui/ng-sq-common';

interface ToDoItem {
  userId: number;
  id: number;
  title: string;
  completed: boolean;
}

readonly items = signal<ToDoItem[]>([]);
readonly paginatorConfig: PaginatorConfig = { itemsPerPage: 5, currentPage: 1, maxDisplayedPages: 2 };

loadNextPage($event: PageChangeEvent) {
  // $event.firstItemIndex is the index of the first visible row in `items`
}
```

### Component properties

- **`size`** (`input<Size>`): `'small' | 'medium' | 'large'`, default `'medium'`. Desktop header and data rows have minimum heights of 44px, 48px and 52px; wrapped content may grow. S follows the supplied table screenshot; M/L extend its density by 4px per size, pending their own references. The mobile card layout remains content-driven.
- **`emptyText`** (`input<string>`): optional empty message, default `''`. Renders a status message when `items` is empty, except for legacy append bodies, which retain control of their empty presentation.
- **`items`** (`input<readonly TItem[]>`): the caller-filtered rows. Defaults to `[]`. Columns are derived from `items[0]` unless explicit definitions are supplied.
- **`columns`** (`input<readonly DatatableColumnDef<TItem>[] | undefined>`): optional column order, labels, fields and sorting definitions. Explicit definitions win over inferred columns and legacy sortability inputs, including for empty collections.
- **`rowKey`** (`input<DatatableRowKey<TItem> | undefined>`): an item property or `(row) => string | number` for stable row DOM identity. Keys must be unique across the supplied collection. Omitted means the legacy page-index tracking.
- **`bodyMode`**, **`headerMode`** (`input<'append' | 'replace'>`): default `'append'`. Replacement suppresses automatic content only when the corresponding template is present.
- **`showPaginator`** (`input<boolean>`): default `true`. Hides the controls without disabling slicing; use a collection-sized page to display all rows.
- **`sortByColumns`** (`input<string[]>`): the column names the user may sort by. Defaults to `[]`
  (nothing is sortable unless `sortByAllColumns` is `true`).
- **`sortByAllColumns`** (`input<boolean>`): makes every column sortable. Defaults to `false`.
- **`paginatorConfig`** (`input<PaginatorConfig>`): configures the table-owned processing and inner `sq-paginator`.
  Optional `paginatorConfig.size` overrides the paginator size; otherwise it follows the table size.
- **`columnNames`** (`signal<DatatableColumn[]>`): the computed column list (read-only).
- **`paginatedCollection`** (`signal<TItem[]>`): the rows of the current page (read-only).
- **`onSortClicked`** (`output<SortItem>`): fires when a sortable column header is clicked.
- **`pageChange`** (`output<PageChangeEvent>`): re-emits the paginator's `pageChange`.

Sorting applies to the full supplied collection before pagination, preserves equal-value ordering,
and leaves the caller's array unchanged. Explicit columns use `compare`, then `sortAccessor`, then
the raw `field` value. Numbers compare numerically, accessor-returned Dates by timestamp, and other values through
`String.prototype.localeCompare` (`null`/`undefined` compare as empty strings). Labels and rendered
cell text never determine sorting. A sort change resets the effective page to 1.

The default page size is 10, including omitted, zero, negative or nonfinite sizes. Positive sizes
are truncated to integers. `paginatorConfig.currentPage` selects a page when that value changes;
collection changes silently clamp the displayed page without emitting navigation events. A positive
`lastPage` overrides the calculated page count for nonempty collections, preserving the legacy
ability to navigate beyond the loaded rows and receive an empty page until more items arrive.
Empty collections have page 1, zero pages and first-item index 0. User navigation emits one
`{ page, firstItemIndex }` event; sorting emits `onSortClicked` without an extra `pageChange`.

### Appearance

The supplied S reference uses 14px text with a 24px line height, 10px horizontal cell padding,
a black header with white labels, green sort bars, alternating white/Gray 1 rows and Gray 2
separators. Hovering a sortable heading turns its label green; hovering a body row fills every
cell with Brand Light. The paginator sits centered 20px below the table without an extra divider.
Sortable headings use native buttons and expose `aria-sort` on the header cell.

Override `--sq-color-table-heading`, `--sq-color-table-heading-text`, `--sq-color-table-border`,
`--sq-color-stripe`, `--sq-color-selection`, `--sq-color-brand` or `--sq-table-row-small/medium/large`
on an ancestor to customize the table. The showcase includes an eight-column S reference,
three density examples and the existing custom-template/empty states.

### Typed custom cells (3.1+)

Import `DatatableComponent`, `DatatableCellDirective` and the `DatatableColumnDef` type from
`@sq-ui/ng-datatable` or the umbrella package. Define column IDs independently of row fields:

```typescript
readonly columns: DatatableColumnDef<User>[] = [
  { id: 'person', header: 'Name', field: 'name', sortable: true },
  { id: 'status', header: 'Status', field: 'active', sortable: true },
  { id: 'actions', header: 'Actions' },
];
```

```html
<sq-datatable #people [items]="filteredUsers()" [columns]="columns" rowKey="id"
  [paginatorConfig]="{ itemsPerPage: 6 }">
  <ng-template [sqDatatableCell]="people" column="status" let-user>
    <strong>{{ user.active ? 'Active' : 'Inactive' }}</strong>
  </ng-template>
  <ng-template [sqDatatableCell]="people" column="actions" let-user>
    <button type="button" (click)="edit(user)">Edit {{ user.name }}</button>
  </ng-template>
</sq-datatable>
```

The table generates one row per visible item and one cell per resolved column. Templates supply
cell contents; uncustomized columns retain their default string rendering. Fieldless action columns
need no fake row property. Generated `data-heading` values use the display header for mobile cards.

`[sqDatatableCell]="people"` anchors row inference to the owning table. Angular strict templates
check the row type through the directive's context guard. Template context fields are:

| Context | Value |
|---|---|
| `$implicit`, `row` | Original typed row, available as `let-user` or `let-user="row"` |
| `value` | Raw field value (`unknown`), or `undefined` for a fieldless column |
| `column` | The resolved `DatatableColumnDef<User>` |
| `rowIndex` | Zero-based index within the complete supplied-and-sorted collection |
| `pageIndex` | Zero-based index within the visible page |

### Body and header replacement (3.1+)

Import `DatatableBodyDirective` or `DatatableHeaderDirective` for the corresponding template.
Replacement bodies take precedence over cell templates and receive the same processed rows:

```html
<sq-datatable #people [items]="filteredUsers()" [columns]="columns" bodyMode="replace"
  [paginatorConfig]="{ itemsPerPage: 6 }">
  <ng-template sq-datatable-body [sqDatatableBodyOf]="people" let-rows>
    @for (user of rows; track user.id) {
      <tr><td data-heading="Name">{{ user.name }}</td>
        <td data-heading="Status">{{ user.active ? 'Active' : 'Inactive' }}</td>
        <td data-heading="Actions"><button type="button" (click)="edit(user)">Edit</button></td></tr>
    }
  </ng-template>
</sq-datatable>
```

`DatatableBodyContext<T>` exposes `$implicit`/`rows` (the readonly visible rows), `columns`,
`totalItems` (before paging), one-based `page` and `pageSize`. Do not slice these rows again.
On an empty collection the replacement template still receives `rows: []`; configured `emptyText`
is displayed once after the table. Append-mode custom bodies retain their existing empty-state control.

`DatatableHeaderContext<T>` exposes `$implicit`/`columns`, `sortState` and `activeSortColumn`.
Use `headerMode="replace"` with `sq-datatable-header [sqDatatableHeaderOf]="people"` to suppress
the automatic header row. A replacement header can keep native sortable buttons with:

```html
<ng-template sq-datatable-header [sqDatatableHeaderOf]="people" let-columns let-active="activeSortColumn" let-sort="sortState">
  <tr>@for (column of columns; track column.id) {
    <th sq-datatable-column [name]="column.id" [label]="column.header"
      [isSortable]="!!column.sortable" [activeSortColumn]="active" [activeSortState]="sort"
      (onSortClicked)="people.sortByField($event)"></th>
  }</tr>
</ng-template>
```

Import `DatatableColumnComponent` for these header cells. On mobile, headers are hidden by the
card layout; provide an application sort control calling `people.sortByField` when needed.

Invalid configuration throws a descriptive error: `SQ_DATATABLE_COLUMN` for duplicate/empty IDs
or sortable columns without a source, `SQ_DATATABLE_ROW_KEY` for duplicate/invalid supplied keys,
and `SQ_DATATABLE_TEMPLATE` for duplicate templates, unknown column IDs or foreign table anchors.
Inferred-column template IDs are checked after data arrives; explicit columns can be checked while empty.

### Legacy append templates and intentional external processing

Import `DatatableHeaderDirective` and `DatatableBodyDirective` alongside `DatatableComponent`.
The default append modes render templates once after automatic content. Existing templates without
an inference anchor still work. If an application intentionally owns external sorting and paging,
it can keep the following legacy pattern; new table-owned compositions should use the APIs above:

```html
<sq-datatable>
  <ng-template sq-datatable-header>
    <tr>
      <th>ID</th><th>Title</th>
    </tr>
  </ng-template>

  <ng-template sq-datatable-body>
    @for (row of items(); track row.id) {
      <tr>
        <td data-heading="ID">{{ row.id }}</td>
        <td data-heading="Title">{{ row.title }}</td>
      </tr>
    }
  </ng-template>
</sq-datatable>
```

The caller owns sorting and pagination for these custom rows. `data-heading` supplies each cell's label in the mobile card layout. The optional `emptyText` message is suppressed whenever a custom body is present. See the working custom-body example in [component playground](https://sq-ui.dev/#/preview).

## sq-datatable-row

Selector `tr[sq-datatable-row]` — the row used internally by `sq-datatable`. Renders one cell per key of
`rowItem` (values are stringified, `null`/`undefined` render as empty).

```html
<tr sq-datatable-row [rowItem]="item"></tr>
```

- **`rowItem`** (`input<unknown>`): the row object. Any object works — the keys come from the object.
- **`columns`** (`input<readonly string[] | undefined>`): explicit column order. When omitted, the row's own keys are used; the containing datatable supplies its header keys so rows stay aligned.

## sq-datatable-column

Selector `th[sq-datatable-column]` — a sortable column header.

```html
<th sq-datatable-column name="id" [isSortable]="true" (onSortClicked)="sortByField($event)"></th>
```

- **`name`** (`input<string>`): the column (property) name.
- **`label`** (`input<string | undefined>`): optional display and accessible label. Defaults to `name`; `name` remains the sort ID.
- **`activeSortState`** (`input<SortItem | null | undefined>`): optional table sort state, used to keep direction, `aria-sort` and the next click in sync with programmatic sorts. Leave unbound for legacy independent header state.
- **`isSortable`** (`input<boolean>`): shows the sort affordance and emits on click. Defaults to `false`.
- **`onSortClicked`** (`output<SortItem>`): the new sort state; the component cycles
  `ascending → descending → unsorted` (`isSortedByAscending` is `true`, `false`, then `undefined`).

## Interfaces

### DatatableColumn

```typescript
interface DatatableColumn {
  name: string;
  canBeSortedAgainst: boolean;
}
```

### SortItem

```typescript
interface SortItem {
  name: string;
  isSortedByAscending?: boolean;   // true = asc, false = desc, undefined = unsorted
}
```

The `name` of a `SortItem` is the column ID; inferred columns use their field name as the ID.
`DatatableColumn` remains the legacy `{ name, canBeSortedAgainst }` metadata interface.
New exports are `DatatableColumnDef<T>`, `DatatableSortValue`, `DatatableRowKey<T>`,
`DatatableTemplateMode` and the three typed template contexts. See the
[3.1 migration and release notes](datatable-3.1-migration.md).
