import Dexie, { type Table } from 'dexie';
import type { BackupEnvelopeDto, SyncOperationDto, UserSettingsDto } from '@/lib/apiClient';

export interface PublicPackRecord {
  packId: string;
  datasetVersion: string;
  licenseGroup: string;
  canonicalSha256: string;
  installedAtUtc: string;
}

export interface OutboxRecord extends SyncOperationDto {
  attempts: number;
  lastError?: string | null;
  queuedAtUtc: string;
}

export interface SyncMetaRecord {
  key: 'main';
  cursor: string | null;
  epoch: number;
  minAcceptedEpoch: number;
  lastSyncedAtUtc: string | null;
}

export interface DeviceMetaRecord {
  key: 'device';
  deviceId: string;
  createdAtUtc: string;
}

export interface ConflictRecord {
  conflictId: string;
  operationId: string;
  entityType: string;
  entityId: string;
  reason: string;
  localPayload: UserSettingsDto;
  serverRevision: number;
  serverDeleted: boolean;
  serverSnapshot: UserSettingsDto | null;
  detectedAtUtc: string;
}

export interface BackupStagingRecord {
  id: 'latest-preview';
  backup: BackupEnvelopeDto;
  stagedAtUtc: string;
}

/**
 * Public-only IndexedDB database for static dictionary packs (NEVER contains personal user data).
 */
export class PublicDictionaryDatabase extends Dexie {
  packs!: Table<PublicPackRecord, string>;

  constructor() {
    super('DeutschQuest_Public');
    this.version(1).stores({
      packs: 'packId, datasetVersion, licenseGroup',
    });
  }
}

/**
 * Strictly UID-namespaced personal IndexedDB database.
 * Switching from User A to User B opens a completely separate IndexedDB instance (`DeutschQuest_User_<uid>`),
 * preventing any cross-account cache leak while preserving User A's unsynced outbox intact.
 */
export class UserOfflineDatabase extends Dexie {
  settings!: Table<UserSettingsDto, string>;
  outbox!: Table<OutboxRecord, string>;
  syncMeta!: Table<SyncMetaRecord, string>;
  deviceMeta!: Table<DeviceMetaRecord, string>;
  conflicts!: Table<ConflictRecord, string>;
  backupStaging!: Table<BackupStagingRecord, string>;

  constructor(uid: string) {
    if (!uid || uid.includes('/')) {
      throw new Error('UID không hợp lệ để khởi tạo Dexie namespace.');
    }
    super(`DeutschQuest_User_${uid}`);
    this.version(1).stores({
      settings: 'entityId',
      outbox: 'operationId, queuedAtUtc, entityType, entityId',
      syncMeta: 'key',
      deviceMeta: 'key',
      conflicts: 'conflictId, operationId, entityId',
      backupStaging: 'id',
    });
  }
}

const userDbCache = new Map<string, UserOfflineDatabase>();

export function getUserOfflineDb(uid: string): UserOfflineDatabase {
  let db = userDbCache.get(uid);
  if (!db) {
    db = new UserOfflineDatabase(uid);
    userDbCache.set(uid, db);
  }
  return db;
}

export async function getOrCreateDeviceId(uid: string): Promise<string> {
  const db = getUserOfflineDb(uid);
  const existing = await db.deviceMeta.get('device');
  if (existing) return existing.deviceId;

  const deviceId = `dev-${crypto.randomUUID().slice(0, 12)}`;
  await db.deviceMeta.put({
    key: 'device',
    deviceId,
    createdAtUtc: new Date().toISOString(),
  });
  return deviceId;
}

export async function getSyncMeta(uid: string): Promise<SyncMetaRecord> {
  const db = getUserOfflineDb(uid);
  const existing = await db.syncMeta.get('main');
  if (existing) return existing;

  const initial: SyncMetaRecord = {
    key: 'main',
    cursor: null,
    epoch: 1,
    minAcceptedEpoch: 1,
    lastSyncedAtUtc: null,
  };
  await db.syncMeta.put(initial);
  return initial;
}

/**
 * Atomic offline-first settings write:
 * Persists local settings AND appends an immutable outbox operation inside ONE IndexedDB transaction.
 * Only resolves after durable local commit.
 */
export async function saveSettingsOfflineAtomic(
  uid: string,
  nextSettings: UserSettingsDto,
  operationId?: string,
): Promise<{ saved: UserSettingsDto; operation: OutboxRecord }> {
  const db = getUserOfflineDb(uid);
  const deviceId = await getOrCreateDeviceId(uid);
  const meta = await getSyncMeta(uid);
  const now = new Date().toISOString();
  const opId = operationId ?? `op-${crypto.randomUUID()}`;

  const existing = await db.settings.get('main');
  const pendingSettingsOps = (await db.outbox.toArray()).filter(
    (o) => o.entityType === 'settings' && o.entityId === 'main',
  ).length;
  const baseRevision = (existing?.revision ?? nextSettings.revision ?? 0) + pendingSettingsOps;

  const localRecord: UserSettingsDto = {
    ...nextSettings,
    entityId: 'main',
    schemaVersion: 1,
    revision: existing?.revision ?? nextSettings.revision ?? 0,
    updatedAtUtc: now,
  };

  const operation: OutboxRecord = {
    operationId: opId,
    deviceId,
    entityType: 'settings',
    entityId: 'main',
    operationType: 'Upsert',
    baseRevision,
    schemaVersion: 1,
    epoch: meta.epoch,
    payload: localRecord,
    clientTimestampUtc: now,
    attempts: 0,
    lastError: null,
    queuedAtUtc: now,
  };

  await db.transaction('rw', db.settings, db.outbox, async () => {
    await db.settings.put(localRecord);
    await db.outbox.put(operation);
  });

  return { saved: localRecord, operation };
}
