import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from 'axios';
import { PrototypeProvider } from '@/context/PrototypeContext';
import { AppRoutes } from '@/App';
import {
  getUserOfflineDb,
  saveSettingsOfflineAtomic,
} from '@/lib/offlineDb';
import { runOfflineSync } from '@/lib/syncEngine';
import { useAuthSyncStore } from '@/store/useAuthSyncStore';
import { deutschQuestApi, type BackupEnvelopeDto, type UserSettingsDto } from '@/lib/apiClient';

function makeSettings(overrides: Partial<UserSettingsDto> = {}): UserSettingsDto {
  return {
    entityId: 'main',
    schemaVersion: 1,
    revision: 1,
    deleted: false,
    updatedAtUtc: '2026-12-18T10:00:00Z',
    displayName: 'Minh A',
    theme: 'light',
    learningGoal: 'Ausbildung B2',
    dailyTargetMinutes: 25,
    animationsEnabled: true,
    audioEnabled: true,
    uiLanguage: 'vi',
    curriculum: {
      track: 'Netzwerk neu A1-B1 + B2/Ausbildung',
      editionVerified: false,
      activeLevel: 'A1',
      activeTopicId: 'a1-kapitel-1',
    },
    ...overrides,
  };
}

function renderProtected(route: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <PrototypeProvider>
        <MemoryRouter initialEntries={[route]}>
          <AppRoutes />
        </MemoryRouter>
      </PrototypeProvider>
    </QueryClientProvider>,
  );
}

