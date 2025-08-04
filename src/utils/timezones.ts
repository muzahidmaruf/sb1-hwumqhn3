export interface Timezone {
  value: string;
  label: string;
  offset: string;
}

export const timezones: Timezone[] = [
  { value: 'UTC-12', label: '(UTC-12:00) International Date Line West', offset: '-12:00' },
  { value: 'UTC-11', label: '(UTC-11:00) Coordinated Universal Time-11', offset: '-11:00' },
  { value: 'UTC-10', label: '(UTC-10:00) Hawaii', offset: '-10:00' },
  { value: 'UTC-9', label: '(UTC-09:00) Alaska', offset: '-09:00' },
  { value: 'UTC-8', label: '(UTC-08:00) Pacific Time (US & Canada)', offset: '-08:00' },
  { value: 'UTC-7', label: '(UTC-07:00) Mountain Time (US & Canada)', offset: '-07:00' },
  { value: 'UTC-6', label: '(UTC-06:00) Central Time (US & Canada)', offset: '-06:00' },
  { value: 'UTC-5', label: '(UTC-05:00) Eastern Time (US & Canada)', offset: '-05:00' },
  { value: 'UTC-4', label: '(UTC-04:00) Atlantic Time (Canada)', offset: '-04:00' },
  { value: 'UTC-3', label: '(UTC-03:00) Brasilia, Buenos Aires', offset: '-03:00' },
  { value: 'UTC-2', label: '(UTC-02:00) Coordinated Universal Time-02', offset: '-02:00' },
  { value: 'UTC-1', label: '(UTC-01:00) Azores', offset: '-01:00' },
  { value: 'UTC+0', label: '(UTC+00:00) London, Dublin, Lisbon', offset: '+00:00' },
  { value: 'UTC+1', label: '(UTC+01:00) Berlin, Paris, Rome', offset: '+01:00' },
  { value: 'UTC+2', label: '(UTC+02:00) Cairo, Helsinki, Athens', offset: '+02:00' },
  { value: 'UTC+3', label: '(UTC+03:00) Moscow, Kuwait, Riyadh', offset: '+03:00' },
  { value: 'UTC+4', label: '(UTC+04:00) Abu Dhabi, Muscat', offset: '+04:00' },
  { value: 'UTC+5', label: '(UTC+05:00) Islamabad, Karachi', offset: '+05:00' },
  { value: 'UTC+5:30', label: '(UTC+05:30) New Delhi, Mumbai, Kolkata', offset: '+05:30' },
  { value: 'UTC+6', label: '(UTC+06:00) Almaty, Dhaka', offset: '+06:00' },
  { value: 'UTC+7', label: '(UTC+07:00) Bangkok, Jakarta', offset: '+07:00' },
  { value: 'UTC+8', label: '(UTC+08:00) Beijing, Singapore, Hong Kong', offset: '+08:00' },
  { value: 'UTC+9', label: '(UTC+09:00) Tokyo, Seoul', offset: '+09:00' },
  { value: 'UTC+10', label: '(UTC+10:00) Sydney, Melbourne', offset: '+10:00' },
  { value: 'UTC+11', label: '(UTC+11:00) Solomon Islands', offset: '+11:00' },
  { value: 'UTC+12', label: '(UTC+12:00) Auckland, Fiji', offset: '+12:00' }
];

export const getLocalTimezone = (): string => {
  const offset = new Date().getTimezoneOffset();
  const hours = Math.floor(Math.abs(offset) / 60);
  const minutes = Math.abs(offset) % 60;
  const sign = offset <= 0 ? '+' : '-';
  
  if (minutes === 0) {
    return `UTC${sign}${hours}`;
  } else {
    return `UTC${sign}${hours}:${minutes.toString().padStart(2, '0')}`;
  }
};

export const convertToUTC = (localDateTime: string, timezone: string): string => {
  const [datePart, timePart] = localDateTime.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);
  
  // Create date as if it's in the specified timezone (not browser's local timezone)
  // We treat the input as if it's already in the target timezone
  const dateInTargetTimezone = new Date(Date.UTC(year, month - 1, day, hour, minute));
  
  // Get timezone offset in minutes
  const timezoneData = timezones.find(tz => tz.value === timezone);
  if (!timezoneData) return localDateTime;
  
  const offsetString = timezoneData.offset;
  const offsetSign = offsetString.charAt(0) === '+' ? 1 : -1;
  const [offsetHours, offsetMinutes = 0] = offsetString.slice(1).split(':').map(Number);
  const totalOffsetMinutes = offsetSign * (offsetHours * 60 + offsetMinutes);
  
  // Convert to UTC by subtracting the timezone offset
  // If timezone is UTC+6, we subtract 6 hours to get UTC
  const utcDate = new Date(dateInTargetTimezone.getTime() - totalOffsetMinutes * 60 * 1000);
  
  return utcDate.toISOString();
};

export const convertFromUTC = (utcDateTime: string, timezone: string): string => {
  const utcDate = new Date(utcDateTime);
  
  // Get timezone offset in minutes
  const timezoneData = timezones.find(tz => tz.value === timezone);
  if (!timezoneData) return utcDateTime.slice(0, 16);
  
  const offsetString = timezoneData.offset;
  const offsetSign = offsetString.charAt(0) === '+' ? 1 : -1;
  const [offsetHours, offsetMinutes = 0] = offsetString.slice(1).split(':').map(Number);
  const totalOffsetMinutes = offsetSign * (offsetHours * 60 + offsetMinutes);
  
  // Convert from UTC to target timezone by adding the timezone offset
  // If timezone is UTC+6, we add 6 hours to UTC to get local time
  const localDate = new Date(utcDate.getTime() + totalOffsetMinutes * 60 * 1000);
  
  return localDate.toISOString().slice(0, 16);
};