import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { PrototypeProvider } from '@/context/PrototypeContext';
import { AppShell } from '@/components/layout/AppShell';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { LearningMapPage } from '@/features/map/LearningMapPage';
import { FlashcardPage } from '@/features/flashcards/FlashcardPage';
import { DictionaryPage } from '@/features/dictionary/DictionaryPage';
import { TranslationPage } from '@/features/translation/TranslationPage';
import { GrammarPage } from '@/features/grammar/GrammarPage';
import { LessonResultPage } from '@/features/result/LessonResultPage';
const NotebookPage = lazy(() =>
  import('@/features/notebook/NotebookPage').then((m) => ({ default: m.NotebookPage })),
);
const ContentManagerPage = lazy(() =>
  import('@/features/content/ContentManagerPage').then((m) => ({ default: m.ContentManagerPage })),
);
const MistakeBookPage = lazy(() =>
  import('@/features/mistakes/MistakeBookPage').then((m) => ({ default: m.MistakeBookPage })),
);
const AiAssistantPage = lazy(() =>
  import('@/features/ai/AiAssistantPage').then((m) => ({ default: m.AiAssistantPage })),
);
const RewardsPage = lazy(() =>
  import('@/features/rewards/RewardsPage').then((m) => ({ default: m.RewardsPage })),
);
const SkillsStudioPage = lazy(() =>
  import('@/features/studio/SkillsStudioPage').then((m) => ({ default: m.SkillsStudioPage })),
);
const ExamCenterPage = lazy(() =>
  import('@/features/exam/ExamCenterPage').then((m) => ({ default: m.ExamCenterPage })),
);
import { LoginPage } from '@/features/auth/LoginPage';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { useAuthSyncStore } from '@/store/useAuthSyncStore';

const defaultQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: 0,
    },
  },
});

export const AppRoutes: React.FC = () => (
  <Routes>
    <Route element={<AppShell />}>
      <Route path="/" element={<DashboardPage />} />
      <Route path="/map" element={<LearningMapPage />} />
      <Route path="/flashcards" element={<FlashcardPage />} />
      <Route path="/dictionary" element={<DictionaryPage />} />
      <Route path="/translation" element={<TranslationPage />} />
      <Route path="/grammar" element={<GrammarPage />} />
      <Route
        path="/notebook"
        element={
          <Suspense fallback={<div className="p-6 text-sm text-[var(--text-muted)]">Đang tải Sổ tay...</div>}>
            <NotebookPage />
          </Suspense>
        }
      />
      <Route
        path="/content"
        element={
          <Suspense fallback={<div className="p-6 text-sm text-[var(--text-muted)]">Đang tải Quản lý nội dung...</div>}>
            <ContentManagerPage />
          </Suspense>
        }
      />
      <Route
        path="/mistakes"
        element={
          <Suspense fallback={<div className="p-6 text-sm text-[var(--text-muted)]">Đang tải Sổ lỗi sai...</div>}>
            <MistakeBookPage />
          </Suspense>
        }
      />
      <Route
        path="/ai-studio"
        element={
          <Suspense fallback={<div className="p-6 text-sm text-[var(--text-muted)]">Đang tải Trợ lý AI...</div>}>
            <AiAssistantPage />
          </Suspense>
        }
      />
      <Route
        path="/rewards"
        element={
          <Suspense fallback={<div className="p-6 text-sm text-[var(--text-muted)]">Đang tải Phần thưởng...</div>}>
            <RewardsPage />
          </Suspense>
        }
      />
      <Route
        path="/studio"
        element={
          <Suspense fallback={<div className="p-6 text-sm text-[var(--text-muted)]">Đang tải Luyện Nghe · Viết · Ausbildung...</div>}>
            <SkillsStudioPage />
          </Suspense>
        }
      />
      <Route
        path="/exam"
        element={
          <Suspense fallback={<div className="p-6 text-sm text-[var(--text-muted)]">Đang tải Đánh giá & Luyện thi...</div>}>
            <ExamCenterPage />
          </Suspense>
        }
      />
      <Route path="/result" element={<LessonResultPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <SettingsPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>
  </Routes>
);

const AuthBootstrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useEffect(() => {
    const unsubscribe = useAuthSyncStore.getState().initAuthListener();
    return () => unsubscribe();
  }, []);
  return <>{children}</>;
};

export const App: React.FC = () => (
  <QueryClientProvider client={defaultQueryClient}>
    <MotionConfig reducedMotion="user">
      <PrototypeProvider>
        <AuthBootstrapper>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthBootstrapper>
      </PrototypeProvider>
    </MotionConfig>
  </QueryClientProvider>
);

export default App;
