import React, { createContext, useContext, useEffect, useState } from 'react';
import { INITIAL_DAILY_QUESTS, type DailyQuestItem } from '@/data/prototypeFixtures';

export type ThemeMode = 'light' | 'dark';
export type ViewStateMode = 'normal' | 'loading' | 'empty' | 'error' | 'offline';

export interface SessionMistake {
  id: string;
  prompt: string;
  userAnswer: string;
  expected: string;
  status: 'incorrect' | 'needs_review';
  noteVi: string;
}

export interface SessionSummary {
  sourceLabel: string;
  retryRoute: '/flashcards' | '/translation' | '/grammar';
  totalItems: number;
  correctCount: number;
  needsReviewCount: number;
  incorrectCount: number;
  xpEarned: number;
  durationMinutes: number;
  mistakes: SessionMistake[];
}

interface PrototypeContextValue {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  focusMode: boolean;
  setFocusMode: (val: boolean) => void;
  viewState: ViewStateMode;
  setViewState: (mode: ViewStateMode) => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  savedWordIds: string[];
  toggleSavedWord: (id: string) => void;
  bookmarkedGrammarIds: string[];
  toggleBookmarkedGrammar: (id: string) => void;
  quests: DailyQuestItem[];
  toggleQuest: (id: string) => void;
  lastSession: SessionSummary;
  setLastSession: (summary: SessionSummary) => void;
  liveAnnouncement: string;
  announce: (message: string) => void;
}

const DEFAULT_SESSION: SessionSummary = {
  sourceLabel: 'Phiên mẫu A1 · Tự giới thiệu',
  retryRoute: '/translation',
  totalItems: 5,
  correctCount: 4,
  needsReviewCount: 0,
  incorrectCount: 1,
  xpEarned: 45,
  durationMinutes: 6,
  mistakes: [
    {
      id: 'default_m1',
      prompt: 'Bạn có nói tiếng Đức không?',
      userAnswer: 'Sprechst du Deutsch?',
      expected: 'Sprichst du Deutsch?',
      status: 'incorrect',
      noteVi: 'Động từ "sprechen" biến âm e → i ở ngôi du (sprichst) và er/sie/es (spricht).',
    },
  ],
};

const PrototypeContext = createContext<PrototypeContextValue | null>(null);

export const PrototypeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'light';
    const params = new URLSearchParams(window.location.search);
    if (params.get('theme') === 'dark') return 'dark';
    if (params.get('theme') === 'light') return 'light';
    try {
      const stored =
        typeof window.localStorage?.getItem === 'function'
          ? window.localStorage.getItem('dq-proto-theme')
          : null;
      return stored === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [focusMode, setFocusMode] = useState(false);
  const [viewState, setViewState] = useState<ViewStateMode>('normal');
  const [commandOpen, setCommandOpen] = useState(false);
  const [savedWordIds, setSavedWordIds] = useState<string[]>(['core_a1_name', 'proto_ausbildung']);
  const [bookmarkedGrammarIds, setBookmarkedGrammarIds] = useState<string[]>(['gram_praesens']);
  const [quests, setQuests] = useState<DailyQuestItem[]>(INITIAL_DAILY_QUESTS);
  const [lastSession, setLastSession] = useState<SessionSummary>(DEFAULT_SESSION);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      if (typeof window.localStorage?.setItem === 'function') {
        window.localStorage.setItem('dq-proto-theme', theme);
      }
    } catch {
      // ignore storage restrictions
    }
  }, [theme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const setTheme = (mode: ThemeMode) => setThemeState(mode);
  const toggleTheme = () => {
    setThemeState((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      setLiveAnnouncement(next === 'dark' ? 'Đã chuyển sang chế độ tối' : 'Đã chuyển sang chế độ sáng');
      return next;
    });
  };

  const toggleSavedWord = (id: string) => {
    setSavedWordIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      setLiveAnnouncement(exists ? 'Đã bỏ lưu từ khỏi bộ thẻ' : 'Đã lưu từ vào bộ thẻ cá nhân');
      return next;
    });
  };

  const toggleBookmarkedGrammar = (id: string) => {
    setBookmarkedGrammarIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleQuest = (id: string) => {
    setQuests((prev) =>
      prev.map((q) => (q.id === id ? { ...q, completed: !q.completed } : q)),
    );
  };

  const announce = (message: string) => setLiveAnnouncement(message);

  return (
    <PrototypeContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        focusMode,
        setFocusMode,
        viewState,
        setViewState,
        commandOpen,
        setCommandOpen,
        savedWordIds,
        toggleSavedWord,
        bookmarkedGrammarIds,
        toggleBookmarkedGrammar,
        quests,
        toggleQuest,
        lastSession,
        setLastSession,
        liveAnnouncement,
        announce,
      }}
    >
      {children}
    </PrototypeContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export function usePrototype(): PrototypeContextValue {
  const ctx = useContext(PrototypeContext);
  if (!ctx) throw new Error('usePrototype must be used within PrototypeProvider');
  return ctx;
}
