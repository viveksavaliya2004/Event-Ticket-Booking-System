import type { EventCategory } from '../types/api';

export function formatCurrencyINR(amount: string | number): string {
  const numeric = typeof amount === 'string' ? Number.parseFloat(amount) : amount;
  if (!Number.isFinite(numeric)) {
    return '₹0.00';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeric);
}

export function formatEventDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatEventDateOnly(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatCategoryLabel(category: EventCategory): string {
  switch (category) {
    case 'CONCERT':
      return 'Concert';
    case 'CONFERENCE':
      return 'Conference';
    case 'SPORTS':
      return 'Sports';
    case 'THEATRE':
      return 'Theatre';
    case 'OTHER':
      return 'Other';
  }
}

export function toLocalDateInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function toLocalTimeInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function combineLocalDateAndTimeToIso(dateStr: string, timeStr: string): string {
  const combined = new Date(`${dateStr}T${timeStr}:00`);
  return combined.toISOString();
}
