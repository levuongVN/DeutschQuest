import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Headphones,
  PenTool,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui/Primitives';
import { loadA1Translations300 } from '@/lib/a1ContentBank';
import { normalizePreservingCase } from '@/lib/translationEngine';

const FALLBACK_LISTENING = [
  { id: 'ls-1', de: 'Ich heiße Minh und komme aus Vietnam.', vi: 'Tôi tên là Minh và đến từ Việt Nam.', topic: 'Tự giới thiệu' },
  { id: 'ls-2', de: 'Ich fahre mit der U-Bahn zur Arbeit.', vi: 'Tôi đi làm bằng tàu điện ngầm.', topic: 'Giao thông' },
  { id: 'ls-3', de: 'Gestern habe ich meinem Freund ein Buch geschenkt.', vi: 'Hôm qua tôi đã tặng bạn tôi một quyển sách.', topic: 'Perfekt' },
  { id: 'ls-4', de: 'Ich bewerbe mich um einen Ausbildungsplatz.', vi: 'Tôi ứng tuyển vào một vị trí học nghề.', topic: 'Ausbildung' },
];

const WRITING_PROMPTS = [
  {
    id: 'wr-1',
    title: 'Tin nhắn xin nghỉ ốm (Krankmeldung)',
    level: 'A1–A2',
    minWords: 25,
    promptVi: 'Bạn bị sốt và đau đầu hôm nay, không thể đi học/đi làm. Hãy viết tin nhắn ngắn cho thầy/quản lý: xin lỗi, nêu lý do, và báo sẽ đi khám bác sĩ.',
    rubric: ['Có lời chào lịch sự (Sehr geehrte/r ... hoặc Hallo ...)', 'Nêu rõ lý do bị ốm (Fieber / Kopfschmerzen)', 'Báo đi khám bác sĩ (zum Arzt gehen)', 'Có lời kết (Mit freundlichen Grüßen / Viele Grüße)'],
    modelDe: 'Sehr geehrte Frau Weber,\nleider bin ich heute krank und habe Fieber. Deshalb kann ich heute nicht zur Arbeit kommen. Ich gehe gleich zum Arzt und schicke Ihnen die Krankmeldung.\nMit freundlichen Grüßen\nMinh',
  },
  {
    id: 'wr-2',
    title: 'Email hỏi thuê phòng WG (Wohnungssuche)',
    level: 'A2',
    minWords: 35,
    promptVi: 'Bạn thấy tin cho thuê phòng tại Frankfurt. Hãy viết email ngắn tự giới thiệu (tên, tuổi, đang học nghề Ausbildung), hỏi tiền thuê Warmmiete và xin lịch xem phòng.',
    rubric: ['Giới thiệu bản thân ngắn gọn', 'Nêu rõ mục đích thuê phòng lâu dài', 'Hỏi thông tin Warmmiete / Besichtigungstermin', 'Động từ chia ở vị trí V2 chính xác'],
    modelDe: 'Hallo zusammen,\nich heiße Minh, bin 22 Jahre alt und beginne bald meine Ausbildung in Frankfurt. Eure Anzeige gefällt mir sehr gut. Wie hoch ist die Warmmiete? Wann kann ich das Zimmer besichtigen?\nViele Grüße\nMinh',
  },
  {
    id: 'wr-3',
    title: 'Đoạn mở đầu Thư ứng tuyển (Anschreiben Ausbildung)',
    level: 'B1–B2',
    minWords: 45,
    promptVi: 'Viết đoạn mở đầu thư xin học nghề (ví dụ ngành Pflege/Gastronomie/Mechatronik): nêu vị trí ứng tuyển, động lực chọn nghề và điểm mạnh cá nhân (zuverlässig, teamfähig).',
    rubric: ['Nêu rõ vị trí Ausbildung ứng tuyển', 'Trình bày lý do chọn ngành & nước Đức', 'Nêu 2 điểm mạnh cá nhân có dẫn chứng', 'Văn phong trang trọng (Sie)'],
    modelDe: 'Sehr geehrte Damen und Herren,\nmit großem Interesse habe ich Ihre Stellenanzeige gelesen und bewerbe mich um einen Ausbildungsplatz als Pflegefachmann. Ich arbeite sehr gern mit Menschen, bin zuverlässig und lerne schnell. In Vietnam habe ich bereits Deutsch bis B1 gelernt und freue mich auf ein Vorstellungsgespräch.\nMit freundlichen Grüßen\nMinh',
  },
];

