import type { DatatableColumnDef } from './datatable-column-def';
import type { SortItem } from './sort-item';

export interface DatatableCellContext<TItem> {
  readonly $implicit: TItem;
  readonly row: TItem;
  readonly value: unknown;
  readonly column: DatatableColumnDef<TItem>;
  /** Zero-based index in the entire sorted collection. */
  readonly rowIndex: number;
  /** Zero-based index within the visible page. */
  readonly pageIndex: number;
}

export interface DatatableBodyContext<TItem> {
  readonly $implicit: readonly TItem[];
  readonly rows: readonly TItem[];
  readonly columns: readonly DatatableColumnDef<TItem>[];
  readonly totalItems: number;
  /** One-based effective page, including when the collection is empty. */
  readonly page: number;
  readonly pageSize: number;
}

export interface DatatableHeaderContext<TItem> {
  readonly $implicit: readonly DatatableColumnDef<TItem>[];
  readonly columns: readonly DatatableColumnDef<TItem>[];
  readonly sortState: Readonly<SortItem> | null;
  readonly activeSortColumn: string | null;
}
