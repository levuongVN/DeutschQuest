import axios from 'axios';
import { create } from 'zustand';
import {
  deutschQuestApi,
  setColdStartListener,
  type UserProfileDto,
  type UserSettingsDto,
} from '@/lib/apiClient';
import {
  signInWithEmulatorEmail,
  signInWithGooglePopup,
  signOutFirebase,
  subscribeAuthState,
} from '@/lib/firebaseAuth';
import {
  getSyncMeta,
  getUserOfflineDb,
  saveSettingsOfflineAtomic,
  type ConflictRecord,
} from '@/lib/offlineDb';
import { resolveConflictChoice, runOfflineSync } from '@/lib/syncEngine';

export type AuthStatus = 'loading' | 'signed_out' | 'authenticated' | 'access_denied' | 'session_expired';
export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'error' | 'conflict' | 'stale_epoch';

interface AuthSyncState {
  authStatus: AuthStatus;
  authError: string | null;
  profile: UserProfileDto | null;
  settings: UserSettingsDto | null;
  syncStatus: SyncStatus;
  syncMessage: string | null;
  pendingCount: number;
  conflicts: ConflictRecord[];
  lastSyncedAtUtc: string | null;
  coldStartNotice: boolean;

  initAuthListener: () => () => void;
  loginGoogle: () => Promise<void>;
  loginEmulator: (email: string, password: string) => Promise<void>;
  refreshProfileAndLocalState: (uid: string, email: string | null, displayName: string | null) => Promise<void>;
  saveSettings: (next: UserSettingsDto) => Promise<{ savedLocally: boolean; synced: boolean }>;
  triggerSync: () => Promise<void>;
  resolveConflict: (conflictId: string, choice: 'keep_local' | 'accept_server') => Promise<void>;
  signOutSafely: () => Promise<void>;
}

