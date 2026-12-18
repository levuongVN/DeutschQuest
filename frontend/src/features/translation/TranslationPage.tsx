import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  HelpCircle,
  Lightbulb,
  Loader2,
  Plus,
  Search,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import {
  PROTOTYPE_GRAMMAR_LESSONS,
  PROTOTYPE_TRANSLATIONS,
} from '@/data/prototypeFixtures';
import { Badge, Button, ProgressBar } from '@/components/ui/Primitives';
import { Dialog, SheetContent } from '@/components/ui/sheet';
import { QuickLookupDrawer } from '@/components/dictionary/QuickLookupDrawer';
import { usePrototype, type SessionMistake } from '@/context/PrototypeContext';
import { useAuthSyncStore } from '@/store/useAuthSyncStore';
import {
  getUserOfflineDb,
  saveStudySessionOffline,
  type TranslationDirection,
} from '@/lib/offlineDb';
import {
  addPersonalVariantOffline,
  ALL_MISTAKE_CATEGORIES,
  gradeTranslationDeterministic,
  recordTranslationAttemptAndMistake,
  STARTER_DE_TO_VI_ITEMS,
  type AiAdvisoryFeedback,
  type AiQuotaStatus,
  type DeterministicGradeOutput,
  type TranslationBankItem,
} from '@/lib/translationEngine';
import { deutschQuestApi } from '@/lib/apiClient';
import {
  loadA1Topics,
  loadA1Translations300,
  type A1TopicMeta,
  type A1TranslationItem,
} from '@/lib/a1ContentBank';

const UMLAUT_CHARS = ['ä', 'ö', 'ü', 'Ä', 'Ö', 'Ü', 'ß'] as const;

type GradeOutcome = 'idle' | 'correct' | 'needs_review' | 'incorrect';

interface TranslationItemResult {
  itemId: string;
  prompt: string;
  userAnswer: string;
  expected: string;
  outcome: Exclude<GradeOutcome, 'idle'>;
  explanationVi: string;
}

const VI_TO_DE_BANK: TranslationBankItem[] = PROTOTYPE_TRANSLATIONS.map((t) => ({
  id: t.id,
  direction: 'ViToDe',
  level: (t.level as 'A1' | 'A2' | 'B1' | 'B2') || 'A1',
  topic: t.topic,
  kapitelId: 'a1-1-kapitel-1',
  sourcePrompt: t.promptVi,
  acceptedAnswers: t.acceptedAnswers,
  hints: t.hints,
  explanationVi: t.explanationVi,
  grammarId: t.grammarId,
}));

