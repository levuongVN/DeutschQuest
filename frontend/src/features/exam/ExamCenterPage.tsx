import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Clock, GraduationCap, RotateCcw } from 'lucide-react';
import { Badge, Button, ProgressBar } from '@/components/ui/Primitives';

interface DiagnosticQuestion {
  id: string;
  level: 'A1' | 'A2' | 'B1' | 'B2';
  skill: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanationVi: string;
}

const PLACEMENT_QUESTIONS: DiagnosticQuestion[] = [
  { id: 'pl-1', level: 'A1', skill: 'Präsens', prompt: 'Er ___ (sprechen) gut Deutsch.', options: ['spricht', 'sprecht', 'spreche'], correctIndex: 0, explanationVi: 'sprechen biến âm e→i ở ngôi er → spricht.' },
  { id: 'pl-2', level: 'A1', skill: 'Artikel', prompt: 'Chọn mạo từ đúng: "___ Ausbildung"', options: ['die', 'der', 'das'], correctIndex: 0, explanationVi: 'Danh từ đuôi -ung luôn giống cái → die.' },
  { id: 'pl-3', level: 'A1', skill: 'Akkusativ', prompt: 'Ich habe ___ (der) Bruder.', options: ['einen', 'ein', 'einem'], correctIndex: 0, explanationVi: 'haben + Akkusativ (giống đực) → einen.' },
  { id: 'pl-4', level: 'A1', skill: 'Dativ', prompt: 'Ich helfe ___ (der) Freund.', options: ['dem', 'den', 'der'], correctIndex: 0, explanationVi: 'helfen đi với Dativ → dem Freund.' },
  { id: 'pl-5', level: 'A2', skill: 'Perfekt', prompt: 'Gestern ___ ich nach Berlin gefahren.', options: ['bin', 'habe', 'war'], correctIndex: 0, explanationVi: 'fahren chỉ di chuyển nên dùng trợ động từ sein → bin.' },
  { id: 'pl-6', level: 'A2', skill: 'Nebensatz', prompt: 'Ich bleibe zu Hause, weil ich krank ___.', options: ['bin', 'bist', 'sein'], correctIndex: 0, explanationVi: 'sau weil động từ chia đẩy về cuối câu → bin.' },
  { id: 'pl-7', level: 'B1', skill: 'Konjunktiv II', prompt: 'Ich ___ gern eine Ausbildung in München machen.', options: ['würde', 'werde', 'war'], correctIndex: 0, explanationVi: 'Diễn đạt mong muốn lịch sự dùng würde + Infinitiv.' },
  { id: 'pl-8', level: 'B2', skill: 'Passiv', prompt: 'Der Vertrag ___ gestern von beiden Seiten unterschrieben.', options: ['wurde', 'ist', 'hatte'], correctIndex: 0, explanationVi: 'Thể bị động quá khứ (Vorgangspassiv Präteritum) dùng wurde + Partizip II.' },
];

const EXAM_TRACKS = [
  { id: 'goethe-a1', label: 'Goethe-Zertifikat A1 (Start Deutsch 1)', durationSec: 15 * 60 },
  { id: 'telc-a2', label: 'TELC Deutsch A1–A2', durationSec: 20 * 60 },
  { id: 'osd-b1', label: 'ÖSD Zertifikat B1 (Mở rộng)', durationSec: 25 * 60 },
] as const;

