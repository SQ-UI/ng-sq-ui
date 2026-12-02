import { DatatableBodyDirective } from './datatable-body.directive';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DatatableComponent } from '../datatable/datatable.component';

@Component({
  imports: [DatatableComponent, DatatableBodyDirective],
  template: `<sq-datatable #table [items]="items" bodyMode="replace">
    <ng-template sq-datatable-body [sqDatatableBodyOf]="table" let-rows let-total="totalItems">
      @for (row of rows; track row.id) { <tr><td>{{ row.id }} of {{ total }}</td></tr> }
    </ng-template>
  </sq-datatable>`,
})
class BodyHost { readonly items = [{ id: 4 }]; }

describe('DatatableBodyDirective', () => {
  it('supplies visible rows and table state to its anchored template', () => {
    const fixture = TestBed.createComponent(BodyHost);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(1);
    expect(fixture.nativeElement.querySelector('tbody td').textContent).toBe('4 of 1');
  });
});
