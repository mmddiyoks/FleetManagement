import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { NgIcon } from '@ng-icons/core';
import {
  saxArrowLeft2Outline,
  saxCarOutline,
  saxCloseCircleOutline,
  saxMenu1Outline,
  saxSearchNormal1Outline,
} from '@ng-icons/iconsax/outline';
import { createEmpty, extend, isEmpty } from 'ol/extent';
import Feature from 'ol/Feature';
import LineString from 'ol/geom/LineString';
import Point from 'ol/geom/Point';
import Map from 'ol/Map';
import View from 'ol/View';
import TileLayer from 'ol/layer/Tile';
import VectorLayer from 'ol/layer/Vector';
import { fromLonLat } from 'ol/proj';
import OSM from 'ol/source/OSM';
import VectorSource from 'ol/source/Vector';
import { Circle as CircleStyle, Fill, Stroke, Style, Text } from 'ol/style';
import { ApiService } from '../../core/api.service';
import {
  TrackingVehicle,
  VehicleStatus,
  vehicleStatusClass,
  vehicleStatusLabel,
} from '../../core/models';

type TrackingFilter = 'all' | VehicleStatus;
type TrackingTab = 'vehicles' | 'layers';
type Coordinate = [number, number];

@Component({
  selector: 'app-tracking-page',
  imports: [CommonModule, FormsModule, NgIcon],
  templateUrl: './tracking-page.component.html',
  styleUrl: './tracking-page.component.css',
})
export class TrackingPageComponent implements AfterViewInit {
  private readonly api = inject(ApiService);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('mapElement') private readonly mapElement?: ElementRef<HTMLDivElement>;

  readonly activeTab = signal<TrackingTab>('vehicles');
  readonly vehicles = signal<TrackingVehicle[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly search = signal('');
  readonly statusFilter = signal<TrackingFilter>('all');
  readonly selectedId = signal<string | null>(null);
  readonly panelOpen = signal(true);

  readonly menuIcon = saxMenu1Outline;
  readonly closeIcon = saxCloseCircleOutline;
  readonly carIcon = saxCarOutline;
  readonly arrowIcon = saxArrowLeft2Outline;
  readonly searchIcon = saxSearchNormal1Outline;

  readonly filteredVehicles = computed(() =>
    this.vehicles().filter((vehicle) => {
      const matchesSearch = searchIn(
        this.search(),
        vehicle.vehicleCode,
        vehicle.organizationName,
        vehicle.plateNumber,
        vehicle.usageType,
      );
      const matchesStatus =
        this.statusFilter() === 'all' || vehicle.status === this.statusFilter();

      return matchesSearch && matchesStatus;
    }),
  );

  readonly selectedVehicle = computed(() => {
    const filtered = this.filteredVehicles();
    if (!filtered.length) {
      return null;
    }

    const selected = filtered.find((item) => item.id === this.selectedId());
    return selected ?? filtered[0] ?? null;
  });

  readonly counts = computed(() => ({
    all: this.vehicles().length,
    moving: this.vehicles().filter((item) => item.status === 'moving').length,
    stopped: this.vehicles().filter((item) => item.status === 'stopped').length,
    offline: this.vehicles().filter((item) => item.status === 'offline').length,
  }));

  private map?: Map;
  private readonly markerSource = new VectorSource();
  private readonly markerLayer = new VectorLayer({
    source: this.markerSource,
  });
  private readonly routeSource = new VectorSource();
  private readonly routeLayer = new VectorLayer({
    source: this.routeSource,
  });
  private readonly routeFeature = new Feature({
    geometry: new LineString([]),
  });
  private hasFitted = false;
  private resizeObserver?: ResizeObserver;
  private routeCoordinates: Coordinate[] = [];
  private routeAnimationFrame: number | null = null;
  private routeAnimationStartedAt = 0;
  private routePhase: 'draw' | 'erase' = 'draw';
  private routePauseUntil = 0;
  private readonly routePhaseDuration = 2600;

  constructor() {
    effect(
      () => {
        const visibleVehicles = this.filteredVehicles();
        const currentSelectedId = this.selectedId();

        if (!visibleVehicles.length) {
          if (currentSelectedId !== null) {
            this.selectedId.set(null);
          }
          return;
        }

        if (
          !currentSelectedId ||
          !visibleVehicles.some((item) => item.id === currentSelectedId)
        ) {
          this.selectedId.set(visibleVehicles[0].id);
        }
      },
      { allowSignalWrites: true },
    );

    effect(() => {
      this.vehicles();
      this.selectedId();
      this.renderMapFeatures();
      this.renderSelectedRoute();
    });

    this.destroyRef.onDestroy(() => {
      this.stopRouteAnimation();
      this.resizeObserver?.disconnect();
      this.map?.setTarget(undefined);
    });

    this.loadVehicles();
  }

  ngAfterViewInit(): void {
    this.map = new Map({
      target: this.mapElement?.nativeElement,
      layers: [
        new TileLayer({
          source: new OSM(),
        }),
        this.routeLayer,
        this.markerLayer,
      ],
      view: new View({
        center: fromLonLat([52.531, 29.61]),
        zoom: 11.6,
      }),
    });

    this.map.on('singleclick', (event) => {
      let vehicleId: string | null = null;
      this.map?.forEachFeatureAtPixel(event.pixel, (feature) => {
        const candidate = feature.get('vehicleId');
        if (candidate) {
          vehicleId = String(candidate);
          return true;
        }
        return false;
      });

      if (vehicleId && this.activeTab() === 'vehicles') {
        const vehicle = this.vehicles().find((item) => item.id === vehicleId);
        if (vehicle) {
          this.selectVehicle(vehicle);
        }
      }
    });

    if (this.mapElement?.nativeElement && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.map?.updateSize());
      this.resizeObserver.observe(this.mapElement.nativeElement);
    }

    this.renderMapFeatures();
    this.renderSelectedRoute();
  }

