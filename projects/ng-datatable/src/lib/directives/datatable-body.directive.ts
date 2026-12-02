import { Directive, TemplateRef, inject, input } from '@angular/core';
import type { DatatableComponent } from '../datatable/datatable.component';
import type { DatatableBodyContext } from '../shared/interfaces/datatable-template-context';

@Directive({
  selector: '[sq-datatable-body]',
  standalone: true,
})
export class DatatableBodyDirective<TItem = unknown> {
  readonly sqDatatableBodyOf = input<DatatableComponent<TItem>>();
  readonly templateRef = inject<TemplateRef<DatatableBodyContext<TItem>>>(TemplateRef);

  static ngTemplateContextGuard<TItem>(
    _directive: DatatableBodyDirective<TItem>, _context: unknown,
  ): _context is DatatableBodyContext<TItem> { return true; }
}