export const useAuthSyncStore = create<AuthSyncState>((set, get) => ({
  authStatus: 'loading',
  authError: null,
  profile: null,
  settings: null,
  syncStatus: typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'idle',
  syncMessage: null,
  pendingCount: 0,
  conflicts: [],
  lastSyncedAtUtc: null,
  coldStartNotice: false,

  initAuthListener: () => {
    setColdStartListener((slow) => set({ coldStartNotice: slow }));

    const onOnline = () => {
      const uid = get().profile?.uid;
      if (uid && get().authStatus === 'authenticated') {
        void get().triggerSync();
      } else {
        set({ syncStatus: 'idle' });
      }
    };
    const onOffline = () => set({ syncStatus: 'offline', syncMessage: 'Đang ngoại tuyến — thay đổi sẽ lưu vào outbox cục bộ.' });

    if (typeof window !== 'undefined') {
      window.addEventListener('online', onOnline);
      window.addEventListener('offline', onOffline);
    }

    const unsubscribe = subscribeAuthState(async (user) => {
      if (!user) {
        set({
          authStatus: 'signed_out',
          profile: null,
          settings: null,
          pendingCount: 0,
          conflicts: [],
          lastSyncedAtUtc: null,
          authError: null,
        });
        return;
      }
      await get().refreshProfileAndLocalState(user.uid, user.email, user.displayName);
    });

    return () => {
      unsubscribe();
      setColdStartListener(null);
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
      }
    };
  },

  refreshProfileAndLocalState: async (uid, email, displayName) => {
    const db = getUserOfflineDb(uid);
    const cachedSettings = await db.settings.get('main');
    const pendingCount = await db.outbox.count();
    const conflicts = await db.conflicts.toArray();
    const meta = await getSyncMeta(uid);

    if (cachedSettings) {
      set({
        settings: cachedSettings,
        pendingCount,
        conflicts,
        lastSyncedAtUtc: meta.lastSyncedAtUtc,
      });
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine && cachedSettings) {
      set({
        authStatus: 'authenticated',
        profile: {
          uid,
          email,
          displayName: cachedSettings.displayName || displayName || email || 'Học viên',
          settings: cachedSettings,
          currentEpoch: meta.epoch,
          minAcceptedEpoch: meta.minAcceptedEpoch,
          serverTimeUtc: new Date().toISOString(),
        },
        syncStatus: 'offline',
      });
      return;
    }

    try {
      const me = await deutschQuestApi.getMe();
      // Only overwrite local cache with server if there are NO pending unsynced edits or conflicts!
      if (pendingCount === 0 && conflicts.length === 0) {
        await db.settings.put(me.settings);
      }
      const effectiveSettings = (await db.settings.get('main')) ?? me.settings;
      await db.syncMeta.put({
        ...meta,
        epoch: me.currentEpoch,
        minAcceptedEpoch: me.minAcceptedEpoch,
      });

      set({
        authStatus: 'authenticated',
        authError: null,
        profile: me,
        settings: effectiveSettings,
        pendingCount,
        conflicts,
        syncStatus: conflicts.length > 0 ? 'conflict' : 'idle',
      });

      if (pendingCount > 0 && (typeof navigator === 'undefined' || navigator.onLine)) {
        void get().triggerSync();
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 403) {
          set({
            authStatus: 'access_denied',
            authError: 'Tài khoản Google này chưa nằm trong danh sách UID được phép truy cập DeutschQuest.',
            profile: null,
            settings: null,
          });
          return;
        }
        if (err.response?.status === 401) {
          set({
            authStatus: 'session_expired',
            authError: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại (dữ liệu cục bộ vẫn được giữ an toàn).',
          });
          return;
        }
      }
      // Network error while offline/API unreachable: allow offline access if cached for this UID
      if (cachedSettings) {
        set({
          authStatus: 'authenticated',
          profile: {
            uid,
            email,
            displayName: cachedSettings.displayName || displayName || 'Học viên',
            settings: cachedSettings,
            currentEpoch: meta.epoch,
            minAcceptedEpoch: meta.minAcceptedEpoch,
            serverTimeUtc: new Date().toISOString(),
          },
          syncStatus: 'offline',
          syncMessage: 'Không kết nối được API — đang hiển thị bản lưu cục bộ của tài khoản này.',
        });
      } else {
        set({
          authStatus: 'signed_out',
          authError: 'Không thể kết nối máy chủ API DeutschQuest. Hãy đảm bảo backend đang chạy.',
        });
      }
    }
  },

  loginGoogle: async () => {
    set({ authStatus: 'loading', authError: null });
    try {
      await signInWithGooglePopup();
    } catch (err) {
      set({
        authStatus: 'signed_out',
        authError: err instanceof Error ? err.message : 'Đăng nhập Google không thành công.',
      });
    }
  },

  loginEmulator: async (email, password) => {
    set({ authStatus: 'loading', authError: null });
    try {
      await signInWithEmulatorEmail(email, password);
    } catch (err) {
      set({
        authStatus: 'signed_out',
        authError: err instanceof Error ? err.message : 'Đăng nhập Emulator không thành công.',
      });
    }
  },

  saveSettings: async (next) => {
    const uid = get().profile?.uid;
    if (!uid) return { savedLocally: false, synced: false };

    const { saved } = await saveSettingsOfflineAtomic(uid, next);
    const db = getUserOfflineDb(uid);
    const pendingCount = await db.outbox.count();
    set({
      settings: saved,
      pendingCount,
      syncMessage: 'Đã lưu cục bộ an toàn vào IndexedDB; đang đồng bộ...',
    });

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      set({
        syncStatus: 'offline',
        syncMessage: 'Đã lưu cục bộ (offline). Thay đổi sẽ tự động đồng bộ khi có mạng.',
      });
      return { savedLocally: true, synced: false };
    }

    await get().triggerSync();
    return { savedLocally: true, synced: get().pendingCount === 0 && get().conflicts.length === 0 };
  },

  triggerSync: async () => {
    const uid = get().profile?.uid;
    if (!uid) return;

    set({ syncStatus: 'syncing' });
    const summary = await runOfflineSync(uid);
    const db = getUserOfflineDb(uid);
    const settings = (await db.settings.get('main')) ?? get().settings;
    const conflicts = await db.conflicts.toArray();
    const meta = await getSyncMeta(uid);

    if (summary.outcome === 'unauthorized') {
      set({
        authStatus: 'session_expired',
        syncStatus: 'error',
        syncMessage: summary.message,
        pendingCount: summary.pendingRemaining,
      });
      return;
    }

    set({
      settings,
      conflicts,
      pendingCount: summary.pendingRemaining,
      lastSyncedAtUtc: meta.lastSyncedAtUtc,
      syncStatus:
        summary.outcome === 'synced'
          ? 'idle'
          : summary.outcome === 'offline'
            ? 'offline'
            : summary.outcome === 'conflict'
              ? 'conflict'
              : summary.outcome === 'stale_epoch'
                ? 'stale_epoch'
                : 'error',
      syncMessage: summary.message,
    });
  },

  resolveConflict: async (conflictId, choice) => {
    const uid = get().profile?.uid;
    if (!uid) return;
    set({ syncStatus: 'syncing' });
    const summary = await resolveConflictChoice(uid, conflictId, choice);
    const db = getUserOfflineDb(uid);
    const settings = (await db.settings.get('main')) ?? get().settings;
    const conflicts = await db.conflicts.toArray();
    const meta = await getSyncMeta(uid);

    set({
      settings,
      conflicts,
      pendingCount: summary.pendingRemaining,
      lastSyncedAtUtc: meta.lastSyncedAtUtc,
      syncStatus: conflicts.length > 0 ? 'conflict' : 'idle',
      syncMessage: summary.message,
    });
  },

  signOutSafely: async () => {
    // NEVER deletes pending outbox in DeutschQuest_User_<uid>!
    await signOutFirebase();
    set({
      authStatus: 'signed_out',
      profile: null,
      settings: null,
      pendingCount: 0,
      conflicts: [],
      lastSyncedAtUtc: null,
      syncStatus: 'idle',
      syncMessage: null,
    });
  },
}));
