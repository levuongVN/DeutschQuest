import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Layers,
  Loader2,
  NotebookPen,
  ScanText,
  Search,
  Send,
  Sparkles,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui/Primitives';
import { QuickLookupDrawer } from '@/components/dictionary/QuickLookupDrawer';
import { useAuthSyncStore } from '@/store/useAuthSyncStore';
import { getUserOfflineDb, type NotebookEntryRecord, type StudyVocabRecord } from '@/lib/offlineDb';
import {
  ALL_ASSISTANT_INTENTS,
  analyzeSentenceOffline,
  CANONICAL_ANALYZER_SENTENCE,
  type AssistantIntent,
  type SentenceAnalysisResult,
  type SentenceSpan,
} from '@/lib/sentenceAnalyzer';
import { deutschQuestApi } from '@/lib/apiClient';

const VALID_GRAMMAR_IDS = ['gram_v2', 'gram_akk', 'gram_dativ', 'gram_perfekt'];

const ROLE_STYLES: Record<string, { label: string; cls: string }> = {
  Time: { label: 'Thời gian (V1)', cls: 'border-[var(--brand-purple)]/40 bg-[var(--brand-purple)]/10 text-[var(--text-primary)]' },
  VerbV2: { label: 'Động từ V2', cls: 'border-[var(--brand-error)]/40 bg-[var(--brand-error-soft)] text-[var(--brand-error)]' },
  Subject: { label: 'Chủ ngữ · Nom', cls: 'border-[var(--brand-secondary)]/45 bg-[var(--brand-secondary-soft)] text-[var(--brand-secondary-ink)]' },
  DativObject: { label: 'Tân ngữ · Dativ', cls: 'border-[var(--brand-fox)]/45 bg-[var(--brand-fox-soft)] text-[var(--brand-fox-ink)]' },
  AkkusativObject: { label: 'Tân ngữ · Akk', cls: 'border-[var(--brand-primary)]/45 bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]' },
  PartizipII: { label: 'Partizip II', cls: 'border-[var(--brand-error)]/40 bg-[var(--brand-error-soft)] text-[var(--brand-error)]' },
  Token: { label: 'Từ', cls: 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]' },
};

