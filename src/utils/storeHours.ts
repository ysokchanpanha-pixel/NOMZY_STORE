import { OpeningHourDay } from '../types/nomzy';

export function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function formatRating(tenths: number): string {
  return (tenths / 10).toFixed(1);
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export interface PhnomPenhStoreStatus {
  isOpenNow: boolean;
  currentDayName: string;
  currentTimeFormatted: string;
  todaySchedule: OpeningHourDay | null;
  statusDetail: string;
}

export function computePhnomPenhStoreStatus(
  hours: OpeningHourDay[] | undefined,
  nowDate: Date = new Date()
): PhnomPenhStoreStatus {
  const dayFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Phnom_Penh',
    weekday: 'long',
  });
  const timeFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Phnom_Penh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const displayTimeFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Phnom_Penh',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  const currentDayName = dayFormatter.format(nowDate);
  const parts = timeFormatter.formatToParts(nowDate);
  const hourPart = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
  const minPart = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const currentMinutes = (hourPart === 24 ? 0 : hourPart) * 60 + minPart;
  const currentTimeFormatted = displayTimeFormatter.format(nowDate);

  const todaySchedule =
    hours?.find((h) => h.day.toLowerCase() === currentDayName.toLowerCase()) ?? null;

  if (!todaySchedule || todaySchedule.closed) {
    return {
      isOpenNow: false,
      currentDayName,
      currentTimeFormatted,
      todaySchedule,
      statusDetail: 'Closed today',
    };
  }

  const openMinutes = parseMinutes(todaySchedule.open);
  const closeMinutes = parseMinutes(todaySchedule.close);
  const isOpenNow = currentMinutes >= openMinutes && currentMinutes < closeMinutes;

  return {
    isOpenNow,
    currentDayName,
    currentTimeFormatted,
    todaySchedule,
    statusDetail: isOpenNow
      ? `Closes at ${formatTime12h(todaySchedule.close)} ICT`
      : currentMinutes < openMinutes
        ? `Opens at ${formatTime12h(todaySchedule.open)} ICT`
        : `Reopens tomorrow`,
  };
}
