import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  Download,
  FileCheck2,
  LogOut,
  RefreshCw,
  Save,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  deutschQuestApi,
  type BackupEnvelopeDto,
  type RestorePreviewResponseDto,
  type UserSettingsDto,
} from '@/lib/apiClient';
import { getUserOfflineDb } from '@/lib/offlineDb';
import { useAuthSyncStore } from '@/store/useAuthSyncStore';
import { usePrototype } from '@/context/PrototypeContext';
import { Badge, Button } from '@/components/ui/Primitives';
import { Dialog, SheetContent } from '@/components/ui/sheet';

const SURFACE_CARD =
  'rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-card)]';

const settingsSchema = z.object({
  displayName: z.string().trim().min(1, 'Vui lòng nhập tên hiển thị').max(100, 'Tối đa 100 ký tự'),
  theme: z.enum(['light', 'dark', 'system']),
  learningGoal: z.string().trim().min(1, 'Vui lòng nhập mục tiêu học').max(200, 'Tối đa 200 ký tự'),
  dailyTargetMinutes: z.number().int().min(5, 'Tối thiểu 5 phút').max(240, 'Tối đa 240 phút'),
  animationsEnabled: z.boolean(),
  audioEnabled: z.boolean(),
  uiLanguage: z.enum(['vi', 'de', 'en']),
  activeLevel: z.enum(['A1', 'A2', 'B1', 'B2']),
  activeTopicId: z.string().trim().min(1, 'Vui lòng chọn mã chủ đề').max(80),
});

type SettingsFormValues = z.infer<typeof settingsSchema>;

function applyThemePreference(theme: 'light' | 'dark' | 'system', setTheme: (m: 'light' | 'dark') => void) {
  if (theme === 'system') {
    const prefersDark =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    setTheme(prefersDark ? 'dark' : 'light');
  } else {
    setTheme(theme);
  }
}

