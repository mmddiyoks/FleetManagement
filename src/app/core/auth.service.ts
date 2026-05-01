import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, finalize, map, Observable, tap, throwError } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import {
  PermissionAction,
  PermissionSection,
  SessionResponse,
  User,
  navigationItems
} from './models';

const storageKey = 'fleet-management-session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly sessionState = signal<SessionResponse | null>(readStoredSession());
  private readonly initializedState = signal(false);

  readonly initialized = this.initializedState.asReadonly();
  readonly session = this.sessionState.asReadonly();
  readonly user = computed(() => this.sessionState()?.user ?? null);
  readonly token = computed(() => this.sessionState()?.token ?? null);
  readonly isAuthenticated = computed(() => Boolean(this.sessionState()?.token));

  constructor() {
    if (!this.sessionState()) {
      this.initializedState.set(true);
      return;
    }

    this.fetchCurrentUser()
      .pipe(finalize(() => this.initializedState.set(true)))
      .subscribe({
        error: () => undefined
      });
  }

  login(credentials: { username: string; password: string }): Observable<SessionResponse> {
    return this.http.post<SessionResponse>('/api/auth/login', credentials).pipe(
      tap((session) => this.persistSession(session))
    );
  }

  fetchCurrentUser(): Observable<User> {
    return this.http.get<{ user: User }>('/api/auth/me').pipe(
      map((response) => response.user),
      tap((user) => {
        const current = this.sessionState();
        if (current) {
          this.persistSession({ ...current, user });
        }
      }),
      catchError((error) => {
        this.clearSession(false);
        return throwError(() => error);
      })
    );
  }

  can(section: PermissionSection, action: PermissionAction = 'view'): boolean {
    const permissions = this.user()?.role?.permissions;
    return Boolean(permissions?.[section]?.[action]);
  }

  firstAccessibleRoute(): string {
    const currentUser = this.user();
    if (!currentUser) {
      return '/login';
    }

    const firstItem = navigationItems.find((item) => currentUser.role?.permissions[item.section].view);
    return firstItem?.path ?? '/login';
  }

  logout(redirect = true): void {
    this.clearSession(redirect);
  }

  expireSession(): void {
    this.clearSession(true);
  }

  private persistSession(session: SessionResponse): void {
    this.sessionState.set(session);
    localStorage.setItem(storageKey, JSON.stringify(session));
  }

  private clearSession(redirect: boolean): void {
    this.sessionState.set(null);
    localStorage.removeItem(storageKey);
    if (redirect) {
      void this.router.navigateByUrl('/login');
    }
  }
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.token();
  const withAuth = token
    ? req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      })
    : req;

  return next(withAuth).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !req.url.includes('/api/auth/login')) {
        auth.expireSession();
      }

      if (error.status === 403 && auth.isAuthenticated() && router.url === '/login') {
        void router.navigateByUrl(auth.firstAccessibleRoute());
      }

      return throwError(() => error);
    })
  );
};

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.isAuthenticated() ? true : router.createUrlTree(['/login']);
};

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() ? inject(Router).createUrlTree([auth.firstAccessibleRoute()]) : true;
};

export const permissionGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const section = route.data['section'] as PermissionSection | undefined;

  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }

  if (!section || auth.can(section, 'view')) {
    return true;
  }

  return router.createUrlTree([auth.firstAccessibleRoute()]);
};

function readStoredSession(): SessionResponse | null {
  const raw = localStorage.getItem(storageKey);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as SessionResponse;
  } catch {
    localStorage.removeItem(storageKey);
    return null;
  }
}
