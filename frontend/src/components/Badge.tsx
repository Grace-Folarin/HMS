type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'default' | 'purple';

const variantClasses: Record<BadgeVariant, string> = {
  success: 'bg-green-100 text-green-800',
  warning: 'bg-yellow-100 text-yellow-800',
  danger: 'bg-red-100 text-red-800',
  info: 'bg-blue-100 text-blue-800',
  default: 'bg-gray-100 text-gray-700',
  purple: 'bg-purple-100 text-purple-800',
};

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

export function Badge({ children, variant = 'default', className = '' }: BadgeProps) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${variantClasses[variant]} ${className}`}>
      {children}
    </span>
  );
}

export function triageBadge(level: string | null) {
  if (!level) return <Badge variant="default">—</Badge>;
  const map: Record<string, BadgeVariant> = {
    Critical: 'danger',
    Emergent: 'danger',
    Urgent: 'warning',
    'Less Urgent': 'info',
    'Non Urgent': 'success',
  };
  return <Badge variant={map[level] ?? 'default'}>{level}</Badge>;
}

export function paymentStatusBadge(status: string) {
  const map: Record<string, BadgeVariant> = {
    Paid: 'success',
    Partial: 'warning',
    Unpaid: 'danger',
    Waived: 'purple',
  };
  return <Badge variant={map[status] ?? 'default'}>{status}</Badge>;
}

export function admissionStatusBadge(status: string) {
  const map: Record<string, BadgeVariant> = {
    Active: 'success',
    Discharged: 'default',
    Transferred: 'info',
  };
  return <Badge variant={map[status] ?? 'default'}>{status}</Badge>;
}

export function prescriptionStatusBadge(status: string) {
  const map: Record<string, BadgeVariant> = {
    Pending: 'warning',
    Dispensed: 'success',
    Cancelled: 'danger',
  };
  return <Badge variant={map[status] ?? 'default'}>{status}</Badge>;
}

export function labOrderStatusBadge(status: string) {
  const map: Record<string, BadgeVariant> = {
    Pending:     'warning',
    'In Progress': 'info',
    Completed:   'success',
    Cancelled:   'danger',
  };
  return <Badge variant={map[status] ?? 'default'}>{status}</Badge>;
}

export function labPriorityBadge(priority: string) {
  const map: Record<string, BadgeVariant> = {
    Routine: 'default',
    Urgent:  'warning',
    STAT:    'danger',
  };
  return <Badge variant={map[priority] ?? 'default'}>{priority}</Badge>;
}

export function interpretationBadge(value: string | null | undefined) {
  if (!value) return null;
  const map: Record<string, BadgeVariant> = {
    Normal:   'success',
    Low:      'info',
    High:     'warning',
    Critical: 'danger',
  };
  return <Badge variant={map[value] ?? 'default'}>{value}</Badge>;
}

export function appointmentStatusBadge(status: string) {
  const map: Record<string, BadgeVariant> = {
    Scheduled:  'info',
    Confirmed:  'purple',
    Completed:  'success',
    Cancelled:  'danger',
    'No Show':  'default',
  };
  return <Badge variant={map[status] ?? 'default'}>{status}</Badge>;
}
