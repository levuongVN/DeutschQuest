import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RotateCw, Volume2, VolumeX } from 'lucide-react';
import { PROTOTYPE_LEXEMES } from '@/data/prototypeFixtures';
import { ArticlePill, Badge, Button, ProgressBar } from '@/components/ui/Primitives';
import { usePrototype } from '@/context/PrototypeContext';

type Rating = 'Again' | 'Hard' | 'Good' | 'Easy';

const RATINGS: { key: Rating; label: string; sub: string; shortcut: string; toneClass: string }[] = [
  { key: 'Again', label: 'Học lại', sub: '1 phút (mẫu)', shortcut: '1', toneClass: 'border-[var(--brand-error)]/50 text-[var(--brand-error)] hover:bg-[var(--brand-error-soft)]' },
  { key: 'Hard', label: 'Khó', sub: '10 phút (mẫu)', shortcut: '2', toneClass: 'border-[var(--brand-fox)]/50 text-[var(--brand-fox-ink)] hover:bg-[var(--brand-fox-soft)]' },
  { key: 'Good', label: 'Tốt', sub: '1 ngày (mẫu)', shortcut: '3', toneClass: 'border-[var(--brand-primary)]/50 text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-soft)]' },
  { key: 'Easy', label: 'Rất dễ', sub: '4 ngày (mẫu)', shortcut: '4', toneClass: 'border-[var(--brand-secondary)]/50 text-[var(--brand-secondary-ink)] hover:bg-[var(--brand-secondary-soft)]' },
];

export const FlashcardPage: React.FC = () => {
  const deck = PROTOTYPE_LEXEMES.slice(0, 5);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [goodCount, setGoodCount] = useState(0);
  const [audioStatus, setAudioStatus] = useState<string>('');
  const navigate = useNavigate();
  const { setLastSession, announce } = usePrototype();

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
      setAudioStatus(`Đang đọc: "${text}" (Web Speech API)`);
    } catch {
      setAudioStatus('Không thể phát âm tự động; vui lòng xem phiên âm IPA.');
    }
  };

  const handleRate = (rating: Rating) => {
    const nextGood = rating === 'Good' || rating === 'Easy' ? goodCount + 1 : goodCount;
    announce(`Đã đánh giá thẻ ${card.lemma}: ${rating}`);

    if (index + 1 >= deck.length) {
      setLastSession({
        sourceLabel: 'Ôn thẻ từ vựng A1 (Prototype FSRS UI)',
        totalItems: deck.length,
        correctCount: nextGood,
        xpEarned: 25 + nextGood * 5,
        durationMinutes: 4,
        mistakes:
          nextGood < deck.length
            ? [
                {
                  prompt: `${card.lemma} (${card.pos})`,
                  userAnswer: `Đánh giá: ${rating}`,
                  expected: `${card.article ? card.article + ' ' : ''}${card.lemma} — ${card.meaningVi}`,
                  noteVi: 'Thẻ đánh dấu "Học lại" hoặc "Khó" sẽ được ưu tiên lặp lại ở phiên kế tiếp.',
                },
              ]
            : [],
      });
      navigate('/result');
      return;
    }

    setGoodCount(nextGood);
    setIndex((i) => i + 1);
    setFlipped(false);
    setAudioStatus('');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Badge tone="mint">Thẻ {index + 1} / {deck.length}</Badge>
            <Badge tone="neutral">{card.reviewStatus}</Badge>
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Ôn thẻ từ vựng</h1>
        </div>
        <div className="text-xs text-[var(--text-secondary)]">
          Phím tắt: <kbd className="px-1.5 py-0.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]">Space</kbd> lật thẻ · <kbd className="px-1.5 py-0.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]">1–4</kbd> đánh giá
        </div>
      </div>

      <ProgressBar value={index + (flipped ? 0.5 : 0)} max={deck.length} label="Tiến độ bộ thẻ" />

      {/* Interactive Flashcard */}
      <div className="dq-card p-6 sm:p-8 min-h-[300px] flex flex-col justify-between gap-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <ArticlePill article={card.article} />
            <Badge tone="neutral">{card.pos}</Badge>
            <Badge tone="blue">{card.cefr}</Badge>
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

        <div className="text-center space-y-3 py-3">
          <div className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]" lang="de">
            {card.article && <span className="font-semibold opacity-80 mr-2">{card.article}</span>}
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
          <div className="rounded-xl border border-[var(--brand-primary)]/30 bg-[var(--brand-primary-soft)]/60 p-4 sm:p-5 space-y-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-wide text-[var(--brand-primary-ink)]">
                Nghĩa tiếng Việt
              </div>
              <div className="text-xl font-bold text-[var(--text-primary)] mt-0.5">{card.meaningVi}</div>
              <div className="text-xs text-[var(--text-secondary)]">Tiếng Anh tham khảo: {card.meaningEn}</div>
            </div>

            <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1">
              <div className="text-sm font-semibold text-[var(--text-primary)]" lang="de">
                “{card.exampleDe}”
              </div>
              <div className="text-sm text-[var(--text-secondary)]">{card.exampleVi}</div>
            </div>

            <div className="text-[11px] text-[var(--text-muted)]">
              Nguồn: {card.sourceLabel} · Lịch FSRS thật sẽ tính phía server ở Phase 5.
            </div>
          </div>
        ) : (
          <div className="flex justify-center">
            <Button size="lg" onClick={() => setFlipped(true)} className="w-full sm:w-auto min-w-[220px]">
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              <span>Lật thẻ xem nghĩa</span>
            </Button>
          </div>
        )}
      </div>

      {/* Prototype FSRS Rating Bar */}
      {flipped && (
        <div className="space-y-2" aria-label="Đánh giá mức độ ghi nhớ">
          <div className="text-xs font-semibold text-[var(--text-secondary)] text-center">
            Bạn nhớ từ này ở mức nào? (Khoảng thời gian chỉ là nhãn prototype)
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
        </div>
      )}
    </div>
  );
};
