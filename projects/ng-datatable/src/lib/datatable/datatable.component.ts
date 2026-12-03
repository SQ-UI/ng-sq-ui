import {
  Component, input, output, signal, computed, linkedSignal, contentChildren,
  ChangeDetectionStrategy, ViewEncapsulation, DoCheck, ElementRef, inject, afterEveryRender,
} from '@angular/core';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { PaginatorComponent, type PaginatorConfig, type PageChangeEvent, type Size } from '@sq-ui/ng-sq-common';
import { DatatableHeaderDirective } from '../directives/datatable-header.directive';
import { DatatableBodyDirective } from '../directives/datatable-body.directive';
import { DatatableCellDirective } from '../directives/datatable-cell.directive';
import type { SortItem } from '../shared/interfaces/sort-item';
import type { DatatableColumn } from '../shared/interfaces/datatable-column';
import type { DatatableColumnDef, DatatableRowKey, DatatableTemplateMode } from '../shared/interfaces/datatable-column-def';
import type { DatatableBodyContext, DatatableHeaderContext } from '../shared/interfaces/datatable-template-context';
import { DatatableRowComponent } from '../datatable-row/datatable-row.component';
import { DatatableColumnComponent } from '../datatable-column/datatable-column.component';

function asRowRecord<TItem>(item: TItem): Record<string, unknown> {
  return item as unknown as Record<string, unknown>;
}

function positiveInteger(value: number | undefined, fallback: number): number {
  return value !== undefined && Number.isFinite(value) && value >= 1 ? Math.floor(value) : fallback;
}

@Component({
  selector: 'sq-datatable',
  templateUrl: './datatable.component.html', styleUrls: ['./datatable.component.scss'],
  encapsulation: ViewEncapsulation.None, changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, PaginatorComponent, DatatableRowComponent, DatatableColumnComponent],
})
export class DatatableComponent<TItem = unknown> implements DoCheck {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly document = inject(DOCUMENT);
  private focusedControl: HTMLElement | null = null;

  constructor() {
    afterEveryRender(() => {
      const control = this.focusedControl;
      this.focusedControl = null;
      // Moving an existing row can blur its control even though its DOM survives.
      // Restore only that connected control, and only if focus fell back to body.
      if (control?.isConnected && this.host.contains(control) && this.document.activeElement === this.document.body) control.focus({ preventScroll: true });
    });
  }

  ngDoCheck(): void {
    const active = this.document.activeElement as HTMLElement | null;
    this.focusedControl = this.rowKey() !== undefined && active && this.host.contains(active) && typeof active.focus === 'function' ? active : null;
  }

  items = input<readonly TItem[]>([]);
  size = input<Size>('medium');
  emptyText = input<string>('');
  sortByAllColumns = input<boolean>(false);
  paginatorConfig = input<PaginatorConfig>({});
  sortByColumns = input<string[]>([]);
  columns = input<readonly DatatableColumnDef<TItem>[] | undefined>(undefined);
  rowKey = input<DatatableRowKey<TItem> | undefined>(undefined);
  bodyMode = input<DatatableTemplateMode>('append');
  headerMode = input<DatatableTemplateMode>('append');
  showPaginator = input<boolean>(true);

  onSortClicked = output<SortItem>();
  pageChange = output<PageChangeEvent>();
  readonly sortState = signal<SortItem | null>(null);

  private readonly bodyDirectives = contentChildren<DatatableBodyDirective<TItem>>(DatatableBodyDirective, { descendants: true });
  private readonly headerDirectives = contentChildren<DatatableHeaderDirective<TItem>>(DatatableHeaderDirective, { descendants: true });
  private readonly cellDirectives = contentChildren<DatatableCellDirective<TItem>>(DatatableCellDirective);

  /** Explicit definitions win over legacy inference and sorting inputs. */
  readonly resolvedColumns = computed<readonly DatatableColumnDef<TItem>[]>(() => {
    const columns = this.columns();
    if (columns !== undefined) {
      const ids = new Set<string>();
      for (const column of columns) {
        if (!column.id || ids.has(column.id)) throw new Error(`SQ_DATATABLE_COLUMN: column IDs must be nonempty and unique (${column.id}).`);
        ids.add(column.id);
        if (column.sortable && !column.compare && !column.sortAccessor && column.field === undefined) {
          throw new Error(`SQ_DATATABLE_COLUMN: sortable column "${column.id}" needs a field, sortAccessor or compare.`);
        }
      }
      return columns;
    }
    const first = this.items()?.[0];
    if (!first) return [];
    const all = this.sortByAllColumns();
    const sortable = this.sortByColumns() ?? [];
    return Object.keys(asRowRecord(first)).map(name => ({
      id: name, header: name, field: name as Extract<keyof TItem, string>,
      sortable: all || sortable.includes(name),
    }));
  });

  /** Compatibility view: names are sort IDs, not display labels. */
  readonly columnNames = computed<DatatableColumn[]>(() => this.resolvedColumns().map(column => ({
    name: column.id, canBeSortedAgainst: !!column.sortable,
  })));
  readonly columnKeys = computed(() => this.resolvedColumns().map(column => column.field ?? column.id));

  readonly sortedItems = computed<TItem[]>(() => {
    const items = this.items() ?? [];
    const sort = this.sortState();
    const column = this.resolvedColumns().find(column => column.id === sort?.name);
    if (!sort || sort.isSortedByAscending === undefined || (this.columns() !== undefined && !column)) return [...items];
    const direction = sort.isSortedByAscending ? 1 : -1;
    return [...items].sort((left, right) => direction * (column?.compare
      ? column.compare(left, right)
      : this.compareValues(
        column?.sortAccessor ? column.sortAccessor(left) : asRowRecord(left)[column?.field ?? sort.name],
        column?.sortAccessor ? column.sortAccessor(right) : asRowRecord(right)[column?.field ?? sort.name],
        !!column?.sortAccessor,
      )));
  });

