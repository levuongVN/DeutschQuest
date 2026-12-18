import axios, { type AxiosInstance } from 'axios';
import {
  apiClient,
  deutschQuestApi,
  type UserSettingsDto,
} from '@/lib/apiClient';
import {
  getOrCreateDeviceId,
  getSyncMeta,
  getUserOfflineDb,
  type ConflictRecord,
  type OutboxRecord,
} from '@/lib/offlineDb';

export interface SyncRunSummary {
  outcome: 'synced' | 'offline' | 'unauthorized' | 'conflict' | 'stale_epoch' | 'locked' | 'error';
  appliedCount: number;
  duplicateReplayCount: number;
  conflictCount: number;
  pendingRemaining: number;
  message: string;
}

const activeLocks = new Set<string>();

async function withSyncLeaderLock<T>(uid: string, work: () => Promise<T>): Promise<{ acquired: boolean; result?: T }> {
  const lockName = `deutschquest-sync-${uid}`;
  const navLocks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: { request: <R>(name: string, opts: { ifAvailable: boolean }, cb: (lock: unknown) => Promise<R>) => Promise<R> } }).locks : undefined;

  if (navLocks && typeof navLocks.request === 'function') {
    let acquired = false;
    const result = await navLocks.request(lockName, { ifAvailable: true }, async (lock) => {
      if (!lock) return undefined;
      acquired = true;
      return work();
    });
    return { acquired, result };
  }

  if (activeLocks.has(lockName)) {
    return { acquired: false };
  }
  activeLocks.add(lockName);
  try {
    const result = await work();
    return { acquired: true, result };
  } finally {
    activeLocks.delete(lockName);
  }
}

export function computeBackoffMs(attempt: number, randomValue = Math.random()): number {
  const base = Math.min(30_000, 500 * Math.pow(2, Math.min(attempt, 6)));
  const jitter = Math.round(randomValue * 250);
  return base + jitter;
}

