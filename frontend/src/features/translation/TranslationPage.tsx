import React, { useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  PROTOTYPE_GRAMMAR_LESSONS,
  PROTOTYPE_LEXEMES,
  PROTOTYPE_TRANSLATIONS,
} from '@/data/prototypeFixtures';
import { ArticlePill, Badge, Button, ProgressBar } from '@/components/ui/Primitives';
import { Dialog, SheetContent } from '@/components/ui/sheet';
import { usePrototype, type SessionMistake } from '@/context/PrototypeContext';

const UMLAUT_CHARS = ['ä', 'ö', 'ü', 'Ä', 'Ö', 'Ü', 'ß'] as const;

type GradeOutcome = 'idle' | 'correct' | 'needs_review' | 'incorrect';

interface TranslationItemResult {
  itemId: string;
  promptVi: string;
  userAnswer: string;
  expected: string;
  outcome: Exclude<GradeOutcome, 'idle'>;
  explanationVi: string;
}

function normalizeSentence(s: string): string {
  return s.trim().replace(/\s+/g, ' ').replace(/[.!?]+$/, '').toLowerCase();
}

export const TranslationPage: React.FC = () => {
  const [itemIndex, setItemIndex] = useState(0);
  const [draft, setDraft] = useState('');
  const [hintStep, setHintStep] = useState(0);
  const [outcome, setOutcome] = useState<GradeOutcome>('idle');
  const [resultsById, setResultsById] = useState<Record<string, TranslationItemResult>>({});
  const [dictDrawerOpen, setDictDrawerOpen] = useState(false);
  const [grammarDrawerOpen, setGrammarDrawerOpen] = useState(false);
  const [drawerQuery, setDrawerQuery] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pendingCaretRef = useRef<number | null>(null);
  const navigate = useNavigate();
  const { setLastSession, announce } = usePrototype();

  const item = PROTOTYPE_TRANSLATIONS[itemIndex]!;
  const linkedGrammar =
    PROTOTYPE_GRAMMAR_LESSONS.find((g) => g.id === item.grammarId) ?? PROTOTYPE_GRAMMAR_LESSONS[0]!;

  useLayoutEffect(() => {
    if (pendingCaretRef.current !== null && textareaRef.current) {
      const pos = pendingCaretRef.current;
      pendingCaretRef.current = null;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(pos, pos);
    }
  }, [draft]);

  const handleDraftChange = (nextValue: string) => {
    setDraft(nextValue);
    if (outcome !== 'idle') {
      // Editing after grading invalidates the stale outcome and requires re-grading before advancing
      setOutcome('idle');
      setResultsById((prev) => {
        if (!(item.id in prev)) return prev;
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      });
    }
  };

  const insertCharAtCaret = (ch: string) => {
    const el = textareaRef.current;
    if (!el) {
      handleDraftChange(draft + ch);
      return;
    }
    const start = el.selectionStart ?? draft.length;
    const end = el.selectionEnd ?? draft.length;
    const next = draft.slice(0, start) + ch + draft.slice(end);
    pendingCaretRef.current = start + ch.length;
    handleDraftChange(next);
  };

  const evaluateDraft = (rawDraft: string): Exclude<GradeOutcome, 'idle'> => {
    const cleaned = normalizeSentence(rawDraft);
    const exactMatch = item.acceptedAnswers.some((ans) => normalizeSentence(ans) === cleaned);
    if (exactMatch) return 'correct';

    const keyTokens = normalizeSentence(item.acceptedAnswers[0]!).split(' ');
    const matchedTokens = keyTokens.filter((tok) => cleaned.includes(tok));
    if (matchedTokens.length >= Math.ceil(keyTokens.length * 0.65)) {
      return 'needs_review';
    }
    return 'incorrect';
  };

  const handleCheck = () => {
    if (!draft.trim()) return;
    const nextOutcome = evaluateDraft(draft);
    setOutcome(nextOutcome);

    setResultsById((prev) => ({
      ...prev,
      [item.id]: {
        itemId: item.id,
        promptVi: item.promptVi,
        userAnswer: draft.trim(),
        expected: item.acceptedAnswers[0]!,
        outcome: nextOutcome,
        explanationVi: item.explanationVi,
      },
    }));

    if (nextOutcome === 'correct') {
      announce('Kết quả: Chính xác theo đáp án mẫu');
    } else if (nextOutcome === 'needs_review') {
      announce('Kết quả: Cần xem lại chi tiết khác biệt');
    } else {
      announce('Kết quả: Chưa khớp đáp án mẫu');
    }
  };

  const handleNext = () => {
    if (itemIndex + 1 < PROTOTYPE_TRANSLATIONS.length) {
      setItemIndex((i) => i + 1);
      setDraft('');
      setHintStep(0);
      setOutcome('idle');
      return;
    }

    // Aggregate ALL recorded per-item results accurately (never rely on last item alone)
    const allResults = PROTOTYPE_TRANSLATIONS.map((t) => resultsById[t.id]).filter(
      (r): r is TranslationItemResult => Boolean(r),
    );
    const correctCount = allResults.filter((r) => r.outcome === 'correct').length;
    const needsReviewCount = allResults.filter((r) => r.outcome === 'needs_review').length;
    const incorrectCount = allResults.filter((r) => r.outcome === 'incorrect').length;

    const mistakes: SessionMistake[] = allResults
      .filter((r) => r.outcome !== 'correct')
      .map((r) => ({
        id: r.itemId,
        prompt: r.promptVi,
        userAnswer: r.userAnswer,
        expected: r.expected,
        status: r.outcome === 'needs_review' ? 'needs_review' : 'incorrect',
        noteVi: r.explanationVi,
      }));

    setLastSession({
      sourceLabel: 'Luyện dịch câu VI → DE',
      retryRoute: '/translation',
      totalItems: PROTOTYPE_TRANSLATIONS.length,
      correctCount,
      needsReviewCount,
      incorrectCount,
      xpEarned: 15 + correctCount * 15 + needsReviewCount * 5,
      durationMinutes: 5,
      mistakes,
    });
    navigate('/result');
  };

  const drawerMatches = PROTOTYPE_LEXEMES.filter(
    (w) =>
      !drawerQuery.trim() ||
      w.lemma.toLowerCase().includes(drawerQuery.toLowerCase()) ||
      w.meaningVi.toLowerCase().includes(drawerQuery.toLowerCase()),
  );

  const completedCount = Object.keys(resultsById).length;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Badge tone="mint">Câu {itemIndex + 1} / {PROTOTYPE_TRANSLATIONS.length}</Badge>
            <Badge tone="blue">{item.level} · {item.direction}</Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Luyện dịch câu
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setGrammarDrawerOpen(true)}>
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>Ngữ pháp</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setDictDrawerOpen(true)}>
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Tra từ ngay</span>
          </Button>
        </div>
      </div>

      <ProgressBar
        value={completedCount}
        max={PROTOTYPE_TRANSLATIONS.length}
        label="Tiến độ phiên luyện dịch"
      />

      {/* Main Translation Studio Canvas */}
      <section className="dq-card p-5 sm:p-7 space-y-5">
        <div className="space-y-1.5">
          <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
            Chủ đề: {item.topic} — Dịch sang tiếng Đức
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] leading-snug">
            “{item.promptVi}”
          </p>
        </div>

        <div className="space-y-2.5">
          <label htmlFor="translation-input" className="block text-xs font-semibold text-[var(--text-secondary)]">
            Câu tiếng Đức của bạn (nhấn ký tự bên dưới để chèn đúng vị trí con trỏ):
          </label>

          <div className="flex flex-wrap gap-1.5" role="toolbar" aria-label="Chèn ký tự tiếng Đức đặc biệt">
            {UMLAUT_CHARS.map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => insertCharAtCaret(ch)}
                aria-label={`Chèn ký tự ${ch}`}
                className="min-h-[42px] min-w-[42px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-base font-bold text-[var(--text-primary)] hover:bg-[var(--brand-primary-soft)] hover:border-[var(--brand-primary)] cursor-pointer transition-colors"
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
            onChange={(e) => handleDraftChange(e.target.value)}
            onKeyDown={(e) => {
              if (dictDrawerOpen || grammarDrawerOpen) return;
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                handleCheck();
              }
            }}
            placeholder="Ví dụ: Ich heiße Minh und ich wohne in München."
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3.5 text-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)]"
          />
        </div>

        {hintStep > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
            className="rounded-xl border border-[var(--brand-secondary)]/30 bg-[var(--brand-secondary-soft)]/70 p-3.5 space-y-1.5"
          >
            <div className="text-xs font-bold text-[var(--brand-secondary-ink)]">
              Gợi ý mức {hintStep} / {item.hints.length}
            </div>
            {item.hints.slice(0, hintStep).map((h, i) => (
              <p key={i} className="text-sm text-[var(--text-primary)]">
                {i + 1}. {h}
              </p>
            ))}
          </motion.div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setHintStep((s) => Math.min(item.hints.length, s + 1))}
              disabled={hintStep >= item.hints.length}
            >
              <Lightbulb className="h-4 w-4" aria-hidden="true" />
              <span>{hintStep >= item.hints.length ? 'Đã hiện hết gợi ý' : `Gợi ý (${hintStep}/${item.hints.length})`}</span>
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setGrammarDrawerOpen(true)}>
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>{item.grammarTitle}</span>
            </Button>
          </div>

          <Button onClick={handleCheck} disabled={!draft.trim()} className="w-full sm:w-auto">
            Kiểm tra câu dịch
          </Button>
        </div>

        {outcome !== 'idle' && (
          <motion.div
            key={`${item.id}-${outcome}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            role="status"
            data-testid={`translation-outcome-${outcome}`}
            className={`rounded-xl border p-4 space-y-3 ${
              outcome === 'correct'
                ? 'border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)]/70'
                : outcome === 'needs_review'
                  ? 'border-[var(--brand-reward-border)] bg-[var(--brand-reward-soft)]/75'
                  : 'border-[var(--brand-error)]/40 bg-[var(--brand-error-soft)]/75'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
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
          </motion.div>
        )}
      </section>

      <div className="dq-card p-3.5 flex items-start gap-3 text-xs text-[var(--text-secondary)]">
        <Sparkles className="h-4 w-4 text-[var(--brand-purple)] mt-0.5 shrink-0" aria-hidden="true" />
        <span>
          <strong className="text-[var(--text-primary)]">Chế độ chấm tất định:</strong> AI giải thích câu dịch (Gemini Free Tier) chưa kích hoạt ở bản Prototype.
        </span>
      </div>

      {/* Inline Dictionary Drawer (Radix Dialog: focus trap + Escape + focus restore; preserves draft!) */}
      <Dialog open={dictDrawerOpen} onOpenChange={setDictDrawerOpen}>
        <SheetContent
          side="right"
          title="Tra từ nhanh trong bài dịch"
          description="Bản nháp và tiến độ của bạn được giữ nguyên khi tra từ."
          closeLabel="Đóng ngăn kéo tra từ"
        >
          <div className="space-y-4">
            <input
              type="search"
              value={drawerQuery}
              onChange={(e) => setDrawerQuery(e.target.value)}
              placeholder="Gõ từ cần tra (vd: heißen, wohnen, sprechen)..."
              aria-label="Tìm từ trong ngăn kéo"
              className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
            />
            <div className="space-y-2.5">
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
        </SheetContent>
      </Dialog>

      {/* Inline Grammar Drawer (Radix Dialog: preserves draft, hintStep & itemIndex!) */}
      <Dialog open={grammarDrawerOpen} onOpenChange={setGrammarDrawerOpen}>
        <SheetContent
          side="right"
          title={linkedGrammar.title}
          description="Xem nhanh quy tắc ngữ pháp mà không rời khỏi bài dịch."
          closeLabel="Đóng ngăn kéo ngữ pháp"
        >
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border-l-4 border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]/55 p-3.5 space-y-1">
              <div className="text-xs font-bold uppercase tracking-wide text-[var(--brand-primary-ink)]">
                Công thức
              </div>
              <div className="font-bold text-[var(--text-primary)]">{linkedGrammar.formula}</div>
              <p className="text-xs text-[var(--text-secondary)]">{linkedGrammar.summaryVi}</p>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[var(--bg-subtle)] text-[var(--text-primary)]">
                  <tr>
                    {linkedGrammar.tableHeaders.slice(0, 3).map((h) => (
                      <th key={h} className="px-2.5 py-2 font-bold whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {linkedGrammar.tableRows.map((row, idx) => (
                    <tr key={idx} className="bg-[var(--bg-surface)]">
                      {row.slice(0, 3).map((cell, cIdx) => (
                        <td key={cIdx} className="px-2.5 py-2 text-[var(--text-primary)]" lang={cIdx > 0 ? 'de' : 'vi'}>
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">Ví dụ</div>
              {linkedGrammar.examples.map((ex, i) => (
                <div key={i} className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-3 space-y-0.5">
                  <div className="font-bold text-[var(--text-primary)]" lang="de">{ex.de}</div>
                  <div className="text-xs text-[var(--text-secondary)]">{ex.vi}</div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-[var(--brand-fox)]/35 bg-[var(--brand-fox-soft)] p-3 flex items-start gap-2.5 text-xs">
              <AlertTriangle className="h-4 w-4 text-[var(--brand-fox)] mt-0.5 shrink-0" aria-hidden="true" />
              <p className="text-[var(--text-primary)]">{linkedGrammar.commonMistakeVi}</p>
            </div>
          </div>
        </SheetContent>
      </Dialog>
    </div>
  );
};
