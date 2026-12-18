import React, { useEffect, useState } from 'react';
import { Bookmark, BookmarkCheck, Download, Search, Volume2 } from 'lucide-react';
import { ArticlePill, Badge, Button } from '@/components/ui/Primitives';
import { Dialog, SheetContent } from '@/components/ui/sheet';
import {
  searchDictionary,
  type DictionaryDirection,
  type DictionaryEntryView,
} from '@/lib/dictionarySearch';
import { installDefaultAlphaPacks } from '@/lib/dictionaryPackLoader';
import { saveCustomWordOfflineAtomic } from '@/lib/offlineDb';
import { PROTOTYPE_LEXEMES } from '@/data/prototypeFixtures';
import { useAuthSyncStore } from '@/store/useAuthSyncStore';
import { usePrototype } from '@/context/PrototypeContext';

const MATCH_LABELS: Record<DictionaryEntryView['matchKind'], string> = {
  personal: 'Cá nhân',
  exact_nfc: 'Chính xác',
  exact_casefold: 'Chính xác',
  form: 'Hình thái',
  prefix: 'Tiền tố',
  umlaut_translit: 'Chuyển tự',
  vi_reverse: 'Việt → Đức',
  fuzzy: 'Gần đúng',
};

export interface QuickLookupDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialQuery?: string;
}

