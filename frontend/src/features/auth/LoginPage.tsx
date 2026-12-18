import React, { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { AlertTriangle, Clock, LogIn, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
import { FritzMascot } from '@/assets/mascot/FritzMascot';
import { Badge, Button } from '@/components/ui/Primitives';
import { USE_AUTH_EMULATOR } from '@/lib/firebaseAuth';
import { useAuthSyncStore } from '@/store/useAuthSyncStore';

const SURFACE_CARD =
  'rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-card)]';

export const AuthLoadingView: React.FC<{ message?: string }> = ({
  message = 'Đang xác minh phiên đăng nhập Firebase và tải hồ sơ...',
}) => (
  <div className="mx-auto max-w-lg py-12" role="status" aria-live="polite" data-testid="auth-loading-view">
    <div className={`${SURFACE_CARD} p-6 text-center space-y-4`}>
      <div className="mx-auto flex justify-center">
        <FritzMascot pose="idle" size={76} />
      </div>
      <h1 className="text-xl font-bold text-[var(--text-primary)]">Đang kết nối tài khoản</h1>
      <p className="text-sm text-[var(--text-secondary)]">{message}</p>
      <div className="h-2 w-48 mx-auto rounded-full bg-[var(--bg-subtle)] overflow-hidden">
        <div className="h-full w-1/2 rounded-full bg-[var(--brand-primary)] animate-pulse" />
      </div>
    </div>
  </div>
);

export const AccessDeniedView: React.FC = () => {
  const { authError, signOutSafely } = useAuthSyncStore();
  return (
    <div className="mx-auto max-w-lg py-10" role="alert" data-testid="access-denied-view">
      <div className={`${SURFACE_CARD} p-6 space-y-5 border-[var(--brand-error)]/40`}>
        <div className="flex items-start gap-4">
          <div className="rounded-2xl bg-[var(--brand-error-soft)] p-3 text-[var(--brand-error)] shrink-0">
            <ShieldAlert className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <Badge tone="error">403 · Từ chối truy cập</Badge>
            <h1 className="text-xl font-bold text-[var(--text-primary)]">Tài khoản chưa được cấp quyền</h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {authError ||
                'DeutschQuest áp dụng danh sách UID allowlist nghiêm ngặt ở backend .NET API. Tài khoản hiện tại không nằm trong danh sách được phép.'}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 p-3.5 text-xs text-[var(--text-secondary)] space-y-1">
          <p className="font-semibold text-[var(--text-primary)]">Bảo mật dữ liệu cá nhân</p>
          <p>
            Không có dữ liệu Firestore cá nhân nào được trả về cho phiên này. Hãy đăng xuất và sử dụng tài khoản nằm trong allowlist.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => void signOutSafely()} data-testid="access-denied-logout">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Đăng xuất &amp; đổi tài khoản</span>
          </Button>
        </div>
      </div>
    </div>
  );
};

export const SessionExpiredView: React.FC = () => {
  const { authError, pendingCount, signOutSafely } = useAuthSyncStore();
  return (
    <div className="mx-auto max-w-lg py-10" role="alert" data-testid="session-expired-view">
      <div className={`${SURFACE_CARD} p-6 space-y-4 border-[var(--brand-fox)]/40`}>
        <div className="flex items-start gap-3">
          <div className="rounded-2xl bg-[var(--brand-fox-soft)] p-3 text-[var(--brand-fox-ink)] shrink-0">
            <Clock className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <Badge tone="fox">401 · Phiên đăng nhập hết hạn</Badge>
            <h1 className="text-xl font-bold text-[var(--text-primary)]">Vui lòng đăng nhập lại</h1>
            <p className="text-sm text-[var(--text-secondary)]">
              {authError || 'Firebase ID token đã hết hạn và không thể tự động làm mới.'}
            </p>
          </div>
        </div>

        {pendingCount > 0 && (
          <div className="rounded-xl border border-[var(--brand-fox)]/35 bg-[var(--brand-fox-soft)] p-3 text-xs text-[var(--brand-fox-ink)] flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>{pendingCount} thay đổi cục bộ</strong> vẫn đang được giữ nguyên an toàn trong IndexedDB và sẽ đồng bộ ngay sau khi bạn đăng nhập lại.
            </span>
          </div>
        )}

        <Button variant="primary" onClick={() => void signOutSafely()} data-testid="session-expired-relogin">
          <LogIn className="h-4 w-4" aria-hidden="true" />
          <span>Quay lại màn đăng nhập</span>
        </Button>
      </div>
    </div>
  );
};

export const LoginPage: React.FC = () => {
  const { authStatus, authError, loginGoogle, loginEmulator } = useAuthSyncStore();
  const location = useLocation();
  const [email, setEmail] = useState('usera@deutschquest.local');
  const [password, setPassword] = useState('DeutschQuest123!');
  const [submitting, setSubmitting] = useState(false);

  const from = (location.state as { from?: string } | null)?.from || '/settings';

  if (authStatus === 'authenticated') {
    return <Navigate to={from} replace />;
  }
  if (authStatus === 'access_denied') {
    return <AccessDeniedView />;
  }
  if (authStatus === 'session_expired') {
    return <SessionExpiredView />;
  }
  if (authStatus === 'loading') {
    return <AuthLoadingView />;
  }

  const handleEmulatorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await loginEmulator(email.trim(), password);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl py-6 sm:py-10 space-y-6" data-testid="login-page">
      <div className={`${SURFACE_CARD} p-6 sm:p-8 space-y-6`}>
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <FritzMascot pose="happy" size={72} />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="mint">Firebase Auth</Badge>
              {USE_AUTH_EMULATOR && <Badge tone="fox">Emulator Mode (Local)</Badge>}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              Đăng nhập DeutschQuest
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Đồng bộ cài đặt cá nhân qua .NET 10 API và Firestore an toàn theo từng UID.
            </p>
          </div>
        </div>

        {authError && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--brand-error)]/40 bg-[var(--brand-error-soft)] p-3.5 text-sm text-[var(--brand-error)] flex items-start gap-2.5"
            data-testid="login-error-banner"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{authError}</span>
          </div>
        )}

        <div className="space-y-3">
          <Button
            type="button"
            variant="primary"
            className="w-full"
            onClick={() => void loginGoogle()}
            data-testid="google-signin-button"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>Đăng nhập bằng tài khoản Google</span>
          </Button>
          <p className="text-xs text-[var(--text-secondary)] text-center">
            ID token được quản lý bởi Firebase SDK và gửi dạng Bearer token tới backend API. Không lưu token tùy tiện trong localStorage.
          </p>
        </div>

        {USE_AUTH_EMULATOR && (
          <div className="pt-5 border-t border-[var(--border-subtle)] space-y-4">
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                <span>Đăng nhập Firebase Auth Emulator (Dev / Test)</span>
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Chỉ hiển thị khi bật <code className="font-mono">VITE_USE_AUTH_EMULATOR=true</code>. Tự động xác thực thật qua cổng Emulator 9099.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setEmail('usera@deutschquest.local');
                  setPassword('DeutschQuest123!');
                }}
                className="min-h-[34px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-primary)] cursor-pointer"
                data-testid="fill-user-a"
              >
                Test User A
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail('userb@deutschquest.local');
                  setPassword('DeutschQuest123!');
                }}
                className="min-h-[34px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-primary)] cursor-pointer"
                data-testid="fill-user-b"
              >
                Test User B
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail('unlisted@deutschquest.local');
                  setPassword('DeutschQuest123!');
                }}
                className="min-h-[34px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 text-xs font-semibold text-[var(--brand-error)] hover:border-[var(--brand-error)] cursor-pointer"
                data-testid="fill-unlisted-user"
              >
                Tài khoản ngoài Allowlist
              </button>
            </div>

            <form onSubmit={(e) => void handleEmulatorSubmit(e)} className="space-y-3" data-testid="emulator-login-form">
              <div className="space-y-1">
                <label htmlFor="emu-email" className="block text-xs font-semibold text-[var(--text-primary)]">
                  Email Emulator
                </label>
                <input
                  id="emu-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="emu-password" className="block text-xs font-semibold text-[var(--text-primary)]">
                  Mật khẩu (tối thiểu 6 ký tự)
                </label>
                <input
                  id="emu-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
                />
              </div>
              <Button type="submit" variant="secondary" className="w-full" disabled={submitting} data-testid="emulator-signin-submit">
                {submitting ? 'Đang xác thực...' : 'Đăng nhập qua Firebase Auth Emulator'}
              </Button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