export const AiAssistantPage: React.FC = () => {
  const { profile } = useAuthSyncStore();
  const effectiveUid = profile?.uid ?? 'guest-local';

  const [activeTab, setActiveTab] = useState<'assistant' | 'analyzer'>('assistant');
  const [consent, setConsent] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [dictOpen, setDictOpen] = useState(false);

  // Tab 1: 10-Intent Assistant
  const [intent, setIntent] = useState<AssistantIntent>('ExplainWord');
  const [query, setQuery] = useState('');
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantResp, setAssistantResp] = useState<{
    answerVi: string;
    grammarRefs: string[];
    drafts: { draftType: string; prompt: string; suggestedAnswer: string; noteVi: string; isDraftOnly: boolean }[];
    modelUsed: string;
    fromCache: boolean;
  } | null>(null);

  // Tab 2: Sentence Analyzer
  const [sentenceInput, setSentenceInput] = useState(CANONICAL_ANALYZER_SENTENCE);
  const [analyzerLoading, setAnalyzerLoading] = useState(false);
  const [analysis, setAnalysis] = useState<SentenceAnalysisResult>(() =>
    analyzeSentenceOffline(CANONICAL_ANALYZER_SENTENCE, VALID_GRAMMAR_IDS),
  );
  const [selectedSpan, setSelectedSpan] = useState<SentenceSpan | null>(null);

  const selectedIntentMeta = ALL_ASSISTANT_INTENTS.find((i) => i.code === intent) ?? ALL_ASSISTANT_INTENTS[0]!;

  const handleAskAssistant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setAssistantLoading(true);
    setNotice(null);

    try {
      if (consent) {
        const resp = await deutschQuestApi.askAssistant({
          intent,
          userQuery: query.trim(),
          context: { activeLevel: 'A1', activeKapitelId: 'a1-1-kapitel-1' },
          validGrammarIds: VALID_GRAMMAR_IDS,
          consentGranted: true,
        });
        setAssistantResp({
          answerVi: resp.answerVi,
          grammarRefs: resp.grammarRefs,
          drafts: resp.drafts,
          modelUsed: resp.modelUsed,
          fromCache: resp.fromCache,
        });
      } else {
        throw new Error('NO_CONSENT');
      }
    } catch {
      const drafts =
        intent === 'GenerateExerciseDraft' || intent === 'GenerateTranslationDraft'
          ? [
              {
                draftType: intent === 'GenerateTranslationDraft' ? 'translation' : 'exercise',
                prompt: `[Bản nháp offline] Tự luyện với yêu cầu: "${query.trim()}"`,
                suggestedAnswer: 'Hãy tự đối chiếu bằng Từ điển offline hoặc nạp GEMINI_API_KEY.',
                noteVi: 'Bản nháp (Draft only) — không tự xuất bản.',
                isDraftOnly: true,
              },
            ]
          : [];
      setAssistantResp({
        answerVi: consent
          ? `Chưa kết nối backend hoặc chưa có GEMINI_API_KEY — đang hiển thị chế độ tham khảo offline (0 VND) cho yêu cầu "${query.trim()}". Bạn có thể mở Từ điển DE–VI hoặc Thư viện Ngữ pháp ngay bên cạnh.`
          : `Bạn chưa bật đồng ý gửi truy vấn tới Gemini API — đang chạy chế độ tham khảo offline (0 VND) cho "${query.trim()}".`,
        grammarRefs: ['gram_v2', 'gram_dativ'],
        drafts,
        modelUsed: 'offline-curated-fallback',
        fromCache: false,
      });
    } finally {
      setAssistantLoading(false);
    }
  };

  const handleAnalyzeSentence = async (useAi: boolean) => {
    if (!sentenceInput.trim()) return;
    setAnalyzerLoading(true);
    setSelectedSpan(null);
    setNotice(null);

    try {
      if (useAi && consent) {
        const resp = await deutschQuestApi.analyzeSentence({
          sentence: sentenceInput.trim(),
          validGrammarIds: VALID_GRAMMAR_IDS,
          requestAi: true,
          consentGranted: true,
        });
        setAnalysis(resp);
      } else {
        setAnalysis(analyzeSentenceOffline(sentenceInput, VALID_GRAMMAR_IDS));
      }
    } catch {
      setAnalysis({
        ...analyzeSentenceOffline(sentenceInput, VALID_GRAMMAR_IDS),
        fallbackReason: 'Backend offline hoặc chưa có GEMINI_API_KEY — đã tự động dùng bộ phân tích offline.',
      });
    } finally {
      setAnalyzerLoading(false);
    }
  };

  const handleSaveSentenceToNotebook = async () => {
    const db = getUserOfflineDb(effectiveUid);
    const nowIso = new Date().toISOString();
    const mdLines = [
      `### Phân tích câu`,
      `> **${analysis.sentence}**`,
      '',
      analysis.wordOrderSummaryVi,
      '',
      '| Cụm từ | Vai trò | Cách (Kasus) | Giải thích |',
      '|---|---|---|---|',
      ...analysis.spans.map(
        (sp) => `| ${sp.surface} | ${ROLE_STYLES[sp.role]?.label ?? sp.role} | ${sp.grammaticalCase} | ${sp.explanationVi} |`,
      ),
    ];

    const entry: NotebookEntryRecord = {
      noteId: `note-an-${crypto.randomUUID().slice(0, 8)}`,
      title: `Phân tích câu: ${analysis.sentence.slice(0, 42)}`,
      dateIso: nowIso.slice(0, 10),
      kapitelId: 'a1-2-kapitel-10',
      markdownBody: mdLines.join('\n'),
      teacherExampleDe: analysis.sentence,
      teacherExampleVi: analysis.wordOrderSummaryVi,
      tags: ['phân tích câu', 'A1-B2'],
      linkedWordIds: [],
      linkedGrammarIds: analysis.grammarRefs,
      updatedAtUtc: nowIso,
    };
    await db.notebookEntries.put(entry);
    setNotice('Đã lưu bảng phân tích câu vào Sổ tay cá nhân (/notebook)!');
  };

  const handleConvertSentenceToFlashcardDraft = async () => {
    const db = getUserOfflineDb(effectiveUid);
    const word: StudyVocabRecord = {
      wordId: `sent-draft-${crypto.randomUUID().slice(0, 8)}`,
      deckId: 'deck-personal-a1-starter',
      lemmaNfc: analysis.sentence.normalize('NFC'),
      article: null,
      pos: 'phrase',
      level: 'A1',
      meaningVi: 'Câu mẫu đã phân tích (tự điền nghĩa tiếng Việt)',
      exampleDe: analysis.sentence,
      exampleVi: analysis.wordOrderSummaryVi,
      favorite: false,
      reviewProvenance: 'Personal',
      contentVersion: 'analyzer-draft-v1',
      updatedAtUtc: new Date().toISOString(),
    };
    await db.vocabItems.put(word);
    setNotice('Đã chuyển câu thành bản nháp Flashcard cá nhân trong /flashcards!');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <Badge tone="mint" className="mb-1.5">AI Learning Studio · Gemini Free Tier + Offline Fallback</Badge>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Trợ lý AI &amp; Phân tích câu
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            10 chức năng trợ lý tiếng Đức bằng tiếng Việt và bộ phân tích cấu trúc câu tương tác (giữ 0 VND, có fallback offline).
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Chọn công cụ AI">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'assistant'}
            onClick={() => setActiveTab('assistant')}
            data-testid="ai-tab-assistant"
            className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold cursor-pointer ${
              activeTab === 'assistant'
                ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Trợ lý học tập (10 Intents)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'analyzer'}
            onClick={() => setActiveTab('analyzer')}
            data-testid="ai-tab-analyzer"
            className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold cursor-pointer ${
              activeTab === 'analyzer'
                ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            <ScanText className="h-4 w-4" aria-hidden="true" />
            <span>Phân tích câu (Analyzer)</span>
          </button>
        </div>
      </div>

      {/* Shared Privacy Consent Bar */}
      <div className="dq-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <label className="flex items-start gap-2 text-[var(--text-secondary)] cursor-pointer">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            data-testid="ai-studio-consent"
            className="mt-0.5 rounded"
          />
          <span>
            Đồng ý gửi câu hỏi tối thiểu (không gửi email/PII/toàn bộ DB) tới Gemini Free Tier. Mọi bản nháp AI đều ở trạng thái <strong>Draft only</strong>, không tự xuất bản.
          </span>
        </label>
        <Button type="button" variant="ghost" size="sm" onClick={() => setDictOpen(true)}>
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Tra từ điển</span>
        </Button>
      </div>

      {notice && (
        <div role="status" data-testid="ai-studio-notice" className="rounded-xl border border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)] px-4 py-2.5 text-sm font-medium text-[var(--brand-primary-ink)]">
          {notice}
        </div>
      )}

      {activeTab === 'assistant' ? (
        <div className="space-y-4">
          {/* 10 Intents Selector */}
          <div className="dq-card p-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
              Chọn 1 trong 10 chế độ hỗ trợ học tập
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ALL_ASSISTANT_INTENTS.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => setIntent(item.code)}
                  data-testid={`intent-${item.code}`}
                  className={`min-h-[34px] rounded-xl border px-3 text-xs font-semibold cursor-pointer ${
                    intent === item.code
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {item.labelVi}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={(e) => void handleAskAssistant(e)} className="dq-card p-5 space-y-3">
            <label htmlFor="assistant-query" className="block text-xs font-bold text-[var(--text-secondary)]">
              {selectedIntentMeta.labelVi} (ngữ cảnh tối thiểu: A1 · không gửi dữ liệu cá nhân)
            </label>
            <textarea
              id="assistant-query"
              rows={3}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={selectedIntentMeta.placeholder}
              data-testid="assistant-query-input"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)]"
            />
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={!query.trim() || assistantLoading} data-testid="assistant-submit-btn">
                {assistantLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
                <span>Gửi câu hỏi</span>
              </Button>
            </div>
          </form>

          {assistantResp && (
            <div data-testid="assistant-response-card" className="dq-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-sm text-[var(--text-primary)]">Phản hồi tư vấn</strong>
                <Badge tone="neutral">{assistantResp.modelUsed} · Advisory only</Badge>
              </div>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{assistantResp.answerVi}</p>

              {assistantResp.grammarRefs.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-xs font-semibold text-[var(--text-muted)]">Bài ngữ pháp liên quan:</span>
                  {assistantResp.grammarRefs.map((gid) => (
                    <Button key={gid} variant="secondary" size="sm" asChild>
                      <Link to={`/grammar?id=${encodeURIComponent(gid)}`}>
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{gid}</span>
                      </Link>
                    </Button>
                  ))}
                </div>
              )}

              {assistantResp.drafts.length > 0 && (
                <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                  <div className="text-xs font-bold text-[var(--brand-fox-ink)]">
                    Bản nháp gợi ý (Draft only — cần người học tự kiểm tra, không tự xuất bản)
                  </div>
                  {assistantResp.drafts.map((d, i) => (
                    <div key={i} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs space-y-1">
                      <div className="font-bold text-[var(--text-primary)]">{d.prompt}</div>
                      <div className="text-[var(--brand-primary-ink)]">Gợi ý: {d.suggestedAnswer}</div>
                      <div className="text-[var(--text-muted)]">{d.noteVi}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Sentence Analyzer Tab */
        <div className="space-y-4">
          <div className="dq-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="analyzer-sentence" className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                Nhập câu tiếng Đức để phân tích cấu trúc &amp; cách (Kasus)
              </label>
              <button
                type="button"
                onClick={() => {
                  setSentenceInput(CANONICAL_ANALYZER_SENTENCE);
                  setAnalysis(analyzeSentenceOffline(CANONICAL_ANALYZER_SENTENCE, VALID_GRAMMAR_IDS));
                  setSelectedSpan(null);
                }}
                className="text-xs font-semibold text-[var(--brand-secondary-ink)] underline cursor-pointer"
              >
                Dùng câu mẫu chuẩn Perfekt + Dativ + Akkusativ
              </button>
            </div>

            <textarea
              id="analyzer-sentence"
              rows={2}
              lang="de"
              value={sentenceInput}
              onChange={(e) => setSentenceInput(e.target.value)}
              data-testid="analyzer-sentence-input"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-base font-medium text-[var(--text-primary)]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleAnalyzeSentence(false)}
                  disabled={!sentenceInput.trim() || analyzerLoading}
                  data-testid="analyze-offline-btn"
                >
                  <ScanText className="h-4 w-4" aria-hidden="true" />
                  <span>Phân tích ngay (Offline)</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => void handleAnalyzeSentence(true)}
                  disabled={!sentenceInput.trim() || !consent || analyzerLoading}
                  data-testid="analyze-ai-btn"
                >
                  {analyzerLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
                  <span>Phân tích sâu bằng Gemini</span>
                </Button>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="secondary" onClick={() => void handleSaveSentenceToNotebook()} data-testid="save-analysis-notebook-btn">
                  <NotebookPen className="h-4 w-4" aria-hidden="true" />
                  <span>Lưu vào Sổ tay</span>
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => void handleConvertSentenceToFlashcardDraft()} data-testid="convert-analysis-flashcard-btn">
                  <Layers className="h-4 w-4" aria-hidden="true" />
                  <span>→ Bản nháp Flashcard</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Interactive Accessible Spans View */}
          <div className="dq-card p-5 space-y-4" data-testid="analyzer-spans-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[var(--text-primary)]">Cấu trúc câu tương tác</h2>
              <Badge tone="neutral">{analysis.modelUsed}</Badge>
            </div>

            <div className="flex flex-wrap gap-2" role="group" aria-label="Các thành phần câu đã phân tích">
              {analysis.spans.map((sp, i) => {
                const style = ROLE_STYLES[sp.role] ?? ROLE_STYLES.Token!;
                const isSelected = selectedSpan?.startOffset === sp.startOffset;
                return (
                  <button
                    key={`${sp.startOffset}-${i}`}
                    type="button"
                    onClick={() => setSelectedSpan(sp)}
                    data-testid={`analyzer-span-${i}`}
                    className={`rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${style.cls} ${
                      isSelected ? 'ring-2 ring-[var(--brand-primary)]' : ''
                    }`}
                  >
                    <div className="text-sm font-bold" lang="de">{sp.surface}</div>
                    <div className="text-[11px] opacity-85 font-semibold">{style.label}</div>
                  </button>
                );
              })}
            </div>

            {selectedSpan && (
              <div className="rounded-xl border border-[var(--brand-primary)]/40 bg-[var(--bg-canvas)] p-4 space-y-1.5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong lang="de">{selectedSpan.surface}</strong>{' '}
                    <span className="text-xs text-[var(--text-muted)]">(gốc: {selectedSpan.lemma})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge tone="blue">{selectedSpan.role}</Badge>
                    {selectedSpan.grammaticalCase !== 'None' && (
                      <Badge tone="fox">{selectedSpan.grammaticalCase}</Badge>
                    )}
                  </div>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">{selectedSpan.explanationVi}</p>
                {selectedSpan.linkedGrammarId && (
                  <Link
                    to={`/grammar?id=${encodeURIComponent(selectedSpan.linkedGrammarId)}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[var(--brand-secondary-ink)] underline pt-1"
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Mở bài ngữ pháp: {selectedSpan.linkedGrammarId}</span>
                  </Link>
                )}
              </div>
            )}

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-sm space-y-1">
              <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                Trật tự từ (Wortstellung)
              </div>
              <p className="text-[var(--text-primary)]">{analysis.wordOrderSummaryVi}</p>
              {analysis.uncertaintyNoteVi && (
                <p className="text-xs text-[var(--brand-fox-ink)] pt-1">{analysis.uncertaintyNoteVi}</p>
              )}
            </div>
          </div>
        </div>
      )}

      <QuickLookupDrawer open={dictOpen} onOpenChange={setDictOpen} />
    </div>
  );
};
