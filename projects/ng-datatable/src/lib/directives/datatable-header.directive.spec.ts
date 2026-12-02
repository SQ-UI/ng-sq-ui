import { DatatableHeaderDirective } from './datatable-header.directive';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DatatableComponent } from '../datatable/datatable.component';

@Component({
  imports: [DatatableComponent, DatatableHeaderDirective],
  template: `<sq-datatable #table [items]="items" headerMode="replace">
    <ng-template sq-datatable-header [sqDatatableHeaderOf]="table" let-columns>
      <tr>@for (column of columns; track column.id) { <th>{{ column.header }}</th> }</tr>
    </ng-template>
  </sq-datatable>`,
})
class HeaderHost { readonly items = [{ id: 4 }]; }

describe('DatatableHeaderDirective', () => {
  it('supplies resolved columns without emitting an automatic header row in replace mode', () => {
    const fixture = TestBed.createComponent(HeaderHost);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('thead tr').length).toBe(1);
    expect(fixture.nativeElement.querySelector('thead th').textContent).toBe('id');
  });
});
