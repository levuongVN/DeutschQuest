import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { RotateCw, Volume2, VolumeX } from 'lucide-react';
import { PROTOTYPE_LEXEMES, type PrototypeLexeme } from '@/data/prototypeFixtures';
import { ArticlePill, Badge, Button, ProgressBar } from '@/components/ui/Primitives';
import { usePrototype, type SessionMistake } from '@/context/PrototypeContext';

type Rating = 'Again' | 'Hard' | 'Good' | 'Easy';

interface CardRatingRecord {
  card: PrototypeLexeme;
  rating: Rating;
}

const RATINGS: { key: Rating; label: string; sub: string; shortcut: string; toneClass: string }[] = [
  { key: 'Again', label: 'Học lại', sub: '1 phút', shortcut: '1', toneClass: 'border-[var(--brand-error)]/50 text-[var(--brand-error)] hover:bg-[var(--brand-error-soft)]' },
  { key: 'Hard', label: 'Khó', sub: '10 phút', shortcut: '2', toneClass: 'border-[var(--brand-fox)]/50 text-[var(--brand-fox-ink)] hover:bg-[var(--brand-fox-soft)]' },
  { key: 'Good', label: 'Tốt', sub: '1 ngày', shortcut: '3', toneClass: 'border-[var(--brand-primary)]/50 text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-soft)]' },
  { key: 'Easy', label: 'Rất dễ', sub: '4 ngày', shortcut: '4', toneClass: 'border-[var(--brand-secondary)]/50 text-[var(--brand-secondary-ink)] hover:bg-[var(--brand-secondary-soft)]' },
];