export async function runOfflineSync(
  uid: string,
  options?: {
    client?: AxiosInstance;
    maxRetries?: number;
    sleepFn?: (ms: number) => Promise<void>;
    isOnlineFn?: () => boolean;
  },
): Promise<SyncRunSummary> {
  const client = options?.client ?? apiClient;
  const maxRetries = options?.maxRetries ?? 2;
  const sleep = options?.sleepFn ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const isOnline = options?.isOnlineFn ?? (() => (typeof navigator === 'undefined' ? true : navigator.onLine));

  if (!isOnline()) {
    const pending = await getUserOfflineDb(uid).outbox.count();
    return {
      outcome: 'offline',
      appliedCount: 0,
      duplicateReplayCount: 0,
      conflictCount: 0,
      pendingRemaining: pending,
      message: 'Thiết bị đang ngoại tuyến; các thay đổi vẫn được giữ an toàn trong outbox cục bộ.',
    };
  }

  const locked = await withSyncLeaderLock(uid, async (): Promise<SyncRunSummary> => {
    const db = getUserOfflineDb(uid);
    const deviceId = await getOrCreateDeviceId(uid);
    const meta = await getSyncMeta(uid);
    const pendingOps = await db.outbox.orderBy('queuedAtUtc').toArray();

    let appliedCount = 0;
    let duplicateReplayCount = 0;
    let conflictCount = 0;

    if (pendingOps.length > 0) {
      let attempt = 0;
      while (true) {
        try {
          const pushRes = await deutschQuestApi.pushSync(
            {
              deviceId,
              epoch: meta.epoch,
              oldestPendingEventUtc: pendingOps[0]?.queuedAtUtc ?? null,
              operations: pendingOps.map((o) => ({
                operationId: o.operationId,
                deviceId: o.deviceId,
                entityType: o.entityType,
                entityId: o.entityId,
                operationType: o.operationType,
                baseRevision: o.baseRevision,
                schemaVersion: o.schemaVersion,
                epoch: o.epoch,
                payload: o.payload,
                clientTimestampUtc: o.clientTimestampUtc,
              })),
            },
            client,
          );

          await db.transaction('rw', db.outbox, db.settings, db.conflicts, db.syncMeta, async () => {
            for (const res of pushRes.results) {
              const orig = pendingOps.find((o) => o.operationId === res.operationId);
              if (res.status === 'Applied' || res.status === 'DuplicateReplay') {
                if (res.status === 'Applied') appliedCount++;
                else duplicateReplayCount++;

                await db.outbox.delete(res.operationId);
                if (orig?.entityType === 'settings' && orig.entityId === 'main') {
                  const cached = await db.settings.get('main');
                  if (cached) {
                    await db.settings.put({ ...cached, revision: res.revision });
                  }
                }
              } else if (res.status === 'Conflict' || res.status === 'TombstoneRejected') {
                conflictCount++;
                await db.outbox.delete(res.operationId);
                if (orig) {
                  const conflict: ConflictRecord = {
                    conflictId: `cfl-${res.operationId}`,
                    operationId: res.operationId,
                    entityType: orig.entityType,
                    entityId: orig.entityId,
                    reason: res.conflict?.reason ?? res.status,
                    localPayload: orig.payload as UserSettingsDto,
                    serverRevision: res.conflict?.serverRevision ?? res.revision,
                    serverDeleted: res.conflict?.serverDeleted ?? false,
                    serverSnapshot: res.conflict?.serverSnapshot ?? null,
                    detectedAtUtc: pushRes.serverTimeUtc,
                  };
                  await db.conflicts.put(conflict);
                }
              }
            }

            await db.syncMeta.put({
              ...meta,
              epoch: pushRes.currentEpoch,
              minAcceptedEpoch: pushRes.minAcceptedEpoch,
              lastSyncedAtUtc: pushRes.serverTimeUtc,
            });
          });
          break;
        } catch (err) {
          if (axios.isAxiosError(err)) {
            const status = err.response?.status;
            if (status === 401 || status === 403) {
              return {
                outcome: 'unauthorized',
                appliedCount,
                duplicateReplayCount,
                conflictCount,
                pendingRemaining: await db.outbox.count(),
                message: 'Phiên đăng nhập hết hạn hoặc không có quyền; outbox vẫn được giữ nguyên.',
              };
            }
            if (status === 410) {
              // Stale epoch >180d: preserve pending outbox, pull checkpoint snapshot, surface conflict review
              await reconcileStaleEpochWithCheckpoint(uid, pendingOps, client);
              return {
                outcome: 'stale_epoch',
                appliedCount,
                duplicateReplayCount,
                conflictCount: await db.conflicts.count(),
                pendingRemaining: await db.outbox.count(),
                message: 'Thiết bị offline quá lâu (stale epoch). Đã tải checkpoint mới và giữ nguyên thao tác cục bộ để bạn đối chiếu.',
              };
            }
          }

          attempt++;
          // Update retry attempts on outbox items, preserving EXACT same operationId!
          for (const op of pendingOps) {
            await db.outbox.update(op.operationId, {
              attempts: op.attempts + 1,
              lastError: err instanceof Error ? err.message : 'Lỗi mạng khi đồng bộ',
            });
          }

          if (attempt > maxRetries) {
            return {
              outcome: 'error',
              appliedCount,
              duplicateReplayCount,
              conflictCount,
              pendingRemaining: await db.outbox.count(),
              message: 'Tạm thời không thể kết nối máy chủ; sẽ tự động thử lại cùng operationId khi có mạng.',
            };
          }
          await sleep(computeBackoffMs(attempt));
        }
      }
    }

    // Pull latest server changes using bounded pagination cursor
    const updatedMeta = await getSyncMeta(uid);
    let cursor = updatedMeta.cursor;
    let hasMore = true;
    let pages = 0;

    while (hasMore && pages < 5) {
      pages++;
      try {
        const pulled = await deutschQuestApi.pullSync(
          { cursor, limit: 50, epoch: updatedMeta.epoch, deviceId },
          client,
        );

        const remainingOutbox = await db.outbox.count();
        const remainingConflicts = await db.conflicts.count();

        await db.transaction('rw', db.settings, db.syncMeta, async () => {
          for (const ch of pulled.changes) {
            // Do not clobber local state if user still has pending unsynced edits or unresolved conflict
            if (ch.entityType === 'settings' && ch.entityId === 'main' && ch.snapshot && remainingOutbox === 0 && remainingConflicts === 0) {
              await db.settings.put(ch.snapshot);
            }
          }
          await db.syncMeta.put({
            key: 'main',
            cursor: pulled.nextCursor ?? cursor,
            epoch: pulled.currentEpoch,
            minAcceptedEpoch: pulled.minAcceptedEpoch,
            lastSyncedAtUtc: pulled.serverTimeUtc,
          });
        });

        cursor = pulled.nextCursor ?? cursor;
        hasMore = pulled.hasMore;
      } catch (err) {
        if (axios.isAxiosError(err) && err.response?.status === 410) {
          await reconcileStaleEpochWithCheckpoint(uid, await db.outbox.toArray(), client);
          return {
            outcome: 'stale_epoch',
            appliedCount,
            duplicateReplayCount,
            conflictCount: await db.conflicts.count(),
            pendingRemaining: await db.outbox.count(),
            message: 'Cursor đồng bộ đã hết hạn; đã tải lại checkpoint mới nhất.',
          };
        }
        break;
      }
    }

    const finalPending = await db.outbox.count();
    const totalConflicts = await db.conflicts.count();
    return {
      outcome: totalConflicts > 0 ? 'conflict' : 'synced',
      appliedCount,
      duplicateReplayCount,
      conflictCount: totalConflicts,
      pendingRemaining: finalPending,
      message:
        totalConflicts > 0
          ? `Phát hiện ${totalConflicts} xung đột cần bạn lựa chọn giữ bản cục bộ hay bản máy chủ.`
          : 'Đã đồng bộ dữ liệu thành công.',
    };
  });

  if (!locked.acquired) {
    const pending = await getUserOfflineDb(uid).outbox.count();
    return {
      outcome: 'locked',
      appliedCount: 0,
      duplicateReplayCount: 0,
      conflictCount: 0,
      pendingRemaining: pending,
      message: 'Một tab khác đang thực hiện đồng bộ; bỏ qua để tránh gửi trùng.',
    };
  }

  return locked.result!;
}