  setSearch(value: string): void {
    this.search.set(value);
  }

  setActiveTab(value: TrackingTab): void {
    this.activeTab.set(value);
  }

  setStatusFilter(value: TrackingFilter): void {
    this.statusFilter.set(value);
  }

  selectVehicle(vehicle: TrackingVehicle): void {
    this.selectedId.set(vehicle.id);
    this.focusVehicle(vehicle);
    this.panelOpen.set(false);
  }

  showPanel(): void {
    this.panelOpen.set(true);
  }

  hidePanel(): void {
    this.panelOpen.set(false);
  }

  statusLabel(status: VehicleStatus): string {
    return vehicleStatusLabel(status);
  }

  statusClass(status: VehicleStatus): string {
    return `status-chip ${vehicleStatusClass(status)}`;
  }

  speedLabel(vehicle: TrackingVehicle): string {
    return vehicle.latestPosition ? `${vehicle.latestPosition.speed} km/h` : 'بدون داده';
  }

  lastUpdate(vehicle: TrackingVehicle): string {
    if (!vehicle.latestPosition) {
      return 'بدون موقعیت ثبت‌شده';
    }

    return new Date(vehicle.latestPosition.recordedAt).toLocaleString(
      'fa-IR-u-ca-persian',
      {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Tehran',
      },
    );
  }

  trackById(_index: number, item: TrackingVehicle): string {
    return item.id;
  }

