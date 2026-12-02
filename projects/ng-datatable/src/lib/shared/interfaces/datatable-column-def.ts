/** Values returned by a column's sort accessor. */
export type DatatableSortValue = string | number | boolean | Date | null | undefined;

/** Explicit column order, presentation and sorting, independent of row property names. */
export interface DatatableColumnDef<TItem> {
  readonly id: string;
  readonly header: string;
  readonly field?: Extract<keyof TItem, string>;
  readonly sortable?: boolean;
  readonly sortAccessor?: (row: TItem) => DatatableSortValue;
  readonly compare?: (left: TItem, right: TItem) => number;
}

export type DatatableRowKey<TItem> = Extract<keyof TItem, string> | ((row: TItem) => string | number);
export type DatatableTemplateMode = 'append' | 'replace';
