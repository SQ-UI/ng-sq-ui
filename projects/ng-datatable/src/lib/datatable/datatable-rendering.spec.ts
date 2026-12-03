import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { PaginatorConfig } from '@sq-ui/ng-sq-common';
import { DatatableComponent } from './datatable.component';
import { DatatableColumnComponent } from '../datatable-column/datatable-column.component';
import { DatatableCellDirective } from '../directives/datatable-cell.directive';
import { DatatableBodyDirective } from '../directives/datatable-body.directive';
import { DatatableHeaderDirective } from '../directives/datatable-header.directive';
import type { DatatableColumnDef, DatatableRowKey } from '../shared/interfaces/datatable-column-def';

interface Person { id: number; name: string; status: string; score: number; created: Date }
const people: Person[] = ['Delta', 'Alpha', 'Charlie', 'Bravo', 'Echo'].map((name, index) => ({
  id: index + 1, name, status: index % 2 ? 'Active' : 'Pending', score: [10, 2, 10, 1, 20][index],
  created: new Date(2026, index, 1),
}));
const columns: DatatableColumnDef<Person>[] = [
  { id: 'person', header: 'Full name', field: 'name', sortable: true },
  { id: 'status', header: 'Account status', field: 'status', sortable: true },
  { id: 'actions', header: 'Actions' },
];

@Component({
  imports: [DatatableComponent, DatatableColumnComponent, DatatableCellDirective, DatatableBodyDirective, DatatableHeaderDirective],
  template: `<sq-datatable #table [items]="items()" [columns]="columns()" [rowKey]="rowKey()"
    [paginatorConfig]="config()" [showPaginator]="showPaginator()" emptyText="No people"
    [bodyMode]="mode()" [headerMode]="mode()">
    <ng-template [sqDatatableCell]="owner() ?? table" column="status" let-person let-value="value"
      let-row="row" let-rowIndex="rowIndex" let-pageIndex="pageIndex">
      <strong class="status" [attr.data-index]="rowIndex" [attr.data-page-index]="pageIndex">{{ person.status }} / {{ value }} / {{ row.id }}</strong>
    </ng-template>
    <ng-template [sqDatatableCell]="table" column="actions" let-person let-value="value">
      <button type="button" [attr.data-id]="person.id" (click)="edited.set(person)">Edit {{ person.name }}{{ value }}</button>
    </ng-template>
    @if (duplicate()) { <ng-template [sqDatatableCell]="table" column="status">Duplicate</ng-template> }
    @if (unknown()) { <ng-template [sqDatatableCell]="table" column="missing">Unknown</ng-template> }
    @if (replacement()) {
      <ng-template sq-datatable-header [sqDatatableHeaderOf]="table" let-columns let-active="activeSortColumn" let-sort="sortState">
        <tr class="replacement-header">@for (column of columns; track column.id) {
          <th sq-datatable-column [name]="column.id" [label]="column.header" [isSortable]="!!column.sortable"
            [activeSortColumn]="active" [activeSortState]="sort" (onSortClicked)="table.sortByField($event)"></th>
        }</tr>
      </ng-template>
      <ng-template sq-datatable-body [sqDatatableBodyOf]="table" let-rows let-total="totalItems" let-page="page" let-size="pageSize">
        <tr class="summary"><td colspan="3">{{ rows.length }} / {{ total }} / {{ page }} / {{ size }}</td></tr>
        @for (person of rows; track person.id) { <tr class="replacement-row"><td colspan="3">{{ person.name }}</td></tr> }
      </ng-template>
    }
  </sq-datatable>`,
})
class RenderingHost {
  readonly table = viewChild.required<DatatableComponent<Person>>('table');
  readonly items = signal<readonly Person[]>(people);
  readonly columns = signal<readonly DatatableColumnDef<Person>[]>(columns);
  readonly config = signal<PaginatorConfig>({ itemsPerPage: 2 });
  readonly rowKey = signal<DatatableRowKey<Person> | undefined>('id');
  readonly showPaginator = signal(true);
  readonly mode = signal<'append' | 'replace'>('append');
  readonly replacement = signal(false);
  readonly duplicate = signal(false);
  readonly unknown = signal(false);
  readonly owner = signal<DatatableComponent<Person> | null>(null);
  readonly edited = signal<Person | null>(null);
}