  readonly activeSortColumn = computed(() => {
    const sort = this.sortState();
    return sort && sort.isSortedByAscending !== undefined ? sort.name : null;
  });
  readonly totalItems = computed(() => (this.items() ?? []).length);
  readonly pageSize = computed(() => positiveInteger(this.paginatorConfig().itemsPerPage, 10));
  readonly pageCount = computed(() => this.totalItems() === 0 ? 0 :
    positiveInteger(this.paginatorConfig().lastPage, Math.ceil(this.totalItems() / this.pageSize())));
  private readonly configuredPage = computed(() => this.paginatorConfig().currentPage);
  private readonly requestedPage = linkedSignal<number | undefined, number>({
    source: this.configuredPage,
    computation: (page, previous) => positiveInteger(page, previous?.value ?? 1),
  });
  readonly currentPage = computed(() => Math.min(this.requestedPage(), Math.max(1, this.pageCount())));
  readonly firstItemIndex = computed(() => (this.currentPage() - 1) * this.pageSize());

  /** Table-owned slicing also runs when the paginator is hidden. */
  readonly paginatedCollection = linkedSignal(() =>
    this.sortedItems().slice(this.firstItemIndex(), this.firstItemIndex() + this.pageSize()));

  private readonly validateRowKeys = computed(() => {
    const key = this.rowKey();
    if (key === undefined) return undefined;
    const used = new Set<string | number>();
    for (const row of this.items() ?? []) {
      const value = typeof key === 'function' ? key(row) : asRowRecord(row)[key];
      if ((typeof value !== 'string' && typeof value !== 'number') || used.has(value)) {
        throw new Error(`SQ_DATATABLE_ROW_KEY: row keys must be unique strings or numbers (${String(value)}).`);
      }
      used.add(value);
    }
    return true;
  });

  private readonly templates = computed(() => {
    // Validate supplied identity even when a replacement body owns row creation.
    this.validateRowKeys();
    const columns = this.resolvedColumns();
    const cells = new Map<string, DatatableCellDirective<TItem>['templateRef']>();
    for (const directive of this.cellDirectives()) {
      const id = directive.column();
      if (directive.sqDatatableCell() !== this) throw new Error('SQ_DATATABLE_TEMPLATE: cell template belongs to another table.');
      if (cells.has(id)) throw new Error(`SQ_DATATABLE_TEMPLATE: duplicate cell template for "${id}".`);
      if ((this.columns() !== undefined || columns.length) && !columns.some(column => column.id === id)) {
        throw new Error(`SQ_DATATABLE_TEMPLATE: unknown column "${id}".`);
      }
      cells.set(id, directive.templateRef);
    }
    const bodies = this.bodyDirectives();
    const headers = this.headerDirectives();
    if (bodies.length > 1 || headers.length > 1) throw new Error('SQ_DATATABLE_TEMPLATE: supply at most one body and one header template.');
    const body = bodies[0];
    const header = headers[0];
    if ((body?.sqDatatableBodyOf() && body.sqDatatableBodyOf() !== this) ||
        (header?.sqDatatableHeaderOf() && header.sqDatatableHeaderOf() !== this)) {
      throw new Error('SQ_DATATABLE_TEMPLATE: body or header template belongs to another table.');
    }
    return { cells, body: body?.templateRef, header: header?.templateRef };
  });
  readonly cellTemplates = computed(() => this.templates().cells);
  readonly datatableBodyTemplate = computed(() => this.templates().body);
  readonly datatableHeaderTemplate = computed(() => this.templates().header);
  readonly bodyContext = computed<DatatableBodyContext<TItem>>(() => ({
    $implicit: this.paginatedCollection(), rows: this.paginatedCollection(), columns: this.resolvedColumns(),
    totalItems: this.totalItems(), page: this.currentPage(), pageSize: this.pageSize(),
  }));
  readonly headerContext = computed<DatatableHeaderContext<TItem>>(() => ({
    $implicit: this.resolvedColumns(), columns: this.resolvedColumns(),
    sortState: this.sortState(), activeSortColumn: this.activeSortColumn(),
  }));

  trackRow(index: number, row: TItem): string | number {
    const key = this.rowKey();
    // Angular also asks for the key of the previous row during reconciliation.
    // That object may no longer be present in items() after an immutable update.
    return key === undefined ? index : typeof key === 'function' ? key(row) : asRowRecord(row)[key] as string | number;
  }

  onPageChange(event: PageChangeEvent): void {
    this.requestedPage.set(positiveInteger(event.page, 1));
    this.pageChange.emit({ page: this.currentPage(), firstItemIndex: this.firstItemIndex() });
  }

  /** Compatibility hook for callers that explicitly manage the displayed collection. */
  onPaginatedCollectionChange(collection: TItem[]): void { this.paginatedCollection.set(collection); }

  sortByField(column: SortItem): void {
    if (this.columns() !== undefined && !this.resolvedColumns().some(item => item.id === column.name && item.sortable)) {
      throw new Error(`SQ_DATATABLE_COLUMN: unknown or unsortable column "${column.name}".`);
    }
    this.sortState.set(column);
    this.requestedPage.set(1);
    this.onSortClicked.emit(column);
  }

  private compareValues(left: unknown, right: unknown, accessor: boolean): number {
    // Raw fields retain legacy number/string comparisons; accessors can return chronological Dates.
    const a = accessor && left instanceof Date ? left.getTime() : left;
    const b = accessor && right instanceof Date ? right.getTime() : right;
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    return String(a ?? '').localeCompare(String(b ?? ''));
  }
}
