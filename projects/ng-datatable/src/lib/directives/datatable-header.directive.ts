import { Directive, TemplateRef, inject, input } from '@angular/core';
import type { DatatableComponent } from '../datatable/datatable.component';
import type { DatatableHeaderContext } from '../shared/interfaces/datatable-template-context';

@Directive({
  selector: '[sq-datatable-header]',
  standalone: true,
})
export class DatatableHeaderDirective<TItem = unknown> {
  readonly sqDatatableHeaderOf = input<DatatableComponent<TItem>>();
  readonly templateRef = inject<TemplateRef<DatatableHeaderContext<TItem>>>(TemplateRef);

  static ngTemplateContextGuard<TItem>(
    _directive: DatatableHeaderDirective<TItem>, _context: unknown,
  ): _context is DatatableHeaderContext<TItem> { return true; }
}
