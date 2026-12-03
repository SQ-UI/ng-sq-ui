import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonComponent, CardComponent, InputComponent, DropdownComponent, DatatableComponent, DatatableCellDirective, ModalComponent, ProgressBarComponent, type DatatableColumnDef, type SortItem } from '@sq-ui/ng-sq-ui';
import { WorkspaceStore, type User } from './store';
import { labels, uiConfig } from './ui-config';

@Component({ selector: 'app-users', imports: [RouterLink, ButtonComponent, CardComponent, InputComponent, DropdownComponent, DatatableComponent, DatatableCellDirective, ModalComponent, ProgressBarComponent], changeDetection: ChangeDetectionStrategy.OnPush, templateUrl: './users.component.html' })
export class UsersComponent {
  readonly store = inject(WorkspaceStore);
  readonly text = labels;
  readonly usersPath = uiConfig.basePath + '/' + (uiConfig.pages.find(page => page.recipe === 'crud-list')?.id ?? 'users');
  readonly features = input<readonly string[]>(['search', 'filter', 'sort', 'paginate', 'edit', 'delete']);
  readonly query = signal('');
  readonly filter = signal('all');
  readonly sort = signal('name-asc');
  readonly filterOptions = [{ label: labels.all, value: 'all' }, { label: labels.active, value: 'active' }, { label: labels.inactive, value: 'inactive' }];
  readonly sortOptions = [{ label: labels.original, value: 'original' }, { label: labels.ascending, value: 'name-asc' }, { label: labels.descending, value: 'name-desc' }];
  readonly selectedFilter = computed(() => this.filterOptions.find(option => option.value === this.filter()) ?? null);
  readonly selectedSort = computed(() => this.sortOptions.find(option => option.value === this.sort()) ?? null);
  readonly currentPage = signal(1);
  readonly dialog = signal(false);
  readonly target = signal<User | null>(null);
  readonly table = viewChild<DatatableComponent<User>>('table');
  readonly columns = computed<readonly DatatableColumnDef<User>[]>(() => [
    { id: 'name', header: this.text.name, field: 'name', sortable: this.features().includes('sort'), compare: (left, right) => left.name.localeCompare(right.name, uiConfig.locale) },
    { id: 'email', header: this.text.email, field: 'email' },
    { id: 'status', header: this.text.status, field: 'active' },
    { id: 'actions', header: this.text.actions },
  ]);
  readonly filtered = computed(() => {
    const query = this.query().toLocaleLowerCase(uiConfig.locale).trim();
    return this.store.users().filter(user => (!this.features().includes('search') || `${user.name} ${user.email}`.toLocaleLowerCase(uiConfig.locale).includes(query)) && (!this.features().includes('filter') || this.filter() === 'all' || user.active === (this.filter() === 'active')));
  });
  readonly pageSize = computed(() => this.features().includes('paginate') ? 5 : Math.max(1, this.filtered().length));
  constructor() {
    effect(() => {
      const table = this.table();
      if (table && this.features().includes('sort')) untracked(() => this.sortUsers(this.sort()));
    });
  }
  filterUsers(value: unknown): void {
    if (typeof value !== 'string' || !this.filterOptions.some(option => option.value === value)) return;
    this.filter.set(value); this.resetPage();
  }
  sortUsers(value: unknown): void {
    if (typeof value !== 'string' || !this.sortOptions.some(option => option.value === value)) return;
    this.sort.set(value);
    this.table()?.sortByField({ name: 'name', isSortedByAscending: value === 'original' ? undefined : value === 'name-asc' });
  }
  onSorted(sort: SortItem): void {
    this.currentPage.set(1);
    this.sort.set(sort.isSortedByAscending === undefined ? 'original' : sort.isSortedByAscending ? 'name-asc' : 'name-desc');
  }
  resetPage(): void { this.currentPage.set(1); }
  requestDelete(user: User): void { this.target.set(user); this.dialog.set(true); }
  confirmDelete(): void { const user = this.target(); if (user) { this.store.remove(user.id); this.store.notice.set(this.text.deleted); } this.dialog.set(false); }
}
