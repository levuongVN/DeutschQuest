import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  Download,
  FolderPlus,
  Layers,
  Plus,
  RotateCw,
  Search,
  Shuffle,
  Star,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { PROTOTYPE_LEXEMES } from '@/data/prototypeFixtures';
import { ArticlePill, Badge, Button, ProgressBar } from '@/components/ui/Primitives';
import { usePrototype, type SessionMistake } from '@/context/PrototypeContext';
import { useAuthSyncStore } from '@/store/useAuthSyncStore';
import {
  ensureStarterPersonalDeck,
  getOrCreateDeviceId,
  getUserOfflineDb,
  recordLearningEventOfflineAtomic,
  saveStudySessionOffline,
  type DeckRecord,
  type ExerciseMode,
  type FsrsCardRecord,
  type FsrsRating,
  type StudySessionRecord,
  type StudyVocabRecord,
} from '@/lib/offlineDb';
import {
  buildFsrsCardId,
  createNewFsrsCard,
  previewFsrsIntervals,
  scheduleFsrsCard,
} from '@/lib/fsrsClient';
import {
  exportVocabAsCsv,
  generateExercises,
  GENERATION_VERSION,
  parseVocabImportPreview,
  type GeneratedExerciseItem,
  type VocabImportPreview,
} from '@/lib/exerciseGenerator';
import {
  importA1Core300VocabIntoDexie,
  loadA1Topics,
  type A1TopicMeta,
  type A1VocabItem,
} from '@/lib/a1ContentBank';

const FALLBACK_STARTER_WORDS: StudyVocabRecord[] = PROTOTYPE_LEXEMES.slice(0, 5).map((p) => ({
  wordId: p.id,
  deckId: 'deck-personal-a1-starter',
  lemmaNfc: p.lemma,
  article: p.article,
  plural: p.plural ?? null,
  pos: p.pos === 'Danh từ' ? 'noun' : p.pos === 'Động từ' ? 'verb' : 'noun',
  level: p.cefr,
  meaningVi: p.meaningVi,
  exampleDe: p.exampleDe,
  exampleVi: p.exampleVi,
  favorite: false,
  reviewProvenance: 'Personal',
  contentVersion: 'personal-v1',
  updatedAtUtc: '2026-12-18T00:00:00Z',
}));

const PRACTICE_MODES: { mode: ExerciseMode; label: string; skillLabel: string }[] = [
  { mode: 'Flashcard', label: 'Flashcard (FSRS)', skillLabel: 'Nghĩa (Meaning)' },
  { mode: 'McqDeToVi', label: 'Trắc nghiệm DE→VI', skillLabel: 'Nghĩa (Meaning)' },
  { mode: 'Article', label: 'Mạo từ (Artikel)', skillLabel: 'Mạo từ (Article)' },
  { mode: 'Plural', label: 'Số nhiều (Plural)', skillLabel: 'Số nhiều (Plural)' },
  { mode: 'Spelling', label: 'Gõ chính tả', skillLabel: 'Chính tả (Spelling)' },
  { mode: 'AuxiliaryHabenSein', label: 'haben / sein', skillLabel: 'Chia động từ' },
  { mode: 'PartizipII', label: 'Partizip II', skillLabel: 'Chia động từ' },
];

const UMLAUT_CHARS = ['ä', 'ö', 'ü', 'Ä', 'Ö', 'Ü', 'ß'] as const;

