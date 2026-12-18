import React, { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  BookOpen,
  ClipboardList,
  CloudOff,
  Compass,
  FileEdit,
  Focus,
  GraduationCap,
  Headphones,
  Home,
  Languages,
  Layers,
  Loader2,
  LogIn,
  Menu,
  Moon,
  NotebookPen,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trophy,
} from 'lucide-react';
import { usePrototype, type ViewStateMode } from '@/context/PrototypeContext';
import { useAuthSyncStore } from '@/store/useAuthSyncStore';
import { FritzMascot } from '@/assets/mascot/FritzMascot';
import { CommandPalette } from '@/components/ui/CommandPalette';
import { OfflineBanner, PrototypeStateOverlay } from '@/components/ui/Primitives';
import { Dialog, SheetContent } from '@/components/ui/sheet';
import { cn } from '@/lib/cn';

type NavItem = {
  to: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  end?: boolean;
  group: 'core' | 'skills' | 'personal';
};

const ALL_NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Tổng quan', shortLabel: 'Trang chủ', icon: Home, end: true, group: 'core' },
  { to: '/flashcards', label: 'Từ vựng & FSRS', shortLabel: 'Từ vựng', icon: Layers, group: 'core' },
  { to: '/translation', label: 'Luyện dịch', shortLabel: 'Dịch câu', icon: Languages, group: 'core' },
  { to: '/grammar', label: 'Ngữ pháp', shortLabel: 'Ngữ pháp', icon: BookOpen, group: 'core' },
  { to: '/dictionary', label: 'Từ điển DE–VI', shortLabel: 'Từ điển', icon: Search, group: 'core' },

  { to: '/studio', label: 'Nghe · Viết · Ausbildung', shortLabel: 'Kỹ năng', icon: Headphones, group: 'skills' },
  { to: '/ai-studio', label: 'Trợ lý AI & Câu', shortLabel: 'Trợ lý AI', icon: Sparkles, group: 'skills' },
  { to: '/exam', label: 'Kiểm tra & Luyện thi', shortLabel: 'Luyện thi', icon: GraduationCap, group: 'skills' },
  { to: '/map', label: 'Hành trình A1–B2', shortLabel: 'Bản đồ', icon: Compass, group: 'skills' },

  { to: '/mistakes', label: 'Sổ lỗi sai', shortLabel: 'Lỗi sai', icon: ClipboardList, group: 'personal' },
  { to: '/notebook', label: 'Sổ tay cá nhân', shortLabel: 'Sổ tay', icon: NotebookPen, group: 'personal' },
  { to: '/rewards', label: 'Phần thưởng & Fritz', shortLabel: 'Thưởng', icon: Award, group: 'personal' },
  { to: '/content', label: 'Quản lý nội dung', shortLabel: 'Nội dung', icon: FileEdit, group: 'personal' },
  { to: '/result', label: 'Tổng kết bài', shortLabel: 'Kết quả', icon: Trophy, group: 'personal' },
  { to: '/settings', label: 'Cài đặt & Sao lưu', shortLabel: 'Cài đặt', icon: Settings, group: 'personal' },
];

const NAV_GROUPS: { id: NavItem['group']; title: string }[] = [
  { id: 'core', title: 'Học hằng ngày' },
  { id: 'skills', title: 'Kỹ năng & AI' },
  { id: 'personal', title: 'Cá nhân' },
];

const MOBILE_BOTTOM_NAV = ALL_NAV_ITEMS.slice(0, 5);

