import React, { useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { PROTOTYPE_LEXEMES, PROTOTYPE_TRANSLATIONS } from '@/data/prototypeFixtures';
import { ArticlePill, Badge, Button } from '@/components/ui/Primitives';
import { usePrototype } from '@/context/PrototypeContext';

const UMLAUT_CHARS = ['ä', 'ö', 'ü', 'Ä', 'Ö', 'Ü', 'ß'] as const;

type GradeOutcome = 'idle' | 'correct' | 'needs_review' | 'incorrect';

function normalizeSentence(s: string): string {
  return s.trim().replace(/\s+/g, ' ').replace(/[.!?]+$/, '').toLowerCase();
}

export const TranslationPage: React.FC = () => {
  const [itemIndex, setItemIndex] = useState(0);
  const [draft, setDraft] = useState('');
  const [hintStep, setHintStep] = useState(0);
  const [outcome, setOutcome] = useState<GradeOutcome>('idle');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerQuery, setDrawerQuery] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pendingCaretRef = useRef<number | null>(null);
  const navigate = useNavigate();
  const { setLastSession, announce } = usePrototype();

  const item = PROTOTYPE_TRANSLATIONS[itemIndex]!;

  useLayoutEffect(() => {
    if (pendingCaretRef.current !== null && textareaRef.current) {
      const pos = pendingCaretRef.current;
      pendingCaretRef.current = null;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(pos, pos);
    }
  }, [draft]);

  const insertCharAtCaret = (ch: string) => {
    const el = textareaRef.current;
    if (!el) {
      setDraft((d) => d + ch);
      return;
    }
    const start = el.selectionStart ?? draft.length;
    const end = el.selectionEnd ?? draft.length;
    const next = draft.slice(0, start) + ch + draft.slice(end);
    pendingCaretRef.current = start + ch.length;
    setDraft(next);
  };

  const handleCheck = () => {
    const cleaned = normalizeSentence(draft);
    if (!cleaned) return;

    const exactMatch = item.acceptedAnswers.some((ans) => normalizeSentence(ans) === cleaned);
    if (exactMatch) {
      setOutcome('correct');
      announce('Kết quả: Chính xác theo đáp án mẫu Prototype');
      return;
    }

    // Deterministic similarity check -> NeedsReview if key words match
    const keyTokens = normalizeSentence(item.acceptedAnswers[0]!).split(' ');
    const matchedTokens = keyTokens.filter((tok) => cleaned.includes(tok));
    if (matchedTokens.length >= Math.ceil(keyTokens.length * 0.65)) {
      setOutcome('needs_review');
      announce('Kết quả: Cần xem lại chi tiết khác biệt');
    } else {
      setOutcome('incorrect');
      announce('Kết quả: Chưa khớp đáp án mẫu');
    }
  };

  const handleNext = () => {
    if (itemIndex + 1 < PROTOTYPE_TRANSLATIONS.length) {
      setItemIndex((i) => i + 1);
      setDraft('');
      setHintStep(0);
      setOutcome('idle');
    } else {
      setLastSession({
        sourceLabel: 'Luyện dịch câu VI → DE (Prototype)',
        totalItems: PROTOTYPE_TRANSLATIONS.length,
        correctCount: outcome === 'correct' ? 2 : 1,
        xpEarned: 35,
        durationMinutes: 5,
        mistakes:
          outcome !== 'correct'
            ? [
                {
                  prompt: item.promptVi,
                  userAnswer: draft || '(chưa nhập)',
                  expected: item.acceptedAnswers[0]!,
                  noteVi: item.explanationVi,
                },
              ]
            : [],
      });
      navigate('/result');
    }
  };

  const drawerMatches = PROTOTYPE_LEXEMES.filter(
    (w) =>
      !drawerQuery.trim() ||
      w.lemma.toLowerCase().includes(drawerQuery.toLowerCase()) ||
      w.meaningVi.toLowerCase().includes(drawerQuery.toLowerCase()),
  );

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Badge tone="mint">Câu {itemIndex + 1} / {PROTOTYPE_TRANSLATIONS.length}</Badge>
            <Badge tone="blue">{item.level} · {item.direction}</Badge>
            <Badge tone="neutral">{item.reviewStatus}</Badge>
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Luyện dịch câu</h1>
        </div>

        <Button variant="secondary" size="sm" onClick={() => setDrawerOpen(true)}>
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>Tra từ ngay</span>
        </Button>
      </div>

      {/* Main Translation Canvas */}
      <section className="dq-card p-5 sm:p-7 space-y-5">
        <div className="space-y-1.5">
          <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
            Chủ đề: {item.topic} — Hãy dịch sang tiếng Đức
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] leading-snug">
            “{item.promptVi}”
          </p>
        </div>

        {/* Umlaut & Eszett Toolbar */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="translation-input" className="text-xs font-semibold text-[var(--text-secondary)]">
              Câu trả lời tiếng Đức của bạn (nhấn nút ký tự đặc biệt để chèn đúng vị trí con trỏ):
            </label>
          </div>

          <div className="flex flex-wrap gap-1.5" role="toolbar" aria-label="Chèn ký tự tiếng Đức đặc biệt">
            {UMLAUT_CHARS.map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => insertCharAtCaret(ch)}
                aria-label={`Chèn ký tự ${ch}`}
                className="min-h-[40px] min-w-[40px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-base font-bold text-[var(--text-primary)] hover:bg-[var(--brand-primary-soft)] hover:border-[var(--brand-primary)] cursor-pointer"
                lang="de"
              >
                {ch}
              </button>
            ))}
          </div>

          <textarea
            ref={textareaRef}
            id="translation-input"
            rows={3}
            lang="de"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                handleCheck();
              }
            }}
            placeholder="Ví dụ: Ich heiße Minh und ich wohne in München."
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3.5 text-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)]"
          />
        </div>

        {/* Progressive Hints */}
        {hintStep > 0 && (
          <div className="rounded-xl border border-[var(--brand-secondary)]/30 bg-[var(--brand-secondary-soft)]/70 p-3.5 space-y-1.5">
            <div className="text-xs font-bold text-[var(--brand-secondary-ink)]">
              Gợi ý mức {hintStep} / {item.hints.length}
            </div>
            {item.hints.slice(0, hintStep).map((h, i) => (
              <p key={i} className="text-sm text-[var(--text-primary)]">
                {i + 1}. {h}
              </p>
            ))}
          </div>
        )}

        {/* Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setHintStep((s) => Math.min(item.hints.length, s + 1))}
              disabled={hintStep >= item.hints.length}
            >
              <Lightbulb className="h-4 w-4" aria-hidden="true" />
              <span>{hintStep >= item.hints.length ? 'Đã hiện hết gợi ý' : `Xem gợi ý (${hintStep}/${item.hints.length})`}</span>
            </Button>
            <Link to={`/grammar?id=${item.grammarId}`}>
              <Button variant="ghost" size="sm">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>{item.grammarTitle}</span>
              </Button>
            </Link>
          </div>

          <Button onClick={handleCheck} disabled={!draft.trim()}>
            Kiểm tra câu dịch
          </Button>
        </div>

        {/* Deterministic 3-state Result Feedback */}
        {outcome !== 'idle' && (
          <div
            role="status"
            className={`rounded-xl border p-4 space-y-3 ${
              outcome === 'correct'
                ? 'border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)]/70'
                : outcome === 'needs_review'
                  ? 'border-[var(--brand-reward-border)] bg-[var(--brand-reward-soft)]/75'
                  : 'border-[var(--brand-error)]/40 bg-[var(--brand-error-soft)]/75'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-base">
                {outcome === 'correct' && (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-[var(--brand-primary)]" aria-hidden="true" />
                    <span className="text-[var(--brand-primary-ink)]">Chính xác (Khớp đáp án mẫu)</span>
                  </>
                )}
                {outcome === 'needs_review' && (
                  <>
                    <HelpCircle className="h-5 w-5 text-[var(--brand-reward)]" aria-hidden="true" />
                    <span className="text-[var(--brand-reward)]">Cần xem lại (Gần đúng · Tự đối chiếu)</span>
                  </>
                )}
                {outcome === 'incorrect' && (
                  <>
                    <AlertCircle className="h-5 w-5 text-[var(--brand-error)]" aria-hidden="true" />
                    <span className="text-[var(--brand-error)]">Chưa khớp đáp án mẫu</span>
                  </>
                )}
              </div>

              <Button size="sm" onClick={handleNext}>
                {itemIndex + 1 < PROTOTYPE_TRANSLATIONS.length ? 'Câu tiếp theo' : 'Xem tổng kết bài'}
              </Button>
            </div>

            <div className="text-sm space-y-1 text-[var(--text-primary)]">
              <div>
                <strong>Câu trả lời tham khảo:</strong>{' '}
                <span lang="de" className="font-semibold">{item.acceptedAnswers.join(' · ')}</span>
              </div>
              <p className="text-[var(--text-secondary)]">{item.explanationVi}</p>
            </div>
          </div>
        )}
      </section>

      {/* Honest AI Advisory Status Notice */}
      <div className="dq-card p-4 flex items-start gap-3 text-xs text-[var(--text-secondary)]">
        <Sparkles className="h-4 w-4 text-[var(--brand-purple)] mt-0.5 shrink-0" aria-hidden="true" />
        <div>
          <strong className="text-[var(--text-primary)]">AI chấm dịch &amp; giải thích (Gemini Free Tier):</strong>{' '}
          Chưa kích hoạt trong Phase 2 Prototype (0 VND). Khi triển khai Phase 7A, hệ thống chấm tất định trước và chỉ dùng AI ở chế độ tham khảo khi có quota &amp; consent.
        </div>
      </div>

      {/* Inline Dictionary Side Drawer (preserves draft!) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45"
          role="dialog"
          aria-modal="true"
          aria-label="Tra từ nhanh trong bài dịch"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="h-full w-full max-w-md bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] p-5 flex flex-col gap-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div>
                <h2 className="font-bold text-base text-[var(--text-primary)]">Tra từ nhanh (giữ nguyên bài dịch)</h2>
                <p className="text-xs text-[var(--text-secondary)]">Đóng ngăn kéo để tiếp tục gõ mà không mất dữ liệu.</p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Đóng ngăn kéo tra từ"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <input
              type="search"
              value={drawerQuery}
              onChange={(e) => setDrawerQuery(e.target.value)}
              placeholder="Gõ từ cần tra (vd: heißen, wohnen, sprechen)..."
              aria-label="Tìm từ trong ngăn kéo"
              className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
            />

            <div className="flex-1 overflow-y-auto space-y-2.5">
              {drawerMatches.map((w) => (
                <div key={w.id} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 space-y-1">
                  <div className="flex items-center gap-2">
                    <ArticlePill article={w.article} compact />
                    <span className="font-bold text-[var(--text-primary)]" lang="de">{w.lemma}</span>
                    <span className="text-xs font-mono text-[var(--text-muted)]">{w.ipa}</span>
                  </div>
                  <div className="text-sm text-[var(--text-secondary)]">{w.meaningVi}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
