import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { forkJoin } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import {
  permissionActions,
  permissionActionLabels,
  permissionSectionLabels,
  permissionSections,
  VehicleStatus,
  vehicleStatusClass
} from '../../core/models';
import {
  FieldConfig,
  FormMode,
  LookupStore,
  ResourceKey,
  emptyLookups,
  fieldErrorMessage,
  fieldOptions,
  resourceConfigs
} from './resource-config';

@Component({
  selector: 'app-management-page',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './management-page.component.html',
  styleUrl: './management-page.component.css'
})
export class ManagementPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(UntypedFormBuilder);
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  readonly resourceKey = this.route.snapshot.data['resource'] as ResourceKey;
  readonly config = resourceConfigs[this.resourceKey];
  readonly lookups = signal<LookupStore>(emptyLookups);
  readonly items = signal<Array<Record<string, unknown>>>([]);
  readonly search = signal('');
  readonly drawerOpen = signal(false);
  readonly mode = signal<FormMode>('create');
  readonly editingId = signal<string | null>(null);
  readonly loading = signal(true);
  readonly submitting = signal(false);
  readonly error = signal('');
  readonly submitError = signal('');
  readonly form: UntypedFormGroup = this.config.buildForm(this.fb);

  readonly canCreate = computed(() => this.auth.can(this.route.snapshot.data['section'], 'create'));
  readonly canEdit = computed(() => this.auth.can(this.route.snapshot.data['section'], 'edit'));
  readonly canDelete = computed(() => this.auth.can(this.route.snapshot.data['section'], 'delete'));
  readonly filteredItems = computed(() =>
    this.items().filter((item) => this.config.matchesSearch(item, this.search(), this.lookups()))
  );

  readonly permissionSections = permissionSections;
  readonly permissionActions = permissionActions;
  readonly permissionActionLabels = permissionActionLabels;
  readonly permissionSectionLabels = permissionSectionLabels;

  constructor() {
    this.loadPage();
  }

  setSearch(value: string): void {
    this.search.set(value);
  }

  trackById(_index: number, item: Record<string, unknown>): unknown {
    return item['id'];
  }

  openCreate(): void {
    this.mode.set('create');
    this.editingId.set(null);
    this.submitError.set('');
    this.config.applyEntity(this.form, null);
    this.config.prepareForm(this.form, 'create');
    this.drawerOpen.set(true);
  }

  openEdit(item: Record<string, unknown>): void {
    this.mode.set('edit');
    this.editingId.set(String(item['id'] ?? ''));
    this.submitError.set('');
    this.config.applyEntity(this.form, item);
    this.config.prepareForm(this.form, 'edit');
    this.drawerOpen.set(true);
  }

  closeDrawer(): void {
    this.drawerOpen.set(false);
    this.form.markAsPristine();
    this.form.markAsUntouched();
  }

  submit(): void {
    this.submitError.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    const payload = this.config.buildPayload(this.form.getRawValue() as Record<string, unknown>, this.mode());
    const request$ =
      this.mode() === 'create'
        ? this.api.post<Record<string, unknown>>(this.resourceKey, payload)
        : this.api.patch<Record<string, unknown>>(this.resourceKey, this.editingId() ?? '', payload);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.submitting.set(false);
        this.closeDrawer();
        this.loadItems();
      },
      error: (error: HttpErrorResponse) => {
        this.submitting.set(false);
        this.submitError.set(readApiError(error));
      }
    });
  }

  remove(item: Record<string, unknown>): void {
    const deleteLabel = this.config.deleteLabel(item, this.lookups());
    const approved = window.confirm(`آیا از حذف ${deleteLabel} اطمینان دارید؟`);
    if (!approved) {
      return;
    }

    this.api
      .delete(this.resourceKey, String(item['id'] ?? ''))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.loadItems(),
        error: (error: HttpErrorResponse) => this.error.set(readApiError(error))
      });
  }

  optionsFor(field: FieldConfig) {
    return fieldOptions(field, this.lookups());
  }

  errorFor(name: string): string | null {
    return fieldErrorMessage(this.form, name);
  }

  permissionsGroup(section: string): UntypedFormGroup {
    return this.form.get(['permissions', section]) as UntypedFormGroup;
  }

  badgeClass(item: Record<string, unknown>): string {
    if (this.resourceKey === 'vehicles') {
      return vehicleStatusClass(String(item['status'] ?? 'offline') as VehicleStatus);
    }

    return 'status-chip bg-slate-100 text-slate-600';
  }

  private loadPage(): void {
    this.loading.set(true);
    this.error.set('');

    const requests = {
      items: this.api.list<Record<string, unknown>>(this.resourceKey),
      ...(this.config.lookupKeys.includes('roles') ? { roles: this.api.list<LookupStore['roles'][number]>('roles') } : {}),
      ...(this.config.lookupKeys.includes('organizations')
        ? { organizations: this.api.list<LookupStore['organizations'][number]>('organizations') }
        : {}),
      ...(this.config.lookupKeys.includes('drivers')
        ? { drivers: this.api.list<LookupStore['drivers'][number]>('drivers') }
        : {}),
      ...(this.config.lookupKeys.includes('vehicles')
        ? { vehicles: this.api.list<LookupStore['vehicles'][number]>('vehicles') }
        : {})
    };

    forkJoin(requests)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.items.set(response.items);
          this.lookups.set({
            ...emptyLookups,
            ...(this.config.lookupKeys.includes('roles') ? { roles: (response['roles'] as LookupStore['roles']) ?? [] } : {}),
            ...(this.config.lookupKeys.includes('organizations')
              ? { organizations: (response['organizations'] as LookupStore['organizations']) ?? [] }
              : {}),
            ...(this.config.lookupKeys.includes('drivers')
              ? { drivers: (response['drivers'] as LookupStore['drivers']) ?? [] }
              : {}),
            ...(this.config.lookupKeys.includes('vehicles')
              ? { vehicles: (response['vehicles'] as LookupStore['vehicles']) ?? [] }
              : {})
          });
          this.loading.set(false);
        },
        error: (error: HttpErrorResponse) => {
          this.loading.set(false);
          this.error.set(readApiError(error));
        }
      });
  }

  private loadItems(): void {
    this.api
      .list<Record<string, unknown>>(this.resourceKey)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => this.items.set(items),
        error: (error: HttpErrorResponse) => this.error.set(readApiError(error))
      });
  }
}

function readApiError(error: HttpErrorResponse): string {
  return (error.error?.message as string | undefined) ?? 'خطا در ارتباط با سرور رخ داده است.';
}
