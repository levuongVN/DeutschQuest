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

export type LearningSkill =
  | 'Meaning'
  | 'Spelling'
  | 'Article'
  | 'Plural'
  | 'Conjugation'
  | 'Listening'
  | 'Sentence';

export type FsrsRating = 'Again' | 'Hard' | 'Good' | 'Easy';
export type FsrsState = 'New' | 'Learning' | 'Review' | 'Relearning';
export type ExerciseMode =
  | 'Flashcard'
  | 'McqDeToVi'
  | 'McqViToDe'
  | 'Article'
  | 'Plural'
  | 'Spelling'
  | 'ConjugationPraesens'
  | 'AuxiliaryHabenSein'
  | 'PartizipII'
  | 'Cloze'
  | 'Sentence';

export interface DeckRecord {
  deckId: string;
  name: string;
  descriptionVi: string;
  level: string;
  updatedAtUtc: string;
}

export interface StudyVocabRecord {
  wordId: string;
  deckId: string;
  lemmaNfc: string;
  article?: 'der' | 'die' | 'das' | 'Pl.' | null;
  plural?: string | null;
  pos: 'noun' | 'verb' | 'adj' | 'phrase' | string;
  level: string;
  meaningVi: string;
  acceptedVariants?: string[];
  synonyms?: string[];
  exampleDe?: string;
  exampleVi?: string;
  conjugationPraesens?: Record<string, string>;
  partizipII?: string | null;
  auxiliary?: 'haben' | 'sein' | null;
  notesVi?: string;
  favorite: boolean;
  reviewProvenance: 'Personal' | 'Reviewed' | 'Imported' | 'Draft';
  contentVersion: string;
  updatedAtUtc: string;
}

export interface FsrsCardRecord {
  cardId: string; // `${wordId}::${skill.toLowerCase()}`
  wordId: string;
  skill: LearningSkill;
  state: FsrsState;
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  elapsedDays: number;
  scheduledDays: number;
  dueAtUtc: string;
  lastReviewAtUtc: string | null;
  algorithmVersion: string;
  revision: number;
}

export interface LearningEventRecord {
  eventId: string;
  deviceId: string;
  wordId: string;
  skill: LearningSkill;
  mode: ExerciseMode;
  rating: FsrsRating;
  outcome: 'correct' | 'incorrect' | 'needs_review';
  hintsUsed: number;
  occurredAtUtc: string;
  contentVersion: string;
  generationVersion: string;
  reliability: 'confirmed' | 'self_assessed';
  userAnswer?: string;
  expectedAnswer?: string;
  synced: boolean;
}

