import { JalaliDatePipe } from './jalali-date-pipe';

describe('JalaliDatePipe', () => {
  it('creates an instance', () => {
    const pipe = new JalaliDatePipe();
    expect(pipe).toBeTruthy();
  });

  it('returns an empty string for empty values', () => {
    const pipe = new JalaliDatePipe();
    expect(pipe.transform(null)).toBe('');
  });

  it('formats a valid date', () => {
    const pipe = new JalaliDatePipe();
    expect(pipe.transform('2026-05-01T10:30:00Z', 'time')).not.toBe('');
  });
});
