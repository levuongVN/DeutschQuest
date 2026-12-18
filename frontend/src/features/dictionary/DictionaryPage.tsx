import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bookmark, BookmarkCheck, ChevronRight, Database, Search, Volume2 } from 'lucide-react';
import { ALPHA_PACK_METRICS, PROTOTYPE_LEXEMES, type PrototypeLexeme } from '@/data/prototypeFixtures';
import { ArticlePill, Badge, Button } from '@/components/ui/Primitives';
import { Dialog, SheetContent } from '@/components/ui/sheet';
import { usePrototype } from '@/context/PrototypeContext';

type Direction = 'DE-VI' | 'VI-DE' | 'DE-EN';

const EntryDetailBody: React.FC<{
  entry: PrototypeLexeme;
  direction: Direction;
  saved: boolean;
  onToggleSave: () => void;
  onSpeak: (text: string) => void;
}> = ({ entry, direction, saved, onToggleSave, onSpeak }) => (
  <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <ArticlePill article={entry.article} />
          <Badge tone="neutral">{entry.pos}</Badge>
          <Badge tone="blue">{entry.cefr}</Badge>
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]" lang="de">
          {entry.article && <span className="opacity-75 mr-1.5">{entry.article}</span>}
          {entry.lemma}
        </h2>
        <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
          <span className="font-mono">{entry.ipa}</span>
          <button
            type="button"
            onClick={() => onSpeak(entry.lemma)}
            aria-label={`Phát âm ${entry.lemma}`}
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--brand-primary)] cursor-pointer"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <Button variant={saved ? 'secondary' : 'primary'} size="sm" onClick={onToggleSave}>
        {saved ? (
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

    <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-4">
      <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
        Nghĩa ({direction})
      </div>
      <p className="text-lg font-bold text-[var(--text-primary)]">{entry.meaningVi}</p>
      <p className="text-sm text-[var(--text-secondary)]">Tiếng Anh: {entry.meaningEn}</p>
    </div>

    <div className="space-y-2">
      <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
        Hình thái &amp; Dạng biến cách
      </div>
      {entry.plural && (
        <p className="text-sm text-[var(--text-primary)]" lang="de">
          Số nhiều: <strong>{entry.plural}</strong>
        </p>
      )}
      {entry.conjugation && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          {Object.entries(entry.conjugation).map(([pron, form]) => (
            <div key={pron} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2">
              <span className="text-[var(--text-muted)] block">{pron}</span>
              <span className="font-bold text-[var(--text-primary)]" lang="de">{form}</span>
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5 pt-1">
        {entry.forms.map((f) => (
          <span
            key={f}
            lang="de"
            className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--text-primary)]"
          >
            {f}
          </span>
        ))}
      </div>
    </div>

    <div className="rounded-xl bg-[var(--bg-subtle)]/70 p-3.5 space-y-1">
      <div className="text-sm font-semibold text-[var(--text-primary)]" lang="de">{entry.exampleDe}</div>
      <div className="text-sm text-[var(--text-secondary)]">{entry.exampleVi}</div>
    </div>

    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-secondary)]">
      <span>Nguồn: {entry.sourceLabel}</span>
      <Badge tone="reward">{entry.reviewStatus}</Badge>
    </div>
  </div>
);

export const DictionaryPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [direction, setDirection] = useState<Direction>('DE-VI');
  const [selectedId, setSelectedId] = useState<string>(PROTOTYPE_LEXEMES[0]!.id);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const { savedWordIds, toggleSavedWord } = usePrototype();

  const q = query.trim().toLowerCase();
  const filtered = PROTOTYPE_LEXEMES.filter((entry) => {
    if (!q) return true;
    return (
      entry.lemma.toLowerCase().includes(q) ||
      entry.meaningVi.toLowerCase().includes(q) ||
      entry.meaningEn.toLowerCase().includes(q) ||
      entry.forms.some((f) => f.toLowerCase().includes(q))
    );
  });

  const activeEntry = filtered.find((e) => e.id === selectedId) ?? filtered[0] ?? null;

  const speak = (text: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'de-DE';
      window.speechSynthesis.speak(u);
    }
  };

  const handleSelectEntry = (id: string) => {
    setSelectedId(id);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileSheetOpen(true);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <Badge tone="mint" className="mb-1.5">Tra cứu 2 chiều &amp; DE–EN</Badge>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Từ điển Đức – Việt
          </h1>
        </div>

        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 self-start">
          {(['DE-VI', 'VI-DE', 'DE-EN'] as Direction[]).map((dir) => (
            <button
              key={dir}
              type="button"
              onClick={() => setDirection(dir)}
              aria-pressed={direction === dir}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                direction === dir
                  ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {dir}
            </button>
          ))}
        </div>
      </div>

      {/* Search Bar */}
      <div className="dq-card p-3 flex items-center gap-3">
        <Search className="h-5 w-5 text-[var(--text-secondary)] ml-1 shrink-0" aria-hidden="true" />
        <label htmlFor="dict-search-input" className="sr-only">
          Tìm kiếm từ vựng tiếng Đức hoặc tiếng Việt
        </label>
        <input
          id="dict-search-input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nhập từ Đức, dạng chia (vd: sprichst, Häuser) hoặc nghĩa Việt..."
          className="flex-1 min-h-[40px] bg-transparent text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />
        {query && (
          <Button variant="ghost" size="sm" onClick={() => setQuery('')}>
            Xóa
          </Button>
        )}
      </div>

      {/* Master-Detail Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section aria-label="Danh sách kết quả tra cứu" className="lg:col-span-5 space-y-2">
          {filtered.length === 0 ? (
            <div className="dq-card p-6 text-center space-y-2">
              <p className="font-semibold text-[var(--text-primary)]">
                Không tìm thấy “{query}” trong tập mẫu
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Thử tìm “Name”, “heißen”, “sprechen”, “Ausbildung”, “Haus” hoặc “Mensch”.
              </p>
              <Button variant="secondary" size="sm" onClick={() => setQuery('')}>
                Xem toàn bộ tập mẫu
              </Button>
            </div>
          ) : (
            filtered.map((item) => {
              const selected = activeEntry?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectEntry(item.id)}
                  aria-pressed={selected}
                  className={`w-full text-left dq-card p-3.5 transition-colors cursor-pointer ${
                    selected
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]/35'
                      : 'hover:bg-[var(--bg-subtle)]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <ArticlePill article={item.article} compact />
                      <span className="font-bold text-base text-[var(--text-primary)] truncate" lang="de">
                        {item.lemma}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs font-semibold text-[var(--text-muted)]">{item.cefr}</span>
                      <ChevronRight className="h-4 w-4 text-[var(--text-muted)] lg:hidden" aria-hidden="true" />
                    </div>
                  </div>
                  <div className="text-sm text-[var(--text-secondary)] mt-1 truncate">
                    {direction === 'DE-EN' ? item.meaningEn : item.meaningVi}
                  </div>
                </button>
              );
            })
          )}
        </section>

        {/* Desktop Detail Panel (also visible below list if no mobile sheet open) */}
        <section className="lg:col-span-7 space-y-4">
          {activeEntry && (
            <div className="dq-card p-5 sm:p-6">
              <EntryDetailBody
                entry={activeEntry}
                direction={direction}
                saved={savedWordIds.includes(activeEntry.id)}
                onToggleSave={() => toggleSavedWord(activeEntry.id)}
                onSpeak={speak}
              />
            </div>
          )}

          {/* Phase 1 Alpha Pack Status Card */}
          <div className="dq-card p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Database className="h-5 w-5 text-[var(--brand-primary)] mt-0.5 shrink-0" aria-hidden="true" />
              <div className="text-xs space-y-0.5">
                <div className="font-bold text-[var(--text-primary)]">
                  Gói từ điển offline ({ALPHA_PACK_METRICS.datasetVersion})
                </div>
                <div className="text-[var(--text-secondary)]">
                  Wiktionary CC BY-SA: {ALPHA_PACK_METRICS.wiktionaryLexemes.toLocaleString()} mục từ ({(ALPHA_PACK_METRICS.wiktionaryBytes / 1024).toFixed(1)} KiB) · Tatoeba CC BY: {ALPHA_PACK_METRICS.tatoebaPairs} cặp câu.
                </div>
              </div>
            </div>
            <Badge tone="mint">Nạp offline Phase 4</Badge>
          </div>
        </section>
      </div>

      {/* Mobile Quick Detail Sheet (< lg): tap any entry -> instant detail without scrolling! */}
      <Dialog open={mobileSheetOpen && Boolean(activeEntry)} onOpenChange={setMobileSheetOpen}>
        {activeEntry && (
          <SheetContent
            side="bottom"
            title={`${activeEntry.article ? activeEntry.article + ' ' : ''}${activeEntry.lemma}`}
            description="Chi tiết mục từ & hình thái"
            closeLabel="Đóng chi tiết từ"
          >
            <EntryDetailBody
              entry={activeEntry}
              direction={direction}
              saved={savedWordIds.includes(activeEntry.id)}
              onToggleSave={() => toggleSavedWord(activeEntry.id)}
              onSpeak={speak}
            />
          </SheetContent>
        )}
      </Dialog>
    </div>
  );
};