  private loadVehicles(): void {
    this.loading.set(true);
    this.error.set('');

    this.api
      .request<TrackingVehicle[]>('tracking/vehicles')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (vehicles) => {
          this.vehicles.set(vehicles);
          this.selectedId.set(vehicles[0]?.id ?? null);
          this.loading.set(false);
          this.renderMapFeatures();
          this.renderSelectedRoute();
        },
        error: (error: HttpErrorResponse) => {
          this.loading.set(false);
          this.error.set(
            (error.error?.message as string | undefined) ??
              'دریافت داده‌های ردیابی ناموفق بود.',
          );
        },
      });
  }

  private renderMapFeatures(): void {
    if (!this.map) {
      return;
    }

    const selectedId = this.selectedId();
    this.markerSource.clear();
    const extent = createEmpty();

    for (const vehicle of this.vehicles()) {
      const latest = vehicle.latestPosition;
      if (!latest) {
        continue;
      }

      const coordinate = fromLonLat([latest.longitude, latest.latitude]) as Coordinate;
      const feature = new Feature({
        geometry: new Point(coordinate),
        vehicleId: vehicle.id,
      });
      feature.setStyle(buildVehicleStyle(vehicle, vehicle.id === selectedId));
      this.markerSource.addFeature(feature);
      extend(extent, [coordinate[0], coordinate[1], coordinate[0], coordinate[1]]);
    }

    if (!isEmpty(extent) && !this.hasFitted) {
      this.map.getView().fit(extent, {
        padding: [80, 80, 80, 80],
        maxZoom: 12.8,
        duration: 500,
      });
      this.hasFitted = true;
    }
  }

  private renderSelectedRoute(): void {
    if (!this.map) {
      return;
    }

    this.routeSource.clear();
    this.stopRouteAnimation();

    const vehicle = this.selectedVehicle();
    if (!vehicle) {
      return;
    }

    const coordinates = this.prepareRouteCoordinates(vehicle);
    if (coordinates.length < 2) {
      return;
    }

    this.routeCoordinates = coordinates;
    this.routeFeature.setStyle(buildRouteStyle());
    this.routeSource.addFeature(this.routeFeature);
    this.routeSource.addFeature(buildRouteEdgeFeature(coordinates[0], 'start'));
    this.routeSource.addFeature(buildRouteEdgeFeature(coordinates[coordinates.length - 1], 'end'));
    this.startRouteAnimation();
  }

  private prepareRouteCoordinates(vehicle: TrackingVehicle): Coordinate[] {
    const projected = [...vehicle.recentPositions]
      .sort((left, right) => +new Date(left.recordedAt) - +new Date(right.recordedAt))
      .map((point) => fromLonLat([point.longitude, point.latitude]) as Coordinate);

    return createCurvedPath(projected);
  }

  private focusVehicle(vehicle: TrackingVehicle): void {
    if (!this.map || !vehicle.latestPosition) {
      return;
    }

    this.map.getView().animate({
      center: fromLonLat([vehicle.latestPosition.longitude, vehicle.latestPosition.latitude]),
      zoom: 13.1,
      duration: 500,
    });
  }

  private startRouteAnimation(): void {
    if (this.routeCoordinates.length < 2) {
      return;
    }

    this.routePhase = 'draw';
    this.routeAnimationStartedAt = 0;
    this.routePauseUntil = 0;
    this.routeAnimationFrame = requestAnimationFrame((time) => this.animateRoute(time));
  }

  private stopRouteAnimation(): void {
    if (this.routeAnimationFrame !== null) {
      cancelAnimationFrame(this.routeAnimationFrame);
      this.routeAnimationFrame = null;
    }
  }

  private animateRoute(time: number): void {
    if (this.routeCoordinates.length < 2) {
      this.routeFeature.setGeometry(new LineString([]));
      this.routeAnimationFrame = null;
      return;
    }

    if (this.routePauseUntil) {
      if (time < this.routePauseUntil) {
        this.routeAnimationFrame = requestAnimationFrame((nextTime) => this.animateRoute(nextTime));
        return;
      }

      this.routePauseUntil = 0;
      this.routeAnimationStartedAt = time;
      this.routePhase = this.routePhase === 'draw' ? 'erase' : 'draw';
    }

    if (!this.routeAnimationStartedAt) {
      this.routeAnimationStartedAt = time;
    }

    const progress = Math.min(1, (time - this.routeAnimationStartedAt) / this.routePhaseDuration);
    const visibleCoordinates =
      this.routePhase === 'draw'
        ? slicePath(this.routeCoordinates, 0, progress)
        : slicePath(this.routeCoordinates, progress, 1);

    this.routeFeature.setGeometry(new LineString(visibleCoordinates));

    if (progress >= 1) {
      this.routePauseUntil = time + 320;
    }

    this.routeAnimationFrame = requestAnimationFrame((nextTime) => this.animateRoute(nextTime));
  }
}

function buildVehicleStyle(vehicle: TrackingVehicle, selected: boolean): Style {
  const colors: Record<VehicleStatus, string> = {
    moving: '#2bb78f',
    stopped: '#f0b35e',
    offline: '#eb5b67',
  };

  return new Style({
    image: new CircleStyle({
      radius: selected ? 12 : 9,
      fill: new Fill({
        color: colors[vehicle.status],
      }),
      stroke: new Stroke({
        color: selected ? '#0f172a' : 'white',
        width: selected ? 3 : 2,
      }),
    }),
    text: new Text({
      text: vehicle.vehicleCode,
      offsetY: selected ? -24 : -18,
      font: selected ? '700 12px Vazir' : '500 11px Vazir',
      padding: [4, 6, 4, 6],
      fill: new Fill({
        color: '#16323c',
      }),
      backgroundFill: new Fill({
        color: 'rgba(255,255,255,0.92)',
      }),
      backgroundStroke: new Stroke({
        color: 'rgba(73,194,192,0.2)',
        width: 1,
      }),
    }),
  });
}