export const SettingsPage: React.FC = () => {
  const {
    profile,
    settings,
    syncStatus,
    syncMessage,
    pendingCount,
    conflicts,
    lastSyncedAtUtc,
    saveSettings,
    triggerSync,
    resolveConflict,
    signOutSafely,
    refreshProfileAndLocalState,
  } = useAuthSyncStore();
  const { setTheme, announce } = usePrototype();

  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const [exportedBackup, setExportedBackup] = useState<BackupEnvelopeDto | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [incomingBackup, setIncomingBackup] = useState<BackupEnvelopeDto | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [restorePreview, setRestorePreview] = useState<RestorePreviewResponseDto | null>(null);
  const [restoreConfirmed, setRestoreConfirmed] = useState(false);
  const [restoreStatusMsg, setRestoreStatusMsg] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const retentionQuery = useQuery({
    queryKey: ['retention-status', profile?.uid],
    queryFn: () => deutschQuestApi.getRetentionStatus(),
    enabled: Boolean(profile?.uid) && syncStatus !== 'offline',
    retry: 0,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      displayName: settings?.displayName ?? profile?.displayName ?? 'Học viên DeutschQuest',
      theme: settings?.theme ?? 'system',
      learningGoal: settings?.learningGoal ?? 'Đạt B2 và du học nghề Ausbildung tại Đức',
      dailyTargetMinutes: settings?.dailyTargetMinutes ?? 20,
      animationsEnabled: settings?.animationsEnabled ?? true,
      audioEnabled: settings?.audioEnabled ?? true,
      uiLanguage: settings?.uiLanguage ?? 'vi',
      activeLevel: (settings?.curriculum?.activeLevel as 'A1' | 'A2' | 'B1' | 'B2') ?? 'A1',
      activeTopicId: settings?.curriculum?.activeTopicId ?? 'a1-kapitel-1',
    },
  });

  const isLocalOnly = !profile;
  const [localSettings, setLocalSettings] = useState<UserSettingsDto | null>(null);
  const effectiveSettings = settings ?? localSettings;

  useEffect(() => {
    if (settings) return;
    let active = true;
    void (async () => {
      const db = getUserOfflineDb('guest-local');
      const stored = await db.settings.get('main');
      if (!active) return;
      const fallback: UserSettingsDto = stored ?? {
        entityId: 'main',
        displayName: 'Người học Local',
        theme: 'light',
        learningGoal: 'Đạt A1–B2 cho chương trình du học nghề Ausbildung tại Đức',
        dailyTargetMinutes: 20,
        animationsEnabled: true,
        audioEnabled: true,
        uiLanguage: 'vi',
        curriculum: {
          track: 'A1-B2-Ausbildung',
          textbookSeries: 'Netzwerk neu',
          edition: null,
          isbn: null,
          editionVerified: false,
          activeLevel: 'A1',
          activeTopicId: 'a1-kapitel-1',
        },
        schemaVersion: 1,
        revision: 1,
        deleted: false,
        updatedAtUtc: new Date().toISOString(),
      };
      setLocalSettings(fallback);
    })();
    return () => {
      active = false;
    };
  }, [settings]);

  useEffect(() => {
    if (!effectiveSettings) return;
    reset({
      displayName: effectiveSettings.displayName,
      theme: effectiveSettings.theme,
      learningGoal: effectiveSettings.learningGoal,
      dailyTargetMinutes: effectiveSettings.dailyTargetMinutes,
      animationsEnabled: effectiveSettings.animationsEnabled,
      audioEnabled: effectiveSettings.audioEnabled,
      uiLanguage: effectiveSettings.uiLanguage,
      activeLevel: (['A1', 'A2', 'B1', 'B2'].includes(effectiveSettings.curriculum.activeLevel)
        ? effectiveSettings.curriculum.activeLevel
        : 'A1') as 'A1' | 'A2' | 'B1' | 'B2',
      activeTopicId: effectiveSettings.curriculum.activeTopicId || 'a1-kapitel-1',
    });
  }, [effectiveSettings, reset]);

  const onSubmit = async (values: SettingsFormValues) => {
    if (!effectiveSettings) return;
    setSaveFeedback(null);

    const nextDto: UserSettingsDto = {
      ...effectiveSettings,
      displayName: values.displayName,
      theme: values.theme,
      learningGoal: values.learningGoal,
      dailyTargetMinutes: values.dailyTargetMinutes,
      animationsEnabled: values.animationsEnabled,
      audioEnabled: values.audioEnabled,
      uiLanguage: values.uiLanguage,
      curriculum: {
        ...effectiveSettings.curriculum,
        editionVerified: false,
        activeLevel: values.activeLevel,
        activeTopicId: values.activeTopicId,
      },
      updatedAtUtc: new Date().toISOString(),
    };

    applyThemePreference(values.theme, setTheme);
    if (isLocalOnly) {
      const db = getUserOfflineDb('guest-local');
      await db.settings.put(nextDto);
      setLocalSettings(nextDto);
      useAuthSyncStore.setState({ settings: nextDto });
      setSaveFeedback('Đã lưu cài đặt cá nhân vào IndexedDB Local (không cần đăng nhập).');
      announce('Đã lưu cài đặt cá nhân cục bộ.');
      return;
    }

    const result = await saveSettings(nextDto);
    if (result.savedLocally && result.synced) {
      setSaveFeedback('Đã lưu và đồng bộ lên Firestore thành công.');
      announce('Đã lưu cài đặt và đồng bộ lên máy chủ.');
    } else if (result.savedLocally) {
      setSaveFeedback('Đã lưu an toàn vào IndexedDB cục bộ (outbox). Sẽ tự động đồng bộ khi có kết nối.');
      announce('Đã lưu cục bộ ngoại tuyến.');
    }
  };

  const handleExportBackup = async () => {
    setBackupError(null);
    setBusyAction('export');
    try {
      if (isLocalOnly) {
        const db = getUserOfflineDb('guest-local');
        const [
          savedSettings,
          vocabItems,
          reviewCards,
          learningEvents,
          studySessions,
          grammarProgress,
          notebookEntries,
          mistakes,
          gamification,
        ] = await Promise.all([
          db.settings.get('main'),
          db.vocabItems.toArray(),
          db.reviewCards.toArray(),
          db.learningEvents.toArray(),
          db.studySessions.toArray(),
          db.grammarProgress.toArray(),
          db.notebookEntries.toArray(),
          db.mistakes.toArray(),
          db.gamificationProfile.get('main'),
        ]);
        const localDump = {
          schemaVersion: 'local-1.0.0',
          uid: 'guest-local',
          exportedAtUtc: new Date().toISOString(),
          counts: {
            vocabItems: vocabItems.length,
            reviewCards: reviewCards.length,
            learningEvents: learningEvents.length,
            studySessions: studySessions.length,
            grammarProgress: grammarProgress.length,
            notebookEntries: notebookEntries.length,
            mistakes: mistakes.length,
          },
          data: {
            settings: savedSettings ?? effectiveSettings,
            vocabItems,
            reviewCards,
            learningEvents,
            studySessions,
            grammarProgress,
            notebookEntries,
            mistakes,
            gamification,
          },
        };
        if (typeof window !== 'undefined' && typeof URL.createObjectURL === 'function') {
          const blob = new Blob([JSON.stringify(localDump, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `deutschquest-local-backup-${new Date().toISOString().slice(0, 10)}.json`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
        }
        setSaveFeedback(
          `Đã xuất sao lưu Local JSON (${vocabItems.length} từ, ${reviewCards.length} thẻ FSRS, ${notebookEntries.length} ghi chú, ${mistakes.length} lỗi).`,
        );
        announce('Đã xuất bản sao lưu Local JSON.');
        return;
      }

      const envelope = await deutschQuestApi.exportBackup();
      setExportedBackup(envelope);
      if (profile?.uid) {
        await getUserOfflineDb(profile.uid).backupStaging.put({
          id: 'latest-preview',
          backup: envelope,
          stagedAtUtc: new Date().toISOString(),
        });
      }

      if (typeof window !== 'undefined' && typeof URL.createObjectURL === 'function') {
        const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `deutschquest-backup-${envelope.uid}-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }
      announce('Đã xuất bản sao lưu JSON kèm mã băm SHA-256.');
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Không thể xuất bản sao lưu.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleBackupFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setBackupError(null);
    setRestorePreview(null);
    setRestoreConfirmed(false);
    setRestoreStatusMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 256 * 1024) {
      setBackupError('Tệp sao lưu vượt quá giới hạn 256 KiB.');
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupEnvelopeDto;
      setIncomingBackup(parsed);
    } catch {
      setBackupError('Tệp JSON không hợp lệ.');
    }
  };

  const handlePreviewRestore = async (targetBackup?: BackupEnvelopeDto) => {
    const source = targetBackup ?? incomingBackup ?? exportedBackup;
    if (!source) {
      setBackupError('Hãy chọn tệp sao lưu JSON hoặc xuất bản sao lưu trước.');
      return;
    }
    setIncomingBackup(source);
    setBackupError(null);
    setRestoreConfirmed(false);
    setRestoreStatusMsg(null);
    setBusyAction('preview');
    try {
      const preview = await deutschQuestApi.previewRestore(source, restoreMode);
      setRestorePreview(preview);
      announce(preview.valid ? 'Xem trước khôi phục hợp lệ (chưa ghi dữ liệu).' : 'Bản sao lưu có lỗi kiểm tra.');
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Không thể xem trước khôi phục.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleExecuteRestore = async () => {
    if (!incomingBackup || !restorePreview?.valid || !restoreConfirmed) return;
    setBackupError(null);
    setBusyAction('restore');
    try {
      const res = await deutschQuestApi.executeRestore(incomingBackup, restoreMode, true);
      setRestoreStatusMsg(
        `Khôi phục thành công (chế độ ${res.mode}, revision mới #${res.newSettingsRevision}, epoch #${res.currentEpoch}).`,
      );
      setRestoreConfirmed(false);
      if (profile) {
        await refreshProfileAndLocalState(profile.uid, profile.email ?? null, profile.displayName);
      }
      announce('Đã khôi phục dữ liệu thành công.');
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Khôi phục thất bại.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleLogoutClick = () => {
    if (pendingCount > 0 || conflicts.length > 0) {
      setLogoutModalOpen(true);
    } else {
      void signOutSafely();
    }
  };

  const syncTone: 'mint' | 'fox' | 'error' =
    syncStatus === 'idle'
      ? 'mint'
      : syncStatus === 'conflict' || syncStatus === 'stale_epoch' || syncStatus === 'error'
        ? 'error'
        : 'fox';

  const syncLabel =
    syncStatus === 'idle'
      ? 'Đã đồng bộ'
      : syncStatus === 'syncing'
        ? 'Đang đồng bộ...'
        : syncStatus === 'offline'
          ? 'Ngoại tuyến (Outbox cục bộ)'
          : syncStatus === 'conflict'
            ? `Có ${conflicts.length} xung đột cần xử lý`
            : syncStatus === 'stale_epoch'
              ? 'Cần đối chiếu checkpoint (>180 ngày)'
              : 'Lỗi đồng bộ — chờ thử lại';

  return (
    <div className="space-y-6" data-testid="settings-page">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Badge tone="blue">Dữ liệu thật · Phase 3</Badge>
            <span data-testid="sync-status-badge">
              <Badge tone={syncTone}>{syncLabel}</Badge>
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Cài đặt &amp; Đồng bộ cá nhân
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Hồ sơ được lưu tách biệt theo UID <code className="font-mono text-xs">{profile?.uid}</code> qua .NET 10 API và Dexie IndexedDB.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => void triggerSync()}
            disabled={syncStatus === 'syncing'}
            data-testid="sync-now-button"
          >
            <RefreshCw className={`h-4 w-4 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Đồng bộ ngay ({pendingCount})</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={handleLogoutClick}
            data-testid="settings-logout-button"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Đăng xuất</span>
          </Button>
        </div>
      </div>

      {/* Sync Conflict Review Panel (never silent overwrite) */}
      {conflicts.length > 0 && (
        <section
          aria-label="Xung đột đồng bộ"
          className={`${SURFACE_CARD} p-5 border-[var(--brand-error)]/50 bg-[var(--brand-error-soft)]/40 space-y-4`}
          data-testid="conflict-panel"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-[var(--brand-error)] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Phát hiện xung đột đồng bộ ({conflicts.length})
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Hệ thống không tự động ghi đè dữ liệu của bạn. Hãy đối chiếu bản cục bộ và bản trên máy chủ rồi chọn quyết định.
              </p>
            </div>
          </div>

          {conflicts.map((c) => (
            <div
              key={c.conflictId}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3"
              data-testid={`conflict-item-${c.conflictId}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                <span>Lý do: <strong className="text-[var(--text-primary)]">{c.reason}</strong></span>
                <span>Server revision: #{c.serverRevision}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl border border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)]/40 p-3 space-y-1">
                  <div className="text-xs font-bold uppercase text-[var(--brand-primary-ink)]">Bản cục bộ (Thiết bị này)</div>
                  <p><strong>Tên:</strong> {c.localPayload.displayName}</p>
                  <p><strong>Giao diện:</strong> {c.localPayload.theme}</p>
                  <p><strong>Mục tiêu:</strong> {c.localPayload.learningGoal}</p>
                  <p><strong>Thời lượng/ngày:</strong> {c.localPayload.dailyTargetMinutes} phút</p>
                </div>

                <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)]/70 p-3 space-y-1">
                  <div className="text-xs font-bold uppercase text-[var(--text-secondary)]">Bản máy chủ (Firestore)</div>
                  {c.serverSnapshot ? (
                    <>
                      <p><strong>Tên:</strong> {c.serverSnapshot.displayName}</p>
                      <p><strong>Giao diện:</strong> {c.serverSnapshot.theme}</p>
                      <p><strong>Mục tiêu:</strong> {c.serverSnapshot.learningGoal}</p>
                      <p><strong>Thời lượng/ngày:</strong> {c.serverSnapshot.dailyTargetMinutes} phút</p>
                    </>
                  ) : (
                    <p className="text-[var(--text-secondary)] italic">Không có snapshot từ máy chủ (đã xóa hoặc tombstone).</p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => void resolveConflict(c.conflictId, 'keep_local')}
                  data-testid="conflict-keep-local"
                >
                  Giữ bản cục bộ (Rebase &amp; đồng bộ)
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void resolveConflict(c.conflictId, 'accept_server')}
                  data-testid="conflict-accept-server"
                >
                  Chấp nhận bản máy chủ
                </Button>
              </div>
            </div>
          ))}
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Settings Form */}
        <section className={`${SURFACE_CARD} p-5 sm:p-6 lg:col-span-2`}>
          <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-5" data-testid="settings-form">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div>
                <h2 className="text-lg font-bold text-[var(--text-primary)]">Hồ sơ &amp; Tùy chọn học tập</h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Revision hiện tại: #{settings?.revision ?? 0} · Tài khoản: {profile?.email ?? profile?.uid}
                </p>
              </div>
            </div>

            {saveFeedback && (
              <div
                role="status"
                className="rounded-xl border border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)] px-3.5 py-2.5 text-sm text-[var(--brand-primary-ink)] flex items-center gap-2"
                data-testid="settings-save-feedback"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{saveFeedback}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="displayName" className="block text-sm font-semibold text-[var(--text-primary)]">
                  Tên hiển thị
                </label>
                <input
                  id="displayName"
                  type="text"
                  {...register('displayName')}
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
                />
                {errors.displayName && (
                  <p className="text-xs text-[var(--brand-error)]">{errors.displayName.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="dailyTargetMinutes" className="block text-sm font-semibold text-[var(--text-primary)]">
                  Thời lượng học mỗi ngày (phút)
                </label>
                <input
                  id="dailyTargetMinutes"
                  type="number"
                  min={5}
                  max={240}
                  {...register('dailyTargetMinutes', { valueAsNumber: true })}
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
                />
                {errors.dailyTargetMinutes && (
                  <p className="text-xs text-[var(--brand-error)]">{errors.dailyTargetMinutes.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="learningGoal" className="block text-sm font-semibold text-[var(--text-primary)]">
                Mục tiêu học tập
              </label>
              <input
                id="learningGoal"
                type="text"
                {...register('learningGoal')}
                className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
              />
              {errors.learningGoal && (
                <p className="text-xs text-[var(--brand-error)]">{errors.learningGoal.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="theme" className="block text-sm font-semibold text-[var(--text-primary)]">
                  Giao diện (Theme)
                </label>
                <select
                  id="theme"
                  {...register('theme')}
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
                >
                  <option value="light">Sáng (Light)</option>
                  <option value="dark">Tối (Dark)</option>
                  <option value="system">Theo hệ thống (System)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="uiLanguage" className="block text-sm font-semibold text-[var(--text-primary)]">
                  Ngôn ngữ giao diện
                </label>
                <select
                  id="uiLanguage"
                  {...register('uiLanguage')}
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
                >
                  <option value="vi">Tiếng Việt</option>
                  <option value="de">Deutsch</option>
                  <option value="en">English</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-3 cursor-pointer min-h-[44px]">
                <input type="checkbox" {...register('animationsEnabled')} className="h-4 w-4 accent-[var(--brand-primary)]" />
                <span className="text-sm font-medium text-[var(--text-primary)]">Bật chuyển động giao diện</span>
              </label>
              <label className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-3 cursor-pointer min-h-[44px]">
                <input type="checkbox" {...register('audioEnabled')} className="h-4 w-4 accent-[var(--brand-primary)]" />
                <span className="text-sm font-medium text-[var(--text-primary)]">Bật âm thanh phát âm</span>
              </label>
            </div>

            {/* Curriculum Selection Contract */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">Hợp đồng lựa chọn giáo trình (Curriculum Contract)</h3>
                <Badge tone="fox">Ấn bản/ISBN chưa xác minh</Badge>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Lộ trình: <strong>{settings?.curriculum?.track ?? 'Netzwerk neu A1–B1 + B2/Ausbildung'}</strong> ·{' '}
                Ấn bản &amp; ISBN: <em>Chưa xác định (editionVerified: false — không bịa metadata sách)</em>.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="activeLevel" className="block text-xs font-semibold text-[var(--text-primary)]">
                    Trình độ hiện tại
                  </label>
                  <select
                    id="activeLevel"
                    {...register('activeLevel')}
                    className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
                  >
                    <option value="A1">A1 — Khởi đầu</option>
                    <option value="A2">A2 — Giao tiếp cơ bản</option>
                    <option value="B1">B1 — Độc lập</option>
                    <option value="B2">B2 — Ausbildung</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="activeTopicId" className="block text-xs font-semibold text-[var(--text-primary)]">
                    Mã chủ đề đang học
                  </label>
                  <input
                    id="activeTopicId"
                    type="text"
                    {...register('activeTopicId')}
                    className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-xs text-[var(--text-secondary)]">
                Mọi thay đổi được ghi atomic vào Dexie IndexedDB trước khi gửi lên API.
              </p>
              <Button type="submit" variant="primary" disabled={isSubmitting} data-testid="settings-save-button">
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{isSubmitting ? 'Đang lưu...' : 'Lưu cài đặt'}</span>
              </Button>
            </div>
          </form>
        </section>

        {/* Right Column */}
        <div className="space-y-5">
          <section className={`${SURFACE_CARD} p-5 space-y-3`} data-testid="sync-retention-card">
            <div className="flex items-center gap-2">
              {syncStatus === 'offline' ? (
                <CloudOff className="h-4 w-4 text-[var(--brand-fox)]" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
              )}
              <h2 className="text-base font-bold text-[var(--text-primary)]">Trạng thái đồng bộ &amp; Lưu trữ</h2>
            </div>

            <dl className="space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-secondary)]">Thay đổi chờ gửi (Outbox):</dt>
                <dd className="font-bold text-[var(--text-primary)]" data-testid="pending-outbox-count">{pendingCount}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-secondary)]">Epoch hiện tại / Tối thiểu:</dt>
                <dd className="font-mono text-[var(--text-primary)]">
                  {profile?.currentEpoch ?? 1} / {profile?.minAcceptedEpoch ?? 1}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-secondary)]">Lần đồng bộ gần nhất:</dt>
                <dd className="text-[var(--text-primary)]">
                  {lastSyncedAtUtc ? new Date(lastSyncedAtUtc).toLocaleTimeString('vi-VN') : 'Chưa đồng bộ'}
                </dd>
              </div>
              {retentionQuery.data && (
                <>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--text-secondary)]">Ngưỡng xem xét compaction:</dt>
                    <dd className="text-[var(--text-primary)]">{retentionQuery.data.compactionCandidateDays} ngày</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--text-secondary)]">Receipts / Sync changes:</dt>
                    <dd className="font-mono text-[var(--text-primary)]">
                      {retentionQuery.data.receiptCount} / {retentionQuery.data.changeCount}
                    </dd>
                  </div>
                </>
              )}
            </dl>

            {syncMessage && (
              <p className="text-xs rounded-lg bg-[var(--bg-subtle)] p-2.5 text-[var(--text-secondary)]" data-testid="sync-message">
                {syncMessage}
              </p>
            )}

            <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed border-t border-[var(--border-subtle)] pt-2.5">
              Chính sách giữ dữ liệu: Không bật Firebase TTL, không chạy cron trả phí, không tự động xóa dữ liệu học theo tuổi dữ liệu.
            </p>
          </section>

          <section className={`${SURFACE_CARD} p-5 space-y-4`} data-testid="backup-restore-card">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">Sao lưu &amp; Khôi phục (JSON)</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Bản sao lưu có schema version, SHA-256 digest và tải trực tiếp về máy bạn.
              </p>
            </div>

            {backupError && (
              <div role="alert" className="rounded-xl border border-[var(--brand-error)]/40 bg-[var(--brand-error-soft)] p-2.5 text-xs text-[var(--brand-error)]">
                {backupError}
              </div>
            )}

            {restoreStatusMsg && (
              <div role="status" className="rounded-xl border border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)] p-2.5 text-xs text-[var(--brand-primary-ink)]" data-testid="restore-success-msg">
                {restoreStatusMsg}
              </div>
            )}

            <Button
              type="button"
              variant="secondary"
              className="w-full"
              disabled={busyAction !== null}
              onClick={() => void handleExportBackup()}
              data-testid="backup-export-button"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{busyAction === 'export' ? 'Đang xuất...' : 'Tải bản sao lưu JSON'}</span>
            </Button>

            {exportedBackup && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-3 text-xs space-y-1" data-testid="backup-export-summary">
                <div className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  <FileCheck2 className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                  <span>Schema v{exportedBackup.schemaVersion}</span>
                </div>
                <p className="font-mono text-[11px] break-all text-[var(--text-secondary)]">
                  SHA-256: {exportedBackup.sha256Digest.slice(0, 24)}…
                </p>
                <p className="text-[var(--text-secondary)]">
                  Settings: {exportedBackup.recordCounts.settings} · Receipts: {exportedBackup.recordCounts.operationReceipts}
                </p>
              </div>
            )}

            <div className="border-t border-[var(--border-subtle)] pt-3 space-y-3">
              <div className="space-y-1.5">
                <label htmlFor="restore-file" className="block text-xs font-semibold text-[var(--text-primary)]">
                  Chọn tệp JSON để xem trước khôi phục (Dry-run)
                </label>
                <input
                  id="restore-file"
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => void handleBackupFileSelected(e)}
                  className="block w-full text-xs text-[var(--text-secondary)] file:mr-2 file:rounded-lg file:border file:border-[var(--border-strong)] file:bg-[var(--bg-subtle)] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[var(--text-primary)]"
                />
              </div>

              <div className="flex items-center gap-3 text-xs">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="restoreMode"
                    checked={restoreMode === 'merge'}
                    onChange={() => setRestoreMode('merge')}
                  />
                  <span>Gộp (Merge)</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="restoreMode"
                    checked={restoreMode === 'replace'}
                    onChange={() => setRestoreMode('replace')}
                  />
                  <span>Thay thế (Replace)</span>
                </label>
              </div>

              <Button
                type="button"
                variant="secondary"
                className="w-full"
                disabled={busyAction !== null || (!incomingBackup && !exportedBackup)}
                onClick={() => void handlePreviewRestore()}
                data-testid="restore-preview-button"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>{busyAction === 'preview' ? 'Đang kiểm tra...' : 'Xem trước khôi phục (Dry-run)'}</span>
              </Button>

              {restorePreview && (
                <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 space-y-2.5 text-xs" data-testid="restore-preview-result">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[var(--text-primary)]">Kết quả Dry-run (không ghi DB)</span>
                    <Badge tone={restorePreview.valid ? 'mint' : 'error'}>
                      {restorePreview.valid ? 'Hợp lệ' : 'Không hợp lệ'}
                    </Badge>
                  </div>
                  <div className="text-[var(--text-secondary)] space-y-0.5">
                    <p>SHA-256: {restorePreview.checksumValid ? 'Khớp' : 'Sai checksum'}</p>
                    <p>UID tài khoản: {restorePreview.uidMatchesPrincipal ? 'Khớp chủ sở hữu' : 'Không khớp UID'}</p>
                  </div>
                  {restorePreview.errors.length > 0 && (
                    <ul className="list-disc pl-4 text-[var(--brand-error)] space-y-0.5">
                      {restorePreview.errors.map((err) => (
                        <li key={err}>{err}</li>
                      ))}
                    </ul>
                  )}
                  {restorePreview.diffs.length > 0 ? (
                    <div className="space-y-1">
                      <div className="font-semibold text-[var(--text-primary)]">Thay đổi dự kiến:</div>
                      {restorePreview.diffs.map((d) => (
                        <div key={d.field} className="rounded-lg bg-[var(--bg-subtle)] p-2">
                          <span className="font-mono font-semibold">{d.field}</span>: {d.currentValue} → <strong>{d.incomingValue}</strong>
                        </div>
                      ))}
                    </div>
                  ) : (
                    restorePreview.valid && <p className="text-[var(--text-secondary)]">Không có trường nào thay đổi so với bản hiện tại.</p>
                  )}

                  {restorePreview.valid && (
                    <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                      <label className="flex items-start gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={restoreConfirmed}
                          onChange={(e) => setRestoreConfirmed(e.target.checked)}
                          className="mt-0.5 h-4 w-4 accent-[var(--brand-primary)]"
                          data-testid="restore-confirm-checkbox"
                        />
                        <span>Tôi xác nhận muốn áp dụng bản sao lưu này cho tài khoản hiện tại ({restoreMode}).</span>
                      </label>
                      <Button
                        type="button"
                        variant="primary"
                        className="w-full"
                        disabled={!restoreConfirmed || busyAction !== null}
                        onClick={() => void handleExecuteRestore()}
                        data-testid="restore-execute-button"
                      >
                        Xác nhận khôi phục dữ liệu
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Safe Logout Warning Dialog when Pending Outbox / Conflicts exist */}
      <Dialog open={logoutModalOpen} onOpenChange={setLogoutModalOpen}>
        <SheetContent
          side="right"
          title="Còn thay đổi chưa đồng bộ"
          description="Cảnh báo bảo toàn dữ liệu trước khi đăng xuất"
          closeLabel="Đóng cảnh báo đăng xuất"
        >
          <div className="space-y-4" data-testid="logout-pending-warning">
            <div className="rounded-xl border border-[var(--brand-fox)]/40 bg-[var(--brand-fox-soft)] p-4 text-sm text-[var(--brand-fox-ink)] space-y-1.5">
              <p className="font-bold">
                Hiện còn {pendingCount} thao tác trong outbox và {conflicts.length} xung đột chưa giải quyết.
              </p>
              <p className="text-xs leading-relaxed">
                Nếu bạn đăng xuất ngay, DeutschQuest <strong>không xóa</strong> dữ liệu chưa đồng bộ của UID{' '}
                <code className="font-mono">{profile?.uid}</code> trong IndexedDB. Khi đăng nhập lại đúng tài khoản này, các thay đổi sẽ tiếp tục chờ đồng bộ. Tài khoản khác sẽ không thể nhìn thấy dữ liệu này.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="primary"
                onClick={async () => {
                  await triggerSync();
                  setLogoutModalOpen(false);
                }}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Thử đồng bộ ngay trước khi đăng xuất</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={async () => {
                  setLogoutModalOpen(false);
                  await signOutSafely();
                }}
                data-testid="confirm-logout-keep-outbox"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Đăng xuất (giữ nguyên outbox cục bộ)</span>
              </Button>
            </div>
          </div>
        </SheetContent>
      </Dialog>
    </div>
  );
};