export const QuickLookupDrawer: React.FC<QuickLookupDrawerProps> = ({
  open,
  onOpenChange,
  initialQuery = '',
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [direction, setDirection] = useState<DictionaryDirection>('DE-VI');
  const [results, setResults] = useState<DictionaryEntryView[]>([]);
  const [packInstalled, setPackInstalled] = useState<boolean>(false);
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [installing, setInstalling] = useState<boolean>(false);
  const [installError, setInstallError] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const { profile, authStatus } = useAuthSyncStore();
  const { announce } = usePrototype();

  const effectiveUid = profile?.uid ?? 'guest-local';

  useEffect(() => {
    if (!open) return;
    let active = true;
    void searchDictionary({ query, direction, uid: effectiveUid, limit: 15 }).then((res) => {
      if (!active) return;
      setResults(res.results);
      setPackInstalled(res.packInstalled);
      setElapsedMs(res.elapsedMs);
    });
    return () => {
      active = false;
    };
  }, [open, query, direction, effectiveUid, installing]);

  const handleInstallNow = async () => {
    setInstalling(true);
    setInstallError(null);
    try {
      await installDefaultAlphaPacks();
      announce('Đã nạp gói từ điển offline v0.1.0-alpha.');
    } catch (err) {
      setInstallError(err instanceof Error ? err.message : 'Không thể nạp gói từ điển.');
    } finally {
      setInstalling(false);
    }
  };

  const handleQuickSave = async (entry: DictionaryEntryView) => {
    const wordId = entry.lexemeId ? `ov-${entry.lexemeId}` : `cw-${entry.lemmaNfc.toLowerCase()}`;
    await saveCustomWordOfflineAtomic(
      effectiveUid,
      {
        wordId,
        linkedLexemeId: entry.lexemeId ?? null,
        lemmaNfc: entry.lemmaNfc,
        article: entry.article,
        pos: entry.pos,
        meaningVi: entry.meaningVi || entry.meaningEn || '(Chưa nhập nghĩa Việt)',
        savedToDeck: true,
      },
      { queueSync: authStatus === 'authenticated' },
    );
    setSavedIds((prev) => ({ ...prev, [entry.id]: true }));
    announce(`Đã lưu "${entry.lemmaDisplay}" vào từ cá nhân.`);
  };

  const speakGerman = (text: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'de-DE';
        window.speechSynthesis.speak(u);
      } catch {
        // Fallback silently; IPA is displayed
      }
    }
  };

  // Fallback to prototype fixtures ONLY when offline alpha pack has not been installed yet
  const qLower = query.trim().toLowerCase();
  const fallbackFixtures = !packInstalled
    ? PROTOTYPE_LEXEMES.filter(
        (w) =>
          !qLower ||
          w.lemma.toLowerCase().includes(qLower) ||
          w.meaningVi.toLowerCase().includes(qLower) ||
          w.forms.some((f) => f.toLowerCase().includes(qLower)),
      )
    : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        title="Tra từ nhanh (Offline)"
        description="Bản nháp câu dịch và gợi ý của bạn vẫn được giữ nguyên."
        closeLabel="Đóng ngăn kéo tra từ"
      >
        <div className="space-y-3" data-testid="quick-lookup-drawer">
          <div className="flex gap-1.5">
            {(['DE-VI', 'VI-DE', 'DE-EN'] as DictionaryDirection[]).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => setDirection(dir)}
                aria-pressed={direction === dir}
                className={`min-h-[36px] flex-1 rounded-lg border px-2 text-xs font-semibold cursor-pointer ${
                  direction === dir
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                {dir}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nhập từ tiếng Đức, dạng biến cách hoặc tiếng Việt..."
              aria-label="Tìm nhanh từ trong ngăn kéo"
              className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-9 pr-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--brand-primary)]"
            />
          </div>

          {!packInstalled && (
            <div className="rounded-xl border border-[var(--brand-fox)]/40 bg-[var(--brand-fox-soft)] p-3 text-xs text-[var(--brand-fox-ink)] space-y-2">
              <p>
                Chưa nạp gói từ điển Alpha (2.066 mục từ). Hiện đang hiển thị mẫu tham khảo nhanh.
              </p>
              {installError && <p className="text-[var(--brand-error)]">{installError}</p>}
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void handleInstallNow()}
                disabled={installing}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{installing ? 'Đang nạp gói...' : 'Nạp gói từ điển offline (578 KiB)'}</span>
              </Button>
            </div>
          )}

          {packInstalled && (
            <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
              <span>{results.length} kết quả từ Dexie offline</span>
              <span className="font-mono">{elapsedMs} ms</span>
            </div>
          )}

          <div className="space-y-2.5">
            {packInstalled ? (
              results.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)] py-4 text-center">
                  Không tìm thấy mục từ phù hợp trong gói Alpha hiện tại.
                </p>
              ) : (
                results.map((entry) => {
                  const isSaved = Boolean(savedIds[entry.id] || entry.personalOverlay?.savedToDeck);
                  return (
                    <div
                      key={entry.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <ArticlePill article={entry.article} compact />
                          <span className="font-bold text-sm text-[var(--text-primary)]" lang="de">
                            {entry.lemmaDisplay}
                          </span>
                          <Badge tone={entry.layer === 'personal' ? 'mint' : 'neutral'}>
                            {MATCH_LABELS[entry.matchKind]}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => speakGerman(entry.lemmaNfc)}
                            aria-label={`Phát âm ${entry.lemmaDisplay}`}
                            className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--brand-primary)] cursor-pointer"
                          >
                            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleQuickSave(entry)}
                            aria-label={`Lưu ${entry.lemmaDisplay} vào bộ thẻ`}
                            className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] cursor-pointer"
                          >
                            {isSaved ? (
                              <BookmarkCheck className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                            ) : (
                              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>

                      {entry.matchedForm && (
                        <div className="text-[11px] text-[var(--brand-secondary-ink)]">
                          Khớp hình thái: <strong lang="de">{entry.matchedForm.formNfc}</strong>{' '}
                          ({entry.matchedForm.features.slice(0, 3).join(', ')})
                        </div>
                      )}

                      {entry.meaningVi ? (
                        <p className="text-xs font-semibold text-[var(--text-primary)]">{entry.meaningVi}</p>
                      ) : (
                        <p className="text-xs text-[var(--brand-fox-ink)] italic">
                          Chưa có nghĩa tiếng Việt ({entry.meaningEn ? `EN: ${entry.meaningEn}` : 'chỉ có dữ liệu gốc'}).
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-[var(--text-muted)]">
                        <span>{entry.pos} · {entry.sourceId}</span>
                        <span>{entry.reviewStatus}</span>
                      </div>
                    </div>
                  );
                })
              )
            ) : (
              fallbackFixtures.map((w) => (
                <div
                  key={w.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-1.5"
                >
                  <div className="flex items-center gap-2">
                    <ArticlePill article={w.article} compact />
                    <span className="font-bold text-sm text-[var(--text-primary)]" lang="de">
                      {w.lemma}
                    </span>
                    <span className="text-xs font-mono text-[var(--text-muted)]">{w.ipa}</span>
                  </div>
                  <div className="text-xs font-semibold text-[var(--text-primary)]">{w.meaningVi}</div>
                  <div className="text-xs text-[var(--text-secondary)]" lang="de">{w.exampleDe}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </SheetContent>
    </Dialog>
  );
};