function buildRouteStyle(): Style[] {
  return [
    new Style({
      stroke: new Stroke({
        color: 'rgba(31, 135, 141, 0.18)',
        width: 12,
        lineCap: 'round',
        lineJoin: 'round',
      }),
    }),
    new Style({
      stroke: new Stroke({
        color: '#49c2c0',
        width: 4.5,
        lineCap: 'round',
        lineJoin: 'round',
      }),
    }),
  ];
}

function buildRouteEdgeFeature(coordinate: Coordinate, mode: 'start' | 'end'): Feature<Point> {
  const feature = new Feature({
    geometry: new Point(coordinate),
  });

  feature.setStyle(
    new Style({
      image: new CircleStyle({
        radius: mode === 'start' ? 6 : 7,
        fill: new Fill({
          color: mode === 'start' ? '#1f878d' : '#39bb92',
        }),
        stroke: new Stroke({
          color: 'white',
          width: 2,
        }),
      }),
    }),
  );

  return feature;
}

function createCurvedPath(points: Coordinate[]): Coordinate[] {
  if (points.length < 2) {
    return points;
  }

  if (points.length === 2) {
    return buildArc(points[0], points[1], 24);
  }

  const result: Coordinate[] = [];
  const segments = 12;

  for (let index = 0; index < points.length - 1; index += 1) {
    const p0 = points[index - 1] ?? points[index];
    const p1 = points[index];
    const p2 = points[index + 1];
    const p3 = points[index + 2] ?? p2;

    for (let step = 0; step <= segments; step += 1) {
      if (index > 0 && step === 0) {
        continue;
      }

      const t = step / segments;
      const t2 = t * t;
      const t3 = t2 * t;

      const x =
        0.5 *
        ((2 * p1[0]) +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y =
        0.5 *
        ((2 * p1[1]) +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);

      result.push([x, y]);
    }
  }

  return result;
}

function buildArc(start: Coordinate, end: Coordinate, segments: number): Coordinate[] {
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const distance = Math.hypot(dx, dy);
  const normalX = distance === 0 ? 0 : -dy / distance;
  const normalY = distance === 0 ? 0 : dx / distance;
  const control: Coordinate = [
    (start[0] + end[0]) / 2 + normalX * distance * 0.18,
    (start[1] + end[1]) / 2 + normalY * distance * 0.18,
  ];
  const path: Coordinate[] = [];

  for (let step = 0; step <= segments; step += 1) {
    const t = step / segments;
    const oneMinusT = 1 - t;

    path.push([
      oneMinusT * oneMinusT * start[0] + 2 * oneMinusT * t * control[0] + t * t * end[0],
      oneMinusT * oneMinusT * start[1] + 2 * oneMinusT * t * control[1] + t * t * end[1],
    ]);
  }

  return path;
}

function slicePath(points: Coordinate[], startProgress: number, endProgress: number): Coordinate[] {
  if (points.length < 2) {
    return points;
  }

  const segmentCount = points.length - 1;
  const start = clamp(startProgress, 0, 1) * segmentCount;
  const end = clamp(endProgress, 0, 1) * segmentCount;

  if (end < start) {
    return [points[0], points[0]];
  }

  const startPoint = pointAt(points, start);
  const endPoint = pointAt(points, end);
  const startIndex = Math.floor(start);
  const endIndex = Math.floor(end);
  const visible: Coordinate[] = [startPoint];

  for (let index = startIndex + 1; index <= endIndex; index += 1) {
    visible.push(points[index]);
  }

  if (!isSameCoordinate(visible[visible.length - 1], endPoint)) {
    visible.push(endPoint);
  }

  if (visible.length === 1) {
    visible.push(endPoint);
  }

  return visible;
}

function pointAt(points: Coordinate[], position: number): Coordinate {
  const index = Math.floor(position);
  const nextIndex = Math.min(index + 1, points.length - 1);
  const progress = position - index;
  const start = points[index] ?? points[points.length - 1];
  const end = points[nextIndex] ?? start;

  return [
    start[0] + (end[0] - start[0]) * progress,
    start[1] + (end[1] - start[1]) * progress,
  ];
}

function isSameCoordinate(left: Coordinate, right: Coordinate): boolean {
  return left[0] === right[0] && left[1] === right[1];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function searchIn(search: string, ...values: string[]): boolean {
  const normalizedSearch = search.trim().toLowerCase();
  if (!normalizedSearch) {
    return true;
  }

  return values.some((value) => value.toLowerCase().includes(normalizedSearch));
}