export const TranslationPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const retryItemParam = searchParams.get('item');

  const [direction, setDirection] = useState<TranslationDirection>('ViToDe');
  const [selectedTopicId, setSelectedTopicId] = useState<string>('STARTER');
  const [a1Topics, setA1Topics] = useState<A1TopicMeta[]>([]);
  const [a1Translations, setA1Translations] = useState<A1TranslationItem[]>([]);
  const [itemIndex, setItemIndex] = useState(0);
  const [draft, setDraft] = useState('');
  const [hintStep, setHintStep] = useState(0);
  const [outcome, setOutcome] = useState<GradeOutcome>('idle');
  const [lastGrade, setLastGrade] = useState<DeterministicGradeOutput | null>(null);
  const [resultsById, setResultsById] = useState<Record<string, TranslationItemResult>>({});
  const [personalVariants, setPersonalVariants] = useState<Record<string, string[]>>({});
  const [variantNotice, setVariantNotice] = useState<string | null>(null);

  // Optional Gemini AI Advisory state (mandatory real backend integration + safe offline fallback)
  const [aiConsent, setAiConsent] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<AiAdvisoryFeedback | null>(null);
  const [aiQuota, setAiQuota] = useState<AiQuotaStatus | null>(null);

  const [dictDrawerOpen, setDictDrawerOpen] = useState(false);
  const [grammarDrawerOpen, setGrammarDrawerOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pendingCaretRef = useRef<number | null>(null);
  const navigate = useNavigate();
  const { setLastSession, announce } = usePrototype();
  const { profile, authStatus } = useAuthSyncStore();
  const effectiveUid = profile?.uid ?? 'guest-local';

  useEffect(() => {
    let active = true;
    void Promise.all([loadA1Topics(), loadA1Translations300()]).then(([topics, trs]) => {
      if (!active) return;
      setA1Topics(topics);
      setA1Translations(trs);
      if (trs.length > 0 && !retryItemParam) {
        setSelectedTopicId((prev) => (prev === 'STARTER' ? 'ALL_A1' : prev));
      }
    });
    return () => {
      active = false;
    };
  }, [retryItemParam]);

  const bank = useMemo(() => {
    if (selectedTopicId === 'STARTER' || a1Translations.length === 0) {
      return direction === 'ViToDe' ? VI_TO_DE_BANK : STARTER_DE_TO_VI_ITEMS;
    }
    const dirFiltered = a1Translations.filter((t) => t.direction === direction);
    if (selectedTopicId === 'ALL_A1') return dirFiltered;
    const byTopic = dirFiltered.filter((t) => t.topicId === selectedTopicId);
    return byTopic.length > 0 ? byTopic : dirFiltered;
  }, [direction, selectedTopicId, a1Translations]);

  // Support jumping directly to a retry item from Mistake Book
  useEffect(() => {
    if (!retryItemParam) return;
    const viIdx = VI_TO_DE_BANK.findIndex((x) => x.id === retryItemParam);
    if (viIdx >= 0) {
      setDirection('ViToDe');
      setItemIndex(viIdx);
      return;
    }
    const deIdx = STARTER_DE_TO_VI_ITEMS.findIndex((x) => x.id === retryItemParam);
    if (deIdx >= 0) {
      setDirection('DeToVi');
      setItemIndex(deIdx);
    }
  }, [retryItemParam]);

  // Load personal accepted variants from Dexie
  useEffect(() => {
    let active = true;
    void (async () => {
      const db = getUserOfflineDb(effectiveUid);
      const list = await db.personalVariants.toArray();
      if (!active) return;
      const grouped: Record<string, string[]> = {};
      for (const v of list) {
        (grouped[v.itemId] ??= []).push(v.variantText);
      }
      setPersonalVariants(grouped);
    })();
    return () => {
      active = false;
    };
  }, [effectiveUid]);

  // Optionally fetch internal AI quota status when authenticated online
  useEffect(() => {
    if (authStatus !== 'authenticated' || !navigator.onLine) return;
    let active = true;
    void deutschQuestApi
      .getAiQuota()
      .then((q) => {
        if (active) setAiQuota(q);
      })
      .catch(() => {
        // Offline or backend not running -> keep safe offline deterministic mode
      });
    return () => {
      active = false;
    };
  }, [authStatus]);

  const item = bank[itemIndex] ?? bank[0]!;
  const linkedGrammar =
    PROTOTYPE_GRAMMAR_LESSONS.find((g) => g.id === item.grammarId) ?? PROTOTYPE_GRAMMAR_LESSONS[0]!;
  const itemPersonalVariants = personalVariants[item.id] ?? [];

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
    setVariantNotice(null);
    if (outcome !== 'idle') {
      // Editing after grading invalidates the stale outcome and requires re-grading before advancing
      setOutcome('idle');
      setLastGrade(null);
      setAiFeedback(null);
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

  const handleCheck = () => {
    if (!draft.trim()) return;
    const grade = gradeTranslationDeterministic(
      item.direction,
      draft,
      item.acceptedAnswers,
      itemPersonalVariants,
    );
    setOutcome(grade.outcome);
    setLastGrade(grade);
    setAiFeedback(null);

    setResultsById((prev) => ({
      ...prev,
      [item.id]: {
        itemId: item.id,
        prompt: item.sourcePrompt,
        userAnswer: draft.trim(),
        expected: grade.bestReference,
        outcome: grade.outcome,
        explanationVi: item.explanationVi,
      },
    }));

    void recordTranslationAttemptAndMistake(effectiveUid, item, draft, grade, false);

    if (grade.outcome === 'correct') {
      announce('Kết quả: Chính xác theo đáp án mẫu');
    } else if (grade.outcome === 'needs_review') {
      announce('Kết quả: Cần xem lại chi tiết khác biệt');
    } else {
      announce('Kết quả: Chưa khớp đáp án mẫu');
    }
  };

  const handleRequestAiAdvisory = async () => {
    if (!draft.trim() || !aiConsent) return;
    setAiLoading(true);
    try {
      const resp = await deutschQuestApi.evaluateTranslation({
        itemId: item.id,
        direction: item.direction,
        sourcePrompt: item.sourcePrompt,
        userAnswer: draft.trim(),
        acceptedAnswers: item.acceptedAnswers,
        personalVariants: itemPersonalVariants,
        validGrammarIds: PROTOTYPE_GRAMMAR_LESSONS.map((g) => g.id),
        requestAiAdvisory: true,
        consentGranted: true,
      });
      setAiQuota(resp.aiQuota);
      setAiFeedback(
        resp.aiAdvisory ?? {
          score: null,
          advisoryOutcome: 'NeedsReview',
          correctedSentence: '',
          naturalAlternative: null,
          explanationVi: 'Câu của bạn đã đạt kết quả xác định, không cần gọi AI.',
          errorTags: [],
          grammarRefs: [],
          isAdvisoryOnly: true,
          fromCache: false,
          modelUsed: resp.aiQuota.model,
        },
      );
    } catch {
      setAiFeedback({
        score: null,
        advisoryOutcome: 'NeedsReview',
        correctedSentence: '',
        naturalAlternative: null,
        explanationVi:
          'Không kết nối được backend hoặc Gemini API chưa cấu hình. Đang giữ chế độ tự đối chiếu offline (0 VND).',
        errorTags: [],
        grammarRefs: [],
        isAdvisoryOnly: true,
        fromCache: false,
        modelUsed: aiQuota?.model ?? 'gemini-flash-lite-latest',
        fallbackReason: 'OFFLINE_OR_UNCONFIGURED',
      });
    } finally {
      setAiLoading(false);
    }
  };

  const handleSavePersonalVariant = async () => {
    if (!draft.trim()) return;
    const saved = await addPersonalVariantOffline(effectiveUid, item.id, item.direction, draft);
    setPersonalVariants((prev) => ({
      ...prev,
      [item.id]: [...(prev[item.id] ?? []), saved.variantText],
    }));
    setVariantNotice(`Đã lưu "${saved.variantText}" làm phương án cá nhân hợp lệ cho câu này.`);
  };

  const handleNext = () => {
    if (itemIndex + 1 < bank.length) {
      setItemIndex((i) => i + 1);
      setDraft('');
      setHintStep(0);
      setOutcome('idle');
      setLastGrade(null);
      setAiFeedback(null);
      setVariantNotice(null);
      return;
    }

    const allResults = bank
      .map((t) => resultsById[t.id])
      .filter((r): r is TranslationItemResult => Boolean(r));
    const correctCount = allResults.filter((r) => r.outcome === 'correct').length;
    const needsReviewCount = allResults.filter((r) => r.outcome === 'needs_review').length;
    const incorrectCount = allResults.filter((r) => r.outcome === 'incorrect').length;

    const mistakes: SessionMistake[] = allResults
      .filter((r) => r.outcome !== 'correct')
      .map((r) => ({
        id: r.itemId,
        prompt: r.prompt,
        userAnswer: r.userAnswer,
        expected: r.expected,
        status: r.outcome === 'needs_review' ? 'needs_review' : 'incorrect',
        noteVi: r.explanationVi,
      }));

    const summary = {
      sessionId: `sess-tr-${crypto.randomUUID()}`,
      sourceLabel: direction === 'ViToDe' ? 'Luyện dịch câu VI → DE' : 'Luyện dịch câu DE → VI',
      retryRoute: '/translation' as const,
      mode: direction,
      totalItems: bank.length,
      correctCount,
      needsReviewCount,
      incorrectCount,
      xpEarned: 15 + correctCount * 15 + needsReviewCount * 5,
      durationMinutes: 5,
      mistakes,
      completedAtUtc: new Date().toISOString(),
    };

    setLastSession(summary);
    void saveStudySessionOffline(effectiveUid, summary);
    navigate('/result');
  };

  const completedCount = Object.keys(resultsById).length;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Badge tone="mint">Câu {itemIndex + 1} / {bank.length}</Badge>
            <Badge tone="blue">{item.level} · {direction === 'ViToDe' ? 'VI → DE' : 'DE → VI'}</Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Luyện dịch câu
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              if (bank.length <= 1) return;
              let nextIdx = Math.floor(Math.random() * bank.length);
              if (nextIdx === itemIndex) nextIdx = (itemIndex + 1) % bank.length;
              setItemIndex(nextIdx);
              setDraft('');
              setAiFeedback(null);
              setVariantNotice(null);
            }}
            data-testid="translation-shuffle-btn"
          >
            <Shuffle className="h-4 w-4" aria-hidden="true" />
            <span>Câu ngẫu nhiên</span>
          </Button>
          {a1Topics.length > 0 && (
            <select
              aria-label="Chọn bộ câu luyện dịch"
              value={selectedTopicId}
              data-testid="translation-topic-select"
              onChange={(e) => {
                setSelectedTopicId(e.target.value);
                setItemIndex(0);
                setDraft('');
                setHintStep(0);
                setOutcome('idle');
                setLastGrade(null);
                setAiFeedback(null);
                setResultsById({});
              }}
              className="min-h-[36px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)]"
            >
              <option value="STARTER">Bài khởi đầu (3 câu)</option>
              <option value="ALL_A1">Toàn bộ kho A1 (150 câu/hướng)</option>
              {a1Topics.map((t) => (
                <option key={t.topicId} value={t.topicId}>
                  {t.titleVi}
                </option>
              ))}
            </select>
          )}
          <Button
            variant="secondary"
            size="sm"
            data-testid="toggle-direction-btn"
            onClick={() => {
              setDirection((d) => (d === 'ViToDe' ? 'DeToVi' : 'ViToDe'));
              setItemIndex(0);
              setDraft('');
              setHintStep(0);
              setOutcome('idle');
              setLastGrade(null);
              setAiFeedback(null);
              setResultsById({});
            }}
          >
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
            <span>{direction === 'ViToDe' ? 'Đổi sang DE → VI' : 'Đổi sang VI → DE'}</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setGrammarDrawerOpen(true)}>
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>Ngữ pháp</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setDictDrawerOpen(true)}>
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Tra từ ngay</span>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/mistakes">
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
              <span>Sổ lỗi sai</span>
            </Link>
          </Button>
        </div>
      </div>

      <ProgressBar
        value={completedCount}
        max={bank.length}
        label="Tiến độ phiên luyện dịch"
      />

      {/* Main Translation Studio Canvas */}
      <section className="dq-card p-5 sm:p-7 space-y-5">
        <div className="space-y-1.5">
          <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
            Chủ đề: {item.topic} — {direction === 'ViToDe' ? 'Dịch sang tiếng Đức' : 'Dịch sang tiếng Việt'}
          </div>
          <p
            className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] leading-snug"
            lang={direction === 'DeToVi' ? 'de' : 'vi'}
          >
            “{item.sourcePrompt}”
          </p>
        </div>

        <div className="space-y-2.5">
          <label htmlFor="translation-input" className="block text-xs font-semibold text-[var(--text-secondary)]">
            {direction === 'ViToDe'
              ? 'Câu tiếng Đức của bạn (nhấn ký tự bên dưới để chèn đúng vị trí con trỏ):'
              : 'Bản dịch tiếng Việt của bạn:'}
          </label>

          {direction === 'ViToDe' && (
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
          )}

          <textarea
            ref={textareaRef}
            id="translation-input"
            rows={3}
            lang={direction === 'ViToDe' ? 'de' : 'vi'}
            value={draft}
            onChange={(e) => handleDraftChange(e.target.value)}
            onKeyDown={(e) => {
              if (dictDrawerOpen || grammarDrawerOpen) return;
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                handleCheck();
              }
            }}
            placeholder={
              direction === 'ViToDe'
                ? 'Ví dụ: Ich heiße Minh und ich wohne in München.'
                : 'Nhập nghĩa tiếng Việt tự nhiên...'
            }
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
              <span>{linkedGrammar.title}</span>
            </Button>
          </div>

          <Button onClick={handleCheck} disabled={!draft.trim()} className="w-full sm:w-auto">
            Kiểm tra câu dịch
          </Button>
        </div>

        {outcome !== 'idle' && lastGrade && (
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
                {itemIndex + 1 < bank.length ? 'Câu tiếp theo' : 'Xem tổng kết bài'}
              </Button>
            </div>

            {/* Word-level diff chips */}
            {outcome !== 'correct' && lastGrade.wordDiff.length > 0 && (
              <div className="flex flex-wrap gap-1.5" aria-label="Đối chiếu từng từ">
                {lastGrade.wordDiff.map((tok, i) => (
                  <span
                    key={`${tok.token}-${i}`}
                    className={`rounded-lg px-2 py-0.5 text-xs font-semibold ${
                      tok.status === 'equal'
                        ? 'bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                        : tok.status === 'missing'
                          ? 'bg-[var(--brand-reward-soft)] text-[var(--brand-reward)] underline'
                          : 'bg-[var(--brand-error-soft)] text-[var(--brand-error)] line-through'
                    }`}
                  >
                    {tok.status === 'missing' ? `+${tok.token}` : tok.status === 'extra' ? `-${tok.token}` : tok.token}
                  </span>
                ))}
              </div>
            )}

            {/* Detected error taxonomy tags */}
            {lastGrade.detectedTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {lastGrade.detectedTags.map((tag) => {
                  const meta = ALL_MISTAKE_CATEGORIES.find((c) => c.code === tag);
                  return (
                    <Badge key={tag} tone="fox">
                      {tag} · {meta?.labelVi ?? tag}
                    </Badge>
                  );
                })}
              </div>
            )}

            <div className="text-sm space-y-1 text-[var(--text-primary)]">
              <div>
                <strong>Câu trả lời tham khảo:</strong>{' '}
                <span lang={direction === 'ViToDe' ? 'de' : 'vi'} className="font-semibold">
                  {[...item.acceptedAnswers, ...itemPersonalVariants].join(' · ')}
                </span>
              </div>
              <p className="text-[var(--text-secondary)]">{item.explanationVi}</p>
            </div>

            {outcome === 'needs_review' && (
              <div className="pt-1 flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  data-testid="save-personal-variant-btn"
                  onClick={() => void handleSavePersonalVariant()}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Lưu câu của tôi làm phương án hợp lệ</span>
                </Button>
                {variantNotice && (
                  <span className="text-xs font-semibold text-[var(--brand-primary-ink)]">{variantNotice}</span>
                )}
              </div>
            )}
          </motion.div>
        )}
      </section>

      {/* Optional Gemini Free Tier Advisory Panel (Consent + Internal Quota + Safe Fallback) */}
      <div className="dq-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
            <Sparkles className="h-4 w-4 text-[var(--brand-purple)]" aria-hidden="true" />
            <span>Tư vấn câu dịch bằng Gemini Free Tier (Tùy chọn)</span>
          </div>
          <Badge tone={aiQuota?.configured ? 'mint' : 'neutral'}>
            {aiQuota
              ? `${aiQuota.model} · ${aiQuota.userUsedToday}/${aiQuota.userLimitDaily} lượt`
              : 'Chế độ chấm xác định 0 VND'}
          </Badge>
        </div>

        <label className="flex items-start gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
          <input
            type="checkbox"
            checked={aiConsent}
            onChange={(e) => setAiConsent(e.target.checked)}
            data-testid="ai-consent-checkbox"
            className="mt-0.5 rounded"
          />
          <span>
            Tôi đồng ý gửi tối thiểu câu dịch hiện tại tới Gemini API để nhận góp ý tham khảo (không gửi email/PII; AI chỉ tư vấn, không tự thay đổi điểm thành thạo).
          </span>
        </label>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[var(--text-muted)]">
            {aiQuota?.statusMessageVi ?? 'Khi không có GEMINI_API_KEY hoặc offline, hệ thống tự fallback sang chấm xác định & tự đối chiếu.'}
          </span>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            data-testid="ask-ai-advisory-btn"
            disabled={!aiConsent || !draft.trim() || outcome === 'idle' || outcome === 'correct' || aiLoading}
            onClick={() => void handleRequestAiAdvisory()}
          >
            {aiLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>Nhờ AI tư vấn</span>
          </Button>
        </div>

        {aiFeedback && (
          <div
            data-testid="ai-advisory-result"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <strong className="text-[var(--text-primary)]">
                Nhận xét tư vấn ({aiFeedback.modelUsed})
              </strong>
              <Badge tone="neutral">{aiFeedback.fromCache ? 'Cache' : 'Advisory only'}</Badge>
            </div>
            {aiFeedback.correctedSentence && (
              <div>
                <strong>Gợi ý sửa:</strong> <span lang="de">{aiFeedback.correctedSentence}</span>
              </div>
            )}
            {aiFeedback.naturalAlternative && (
              <div>
                <strong>Cách nói tự nhiên:</strong> <span lang="de">{aiFeedback.naturalAlternative}</span>
              </div>
            )}
            <p className="text-[var(--text-secondary)]">{aiFeedback.explanationVi}</p>
          </div>
        )}
      </div>

      {/* Shared Offline Dictionary Quick Lookup Drawer (preserves draft, hints & focus restore!) */}
      <QuickLookupDrawer open={dictDrawerOpen} onOpenChange={setDictDrawerOpen} />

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
