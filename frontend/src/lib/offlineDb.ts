import Dexie, { type Table } from 'dexie';
import type { BackupEnvelopeDto, SyncOperationDto, UserSettingsDto } from '@/lib/apiClient';

// ============================================================================
// Public Dictionary Pack Types (exact Phase 1.1 DataProcessor v0.1.0-alpha schema)
// ============================================================================

export interface PackSourceAttribution {
  sourceId: string;
  name: string;
  license: string;
  attribution: string;
  obligations: string;
}

export interface PackShardDescriptor {
  id: string;
  kind: 'index' | 'lexemes' | 'sentences';
  path: string;
  encoding: string;
  compressedBytes: number;
  uncompressedBytes: number;
  sha256: string;
  recordCount: number;
}

export interface DictionaryPackManifest {
  schemaVersion: string;
  datasetVersion: string;
  licenseGroup: string;
  sources: PackSourceAttribution[];
  recordCounts: {
    lexemes: number;
    senses: number;
    forms: number;
    sentencePairs: number;
    reviewedCoreEntries: number;
  };
  shards: PackShardDescriptor[];
  previousVersionMigrationMap?: Record<string, string>;
  canonicalContentSha256: string;
}

export interface PackGloss {
  language: string;
  text: string;
  reviewStatus: string;
}

export interface PackSourceRef {
  sourceId: string;
  snapshotSha256: string;
  recordLocator: string;
  attribution: string;
  license: string;
  licenseGroup: string;
}

export interface PackSense {
  senseId: string;
  lexemeId: string;
  senseIndex: number;
  glosses: PackGloss[];
  glossStatus?: string;
  examples?: { de?: string; vi?: string; en?: string }[];
  sourceRefs?: PackSourceRef[];
  reviewStatus: string;
}

export interface PackLexeme {
  lexemeId: string;
  sourceId: string;
  lemmaDisplay: string;
  lemmaNfc: string;
  language: string;
  pos: string;
  gender?: string | null;
  homographIndex: number;
  searchCasefold: string;
  searchUmlautFold: string;
  licenseGroup: string;
  layer: 'core' | 'extended' | string;
  ipa: string[];
  senses: PackSense[];
  sourceRefs: PackSourceRef[];
  reviewStatus: string;
}

export interface StoredLexemeRecord extends PackLexeme {
  /** Composite PK: `${packVersion}::${lexemeId}` to allow atomic version rollover & rollback */
  pk: string;
  packVersion: string;
}

export interface PackFormRef {
  lexemeId: string;
  formNfc: string;
  features: string[];
  sourceId: string;
  rank: number;
}

export interface StoredIndexBucket {
  /** Composite PK: `${packVersion}::${key}` */
  id: string;
  packVersion: string;
  key: string;
  lexemeIds: string[];
}

export interface StoredFormIndexBucket {
  /** Composite PK: `${packVersion}::${key}` */
  id: string;
  packVersion: string;
  key: string;
  entries: PackFormRef[];
}

export interface PackSentencePair {
  pairId: string;
  deSentenceId: string;
  deText: string;
  deOwner: string;
  viSentenceId: string;
  viText: string;
  viOwner: string;
  license: string;
  licenseGroup: string;
  attribution: string;
  reviewStatus: string;
}

export interface StoredSentenceRecord extends PackSentencePair {
  pk: string;
  packVersion: string;
}

export interface PublicPackRecord {
  packId: string;
  datasetVersion: string;
  activePackVersion: string;
  licenseGroup: string;
  canonicalSha256: string;
  compressedBytesTotal: number;
  uncompressedBytesTotal: number;
  recordCounts: DictionaryPackManifest['recordCounts'];
  sources: PackSourceAttribution[];
  installedAtUtc: string;
}

// ============================================================================
// Personal UID-Scoped Offline Types
// ============================================================================