describe('Datatable typed rendering', () => {
  function setup() {
    const fixture = TestBed.createComponent(RenderingHost);
    fixture.detectChanges();
    return { fixture, host: fixture.componentInstance, table: fixture.componentInstance.table(), root: fixture.nativeElement as HTMLElement };
  }

  it('renders one row per visible item, typed cell contents and fieldless actions', () => {
    const { root, host } = setup();
    expect(root.querySelectorAll('tbody tr').length).toBe(2);
    expect(root.querySelectorAll('tbody td').length).toBe(6);
    expect(root.querySelectorAll('sq-paginator').length).toBe(1);
    expect(Array.from(root.querySelectorAll('th')).map(th => th.textContent?.trim())).toEqual(['Full name', 'Account status', 'Actions']);
    expect(root.querySelector('td')?.textContent?.trim()).toBe('Delta');
    expect(root.querySelector('.status')?.textContent).toBe('Pending / Pending / 1');
    expect(root.querySelectorAll('td')[1].getAttribute('data-heading')).toBe('Account status');
    expect(root.querySelector('th')?.getAttribute('scope')).toBe('col');
    (root.querySelector('button[data-id="1"]') as HTMLButtonElement).click();
    expect(host.edited()).toBe(people[0]);
  });

  it('sorts the whole collection by ID, resets a later page, emits once and leaves source items intact', async () => {
    const { fixture, root, table, host } = setup();
    const pageChange = vi.fn();
    const sorted = vi.fn();
    table.pageChange.subscribe(pageChange);
    table.onSortClicked.subscribe(sorted);
    (root.querySelector('[aria-label="Next page"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(table.currentPage()).toBe(2);
    expect(root.querySelector('.status')?.getAttribute('data-index')).toBe('2');
    expect(root.querySelector('.status')?.getAttribute('data-page-index')).toBe('0');
    (root.querySelector('[aria-label="Sort by Full name"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(table.paginatedCollection().map(row => row.name)).toEqual(['Alpha', 'Bravo']);
    expect(table.currentPage()).toBe(1);
    expect(root.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe('1');
    expect(root.querySelector('th')?.getAttribute('aria-sort')).toBe('ascending');
    expect(sorted.mock.calls).toEqual([[{ name: 'person', isSortedByAscending: true }]]);
    expect(pageChange.mock.calls).toEqual([[{ page: 2, firstItemIndex: 2 }]]);
    expect(host.items()).toBe(people);
    expect(people.map(row => row.name)).toEqual(['Delta', 'Alpha', 'Charlie', 'Bravo', 'Echo']);
  });

  it('uses compare, then accessor, then raw fields, with stable equal values and date ordering', () => {
    const { fixture, host, table } = setup();
    const setSort = (definition: DatatableColumnDef<Person>) => {
      host.columns.set([definition, ...columns.slice(1)]);
      fixture.detectChanges();
      table.sortByField({ name: 'person', isSortedByAscending: true });
      fixture.detectChanges();
    };
    setSort({ ...columns[0], field: 'score' });
    expect(table.sortedItems().map(row => row.id)).toEqual([4, 2, 1, 3, 5]);
    setSort({ ...columns[0], sortAccessor: row => row.created });
    expect(table.sortedItems().map(row => row.id)).toEqual([1, 2, 3, 4, 5]);
    setSort({ ...columns[0], sortAccessor: row => -row.score, compare: (a, b) => b.id - a.id });
    expect(table.sortedItems().map(row => row.id)).toEqual([5, 4, 3, 2, 1]);
  });

  it('announces programmatic sort direction and continues the header cycle from that state', () => {
    const { fixture, table, root } = setup();
    table.sortByField({ name: 'person', isSortedByAscending: false });
    fixture.detectChanges();
    expect(root.querySelector('th')?.getAttribute('aria-sort')).toBe('descending');
    (root.querySelector('[aria-label="Sort by Full name"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(table.sortState()?.isSortedByAscending).toBeUndefined();
    expect(root.querySelector('th')?.getAttribute('aria-sort')).toBe('none');
  });

  it('clamps after filtering and deleting the last item, while hidden controls keep processing pages', () => {
    const { fixture, host, table, root } = setup();
    host.showPaginator.set(false);
    host.config.set({ itemsPerPage: 2, currentPage: 3 });
    fixture.detectChanges();
    expect(root.querySelector('sq-paginator')).toBeNull();
    expect(table.paginatedCollection().map(row => row.id)).toEqual([5]);
    host.items.set(people.slice(0, 4));
    fixture.detectChanges();
    expect(table.currentPage()).toBe(2);
    expect(table.paginatedCollection().map(row => row.id)).toEqual([3, 4]);
    host.items.set([people[0]]);
    fixture.detectChanges();
    expect(table.currentPage()).toBe(1);
    table.sortByField({ name: 'person', isSortedByAscending: false });
    expect(table.paginatedCollection()).toEqual([people[0]]);
  });

  it('keeps headers and one empty status with no items and valid empty-page indices', () => {
    const { fixture, host, table, root } = setup();
    host.items.set([]);
    fixture.detectChanges();
    expect(root.querySelectorAll('th').length).toBe(3);
    expect(root.querySelectorAll('tbody tr').length).toBe(0);
    expect(root.querySelectorAll('[role="status"]').length).toBe(1);
    expect(table.currentPage()).toBe(1);
    expect(table.firstItemIndex()).toBe(0);
    expect(table.pageCount()).toBe(0);
  });

  it('replaces headers and body once, preserves custom sorting and supplies processed body state', () => {
    const { fixture, host, root, table } = setup();
    host.replacement.set(true);
    host.mode.set('replace');
    fixture.detectChanges();
    expect(root.querySelectorAll('thead tr').length).toBe(1);
    expect(root.querySelectorAll('tr[sq-datatable-row]').length).toBe(0);
    expect(root.querySelector('.status')).toBeNull();
    expect(root.querySelectorAll('.replacement-row').length).toBe(2);
    expect(root.querySelector('.summary')?.textContent).toBe('2 / 5 / 1 / 2');
    (root.querySelector('[aria-label="Sort by Full name"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(table.paginatedCollection()[0].name).toBe('Alpha');
    expect(root.querySelector('.replacement-row')?.textContent).toBe('Alpha');
    host.items.set([]);
    fixture.detectChanges();
    expect(root.querySelector('.summary')?.textContent).toBe('0 / 0 / 1 / 2');
    expect(root.querySelectorAll('[role="status"]').length).toBe(1);
  });

  it('falls back to automatic rendering when replacement templates are absent', () => {
    const { fixture, host, root } = setup();
    host.mode.set('replace');
    fixture.detectChanges();
    expect(root.querySelectorAll('thead tr').length).toBe(1);
    expect(root.querySelectorAll('tr[sq-datatable-row]').length).toBe(2);
  });

  it('preserves row DOM identity across sorting, edits and refreshed row objects', () => {
    const { fixture, host, root, table } = setup();
    host.config.set({ itemsPerPage: people.length });
    fixture.detectChanges();
    const original = root.querySelector('button[data-id="1"]')!.closest('tr');
    table.sortByField({ name: 'person', isSortedByAscending: true });
    fixture.detectChanges();
    expect(root.querySelector('button[data-id="1"]')!.closest('tr')).toBe(original);
    host.rowKey.set(row => row.id);
    host.items.set(people.map(row => ({ ...row, name: row.id === 1 ? 'Updated' : row.name })));
    fixture.detectChanges();
    expect(root.querySelector('button[data-id="1"]')!.closest('tr')).toBe(original);
    expect(original?.textContent).toContain('Updated');
  });

  it.each(['id', (row: Person) => row.id] as const)('keeps focus and row identity after immutable updates with key %s', key => {
    const { fixture, host, root, table } = setup();
    host.rowKey.set(key);
    host.config.set({ itemsPerPage: people.length });
    fixture.detectChanges();
    const button = root.querySelector<HTMLButtonElement>('button[data-id="1"]')!;
    const row = button.closest('tr');
    button.focus();
    expect(document.activeElement).toBe(button);
    host.items.set(people.map(person => ({ ...person, name: person.id === 1 ? 'Updated' : person.name })));
    // The differ may request the key of a row no longer present in items().
    expect(table.trackRow(0, people[0])).toBe(1);
    fixture.detectChanges();
    expect(root.querySelector('button[data-id="1"]')?.closest('tr')).toBe(row);
    expect(document.activeElement).toBe(button);
    host.items.update(items => [...items].reverse().map(person => ({ ...person })));
    fixture.detectChanges();
    expect(document.activeElement).toBe(button);
    host.items.update(items => items.filter(person => person.id !== 2));
    fixture.detectChanges();
    expect(root.querySelector('button[data-id="1"]')?.closest('tr')).toBe(row);
    expect(document.activeElement).toBe(button);
  });

  it('does not restore a control removed by filtering', () => {
    const { fixture, host, root } = setup();
    const button = root.querySelector<HTMLButtonElement>('button[data-id="1"]')!;
    button.focus();
    host.items.update(items => items.filter(person => person.id !== 1));
    fixture.detectChanges();
    expect(button.isConnected).toBe(false);
    expect(document.activeElement).toBe(document.body);
  });

  it.each([-1, Infinity, NaN, 0])('normalizes invalid page sizes (%s) without invalid ranges', value => {
    const { fixture, host, table } = setup();
    host.config.set({ itemsPerPage: value });
    fixture.detectChanges();
    expect(table.pageSize()).toBe(10);
    expect(table.paginatedCollection().length).toBe(5);
  });

  it.each([
    ['duplicate columns', (host: RenderingHost) => host.columns.set([columns[0], columns[0]]), /SQ_DATATABLE_COLUMN/],
    ['missing sort source', (host: RenderingHost) => host.columns.set([{ id: 'actions', header: 'Actions', sortable: true }]), /SQ_DATATABLE_COLUMN/],
    ['duplicate templates', (host: RenderingHost) => host.duplicate.set(true), /duplicate cell template/],
    ['unknown template column', (host: RenderingHost) => host.unknown.set(true), /unknown column/],
    ['duplicate row keys', (host: RenderingHost) => host.items.set([people[0], { ...people[0] }]), /SQ_DATATABLE_ROW_KEY/],
    ['duplicate keys in replacement bodies', (host: RenderingHost) => {
      host.replacement.set(true);
      host.mode.set('replace');
      host.items.set([people[0], { ...people[0] }]);
    }, /SQ_DATATABLE_ROW_KEY/],
  ])('diagnoses %s', (_name, change, message) => {
    const { fixture, host } = setup();
    change(host);
    expect(() => fixture.detectChanges()).toThrow(message);
  });

  it('diagnoses a cell template bound to another table', () => {
    const { fixture, host } = setup();
    host.owner.set(TestBed.createComponent(DatatableComponent<Person>).componentInstance);
    expect(() => fixture.detectChanges()).toThrow(/belongs to another table/);
  });
});

@Component({
  imports: [DatatableComponent, DatatableCellDirective],
  template: `<sq-datatable #first [items]="firstRows"><ng-template [sqDatatableCell]="first" column="id" let-row>First {{ row.id }}</ng-template></sq-datatable>
    <sq-datatable #second [items]="secondRows"><ng-template [sqDatatableCell]="second" column="id" let-row>Second {{ row.id }}</ng-template></sq-datatable>`,
})
class TwoTablesHost {
  readonly firstRows = [{ id: 1 }];
  readonly secondRows = [{ id: 2 }];
}

it('isolates templates and state for two tables on the same page', () => {
  const fixture = TestBed.createComponent(TwoTablesHost);
  fixture.detectChanges();
  const tables = fixture.nativeElement.querySelectorAll('sq-datatable');
  expect(tables[0].querySelector('tbody').textContent.trim()).toBe('First 1');
  expect(tables[1].querySelector('tbody').textContent.trim()).toBe('Second 2');
});