const STATE_OPTIONS: { value: ViewStateMode; label: string }[] = [
  { value: 'normal', label: 'Bình thường' },
  { value: 'loading', label: 'Loading' },
  { value: 'empty', label: 'Empty' },
  { value: 'error', label: 'Error' },
  { value: 'offline', label: 'Offline' },
];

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
  const { authStatus, profile, syncStatus, pendingCount, conflicts, coldStartNotice } = useAuthSyncStore();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [stateDrawerOpen, setStateDrawerOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-[var(--brand-primary)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-[var(--brand-on-primary)]"
      >
        Chuyển thẳng tới nội dung chính
      </a>

      <div className="sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>

      <CommandPalette />

      {/* Mobile/Tablet Navigation Sheet (Radix Dialog with native focus trap & restoration) */}
      <Dialog open={drawerOpen && !focusMode} onOpenChange={setDrawerOpen}>
        <SheetContent
          side="left"
          title="DeutschQuest"
          description="Sổ tay tiếng Đức A1–B2 · Ausbildung"
          closeLabel="Đóng menu điều hướng"
        >
          <nav aria-label="Điều hướng đầy đủ" className="space-y-1">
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
                      'min-h-[44px] flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors',
                      isActive
                        ? 'bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]',
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] space-y-2">
            <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
              Trạng thái kiểm thử UI
            </div>
            <div className="flex flex-wrap gap-1.5">
              {STATE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setViewState(opt.value);
                    setDrawerOpen(false);
                  }}
                  aria-pressed={viewState === opt.value}
                  className={cn(
                    'min-h-[36px] rounded-lg border px-2.5 text-xs font-semibold cursor-pointer',
                    viewState === opt.value
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </SheetContent>
      </Dialog>

      {/* Compact Prototype State Inspector Sheet (keeps top header sleek & uncluttered) */}
      <Dialog open={stateDrawerOpen} onOpenChange={setStateDrawerOpen}>
        <SheetContent
          side="right"
          title="Chế độ xem Prototype"
          description="Kiểm tra các trạng thái giao diện (Loading, Empty, Error, Offline)"
          closeLabel="Đóng bảng chế độ xem"
        >
          <div className="space-y-4">
            <div className="space-y-2">
              {STATE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setViewState(opt.value);
                    setStateDrawerOpen(false);
                  }}
                  aria-pressed={viewState === opt.value}
                  className={cn(
                    'w-full min-h-[44px] flex items-center justify-between rounded-xl border px-3.5 py-2 text-sm font-semibold cursor-pointer transition-colors',
                    viewState === opt.value
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]',
                  )}
                >
                  <span>Trạng thái: {opt.label}</span>
                  {viewState === opt.value && <span className="text-xs">Đang bật</span>}
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 p-3.5 text-xs text-[var(--text-secondary)] leading-relaxed">
              <strong className="text-[var(--text-primary)] block mb-1">Phạm vi Prototype Phase 2</strong>
              Giao diện sử dụng dữ liệu mẫu kiểm duyệt (không phải đáp án đã duyệt chính thức), chưa kích hoạt đăng nhập Google, FSRS server hay chấm bài AI.
            </div>
          </div>
        </SheetContent>
      </Dialog>

      <div className="flex flex-1 min-w-0">
        {/* Desktop Sidebar (>= 1024px) — Sticky full-height, grouped into 3 clean sections */}
        {!focusMode && (
          <aside
            aria-label="Điều hướng chính"
            className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen lg:w-[236px] lg:shrink-0 lg:flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-3.5 overflow-y-auto"
          >
            <div className="flex items-center gap-2.5 px-2 pb-3 border-b border-[var(--border-subtle)] shrink-0">
              <FritzMascot pose="idle" size={36} decorative />
              <div className="min-w-0">
                <div className="font-bold text-[15px] tracking-tight text-[var(--text-primary)] leading-tight">
                  DeutschQuest
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] truncate">
                  A1–B2 · Ausbildung
                </div>
              </div>
            </div>

            <nav className="mt-3 flex-1 space-y-3.5">
              {NAV_GROUPS.map((group) => (
                <div key={group.id} className="space-y-0.5">
                  <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    {group.title}
                  </div>
                  {ALL_NAV_ITEMS.filter((item) => item.group === group.id).map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        className={({ isActive }) =>
                          cn(
                            'min-h-[36px] flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-[13px] font-semibold transition-colors',
                            isActive
                              ? 'bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]',
                          )
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              ))}
            </nav>

            <button
              type="button"
              onClick={() => setStateDrawerOpen(true)}
              aria-label="Mở bộ chọn trạng thái Prototype"
              className="mt-3 shrink-0 w-full flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 hover:bg-[var(--bg-subtle)] px-3 py-2 text-[11px] font-semibold text-[var(--text-secondary)] cursor-pointer transition-colors"
            >
              <span>Local · 0 VND</span>
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </aside>
        )}

        {/* Main Column */}
        <div className="flex-1 flex flex-col min-w-0">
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
                    <Menu className="h-5 w-5" aria-hidden="true" />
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
                    className="min-h-[40px] flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 px-3 text-sm text-[var(--text-secondary)] hover:border-[var(--border-strong)] cursor-pointer max-w-[260px] sm:max-w-[340px] truncate"
                  >
                    <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate hidden sm:inline">Tìm nhanh từ vựng, ngữ pháp...</span>
                    <span className="truncate sm:hidden">Tìm nhanh</span>
                    <kbd className="hidden md:inline-flex items-center rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-mono text-[var(--text-secondary)]">
                      Ctrl K
                    </kbd>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {authStatus === 'authenticated' ? (
                  <Link
                    to="/settings"
                    aria-label="Mở cài đặt tài khoản và trạng thái đồng bộ"
                    data-testid="header-account-link"
                    className={cn(
                      'min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 text-xs font-semibold transition-colors',
                      conflicts.length > 0
                        ? 'border-[var(--brand-error)] bg-[var(--brand-error-soft)] text-[var(--brand-error)]'
                        : pendingCount > 0 || syncStatus === 'offline'
                          ? 'border-[var(--brand-fox)] bg-[var(--brand-fox-soft)] text-[var(--brand-fox-ink)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]',
                    )}
                  >
                    {syncStatus === 'offline' ? (
                      <CloudOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : conflicts.length > 0 ? (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Settings className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span className="max-w-[96px] truncate hidden md:inline">
                      {profile?.displayName ?? 'Cài đặt'}
                    </span>
                    {pendingCount > 0 && (
                      <span className="rounded-full bg-[var(--brand-primary)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--brand-on-primary)]">
                        {pendingCount}
                      </span>
                    )}
                  </Link>
                ) : import.meta.env.VITE_REQUIRE_AUTH === 'true' ? (
                  <Link
                    to="/login"
                    aria-label="Đăng nhập tài khoản DeutschQuest"
                    data-testid="header-login-link"
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)] px-2.5 sm:px-3 text-xs font-semibold text-[var(--brand-primary-ink)] hover:opacity-90 transition-opacity"
                  >
                    <LogIn className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline">Đăng nhập</span>
                  </Link>
                ) : (
                  <Link
                    to="/settings"
                    aria-label="Mở cài đặt chế độ Local"
                    data-testid="header-local-link"
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--brand-primary)]/35 bg-[var(--brand-primary-soft)]/80 px-2.5 sm:px-3 text-xs font-semibold text-[var(--brand-primary-ink)] hover:opacity-90 transition-opacity"
                  >
                    <Settings className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline">Local · Không cần login</span>
                  </Link>
                )}

                {viewState !== 'normal' && (
                  <button
                    type="button"
                    onClick={() => setStateDrawerOpen(true)}
                    aria-label="Mở bộ chọn trạng thái UI"
                    className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--brand-fox)] bg-[var(--brand-fox-soft)] px-3 text-xs font-semibold text-[var(--brand-fox-ink)] cursor-pointer transition-colors"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>UI: {viewState}</span>
                  </button>
                )}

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
                  <Focus className="h-[18px] w-[18px]" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                >
                  {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" aria-hidden="true" /> : <Moon className="h-[18px] w-[18px]" aria-hidden="true" />}
                </button>
              </div>
            </div>
          </header>

          <main
            id="main-content"
            className={cn(
              'flex-1 mx-auto w-full max-w-[1120px] px-4 sm:px-6 py-5 sm:py-7',
              !focusMode && 'pb-24 lg:pb-10',
            )}
          >
            {coldStartNotice && (
              <div
                role="status"
                aria-live="polite"
                data-testid="cold-start-banner"
                className="mb-4 rounded-xl border border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)] px-4 py-2.5 text-xs text-[var(--brand-primary-ink)] flex items-center gap-2"
              >
                <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                <span>
                  Máy chủ backend Render Free đang khởi động (cold start) — có thể mất vài giây. Dữ liệu cục bộ vẫn khả dụng.
                </span>
              </div>
            )}

            {authStatus === 'authenticated' && syncStatus === 'offline' && viewState !== 'offline' && (
              <div
                role="status"
                data-testid="real-offline-banner"
                className="mb-4 rounded-xl border border-[var(--brand-fox)]/40 bg-[var(--brand-fox-soft)] px-4 py-2.5 text-xs text-[var(--brand-fox-ink)] flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2">
                  <CloudOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Đang ngoại tuyến · {pendingCount} thay đổi đang chờ trong IndexedDB outbox và sẽ tự đồng bộ khi có mạng.
                  </span>
                </span>
                <Link to="/settings" className="font-semibold underline text-[var(--brand-primary-ink)] shrink-0">
                  Xem chi tiết
                </Link>
              </div>
            )}

            {viewState === 'offline' && <OfflineBanner onDismiss={() => setViewState('normal')} />}

            {viewState === 'loading' || viewState === 'empty' || viewState === 'error' ? (
              <PrototypeStateOverlay mode={viewState} onReset={() => setViewState('normal')} />
            ) : (
              <Outlet />
            )}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation (< 1024px, fixed with pb-24 clearance so it never covers scrollable content) */}
      {!focusMode && (
        <nav
          aria-label="Điều hướng di động"
          data-testid="mobile-bottom-nav"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-xs pb-[env(safe-area-inset-bottom)]"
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
