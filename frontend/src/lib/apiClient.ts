import axios, { AxiosError, type AxiosInstance } from 'axios';
import { getFreshFirebaseIdToken } from '@/lib/firebaseAuth';
import type { AiAdvisoryFeedback, AiQuotaStatus, DeterministicGradeOutput } from '@/lib/translationEngine';
import type { AssistantIntent, SentenceAnalysisResult } from '@/lib/sentenceAnalyzer';
import type { TranslationDirection } from '@/lib/offlineDb';

export interface CurriculumSelectionDto {
  track: string;
  textbookSeries?: string | null;
  edition?: string | null;
  isbn?: string | null;
  editionVerified: boolean;
  activeLevel: string;
  activeTopicId: string;
}

export interface UserSettingsDto {
  entityId: string;
  schemaVersion: number;
  revision: number;
  deleted: boolean;
  updatedAtUtc: string;
  displayName: string;
  theme: 'light' | 'dark' | 'system';
  learningGoal: string;
  dailyTargetMinutes: number;
  animationsEnabled: boolean;
  audioEnabled: boolean;
  uiLanguage: 'vi' | 'de' | 'en';
  curriculum: CurriculumSelectionDto;
}

export interface UserProfileDto {
  uid: string;
  email?: string | null;
  displayName: string;
  settings: UserSettingsDto;
  currentEpoch: number;
  minAcceptedEpoch: number;
  serverTimeUtc: string;
}

export interface SyncOperationDto {
  operationId: string;
  deviceId: string;
  entityType: string;
  entityId: string;
  operationType: 'Upsert' | 'Delete';
  baseRevision: number;
  schemaVersion: number;
  epoch: number;
  payload?: unknown;
  clientTimestampUtc: string;
}

export interface SyncConflictDetailDto {
  serverRevision: number;
  serverDeleted: boolean;
  serverSnapshot?: UserSettingsDto | null;
  reason: string;
}

export interface SyncPushItemResultDto {
  operationId: string;
  status: 'Applied' | 'DuplicateReplay' | 'Conflict' | 'TombstoneRejected' | 'StaleEpoch';
  revision: number;
  changeId?: string | null;
  conflict?: SyncConflictDetailDto | null;
}

export interface SyncPushResponseDto {
  currentEpoch: number;
  minAcceptedEpoch: number;
  serverTimeUtc: string;
  results: SyncPushItemResultDto[];
}

export interface SyncChangeDto {
  changeId: string;
  entityType: string;
  entityId: string;
  revision: number;
  deleted: boolean;
  epoch: number;
  operationId: string;
  updatedAtUtc: string;
  snapshot?: UserSettingsDto | null;
}

export interface SyncPullResponseDto {
  currentEpoch: number;
  minAcceptedEpoch: number;
  serverTimeUtc: string;
  changes: SyncChangeDto[];
  nextCursor?: string | null;
  hasMore: boolean;
}

export interface SyncCheckpointResponseDto {
  checkpointId: string;
  currentEpoch: number;
  minAcceptedEpoch: number;
  serverTimeUtc: string;
  page: number;
  pageSize: number;
  hasMore: boolean;
  entities: SyncChangeDto[];
  latestCursor?: string | null;
}

export interface BackupEnvelopeDto {
  schemaVersion: string;
  uid: string;
  exportedAtUtc: string;
  contentVersions: Record<string, string>;
  recordCounts: { settings: number; syncChanges: number; operationReceipts: number; devices: number };
  payload: {
    settings?: UserSettingsDto | null;
    devices: unknown[];
    retention: { currentEpoch: number; minAcceptedEpoch: number; updatedAtUtc: string };
  };
  sha256Digest: string;
}

export interface RestorePreviewResponseDto {
  valid: boolean;
  dryRun: boolean;
  checksumValid: boolean;
  uidMatchesPrincipal: boolean;
  mode: string;
  errors: string[];
  diffs: { field: string; currentValue: string; incomingValue: string; hasConflict: boolean }[];
}

export interface RestoreExecuteResponseDto {
  restored: boolean;
  mode: string;
  newSettingsRevision: number;
  currentEpoch: number;
  restoredAtUtc: string;
}

export interface RetentionStatusDto {
  currentEpoch: number;
  minAcceptedEpoch: number;
  compactionCandidateDays: number;
  safeCompactionEligible: boolean;
  compactionBlockReason: string;
  receiptCount: number;
  changeCount: number;
}

export type ColdStartListener = (slow: boolean) => void;

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:5080';

let coldStartListener: ColdStartListener | null = null;
export function setColdStartListener(fn: ColdStartListener | null) {
  coldStartListener = fn;
}