export interface CustomWordRecord {
  wordId: string;
  /** Optional link to an extended/core lexemeId when acting as a personal overlay */
  linkedLexemeId?: string | null;
  lemmaNfc: string;
  searchCasefold: string;
  article?: 'der' | 'die' | 'das' | 'Pl.' | null;
  pos: string;
  meaningVi: string;
  notesVi?: string;
  exampleDe?: string;
  savedToDeck: boolean;
  revision: number;
  updatedAtUtc: string;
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
 * Uses versioned staging keys (`packVersion`) so failed upgrades preserve the previous active version atomically.
 */
export class PublicDictionaryDatabase extends Dexie {
  packs!: Table<PublicPackRecord, string>;
  lexemes!: Table<StoredLexemeRecord, string>;
  exactIndex!: Table<StoredIndexBucket, string>;
  prefixIndex!: Table<StoredIndexBucket, string>;
  formIndex!: Table<StoredFormIndexBucket, string>;
  viReverseIndex!: Table<StoredIndexBucket, string>;
  sentences!: Table<StoredSentenceRecord, string>;

  constructor(dbName = 'DeutschQuest_Public') {
    super(dbName);
    this.version(1).stores({
      packs: 'packId, datasetVersion, licenseGroup',
    });
    this.version(2).stores({
      packs: 'packId, datasetVersion, licenseGroup',
      lexemes: 'pk, packVersion, lexemeId, [packVersion+lexemeId], [packVersion+searchCasefold], [packVersion+searchUmlautFold], pos, sourceId',
      exactIndex: 'id, packVersion, [packVersion+key]',
      prefixIndex: 'id, packVersion, [packVersion+key]',
      formIndex: 'id, packVersion, [packVersion+key]',
      viReverseIndex: 'id, packVersion, [packVersion+key]',
      sentences: 'pk, packVersion, pairId',
    });
  }
}

let publicDbInstance: PublicDictionaryDatabase | null = null;
export function getPublicDictionaryDb(): PublicDictionaryDatabase {
  if (!publicDbInstance) {
    publicDbInstance = new PublicDictionaryDatabase();
  }
  return publicDbInstance;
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
  customWords!: Table<CustomWordRecord, string>;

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
    this.version(2).stores({
      settings: 'entityId',
      outbox: 'operationId, queuedAtUtc, entityType, entityId',
      syncMeta: 'key',
      deviceMeta: 'key',
      conflicts: 'conflictId, operationId, entityId',
      backupStaging: 'id',
      customWords: 'wordId, linkedLexemeId, lemmaNfc, searchCasefold, savedToDeck, updatedAtUtc',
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

/**
 * Atomic offline-first personal dictionary override / saved word write (UID-scoped).
 * Never modifies DeutschQuest_Public; queues an immutable outbox operation for backend sync when signed in.
 */
export async function saveCustomWordOfflineAtomic(
  uid: string,
  input: Omit<CustomWordRecord, 'revision' | 'updatedAtUtc' | 'searchCasefold'>,
  options?: { queueSync?: boolean; operationId?: string },
): Promise<{ saved: CustomWordRecord; operation?: OutboxRecord }> {
  const db = getUserOfflineDb(uid);
  const now = new Date().toISOString();
  const existing = await db.customWords.get(input.wordId);
  const currentRev = existing?.revision ?? 0;

  const saved: CustomWordRecord = {
    ...input,
    lemmaNfc: input.lemmaNfc.normalize('NFC').trim(),
    searchCasefold: input.lemmaNfc.normalize('NFC').trim().toLocaleLowerCase('de-DE'),
    revision: currentRev,
    updatedAtUtc: now,
  };

  if (options?.queueSync === false) {
    await db.customWords.put(saved);
    return { saved };
  }

  const deviceId = await getOrCreateDeviceId(uid);
  const meta = await getSyncMeta(uid);
  const pendingForWord = (await db.outbox.toArray()).filter(
    (o) => o.entityType === 'customWord' && o.entityId === input.wordId,
  ).length;

  const operation: OutboxRecord = {
    operationId: options?.operationId ?? `op-cw-${crypto.randomUUID()}`,
    deviceId,
    entityType: 'customWord',
    entityId: input.wordId,
    operationType: 'Upsert',
    baseRevision: currentRev + pendingForWord,
    schemaVersion: 1,
    epoch: meta.epoch,
    payload: saved,
    clientTimestampUtc: now,
    attempts: 0,
    lastError: null,
    queuedAtUtc: now,
  };

  await db.transaction('rw', db.customWords, db.outbox, async () => {
    await db.customWords.put(saved);
    await db.outbox.put(operation);
  });

  return { saved, operation };
}
