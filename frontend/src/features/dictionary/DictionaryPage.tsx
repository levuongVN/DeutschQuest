import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  ChevronRight,
  Database,
  Download,
  Edit3,
  HardDrive,
  RefreshCw,
  Search,
  Volume2,
  XCircle,
} from 'lucide-react';
import { ArticlePill, Badge, Button } from '@/components/ui/Primitives';
import { Dialog, SheetContent } from '@/components/ui/sheet';
import {
  getStorageQuotaInfo,
  installDefaultAlphaPacks,
  type PackInstallProgress,
  type StorageQuotaInfo,
} from '@/lib/dictionaryPackLoader';
import {
  findTatoebaExamples,
  getFormsForLexeme,
  searchDictionary,
  type DictionaryDirection,
  type DictionaryEntryView,
} from '@/lib/dictionarySearch';
import {
  saveCustomWordOfflineAtomic,
  type PackFormRef,
  type PackSentencePair,
  type PublicPackRecord,
} from '@/lib/offlineDb';
import { useAuthSyncStore } from '@/store/useAuthSyncStore';
import { usePrototype } from '@/context/PrototypeContext';

const MATCH_BADGE: Record<DictionaryEntryView['matchKind'], { label: string; tone: 'mint' | 'blue' | 'fox' | 'reward' | 'neutral' }> = {
  personal: { label: 'Cá nhân', tone: 'mint' },
  exact_nfc: { label: 'Chính xác', tone: 'mint' },
  exact_casefold: { label: 'Chính xác', tone: 'blue' },
  form: { label: 'Hình thái', tone: 'reward' },
  prefix: { label: 'Tiền tố', tone: 'neutral' },
  umlaut_translit: { label: 'Chuyển tự', tone: 'fox' },
  vi_reverse: { label: 'Việt → Đức', tone: 'blue' },
  fuzzy: { label: 'Gần đúng', tone: 'neutral' },
};

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KiB`;
  return `${bytes} B`;
}

interface EntryDetailBodyProps {
  entry: DictionaryEntryView;
  direction: DictionaryDirection;
  forms: PackFormRef[];
  examples: PackSentencePair[];
  onSpeak: (text: string) => void;
  speechMessage: string;
  onSaveOverride: (meaningVi: string, notesVi: string, savedToDeck: boolean) => Promise<void>;
}

const EntryDetailBody: React.FC<EntryDetailBodyProps> = ({
  entry,
  direction,
  forms,
  examples,
  onSpeak,
  speechMessage,
  onSaveOverride,
}) => {
  const [editingOverride, setEditingOverride] = useState(false);
  const [overrideMeaning, setOverrideMeaning] = useState(entry.personalOverlay?.meaningVi ?? entry.meaningVi ?? '');
  const [overrideNotes, setOverrideNotes] = useState(entry.personalOverlay?.notesVi ?? '');
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  useEffect(() => {
    setEditingOverride(false);
    setOverrideMeaning(entry.personalOverlay?.meaningVi ?? entry.meaningVi ?? '');
    setOverrideNotes(entry.personalOverlay?.notesVi ?? '');
    setSaveNotice(null);
  }, [entry.id, entry.personalOverlay?.meaningVi, entry.personalOverlay?.notesVi, entry.meaningVi]);

  const isSaved = Boolean(entry.personalOverlay?.savedToDeck);

  const handleToggleDeck = async () => {
    setSaving(true);
    try {
      await onSaveOverride(
        entry.personalOverlay?.meaningVi || entry.meaningVi || entry.meaningEn || '(Cần bổ sung nghĩa)',
        entry.personalOverlay?.notesVi || '',
        !isSaved,
      );
      setSaveNotice(!isSaved ? 'Đã lưu vào bộ từ cá nhân (IndexedDB).' : 'Đã bỏ đánh dấu khỏi bộ thẻ.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideMeaning.trim()) return;
    setSaving(true);
    try {
      await onSaveOverride(overrideMeaning.trim(), overrideNotes.trim(), true);
      setEditingOverride(false);
      setSaveNotice('Đã lưu nghĩa cá nhân (ưu tiên hiển thị hơn gói gốc mà không sửa đổi gói gốc).');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5" data-testid="dictionary-entry-detail">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <ArticlePill article={entry.article} />
            <Badge tone="neutral">{entry.pos}</Badge>
            <Badge tone={entry.layer === 'personal' ? 'mint' : entry.layer === 'core' ? 'blue' : 'reward'}>
              {entry.layer === 'personal' ? 'Tầng 1 · Cá nhân' : entry.layer === 'core' ? 'Tầng 2 · Core' : 'Tầng 3 · Extended'}
            </Badge>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]" lang="de">
            {entry.article && <span className="opacity-75 mr-1.5">{entry.article}</span>}
            {entry.lemmaDisplay}
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--text-secondary)]">
            <span className="font-mono">
              {entry.ipa.length > 0 ? entry.ipa.join(' · ') : 'IPA chưa có trong snapshot'}
            </span>
            <button
              type="button"
              onClick={() => onSpeak(entry.lemmaNfc)}
              aria-label={`Phát âm ${entry.lemmaDisplay}`}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--brand-primary)] cursor-pointer"
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {speechMessage && <p className="text-xs text-[var(--text-muted)]">{speechMessage}</p>}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setEditingOverride((v) => !v)}
            data-testid="toggle-personal-override-btn"
          >
            <Edit3 className="h-4 w-4" aria-hidden="true" />
            <span>{entry.personalOverlay ? 'Sửa nghĩa cá nhân' : 'Thêm nghĩa cá nhân'}</span>
          </Button>
          <Button
            type="button"
            variant={isSaved ? 'secondary' : 'primary'}
            size="sm"
            disabled={saving}
            onClick={() => void handleToggleDeck()}
            data-testid="save-to-deck-btn"
          >
            {isSaved ? (
              <>
                <BookmarkCheck className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                <span>Đã lưu thẻ</span>
              </>
            ) : (
              <>
                <Bookmark className="h-4 w-4" aria-hidden="true" />
                <span>Lưu vào bộ thẻ</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {saveNotice && (
        <div role="status" className="rounded-xl border border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)] px-3.5 py-2 text-xs text-[var(--brand-primary-ink)]">
          {saveNotice}
        </div>
      )}

      {editingOverride && (
        <form
          onSubmit={(e) => void handleSubmitOverride(e)}
          className="rounded-xl border border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)]/30 p-4 space-y-3"
          data-testid="personal-override-form"
        >
          <div className="text-xs font-bold text-[var(--brand-primary-ink)]">
            Ghi đè cá nhân (Personal Overlay — không làm thay đổi gói từ điển gốc)
          </div>
          <div className="space-y-1">
            <label htmlFor="override-vi" className="block text-xs font-semibold text-[var(--text-primary)]">
              Nghĩa tiếng Việt của bạn
            </label>
            <input
              id="override-vi"
              type="text"
              required
              value={overrideMeaning}
              onChange={(e) => setOverrideMeaning(e.target.value)}
              placeholder="Ví dụ: học nghề tại Đức..."
              className="w-full min-h-[42px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="override-notes" className="block text-xs font-semibold text-[var(--text-primary)]">
              Ghi chú cách nhớ / ngữ cảnh (tùy chọn)
            </label>
            <input
              id="override-notes"
              type="text"
              value={overrideNotes}
              onChange={(e) => setOverrideNotes(e.target.value)}
              placeholder="Ví dụ: Gặp trong chương 1 Netzwerk neu..."
              className="w-full min-h-[42px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={saving} data-testid="save-personal-override-submit">
              Lưu ghi đè cá nhân
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setEditingOverride(false)}>
              Hủy
            </Button>
          </div>
        </form>
      )}

      {entry.matchedForm && (
        <div className="rounded-xl border border-[var(--brand-reward-border)] bg-[var(--brand-reward-soft)] px-3.5 py-2.5 text-xs text-[var(--brand-reward)]">
          Khớp từ dạng biến cách <strong lang="de">{entry.matchedForm.formNfc}</strong> → mục từ gốc{' '}
          <strong lang="de">{entry.lemmaDisplay}</strong> ({entry.matchedForm.features.join(', ') || 'form'}).
        </div>
      )}

      {/* Meanings & Senses */}
      <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
        <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
          Nghĩa ({direction})
        </div>

        {entry.personalOverlay && (
          <div className="rounded-xl border border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)]/50 p-3 space-y-1" data-testid="personal-overlay-banner">
            <div className="text-[11px] font-bold uppercase text-[var(--brand-primary-ink)]">
              Nghĩa cá nhân (ưu tiên cao nhất)
            </div>
            <p className="text-base font-bold text-[var(--text-primary)]">{entry.personalOverlay.meaningVi}</p>
            {entry.personalOverlay.notesVi && (
              <p className="text-xs text-[var(--text-secondary)]">Ghi chú: {entry.personalOverlay.notesVi}</p>
            )}
          </div>
        )}

        {!entry.personalOverlay && entry.meaningVi && (
          <p className="text-lg font-bold text-[var(--text-primary)] whitespace-pre-line">{entry.meaningVi}</p>
        )}

        {entry.missingViLabel && (
          <div className="rounded-xl border border-[var(--brand-fox)]/35 bg-[var(--brand-fox-soft)] px-3 py-2 text-xs text-[var(--brand-fox-ink)]">
            Chưa có nghĩa tiếng Việt trong gói Alpha này (nguồn {entry.sourceId}). Bạn có thể bấm{' '}
            <strong>Thêm nghĩa cá nhân</strong> để lưu bản dịch riêng.
          </div>
        )}

        {entry.meaningEn && (
          <p className="text-sm text-[var(--text-secondary)]">
            <strong>Tiếng Anh (S1):</strong> {entry.meaningEn}
          </p>
        )}

        {entry.meaningDe && (
          <p className="text-sm text-[var(--text-secondary)]" lang="de">
            <strong>Deutsch (S2):</strong> {entry.meaningDe}
          </p>
        )}

        {entry.senses.length > 1 && (
          <div className="pt-2 space-y-1.5">
            <div className="text-xs font-semibold text-[var(--text-secondary)]">
              Các nhóm nghĩa tách biệt ({entry.senses.length}):
            </div>
            <ol className="list-decimal pl-5 space-y-1 text-xs text-[var(--text-secondary)]">
              {entry.senses.slice(0, 6).map((s) => (
                <li key={s.senseId}>
                  {s.glosses.map((g) => `[${g.language}] ${g.text}`).join(' · ')}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>

      {/* Morphology / Forms */}
      <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
        <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
          Hình thái &amp; Dạng biến cách ({forms.length})
        </div>
        {forms.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {forms.map((f, idx) => (
              <span
                key={`${f.formNfc}-${idx}`}
                lang="de"
                title={f.features.join(', ')}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
              >
                <strong>{f.formNfc}</strong>
                {f.features.length > 0 && (
                  <span className="text-[11px] text-[var(--text-muted)] ml-1">
                    ({f.features.slice(0, 2).join(', ')})
                  </span>
                )}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[var(--text-muted)]">
            Không có bảng biến cách bổ sung trong snapshot Alpha cho mục từ này.
          </p>
        )}
      </div>

      {/* Tatoeba Bilingual Examples */}
      {examples.length > 0 && (
        <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
          <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
            Câu ví dụ song ngữ (Tatoeba · CC BY 2.0 FR)
          </div>
          <div className="space-y-2">
            {examples.map((ex) => (
              <div key={ex.pairId} className="rounded-xl bg-[var(--bg-subtle)]/70 p-3 space-y-1">
                <div className="text-sm font-semibold text-[var(--text-primary)]" lang="de">{ex.deText}</div>
                <div className="text-sm text-[var(--text-secondary)]">{ex.viText}</div>
                <div className="text-[10px] text-[var(--text-muted)]">{ex.attribution}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Provenance & License */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-secondary)] space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Nguồn:</strong> {entry.sourceId} · <strong>Giấy phép:</strong> {entry.license}
          </span>
          <Badge tone={entry.reviewStatus === 'Personal' ? 'mint' : 'reward'}>
            {entry.reviewStatus} {entry.reviewStatus === 'Imported' ? '(chỉ tra cứu, chưa duyệt chấm bài)' : ''}
          </Badge>
        </div>
        <p className="text-[11px] text-[var(--text-muted)]">{entry.attribution}</p>
      </div>
    </div>
  );
};

export const DictionaryPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [direction, setDirection] = useState<DictionaryDirection>('DE-VI');
  const [results, setResults] = useState<DictionaryEntryView[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [forms, setForms] = useState<PackFormRef[]>([]);
  const [examples, setExamples] = useState<PackSentencePair[]>([]);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const [packInstalled, setPackInstalled] = useState(false);
  const [packs, setPacks] = useState<PublicPackRecord[]>([]);
  const [metrics, setMetrics] = useState({ lexemes: 0, forms: 0, sentences: 0, elapsedMs: 0 });
  const [quota, setQuota] = useState<StorageQuotaInfo | null>(null);
  const [installProgress, setInstallProgress] = useState<PackInstallProgress | null>(null);
  const [installing, setInstalling] = useState(false);
  const [installError, setInstallError] = useState<string | null>(null);
  const [speechMessage, setSpeechMessage] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const abortRef = useRef<AbortController | null>(null);
  const autoAttemptedRef = useRef(false);
  const { profile, authStatus, triggerSync } = useAuthSyncStore();
  const { announce } = usePrototype();

  const effectiveUid = profile?.uid ?? 'guest-local';

  const runInstall = useCallback(
    async (forceReinstall = false) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setInstalling(true);
      setInstallError(null);
      try {
        await installDefaultAlphaPacks({
          signal: controller.signal,
          forceReinstall,
          onProgress: (p) => setInstallProgress(p),
        });
        setRefreshTick((t) => t + 1);
        announce('Đã nạp xong gói từ điển offline v0.1.0-alpha.');
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          setInstallError('Đã hủy tải gói từ điển. Phiên bản cũ (nếu có) vẫn được giữ nguyên.');
        } else {
          setInstallError(err instanceof Error ? err.message : 'Lỗi nạp gói từ điển.');
        }
      } finally {
        setInstalling(false);
      }
    },
    [announce],
  );

  // Run offline search whenever query / direction / pack state changes
  useEffect(() => {
    let active = true;
    void searchDictionary({ query, direction, uid: effectiveUid, limit: 30 }).then((res) => {
      if (!active) return;
      setResults(res.results);
      setPackInstalled(res.packInstalled);
      setPacks(res.packs);
      setMetrics({
        lexemes: res.totalLexemes,
        forms: res.totalForms,
        sentences: res.totalSentences,
        elapsedMs: res.elapsedMs,
      });

      if (!res.packInstalled && !autoAttemptedRef.current && typeof window !== 'undefined' && navigator.onLine !== false) {
        autoAttemptedRef.current = true;
        void runInstall(false);
      }
    });
    return () => {
      active = false;
    };
  }, [query, direction, effectiveUid, refreshTick, runInstall]);

  useEffect(() => {
    void getStorageQuotaInfo().then(setQuota);
  }, [refreshTick]);

  const selected = results.find((r) => r.id === selectedId) ?? results[0] ?? null;

  useEffect(() => {
    if (!selected) {
      setForms([]);
      setExamples([]);
      return;
    }
    let active = true;
    if (selected.lexemeId) {
      void getFormsForLexeme(selected.lexemeId).then((f) => {
        if (active) setForms(f);
      });
    } else {
      setForms([]);
    }
    void findTatoebaExamples(selected.lemmaNfc).then((ex) => {
      if (active) setExamples(ex);
    });
    return () => {
      active = false;
    };
  }, [selected]);

  const speakGerman = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeechMessage('Trình duyệt không hỗ trợ Web Speech TTS de-DE; hãy dùng phiên âm IPA.');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'de-DE';
      u.rate = 0.92;
      window.speechSynthesis.speak(u);
      setSpeechMessage(`Đang đọc phát âm de-DE: "${text}"`);
    } catch {
      setSpeechMessage('Không thể phát âm tự động; hãy xem IPA.');
    }
  };

  const handleSaveOverride = async (meaningVi: string, notesVi: string, savedToDeck: boolean) => {
    if (!selected) return;
    const wordId = selected.personalOverlay?.wordId ?? (selected.lexemeId ? `ov-${selected.lexemeId}` : `cw-${selected.lemmaNfc.toLowerCase()}`);
    await saveCustomWordOfflineAtomic(
      effectiveUid,
      {
        wordId,
        linkedLexemeId: selected.lexemeId ?? null,
        lemmaNfc: selected.lemmaNfc,
        article: selected.article,
        pos: selected.pos,
        meaningVi,
        notesVi,
        savedToDeck,
      },
      { queueSync: authStatus === 'authenticated' },
    );
    setRefreshTick((t) => t + 1);
    if (authStatus === 'authenticated' && navigator.onLine) {
      void triggerSync();
    }
  };

  const totalCompressed = packs.reduce((sum, p) => sum + p.compressedBytesTotal, 0);

  return (
    <div className="space-y-5" data-testid="dictionary-page">
      {/* Header + Offline Pack Status */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Badge tone={packInstalled ? 'mint' : 'fox'} data-testid="dictionary-pack-status-badge">
              {packInstalled ? 'Gói Alpha v0.1.0-alpha · Sẵn sàng Offline' : 'Chưa nạp gói từ điển'}
            </Badge>
            {packInstalled && (
              <span className="text-xs font-mono text-[var(--text-muted)]" data-testid="dictionary-latency">
                {metrics.elapsedMs} ms
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Từ điển Đức – Việt – Anh (Offline)
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Tra cứu 3 tầng: Cá nhân &gt; Core &gt; Extended (Wiktionary CC BY-SA 4.0 + Tatoeba CC BY 2.0 FR) trực tiếp trên IndexedDB.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {installing ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => abortRef.current?.abort()}
              data-testid="pack-cancel-btn"
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
              <span>Hủy tải</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void runInstall(packInstalled)}
              data-testid="pack-install-btn"
            >
              {packInstalled ? <RefreshCw className="h-4 w-4" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
              <span>{packInstalled ? 'Kiểm tra / Nạp lại gói' : 'Nạp gói Offline (578 KiB)'}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Pack Progress / Error Banner */}
      {installing && installProgress && (
        <div role="status" className="dq-card p-4 space-y-2" data-testid="pack-install-progress">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
            <span>{installProgress.message}</span>
            <span className="font-mono">{installProgress.percent}%</span>
          </div>
          <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--brand-primary)] transition-all"
              style={{ width: `${installProgress.percent}%` }}
            />
          </div>
        </div>
      )}

      {installError && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--brand-error)]/40 bg-[var(--brand-error-soft)] p-3.5 text-xs text-[var(--brand-error)] flex items-center justify-between gap-3"
          data-testid="pack-install-error"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{installError}</span>
          </span>
          <Button type="button" variant="secondary" size="sm" onClick={() => void runInstall(false)}>
            Thử lại
          </Button>
        </div>
      )}

      {/* Pack Metrics & Attribution Strip */}
      {packInstalled && (
        <div
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]"
          data-testid="dictionary-pack-metrics"
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <Database className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
              <span>{metrics.lexemes.toLocaleString('vi-VN')} mục từ</span>
            </span>
            <span>· {metrics.forms.toLocaleString('vi-VN')} hình thái</span>
            <span>· {metrics.sentences.toLocaleString('vi-VN')} câu Tatoeba</span>
            <span>· {formatBytes(totalCompressed)} nén</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
            {quota?.supported && (
              <span className="inline-flex items-center gap-1">
                <HardDrive className="h-3 w-3" aria-hidden="true" />
                <span>Trống {formatBytes(quota.availableBytes)}</span>
              </span>
            )}
            <span>Ghi công: Wiktionary (CC BY-SA 4.0) · Tatoeba (CC BY 2.0 FR)</span>
          </div>
        </div>
      )}

      {/* Search Bar & Direction Selector */}
      <div className="dq-card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                direction === 'VI-DE'
                  ? 'Nhập nghĩa tiếng Việt (vd: nước, học, người)...'
                  : 'Nhập từ tiếng Đức, dạng biến cách hoặc chuyển tự ae/oe/ue/ss...'
              }
              aria-label="Tìm kiếm từ điển"
              data-testid="dictionary-search-input"
              className="w-full min-h-[46px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-10 pr-4 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--brand-primary)]"
            />
          </div>

          <div className="flex gap-1.5 shrink-0" role="group" aria-label="Chiều tra cứu">
            {(['DE-VI', 'VI-DE', 'DE-EN'] as DictionaryDirection[]).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => setDirection(dir)}
                aria-pressed={direction === dir}
                data-testid={`dir-${dir}`}
                className={`min-h-[46px] rounded-xl border px-3.5 text-xs font-bold cursor-pointer transition-colors ${
                  direction === dir
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                {dir}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main 2-Column List + Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section
          aria-label="Danh sách kết quả tra cứu"
          className="lg:col-span-5 dq-card p-3 space-y-1.5 max-h-[640px] overflow-y-auto"
          data-testid="dictionary-results-list"
        >
          {results.length === 0 ? (
            <div className="p-6 text-center text-sm text-[var(--text-secondary)] space-y-2">
              <p>
                {packInstalled
                  ? `Không tìm thấy "${query}" trong gói Alpha v0.1.0-alpha.`
                  : 'Hãy nạp gói từ điển Offline ở trên để tra cứu 2.066 mục từ thật.'}
              </p>
              {packInstalled && query.trim() && (
                <p className="text-xs text-[var(--text-muted)]">
                  Lưu ý: Gói Alpha hiện dùng mẫu 1 MiB đầu của S1/S2 nên một số từ phổ biến chưa có độ phủ đầy đủ.
                </p>
              )}
            </div>
          ) : (
            results.map((entry) => {
              const isSelected = selected?.id === entry.id;
              const mb = MATCH_BADGE[entry.matchKind];
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(entry.id);
                    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                      setMobileSheetOpen(true);
                    }
                  }}
                  data-testid="dictionary-result-item"
                  className={`w-full text-left rounded-xl border p-3 transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]/50'
                      : 'border-transparent hover:bg-[var(--bg-subtle)]/70'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ArticlePill article={entry.article} compact />
                      <span className="font-bold text-sm text-[var(--text-primary)] truncate" lang="de">
                        {entry.lemmaDisplay}
                      </span>
                      <Badge tone={mb.tone}>{mb.label}</Badge>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] truncate">
                      {entry.meaningVi
                        ? entry.meaningVi
                        : entry.meaningEn
                          ? `[EN] ${entry.meaningEn}`
                          : entry.meaningDe || 'Chưa có nghĩa tiếng Việt'}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                </button>
              );
            })
          )}
        </section>

        {/* Desktop Detail Pane */}
        <section
          aria-label="Chi tiết mục từ"
          className="hidden lg:block lg:col-span-7 dq-card p-6"
        >
          {selected ? (
            <EntryDetailBody
              entry={selected}
              direction={direction}
              forms={forms}
              examples={examples}
              onSpeak={speakGerman}
              speechMessage={speechMessage}
              onSaveOverride={handleSaveOverride}
            />
          ) : (
            <div className="py-16 text-center text-sm text-[var(--text-secondary)]">
              Chọn một mục từ bên trái để xem chi tiết nghĩa, hình thái, ví dụ Tatoeba và nguồn gốc.
            </div>
          )}
        </section>
      </div>

      {/* Mobile Quick Detail Sheet */}
      <Dialog open={mobileSheetOpen && Boolean(selected)} onOpenChange={setMobileSheetOpen}>
        <SheetContent
          side="right"
          title={selected ? selected.lemmaDisplay : 'Chi tiết từ'}
          description="Chi tiết mục từ offline"
          closeLabel="Đóng chi tiết từ"
        >
          {selected && (
            <EntryDetailBody
              entry={selected}
              direction={direction}
              forms={forms}
              examples={examples}
              onSpeak={speakGerman}
              speechMessage={speechMessage}
              onSaveOverride={handleSaveOverride}
            />
          )}
        </SheetContent>
      </Dialog>
    </div>
  );
};
