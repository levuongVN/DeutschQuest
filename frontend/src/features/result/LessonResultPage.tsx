import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, RotateCcw, Sparkles, Target } from 'lucide-react';
import { FritzMascot } from '@/assets/mascot/FritzMascot';
import { Badge, Button, ProgressBar } from '@/components/ui/Primitives';
import { usePrototype, type SessionSummary } from '@/context/PrototypeContext';
import { useAuthSyncStore } from '@/store/useAuthSyncStore';
import { getUserOfflineDb } from '@/lib/offlineDb';

export const LessonResultPage: React.FC = () => {
  const { lastSession } = usePrototype();
  const { profile } = useAuthSyncStore();
  const [persistedSession, setPersistedSession] = useState<SessionSummary | null>(null);

  useEffect(() => {
    let active = true;
    const uid = profile?.uid ?? 'guest-local';
    void getUserOfflineDb(uid)
      .studySessions.orderBy('completedAtUtc')
      .reverse()
      .first()
      .then((latest) => {
        if (active && latest) setPersistedSession(latest);
      });
    return () => {
      active = false;
    };
  }, [profile?.uid]);

  // Prefer live in-memory navigation summary if user just finished a session, otherwise restore persisted Dexie session on reload!
  const effectiveSession =
    lastSession.sourceLabel !== 'Phiên mẫu A1 · Tự giới thiệu'
      ? lastSession
      : (persistedSession ?? lastSession);

  const accuracy =
    effectiveSession.totalItems > 0
      ? Math.round((effectiveSession.correctCount / effectiveSession.totalItems) * 100)
      : 0;
  const pose = accuracy >= 70 ? 'celebration' : 'encouragement';

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Celebration / Encouragement Hero */}
      <section className="dq-card journal-grid-bg p-6 sm:p-8 text-center flex flex-col items-center gap-4">
        <FritzMascot pose={pose} size={104} />
        <div className="flex flex-wrap justify-center gap-2">
          <Badge tone="mint">{effectiveSession.sourceLabel}</Badge>
          <Badge tone="reward">+{effectiveSession.xpEarned} XP</Badge>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] max-w-xl">
          {accuracy >= 70
            ? 'Hoàn thành xuất sắc! Một bước vững chắc hơn tới Ausbildung.'
            : 'Rất tốt vì bạn đã kiên trì đi hết phiên học!'}
        </h1>

        <div className="w-full max-w-md space-y-2 pt-1">
          <div className="flex justify-between text-xs font-semibold text-[var(--text-secondary)]">
            <span>Kết quả phiên học</span>
            <span className="text-[var(--text-primary)]" data-testid="result-breakdown">
              Đúng {effectiveSession.correctCount}/{effectiveSession.totalItems}
              {effectiveSession.needsReviewCount > 0 ? ` · Cần xem lại ${effectiveSession.needsReviewCount}` : ''}
              {effectiveSession.incorrectCount > 0 ? ` · Cần ôn lại ${effectiveSession.incorrectCount}` : ''}
            </span>
          </div>
          <ProgressBar value={accuracy} label="Độ chính xác bài học" />
        </div>
      </section>

      {/* Compact Metrics */}
      <section className="grid grid-cols-3 gap-3" aria-label="Tóm tắt chỉ số phiên học">
        <div className="dq-card p-4 flex flex-col sm:flex-row items-start sm:items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)] flex items-center justify-center shrink-0">
            <Target className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs text-[var(--text-secondary)]">Chính xác</div>
            <div className="text-lg font-bold text-[var(--text-primary)]" data-testid="result-accuracy">{accuracy}%</div>
          </div>
        </div>

        <div className="dq-card p-4 flex flex-col sm:flex-row items-start sm:items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[var(--brand-reward-soft)] text-[var(--brand-reward)] flex items-center justify-center shrink-0">
            <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs text-[var(--text-secondary)]">XP nhận</div>
            <div className="text-lg font-bold text-[var(--text-primary)]">+{effectiveSession.xpEarned}</div>
          </div>
        </div>

        <div className="dq-card p-4 flex flex-col sm:flex-row items-start sm:items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[var(--brand-secondary-soft)] text-[var(--brand-secondary-ink)] flex items-center justify-center shrink-0">
            <Clock className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs text-[var(--text-secondary)]">Thời gian</div>
            <div className="text-lg font-bold text-[var(--text-primary)]">{effectiveSession.durationMinutes} phút</div>
          </div>
        </div>
      </section>

      {/* Mistakes & Next Review List */}
      <section className="dq-card p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-[var(--text-primary)]" data-testid="result-mistakes-heading">
          Mục cần ôn lại ({effectiveSession.mistakes.length})
        </h2>

        {effectiveSession.mistakes.length === 0 ? (
          <div className="flex items-center gap-3 rounded-xl bg-[var(--brand-primary-soft)]/60 p-4 text-sm text-[var(--brand-primary-ink)]">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Bạn đã trả lời chắc chắn toàn bộ mục trong phiên này!</span>
          </div>
        ) : (
          <div className="space-y-3" data-testid="result-mistakes-list">
            {effectiveSession.mistakes.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-1.5 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-[var(--text-primary)]">{m.prompt}</div>
                  <Badge tone={m.status === 'needs_review' ? 'reward' : 'error'}>
                    {m.status === 'needs_review' ? 'Cần xem lại' : 'Cần ôn lại'}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  <span className="text-[var(--brand-error)]">
                    Ghi nhận: <strong lang="de">{m.userAnswer}</strong>
                  </span>
                  <span className="text-[var(--brand-primary-ink)]">
                    Gợi ý chuẩn: <strong lang="de">{m.expected}</strong>
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] pt-0.5">{m.noteVi}</p>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--border-subtle)]">
          <div className="flex flex-wrap gap-2.5">
            <Button asChild variant="secondary">
              <Link to={effectiveSession.retryRoute}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Luyện lại phần vừa học</span>
              </Link>
            </Button>
            <Button asChild variant="ghost">
              <Link to="/grammar">Ôn lại Ngữ pháp</Link>
            </Button>
          </div>

          <Button asChild>
            <Link to="/map">
              <span>Tiếp tục hành trình</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
};
