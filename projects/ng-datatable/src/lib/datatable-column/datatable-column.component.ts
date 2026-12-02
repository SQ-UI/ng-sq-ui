import {
  Component, input, output, linkedSignal, ChangeDetectionStrategy, ViewEncapsulation
} from '@angular/core';
import { SortItem } from '../shared/interfaces/sort-item';

@Component({
  selector: '[sq-datatable-column]',
  templateUrl: './datatable-column.component.html',
  styleUrls: ['./datatable-column.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'scope': 'col',
    '[attr.aria-sort]': 'isSortable() ? (sortState() === true ? "ascending" : sortState() === false ? "descending" : "none") : null',
  },
})
export class DatatableColumnComponent {
  readonly name = input.required<string>();
  /** Display text; `name` remains the stable sort identifier. */
  readonly label = input<string | undefined>(undefined);
  readonly isSortable = input<boolean>(false);
  /**
   * Name of the column the table is currently sorted by. When another column becomes active this
   * column drops back to "unsorted". Leave it unbound to manage each column's state independently.
   */
  readonly activeSortColumn = input<string | null | undefined>(undefined);
  /** Binds the actual table direction, including sorts initiated outside this header. */
  readonly activeSortState = input<SortItem | null | undefined>(undefined);

  readonly onSortClicked = output<SortItem>();

  /** `true` = ascending, `false` = descending, `undefined` = original order. */
  readonly sortState = linkedSignal<{
    column: string | null | undefined; state: SortItem | null | undefined;
  }, boolean | undefined>({
    source: () => ({ column: this.activeSortColumn(), state: this.activeSortState() }),
    computation: ({ column, state }, previous) => {
      if (state !== undefined) return state?.name === this.name() ? state.isSortedByAscending : undefined;
      return column !== undefined && column !== this.name() ? undefined : previous?.value;
    },
  });

  sort() {
    const current = this.sortState();
    // Cycles ascending -> descending -> original order.
    const next = current === undefined ? true : (current ? false : undefined);

    this.sortState.set(next);
    this.onSortClicked.emit({
      name: this.name(),
      isSortedByAscending: next
    });
  }
}
