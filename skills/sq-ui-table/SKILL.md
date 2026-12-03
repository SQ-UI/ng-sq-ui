---
name: sq-ui-table
description: Compose ng-sq-ui tables with search, filters, sorting, pagination and row actions.
---

Read the datatable API for the requested library snapshot. In 3.1+, pass the real caller-filtered collection through `items` and define `DatatableColumnDef<T>[]` when headers, fields, sort IDs or action columns differ. Search and business filters belong to the application; the table sorts the full collection before paging it.

Use `[sqDatatableCell]="table" column="id" let-row` for rich values and actions. Import `DatatableCellDirective` alongside `DatatableComponent`. The table creates rows/cells and supplies the original typed row, raw `value`, column definition, global `rowIndex` and page-local `pageIndex`. Supply `rowKey` for stable identity. Sort with `compare`, then `sortAccessor`, then the raw field; never sort rendered text.

For complete replacement, use `bodyMode="replace"` and `sq-datatable-body [sqDatatableBodyOf]="table" let-rows`; iterate the supplied visible rows without slicing them again. Header replacement uses `headerMode="replace"` and `[sqDatatableHeaderOf]="table"`, with resolved columns and sort state. Import the corresponding body/header directive. Set `data-heading` labels on replacement cells. Cell templates supply content; a replacement body supplies its own table rows and takes precedence over cell templates.

Both template modes default to `append` for legacy compatibility. Replacement without a template falls back to automatic rendering. `showPaginator=false` hides controls while retaining table-owned page computation; showing all rows requires a collection-sized `paginatorConfig.itemsPerPage`. Keep sort controls available on mobile through `table.sortByField`, since mobile cards hide table headers. Use the CRUD recipe for a working composition.

For 3.0.2 snapshots, the new APIs are unavailable: legacy appended custom bodies still own their processing. Use the versioned recipe and metadata rather than copying a 3.1 example into that application.

Verify sorting across the full filtered collection, page boundaries, no results, deletion on the last page and edit/save consistency. Server-backed data needs an explicit query/total contract.
