import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DatatableComponent, DatatableCellDirective } from '@sq-ui/ng-sq-ui';

@Component({ selector: 'app-identity-fixture', imports: [DatatableComponent, DatatableCellDirective], changeDetection: ChangeDetectionStrategy.OnPush, template: `
  <h1>Identity fixture</h1>
  <sq-datatable #table [items]="rows()" [columns]="columns" rowKey="id" [paginatorConfig]="{itemsPerPage: 10}">
    <ng-template [sqDatatableCell]="table" column="actions" let-row>
      <button type="button" [attr.data-id]="row.id" (click)="update(row.id)" (keydown.r)="refresh()" (keydown.o)="reorder()" (keydown.f)="filter()">Edit {{row.id}}</button>
    </ng-template>
  </sq-datatable>` })
export class IdentityComponent {
  readonly rows = signal([{ id: 1, name: 'One' }, { id: 2, name: 'Two' }, { id: 3, name: 'Three' }]);
  readonly columns = [{ id: 'name', header: 'Name', field: 'name' }, { id: 'actions', header: 'Actions' }] as const;
  update(id: number): void { this.rows.update(rows => rows.map(row => row.id === id ? { ...row, name: 'Updated' } : row)); }
  refresh(): void { this.rows.update(rows => rows.map(row => ({ ...row }))); }
  reorder(): void { this.rows.update(rows => [...rows].reverse()); }
  filter(): void { this.rows.update(rows => rows.filter(row => row.id !== 3)); }
}