export const FlashcardPage: React.FC = () => {
  const deck = PROTOTYPE_LEXEMES.slice(0, 5);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [ratingsById, setRatingsById] = useState<Record<string, CardRatingRecord>>({});
  const [audioStatus, setAudioStatus] = useState<string>('');
  const navigate = useNavigate();
  const { setLastSession, announce, commandOpen } = usePrototype();

  const card = deck[index]!;
  const hasSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const speakGerman = (text: string) => {
    if (!hasSpeech) {
      setAudioStatus('Trình duyệt không hỗ trợ phát âm de-DE; hiển thị IPA thay thế.');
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
      setAudioStatus('Không thể phát âm tự động; vui lòng xem phiên âm IPA.');
    }
  };

  const handleRate = (rating: Rating) => {
    const updatedRatings: Record<string, CardRatingRecord> = {
      ...ratingsById,
      [card.id]: { card, rating },
    };
    setRatingsById(updatedRatings);
    announce(`Đã đánh giá thẻ ${card.lemma}: ${rating}`);

    if (index + 1 >= deck.length) {
      // Aggregate ALL rated cards accurately across the entire deck
      const allRecords = deck
        .map((c) => updatedRatings[c.id])
        .filter((r): r is CardRatingRecord => Boolean(r));

      const correctCount = allRecords.filter((r) => r.rating === 'Good' || r.rating === 'Easy').length;
      const needsReviewCount = allRecords.filter((r) => r.rating === 'Hard').length;
      const incorrectCount = allRecords.filter((r) => r.rating === 'Again').length;

      const mistakes: SessionMistake[] = allRecords
        .filter((r) => r.rating === 'Again' || r.rating === 'Hard')
        .map((r) => ({
          id: r.card.id,
          prompt: `${r.card.article ? r.card.article + ' ' : ''}${r.card.lemma} (${r.card.pos})`,
          userAnswer: r.rating === 'Again' ? 'Đánh giá: Học lại' : 'Đánh giá: Khó',
          expected: `${r.card.article ? r.card.article + ' ' : ''}${r.card.lemma} — ${r.card.meaningVi}`,
          status: r.rating === 'Hard' ? 'needs_review' : 'incorrect',
          noteVi:
            r.rating === 'Again'
              ? 'Ưu tiên lặp lại sớm ở phiên kế tiếp để củng cố trí nhớ chủ động.'
              : 'Đã nhớ nhưng còn ngập ngừng — nên ôn lại cùng câu ví dụ.',
        }));

      setLastSession({
        sourceLabel: 'Ôn thẻ từ vựng A1',
        retryRoute: '/flashcards',
        totalItems: deck.length,
        correctCount,
        needsReviewCount,
        incorrectCount,
        xpEarned: 20 + correctCount * 6 + needsReviewCount * 3,
        durationMinutes: 4,
        mistakes,
      });
      navigate('/result');
      return;
    }

    setIndex((i) => i + 1);
    setFlipped(false);
    setAudioStatus('');
  };

  useEffect(() => {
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
        const map: Record<string, Rating> = { '1': 'Again', '2': 'Hard', '3': 'Good', '4': 'Easy' };
        const chosen = map[e.key];
        if (chosen) handleRate(chosen);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Badge tone="mint">Thẻ {index + 1} / {deck.length}</Badge>
            <Badge tone="blue">{card.cefr}</Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Ôn thẻ từ vựng
          </h1>
        </div>
        <div className="hidden sm:block text-xs text-[var(--text-secondary)]">
          <kbd className="px-1.5 py-0.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]">Space</kbd> lật thẻ ·{' '}
          <kbd className="px-1.5 py-0.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]">1–4</kbd> đánh giá
        </div>
      </div>

      <ProgressBar value={index + (flipped ? 0.5 : 0)} max={deck.length} label="Tiến độ bộ thẻ" />

      {/* Interactive Flashcard with crisp micro-interaction */}
      <motion.div
        key={card.id}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className="dq-card p-6 sm:p-8 min-h-[310px] flex flex-col justify-between gap-6"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <ArticlePill article={card.article} />
            <Badge tone="neutral">{card.pos}</Badge>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => speakGerman(`${card.article ? card.article + ' ' : ''}${card.lemma}`)}
            aria-label={`Nghe phát âm tiếng Đức của ${card.lemma}`}
          >
            {hasSpeech ? <Volume2 className="h-4 w-4" aria-hidden="true" /> : <VolumeX className="h-4 w-4" aria-hidden="true" />}
            <span>Nghe mẫu</span>
          </Button>
        </div>

        <div className="text-center space-y-2.5 py-2">
          <div className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]" lang="de">
            {card.article && <span className="font-semibold opacity-75 mr-2">{card.article}</span>}
            {card.lemma}
          </div>
          <div className="text-sm font-mono text-[var(--text-secondary)]">{card.ipa}</div>
          {card.plural && (
            <div className="text-sm text-[var(--text-secondary)]" lang="de">
              Số nhiều: <strong className="text-[var(--text-primary)]">{card.plural}</strong>
            </div>
          )}
          {audioStatus && (
            <p className="text-xs text-[var(--brand-secondary-ink)]" role="status">
              {audioStatus}
            </p>
          )}
        </div>

        {flipped ? (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
            className="rounded-xl border border-[var(--brand-primary)]/30 bg-[var(--brand-primary-soft)]/55 p-4 sm:p-5 space-y-3"
          >
            <div>
              <div className="text-xs font-bold uppercase tracking-wide text-[var(--brand-primary-ink)]">
                Nghĩa tiếng Việt
              </div>
              <div className="text-xl font-bold text-[var(--text-primary)] mt-0.5">{card.meaningVi}</div>
              <div className="text-xs text-[var(--text-secondary)]">Tiếng Anh: {card.meaningEn}</div>
            </div>

            <div className="pt-2.5 border-t border-[var(--border-subtle)] space-y-1">
              <div className="text-sm font-semibold text-[var(--text-primary)]" lang="de">
                “{card.exampleDe}”
              </div>
              <div className="text-sm text-[var(--text-secondary)]">{card.exampleVi}</div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] pt-1">
              <span>{card.sourceLabel}</span>
              <span>{card.reviewStatus}</span>
            </div>
          </motion.div>
        ) : (
          <div className="flex justify-center">
            <Button size="lg" onClick={() => setFlipped(true)} className="w-full sm:w-auto min-w-[230px]">
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              <span>Lật thẻ xem nghĩa</span>
            </Button>
          </div>
        )}
      </motion.div>

      {/* Rating Bar */}
      {flipped && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15 }}
          className="space-y-2"
          aria-label="Đánh giá mức độ ghi nhớ"
        >
          <div className="text-xs font-semibold text-[var(--text-secondary)] text-center">
            Bạn nhớ từ này ở mức nào? (Khoảng cách ôn tập minh họa Prototype)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {RATINGS.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => handleRate(r.key)}
                className={`min-h-[56px] rounded-xl border bg-[var(--bg-surface)] px-3 py-2 text-center transition-colors cursor-pointer ${r.toneClass}`}
              >
                <div className="text-sm font-bold">{r.label}</div>
                <div className="text-[11px] opacity-85">{r.sub}</div>
              </button>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
};
