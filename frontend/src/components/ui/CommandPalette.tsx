import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Compass, Home, Layers, Languages, Search, Trophy, X } from 'lucide-react';
import { usePrototype } from '@/context/PrototypeContext';
import { PROTOTYPE_LEXEMES } from '@/data/prototypeFixtures';
import { ArticlePill } from '@/components/ui/Primitives';

const QUICK_ROUTES = [
  { path: '/', label: 'Dashboard · Bảng điều khiển', icon: Home },
  { path: '/map', label: 'Learning Map · Hành trình Việt Nam → Đức', icon: Compass },
  { path: '/flashcards', label: 'Vocabulary Flashcard · Ôn thẻ từ vựng', icon: Layers },
  { path: '/dictionary', label: 'Dictionary · Tra từ điển DE–VI', icon: Search },
  { path: '/translation', label: 'Translation Practice · Luyện dịch câu', icon: Languages },
  { path: '/grammar', label: 'Grammar Detail · Ngữ pháp A1–B2', icon: BookOpen },
  { path: '/result', label: 'Lesson Result · Tổng kết bài học', icon: Trophy },
];

export const CommandPalette: React.FC = () => {
  const { commandOpen, setCommandOpen, announce } = usePrototype();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (commandOpen) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [commandOpen]);

  if (!commandOpen) return null;

  const q = query.trim().toLowerCase();
  const matchedRoutes = QUICK_ROUTES.filter((r) => !q || r.label.toLowerCase().includes(q));
  const matchedWords = PROTOTYPE_LEXEMES.filter(
    (w) =>
      !q ||
      w.lemma.toLowerCase().includes(q) ||
      w.meaningVi.toLowerCase().includes(q) ||
      w.forms.some((f) => f.toLowerCase().includes(q)),
  ).slice(0, 4);

  const go = (path: string, label: string) => {
    setCommandOpen(false);
    navigate(path);
    announce(`Đã chuyển đến ${label}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-16 sm:pt-24"
      role="dialog"
      aria-modal="true"
      aria-label="Tìm nhanh lệnh và từ vựng"
      onClick={() => setCommandOpen(false)}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
          <Search className="h-5 w-5 text-[var(--text-secondary)] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Đi tới màn hình hoặc tra nhanh từ tiếng Đức / tiếng Việt..."
            aria-label="Nhập từ khóa tìm kiếm nhanh"
            className="flex-1 bg-transparent text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandOpen(false)}
            aria-label="Đóng bảng tìm kiếm nhanh"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
          <div>
            <p className="px-2 pb-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Điều hướng 7 màn hình Prototype
            </p>
            <div className="space-y-1">
              {matchedRoutes.map((route) => {
                const Icon = route.icon;
                return (
                  <button
                    key={route.path}
                    type="button"
                    onClick={() => go(route.path, route.label)}
                    className="w-full min-h-[44px] flex items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <Icon className="h-4 w-4 text-[var(--brand-primary)] shrink-0" aria-hidden="true" />
                    <span>{route.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {matchedWords.length > 0 && (
            <div>
              <p className="px-2 pb-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Tra nhanh từ điển (Dữ liệu mẫu)
              </p>
              <div className="space-y-1">
                {matchedWords.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => go(`/dictionary?q=${encodeURIComponent(w.lemma)}`, `Từ điển: ${w.lemma}`)}
                    className="w-full min-h-[44px] flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ArticlePill article={w.article} compact />
                      <span className="font-semibold text-[var(--text-primary)]" lang="de">{w.lemma}</span>
                      <span className="text-sm text-[var(--text-secondary)] truncate">— {w.meaningVi}</span>
                    </div>
                    <span className="text-xs text-[var(--text-muted)] shrink-0">{w.cefr}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 px-4 py-2 text-xs text-[var(--text-secondary)]">
          <span>Phím tắt: Ctrl/Cmd + K mở nhanh · Esc để đóng</span>
          <span>Prototype UI</span>
        </div>
      </div>
    </div>
  );
};