export const ExamCenterPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'placement' | 'exam'>('placement');

  // Placement state
  const [plAnswers, setPlAnswers] = useState<Record<string, number>>({});
  const [plSubmitted, setPlSubmitted] = useState(false);

  // Exam state
  const [examTrack, setExamTrack] = useState<string>(EXAM_TRACKS[0].id);
  const [examRunning, setExamRunning] = useState(false);
  const [remainingSec, setRemainingSec] = useState<number>(EXAM_TRACKS[0].durationSec);
  const [examAnswers, setExamAnswers] = useState<Record<string, number>>({});
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [examHistory, setExamHistory] = useState<{ track: string; scorePct: number; dateIso: string }[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('dq_exam_history') ?? '[]') as { track: string; scorePct: number; dateIso: string }[];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (!examRunning || remainingSec <= 0) return;
    const t = setInterval(() => setRemainingSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [examRunning, remainingSec]);

  const placementCorrect = PLACEMENT_QUESTIONS.filter((q) => plAnswers[q.id] === q.correctIndex).length;
  const suggestedLevel =
    placementCorrect >= 7 ? 'B1–B2' : placementCorrect >= 5 ? 'A2' : 'A1';

  const handleSubmitExam = () => {
    setExamRunning(false);
    setExamSubmitted(true);
    const correct = PLACEMENT_QUESTIONS.filter((q) => examAnswers[q.id] === q.correctIndex).length;
    const scorePct = Math.round((correct / PLACEMENT_QUESTIONS.length) * 100);
    const next = [
      { track: EXAM_TRACKS.find((t) => t.id === examTrack)?.label ?? examTrack, scorePct, dateIso: new Date().toISOString().slice(0, 10) },
      ...examHistory.slice(0, 9),
    ];
    setExamHistory(next);
    try {
      localStorage.setItem('dq_exam_history', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <Badge tone="fox" className="mb-1.5">Phase 11 · Placement Test &amp; Prüfungstraining</Badge>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Kiểm tra Xếp lớp &amp; Luyện thi Mô phỏng
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Tự đánh giá trình độ A1–B2 và luyện đề mô phỏng bấm giờ theo cấu trúc Goethe / TELC / ÖSD (câu hỏi nguyên bản, không phải chứng chỉ CEFR chính thức).
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'placement'}
            data-testid="exam-tab-placement"
            onClick={() => setActiveTab('placement')}
            className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold cursor-pointer ${
              activeTab === 'placement'
                ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
            <span>Kiểm tra xếp lớp</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'exam'}
            data-testid="exam-tab-mock"
            onClick={() => setActiveTab('exam')}
            className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold cursor-pointer ${
              activeTab === 'exam'
                ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            <Award className="h-4 w-4" aria-hidden="true" />
            <span>Prüfungstraining</span>
          </button>
        </div>
      </div>

      {activeTab === 'placement' ? (
        <section className="dq-card p-6 space-y-5" data-testid="placement-panel">
          <ProgressBar
            value={Object.keys(plAnswers).length}
            max={PLACEMENT_QUESTIONS.length}
            label="Tiến độ kiểm tra xếp lớp"
          />

          <div className="space-y-4">
            {PLACEMENT_QUESTIONS.map((q, idx) => (
              <div key={q.id} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[var(--text-primary)]">
                    Câu {idx + 1}. {q.prompt}
                  </span>
                  <Badge tone="blue">{q.level} · {q.skill}</Badge>
                </div>
                <div className="flex flex-wrap gap-2">
                  {q.options.map((opt, oIdx) => {
                    const chosen = plAnswers[q.id] === oIdx;
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={plSubmitted}
                        onClick={() => setPlAnswers((p) => ({ ...p, [q.id]: oIdx }))}
                        className={`min-h-[38px] rounded-xl border px-3.5 text-sm font-semibold cursor-pointer ${
                          chosen
                            ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                            : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {plSubmitted && (
                  <div className="text-xs text-[var(--text-secondary)]">
                    <strong>{plAnswers[q.id] === q.correctIndex ? '✓ Đúng · ' : `✗ Đáp án đúng: ${q.options[q.correctIndex]} · `}</strong>
                    {q.explanationVi}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {!plSubmitted ? (
              <Button
                type="button"
                onClick={() => setPlSubmitted(true)}
                disabled={Object.keys(plAnswers).length === 0}
                data-testid="placement-submit-btn"
              >
                Xem kết quả gợi ý trình độ
              </Button>
            ) : (
              <div className="w-full rounded-xl border border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)]/50 p-4 flex flex-wrap items-center justify-between gap-3" data-testid="placement-result">
                <div>
                  <div className="font-bold text-base text-[var(--brand-primary-ink)]">
                    Đúng {placementCorrect}/{PLACEMENT_QUESTIONS.length} · Gợi ý bắt đầu từ trình độ {suggestedLevel}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Đây là gợi ý tự đánh giá nội bộ (không phải chứng chỉ CEFR chính thức). Bạn luôn có thể tự chọn trình độ bất kỳ.
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setPlAnswers({});
                    setPlSubmitted(false);
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Làm lại</span>
                </Button>
              </div>
            )}
          </div>
        </section>
      ) : (
        <section className="dq-card p-6 space-y-5" data-testid="mock-exam-panel">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              aria-label="Chọn kỳ thi mô phỏng"
              value={examTrack}
              onChange={(e) => {
                const found = EXAM_TRACKS.find((t) => t.id === e.target.value) ?? EXAM_TRACKS[0];
                setExamTrack(found.id);
                setRemainingSec(found.durationSec);
                setExamRunning(false);
                setExamSubmitted(false);
                setExamAnswers({});
              }}
              className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm font-semibold"
            >
              {EXAM_TRACKS.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>

            <div className="flex items-center gap-2 font-mono text-sm font-bold text-[var(--brand-fox-ink)]">
              <Clock className="h-4 w-4" aria-hidden="true" />
              <span>
                {String(Math.floor(remainingSec / 60)).padStart(2, '0')}:{String(remainingSec % 60).padStart(2, '0')}
              </span>
              {!examRunning && !examSubmitted && (
                <Button type="button" size="sm" onClick={() => setExamRunning(true)} data-testid="exam-start-btn">
                  Bắt đầu bấm giờ
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            {PLACEMENT_QUESTIONS.map((q, idx) => (
              <div key={q.id} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2">
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  {idx + 1}. {q.prompt}
                </div>
                <div className="flex flex-wrap gap-2">
                  {q.options.map((opt, oIdx) => (
                    <button
                      key={opt}
                      type="button"
                      disabled={examSubmitted}
                      onClick={() => setExamAnswers((p) => ({ ...p, [q.id]: oIdx }))}
                      className={`min-h-[36px] rounded-xl border px-3 text-xs font-semibold cursor-pointer ${
                        examAnswers[q.id] === oIdx
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                          : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <Button type="button" onClick={handleSubmitExam} disabled={examSubmitted} data-testid="exam-submit-btn">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Nộp bài thi mô phỏng</span>
          </Button>

          {examHistory.length > 0 && (
            <div className="border-t border-[var(--border-subtle)] pt-4 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                Lịch sử thi thử gần nhất (lưu cục bộ)
              </div>
              {examHistory.map((h, i) => (
                <div key={i} className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <span>{h.dateIso} · {h.track}</span>
                  <Badge tone={h.scorePct >= 60 ? 'mint' : 'fox'}>{h.scorePct}%</Badge>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
