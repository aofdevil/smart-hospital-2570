import { STATUS_LABEL, type AssessmentStatus } from '@/lib/types';
import { cn } from '@/lib/format';

export const STATUS_STYLE: Record<AssessmentStatus, string> = {
  passed: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  failed: 'border-red-200 bg-red-50 text-red-600',
  in_progress: 'border-sky-200 bg-sky-50 text-sky-700',
  pending_review: 'border-amber-200 bg-amber-50 text-amber-700',
  not_started: 'border-slate-200 bg-slate-50 text-slate-500',
};

export const STATUS_HEX: Record<AssessmentStatus, string> = {
  passed: '#10b981',
  failed: '#ef4444',
  in_progress: '#0ea5e9',
  pending_review: '#f59e0b',
  not_started: '#cbd5e1',
};

export function StatusBadge({ status, className }: { status: AssessmentStatus; className?: string }) {
  return <span className={cn('badge', STATUS_STYLE[status], className)}>{STATUS_LABEL[status]}</span>;
}

export function EssentialBadge({ score, earned }: { score: number; earned?: number }) {
  if (!score) return <span className="badge border-slate-200 bg-slate-50 text-slate-500">ข้อเสริม</span>;
  if (earned !== undefined && earned >= score) return <span className="badge border-emerald-200 bg-emerald-50 text-emerald-700">จำเป็น ✓ ({score})</span>;
  return <span className="badge border-accent-200 bg-accent-50 text-accent-700">จำเป็น ({score})</span>;
}

export function Progress({ value, className, color }: { value: number; className?: string; color?: string }) {
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-slate-100', className)}>
      <div
        className={cn('h-full rounded-full transition-all', !color && 'bg-primary-500')}
        style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }}
      />
    </div>
  );
}
