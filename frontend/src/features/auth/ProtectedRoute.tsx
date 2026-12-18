import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import {
  AccessDeniedView,
  AuthLoadingView,
  SessionExpiredView,
} from '@/features/auth/LoginPage';
import { useAuthSyncStore } from '@/store/useAuthSyncStore';

export const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { authStatus } = useAuthSyncStore();
  const location = useLocation();

  if (authStatus === 'loading') {
    return <AuthLoadingView />;
  }
  if (authStatus === 'access_denied') {
    return <AccessDeniedView />;
  }
  if (authStatus === 'session_expired') {
    return <SessionExpiredView />;
  }
  if (authStatus === 'signed_out') {
    if (import.meta.env.VITE_REQUIRE_AUTH === 'true') {
      return <Navigate to="/login" state={{ from: location.pathname }} replace />;
    }
    return <>{children}</>;
  }

  return <>{children}</>;
};