export interface StudySessionRecord {
  sessionId: string;
  sourceLabel: string;
  retryRoute: '/flashcards' | '/translation' | '/grammar';
  mode: string;
  totalItems: number;
  correctCount: number;
  needsReviewCount: number;
  incorrectCount: number;
  xpEarned: number;
  durationMinutes: number;
  mistakes: {
    id: string;
    prompt: string;
    userAnswer: string;
    expected: string;
    status: 'incorrect' | 'needs_review';
    noteVi: string;
  }[];
  completedAtUtc: string;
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

export type ContentReviewStatus = 'Draft' | 'Reviewed' | 'Published' | 'Rejected';

export interface GrammarExerciseRecord {
  exerciseId: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanationVi: string;
  hintVi?: string;
}

export interface GrammarLessonRecord {
  lessonId: string;
  title: string;
  subtitleVi: string;
  level: 'A1' | 'A2' | 'B1' | 'B2';
  topicTag: string;
  caseTag: string;
  formula: string;
  summaryVi: string;
  markdownBody: string;
  tableHeaders: string[];
  tableRows: string[][];
  examples: { de: string; vi: string; noteVi?: string }[];
  exceptionsVi: string[];
  commonMistakeVi: string;
  exercises: GrammarExerciseRecord[];
  kapitelIds: string[];
  status: ContentReviewStatus;
  revision: number;
  publishedVersion: number | null;
  license: string;
  sourceAttribution: string;
  updatedAtUtc: string;
}

export interface GrammarPublishedSnapshotRecord {
  snapshotKey: string; // `${lessonId}::v${publishedVersion}`
  lessonId: string;
  publishedVersion: number;
  contentHash: string;
  snapshot: GrammarLessonRecord;
  publishedAtUtc: string;
}

export interface GrammarProgressRecord {
  lessonId: string;
  bookmarked: boolean;
  answersByExerciseId: Record<string, number>;
  completedExerciseIds: string[];
  publishedVersion: number | null;
  updatedAtUtc: string;
}

export interface NotebookEntryRecord {
  noteId: string;
  title: string;
  dateIso: string; // YYYY-MM-DD
  kapitelId: string;
  markdownBody: string;
  teacherExampleDe?: string;
  teacherExampleVi?: string;
  tags: string[];
  linkedWordIds: string[];
  linkedGrammarIds: string[];
  convertedWordId?: string | null;
  updatedAtUtc: string;
}

export interface CurriculumStateRecord {
  id: 'main';
  editionId: string;
  volumeId: string;
  activeKapitelId: string;
  learnedKapitelIds: string[];
  mappingStatus: 'unverified' | 'verified' | 'user-defined';
  updatedAtUtc: string;
}

export type TranslationDirection = 'ViToDe' | 'DeToVi';
export type MistakeCategory =
  | 'ARTICLE'
  | 'CASE'
  | 'CONJUGATION'
  | 'WORD_ORDER'
  | 'SPELLING'
  | 'TENSE'
  | 'PREPOSITION'
  | 'VOCABULARY'
  | 'CAPITALIZATION'
  | 'MISSING_WORD';

export interface TranslationAttemptRecord {
  attemptId: string;
  itemId: string;
  direction: TranslationDirection;
  level: string;
  topic: string;
  sourcePrompt: string;
  userAnswer: string;
  bestReference: string;
  outcome: 'correct' | 'needs_review' | 'incorrect';
  score: number | null;
  categories: MistakeCategory[];
  aiAdvisoryUsed: boolean;
  occurredAtUtc: string;
}

export interface PersonalTranslationVariantRecord {
  variantId: string;
  itemId: string;
  direction: TranslationDirection;
  variantText: string;
  createdAtUtc: string;
}

export interface MistakeBookRecord {
  mistakeId: string;
  itemId: string;
  direction: TranslationDirection;
  level: string;
  sourcePrompt: string;
  userAnswer: string;
  expectedAnswer: string;
  categories: MistakeCategory[];
  explanationVi: string;
  linkedGrammarId?: string | null;
  resolved: boolean;
  retryCount: number;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface GamificationProfileRecord {
  id: 'main';
  totalXp: number;
  level: number;
  muenzen: number;
  streakDays: number;
  streakFreezes: number;
  lastActiveLocalDate: string | null;
  equippedOutfitId: string;
  ownedItemIds: string[];
  awardedEventIds: string[];
  unlockedAchievements: string[];
  updatedAtUtc: string;
}

export interface CustomStudySessionRecord {
  id: 'active';
  durationMinutes: number;
  targetItemCount: number;
  focusSkill: LearningSkill | 'Mixed';
  excludeListening: boolean;
  completedCount: number;
  paused: boolean;
  startedAtUtc: string;
  updatedAtUtc: string;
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
  decks!: Table<DeckRecord, string>;
  vocabItems!: Table<StudyVocabRecord, string>;
  reviewCards!: Table<FsrsCardRecord, string>;
  learningEvents!: Table<LearningEventRecord, string>;
  studySessions!: Table<StudySessionRecord, string>;
  grammarLessons!: Table<GrammarLessonRecord, string>;
  grammarPublishedSnapshots!: Table<GrammarPublishedSnapshotRecord, string>;
  grammarProgress!: Table<GrammarProgressRecord, string>;
  notebookEntries!: Table<NotebookEntryRecord, string>;
  curriculumState!: Table<CurriculumStateRecord, string>;
  translationAttempts!: Table<TranslationAttemptRecord, string>;
  personalVariants!: Table<PersonalTranslationVariantRecord, string>;
  mistakes!: Table<MistakeBookRecord, string>;
  gamificationProfile!: Table<GamificationProfileRecord, string>;
  customSessionState!: Table<CustomStudySessionRecord, string>;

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
    this.version(3).stores({
      settings: 'entityId',
      outbox: 'operationId, queuedAtUtc, entityType, entityId',
      syncMeta: 'key',
      deviceMeta: 'key',
      conflicts: 'conflictId, operationId, entityId',
      backupStaging: 'id',
      customWords: 'wordId, linkedLexemeId, lemmaNfc, searchCasefold, savedToDeck, updatedAtUtc',
      decks: 'deckId, name, updatedAtUtc',
      vocabItems: 'wordId, deckId, lemmaNfc, pos, level, favorite, reviewProvenance, updatedAtUtc',
      reviewCards: 'cardId, wordId, skill, dueAtUtc, state',
      learningEvents: 'eventId, wordId, skill, occurredAtUtc, synced',
      studySessions: 'sessionId, completedAtUtc, mode',
    });
    this.version(4).stores({
      settings: 'entityId',
      outbox: 'operationId, queuedAtUtc, entityType, entityId',
      syncMeta: 'key',
      deviceMeta: 'key',
      conflicts: 'conflictId, operationId, entityId',
      backupStaging: 'id',
      customWords: 'wordId, linkedLexemeId, lemmaNfc, searchCasefold, savedToDeck, updatedAtUtc',
      decks: 'deckId, name, updatedAtUtc',
      vocabItems: 'wordId, deckId, lemmaNfc, pos, level, favorite, reviewProvenance, updatedAtUtc',
      reviewCards: 'cardId, wordId, skill, dueAtUtc, state',
      learningEvents: 'eventId, wordId, skill, occurredAtUtc, synced',
      studySessions: 'sessionId, completedAtUtc, mode',
      grammarLessons: 'lessonId, level, topicTag, caseTag, status, updatedAtUtc',
      grammarPublishedSnapshots: 'snapshotKey, lessonId, publishedVersion, publishedAtUtc',
      grammarProgress: 'lessonId, bookmarked, updatedAtUtc',
      notebookEntries: 'noteId, dateIso, kapitelId, updatedAtUtc',
      curriculumState: 'id',
    });
    this.version(5).stores({
      settings: 'entityId',
      outbox: 'operationId, queuedAtUtc, entityType, entityId',
      syncMeta: 'key',
      deviceMeta: 'key',
      conflicts: 'conflictId, operationId, entityId',
      backupStaging: 'id',
      customWords: 'wordId, linkedLexemeId, lemmaNfc, searchCasefold, savedToDeck, updatedAtUtc',
      decks: 'deckId, name, updatedAtUtc',
      vocabItems: 'wordId, deckId, lemmaNfc, pos, level, favorite, reviewProvenance, updatedAtUtc',
      reviewCards: 'cardId, wordId, skill, dueAtUtc, state',
      learningEvents: 'eventId, wordId, skill, occurredAtUtc, synced',
      studySessions: 'sessionId, completedAtUtc, mode',
      grammarLessons: 'lessonId, level, topicTag, caseTag, status, updatedAtUtc',
      grammarPublishedSnapshots: 'snapshotKey, lessonId, publishedVersion, publishedAtUtc',
      grammarProgress: 'lessonId, bookmarked, updatedAtUtc',
      notebookEntries: 'noteId, dateIso, kapitelId, updatedAtUtc',
      curriculumState: 'id',
      translationAttempts: 'attemptId, itemId, direction, occurredAtUtc',
      personalVariants: 'variantId, itemId, direction',
      mistakes: 'mistakeId, itemId, direction, level, resolved, updatedAtUtc',
    });
    this.version(6).stores({
      settings: 'entityId',
      outbox: 'operationId, queuedAtUtc, entityType, entityId',
      syncMeta: 'key',
      deviceMeta: 'key',
      conflicts: 'conflictId, operationId, entityId',
      backupStaging: 'id',
      customWords: 'wordId, linkedLexemeId, lemmaNfc, searchCasefold, savedToDeck, updatedAtUtc',
      decks: 'deckId, name, updatedAtUtc',
      vocabItems: 'wordId, deckId, lemmaNfc, pos, level, favorite, reviewProvenance, updatedAtUtc',
      reviewCards: 'cardId, wordId, skill, dueAtUtc, state',
      learningEvents: 'eventId, wordId, skill, occurredAtUtc, synced',
      studySessions: 'sessionId, completedAtUtc, mode',
      grammarLessons: 'lessonId, level, topicTag, caseTag, status, updatedAtUtc',
      grammarPublishedSnapshots: 'snapshotKey, lessonId, publishedVersion, publishedAtUtc',
      grammarProgress: 'lessonId, bookmarked, updatedAtUtc',
      notebookEntries: 'noteId, dateIso, kapitelId, updatedAtUtc',
      curriculumState: 'id',
      translationAttempts: 'attemptId, itemId, direction, occurredAtUtc',
      personalVariants: 'variantId, itemId, direction',
      mistakes: 'mistakeId, itemId, direction, level, resolved, updatedAtUtc',
      gamificationProfile: 'id',
      customSessionState: 'id',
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

const STARTER_PERSONAL_DECK_ID = 'deck-personal-a1-starter';

export async function ensureStarterPersonalDeck(uid: string): Promise<{
  decks: DeckRecord[];
  vocabItems: StudyVocabRecord[];
}> {
  const db = getUserOfflineDb(uid);
  const now = new Date().toISOString();

  if ((await db.decks.count()) === 0) {
    const starterDeck: DeckRecord = {
      deckId: STARTER_PERSONAL_DECK_ID,
      name: 'Bộ tự học A1 · Khởi đầu (Personal)',
      descriptionVi: 'Bộ từ tự học cá nhân khởi tạo sẵn để luyện Flashcards, Mạo từ, Số nhiều, Chia động từ và FSRS offline.',
      level: 'A1',
      updatedAtUtc: now,
    };

    const starterWords: StudyVocabRecord[] = [
      {
        wordId: 'p-w-name',
        deckId: STARTER_PERSONAL_DECK_ID,
        lemmaNfc: 'Name',
        article: 'der',
        plural: 'Namen',
        pos: 'noun',
        level: 'A1',
        meaningVi: 'tên, họ tên',
        exampleDe: 'Mein Name ist Minh.',
        exampleVi: 'Tên tôi là Minh.',
        favorite: true,
        reviewProvenance: 'Personal',
        contentVersion: 'personal-v1',
        updatedAtUtc: now,
      },
      {
        wordId: 'p-w-heissen',
        deckId: STARTER_PERSONAL_DECK_ID,
        lemmaNfc: 'heißen',
        article: null,
        plural: null,
        pos: 'verb',
        level: 'A1',
        meaningVi: 'tên là, được gọi là',
        conjugationPraesens: { ich: 'heiße', du: 'heißt', 'er/sie/es': 'heißt', wir: 'heißen' },
        partizipII: 'geheißen',
        auxiliary: 'haben',
        exampleDe: 'Ich heiße Minh.',
        exampleVi: 'Tôi tên là Minh.',
        favorite: false,
        reviewProvenance: 'Personal',
        contentVersion: 'personal-v1',
        updatedAtUtc: now,
      },
      {
        wordId: 'p-w-wohnen',
        deckId: STARTER_PERSONAL_DECK_ID,
        lemmaNfc: 'wohnen',
        article: null,
        plural: null,
        pos: 'verb',
        level: 'A1',
        meaningVi: 'sống, cư trú',
        conjugationPraesens: { ich: 'wohne', du: 'wohnst', 'er/sie/es': 'wohnt', wir: 'wohnen' },
        partizipII: 'gewohnt',
        auxiliary: 'haben',
        exampleDe: 'Ich wohne in München.',
        exampleVi: 'Tôi sống ở München.',
        favorite: false,
        reviewProvenance: 'Personal',
        contentVersion: 'personal-v1',
        updatedAtUtc: now,
      },
      {
        wordId: 'p-w-sprechen',
        deckId: STARTER_PERSONAL_DECK_ID,
        lemmaNfc: 'sprechen',
        article: null,
        plural: null,
        pos: 'verb',
        level: 'A1',
        meaningVi: 'nói, trò chuyện',
        conjugationPraesens: { ich: 'spreche', du: 'sprichst', 'er/sie/es': 'spricht', wir: 'sprechen' },
        partizipII: 'gesprochen',
        auxiliary: 'haben',
        exampleDe: 'Sprichst du schon ein bisschen Deutsch?',
        exampleVi: 'Bạn đã nói được một chút tiếng Đức chưa?',
        favorite: false,
        reviewProvenance: 'Personal',
        contentVersion: 'personal-v1',
        updatedAtUtc: now,
      },
      {
        wordId: 'p-w-ausbildung',
        deckId: STARTER_PERSONAL_DECK_ID,
        lemmaNfc: 'Ausbildung',
        article: 'die',
        plural: 'Ausbildungen',
        pos: 'noun',
        level: 'A1',
        meaningVi: 'đào tạo nghề (Ausbildung)',
        exampleDe: 'Ich mache eine Ausbildung in Deutschland.',
        exampleVi: 'Tôi học nghề tại Đức.',
        favorite: true,
        reviewProvenance: 'Personal',
        contentVersion: 'personal-v1',
        updatedAtUtc: now,
      },
      {
        wordId: 'p-w-apfel',
        deckId: STARTER_PERSONAL_DECK_ID,
        lemmaNfc: 'Apfel',
        article: 'der',
        plural: 'Äpfel',
        pos: 'noun',
        level: 'A1',
        meaningVi: 'quả táo',
        synonyms: ['trái táo'],
        exampleDe: 'Ich esse jeden Morgen einen Apfel.',
        exampleVi: 'Mỗi sáng tôi ăn một quả táo.',
        favorite: true,
        reviewProvenance: 'Personal',
        contentVersion: 'personal-v1',
        updatedAtUtc: now,
      },
      {
        wordId: 'p-w-buch',
        deckId: STARTER_PERSONAL_DECK_ID,
        lemmaNfc: 'Buch',
        article: 'das',
        plural: 'Bücher',
        pos: 'noun',
        level: 'A1',
        meaningVi: 'quyển sách',
        exampleDe: 'Das Buch ist sehr interessant.',
        exampleVi: 'Quyển sách này rất thú vị.',
        favorite: false,
        reviewProvenance: 'Personal',
        contentVersion: 'personal-v1',
        updatedAtUtc: now,
      },
      {
        wordId: 'p-w-gehen',
        deckId: STARTER_PERSONAL_DECK_ID,
        lemmaNfc: 'gehen',
        article: null,
        plural: null,
        pos: 'verb',
        level: 'A1',
        meaningVi: 'đi, đi bộ',
        conjugationPraesens: { ich: 'gehe', du: 'gehst', 'er/sie/es': 'geht', wir: 'gehen' },
        partizipII: 'gegangen',
        auxiliary: 'sein',
        exampleDe: 'Wir gehen heute zur Berufsschule.',
        exampleVi: 'Hôm nay chúng tôi đi tới trường nghề.',
        favorite: true,
        reviewProvenance: 'Personal',
        contentVersion: 'personal-v1',
        updatedAtUtc: now,
      },
    ];

    await db.transaction('rw', db.decks, db.vocabItems, async () => {
      await db.decks.put(starterDeck);
      await db.vocabItems.bulkPut(starterWords);
    });
  }

  // Pull any words saved from Phase 4 Dictionary into the user's personal deck without duplicating
  const savedCustom = (await db.customWords.toArray()).filter((c) => c.savedToDeck);
  if (savedCustom.length > 0) {
    const existingIds = new Set((await db.vocabItems.toArray()).map((v) => v.wordId));
    const toInsert: StudyVocabRecord[] = [];
    for (const cw of savedCustom) {
      if (!existingIds.has(cw.wordId)) {
        toInsert.push({
          wordId: cw.wordId,
          deckId: STARTER_PERSONAL_DECK_ID,
          lemmaNfc: cw.lemmaNfc,
          article: cw.article ?? null,
          plural: null,
          pos: cw.pos || 'noun',
          level: 'A1',
          meaningVi: cw.meaningVi,
          notesVi: cw.notesVi,
          exampleDe: cw.exampleDe,
          favorite: false,
          reviewProvenance: 'Personal',
          contentVersion: 'personal-v1',
          updatedAtUtc: cw.updatedAtUtc,
        });
      }
    }
    if (toInsert.length > 0) {
      await db.vocabItems.bulkPut(toInsert);
    }
  }

  return {
    decks: await db.decks.toArray(),
    vocabItems: await db.vocabItems.toArray(),
  };
}

/**
 * Atomic offline-first learning event + FSRS card commit (UID-scoped).
 * Persists immutable LearningEvent, updates tentative FsrsCardRecord, and queues outbox op when signed in.
 */
export async function recordLearningEventOfflineAtomic(
  uid: string,
  event: LearningEventRecord,
  nextCard: FsrsCardRecord,
  options?: { queueSync?: boolean },
): Promise<void> {
  const db = getUserOfflineDb(uid);
  const existingEv = await db.learningEvents.get(event.eventId);
  if (existingEv) return; // Idempotent guard on client

  if (options?.queueSync === false) {
    await db.transaction('rw', db.learningEvents, db.reviewCards, async () => {
      await db.learningEvents.put(event);
      await db.reviewCards.put(nextCard);
    });
    return;
  }

  const deviceId = await getOrCreateDeviceId(uid);
  const meta = await getSyncMeta(uid);
  const op: OutboxRecord = {
    operationId: `le-${event.eventId}`,
    deviceId,
    entityType: 'learningEvent',
    entityId: event.eventId,
    operationType: 'Upsert',
    baseRevision: 0,
    schemaVersion: 1,
    epoch: meta.epoch,
    payload: event,
    clientTimestampUtc: event.occurredAtUtc,
    attempts: 0,
    lastError: null,
    queuedAtUtc: event.occurredAtUtc,
  };

  await db.transaction('rw', db.learningEvents, db.reviewCards, db.outbox, async () => {
    await db.learningEvents.put(event);
    await db.reviewCards.put(nextCard);
    await db.outbox.put(op);
  });
}

export async function saveStudySessionOffline(uid: string, session: StudySessionRecord): Promise<void> {
  const db = getUserOfflineDb(uid);
  await db.studySessions.put(session);
}
