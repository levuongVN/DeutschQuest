import React from 'react';
import { AlertTriangle, Inbox, RefreshCw, WifiOff } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { ArticleType } from '@/data/prototypeFixtures';
import { FritzMascot } from '@/assets/mascot/FritzMascot';
import { Button } from '@/components/ui/button';

export { Button };

const ARTICLE_META: Record<Exclude<ArticleType, null>, { label: string; bg: string; ink: string; border: string }> = {
  der: {
    label: 'der · đực',
    bg: 'var(--article-der-bg)',
    ink: 'var(--article-der-ink)',
    border: 'var(--article-der-border)',
  },
  die: {
    label: 'die · cái',
    bg: 'var(--article-die-bg)',
    ink: 'var(--article-die-ink)',
    border: 'var(--article-die-border)',
  },
  das: {
    label: 'das · trung',
    bg: 'var(--article-das-bg)',
    ink: 'var(--article-das-ink)',
    border: 'var(--article-das-border)',
  },
  'Pl.': {
    label: 'Pl. · số nhiều',
    bg: 'var(--article-pl-bg)',
    ink: 'var(--article-pl-ink)',
    border: 'var(--article-pl-border)',
  },
};

export const ArticlePill: React.FC<{ article: ArticleType; compact?: boolean; className?: string }> = ({
  article,
  compact = false,
  className,
}) => {
  if (!article) return null;
  const meta = ARTICLE_META[article];
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-semibold tracking-tight whitespace-nowrap',
        className,
      )}
      style={{
        backgroundColor: meta.bg,
        color: meta.ink,
        borderColor: meta.border,
      }}
    >
      {compact ? article : meta.label}
    </span>
  );
};

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: 'neutral' | 'mint' | 'blue' | 'fox' | 'reward' | 'purple' | 'error';
  className?: string;
}> = ({ children, tone = 'neutral', className }) => {
  const styles: Record<string, string> = {
    neutral: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
    mint: 'bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)] border-[var(--brand-primary)]/30',
    blue: 'bg-[var(--brand-secondary-soft)] text-[var(--brand-secondary-ink)] border-[var(--brand-secondary)]/30',
    fox: 'bg-[var(--brand-fox-soft)] text-[var(--brand-fox-ink)] border-[var(--brand-fox)]/30',
    reward: 'bg-[var(--brand-reward-soft)] text-[var(--brand-reward)] border-[var(--brand-reward-border)]',
    purple: 'bg-[var(--brand-purple-soft)] text-[var(--brand-purple)] border-[var(--brand-purple)]/30',
    error: 'bg-[var(--brand-error-soft)] text-[var(--brand-error)] border-[var(--brand-error)]/30',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        styles[tone],
        className,
      )}
    >
      {children}
    </span>
  );
};

export const ProgressBar: React.FC<{ value: number; max?: number; label?: string; className?: string }> = ({
  value,
  max = 100,
  label,
  className,
}) => {
  const pct = max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0;
  return (
    <div
      className={cn('w-full h-2.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden', className)}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? 'Tiến độ học tập'}
    >
      <div
        className="h-full rounded-full bg-[var(--brand-primary)] transition-[width] duration-300"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
};

export const PrototypeStateOverlay: React.FC<{
  mode: 'loading' | 'empty' | 'error';
  onReset: () => void;
}> = ({ mode, onReset }) => {
  if (mode === 'loading') {
    return (
      <div className="dq-card p-6 space-y-4" aria-busy="true" aria-label="Đang tải dữ liệu mẫu">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-full bg-[var(--bg-subtle)] animate-pulse" />
          <div className="space-y-2 flex-1">
            <div className="h-4 w-48 rounded bg-[var(--bg-subtle)] animate-pulse" />
            <div className="h-3 w-72 max-w-full rounded bg-[var(--bg-subtle)] animate-pulse" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-[var(--bg-subtle)] animate-pulse" />
          ))}
        </div>
        <div className="flex justify-end">
          <Button variant="secondary" size="sm" onClick={onReset}>
            Quay lại màn hình học
          </Button>
        </div>
      </div>
    );
  }

  if (mode === 'empty') {
    return (
      <div className="dq-card p-8 text-center flex flex-col items-center gap-4">
        <FritzMascot pose="sleeping" size={96} />
        <div className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)]">
          <Inbox className="h-4 w-4" aria-hidden="true" />
          <span>Trạng thái trống</span>
        </div>
        <h2 className="text-xl font-bold text-[var(--text-primary)]">Chưa có thẻ hoặc bài tập nào trong mục này</h2>
        <p className="max-w-md text-sm text-[var(--text-secondary)]">
          Bạn có thể thêm từ mới từ Từ điển DE–VI hoặc chọn một chủ đề A1 trên Bản đồ hành trình để bắt đầu ngay.
        </p>
        <Button onClick={onReset}>Hiển thị lại bài học mẫu</Button>
      </div>
    );
  }

  return (
    <div className="dq-card p-8 text-center flex flex-col items-center gap-4 border-[var(--brand-error)]/40" role="alert">
      <FritzMascot pose="encouragement" size={96} />
      <div className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--brand-error)]">
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        <span>Không thể đồng bộ dữ liệu</span>
      </div>
      <h2 className="text-xl font-bold text-[var(--text-primary)]">Kết nối tạm gián đoạn</h2>
      <p className="max-w-md text-sm text-[var(--text-secondary)]">
        Tiến độ cục bộ vẫn được lưu an toàn trong trình duyệt. Bạn có thể thử lại hoặc tiếp tục học ngoại tuyến.
      </p>
      <Button onClick={onReset}>
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        Thử lại ngay
      </Button>
    </div>
  );
};

export const OfflineBanner: React.FC<{ onDismiss: () => void }> = ({ onDismiss }) => (
  <div
    role="status"
    className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--brand-reward-border)] bg-[var(--brand-reward-soft)] px-4 py-2.5 text-sm text-[var(--brand-reward)]"
  >
    <div className="flex items-center gap-2 font-medium">
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>
        Chế độ ngoại tuyến: bạn vẫn ôn thẻ và tra từ điển cục bộ bình thường; đồng bộ đám mây tạm dừng.
      </span>
    </div>
    <button
      type="button"
      onClick={onDismiss}
      className="underline font-semibold cursor-pointer px-2 py-1 rounded"
    >
      Đóng
    </button>
  </div>
);