async function reconcileStaleEpochWithCheckpoint(
  uid: string,
  pendingOps: OutboxRecord[],
  client: AxiosInstance,
): Promise<void> {
  const db = getUserOfflineDb(uid);
  const cp = await deutschQuestApi.getCheckpoint(1, 25, client);

  const serverSettingsChange = cp.entities.find((e) => e.entityType === 'settings' && e.entityId === 'main');

  await db.transaction('rw', db.syncMeta, db.conflicts, db.settings, async () => {
    await db.syncMeta.put({
      key: 'main',
      cursor: cp.latestCursor ?? null,
      epoch: cp.currentEpoch,
      minAcceptedEpoch: cp.minAcceptedEpoch,
      lastSyncedAtUtc: cp.serverTimeUtc,
    });

    if (pendingOps.length === 0 && serverSettingsChange?.snapshot) {
      await db.settings.put(serverSettingsChange.snapshot);
      return;
    }

    // Preserve pending outbox AND surface conflict review against checkpoint snapshot
    for (const op of pendingOps) {
      if (op.entityType === 'settings' && op.entityId === 'main') {
        await db.conflicts.put({
          conflictId: `stale-${op.operationId}`,
          operationId: op.operationId,
          entityType: op.entityType,
          entityId: op.entityId,
          reason: 'STALE_EPOCH_REBASE_REQUIRED',
          localPayload: op.payload as UserSettingsDto,
          serverRevision: serverSettingsChange?.revision ?? 0,
          serverDeleted: serverSettingsChange?.deleted ?? false,
          serverSnapshot: serverSettingsChange?.snapshot ?? null,
          detectedAtUtc: cp.serverTimeUtc,
        });
      }
    }
  });
}

export async function resolveConflictChoice(
  uid: string,
  conflictId: string,
  choice: 'keep_local' | 'accept_server',
  client: AxiosInstance = apiClient,
): Promise<SyncRunSummary> {
  const db = getUserOfflineDb(uid);
  const conflict = await db.conflicts.get(conflictId);
  if (!conflict) {
    return {
      outcome: 'synced',
      appliedCount: 0,
      duplicateReplayCount: 0,
      conflictCount: await db.conflicts.count(),
      pendingRemaining: await db.outbox.count(),
      message: 'Xung đột đã được xử lý trước đó.',
    };
  }

  const meta = await getSyncMeta(uid);
  const deviceId = await getOrCreateDeviceId(uid);

  if (choice === 'accept_server') {
    await db.transaction('rw', db.settings, db.conflicts, db.outbox, async () => {
      if (conflict.serverSnapshot) {
        await db.settings.put(conflict.serverSnapshot);
      }
      await db.outbox.delete(conflict.operationId);
      await db.conflicts.delete(conflictId);
    });
    return {
      outcome: 'synced',
      appliedCount: 0,
      duplicateReplayCount: 0,
      conflictCount: await db.conflicts.count(),
      pendingRemaining: await db.outbox.count(),
      message: 'Đã chấp nhận bản trên máy chủ.',
    };
  }

  // keep_local: rebase local payload onto latest serverRevision & current epoch with a new operationId
  const now = new Date().toISOString();
  const rebasedOp: OutboxRecord = {
    operationId: `rebase-${crypto.randomUUID()}`,
    deviceId,
    entityType: conflict.entityType,
    entityId: conflict.entityId,
    operationType: 'Upsert',
    baseRevision: conflict.serverRevision,
    schemaVersion: 1,
    epoch: meta.epoch,
    payload: { ...conflict.localPayload, revision: conflict.serverRevision, updatedAtUtc: now },
    clientTimestampUtc: now,
    attempts: 0,
    lastError: null,
    queuedAtUtc: now,
  };

  await db.transaction('rw', db.settings, db.conflicts, db.outbox, async () => {
    await db.outbox.delete(conflict.operationId);
    await db.conflicts.delete(conflictId);
    await db.settings.put(rebasedOp.payload as UserSettingsDto);
    await db.outbox.put(rebasedOp);
  });

  return runOfflineSync(uid, { client });
}
