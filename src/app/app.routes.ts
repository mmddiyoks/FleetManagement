import { Routes } from '@angular/router';
import { authGuard, guestGuard, permissionGuard } from './core/auth.service';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login-page.component').then((m) => m.LoginPageComponent),
    canActivate: [guestGuard],
    data: {
      title: 'ورود',
    },
  },
  {
    path: '',
    loadComponent: () => import('./layout/shell.component').then((m) => m.ShellComponent),
    canActivate: [authGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'tracking',
      },
      {
        path: 'tracking',
        loadComponent: () =>
          import('./features/tracking/tracking-page.component').then((m) => m.TrackingPageComponent),
        canActivate: [permissionGuard],
        data: {
          title: 'ردیابی ناوگان',
          section: 'tracking',
          contentPadding: false,
        },
      },
      {
        path: 'users',
        loadComponent: () =>
          import('./features/management/management-page.component').then((m) => m.ManagementPageComponent),
        canActivate: [permissionGuard],
        data: {
          title: 'مدیریت کاربران',
          section: 'users',
          resource: 'users',
        },
      },
      {
        path: 'roles',
        loadComponent: () =>
          import('./features/management/management-page.component').then((m) => m.ManagementPageComponent),
        canActivate: [permissionGuard],
        data: {
          title: 'مدیریت نقش‌ها',
          section: 'roles',
          resource: 'roles',
        },
      },
      {
        path: 'vehicles',
        loadComponent: () =>
          import('./features/management/management-page.component').then((m) => m.ManagementPageComponent),
        canActivate: [permissionGuard],
        data: {
          title: 'مدیریت خودروها',
          section: 'vehicles',
          resource: 'vehicles',
        },
      },
      {
        path: 'drivers',
        loadComponent: () =>
          import('./features/management/management-page.component').then((m) => m.ManagementPageComponent),
        canActivate: [permissionGuard],
        data: {
          title: 'مدیریت رانندگان',
          section: 'drivers',
          resource: 'drivers',
        },
      },
      {
        path: 'workers',
        loadComponent: () =>
          import('./features/management/management-page.component').then((m) => m.ManagementPageComponent),
        canActivate: [permissionGuard],
        data: {
          title: 'مدیریت کارگران',
          section: 'workers',
          resource: 'workers',
        },
      },
      {
        path: 'shifts',
        loadComponent: () =>
          import('./features/management/management-page.component').then((m) => m.ManagementPageComponent),
        canActivate: [permissionGuard],
        data: {
          title: 'مدیریت شیفت‌ها',
          section: 'shifts',
          resource: 'shifts',
        },
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
