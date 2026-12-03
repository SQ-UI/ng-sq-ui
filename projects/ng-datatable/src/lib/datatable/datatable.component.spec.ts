import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, signal } from '@angular/core';
import { DatatableComponent } from './datatable.component';
import { DatatableColumnComponent } from '../datatable-column/datatable-column.component';
import { DatatableRowComponent } from '../datatable-row/datatable-row.component';
import { DatatableBodyDirective } from '../directives/datatable-body.directive';
import { DatatableHeaderDirective } from '../directives/datatable-header.directive';

interface DummyRecord {
  id: number;
  additionalField: string;
}

@Component({
  standalone: true,
  imports: [DatatableComponent, DatatableBodyDirective],
  template: `<sq-datatable emptyText="No records"><ng-template sq-datatable-body><tr><td>Custom content</td></tr></ng-template></sq-datatable>`,
})
class EmptyCustomBodyHost {}

@Component({
  imports: [DatatableComponent, DatatableBodyDirective, DatatableHeaderDirective],
  template: `<sq-datatable [items]="items">
    <ng-template sq-datatable-header><tr class="custom-header"><th>Extra heading</th></tr></ng-template>
    <ng-template sq-datatable-body><tr class="custom-body"><td>Extra row</td></tr></ng-template>
  </sq-datatable>`,
})
class LegacyAppendHost {
  readonly items = [{ id: 1 }, { id: 2 }];
}

describe('Datatable compatibility contracts', () => {
  it('appends legacy templates after automatic headers and rows', async () => {
    const fixture = TestBed.createComponent(LegacyAppendHost);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('thead tr').length).toBe(2);
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(3);
    expect(fixture.nativeElement.querySelector('thead tr:last-child').className).toBe('custom-header');
    expect(fixture.nativeElement.querySelector('tbody tr:last-child').className).toBe('custom-body');
  });

  it.each([undefined, 0, NaN])('uses ten rows for an omitted or falsy page size (%s)', async itemsPerPage => {
    const fixture = TestBed.createComponent(DatatableComponent);
    fixture.componentRef.setInput('items', generateDummyCollection(25));
    fixture.componentRef.setInput('paginatorConfig', { itemsPerPage });
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.paginatedCollection().length).toBe(10);
  });

  it('supports all rows on one page using a collection-sized page', async () => {
    const fixture = TestBed.createComponent(DatatableComponent);
    const items = generateDummyCollection(25);
    fixture.componentRef.setInput('items', items);
    fixture.componentRef.setInput('paginatorConfig', { itemsPerPage: items.length });
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.paginatedCollection()).toEqual(items);
  });

  it('honors lastPage beyond loaded items and emits navigation once with the original shape', async () => {
    const fixture = TestBed.createComponent(DatatableComponent);
    fixture.componentRef.setInput('items', generateDummyCollection(10));
    fixture.componentRef.setInput('paginatorConfig', { itemsPerPage: 5, lastPage: 8 });
    const pageChange = vi.fn();
    fixture.componentInstance.pageChange.subscribe(pageChange);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.nativeElement.querySelector('[aria-label="Last page"]').click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.paginatedCollection()).toEqual([]);
    expect(pageChange.mock.calls).toEqual([[{ page: 8, firstItemIndex: 35 }]]);
    fixture.componentRef.setInput('items', generateDummyCollection(40));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.paginatedCollection()).toEqual(generateDummyCollection(40).slice(35));
    expect(pageChange).toHaveBeenCalledTimes(1);
  });

  it('clamps the rendered page silently after collection shrink and honors external page changes', async () => {
    const fixture = TestBed.createComponent(DatatableComponent);
    fixture.componentRef.setInput('items', generateDummyCollection(12));
    fixture.componentRef.setInput('paginatorConfig', { itemsPerPage: 5, currentPage: 3 });
    const pageChange = vi.fn();
    fixture.componentInstance.pageChange.subscribe(pageChange);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.paginatedCollection()).toEqual(generateDummyCollection(12).slice(10));
    fixture.componentRef.setInput('items', generateDummyCollection(7));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.paginatedCollection()).toEqual(generateDummyCollection(7).slice(5));
    expect(fixture.nativeElement.querySelector('[aria-current="page"]').textContent.trim()).toBe('2');
    expect(pageChange).not.toHaveBeenCalled();
    fixture.componentRef.setInput('paginatorConfig', { itemsPerPage: 5, currentPage: 1 });
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.paginatedCollection()).toEqual(generateDummyCollection(7).slice(0, 5));
    expect(pageChange).not.toHaveBeenCalled();
  });
});

describe('Datatable empty presentation', () => {
  it('shows an opt-in message for no records and removes it when data arrives', async () => {
    const fixture = TestBed.createComponent(DatatableComponent);
    fixture.componentRef.setInput('emptyText', 'No records');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=status]')?.textContent).toBe('No records');
    fixture.componentRef.setInput('items', [{ name: 'Loaded row' }]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[role=status]')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Loaded row');
  });

  it('leaves custom body templates in control even when the items input is empty', () => {
    const fixture = TestBed.createComponent(EmptyCustomBodyHost);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=status]')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Custom content');
  });
});