describe('DeutschQuest Phase 3 — Offline Sync, Account Isolation, Conflict & Backup UI (Unit / Test-Double)', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    await getUserOfflineDb('uid-test-a').delete();
    await getUserOfflineDb('uid-test-b').delete();
    await getUserOfflineDb('uid-test-a').open();
    await getUserOfflineDb('uid-test-b').open();
  });

  it('saves offline atomically, retries lost ACK with identical operationId, and clears outbox after ACK', async () => {
    const uid = 'uid-test-a';
    const { operation } = await saveSettingsOfflineAtomic(
      uid,
      makeSettings({ displayName: 'Offline Edited', dailyTargetMinutes: 40 }),
      'op-fixed-123',
    );
    expect(operation.operationId).toBe('op-fixed-123');
    expect(await getUserOfflineDb(uid).outbox.count()).toBe(1);

    // Offline attempt preserves outbox
    const offlineSummary = await runOfflineSync(uid, { isOnlineFn: () => false });
    expect(offlineSummary.outcome).toBe('offline');
    expect(offlineSummary.pendingRemaining).toBe(1);

    // Simulate network drop (lost ACK) on first push, then DuplicateReplay ACK on retry
    const seenOperationIds: string[] = [];
    let pushAttempt = 0;
    const mockClient = axios.create();
    mockClient.post = vi.fn(async (_url: string, body: { operations: { operationId: string }[] }) => {
      pushAttempt++;
      seenOperationIds.push(body.operations[0]!.operationId);
      if (pushAttempt === 1) {
        throw new Error('Network lost before ACK');
      }
      return {
        data: {
          currentEpoch: 1,
          minAcceptedEpoch: 1,
          serverTimeUtc: '2026-12-18T10:05:00Z',
          results: [{ operationId: 'op-fixed-123', status: 'DuplicateReplay', revision: 2, changeId: 'chg-1' }],
        },
      };
    }) as unknown as typeof mockClient.post;
    mockClient.get = vi.fn(async () => ({
      data: {
        currentEpoch: 1,
        minAcceptedEpoch: 1,
        serverTimeUtc: '2026-12-18T10:05:01Z',
        changes: [],
        nextCursor: null,
        hasMore: false,
      },
    })) as unknown as typeof mockClient.get;

    const synced = await runOfflineSync(uid, {
      client: mockClient,
      maxRetries: 2,
      sleepFn: async () => {},
      isOnlineFn: () => true,
    });

    expect(synced.outcome).toBe('synced');
    expect(synced.duplicateReplayCount).toBe(1);
    expect(synced.pendingRemaining).toBe(0);
    // Retried with EXACT same immutable operationId!
    expect(seenOperationIds).toEqual(['op-fixed-123', 'op-fixed-123']);
    expect(await getUserOfflineDb(uid).outbox.count()).toBe(0);
  });

  it('isolates IndexedDB between User A and User B and warns on logout while preserving pending outbox', async () => {
    const user = userEvent.setup();
    await saveSettingsOfflineAtomic('uid-test-a', makeSettings({ displayName: 'Secret User A' }), 'op-a-pending');
    await saveSettingsOfflineAtomic('uid-test-b', makeSettings({ displayName: 'Clean User B' }), 'op-b-pending');

    // Verify Dexie namespaces never cross-pollinate
    const aSettings = await getUserOfflineDb('uid-test-a').settings.get('main');
    const bSettings = await getUserOfflineDb('uid-test-b').settings.get('main');
    expect(aSettings?.displayName).toBe('Secret User A');
    expect(bSettings?.displayName).toBe('Clean User B');

    // Mount SettingsPage for User A with 1 pending outbox change -> click Logout -> warning appears!
    vi.spyOn(deutschQuestApi, 'getRetentionStatus').mockResolvedValue({
      currentEpoch: 1,
      minAcceptedEpoch: 1,
      compactionCandidateDays: 180,
      safeCompactionEligible: false,
      compactionBlockReason: 'No devices',
      receiptCount: 0,
      changeCount: 0,
    });
    const signOutSpy = vi.fn(async () => {
      useAuthSyncStore.setState({ authStatus: 'signed_out', profile: null, settings: null, pendingCount: 0 });
    });

    useAuthSyncStore.setState({
      authStatus: 'authenticated',
      profile: {
        uid: 'uid-test-a',
        email: 'usera@deutschquest.local',
        displayName: 'Secret User A',
        settings: aSettings!,
        currentEpoch: 1,
        minAcceptedEpoch: 1,
        serverTimeUtc: '2026-12-18T10:00:00Z',
      },
      settings: aSettings!,
      syncStatus: 'offline',
      pendingCount: 1,
      conflicts: [],
      signOutSafely: signOutSpy,
    });

    renderProtected('/settings');
    await user.click(screen.getByTestId('settings-logout-button'));
    expect(screen.getByTestId('logout-pending-warning')).toBeInTheDocument();
    expect(screen.getByTestId('logout-pending-warning')).toHaveTextContent('1 thao tác trong outbox');

    await user.click(screen.getByTestId('confirm-logout-keep-outbox'));
    expect(signOutSpy).toHaveBeenCalledTimes(1);
    // Pending outbox for User A is STILL preserved in IndexedDB!
    expect(await getUserOfflineDb('uid-test-a').outbox.count()).toBe(1);
  });

  it('surfaces sync conflict side-by-side and lets user accept server or keep local without silent overwrite', async () => {
    const user = userEvent.setup();
    vi.spyOn(deutschQuestApi, 'getRetentionStatus').mockResolvedValue({
      currentEpoch: 1,
      minAcceptedEpoch: 1,
      compactionCandidateDays: 180,
      safeCompactionEligible: false,
      compactionBlockReason: 'Pending conflict',
      receiptCount: 1,
      changeCount: 1,
    });
    const localSettings = makeSettings({ displayName: 'Local Laptop Edit', dailyTargetMinutes: 45 });
    const serverSettings = makeSettings({ displayName: 'Server Phone Edit', dailyTargetMinutes: 30, revision: 4 });
    const resolveMock = vi.fn(async () => {
      useAuthSyncStore.setState({ settings: serverSettings, conflicts: [], syncStatus: 'idle' });
    });

    useAuthSyncStore.setState({
      authStatus: 'authenticated',
      profile: {
        uid: 'uid-test-a',
        email: 'usera@deutschquest.local',
        displayName: 'Local Laptop Edit',
        settings: localSettings,
        currentEpoch: 1,
        minAcceptedEpoch: 1,
        serverTimeUtc: '2026-12-18T10:00:00Z',
      },
      settings: localSettings,
      syncStatus: 'conflict',
      pendingCount: 0,
      conflicts: [
        {
          conflictId: 'cfl-1',
          operationId: 'op-stale',
          entityType: 'settings',
          entityId: 'main',
          reason: 'BASE_REVISION_MISMATCH',
          localPayload: localSettings,
          serverRevision: 4,
          serverDeleted: false,
          serverSnapshot: serverSettings,
          detectedAtUtc: '2026-12-18T10:10:00Z',
        },
      ],
      resolveConflict: resolveMock,
    });

    renderProtected('/settings');
    expect(screen.getByTestId('conflict-panel')).toBeInTheDocument();
    expect(screen.getByTestId('conflict-panel')).toHaveTextContent('Local Laptop Edit');
    expect(screen.getByTestId('conflict-panel')).toHaveTextContent('Server Phone Edit');

    await user.click(screen.getByTestId('conflict-accept-server'));
    expect(resolveMock).toHaveBeenCalledWith('cfl-1', 'accept_server');
  });

  it('renders Backup Export and Restore Dry-Run Preview requiring explicit confirmation before restore', async () => {
    const user = userEvent.setup();
    const settings = makeSettings({ displayName: 'Lan' });
    const fakeBackup: BackupEnvelopeDto = {
      schemaVersion: '1.0.0',
      uid: 'uid-test-a',
      exportedAtUtc: '2026-12-18T10:00:00Z',
      contentVersions: { settingsSchema: '1' },
      recordCounts: { settings: 1, syncChanges: 1, operationReceipts: 1, devices: 1 },
      payload: {
        settings: makeSettings({ displayName: 'Lan Backup', dailyTargetMinutes: 50 }),
        devices: [],
        retention: { currentEpoch: 1, minAcceptedEpoch: 1, updatedAtUtc: '2026-12-18T10:00:00Z' },
      },
      sha256Digest: 'a'.repeat(64),
    };

    vi.spyOn(deutschQuestApi, 'getRetentionStatus').mockResolvedValue({
      currentEpoch: 1,
      minAcceptedEpoch: 1,
      compactionCandidateDays: 180,
      safeCompactionEligible: false,
      compactionBlockReason: 'Under 180d',
      receiptCount: 1,
      changeCount: 1,
    });
    vi.spyOn(deutschQuestApi, 'exportBackup').mockResolvedValue(fakeBackup);
    vi.spyOn(deutschQuestApi, 'previewRestore').mockResolvedValue({
      valid: true,
      dryRun: true,
      checksumValid: true,
      uidMatchesPrincipal: true,
      mode: 'merge',
      errors: [],
      diffs: [{ field: 'dailyTargetMinutes', currentValue: '25', incomingValue: '50', hasConflict: true }],
    });

    useAuthSyncStore.setState({
      authStatus: 'authenticated',
      profile: {
        uid: 'uid-test-a',
        email: 'usera@deutschquest.local',
        displayName: 'Lan',
        settings,
        currentEpoch: 1,
        minAcceptedEpoch: 1,
        serverTimeUtc: '2026-12-18T10:00:00Z',
      },
      settings,
      syncStatus: 'idle',
      pendingCount: 0,
      conflicts: [],
    });

    renderProtected('/settings');
    await user.click(screen.getByTestId('backup-export-button'));
    await waitFor(() => expect(screen.getByTestId('backup-export-summary')).toBeInTheDocument());

    await user.click(screen.getByTestId('restore-preview-button'));
    await waitFor(() => expect(screen.getByTestId('restore-preview-result')).toBeInTheDocument());
    expect(screen.getByTestId('restore-preview-result')).toHaveTextContent('dailyTargetMinutes');
    expect(screen.getByTestId('restore-execute-button')).toBeDisabled();

    await user.click(screen.getByTestId('restore-confirm-checkbox'));
    expect(screen.getByTestId('restore-execute-button')).toBeEnabled();
  });

  it('ProtectedRoute displays Access Denied (403) and Session Expired (401) states accurately', () => {
    useAuthSyncStore.setState({
      authStatus: 'access_denied',
      authError: 'UID không nằm trong allowlist.',
    });
    const { unmount } = renderProtected('/settings');
    expect(screen.getByTestId('access-denied-view')).toBeInTheDocument();
    expect(screen.getByText(/403 · Từ chối truy cập/i)).toBeInTheDocument();
    unmount();

    useAuthSyncStore.setState({
      authStatus: 'session_expired',
      authError: 'Token hết hạn.',
      pendingCount: 2,
    });
    renderProtected('/settings');
    expect(screen.getByTestId('session-expired-view')).toBeInTheDocument();
    expect(screen.getByText(/2 thay đổi cục bộ/i)).toBeInTheDocument();
  });

  it('prevents concurrent multi-tab sync replays via leader lock (second tab returns locked)', async () => {
    const uid = 'uid-test-a';
    await saveSettingsOfflineAtomic(
      uid,
      makeSettings({ displayName: 'Tab 1 Edit', dailyTargetMinutes: 30 }),
      'op-multitab-1',
    );

    let releaseFirstPush!: () => void;
    const firstPushGate = new Promise<void>((resolve) => {
      releaseFirstPush = resolve;
    });

    const mockClient = axios.create();
    const postSpy = vi.fn(async () => {
      await firstPushGate;
      return {
        data: {
          currentEpoch: 1,
          minAcceptedEpoch: 1,
          serverTimeUtc: '2026-12-18T12:00:00Z',
          results: [{ operationId: 'op-multitab-1', status: 'Applied', revision: 2, changeId: 'chg-mt-1' }],
        },
      };
    });
    mockClient.post = postSpy as unknown as typeof mockClient.post;
    mockClient.get = vi.fn(async () => ({
      data: {
        currentEpoch: 1,
        minAcceptedEpoch: 1,
        serverTimeUtc: '2026-12-18T12:00:01Z',
        changes: [],
        nextCursor: null,
        hasMore: false,
      },
    })) as unknown as typeof mockClient.get;

    // Launch Tab 1 sync (blocks on firstPushGate), then immediately launch Tab 2 sync for same UID
    const tab1Promise = runOfflineSync(uid, { client: mockClient, isOnlineFn: () => true });
    const tab2Summary = await runOfflineSync(uid, { client: mockClient, isOnlineFn: () => true });

    expect(tab2Summary.outcome).toBe('locked');
    releaseFirstPush();
    const tab1Summary = await tab1Promise;

    expect(tab1Summary.outcome).toBe('synced');
    expect(tab1Summary.appliedCount).toBe(1);
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(await getUserOfflineDb(uid).outbox.count()).toBe(0);
  });
});