export function createApiClient(tokenProvider: (forceRefresh?: boolean) => Promise<string | null> = getFreshFirebaseIdToken): AxiosInstance {
  const instance = axios.create({
    baseURL: API_BASE_URL,
    timeout: 15_000,
    headers: { 'Content-Type': 'application/json' },
  });

  instance.interceptors.request.use(async (config) => {
    const token = await tokenProvider(false);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const timer = setTimeout(() => coldStartListener?.(true), 2500);
    (config as unknown as { __coldTimer?: ReturnType<typeof setTimeout> }).__coldTimer = timer;
    return config;
  });

  instance.interceptors.response.use(
    (resp) => {
      const t = (resp.config as unknown as { __coldTimer?: ReturnType<typeof setTimeout> }).__coldTimer;
      if (t) clearTimeout(t);
      coldStartListener?.(false);
      return resp;
    },
    async (error: AxiosError) => {
      const cfg = error.config as (typeof error.config & { __coldTimer?: ReturnType<typeof setTimeout>; __retriedAuth?: boolean }) | undefined;
      if (cfg?.__coldTimer) clearTimeout(cfg.__coldTimer);
      coldStartListener?.(false);

      // Refresh ID token once on 401 before reporting session expired
      if (error.response?.status === 401 && cfg && !cfg.__retriedAuth) {
        cfg.__retriedAuth = true;
        const freshToken = await tokenProvider(true);
        if (freshToken) {
          cfg.headers.Authorization = `Bearer ${freshToken}`;
          return instance.request(cfg);
        }
      }
      return Promise.reject(error);
    },
  );

  return instance;
}

export const apiClient = createApiClient();

export const deutschQuestApi = {
  getMe: async (client: AxiosInstance = apiClient) => (await client.get<UserProfileDto>('/api/v1/me')).data,
  getSettings: async (client: AxiosInstance = apiClient) =>
    (await client.get<UserSettingsDto>('/api/v1/profile/settings')).data,
  updateSettings: async (payload: Partial<UserSettingsDto> & { baseRevision?: number; operationId?: string; deviceId?: string }, client: AxiosInstance = apiClient) =>
    (await client.put<UserSettingsDto>('/api/v1/profile/settings', payload)).data,
  pushSync: async (
    body: { deviceId: string; epoch: number; oldestPendingEventUtc?: string | null; operations: SyncOperationDto[] },
    client: AxiosInstance = apiClient,
  ) => (await client.post<SyncPushResponseDto>('/api/v1/sync/push', body)).data,
  pullSync: async (params: { cursor?: string | null; limit?: number; epoch?: number; deviceId?: string }, client: AxiosInstance = apiClient) =>
    (await client.get<SyncPullResponseDto>('/api/v1/sync/pull', { params })).data,
  getCheckpoint: async (page = 1, pageSize = 25, client: AxiosInstance = apiClient) =>
    (await client.get<SyncCheckpointResponseDto>('/api/v1/sync/checkpoint', { params: { page, pageSize } })).data,
  exportBackup: async (client: AxiosInstance = apiClient) =>
    (await client.get<BackupEnvelopeDto>('/api/v1/backup/export')).data,
  previewRestore: async (backup: BackupEnvelopeDto, mode: 'merge' | 'replace', client: AxiosInstance = apiClient) =>
    (await client.post<RestorePreviewResponseDto>('/api/v1/backup/preview', { backup, mode })).data,
  executeRestore: async (backup: BackupEnvelopeDto, mode: 'merge' | 'replace', confirmed: boolean, client: AxiosInstance = apiClient) =>
    (await client.post<RestoreExecuteResponseDto>('/api/v1/backup/restore', { backup, mode, confirmed })).data,
  getRetentionStatus: async (client: AxiosInstance = apiClient) =>
    (await client.get<RetentionStatusDto>('/api/v1/retention/status')).data,
  getAiQuota: async (client: AxiosInstance = apiClient) =>
    (await client.get<AiQuotaStatus>('/api/v1/ai/quota')).data,
  evaluateTranslation: async (
    body: {
      itemId: string;
      direction: TranslationDirection;
      sourcePrompt: string;
      userAnswer: string;
      acceptedAnswers: string[];
      personalVariants?: string[];
      validGrammarIds?: string[];
      requestAiAdvisory: boolean;
      consentGranted: boolean;
    },
    client: AxiosInstance = apiClient,
  ) =>
    (
      await client.post<{
        deterministic: DeterministicGradeOutput;
        aiAdvisory: AiAdvisoryFeedback | null;
        aiQuota: AiQuotaStatus;
      }>('/api/v1/translation/evaluate', body)
    ).data,
  askAssistant: async (
    body: {
      intent: AssistantIntent;
      userQuery: string;
      context?: { activeLevel?: string; activeKapitelId?: string; currentWord?: string; currentTopic?: string; recentErrorTag?: string };
      validGrammarIds?: string[];
      consentGranted: boolean;
    },
    client: AxiosInstance = apiClient,
  ) =>
    (
      await client.post<{
        intent: AssistantIntent;
        answerVi: string;
        grammarRefs: string[];
        drafts: { draftType: string; prompt: string; suggestedAnswer: string; noteVi: string; isDraftOnly: boolean }[];
        isAdvisoryOnly: boolean;
        fromCache: boolean;
        modelUsed: string;
        aiQuota: AiQuotaStatus;
      }>('/api/v1/ai/assistant', body)
    ).data,
  analyzeSentence: async (
    body: {
      sentence: string;
      validGrammarIds?: string[];
      requestAi: boolean;
      consentGranted: boolean;
    },
    client: AxiosInstance = apiClient,
  ) => (await client.post<SentenceAnalysisResult>('/api/v1/ai/analyze-sentence', body)).data,
};
