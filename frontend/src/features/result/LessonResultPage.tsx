import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, RotateCcw, Sparkles, Target } from 'lucide-react';
import { FritzMascot } from '@/assets/mascot/FritzMascot';
import { Badge, Button, ProgressBar } from '@/components/ui/Primitives';
import { usePrototype } from '@/context/PrototypeContext';

export const LessonResultPage: React.FC = () => {
  const { lastSession } = usePrototype();
  const accuracy =
    lastSession.totalItems > 0
      ? Math.round((lastSession.correctCount / lastSession.totalItems) * 100)
      : 0;
  const pose = accuracy >= 75 ? 'celebration' : 'encouragement';

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Celebration / Encouragement Hero */}
      <section className="dq-card journal-grid-bg p-6 sm:p-8 text-center flex flex-col items-center gap-4">
        <FritzMascot pose={pose} size={108} />
        <div className="flex flex-wrap justify-center gap-2">
          <Badge tone="mint">{lastSession.sourceLabel}</Badge>
          <Badge tone="reward">+{lastSession.xpEarned} XP (Prototype)</Badge>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          {accuracy >= 75
            ? 'Hoàn thành xuất sắc! Một bước vững chắc hơn trên hành trình sang Đức.'
            : 'Rất tốt vì bạn đã kiên trì hoàn thành phiên học!'}
        </h1>
        <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-xl">
          Kết quả bên dưới tổng hợp từ phiên tương tác Prototype hiện tại. Khi triển khai Phase 5–8, sự kiện học sẽ được ghi idempotent vào lịch sử ôn tập FSRS.
        </p>

        <div className="w-full max-w-md space-y-1.5 pt-1">
          <div className="flex justify-between text-xs font-semibold text-[var(--text-secondary)]">
            <span>Độ chính xác phiên này</span>
            <span className="text-[var(--text-primary)]">{accuracy}% ({lastSession.correctCount}/{lastSession.totalItems})</span>
          </div>
          <ProgressBar value={accuracy} label="Độ chính xác bài học" />
        </div>
      </section>

      {/* Metrics Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5" aria-label="Tóm tắt chỉ số phiên học">
        <div className="dq-card p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)] flex items-center justify-center">
            <Target className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs text-[var(--text-secondary)]">Độ chính xác</div>
            <div className="text-lg font-bold text-[var(--text-primary)]">{accuracy}%</div>
          </div>
        </div>

        <div className="dq-card p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[var(--brand-reward-soft)] text-[var(--brand-reward)] flex items-center justify-center">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs text-[var(--text-secondary)]">XP nhận được</div>
            <div className="text-lg font-bold text-[var(--text-primary)]">+{lastSession.xpEarned} XP</div>
          </div>
        </div>

        <div className="dq-card p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[var(--brand-secondary-soft)] text-[var(--brand-secondary-ink)] flex items-center justify-center">
            <Clock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs text-[var(--text-secondary)]">Thời gian học</div>
            <div className="text-lg font-bold text-[var(--text-primary)]">{lastSession.durationMinutes} phút</div>
          </div>
        </div>
      </section>

      {/* Mistakes & Next Review Recommendations */}
      <section className="dq-card p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-[var(--text-primary)]">
          Điểm cần ôn lại ({lastSession.mistakes.length})
        </h2>

        {lastSession.mistakes.length === 0 ? (
          <div className="flex items-center gap-3 rounded-xl bg-[var(--brand-primary-soft)]/60 p-4 text-sm text-[var(--brand-primary-ink)]">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Không có lỗi nào trong phiên này! Bạn đã sẵn sàng cho bài tiếp theo.</span>
          </div>
        ) : (
          <div className="space-y-3">
            {lastSession.mistakes.map((m, i) => (
              <div key={i} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-1.5 text-sm">
                <div className="font-bold text-[var(--text-primary)]">{m.prompt}</div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  <span className="text-[var(--brand-error)]">
                    Câu của bạn: <strong lang="de">{m.userAnswer}</strong>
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

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
          <div className="flex flex-wrap gap-2.5">
            <Link to="/translation">
              <Button variant="secondary">
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Luyện lại câu sai</span>
              </Button>
            </Link>
            <Link to="/grammar">
              <Button variant="ghost">Ôn lại Ngữ pháp</Button>
            </Link>
          </div>

          <Link to="/map">
            <Button>
              <span>Tiếp tục trên Bản đồ hành trình</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
};
