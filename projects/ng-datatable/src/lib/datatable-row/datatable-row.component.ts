import { Component, computed, input, ChangeDetectionStrategy, ViewEncapsulation, TemplateRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import type { DatatableColumnDef } from '../shared/interfaces/datatable-column-def';
import type { DatatableCellContext } from '../shared/interfaces/datatable-template-context';

@Component({
  selector: '[sq-datatable-row]',
  imports: [NgTemplateOutlet],
  templateUrl: './datatable-row.component.html',
  styleUrls: ['./datatable-row.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DatatableRowComponent<TItem = unknown> {
  /** The row is rendered generically: any object works, the keys come from the object itself. */
  readonly rowItem = input<TItem>();
  readonly columnDefinitions = input<readonly DatatableColumnDef<TItem>[] | undefined>(undefined);
  readonly cellTemplates = input<ReadonlyMap<string, TemplateRef<DatatableCellContext<TItem>>>>(new Map());
  readonly rowIndex = input(0);
  readonly pageIndex = input(0);
  /**
   * Column order to render. `sq-datatable` passes the header's columns so every row lines up with
   * them; when unbound, the row's own keys are used.
   */
  readonly columns = input<readonly string[] | undefined>(undefined);

  readonly columnKeys = computed<readonly string[]>(() => {
    const columns = this.columns();
    if (columns) {
      return columns;
    }

    const item = this.rowItem();
    return item ? Object.keys(item as Record<string, unknown>) : [];
  });

  readonly renderedColumns = computed(() => this.columnDefinitions() ?? this.columnKeys().map(name => ({
    id: name, header: name, field: name as Extract<keyof TItem, string>,
  })));

  protected cellContext(column: DatatableColumnDef<TItem>): DatatableCellContext<TItem> {
    const row = this.rowItem()!;
    return {
      $implicit: row, row, column,
      value: column.field === undefined ? undefined : (row as Record<string, unknown>)[column.field],
      rowIndex: this.rowIndex(), pageIndex: this.pageIndex(),
    };
  }

  /** Cell text per column; interpolating an object rendered `[object Object]`, so stringify once. */
  readonly cells = computed<Record<string, string>>(() => {
    const item = this.rowItem();
    if (!item) {
      return {};
    }

    return Object.fromEntries(
      Object.entries(item as Record<string, unknown>)
        .map(([key, value]) => [key, value === null || value === undefined ? '' : String(value)])
    );
  });
}
