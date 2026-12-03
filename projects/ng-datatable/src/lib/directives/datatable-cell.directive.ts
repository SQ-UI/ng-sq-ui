import { Directive, TemplateRef, inject, input } from '@angular/core';
import type { DatatableComponent } from '../datatable/datatable.component';
import type { DatatableCellContext } from '../shared/interfaces/datatable-template-context';

/** Supplies cell contents; the owning table creates and processes the rows. */
@Directive({ selector: '[sqDatatableCell]', standalone: true })
export class DatatableCellDirective<TItem = unknown> {
  readonly sqDatatableCell = input.required<DatatableComponent<TItem>>();
  readonly column = input.required<string>();
  readonly templateRef = inject<TemplateRef<DatatableCellContext<TItem>>>(TemplateRef);

  static ngTemplateContextGuard<TItem>(
    _directive: DatatableCellDirective<TItem>, _context: unknown,
  ): _context is DatatableCellContext<TItem> { return true; }
}
