import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  list<T>(resource: string, params?: Record<string, unknown>): Observable<T[]> {
    return this.http.get<T[]>(`/api/${resource}`, { params: toHttpParams(params) });
  }

  get<T>(resource: string, id: string): Observable<T> {
    return this.http.get<T>(`/api/${resource}/${id}`);
  }

  post<T>(resource: string, payload: unknown): Observable<T> {
    return this.http.post<T>(`/api/${resource}`, payload);
  }

  patch<T>(resource: string, id: string, payload: unknown): Observable<T> {
    return this.http.patch<T>(`/api/${resource}/${id}`, payload);
  }

  delete(resource: string, id: string): Observable<void> {
    return this.http.delete<void>(`/api/${resource}/${id}`);
  }

  request<T>(url: string, params?: Record<string, unknown>): Observable<T> {
    return this.http.get<T>(`/api/${url}`, { params: toHttpParams(params) });
  }
}

function toHttpParams(params?: Record<string, unknown>): HttpParams | undefined {
  if (!params) {
    return undefined;
  }

  let httpParams = new HttpParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') {
      continue;
    }
    httpParams = httpParams.set(key, String(value));
  }
  return httpParams;
}
