import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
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

export const AppRoutes: React.FC = () => (
  <Routes>
    <Route element={<AppShell />}>
      <Route path="/" element={<DashboardPage />} />
      <Route path="/map" element={<LearningMapPage />} />
      <Route path="/flashcards" element={<FlashcardPage />} />
      <Route path="/dictionary" element={<DictionaryPage />} />
      <Route path="/translation" element={<TranslationPage />} />
      <Route path="/grammar" element={<GrammarPage />} />
      <Route path="/result" element={<LessonResultPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>
  </Routes>
);

export const App: React.FC = () => (
  <MotionConfig reducedMotion="user">
    <PrototypeProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </PrototypeProvider>
  </MotionConfig>
);

export default App;
