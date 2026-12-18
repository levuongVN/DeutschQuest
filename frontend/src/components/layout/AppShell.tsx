import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  BookOpen,
  Compass,
  Focus,
  Home,
  Languages,
  Layers,
  Menu,
  Moon,
  Search,
  Sun,
  Trophy,
  X,
} from 'lucide-react';
import { usePrototype, type ViewStateMode } from '@/context/PrototypeContext';
import { FritzMascot } from '@/assets/mascot/FritzMascot';
import { CommandPalette } from '@/components/ui/CommandPalette';
import { OfflineBanner, PrototypeStateOverlay } from '@/components/ui/Primitives';
import { cn } from '@/lib/cn';

const ALL_NAV_ITEMS = [
  { to: '/', label: 'Tổng quan', shortLabel: 'Trang chủ', icon: Home, end: true },
  { to: '/map', label: 'Hành trình', shortLabel: 'Bản đồ', icon: Compass },
  { to: '/flashcards', label: 'Thẻ từ vựng', shortLabel: 'Từ vựng', icon: Layers },
  { to: '/dictionary', label: 'Từ điển DE–VI', shortLabel: 'Từ điển', icon: Search },
  { to: '/translation', label: 'Luyện dịch', shortLabel: 'Dịch câu', icon: Languages },
  { to: '/grammar', label: 'Ngữ pháp', shortLabel: 'Ngữ pháp', icon: BookOpen },
  { to: '/result', label: 'Tổng kết bài', shortLabel: 'Kết quả', icon: Trophy },
];

const MOBILE_BOTTOM_NAV = ALL_NAV_ITEMS.slice(0, 5);