function generateDummyCollection(numberOfRecords: number, startFrom: number = 1): DummyRecord[] {
  const collection: DummyRecord[] = [];
  let i = startFrom;
  while (i <= numberOfRecords) {
    collection.push({
      id: i,
      additionalField: 'somestring' + i
    });

    i++;
  }

  return collection;
}

@Component({
  standalone: true,
  imports: [DatatableComponent],
  template: `
    <sq-datatable
      [items]="items()"
      [paginatorConfig]="paginatorConfig()"
      [sortByColumns]="sortByColumns()"
      [sortByAllColumns]="sortByAllColumns()">
    </sq-datatable>
  `
})
class TestHostComponent {
  items = signal<any[]>([]);
  paginatorConfig = signal<any>({});
  sortByColumns = signal<string[]>([]);
  sortByAllColumns = signal<boolean>(false);
}

describe('DatatableComponent', () => {
  let hostComponent: TestHostComponent;
  let hostFixture: ComponentFixture<TestHostComponent>;
  let datatableComponent: DatatableComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TestHostComponent,
        DatatableComponent,
        DatatableColumnComponent,
        DatatableRowComponent
      ]
    })
      .compileComponents();
  });

  beforeEach(() => {
    hostFixture = TestBed.createComponent(TestHostComponent);
    hostComponent = hostFixture.componentInstance;
    datatableComponent = hostFixture.debugElement.children[0].componentInstance;
    hostFixture.detectChanges();
  });

  it('should create', () => {
    expect(datatableComponent).toBeDefined();
  });

  it('should display items as table rows', async () => {
    const itemsCount = 30;

    hostComponent.items.set(generateDummyCollection(itemsCount));
    hostComponent.paginatorConfig.set({
      itemsPerPage: 5
    });

    hostFixture.detectChanges();

    await hostFixture.whenStable();
    hostFixture.detectChanges();

    expect(datatableComponent.items().length === itemsCount)
      .toBe(true);
  });

  it('should get the props of the first object and render them as columns', () => {
    const itemsCount = 50;
    hostComponent.items.set(generateDummyCollection(itemsCount));

    hostFixture.detectChanges();

    expect(Object.keys(datatableComponent.items()[0] as object).length === datatableComponent.columnNames().length)
      .toBe(true);
  });

  it('should enable sorting for specified column name', () => {
    const itemsCount = 50;
    const sortableColumnName = 'id';
    hostComponent.items.set(generateDummyCollection(itemsCount));
    hostComponent.sortByColumns.set([sortableColumnName]);

    hostFixture.detectChanges();

    const sortableColumn = datatableComponent.columnNames().find((column) => {
      return column.name === sortableColumnName;
    });

    const areAllOtherColumnsUnsortable = datatableComponent.columnNames().filter((column) => {
      return column.name !== sortableColumnName;
    })
      .every((column) => {
        return !column.canBeSortedAgainst;
      });

    expect(sortableColumn).toBeDefined();
    expect(sortableColumn!.canBeSortedAgainst)
      .toBe(true);
    expect(areAllOtherColumnsUnsortable)
      .toBe(true);
  });

  describe('sorting', () => {
    const renderedIds = (): number[] =>
      datatableComponent.paginatedCollection().map(item => (item as DummyRecord).id);

    beforeEach(async () => {
      hostComponent.items.set(generateDummyCollection(10));
      hostComponent.paginatorConfig.set({ itemsPerPage: 5 });
      hostComponent.sortByColumns.set(['id']);
      hostFixture.detectChanges();
      await hostFixture.whenStable();
    });

    it('should sort the whole collection, not only the visible page', async () => {
      datatableComponent.sortByField({ name: 'id', isSortedByAscending: false });
      hostFixture.detectChanges();
      await hostFixture.whenStable();

      expect(renderedIds()).toEqual([10, 9, 8, 7, 6]);
    });

    it('should keep the sort when the page changes', async () => {
      datatableComponent.sortByField({ name: 'id', isSortedByAscending: false });
      hostFixture.detectChanges();
      await hostFixture.whenStable();

      const pageButtons: HTMLButtonElement[] = Array.from(
        hostFixture.nativeElement.querySelectorAll('[data-btn-type="page-num"] button')
      );
      pageButtons[1].click();
      hostFixture.detectChanges();
      await hostFixture.whenStable();

      expect(renderedIds()).toEqual([5, 4, 3, 2, 1]);
    });

    it('should restore the original order when the sort direction is cleared', async () => {
      datatableComponent.sortByField({ name: 'id', isSortedByAscending: false });
      hostFixture.detectChanges();
      datatableComponent.sortByField({ name: 'id', isSortedByAscending: undefined });
      hostFixture.detectChanges();
      await hostFixture.whenStable();

      expect(renderedIds()).toEqual([1, 2, 3, 4, 5]);
      expect(datatableComponent.activeSortColumn()).toBeNull();
    });
  });
});
