import { Pipe, PipeTransform } from '@angular/core';

type JalaliDateFormat = 'datetime' | 'date' | 'time' | 'weekdayTime';

const locale = 'fa-IR-u-ca-persian';
const tehranTimeZone = 'Asia/Tehran';

const formatters: Record<JalaliDateFormat, Intl.DateTimeFormat> = {
  datetime: new Intl.DateTimeFormat(locale, {
    timeZone: tehranTimeZone,
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }),
  date: new Intl.DateTimeFormat(locale, {
    timeZone: tehranTimeZone,
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }),
  time: new Intl.DateTimeFormat(locale, {
    timeZone: tehranTimeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }),
  weekdayTime: new Intl.DateTimeFormat(locale, {
    timeZone: tehranTimeZone,
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }),
};

@Pipe({
  name: 'jalaliDate',
  standalone: true,
})
export class JalaliDatePipe implements PipeTransform {
  transform(
    value: Date | string | number | null | undefined,
    format: JalaliDateFormat = 'datetime',
  ): string {
    if (value == null || value === '') {
      return '';
    }

    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
      return '';
    }

    return formatters[format].format(date);
  }
}