export const FlashcardPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'practice' | 'decks'>('practice');
  const [practiceMode, setPracticeMode] = useState<ExerciseMode>('Flashcard');
  const [decks, setDecks] = useState<DeckRecord[]>([]);
  const [vocabItems, setVocabItems] = useState<StudyVocabRecord[]>(FALLBACK_STARTER_WORDS);
  const [cardsMap, setCardsMap] = useState<Record<string, FsrsCardRecord>>({});
  const [sessionExercises, setSessionExercises] = useState<GeneratedExerciseItem[]>(() =>
    FALLBACK_STARTER_WORDS.map((item) => ({
      exerciseId: `ex-Flashcard-${item.wordId}`,
      wordId: item.wordId,
      skill: 'Meaning',
      mode: 'Flashcard',
      prompt: item.article ? `${item.article} ${item.lemmaNfc}` : item.lemmaNfc,
      subPrompt: item.pos,
      expectedAnswer: item.meaningVi,
      acceptedAnswers: [item.meaningVi, ...(item.acceptedVariants ?? [])],
      item,
      contentVersion: item.contentVersion,
      generationVersion: GENERATION_VERSION,
    })),
  );
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [exerciseFeedback, setExerciseFeedback] = useState<{ correct: boolean; expected: string } | null>(null);
  const [sessionRecords, setSessionRecords] = useState<
    Record<string, { item: StudyVocabRecord; rating: FsrsRating; prompt: string; userAnswer: string; expected: string }>
  >({});
  const [audioStatus, setAudioStatus] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  // Deck CRUD & Import/Export state
  const [deckSearch, setDeckSearch] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [newWordLemma, setNewWordLemma] = useState('');
  const [newWordArticle, setNewWordArticle] = useState<'' | 'der' | 'die' | 'das'>('');
  const [newWordPlural, setNewWordPlural] = useState('');
  const [newWordPos, setNewWordPos] = useState<'noun' | 'verb' | 'adj'>('noun');
  const [newWordMeaning, setNewWordMeaning] = useState('');
  const [importText, setImportText] = useState('');
  const [importPreview, setImportPreview] = useState<VocabImportPreview | null>(null);
  const [deckNotice, setDeckNotice] = useState<string | null>(null);
  const [a1Topics, setA1Topics] = useState<A1TopicMeta[]>([]);
  const [selectedTopicId, setSelectedTopicId] = useState<string>('ALL');
  const [importingA1, setImportingA1] = useState(false);
  const [sessionSeed, setSessionSeed] = useState<number>(() => Math.floor(Date.now() % 1_000_000));
  const [sessionSize, setSessionSize] = useState<number>(10);

  const navigate = useNavigate();
  const { setLastSession, announce, commandOpen } = usePrototype();
  const { profile, authStatus, triggerSync } = useAuthSyncStore();
  const effectiveUid = profile?.uid ?? 'guest-local';
  const sessionInProgressRef = useRef(false);

  // Freeze session exercises when vocabItems or practiceMode changes (NEVER re-sort mid-session on cardsMap update!)
  const buildSessionQueue = useCallback(
    (
      items: StudyVocabRecord[],
      mode: ExerciseMode,
      cardsSnapshot: Record<string, FsrsCardRecord>,
      seed: number,
      targetSize: number,
    ): GeneratedExerciseItem[] => {
      const effectiveSize = items.length <= 5 ? items.length : Math.min(targetSize, items.length);

      // Deterministic Fisher-Yates shuffle keyed by per-session seed (eliminates endless repetition!)
      const seededShuffle = <T,>(arr: T[], s: number): T[] => {
        const copy = [...arr];
        let state = (s ^ 0x9e3779b9) >>> 0;
        for (let i = copy.length - 1; i > 0; i--) {
          state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
          const j = state % (i + 1);
          const tmp = copy[i]!;
          copy[i] = copy[j]!;
          copy[j] = tmp;
        }
        return copy;
      };

      if (mode === 'Flashcard') {
        const nowIso = new Date().toISOString();
        const dueReviewed: StudyVocabRecord[] = [];
        const brandNew: StudyVocabRecord[] = [];
        const notYetDue: StudyVocabRecord[] = [];

        for (const item of items) {
          const c = cardsSnapshot[buildFsrsCardId(item.wordId, 'Meaning')];
          if (!c) {
            brandNew.push(item);
          } else if (c.dueAtUtc <= nowIso) {
            dueReviewed.push(item);
          } else {
            notYetDue.push(item);
          }
        }

        // Priority: 1) Overdue reviewed cards (oldest due first), 2) Fresh unseen words (shuffled), 3) Free review of learned words
        dueReviewed.sort((a, b) => {
          const dA = cardsSnapshot[buildFsrsCardId(a.wordId, 'Meaning')]?.dueAtUtc ?? '';
          const dB = cardsSnapshot[buildFsrsCardId(b.wordId, 'Meaning')]?.dueAtUtc ?? '';
          return dA.localeCompare(dB);
        });

        const freshOrder = items.length <= 5 ? brandNew : seededShuffle(brandNew, seed);
        const reviewFallback = seededShuffle(notYetDue, seed + 17);
        const prioritized = [...dueReviewed, ...freshOrder, ...reviewFallback].slice(0, effectiveSize);

        return prioritized.map((item) => ({
          exerciseId: `ex-Flashcard-${item.wordId}`,
          wordId: item.wordId,
          skill: 'Meaning',
          mode: 'Flashcard',
          prompt: item.article ? `${item.article} ${item.lemmaNfc}` : item.lemmaNfc,
          subPrompt: item.pos,
          expectedAnswer: item.meaningVi,
          acceptedAnswers: [item.meaningVi, ...(item.acceptedVariants ?? [])],
          item,
          contentVersion: item.contentVersion,
          generationVersion: GENERATION_VERSION,
        }));
      }
      return generateExercises(items, mode, seed, Math.min(effectiveSize, 10));
    },
    [],
  );

  // Load real UID-scoped decks, auto-seed 300 real A1 words if user only has starter words, & load FSRS review cards
  useEffect(() => {
    let active = true;
    void (async () => {
      const [starter, topics] = await Promise.all([
        ensureStarterPersonalDeck(effectiveUid),
        loadA1Topics(),
      ]);
      let { decks: loadedDecks, vocabItems: loadedWords } = starter;

      // Auto-populate the 300 real A1 words on first real browser visit (idempotent bulkPut, StrictMode-safe)
      if (loadedWords.length < 20 && topics.length > 0) {
        try {
          const imported = await importA1Core300VocabIntoDexie(effectiveUid);
          if (imported > 0) {
            const refreshed = await ensureStarterPersonalDeck(effectiveUid);
            loadedDecks = refreshed.decks;
            loadedWords = refreshed.vocabItems;
          }
        } catch {
          // Graceful fallback in non-browser test environments
        }
      }

      const db = getUserOfflineDb(effectiveUid);
      const allCards = await db.reviewCards.toArray();
      if (!active) return;

      setA1Topics(topics);
      setDecks(loadedDecks);
      const nextWords = loadedWords.length > 0 ? loadedWords : FALLBACK_STARTER_WORDS;
      setVocabItems(nextWords);
      const map: Record<string, FsrsCardRecord> = {};
      for (const c of allCards) map[c.cardId] = c;
      setCardsMap(map);
      if (!sessionInProgressRef.current) {
        const scoped =
          selectedTopicId === 'ALL'
            ? nextWords
            : nextWords.filter((w) => (w as A1VocabItem).topicId === selectedTopicId);
        setSessionExercises(
          buildSessionQueue(scoped.length > 0 ? scoped : nextWords, practiceMode, map, sessionSeed, sessionSize),
        );
      }
    })();
    return () => {
      active = false;
    };
  }, [effectiveUid, refreshTick, practiceMode, selectedTopicId, sessionSeed, sessionSize, buildSessionQueue]);

  const currentEx = sessionExercises[index] ?? null;
  const currentCard: FsrsCardRecord | null = currentEx
    ? (cardsMap[buildFsrsCardId(currentEx.wordId, currentEx.skill)] ??
      createNewFsrsCard(currentEx.wordId, currentEx.skill))
    : null;
  const fsrsPreview = useMemo(
    () => (currentCard ? previewFsrsIntervals(currentCard) : null),
    [currentCard],
  );

  const dueCount = useMemo(() => {
    const nowIso = new Date().toISOString();
    return vocabItems.filter((w) => {
      const c = cardsMap[buildFsrsCardId(w.wordId, 'Meaning')];
      return !c || c.dueAtUtc <= nowIso;
    }).length;
  }, [vocabItems, cardsMap]);

  const hasSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const speakGerman = (text: string) => {
    if (!hasSpeech) {
      setAudioStatus('Trình duyệt không hỗ trợ Web Speech TTS de-DE.');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'de-DE';
      utter.rate = 0.92;
      window.speechSynthesis.speak(utter);
      setAudioStatus(`Đang đọc: "${text}"`);
    } catch {
      setAudioStatus('Không thể phát âm tự động.');
    }
  };

  const commitReviewAndAdvance = useCallback(
    (ex: GeneratedExerciseItem, rating: FsrsRating, userAnswer: string) => {
      sessionInProgressRef.current = true;
      const nowIso = new Date().toISOString();
      const existingCard =
        cardsMap[buildFsrsCardId(ex.wordId, ex.skill)] ?? createNewFsrsCard(ex.wordId, ex.skill, nowIso);
      const nextCard = scheduleFsrsCard(existingCard, rating, nowIso);
      const outcome: 'correct' | 'incorrect' | 'needs_review' =
        rating === 'Good' || rating === 'Easy' ? 'correct' : rating === 'Hard' ? 'needs_review' : 'incorrect';

      setCardsMap((prev) => ({ ...prev, [nextCard.cardId]: nextCard }));
      const updated = {
        ...sessionRecords,
        [ex.exerciseId]: {
          item: ex.item,
          rating,
          prompt: ex.prompt,
          userAnswer,
          expected: `${ex.item.article ? ex.item.article + ' ' : ''}${ex.item.lemmaNfc} — ${ex.expectedAnswer}`,
        },
      };
      setSessionRecords(updated);
      announce(`Đã ghi nhận ${ex.item.lemmaNfc} (${ex.skill}): ${rating}`);

      const persistEvent = async () => {
        const deviceId = await getOrCreateDeviceId(effectiveUid);
        await recordLearningEventOfflineAtomic(
          effectiveUid,
          {
            eventId: `ev-${crypto.randomUUID()}`,
            deviceId,
            wordId: ex.wordId,
            skill: ex.skill,
            mode: ex.mode,
            rating,
            outcome,
            hintsUsed: 0,
            occurredAtUtc: nowIso,
            contentVersion: ex.contentVersion,
            generationVersion: ex.generationVersion,
            reliability: ex.mode === 'Flashcard' ? 'self_assessed' : 'confirmed',
            userAnswer,
            expectedAnswer: ex.expectedAnswer,
            synced: false,
          },
          nextCard,
          { queueSync: authStatus === 'authenticated' },
        );
      };

      if (index + 1 >= sessionExercises.length) {
        const allRecs = sessionExercises
          .map((e) => updated[e.exerciseId])
          .filter((r): r is NonNullable<typeof r> => Boolean(r));

        const correctCount = allRecs.filter((r) => r.rating === 'Good' || r.rating === 'Easy').length;
        const needsReviewCount = allRecs.filter((r) => r.rating === 'Hard').length;
        const incorrectCount = allRecs.filter((r) => r.rating === 'Again').length;

        const mistakes: SessionMistake[] = allRecs
          .filter((r) => r.rating === 'Again' || r.rating === 'Hard')
          .map((r) => ({
            id: r.item.wordId,
            prompt: `${r.item.article ? r.item.article + ' ' : ''}${r.item.lemmaNfc} (${r.item.pos})`,
            userAnswer: r.userAnswer,
            expected: r.expected,
            status: r.rating === 'Hard' ? 'needs_review' : 'incorrect',
            noteVi:
              r.rating === 'Again'
                ? 'FSRS đặt lịch ôn lại sau 10 phút để củng cố trí nhớ chủ động.'
                : 'Đã nhớ nhưng còn ngập ngừng — FSRS rút ngắn khoảng ôn tiếp theo.',
          }));

        const summary: StudySessionRecord = {
          sessionId: `sess-${crypto.randomUUID()}`,
          sourceLabel: `Ôn từ vựng FSRS · ${PRACTICE_MODES.find((m) => m.mode === practiceMode)?.label ?? practiceMode}`,
          retryRoute: '/flashcards',
          mode: practiceMode,
          totalItems: sessionExercises.length,
          correctCount,
          needsReviewCount,
          incorrectCount,
          xpEarned: 20 + correctCount * 6 + needsReviewCount * 3,
          durationMinutes: Math.max(1, Math.round(sessionExercises.length * 0.8)),
          mistakes,
          completedAtUtc: nowIso,
        };

        setLastSession(summary);
        void (async () => {
          await persistEvent();
          await saveStudySessionOffline(effectiveUid, summary);
          if (authStatus === 'authenticated' && navigator.onLine) {
            void triggerSync();
          }
        })();
        navigate('/result');
        return;
      }

      setIndex((i) => i + 1);
      setFlipped(false);
      setTypedAnswer('');
      setExerciseFeedback(null);
      setAudioStatus('');
      void persistEvent();
    },
    [
      cardsMap,
      effectiveUid,
      authStatus,
      sessionRecords,
      announce,
      index,
      sessionExercises,
      practiceMode,
      setLastSession,
      triggerSync,
      navigate,
    ],
  );

  const handleFlashcardRate = (rating: FsrsRating) => {
    if (!currentEx) return;
    const labelMap: Record<FsrsRating, string> = {
      Again: 'Đánh giá: Học lại',
      Hard: 'Đánh giá: Khó',
      Good: 'Đánh giá: Tốt',
      Easy: 'Đánh giá: Rất dễ',
    };
    void commitReviewAndAdvance(currentEx, rating, labelMap[rating]);
  };

  const handleCheckNonFlashcard = (submitted: string) => {
    if (!currentEx) return;
    const norm = (s: string) => s.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
    const isCorrect = currentEx.acceptedAnswers.some((a) => norm(a) === norm(submitted));
    setExerciseFeedback({ correct: isCorrect, expected: currentEx.expectedAnswer });
    setTypedAnswer(submitted);
  };

  // Keyboard shortcuts for Flashcard mode
  useEffect(() => {
    if (activeTab !== 'practice' || practiceMode !== 'Flashcard') return;
    const onKey = (e: KeyboardEvent) => {
      if (commandOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped && ['1', '2', '3', '4'].includes(e.key)) {
        const map: Record<string, FsrsRating> = { '1': 'Again', '2': 'Hard', '3': 'Good', '4': 'Easy' };
        const chosen = map[e.key];
        if (chosen) handleFlashcardRate(chosen);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Deck CRUD handlers
  const handleAddPersonalWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWordLemma.trim() || !newWordMeaning.trim()) return;
    const db = getUserOfflineDb(effectiveUid);
    const deckId = decks[0]?.deckId ?? 'deck-personal-a1-starter';
    const word: StudyVocabRecord = {
      wordId: `pw-${crypto.randomUUID().slice(0, 10)}`,
      deckId,
      lemmaNfc: newWordLemma.normalize('NFC').trim(),
      article: newWordPos === 'noun' && newWordArticle ? newWordArticle : null,
      plural: newWordPos === 'noun' && newWordPlural.trim() ? newWordPlural.trim() : null,
      pos: newWordPos,
      level: 'A1',
      meaningVi: newWordMeaning.trim(),
      favorite: false,
      reviewProvenance: 'Personal',
      contentVersion: 'personal-v1',
      updatedAtUtc: new Date().toISOString(),
    };
    await db.vocabItems.put(word);
    setNewWordLemma('');
    setNewWordArticle('');
    setNewWordPlural('');
    setNewWordMeaning('');
    setDeckNotice(`Đã thêm "${word.lemmaNfc}" vào bộ từ cá nhân (IndexedDB).`);
    setRefreshTick((t) => t + 1);
  };

  const handleToggleFavorite = async (w: StudyVocabRecord) => {
    const db = getUserOfflineDb(effectiveUid);
    await db.vocabItems.put({ ...w, favorite: !w.favorite, updatedAtUtc: new Date().toISOString() });
    setRefreshTick((t) => t + 1);
  };

  const handleDeleteWord = async (wordId: string) => {
    const db = getUserOfflineDb(effectiveUid);
    await db.vocabItems.delete(wordId);
    setRefreshTick((t) => t + 1);
  };

  const handlePreviewImport = () => {
    const deckId = decks[0]?.deckId ?? 'deck-personal-a1-starter';
    setImportPreview(parseVocabImportPreview(importText, deckId, vocabItems));
  };

  const handleConfirmImport = async () => {
    if (!importPreview || importPreview.validItems.length === 0) return;
    const db = getUserOfflineDb(effectiveUid);
    await db.vocabItems.bulkPut(importPreview.validItems);
    setDeckNotice(`Đã nhập ${importPreview.validItems.length} từ mới (bỏ qua ${importPreview.duplicateLemmas.length} từ trùng).`);
    setImportText('');
    setImportPreview(null);
    setRefreshTick((t) => t + 1);
  };

  const handleExportCsv = () => {
    const csv = exportVocabAsCsv(vocabItems);
    if (typeof window !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `deutschquest-vocab-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }
    setDeckNotice(`Đã xuất ${vocabItems.length} từ cá nhân ra tệp CSV.`);
  };

  const filteredDeckWords = vocabItems.filter((w) => {
    if (onlyFavorites && !w.favorite) return false;
    const q = deckSearch.trim().toLowerCase();
    if (!q) return true;
    return w.lemmaNfc.toLowerCase().includes(q) || w.meaningVi.toLowerCase().includes(q);
  });

  const RATINGS: { key: FsrsRating; label: string; shortcut: string; toneClass: string }[] = [
    { key: 'Again', label: 'Học lại', shortcut: '1', toneClass: 'border-[var(--brand-error)]/50 text-[var(--brand-error)] hover:bg-[var(--brand-error-soft)]' },
    { key: 'Hard', label: 'Khó', shortcut: '2', toneClass: 'border-[var(--brand-fox)]/50 text-[var(--brand-fox-ink)] hover:bg-[var(--brand-fox-soft)]' },
    { key: 'Good', label: 'Tốt', shortcut: '3', toneClass: 'border-[var(--brand-primary)]/50 text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-soft)]' },
    { key: 'Easy', label: 'Rất dễ', shortcut: '4', toneClass: 'border-[var(--brand-secondary)]/50 text-[var(--brand-secondary-ink)] hover:bg-[var(--brand-secondary-soft)]' },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-5" data-testid="flashcards-page">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Học từ vựng &amp; Ôn tập FSRS
          </h1>
          <p className="mt-1 text-xs font-medium text-[var(--text-secondary)]" data-testid="due-cards-badge">
            Cần ôn / từ mới: <strong className="text-[var(--brand-primary-ink)]">{dueCount}</strong> / {vocabItems.length} từ
          </p>
        </div>

        <div className="flex gap-1.5" role="tablist" aria-label="Chuyển đổi Luyện tập và Quản lý bộ thẻ">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'practice'}
            onClick={() => setActiveTab('practice')}
            data-testid="tab-practice"
            className={`min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold cursor-pointer ${
              activeTab === 'practice'
                ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            <Layers className="h-4 w-4" aria-hidden="true" />
            <span>Luyện tập FSRS</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'decks'}
            onClick={() => setActiveTab('decks')}
            data-testid="tab-decks"
            className={`min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold cursor-pointer ${
              activeTab === 'decks'
                ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            <FolderPlus className="h-4 w-4" aria-hidden="true" />
            <span>Bộ thẻ &amp; Nhập/Xuất ({vocabItems.length})</span>
          </button>
          {vocabItems.length < 300 && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={importingA1}
              data-testid="load-a1-300-btn"
              onClick={async () => {
                setImportingA1(true);
                const count = await importA1Core300VocabIntoDexie(effectiveUid);
                setImportingA1(false);
                if (count > 0) {
                  sessionInProgressRef.current = false;
                  setIndex(0);
                  setFlipped(false);
                  setSessionRecords({});
                  setDeckNotice(`Đã nạp thành công ${count} từ vựng A1 chuẩn (15 chủ đề · 60 động từ) vào IndexedDB!`);
                  setRefreshTick((t) => t + 1);
                }
              }}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{importingA1 ? 'Đang nạp...' : 'Nạp kho 300 từ A1 thật'}</span>
            </Button>
          )}
        </div>
      </div>

      {deckNotice && activeTab === 'practice' && (
        <div role="status" className="rounded-xl border border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)] px-4 py-2.5 text-xs font-semibold text-[var(--brand-primary-ink)]">
          {deckNotice}
        </div>
      )}

      {activeTab === 'practice' ? (
        <div className="space-y-4">
          {/* Compact Study Toolbar: Topic + Session Size + Shuffle Fresh Batch */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {a1Topics.length > 0 && vocabItems.length >= 20 && (
                <select
                  id="flashcard-topic-select"
                  aria-label="Lọc chủ đề A1"
                  value={selectedTopicId}
                  onChange={(e) => {
                    sessionInProgressRef.current = false;
                    setSelectedTopicId(e.target.value);
                    setIndex(0);
                    setFlipped(false);
                    setSessionRecords({});
                  }}
                  data-testid="flashcard-topic-select"
                  className="min-h-[36px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--text-primary)]"
                >
                  <option value="ALL">Tất cả chủ đề ({vocabItems.length} từ)</option>
                  {a1Topics.map((t) => (
                    <option key={t.topicId} value={t.topicId}>
                      {t.titleVi}
                    </option>
                  ))}
                </select>
              )}

              {vocabItems.length > 5 && (
                <select
                  aria-label="Số từ mỗi phiên"
                  value={sessionSize}
                  onChange={(e) => {
                    sessionInProgressRef.current = false;
                    setSessionSize(Number(e.target.value));
                    setIndex(0);
                    setFlipped(false);
                    setSessionRecords({});
                  }}
                  data-testid="flashcard-size-select"
                  className="min-h-[36px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs font-semibold text-[var(--text-primary)]"
                >
                  <option value={10}>10 từ / phiên</option>
                  <option value={15}>15 từ / phiên</option>
                  <option value={20}>20 từ / phiên</option>
                </select>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                sessionInProgressRef.current = false;
                setSessionSeed((s) => s + 137);
                setIndex(0);
                setFlipped(false);
                setTypedAnswer('');
                setExerciseFeedback(null);
                setSessionRecords({});
                announce('Đã trộn bộ từ vựng mới');
              }}
              data-testid="shuffle-batch-btn"
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Shuffle className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
              <span>Trộn từ mới</span>
            </button>
          </div>
          {/* Study Mode Picker (honestly disables modes with 0 eligible items) */}
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chọn chế độ luyện tập">
            {PRACTICE_MODES.map((m) => {
              const eligibleCount =
                m.mode === 'Flashcard'
                  ? vocabItems.length
                  : generateExercises(vocabItems, m.mode, 20261218, 6).length;
              const disabled = eligibleCount === 0;
              return (
                <button
                  key={m.mode}
                  type="button"
                  disabled={disabled}
                  title={disabled ? 'Chưa đủ từ có trường dữ liệu hợp lệ cho chế độ này' : `${eligibleCount} câu khả dụng`}
                  onClick={() => {
                    sessionInProgressRef.current = false;
                    setPracticeMode(m.mode);
                    setIndex(0);
                    setFlipped(false);
                    setTypedAnswer('');
                    setExerciseFeedback(null);
                    setSessionRecords({});
                  }}
                  data-testid={`mode-${m.mode}`}
                  className={`min-h-[38px] rounded-xl border px-3 text-xs font-semibold transition-colors ${
                    disabled
                      ? 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 text-[var(--text-muted)] opacity-55 cursor-not-allowed'
                      : practiceMode === m.mode
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)] cursor-pointer'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer'
                  }`}
                >
                  {m.label} ({eligibleCount})
                </button>
              );
            })}
          </div>

          {currentEx && currentCard ? (
            <>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
                  <span>
                    Câu {index + 1} / {sessionExercises.length} · Kỹ năng: <strong>{currentEx.skill}</strong>
                  </span>
                  <span className="font-mono text-[11px]">
                    FSRS: {currentCard.state} (reps={currentCard.reps}, S={currentCard.stability})
                  </span>
                </div>
                <ProgressBar value={index + 1} max={sessionExercises.length} label="Tiến độ phiên ôn" />
              </div>

              {practiceMode === 'Flashcard' ? (
                <div className="space-y-4">
                  {/* Stacked-deck + horizontal slide-switch container (Todaii-style) */}
                  <div className="relative" style={{ perspective: '1200px' }}>
                    {/* Subtle physical deck layers behind active card */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-4 -bottom-2.5 h-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-8 -bottom-4 h-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/40"
                    />

                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={currentEx.exerciseId}
                        initial={{ opacity: 0, x: 44, rotate: 1.5 }}
                        animate={{ opacity: 1, x: 0, rotate: 0 }}
                        exit={{ opacity: 0, x: -44, rotate: -1.5 }}
                        transition={{ duration: 0.2, ease: 'easeOut' }}
                        className="relative"
                      >
                        {/* 3D Flip wrapper */}
                        <motion.div
                          animate={{ rotateY: flipped ? 180 : 0 }}
                          transition={{ type: 'spring', stiffness: 260, damping: 24, mass: 0.85 }}
                          style={{ transformStyle: 'preserve-3d' }}
                          className="relative min-h-[290px] sm:min-h-[310px] grid"
                          data-testid="flashcard-3d-inner"
                        >
                          {/* FRONT FACE */}
                          <div
                            onClick={() => setFlipped(true)}
                            style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
                            className={`col-start-1 row-start-1 dq-card p-6 sm:p-8 flex flex-col justify-between gap-5 select-none cursor-pointer transition-shadow hover:shadow-md ${
                              flipped ? 'pointer-events-none' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <ArticlePill article={currentEx.item.article ?? null} />
                                <Badge tone="neutral">{currentEx.item.pos}</Badge>
                                <Badge tone="blue">{currentEx.item.level}</Badge>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  speakGerman(currentEx.prompt);
                                }}
                                aria-label={`Phát âm ${currentEx.prompt}`}
                                tabIndex={flipped ? -1 : 0}
                                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--brand-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                              >
                                {hasSpeech ? (
                                  <Volume2 className="h-5 w-5" aria-hidden="true" />
                                ) : (
                                  <VolumeX className="h-5 w-5" aria-hidden="true" />
                                )}
                              </button>
                            </div>

                            <div className="py-4 text-center space-y-2">
                              <div
                                className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]"
                                lang="de"
                              >
                                {currentEx.prompt}
                              </div>
                              {currentEx.item.plural && (
                                <div className="text-sm text-[var(--text-secondary)]" lang="de">
                                  Pl.: {currentEx.item.plural}
                                </div>
                              )}
                              {audioStatus && <p className="text-xs text-[var(--text-muted)]">{audioStatus}</p>}
                            </div>

                            <div className="flex flex-col items-center gap-2">
                              <Button
                                type="button"
                                size="lg"
                                tabIndex={flipped ? -1 : 0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setFlipped(true);
                                }}
                              >
                                <RotateCw className="h-4 w-4" aria-hidden="true" />
                                <span>Lật thẻ xem nghĩa</span>
                              </Button>
                              <span className="text-[11px] text-[var(--text-muted)]">
                                Chạm vào thẻ hoặc nhấn phím Space để lật
                              </span>
                            </div>
                          </div>

                          {/* BACK FACE */}
                          <div
                            onClick={() => setFlipped(false)}
                            style={{
                              backfaceVisibility: 'hidden',
                              WebkitBackfaceVisibility: 'hidden',
                              transform: 'rotateY(180deg)',
                            }}
                            className={`col-start-1 row-start-1 dq-card border-[var(--brand-primary)]/45 bg-[var(--bg-surface)] p-6 sm:p-8 flex flex-col justify-between gap-5 cursor-pointer ${
                              !flipped ? 'pointer-events-none' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <Badge tone="mint">Mặt sau · Nghĩa &amp; Ví dụ</Badge>
                                <span className="text-xs font-semibold text-[var(--text-muted)]" lang="de">
                                  {currentEx.prompt}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    speakGerman(currentEx.item.exampleDe || currentEx.prompt);
                                  }}
                                  aria-label={`Đọc ví dụ ${currentEx.prompt}`}
                                  tabIndex={flipped ? 0 : -1}
                                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--brand-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                                >
                                  {hasSpeech ? (
                                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                                  ) : (
                                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setFlipped(false);
                                  }}
                                  aria-label="Lật lại mặt trước"
                                  tabIndex={flipped ? 0 : -1}
                                  className="min-h-[40px] inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                                >
                                  <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Mặt trước</span>
                                </button>
                              </div>
                            </div>

                            <div className="py-3 text-center space-y-2.5">
                              <div className="text-2xl sm:text-3xl font-bold text-[var(--brand-primary-ink)]">
                                {currentEx.expectedAnswer}
                              </div>
                              {currentEx.item.exampleDe && (
                                <div className="mx-auto max-w-lg rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 space-y-1">
                                  <p className="text-sm font-semibold text-[var(--text-primary)]" lang="de">
                                    {currentEx.item.exampleDe}
                                  </p>
                                  {currentEx.item.exampleVi && (
                                    <p className="text-xs text-[var(--text-secondary)]">{currentEx.item.exampleVi}</p>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="text-center text-[11px] text-[var(--text-muted)]">
                              Chọn mức độ nhớ bên dưới để chuyển sang thẻ tiếp theo (phím 1–4)
                            </div>
                          </div>
                        </motion.div>
                      </motion.div>
                    </AnimatePresence>
                  </div>

                  {/* FSRS Rating Dock — appears smoothly once card is flipped */}
                  {flipped && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.16 }}
                      className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2"
                    >
                      {RATINGS.map((r) => (
                        <button
                          key={r.key}
                          type="button"
                          onClick={() => handleFlashcardRate(r.key)}
                          className={`min-h-[58px] rounded-xl border-2 px-3 py-2 text-center transition-transform active:scale-[0.98] cursor-pointer ${r.toneClass}`}
                        >
                          <div className="text-sm font-bold">{r.label}</div>
                          <div className="text-[11px] opacity-80">
                            {fsrsPreview?.[r.key] ?? ''} · phím {r.shortcut}
                          </div>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </div>
              ) : (
                <div className="dq-card p-6 sm:p-8 space-y-5" data-testid="exercise-mode-card">
                  <div className="space-y-1">
                    <Badge tone="reward">{currentEx.subPrompt}</Badge>
                    <h2 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]" lang="de">
                      {currentEx.prompt}
                    </h2>
                  </div>

                  {currentEx.choices ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {currentEx.choices.map((choice) => (
                        <button
                          key={choice}
                          type="button"
                          disabled={Boolean(exerciseFeedback)}
                          onClick={() => handleCheckNonFlashcard(choice)}
                          data-testid="exercise-choice-btn"
                          className="min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2.5 text-left text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--brand-primary)] hover:bg-[var(--brand-primary-soft)]/40 cursor-pointer disabled:opacity-65"
                        >
                          {choice}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-1.5">
                        {UMLAUT_CHARS.map((ch) => (
                          <button
                            key={ch}
                            type="button"
                            onClick={() => setTypedAnswer((prev) => prev + ch)}
                            className="min-h-[36px] min-w-[36px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-bold text-[var(--text-primary)] cursor-pointer"
                          >
                            {ch}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={typedAnswer}
                        disabled={Boolean(exerciseFeedback)}
                        onChange={(e) => setTypedAnswer(e.target.value)}
                        placeholder="Nhập đáp án tiếng Đức..."
                        aria-label="Nhập đáp án bài tập"
                        data-testid="exercise-typing-input"
                        className="w-full min-h-[46px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-base text-[var(--text-primary)]"
                      />
                      {!exerciseFeedback && (
                        <Button
                          type="button"
                          onClick={() => handleCheckNonFlashcard(typedAnswer)}
                          disabled={!typedAnswer.trim()}
                          data-testid="exercise-check-btn"
                        >
                          Kiểm tra đáp án
                        </Button>
                      )}
                    </div>
                  )}

                  {exerciseFeedback && (
                    <div
                      role="status"
                      className={`rounded-xl border p-4 space-y-3 ${
                        exerciseFeedback.correct
                          ? 'border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                          : 'border-[var(--brand-error)]/40 bg-[var(--brand-error-soft)] text-[var(--brand-error)]'
                      }`}
                      data-testid="exercise-feedback"
                    >
                      <div className="flex items-center gap-2 font-bold text-sm">
                        {exerciseFeedback.correct ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {exerciseFeedback.correct
                            ? 'Chính xác! Đáp án khớp chuẩn.'
                            : `Chưa chính xác. Đáp án đúng: ${exerciseFeedback.expected}`}
                        </span>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() =>
                          void commitReviewAndAdvance(
                            currentEx,
                            exerciseFeedback.correct ? 'Good' : 'Again',
                            typedAnswer,
                          )
                        }
                        data-testid="exercise-next-btn"
                      >
                        {index + 1 >= sessionExercises.length ? 'Hoàn thành & Lưu FSRS' : 'Tiếp tục'}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="dq-card p-8 text-center text-sm text-[var(--text-secondary)]">
              Chưa có mục từ đủ điều kiện cho chế độ này. Hãy thêm từ có mạo từ/số nhiều/động từ trong tab Bộ thẻ.
            </div>
          )}
        </div>
      ) : (
        /* Deck & Personal Vocabulary CRUD + CSV/JSON Import/Export */
        <div className="space-y-5" data-testid="decks-manager">
          {deckNotice && (
            <div role="status" className="rounded-xl border border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)] px-4 py-2.5 text-xs text-[var(--brand-primary-ink)]">
              {deckNotice}
            </div>
          )}

          {/* Add Personal Word Form */}
          <form onSubmit={(e) => void handleAddPersonalWord(e)} className="dq-card p-5 space-y-3" data-testid="add-word-form">
            <h2 className="text-base font-bold text-[var(--text-primary)]">Thêm từ cá nhân mới vào bộ học</h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                type="text"
                required
                value={newWordLemma}
                onChange={(e) => setNewWordLemma(e.target.value)}
                placeholder="Từ tiếng Đức (vd: Tisch)"
                aria-label="Từ tiếng Đức mới"
                className="min-h-[42px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
              />
              <select
                value={newWordPos}
                onChange={(e) => setNewWordPos(e.target.value as 'noun' | 'verb' | 'adj')}
                aria-label="Từ loại"
                className="min-h-[42px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
              >
                <option value="noun">Danh từ (noun)</option>
                <option value="verb">Động từ (verb)</option>
                <option value="adj">Tính từ (adj)</option>
              </select>
              <select
                value={newWordArticle}
                disabled={newWordPos !== 'noun'}
                onChange={(e) => setNewWordArticle(e.target.value as '' | 'der' | 'die' | 'das')}
                aria-label="Mạo từ"
                className="min-h-[42px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)] disabled:opacity-50"
              >
                <option value="">(Không mạo từ)</option>
                <option value="der">der</option>
                <option value="die">die</option>
                <option value="das">das</option>
              </select>
              <input
                type="text"
                disabled={newWordPos !== 'noun'}
                value={newWordPlural}
                onChange={(e) => setNewWordPlural(e.target.value)}
                placeholder="Số nhiều (vd: Tische)"
                aria-label="Số nhiều"
                className="min-h-[42px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)] disabled:opacity-50"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                required
                value={newWordMeaning}
                onChange={(e) => setNewWordMeaning(e.target.value)}
                placeholder="Nghĩa tiếng Việt (vd: cái bàn)"
                aria-label="Nghĩa tiếng Việt mới"
                className="flex-1 min-h-[42px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
              />
              <Button type="submit" size="sm" data-testid="add-word-submit">
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Thêm từ</span>
              </Button>
            </div>
          </form>

          {/* Word List with Search, Favorite Filter & Export */}
          <div className="dq-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
                <input
                  type="search"
                  value={deckSearch}
                  onChange={(e) => setDeckSearch(e.target.value)}
                  placeholder="Lọc từ trong bộ học..."
                  aria-label="Lọc từ trong bộ học"
                  className="w-full min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-9 pr-3 text-sm text-[var(--text-primary)]"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={onlyFavorites ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setOnlyFavorites((v) => !v)}
                >
                  <Star className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Yêu thích</span>
                </Button>
                <Button type="button" variant="secondary" size="sm" onClick={handleExportCsv}>
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Xuất CSV</span>
                </Button>
              </div>
            </div>

            <div className="divide-y divide-[var(--border-subtle)]">
              {filteredDeckWords.map((w) => {
                const c = cardsMap[buildFsrsCardId(w.wordId, 'Meaning')];
                return (
                  <div key={w.wordId} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <ArticlePill article={w.article ?? null} compact />
                        <span className="font-bold text-[var(--text-primary)]" lang="de">{w.lemmaNfc}</span>
                        {w.plural && <span className="text-xs text-[var(--text-muted)]">(Pl. {w.plural})</span>}
                        <Badge tone="neutral">{w.pos}</Badge>
                        {c && <Badge tone="mint">FSRS: {c.state} · {c.scheduledDays}d</Badge>}
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">{w.meaningVi}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleFavorite(w)}
                        aria-label={`Đánh dấu yêu thích ${w.lemmaNfc}`}
                        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg hover:bg-[var(--bg-subtle)] cursor-pointer"
                      >
                        <Star className={`h-4 w-4 ${w.favorite ? 'fill-[var(--brand-reward)] text-[var(--brand-reward)]' : 'text-[var(--text-muted)]'}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteWord(w.wordId)}
                        aria-label={`Xóa ${w.lemmaNfc}`}
                        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg hover:bg-[var(--brand-error-soft)] text-[var(--brand-error)] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* CSV / JSON Import with Preview & Dedup */}
          <div className="dq-card p-5 space-y-3" data-testid="vocab-import-box">
            <h2 className="text-base font-bold text-[var(--text-primary)]">Nhập từ vựng CSV / JSON (Xem trước &amp; Chống trùng)</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Định dạng CSV: <code className="font-mono">lemma,article,plural,pos,level,meaningVi</code> hoặc mảng JSON.
            </p>
            <textarea
              rows={3}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={'Tisch,der,Tische,noun,A1,cái bàn\nStuhl,der,Stühle,noun,A1,cái ghế'}
              aria-label="Dữ liệu CSV hoặc JSON cần nhập"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-xs font-mono text-[var(--text-primary)]"
            />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={handlePreviewImport} data-testid="import-preview-btn">
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Xem trước nhập</span>
              </Button>
              {importPreview && importPreview.validItems.length > 0 && (
                <Button type="button" size="sm" onClick={() => void handleConfirmImport()} data-testid="import-confirm-btn">
                  Xác nhận nhập ({importPreview.validItems.length} từ mới)
                </Button>
              )}
            </div>
            {importPreview && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-3 text-xs space-y-1" data-testid="import-preview-summary">
                <p>Hợp lệ mới: <strong>{importPreview.validItems.length}</strong> · Trùng lặp bỏ qua: <strong>{importPreview.duplicateLemmas.length}</strong> · Lỗi: <strong>{importPreview.errors.length}</strong></p>
                {importPreview.errors.map((err) => (
                  <p key={err} className="text-[var(--brand-error)]">{err}</p>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
