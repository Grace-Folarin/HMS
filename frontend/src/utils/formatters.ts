import { format, parseISO } from 'date-fns';

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  try {
    return format(parseISO(dateStr), 'dd MMM yyyy');
  } catch {
    return dateStr;
  }
}

export function formatDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  try {
    return format(parseISO(dateStr), 'dd MMM yyyy, HH:mm');
  } catch {
    return dateStr;
  }
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 2,
  }).format(amount);
}

export function formatAge(dateOfBirth: string): string {
  const dob = parseISO(dateOfBirth);
  const today = new Date();
  const years = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  const age = m < 0 || (m === 0 && today.getDate() < dob.getDate()) ? years - 1 : years;
  return `${age} yrs`;
}
