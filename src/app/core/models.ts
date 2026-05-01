export type PermissionSection =
  | 'tracking'
  | 'users'
  | 'roles'
  | 'vehicles'
  | 'drivers'
  | 'workers'
  | 'shifts';

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete';
export type VehicleStatus = 'moving' | 'stopped' | 'offline';
export type ShiftStatus = 'scheduled' | 'active' | 'completed';

export interface PermissionFlags {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
}

export interface PermissionMatrix {
  tracking: PermissionFlags;
  users: PermissionFlags;
  roles: PermissionFlags;
  vehicles: PermissionFlags;
  drivers: PermissionFlags;
  workers: PermissionFlags;
  shifts: PermissionFlags;
}

export interface Role {
  id: string;
  name: string;
  permissions: PermissionMatrix;
}

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  username: string;
  mobile: string;
  roleId: string;
  isActive: boolean;
  role?: Role | null;
}

export interface Organization {
  id: string;
  name: string;
}

export interface Vehicle {
  id: string;
  vehicleCode: string;
  plateNumber: string;
  organizationId: string;
  usageType: string;
  status: VehicleStatus;
}

export interface Driver {
  id: string;
  firstName: string;
  lastName: string;
  mobile: string;
  licenseNumber: string;
  isActive: boolean;
}

export interface Worker {
  id: string;
  firstName: string;
  lastName: string;
  mobile: string;
  jobTitle: string;
  isActive: boolean;
}

export interface Shift {
  id: string;
  driverId: string;
  vehicleId: string;
  startAt: string;
  endAt: string;
  status: ShiftStatus;
}

export interface PositionRecord {
  id: string;
  vehicleId: string;
  latitude: number;
  longitude: number;
  speed: number;
  heading: number;
  recordedAt: string;
}

export interface TrackingVehicle extends Vehicle {
  organizationName: string;
  latestPosition: PositionRecord | null;
  recentPositions: PositionRecord[];
  activeShift: (Shift & { driverName: string }) | null;
}

export interface SessionResponse {
  token: string;
  user: User;
}

export interface NavItem {
  label: string;
  path: string;
  section: PermissionSection;
  icon: 'tracking' | 'users' | 'roles' | 'vehicles' | 'drivers' | 'workers' | 'shifts';
}

export const permissionSections: PermissionSection[] = [
  'tracking',
  'users',
  'roles',
  'vehicles',
  'drivers',
  'workers',
  'shifts',
];

export const permissionActions: PermissionAction[] = ['view', 'create', 'edit', 'delete'];

export const permissionSectionLabels: Record<PermissionSection, string> = {
  tracking: 'ردیابی',
  users: 'کاربران',
  roles: 'نقش‌ها',
  vehicles: 'خودروها',
  drivers: 'رانندگان',
  workers: 'کارگران',
  shifts: 'شیفت‌ها',
};

export const permissionActionLabels: Record<PermissionAction, string> = {
  view: 'مشاهده',
  create: 'ایجاد',
  edit: 'ویرایش',
  delete: 'حذف',
};

export const vehicleStatusOptions: Array<{ value: VehicleStatus; label: string }> = [
  { value: 'moving', label: 'درحال حرکت' },
  { value: 'stopped', label: 'متوقف' },
  { value: 'offline', label: 'قطع' },
];

export const shiftStatusOptions: Array<{ value: ShiftStatus; label: string }> = [
  { value: 'scheduled', label: 'برنامه‌ریزی شده' },
  { value: 'active', label: 'فعال' },
  { value: 'completed', label: 'پایان یافته' },
];

export const navigationItems: NavItem[] = [
  { label: 'ردیابی', path: '/tracking', section: 'tracking', icon: 'tracking' },
  { label: 'مدیریت کاربران', path: '/users', section: 'users', icon: 'users' },
  { label: 'مدیریت نقش‌ها', path: '/roles', section: 'roles', icon: 'roles' },
  { label: 'مدیریت خودروها', path: '/vehicles', section: 'vehicles', icon: 'vehicles' },
  { label: 'مدیریت رانندگان', path: '/drivers', section: 'drivers', icon: 'drivers' },
  { label: 'مدیریت کارگران', path: '/workers', section: 'workers', icon: 'workers' },
  { label: 'مدیریت شیفت‌ها', path: '/shifts', section: 'shifts', icon: 'shifts' },
];

export function createEmptyPermissions(): PermissionMatrix {
  return {
    tracking: createPermissionFlags(),
    users: createPermissionFlags(),
    roles: createPermissionFlags(),
    vehicles: createPermissionFlags(),
    drivers: createPermissionFlags(),
    workers: createPermissionFlags(),
    shifts: createPermissionFlags(),
  };
}

export function createPermissionFlags(): PermissionFlags {
  return {
    view: false,
    create: false,
    edit: false,
    delete: false,
  };
}

export function vehicleStatusLabel(status: VehicleStatus): string {
  return vehicleStatusOptions.find((item) => item.value === status)?.label ?? status;
}

export function shiftStatusLabel(status: ShiftStatus): string {
  return shiftStatusOptions.find((item) => item.value === status)?.label ?? status;
}

export function vehicleStatusClass(status: VehicleStatus): string {
  switch (status) {
    case 'moving':
      return 'status-moving';
    case 'stopped':
      return 'status-stopped';
    default:
      return 'status-offline';
  }
}