const AUSBILDUNG_INTERVIEW_QA = [
  {
    qDe: 'Erzählen Sie bitte etwas über sich!',
    qVi: 'Hãy giới thiệu đôi nét về bản thân bạn!',
    tipVi: 'Cấu trúc 3 phần: Tên/Quê quán → Trình độ học vấn & tiếng Đức → Lý do chọn nghề Ausbildung này.',
    sampleDe: 'Ich heiße Minh, komme aus Vietnam und bin 22 Jahre alt. Ich lerne intensiv Deutsch und möchte eine Ausbildung in Deutschland machen, weil ich Praxis und Theorie verbinden möchte.',
  },
  {
    qDe: 'Warum möchten Sie genau diese Ausbildung machen?',
    qVi: 'Tại sao bạn lại chọn đúng ngành học nghề này?',
    tipVi: 'Nhấn mạnh tính thực tế, sự yêu thích công việc và cơ hội phát triển lâu dài tại Đức.',
    sampleDe: 'Dieser Beruf ist abwechslungsreich und hat eine sichere Zukunft. Ich helfe gern anderen Menschen und arbeite sehr gern im Team.',
  },
  {
    qDe: 'Was sind Ihre Stärken und Schwächen?',
    qVi: 'Điểm mạnh và điểm yếu của bạn là gì?',
    tipVi: 'Điểm mạnh: pünktlich, zuverlässig, fleißig. Điểm yếu: nêu điểm yếu thật nhưng đang cải thiện (ví dụ còn hơi hồi hộp khi nói nhanh).',
    sampleDe: 'Meine Stärken sind Pünktlichkeit, Zuverlässigkeit und Lernbereitschaft. Manchmal bin ich vor neuen Situationen etwas nervös, aber gute Vorbereitung hilft mir sehr.',
  },
];

const AUSBILDUNG_CHECKLIST = [
  'Hộ chiếu (Reisepass) còn hạn tối thiểu 12 tháng',
  'Chứng chỉ tiếng Đức B1/B2 (Goethe / TELC / ÖSD)',
  'Sơ yếu lý lịch chuẩn Đức (Tabellarischer Lebenslauf — không sai chính tả)',
  'Thư động lực (Anschreiben) viết riêng cho từng công ty',
  'Hợp đồng học nghề (Ausbildungsvertrag) đã ký 2 bên',
  'Sau khi sang Đức (trong 14 ngày): Anmeldung (đăng ký tạm trú tại Bürgeramt) → Mở Bankkonto → Kích hoạt Krankenkasse',
];

const UMLAUTS = ['ä', 'ö', 'ü', 'Ä', 'Ö', 'Ü', 'ß'] as const;

