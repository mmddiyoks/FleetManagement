import { Validators, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import {
  PermissionMatrix,
  Role,
  ShiftStatus,
  VehicleStatus,
  createEmptyPermissions,
  permissionActions,
  permissionActionLabels,
  permissionSectionLabels,
  permissionSections,
  shiftStatusLabel,
  shiftStatusOptions,
  vehicleStatusLabel,
  vehicleStatusOptions
} from '../../core/models';
import { iranMobileValidator, strongPasswordValidator, usernameValidator } from '../../core/validators';

export type ResourceKey = 'users' | 'roles' | 'vehicles' | 'drivers' | 'workers' | 'shifts';
export type LookupKey = 'roles' | 'organizations' | 'drivers' | 'vehicles';
export type FieldType = 'text' | 'password' | 'tel' | 'select' | 'toggle' | 'datetime' | 'permissions';
export type FormMode = 'create' | 'edit';

export interface FieldOption {
  value: string;
  label: string;
}

export interface FieldConfig {
  name: string;
  label: string;
  type: FieldType;
  placeholder?: string;
  options?: FieldOption[];
  lookupKey?: LookupKey;
  required?: boolean;
  helperText?: string;
}

export interface ColumnConfig {
  label: string;
  render: (item: Record<string, unknown>, lookups: LookupStore) => string;
}

export interface LookupStore {
  roles: Role[];
  organizations: Array<{ id: string; name: string }>;
  drivers: Array<{ id: string; firstName: string; lastName: string }>;
  vehicles: Array<{ id: string; vehicleCode: string }>;
}

export interface ResourceConfig {
  resource: ResourceKey;
  title: string;
  subtitle: string;
  singular: string;
  searchPlaceholder: string;
  emptyTitle: string;
  emptyDescription: string;
  lookupKeys: LookupKey[];
  columns: ColumnConfig[];
  fields: FieldConfig[];
  buildForm: (fb: UntypedFormBuilder) => UntypedFormGroup;
  applyEntity: (form: UntypedFormGroup, entity: Record<string, unknown> | null) => void;
  prepareForm: (form: UntypedFormGroup, mode: FormMode) => void;
  buildPayload: (rawValue: Record<string, unknown>, mode: FormMode) => Record<string, unknown>;
  matchesSearch: (item: Record<string, unknown>, search: string, lookups: LookupStore) => boolean;
  deleteLabel: (item: Record<string, unknown>, lookups: LookupStore) => string;
}

export const emptyLookups: LookupStore = {
  roles: [],
  organizations: [],
  drivers: [],
  vehicles: []
};

export const resourceConfigs: Record<ResourceKey, ResourceConfig> = {
  users: {
    resource: 'users',
    title: 'مدیریت کاربران',
    subtitle: 'ساخت، ویرایش و مدیریت کاربران پنل با تخصیص نقش',
    singular: 'کاربر',
    searchPlaceholder: 'جستجو بر اساس نام، نام کاربری یا موبایل',
    emptyTitle: 'هنوز کاربری ثبت نشده است',
    emptyDescription: 'برای شروع، اولین کاربر سامانه را از طریق دکمه ایجاد کاربر اضافه کنید.',
    lookupKeys: ['roles'],
    columns: [
      {
        label: 'کاربر',
        render: (item) => `${item['firstName'] ?? ''} ${item['lastName'] ?? ''}`.trim()
      },
      {
        label: 'نام کاربری',
        render: (item) => String(item['username'] ?? '-')
      },
      {
        label: 'موبایل',
        render: (item) => String(item['mobile'] ?? '-')
      },
      {
        label: 'نقش',
        render: (item, lookups) => lookupLabel(lookups.roles, String(item['roleId'] ?? ''))
      },
      {
        label: 'وضعیت',
        render: (item) => (item['isActive'] ? 'فعال' : 'غیرفعال')
      }
    ],
    fields: [
      { name: 'firstName', label: 'نام', type: 'text', placeholder: 'نام کاربر', required: true },
      { name: 'lastName', label: 'نام خانوادگی', type: 'text', placeholder: 'نام خانوادگی', required: true },
      { name: 'username', label: 'نام کاربری', type: 'text', placeholder: 'username', required: true },
      { name: 'mobile', label: 'شماره موبایل', type: 'tel', placeholder: '0912xxxxxxx', required: true },
      { name: 'roleId', label: 'نقش', type: 'select', lookupKey: 'roles', required: true },
      {
        name: 'password',
        label: 'گذرواژه',
        type: 'password',
        placeholder: 'حداقل 8 کاراکتر با حروف بزرگ، کوچک و عدد'
      },
      { name: 'isActive', label: 'کاربر فعال باشد', type: 'toggle' }
    ],
    buildForm: (fb) =>
      fb.group({
        firstName: ['', Validators.required],
        lastName: ['', Validators.required],
        username: ['', [Validators.required, usernameValidator()]],
        mobile: ['', [Validators.required, iranMobileValidator()]],
        roleId: ['', Validators.required],
        password: [''],
        isActive: [true]
      }),
    applyEntity: (form, entity) => {
      form.reset({
        firstName: entity?.['firstName'] ?? '',
        lastName: entity?.['lastName'] ?? '',
        username: entity?.['username'] ?? '',
        mobile: entity?.['mobile'] ?? '',
        roleId: entity?.['roleId'] ?? '',
        password: '',
        isActive: entity?.['isActive'] ?? true
      });
    },
    prepareForm: (form, mode) => {
      const password = form.get('password');
      password?.setValidators([strongPasswordValidator(mode === 'create')]);
      password?.updateValueAndValidity({ emitEvent: false });
    },
    buildPayload: (rawValue) => {
      const payload: Record<string, unknown> = {
        firstName: String(rawValue['firstName'] ?? '').trim(),
        lastName: String(rawValue['lastName'] ?? '').trim(),
        username: String(rawValue['username'] ?? '').trim().toLowerCase(),
        mobile: String(rawValue['mobile'] ?? '').trim(),
        roleId: String(rawValue['roleId'] ?? ''),
        isActive: Boolean(rawValue['isActive'])
      };

      const password = String(rawValue['password'] ?? '').trim();
      if (password) {
        payload['password'] = password;
      }

      return payload;
    },
    matchesSearch: (item, search, lookups) =>
      searchIn(
        search,
        `${item['firstName'] ?? ''} ${item['lastName'] ?? ''}`,
        item['username'],
        item['mobile'],
        lookupLabel(lookups.roles, String(item['roleId'] ?? ''))
      ),
    deleteLabel: (item) => `${item['firstName'] ?? ''} ${item['lastName'] ?? ''}`.trim()
  },
  roles: {
    resource: 'roles',
    title: 'مدیریت نقش‌ها',
    subtitle: 'تعریف نقش‌های پویا و تعیین دسترسی به هر بخش و عملیات',
    singular: 'نقش',
    searchPlaceholder: 'جستجو بر اساس نام نقش',
    emptyTitle: 'هنوز نقشی ثبت نشده است',
    emptyDescription: 'از این بخش می‌توانید نقش‌های جدید برای کاربران سامانه ایجاد کنید.',
    lookupKeys: [],
    columns: [
      {
        label: 'نقش',
        render: (item) => String(item['name'] ?? '-')
      },
      {
        label: 'تعداد مجوز فعال',
        render: (item) => String(countPermissions(item['permissions'] as PermissionMatrix))
      },
      {
        label: 'بخش‌های فعال',
        render: (item) => summarizePermissions(item['permissions'] as PermissionMatrix)
      }
    ],
    fields: [
      { name: 'name', label: 'نام نقش', type: 'text', placeholder: 'مثال: مدیر عملیات', required: true },
      { name: 'permissions', label: 'مجوزها', type: 'permissions' }
    ],
    buildForm: (fb) =>
      fb.group({
        name: ['', Validators.required],
        permissions: buildPermissionsGroup(fb)
      }),
    applyEntity: (form, entity) => {
      form.reset({
        name: entity?.['name'] ?? ''
      });
      form.get('permissions')?.patchValue(normalizePermissions(entity?.['permissions']));
    },
    prepareForm: () => undefined,
    buildPayload: (rawValue) => ({
      name: String(rawValue['name'] ?? '').trim(),
      permissions: normalizePermissions(rawValue['permissions'])
    }),
    matchesSearch: (item, search) => searchIn(search, item['name']),
    deleteLabel: (item) => String(item['name'] ?? '')
  },
  vehicles: {
    resource: 'vehicles',
    title: 'مدیریت خودروها',
    subtitle: 'نگه‌داری اطلاعات ناوگان و تخصیص سازمان و وضعیت هر خودرو',
    singular: 'خودرو',
    searchPlaceholder: 'جستجو بر اساس کد خودرو، پلاک یا سازمان',
    emptyTitle: 'هنوز خودرویی ثبت نشده است',
    emptyDescription: 'برای شروع مدیریت ناوگان، یک خودرو جدید ثبت کنید.',
    lookupKeys: ['organizations'],
    columns: [
      {
        label: 'کد خودرو',
        render: (item) => String(item['vehicleCode'] ?? '-')
      },
      {
        label: 'پلاک',
        render: (item) => String(item['plateNumber'] ?? '-')
      },
      {
        label: 'سازمان',
        render: (item, lookups) => lookupLabel(lookups.organizations, String(item['organizationId'] ?? ''))
      },
      {
        label: 'کاربری',
        render: (item) => String(item['usageType'] ?? '-')
      },
      {
        label: 'وضعیت',
        render: (item) => vehicleStatusLabel(String(item['status'] ?? 'offline') as VehicleStatus)
      }
    ],
    fields: [
      { name: 'vehicleCode', label: 'کد خودرو', type: 'text', placeholder: 'مثال: F-407', required: true },
      { name: 'plateNumber', label: 'پلاک', type: 'text', placeholder: '78الف456 ایران63', required: true },
      { name: 'organizationId', label: 'سازمان', type: 'select', lookupKey: 'organizations', required: true },
      { name: 'usageType', label: 'کاربری خودرو', type: 'text', placeholder: 'پشتیبانی فناوری', required: true },
      { name: 'status', label: 'وضعیت', type: 'select', options: vehicleStatusOptions, required: true }
    ],
    buildForm: (fb) =>
      fb.group({
        vehicleCode: ['', Validators.required],
        plateNumber: ['', Validators.required],
        organizationId: ['', Validators.required],
        usageType: ['', Validators.required],
        status: ['moving', Validators.required]
      }),
    applyEntity: (form, entity) => {
      form.reset({
        vehicleCode: entity?.['vehicleCode'] ?? '',
        plateNumber: entity?.['plateNumber'] ?? '',
        organizationId: entity?.['organizationId'] ?? '',
        usageType: entity?.['usageType'] ?? '',
        status: entity?.['status'] ?? 'moving'
      });
    },
    prepareForm: () => undefined,
    buildPayload: (rawValue) => ({
      vehicleCode: String(rawValue['vehicleCode'] ?? '').trim().toUpperCase(),
      plateNumber: String(rawValue['plateNumber'] ?? '').trim(),
      organizationId: String(rawValue['organizationId'] ?? ''),
      usageType: String(rawValue['usageType'] ?? '').trim(),
      status: String(rawValue['status'] ?? 'moving')
    }),
    matchesSearch: (item, search, lookups) =>
      searchIn(
        search,
        item['vehicleCode'],
        item['plateNumber'],
        item['usageType'],
        lookupLabel(lookups.organizations, String(item['organizationId'] ?? ''))
      ),
    deleteLabel: (item) => String(item['vehicleCode'] ?? '')
  },
  drivers: {
    resource: 'drivers',
    title: 'مدیریت رانندگان',
    subtitle: 'اطلاعات رانندگان و وضعیت فعالیت آن‌ها در شیفت‌های ناوگان',
    singular: 'راننده',
    searchPlaceholder: 'جستجو بر اساس نام، موبایل یا شماره گواهینامه',
    emptyTitle: 'هنوز راننده‌ای ثبت نشده است',
    emptyDescription: 'رانندگان مورد نیاز برای تخصیص شیفت را از این بخش اضافه کنید.',
    lookupKeys: [],
    columns: [
      {
        label: 'راننده',
        render: (item) => `${item['firstName'] ?? ''} ${item['lastName'] ?? ''}`.trim()
      },
      {
        label: 'موبایل',
        render: (item) => String(item['mobile'] ?? '-')
      },
      {
        label: 'شماره گواهینامه',
        render: (item) => String(item['licenseNumber'] ?? '-')
      },
      {
        label: 'وضعیت',
        render: (item) => (item['isActive'] ? 'فعال' : 'غیرفعال')
      }
    ],
    fields: [
      { name: 'firstName', label: 'نام', type: 'text', placeholder: 'نام راننده', required: true },
      { name: 'lastName', label: 'نام خانوادگی', type: 'text', placeholder: 'نام خانوادگی', required: true },
      { name: 'mobile', label: 'شماره موبایل', type: 'tel', placeholder: '0912xxxxxxx', required: true },
      { name: 'licenseNumber', label: 'شماره گواهینامه', type: 'text', placeholder: 'IR-10021', required: true },
      { name: 'isActive', label: 'راننده فعال باشد', type: 'toggle' }
    ],
    buildForm: (fb) =>
      fb.group({
        firstName: ['', Validators.required],
        lastName: ['', Validators.required],
        mobile: ['', [Validators.required, iranMobileValidator()]],
        licenseNumber: ['', Validators.required],
        isActive: [true]
      }),
    applyEntity: (form, entity) => {
      form.reset({
        firstName: entity?.['firstName'] ?? '',
        lastName: entity?.['lastName'] ?? '',
        mobile: entity?.['mobile'] ?? '',
        licenseNumber: entity?.['licenseNumber'] ?? '',
        isActive: entity?.['isActive'] ?? true
      });
    },
    prepareForm: () => undefined,
    buildPayload: (rawValue) => ({
      firstName: String(rawValue['firstName'] ?? '').trim(),
      lastName: String(rawValue['lastName'] ?? '').trim(),
      mobile: String(rawValue['mobile'] ?? '').trim(),
      licenseNumber: String(rawValue['licenseNumber'] ?? '').trim(),
      isActive: Boolean(rawValue['isActive'])
    }),
    matchesSearch: (item, search) =>
      searchIn(search, `${item['firstName'] ?? ''} ${item['lastName'] ?? ''}`, item['mobile'], item['licenseNumber']),
    deleteLabel: (item) => `${item['firstName'] ?? ''} ${item['lastName'] ?? ''}`.trim()
  },
  workers: {
    resource: 'workers',
    title: 'مدیریت کارگران',
    subtitle: 'ثبت و نگه‌داری اطلاعات نیروی انسانی پشتیبان و اپراتورها',
    singular: 'کارگر',
    searchPlaceholder: 'جستجو بر اساس نام، موبایل یا عنوان شغلی',
    emptyTitle: 'هنوز کارگری ثبت نشده است',
    emptyDescription: 'نیروهای کاری مورد نیاز سامانه را از این بخش اضافه کنید.',
    lookupKeys: [],
    columns: [
      {
        label: 'کارگر',
        render: (item) => `${item['firstName'] ?? ''} ${item['lastName'] ?? ''}`.trim()
      },
      {
        label: 'موبایل',
        render: (item) => String(item['mobile'] ?? '-')
      },
      {
        label: 'عنوان شغلی',
        render: (item) => String(item['jobTitle'] ?? '-')
      },
      {
        label: 'وضعیت',
        render: (item) => (item['isActive'] ? 'فعال' : 'غیرفعال')
      }
    ],
    fields: [
      { name: 'firstName', label: 'نام', type: 'text', placeholder: 'نام کارگر', required: true },
      { name: 'lastName', label: 'نام خانوادگی', type: 'text', placeholder: 'نام خانوادگی', required: true },
      { name: 'mobile', label: 'شماره موبایل', type: 'tel', placeholder: '0912xxxxxxx', required: true },
      { name: 'jobTitle', label: 'عنوان شغلی', type: 'text', placeholder: 'اپراتور مانیتورینگ', required: true },
      { name: 'isActive', label: 'کارگر فعال باشد', type: 'toggle' }
    ],
    buildForm: (fb) =>
      fb.group({
        firstName: ['', Validators.required],
        lastName: ['', Validators.required],
        mobile: ['', [Validators.required, iranMobileValidator()]],
        jobTitle: ['', Validators.required],
        isActive: [true]
      }),
    applyEntity: (form, entity) => {
      form.reset({
        firstName: entity?.['firstName'] ?? '',
        lastName: entity?.['lastName'] ?? '',
        mobile: entity?.['mobile'] ?? '',
        jobTitle: entity?.['jobTitle'] ?? '',
        isActive: entity?.['isActive'] ?? true
      });
    },
    prepareForm: () => undefined,
    buildPayload: (rawValue) => ({
      firstName: String(rawValue['firstName'] ?? '').trim(),
      lastName: String(rawValue['lastName'] ?? '').trim(),
      mobile: String(rawValue['mobile'] ?? '').trim(),
      jobTitle: String(rawValue['jobTitle'] ?? '').trim(),
      isActive: Boolean(rawValue['isActive'])
    }),
    matchesSearch: (item, search) =>
      searchIn(search, `${item['firstName'] ?? ''} ${item['lastName'] ?? ''}`, item['mobile'], item['jobTitle']),
    deleteLabel: (item) => `${item['firstName'] ?? ''} ${item['lastName'] ?? ''}`.trim()
  },
  shifts: {
    resource: 'shifts',
    title: 'مدیریت شیفت‌ها',
    subtitle: 'تعریف برنامه راننده و خودرو در بازه‌های زمانی مختلف',
    singular: 'شیفت',
    searchPlaceholder: 'جستجو بر اساس راننده، خودرو یا وضعیت شیفت',
    emptyTitle: 'هنوز شیفتی ثبت نشده است',
    emptyDescription: 'شیفت‌های عملیاتی را برای رانندگان و خودروها در این بخش تعریف کنید.',
    lookupKeys: ['drivers', 'vehicles'],
    columns: [
      {
        label: 'راننده',
        render: (item, lookups) => lookupPersonLabel(lookups.drivers, String(item['driverId'] ?? ''))
      },
      {
        label: 'خودرو',
        render: (item, lookups) => lookupVehicleLabel(lookups.vehicles, String(item['vehicleId'] ?? ''))
      },
      {
        label: 'شروع',
        render: (item) => formatDateTime(item['startAt'])
      },
      {
        label: 'پایان',
        render: (item) => formatDateTime(item['endAt'])
      },
      {
        label: 'وضعیت',
        render: (item) => shiftStatusLabel(String(item['status'] ?? 'scheduled') as ShiftStatus)
      }
    ],
    fields: [
      { name: 'driverId', label: 'راننده', type: 'select', lookupKey: 'drivers', required: true },
      { name: 'vehicleId', label: 'خودرو', type: 'select', lookupKey: 'vehicles', required: true },
      { name: 'startAt', label: 'زمان شروع', type: 'datetime', required: true },
      { name: 'endAt', label: 'زمان پایان', type: 'datetime', required: true },
      { name: 'status', label: 'وضعیت', type: 'select', options: shiftStatusOptions, required: true }
    ],
    buildForm: (fb) =>
      fb.group({
        driverId: ['', Validators.required],
        vehicleId: ['', Validators.required],
        startAt: ['', Validators.required],
        endAt: ['', Validators.required],
        status: ['scheduled', Validators.required]
      }),
    applyEntity: (form, entity) => {
      form.reset({
        driverId: entity?.['driverId'] ?? '',
        vehicleId: entity?.['vehicleId'] ?? '',
        startAt: toDateTimeLocal(entity?.['startAt']),
        endAt: toDateTimeLocal(entity?.['endAt']),
        status: entity?.['status'] ?? 'scheduled'
      });
    },
    prepareForm: () => undefined,
    buildPayload: (rawValue) => ({
      driverId: String(rawValue['driverId'] ?? ''),
      vehicleId: String(rawValue['vehicleId'] ?? ''),
      startAt: toIsoString(rawValue['startAt']),
      endAt: toIsoString(rawValue['endAt']),
      status: String(rawValue['status'] ?? 'scheduled')
    }),
    matchesSearch: (item, search, lookups) =>
      searchIn(
        search,
        lookupPersonLabel(lookups.drivers, String(item['driverId'] ?? '')),
        lookupVehicleLabel(lookups.vehicles, String(item['vehicleId'] ?? '')),
        shiftStatusLabel(String(item['status'] ?? 'scheduled') as ShiftStatus)
      ),
    deleteLabel: (item, lookups) =>
      `${lookupPersonLabel(lookups.drivers, String(item['driverId'] ?? ''))} - ${lookupVehicleLabel(
        lookups.vehicles,
        String(item['vehicleId'] ?? '')
      )}`
  }
};

export function fieldOptions(field: FieldConfig, lookups: LookupStore): FieldOption[] {
  if (field.options) {
    return field.options;
  }

  if (field.lookupKey === 'roles') {
    return lookups.roles.map((item) => ({ value: item.id, label: item.name }));
  }
  if (field.lookupKey === 'organizations') {
    return lookups.organizations.map((item) => ({ value: item.id, label: item.name }));
  }
  if (field.lookupKey === 'drivers') {
    return lookups.drivers.map((item) => ({
      value: item.id,
      label: `${item.firstName} ${item.lastName}`.trim()
    }));
  }
  if (field.lookupKey === 'vehicles') {
    return lookups.vehicles.map((item) => ({
      value: item.id,
      label: item.vehicleCode
    }));
  }

  return [];
}

export function lookupLabel(source: Array<{ id: string; name: string }>, id: string): string {
  return source.find((item) => item.id === id)?.name ?? '-';
}

export function lookupPersonLabel(
  source: Array<{ id: string; firstName: string; lastName: string }>,
  id: string
): string {
  const person = source.find((item) => item.id === id);
  return person ? `${person.firstName} ${person.lastName}`.trim() : '-';
}

export function lookupVehicleLabel(source: Array<{ id: string; vehicleCode: string }>, id: string): string {
  return source.find((item) => item.id === id)?.vehicleCode ?? '-';
}

export function fieldErrorMessage(form: UntypedFormGroup, name: string): string | null {
  const control = form.get(name);
  if (!control || !control.invalid || !(control.dirty || control.touched)) {
    return null;
  }

  if (control.hasError('required')) {
    return 'تکمیل این فیلد الزامی است.';
  }
  if (control.hasError('strongPassword')) {
    return 'گذرواژه باید حداقل 8 کاراکتر و شامل حروف بزرگ، کوچک و عدد باشد.';
  }
  if (control.hasError('iranMobile')) {
    return 'شماره موبایل باید با فرمت 11 رقمی ایران وارد شود.';
  }
  if (control.hasError('username')) {
    return 'نام کاربری فقط می‌تواند شامل حروف انگلیسی، عدد، نقطه یا خط تیره باشد.';
  }

  return 'مقدار این فیلد معتبر نیست.';
}

export function permissionSummary(role: Role): string {
  return summarizePermissions(role.permissions);
}

function buildPermissionsGroup(fb: UntypedFormBuilder): UntypedFormGroup {
  const group = fb.group({});
  for (const section of permissionSections) {
    group.addControl(
      section,
      fb.group({
        view: false,
        create: false,
        edit: false,
        delete: false
      })
    );
  }
  return group;
}

function normalizePermissions(value: unknown): PermissionMatrix {
  const source = value as Partial<PermissionMatrix> | undefined;
  const normalized = createEmptyPermissions();
  for (const section of permissionSections) {
    for (const action of permissionActions) {
      normalized[section][action] = Boolean(source?.[section]?.[action]);
    }
  }
  return normalized;
}

function summarizePermissions(permissions: PermissionMatrix): string {
  const names = permissionSections
    .filter((section) => permissionActions.some((action) => permissions[section][action]))
    .map((section) => permissionSectionLabels[section]);
  return names.length ? names.join('، ') : 'بدون دسترسی';
}

function countPermissions(permissions: PermissionMatrix): number {
  return permissionSections.reduce(
    (total, section) => total + permissionActions.filter((action) => permissions[section][action]).length,
    0
  );
}

function searchIn(search: string, ...values: unknown[]): boolean {
  const normalizedSearch = search.trim().toLowerCase();
  if (!normalizedSearch) {
    return true;
  }
  return values.some((value) => String(value ?? '').toLowerCase().includes(normalizedSearch));
}

function formatDateTime(value: unknown): string {
  const source = String(value ?? '');
  if (!source) {
    return '-';
  }

  const date = new Date(source);
  return date.toLocaleString('fa-IR', {
    hour: '2-digit',
    minute: '2-digit',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
}

function toDateTimeLocal(value: unknown): string {
  const source = String(value ?? '');
  if (!source) {
    return '';
  }

  const date = new Date(source);
  const offset = date.getTimezoneOffset();
  const localDate = new Date(date.getTime() - offset * 60_000);
  return localDate.toISOString().slice(0, 16);
}

function toIsoString(value: unknown): string {
  return new Date(String(value ?? '')).toISOString();
}

export {
  permissionActions,
  permissionActionLabels,
  permissionSections,
  permissionSectionLabels
};
