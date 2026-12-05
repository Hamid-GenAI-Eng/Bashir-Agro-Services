import React from 'react';

export type BadgeVariant = 'success' | 'warning' | 'error' | 'primary' | 'neutral';

interface StatusBadgeProps {
  label: string;
  variant: BadgeVariant;
  dot?: boolean;
}

const VARIANT_CLASSES: Record<BadgeVariant, { wrap: string; dot: string }> = {
  success: {
    wrap: 'bg-secondary-95 text-light-on-secondary-container',
    dot: 'bg-agriculture-green',
  },
  warning: {
    wrap: 'bg-tertiary-95 text-light-on-tertiary-container',
    dot: 'bg-harvest-amber',
  },
  error: {
    wrap: 'bg-error-95 text-error-30',
    dot: 'bg-error',
  },
  primary: {
    wrap: 'bg-primary-95 text-light-on-primary-container',
    dot: 'bg-light-primary',
  },
  neutral: {
    wrap: 'bg-light-surface-variant border border-light-outline text-light-on-surface-variant',
    dot: 'bg-light-on-surface-variant',
  },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ label, variant, dot = true }) => {
  const styles = VARIANT_CLASSES[variant];
  return (
    <span
      role="status"
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full whitespace-nowrap font-label text-label-md ${styles.wrap}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${styles.dot}`} />}
      <span className="whitespace-nowrap">{label}</span>
    </span>
  );
};
