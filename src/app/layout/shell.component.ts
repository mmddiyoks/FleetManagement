import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  saxCalendar1Outline,
  saxCarOutline,
  saxCloseCircleOutline,
  saxClock1Outline,
  saxDriverOutline,
  saxHierarchyOutline,
  saxMapOutline,
  saxMenu1Outline,
  saxNotificationOutline,
  saxPeopleOutline,
  saxProfile2userOutline,
  saxSidebarLeftOutline,
  saxSidebarRightOutline,
} from '@ng-icons/iconsax/outline';
import { filter, interval, startWith } from 'rxjs';
import { JalaliDatePipe } from '../jalali-date-pipe';
import { AuthService } from '../core/auth.service';
import { NavItem, navigationItems } from '../core/models';

@Component({
  selector: 'app-shell',
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    NgIcon,
    JalaliDatePipe,
  ],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.css',
})
export class ShellComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly title = signal('سامانه کنترل و نظارت ناوگان');
  readonly contentPadding = signal(true);
  readonly navigation = navigationItems;
  readonly now = signal(new Date());
  readonly sidebarCollapsed = signal(false);
  readonly mobileSidebarOpen = signal(false);

  readonly menuIcon = saxMenu1Outline;
  readonly closeIcon = saxCloseCircleOutline;
  readonly notificationIcon = saxNotificationOutline;
  readonly clockIcon = saxClock1Outline;
  readonly calendarIcon = saxCalendar1Outline;
  readonly profileIcon = saxProfile2userOutline;

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        startWith(null),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        const state = this.resolveRouteState();
        this.title.set(state.title);
        this.contentPadding.set(state.contentPadding);
        this.mobileSidebarOpen.set(false);
      });

    interval(1000)
      .pipe(startWith(0), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.now.set(new Date()));
  }

  canView(item: NavItem): boolean {
    return this.auth.can(item.section, 'view');
  }

  displayName(): string {
    const user = this.auth.user();
    return user ? `${user.firstName} ${user.lastName}`.trim() : 'کاربر';
  }

  logout(): void {
    this.auth.logout();
  }

  toggleSidebar(): void {
    this.sidebarCollapsed.update((value) => !value);
  }

  toggleMobileSidebar(): void {
    this.mobileSidebarOpen.update((value) => !value);
  }

  closeMobileSidebar(): void {
    this.mobileSidebarOpen.set(false);
  }

  desktopSidebarIcon(): string {
    return this.sidebarCollapsed() ? saxSidebarRightOutline : saxSidebarLeftOutline;
  }

  navIcon(item: NavItem): string {
    switch (item.icon) {
      case 'tracking':
        return saxMapOutline;
      case 'users':
        return saxProfile2userOutline;
      case 'roles':
        return saxHierarchyOutline;
      case 'vehicles':
        return saxCarOutline;
      case 'drivers':
        return saxDriverOutline;
      case 'workers':
        return saxPeopleOutline;
      case 'shifts':
        return saxCalendar1Outline;
      default:
        return saxMapOutline;
    }
  }

  private resolveRouteState(): { title: string; contentPadding: boolean } {
    let current = this.route;
    while (current.firstChild) {
      current = current.firstChild;
    }

    return {
      title:
        (current.snapshot.data['title'] as string | undefined) ??
        'سامانه کنترل و نظارت ناوگان',
      contentPadding: current.snapshot.data['contentPadding'] !== false,
    };
  }
}