export const SkillsStudioPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'listening' | 'writing' | 'ausbildung'>('listening');

  // Listening state
  const [items, setItems] = useState(FALLBACK_LISTENING);
  const [listenIdx, setListenIdx] = useState(0);
  const [rate, setRate] = useState<0.75 | 0.9 | 1>(0.9);
  const [dictation, setDictation] = useState('');
  const [showTranscript, setShowTranscript] = useState(false);
  const [listenResult, setListenResult] = useState<'idle' | 'correct' | 'close'>('idle');
  const [audioMsg, setAudioMsg] = useState('');

  // Writing state
  const [promptIdx, setPromptIdx] = useState(0);
  const [writingText, setWritingText] = useState(() => {
    try {
      return localStorage.getItem('dq_writing_draft_wr-1') ?? '';
    } catch {
      return '';
    }
  });
  const [showModel, setShowModel] = useState(false);
  const [checkedRubric, setCheckedRubric] = useState<Record<number, boolean>>({});
  const [seconds, setSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  // Ausbildung checklist persisted locally
  const [doneChecklist, setDoneChecklist] = useState<Record<number, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem('dq_ausbildung_checklist') ?? '{}') as Record<number, boolean>;
    } catch {
      return {};
    }
  });

  useEffect(() => {
    let active = true;
    void loadA1Translations300().then((list) => {
      if (!active || list.length === 0) return;
      const deItems = list
        .filter((x) => x.direction === 'DeToVi')
        .slice(0, 40)
        .map((x) => ({
          id: x.id,
          de: x.sourcePrompt,
          vi: x.acceptedAnswers[0] ?? '',
          topic: x.topic,
        }));
      if (deItems.length > 0) setItems(deItems);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [timerRunning]);

  const currentListen = items[listenIdx] ?? items[0]!;
  const currentWriting = WRITING_PROMPTS[promptIdx] ?? WRITING_PROMPTS[0]!;
  const hasSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const speak = (text: string) => {
    if (!hasSpeech) {
      setAudioMsg('Trình duyệt hiện tại không hỗ trợ Web Speech TTS de-DE — hãy bật xem bản ghi (Transcript).');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'de-DE';
      u.rate = rate;
      window.speechSynthesis.speak(u);
      setAudioMsg(`Đang phát de-DE (${rate}x)...`);
    } catch {
      setAudioMsg('Không thể phát âm thanh tự động.');
    }
  };

  const handleCheckDictation = () => {
    if (!dictation.trim()) return;
    const ok = normalizePreservingCase(dictation) === normalizePreservingCase(currentListen.de);
    setListenResult(ok ? 'correct' : 'close');
    setShowTranscript(true);
  };

  const wordCount = writingText.trim() ? writingText.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <Badge tone="blue" className="mb-1.5">Phase 10 · Luyện Nghe, Viết &amp; Hồ sơ Ausbildung</Badge>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Phòng Luyện Kỹ năng &amp; Ausbildung
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Luyện nghe chép chính tả de-DE, luyện viết email/thư có rubric tự chấm và bộ cẩm nang phỏng vấn Ausbildung.
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Chọn kỹ năng">
          {[
            { id: 'listening' as const, label: 'Nghe & Chép', icon: Headphones },
            { id: 'writing' as const, label: 'Luyện Viết', icon: PenTool },
            { id: 'ausbildung' as const, label: 'Hồ sơ Ausbildung', icon: Briefcase },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                data-testid={`studio-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold cursor-pointer ${
                  activeTab === tab.id
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'listening' && (
        <section className="dq-card p-6 space-y-5" data-testid="listening-panel">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge tone="mint">Câu {listenIdx + 1} / {items.length} · {currentListen.topic}</Badge>
            <div className="flex items-center gap-1.5">
              {([0.75, 0.9, 1] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setRate(spd)}
                  className={`min-h-[32px] rounded-lg border px-2.5 text-xs font-bold cursor-pointer ${
                    rate === spd
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={() => speak(currentListen.de)} data-testid="listen-play-btn">
              {hasSpeech ? <Volume2 className="h-4 w-4" aria-hidden="true" /> : <VolumeX className="h-4 w-4" aria-hidden="true" />}
              <span>Nghe câu tiếng Đức</span>
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={() => setShowTranscript((s) => !s)} data-testid="listen-transcript-btn">
              {showTranscript ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              <span>{showTranscript ? 'Ẩn bản ghi' : 'Hiện bản ghi (Transcript)'}</span>
            </Button>
            {audioMsg && <span className="text-xs text-[var(--text-muted)]">{audioMsg}</span>}
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {UMLAUTS.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setDictation((d) => d + ch)}
                  className="min-h-[34px] min-w-[34px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-bold cursor-pointer"
                >
                  {ch}
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              lang="de"
              value={dictation}
              onChange={(e) => {
                setDictation(e.target.value);
                setListenResult('idle');
              }}
              placeholder="Gõ lại chính xác câu tiếng Đức bạn vừa nghe..."
              data-testid="dictation-input"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-base"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button type="button" onClick={handleCheckDictation} disabled={!dictation.trim()} data-testid="dictation-check-btn">
              Kiểm tra chính tả
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setListenIdx((i) => (i + 1) % items.length);
                setDictation('');
                setShowTranscript(false);
                setListenResult('idle');
              }}
            >
              Câu tiếp theo →
            </Button>
          </div>

          {(showTranscript || listenResult !== 'idle') && (
            <div
              role="status"
              data-testid="dictation-feedback"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-1 text-sm"
            >
              {listenResult === 'correct' && (
                <div className="font-bold text-[var(--brand-primary-ink)] flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Chính xác hoàn toàn!
                </div>
              )}
              {listenResult === 'close' && (
                <div className="font-bold text-[var(--brand-fox-ink)]">Hãy đối chiếu từng chữ với bản ghi chuẩn:</div>
              )}
              <div className="font-bold text-[var(--text-primary)]" lang="de">{currentListen.de}</div>
              <div className="text-xs text-[var(--text-secondary)]">{currentListen.vi}</div>
            </div>
          )}
        </section>
      )}

      {activeTab === 'writing' && (
        <section className="dq-card p-6 space-y-5" data-testid="writing-panel">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {WRITING_PROMPTS.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPromptIdx(i);
                    setShowModel(false);
                    setCheckedRubric({});
                    try {
                      setWritingText(localStorage.getItem(`dq_writing_draft_${p.id}`) ?? '');
                    } catch {
                      setWritingText('');
                    }
                  }}
                  className={`min-h-[36px] rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                    i === promptIdx
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                  }`}
                >
                  {p.level} · {p.title}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs font-mono">
              <Clock className="h-4 w-4 text-[var(--brand-secondary)]" aria-hidden="true" />
              <span>
                {String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}
              </span>
              <Button type="button" size="sm" variant="ghost" onClick={() => setTimerRunning((r) => !r)}>
                {timerRunning ? 'Dừng' : 'Bấm giờ'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setTimerRunning(false);
                  setSeconds(0);
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-sm text-[var(--text-primary)]">
            <strong>Đề bài:</strong> {currentWriting.promptVi}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>Bản nháp tự động lưu cục bộ (tuyệt đối không gửi thông tin nhạy cảm thật lên mạng)</span>
              <Badge tone={wordCount >= currentWriting.minWords ? 'mint' : 'neutral'}>
                {wordCount} / {currentWriting.minWords} từ tối thiểu
              </Badge>
            </div>
            <textarea
              rows={6}
              lang="de"
              value={writingText}
              onChange={(e) => {
                setWritingText(e.target.value);
                try {
                  localStorage.setItem(`dq_writing_draft_${currentWriting.id}`, e.target.value);
                } catch {
                  // ignore quota
                }
              }}
              placeholder="Viết bài tiếng Đức của bạn tại đây..."
              data-testid="writing-textarea"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3.5 text-sm leading-relaxed"
            />
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2">
            <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
              Rubric tự kiểm tra bài viết
            </div>
            {currentWriting.rubric.map((item, idx) => (
              <label key={idx} className="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(checkedRubric[idx])}
                  onChange={() => setCheckedRubric((p) => ({ ...p, [idx]: !p[idx] }))}
                />
                <span>{item}</span>
              </label>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <Button type="button" variant="secondary" size="sm" onClick={() => setShowModel((m) => !m)} data-testid="writing-model-btn">
              {showModel ? 'Ẩn bài mẫu' : 'Xem bài mẫu tham khảo'}
            </Button>
          </div>

          {showModel && (
            <pre className="whitespace-pre-wrap rounded-xl border border-[var(--brand-primary)]/35 bg-[var(--brand-primary-soft)]/40 p-4 text-sm font-sans text-[var(--text-primary)]" lang="de">
              {currentWriting.modelDe}
            </pre>
          )}
        </section>
      )}

      {activeTab === 'ausbildung' && (
        <div className="space-y-5" data-testid="ausbildung-panel">
          <section className="dq-card p-5 space-y-3">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Checklist Hồ sơ &amp; Thủ tục sang Đức học nghề Ausbildung
            </h2>
            <div className="space-y-2">
              {AUSBILDUNG_CHECKLIST.map((item, i) => (
                <label key={i} className="flex items-start gap-2.5 text-sm text-[var(--text-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(doneChecklist[i])}
                    onChange={() => {
                      const next = { ...doneChecklist, [i]: !doneChecklist[i] };
                      setDoneChecklist(next);
                      try {
                        localStorage.setItem('dq_ausbildung_checklist', JSON.stringify(next));
                      } catch {
                        // ignore
                      }
                    }}
                    className="mt-1"
                  />
                  <span className={doneChecklist[i] ? 'line-through text-[var(--text-muted)]' : ''}>{item}</span>
                </label>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Luyện phỏng vấn Vorstellungsgespräch (Câu hỏi kinh điển)
            </h2>
            {AUSBILDUNG_INTERVIEW_QA.map((qa, i) => (
              <div key={i} className="dq-card p-5 space-y-2">
                <div className="font-bold text-base text-[var(--text-primary)]" lang="de">{qa.qDe}</div>
                <div className="text-xs text-[var(--text-secondary)]">{qa.qVi}</div>
                <div className="text-xs text-[var(--brand-fox-ink)] bg-[var(--brand-fox-soft)] rounded-lg px-3 py-2">
                  <strong>Chiến lược trả lời:</strong> {qa.tipVi}
                </div>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)]" lang="de">
                  {qa.sampleDe}
                </div>
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
};