export const AppShell: React.FC = () => {
  const {
    theme,
    toggleTheme,
    focusMode,
    setFocusMode,
    viewState,
    setViewState,
    setCommandOpen,
    liveAnnouncement,
  } = usePrototype();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Skip to main content for keyboard & screen reader users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-[var(--brand-primary)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-[var(--brand-on-primary)]"
      >
        Chuyển thẳng tới nội dung chính
      </a>

      {/* Aria-live region for grading, theme & state updates */}
      <div className="sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>

      <CommandPalette />

      <div className="flex flex-1 min-w-0">
        {/* Desktop Sidebar (xl/lg: >= 1024px) */}
        {!focusMode && (
          <aside
            aria-label="Điều hướng chính"
            className="hidden lg:flex lg:w-[244px] lg:shrink-0 lg:flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-4"
          >
            <div className="flex items-center gap-2.5 px-2.5 pb-4 border-b border-[var(--border-subtle)]">
              <FritzMascot pose="idle" size={40} decorative />
              <div className="min-w-0">
                <div className="font-bold text-base tracking-tight text-[var(--text-primary)] leading-tight">
                  DeutschQuest
                </div>
                <div className="text-xs text-[var(--text-secondary)] truncate">
                  Sổ tay A1–B2 · Ausbildung
                </div>
              </div>
            </div>

            <nav className="mt-4 flex-1 space-y-1">
              {ALL_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        'min-h-[44px] flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors',
                        isActive
                          ? 'bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]',
                      )
                    }
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>

            <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 p-3 text-xs space-y-1.5">
              <div className="font-semibold text-[var(--text-primary)]">
                Prototype Phase 2
              </div>
              <p className="text-[var(--text-secondary)] leading-relaxed">
                Dữ liệu hiển thị là mẫu kiểm duyệt giao diện, chưa kích hoạt Auth, AI hay FSRS server.
              </p>
            </div>
          </aside>
        )}

        {/* Tablet/Mobile Slide-Over Drawer for full 7 routes */}
        {drawerOpen && !focusMode && (
          <div
            className="fixed inset-0 z-40 lg:hidden bg-black/45"
            role="dialog"
            aria-modal="true"
            aria-label="Menu điều hướng đầy đủ"
            onClick={() => setDrawerOpen(false)}
          >
            <div
              className="h-full w-72 max-w-[85vw] bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] p-4 flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-2">
                  <FritzMascot pose="idle" size={34} decorative />
                  <span className="font-bold text-[var(--text-primary)]">DeutschQuest</span>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Đóng menu"
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="mt-3 space-y-1 flex-1">
                {ALL_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setDrawerOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          'min-h-[44px] flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold',
                          isActive
                            ? 'bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]',
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
            </div>
          </div>
        )}

        {/* Main Column */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Header */}
          <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-xs">
            <div className="mx-auto max-w-[1120px] flex items-center justify-between gap-2 px-3 sm:px-6 h-16">
              <div className="flex items-center gap-2 min-w-0">
                {!focusMode && (
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    aria-label="Mở menu điều hướng"
                    className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer shrink-0"
                  >
                    <Menu className="h-5 w-5" />
                  </button>
                )}

                {focusMode ? (
                  <button
                    type="button"
                    onClick={() => setFocusMode(false)}
                    className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)] px-3 text-sm font-semibold text-[var(--brand-primary-ink)] cursor-pointer"
                  >
                    <Focus className="h-4 w-4" aria-hidden="true" />
                    <span>Thoát Focus Mode</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCommandOpen(true)}
                    aria-label="Mở tìm kiếm nhanh Ctrl+K"
                    className="min-h-[40px] flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 px-3 text-sm text-[var(--text-secondary)] hover:border-[var(--border-strong)] cursor-pointer max-w-[260px] sm:max-w-[320px] truncate"
                  >
                    <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate hidden sm:inline">Tìm nhanh từ vựng, bài học...</span>
                    <span className="truncate sm:hidden">Tìm nhanh</span>
                    <kbd className="hidden md:inline-flex items-center rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-mono text-[var(--text-secondary)]">
                      Ctrl K
                    </kbd>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {/* Prototype State Selector (Compact) */}
                <label className="sr-only" htmlFor="proto-state-select">
                  Trạng thái giao diện mẫu
                </label>
                <select
                  id="proto-state-select"
                  value={viewState}
                  onChange={(e) => setViewState(e.target.value as ViewStateMode)}
                  className="hidden sm:inline-block min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-secondary)] cursor-pointer"
                  title="Chuyển trạng thái UI để kiểm thử"
                >
                  <option value="normal">UI: Bình thường</option>
                  <option value="loading">UI: Loading</option>
                  <option value="empty">UI: Empty</option>
                  <option value="error">UI: Error</option>
                  <option value="offline">UI: Offline</option>
                </select>

                <button
                  type="button"
                  onClick={() => setFocusMode(!focusMode)}
                  aria-label={focusMode ? 'Tắt chế độ tập trung' : 'Bật chế độ tập trung Focus Mode'}
                  aria-pressed={focusMode}
                  className={cn(
                    'min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border cursor-pointer transition-colors',
                    focusMode
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]',
                  )}
                  title="Focus Mode"
                >
                  <Focus className="h-[18px] w-[18px]" />
                </button>

                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                >
                  {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
                </button>
              </div>
            </div>
          </header>

          {/* Main Content Area */}
          <main
            id="main-content"
            className={cn(
              'flex-1 mx-auto w-full max-w-[1120px] px-4 sm:px-6 py-5 sm:py-7',
              !focusMode && 'pb-8 lg:pb-10',
            )}
          >
            {viewState === 'offline' && <OfflineBanner onDismiss={() => setViewState('normal')} />}

            {viewState === 'loading' || viewState === 'empty' || viewState === 'error' ? (
              <PrototypeStateOverlay mode={viewState} onReset={() => setViewState('normal')} />
            ) : (
              <Outlet />
            )}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation (< 1024px, sticky so it stays pinned without occluding full-page captures) */}
      {!focusMode && (
        <nav
          aria-label="Điều hướng di động"
          className="lg:hidden sticky bottom-0 inset-x-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-xs pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-5 h-16">
            {MOBILE_BOTTOM_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold px-1',
                      isActive ? 'text-[var(--brand-primary)]' : 'text-[var(--text-secondary)]',
                    )
                  }
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  <span className="truncate max-w-full">{item.shortLabel}</span>
                </NavLink>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};
