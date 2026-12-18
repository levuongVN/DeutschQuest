import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookMarked,
  CheckCircle2,
  Download,
  FileEdit,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
  XCircle,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui/Primitives';
import { useAuthSyncStore } from '@/store/useAuthSyncStore';
import {
  getUserOfflineDb,
  type ContentReviewStatus,
  type CurriculumStateRecord,
  type GrammarLessonRecord,
  type GrammarPublishedSnapshotRecord,
} from '@/lib/offlineDb';
import {
  ensureStarterGrammarLessons,
  getOrCreateCurriculumState,
  saveGrammarDraftOffline,
  transitionGrammarStatusOffline,
  updateCurriculumStateOffline,
  validateGrammarImportJson,
} from '@/lib/contentService';
import { OFFICIAL_CURRICULUM_CATALOG } from '@/lib/curriculumCatalog';
import { SafeMarkdown } from '@/lib/safeMarkdown';

export const ContentManagerPage: React.FC = () => {
  const { profile } = useAuthSyncStore();
  const effectiveUid = profile?.uid ?? 'guest-local';

  const [activeTab, setActiveTab] = useState<'grammar' | 'curriculum'>('grammar');
  const [lessons, setLessons] = useState<GrammarLessonRecord[]>([]);
  const [snapshots, setSnapshots] = useState<GrammarPublishedSnapshotRecord[]>([]);
  const [curriculumState, setCurriculumState] = useState<CurriculumStateRecord | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Draft Editor Form
  const [lessonId, setLessonId] = useState('');
  const [title, setTitle] = useState('');
  const [subtitleVi, setSubtitleVi] = useState('');
  const [level, setLevel] = useState<'A1' | 'A2' | 'B1' | 'B2'>('A1');
  const [topicTag, setTopicTag] = useState('Kasus');
  const [caseTag, setCaseTag] = useState('Dativ');
  const [formula, setFormula] = useState('');
  const [summaryVi, setSummaryVi] = useState('');
  const [markdownBody, setMarkdownBody] = useState('');
  const [commonMistakeVi, setCommonMistakeVi] = useState('');
  const [exPrompt, setExPrompt] = useState('');
  const [exOpt0, setExOpt0] = useState('');
  const [exOpt1, setExOpt1] = useState('');
  const [exExpl, setExExpl] = useState('');

  // Import JSON state
  const [importJson, setImportJson] = useState('');
  const [importReport, setImportReport] = useState<{ imported: number; invalid: { index: number; reason: string }[] } | null>(null);

  const loadAll = async () => {
    const loadedLessons = await ensureStarterGrammarLessons(effectiveUid);
    const db = getUserOfflineDb(effectiveUid);
    const snaps = await db.grammarPublishedSnapshots.toArray();
    const curr = await getOrCreateCurriculumState(effectiveUid);
    setLessons(loadedLessons);
    setSnapshots(snaps);
    setCurriculumState(curr);
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveUid]);

  const qaStats = useMemo(() => {
    const published = lessons.filter((l) => l.status === 'Published').length;
    const reviewed = lessons.filter((l) => l.status === 'Reviewed').length;
    const draft = lessons.filter((l) => l.status === 'Draft').length;
    const totalExercises = lessons.reduce((acc, l) => acc + l.exercises.length, 0);
    return { published, reviewed, draft, totalExercises, snapshotCount: snapshots.length };
  }, [lessons, snapshots]);

  const handleLoadIntoEditor = (g: GrammarLessonRecord) => {
    setLessonId(g.lessonId);
    setTitle(g.title);
    setSubtitleVi(g.subtitleVi);
    setLevel(g.level);
    setTopicTag(g.topicTag);
    setCaseTag(g.caseTag);
    setFormula(g.formula);
    setSummaryVi(g.summaryVi);
    setMarkdownBody(g.markdownBody);
    setCommonMistakeVi(g.commonMistakeVi);
    if (g.exercises[0]) {
      setExPrompt(g.exercises[0].prompt);
      setExOpt0(g.exercises[0].options[0] ?? '');
      setExOpt1(g.exercises[0].options[1] ?? '');
      setExExpl(g.exercises[0].explanationVi);
    }
    setNotice(`Đang chỉnh sửa "${g.title}". Lưu sẽ tạo bản Draft mới (không thay đổi snapshot đã xuất bản).`);
    setErrorMsg(null);
  };

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNotice(null);

    const id = lessonId.trim() || `gram-custom-${crypto.randomUUID().slice(0, 8)}`;
    const exercises =
      exPrompt.trim() && exOpt0.trim() && exOpt1.trim()
        ? [
            {
              exerciseId: `ex-${id}-1`,
              prompt: exPrompt.trim(),
              options: [exOpt0.trim(), exOpt1.trim()],
              correctIndex: 0,
              explanationVi: exExpl.trim() || 'Đáp án đúng theo quy tắc bài học.',
            },
          ]
        : [];

    const candidate: GrammarLessonRecord = {
      lessonId: id,
      title: title.trim(),
      subtitleVi: subtitleVi.trim() || 'Bài ngữ pháp tự biên soạn',
      level,
      topicTag: topicTag.trim() || 'Chung',
      caseTag: caseTag.trim() || 'Nominativ',
      formula: formula.trim(),
      summaryVi: summaryVi.trim() || title.trim(),
      markdownBody,
      tableHeaders: [],
      tableRows: [],
      examples: [],
      exceptionsVi: [],
      commonMistakeVi: commonMistakeVi.trim(),
      exercises,
      kapitelIds: curriculumState ? [curriculumState.activeKapitelId] : [],
      status: 'Draft',
      revision: 1,
      publishedVersion: null,
      license: 'Original-Personal',
      sourceAttribution: 'Personal Author',
      updatedAtUtc: new Date().toISOString(),
    };

    const res = await saveGrammarDraftOffline(effectiveUid, candidate);
    if (!res.ok) {
      setErrorMsg(res.errors.join(' '));
      return;
    }

    setLessonId('');
    setTitle('');
    setSubtitleVi('');
    setFormula('');
    setSummaryVi('');
    setMarkdownBody('');
    setCommonMistakeVi('');
    setExPrompt('');
    setExOpt0('');
    setExOpt1('');
    setExExpl('');
    setNotice(`Đã lưu bản nháp "${res.saved!.title}" (Rev ${res.saved!.revision}, trạng thái Draft).`);
    await loadAll();
  };

  const handleTransition = async (id: string, target: ContentReviewStatus) => {
    setErrorMsg(null);
    setNotice(null);
    const res = await transitionGrammarStatusOffline(effectiveUid, id, target);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Không thể chuyển trạng thái.');
      return;
    }
    setNotice(
      target === 'Published'
        ? `Đã xuất bản "${res.lesson!.title}" (Snapshot bất biến v${res.lesson!.publishedVersion} · SHA ${res.snapshot?.contentHash.slice(0, 10)}).`
        : `Đã chuyển "${res.lesson!.title}" sang trạng thái ${target}.`,
    );
    await loadAll();
  };

  const handleImportGrammarJson = async () => {
    setErrorMsg(null);
    const { validItems, invalidRows } = validateGrammarImportJson(importJson);
    let imported = 0;
    for (const item of validItems) {
      const res = await saveGrammarDraftOffline(effectiveUid, item);
      if (res.ok) imported++;
    }
    setImportReport({ imported, invalid: invalidRows });
    if (imported > 0) {
      setNotice(`Đã nhập ${imported} bài ngữ pháp hợp lệ ở trạng thái Draft.`);
      await loadAll();
    }
  };

  const handleExportGrammarJson = () => {
    const blob = new Blob([JSON.stringify({ exportedAtUtc: new Date().toISOString(), lessons, snapshots }, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `deutschquest-grammar-content-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSelectEdition = async (editionId: string) => {
    const ed = OFFICIAL_CURRICULUM_CATALOG.find((e) => e.editionId === editionId);
    if (!ed || !ed.volumes[0] || !curriculumState) return;
    const firstVol = ed.volumes[0];
    const firstKap = firstVol.kapitels[0]!;
    const updated = await updateCurriculumStateOffline(effectiveUid, {
      editionId: ed.editionId,
      volumeId: firstVol.volumeId,
      activeKapitelId: firstKap.kapitelId,
      learnedKapitelIds: curriculumState.learnedKapitelIds,
      mappingStatus: ed.mappingStatus,
    });
    setCurriculumState(updated);
    setNotice(`Đã chuyển giáo trình sang "${ed.textbookName}" — toàn bộ lịch sử FSRS, bài học & ghi chú được bảo toàn 100%!`);
  };

  const handleSelectKapitel = async (volumeId: string, kapitelId: string) => {
    if (!curriculumState) return;
    const updated = await updateCurriculumStateOffline(effectiveUid, {
      ...curriculumState,
      volumeId,
      activeKapitelId: kapitelId,
    });
    setCurriculumState(updated);
    setNotice(`Đã đặt chương đang học: ${kapitelId}.`);
  };

  const handleToggleLearnedKapitel = async (kapitelId: string) => {
    if (!curriculumState) return;
    const set = new Set(curriculumState.learnedKapitelIds);
    if (set.has(kapitelId)) set.delete(kapitelId);
    else set.add(kapitelId);
    const updated = await updateCurriculumStateOffline(effectiveUid, {
      ...curriculumState,
      learnedKapitelIds: Array.from(set),
    });
    setCurriculumState(updated);
  };

  const activeEdition =
    OFFICIAL_CURRICULUM_CATALOG.find((e) => e.editionId === curriculumState?.editionId) ??
    OFFICIAL_CURRICULUM_CATALOG[0]!;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <Badge tone="fox" className="mb-1.5">Content Manager & Curriculum · Local-First</Badge>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Quản lý Nội dung & Giáo trình
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Biên soạn ngữ pháp theo quy trình Draft → Reviewed → Published (snapshot bất biến) và đối chiếu giáo trình Netzwerk neu / B2 độc lập.
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Chọn khu vực quản lý">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'grammar'}
            onClick={() => setActiveTab('grammar')}
            data-testid="cm-tab-grammar"
            className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold cursor-pointer ${
              activeTab === 'grammar'
                ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            <FileEdit className="h-4 w-4" aria-hidden="true" />
            <span>Ngữ pháp & Duyệt ({lessons.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'curriculum'}
            onClick={() => setActiveTab('curriculum')}
            data-testid="cm-tab-curriculum"
            className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold cursor-pointer ${
              activeTab === 'curriculum'
                ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            <BookMarked className="h-4 w-4" aria-hidden="true" />
            <span>Giáo trình & Kapitel</span>
          </button>
        </div>
      </div>

      {notice && (
        <div role="status" className="rounded-xl border border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)] px-4 py-2.5 text-sm font-medium text-[var(--brand-primary-ink)]">
          {notice}
        </div>
      )}
      {errorMsg && (
        <div role="alert" data-testid="cm-error-banner" className="rounded-xl border border-[var(--brand-error)]/40 bg-[var(--brand-error-soft)] px-4 py-2.5 text-sm font-medium text-[var(--brand-error)]">
          {errorMsg}
        </div>
      )}

      {activeTab === 'grammar' ? (
        <div className="space-y-5">
          {/* Honest QA Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="dq-card p-3.5">
              <div className="text-xs text-[var(--text-muted)]">Personal Published</div>
              <div className="text-xl font-bold text-[var(--text-primary)]">{qaStats.published}</div>
            </div>
            <div className="dq-card p-3.5">
              <div className="text-xs text-[var(--text-muted)]">Draft / Reviewed</div>
              <div className="text-xl font-bold text-[var(--text-primary)]">
                {qaStats.draft} / {qaStats.reviewed}
              </div>
            </div>
            <div className="dq-card p-3.5">
              <div className="text-xs text-[var(--text-muted)]">Snapshots bất biến</div>
              <div className="text-xl font-bold text-[var(--text-primary)]">{qaStats.snapshotCount}</div>
            </div>
            <div className="dq-card p-3.5">
              <div className="text-xs text-[var(--text-muted)]">MVP A1 Official Bank</div>
              <div className="text-xl font-bold text-[var(--brand-fox-ink)]">0 / 300</div>
              <div className="text-[11px] text-[var(--text-muted)]">Cổng Phase 8.5 tách riêng</div>
            </div>
          </div>

          {/* Create / Edit Draft Form */}
          <form onSubmit={(e) => void handleSaveDraft(e)} className="dq-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Soạn thảo bài ngữ pháp (Draft)
              </h2>
              <Button type="button" variant="secondary" size="sm" onClick={handleExportGrammarJson}>
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Xuất JSON</span>
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Tiêu đề bài (vd: Modalverben A1)"
                data-testid="cm-title-input"
                className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
                required
              />
              <input
                type="text"
                value={formula}
                onChange={(e) => setFormula(e.target.value)}
                placeholder="Công thức cốt lõi (vd: Modalverb V2 + Infinitiv cuối câu)"
                data-testid="cm-formula-input"
                className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value as 'A1' | 'A2' | 'B1' | 'B2')}
                  aria-label="Trình độ"
                  className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-sm"
                >
                  <option value="A1">A1</option>
                  <option value="A2">A2</option>
                  <option value="B1">B1</option>
                  <option value="B2">B2</option>
                </select>
                <input
                  type="text"
                  value={caseTag}
                  onChange={(e) => setCaseTag(e.target.value)}
                  placeholder="Cách (Dativ...)"
                  aria-label="Cách ngữ pháp"
                  className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="cm-md" className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                  Nội dung Markdown (tự chặn XSS & script)
                </label>
                <textarea
                  id="cm-md"
                  rows={5}
                  value={markdownBody}
                  onChange={(e) => setMarkdownBody(e.target.value)}
                  placeholder={'### Quy tắc\n- **können**: có thể\n- **müssen**: phải'}
                  data-testid="cm-markdown-input"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Xem trước an toàn</span>
                </div>
                <div data-testid="cm-markdown-preview" className="min-h-[130px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  {markdownBody.trim() ? (
                    <SafeMarkdown content={markdownBody} />
                  ) : (
                    <p className="text-xs text-[var(--text-muted)]">Xem trước Markdown sẽ hiện ở đây...</p>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
              <input
                type="text"
                value={exPrompt}
                onChange={(e) => setExPrompt(e.target.value)}
                placeholder="Câu hỏi bài tập nhanh (tùy chọn)"
                data-testid="cm-ex-prompt"
                className="min-h-[38px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs md:col-span-2"
              />
              <input
                type="text"
                value={exOpt0}
                onChange={(e) => setExOpt0(e.target.value)}
                placeholder="Đáp án ĐÚNG"
                data-testid="cm-ex-opt0"
                className="min-h-[38px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
              <input
                type="text"
                value={exOpt1}
                onChange={(e) => setExOpt1(e.target.value)}
                placeholder="Đáp án nhiễu"
                data-testid="cm-ex-opt1"
                className="min-h-[38px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" size="sm" data-testid="cm-save-draft-btn">
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Lưu bản nháp (Draft)</span>
              </Button>
            </div>
          </form>

          {/* Lessons Workflow List */}
          <div className="space-y-2.5" data-testid="cm-lesson-list">
            {lessons.map((g) => (
              <div key={g.lessonId} className="dq-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="mint">{g.level}</Badge>
                    <Badge tone={g.status === 'Published' ? 'mint' : g.status === 'Rejected' ? 'fox' : 'blue'}>
                      {g.status} · Rev {g.revision}
                    </Badge>
                    {g.publishedVersion && (
                      <Badge tone="neutral">Snapshot v{g.publishedVersion}</Badge>
                    )}
                  </div>
                  <div className="font-bold text-sm text-[var(--text-primary)]">{g.title}</div>
                  <div className="text-xs text-[var(--text-secondary)]">{g.formula}</div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button type="button" variant="ghost" size="sm" onClick={() => handleLoadIntoEditor(g)}>
                    Sửa
                  </Button>
                  {g.status === 'Draft' && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      data-testid={`cm-review-${g.lessonId}`}
                      onClick={() => void handleTransition(g.lessonId, 'Reviewed')}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Duyệt (Review)</span>
                    </Button>
                  )}
                  {g.status === 'Reviewed' && (
                    <Button
                      type="button"
                      size="sm"
                      data-testid={`cm-publish-${g.lessonId}`}
                      onClick={() => void handleTransition(g.lessonId, 'Published')}
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Xuất bản (Publish)</span>
                    </Button>
                  )}
                  {(g.status === 'Draft' || g.status === 'Reviewed') && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleTransition(g.lessonId, 'Rejected')}
                    >
                      <XCircle className="h-3.5 w-3.5 text-[var(--brand-error)]" aria-hidden="true" />
                      <span>Từ chối</span>
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" asChild>
                    <Link to={`/grammar?id=${encodeURIComponent(g.lessonId)}`}>Mở học →</Link>
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {/* Import JSON with per-row validation */}
          <details className="dq-card p-4">
            <summary className="cursor-pointer text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Nhập bài ngữ pháp từ JSON (kiểm tra XSS & báo lỗi từng dòng)</span>
            </summary>
            <div className="mt-3 space-y-2.5">
              <textarea
                rows={4}
                value={importJson}
                onChange={(e) => setImportJson(e.target.value)}
                placeholder='[{"lessonId":"gram-modal","title":"Modalverben","level":"A1","formula":"Modalverb + Infinitiv"}]'
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs font-mono"
              />
              <Button type="button" size="sm" variant="secondary" onClick={() => void handleImportGrammarJson()} disabled={!importJson.trim()}>
                Kiểm tra & Nhập Draft
              </Button>
              {importReport && (
                <div className="text-xs space-y-1 text-[var(--text-secondary)]">
                  <div>Hợp lệ đã nhập: <strong>{importReport.imported}</strong> · Bị từ chối: <strong>{importReport.invalid.length}</strong></div>
                  {importReport.invalid.map((row) => (
                    <div key={row.index} className="text-[var(--brand-error)]">
                      Dòng #{row.index}: {row.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </details>
        </div>
      ) : (
        /* Curriculum Hierarchy & Edition Mapping Tab */
        <div className="space-y-5">
          <div className="dq-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Chọn bộ giáo trình & Edition (đổi sách giữ nguyên 100% lịch sử học)
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Chỉ dùng metadata ISBN chính thức từ danh mục Klett; không tự bịa tên chương khi chưa xác minh bản in.
                </p>
              </div>
              {curriculumState && (
                <Badge tone={curriculumState.mappingStatus === 'user-defined' ? 'mint' : 'fox'}>
                  Trạng thái ánh xạ: {curriculumState.mappingStatus}
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {OFFICIAL_CURRICULUM_CATALOG.map((ed) => {
                const selected = ed.editionId === activeEdition.editionId;
                return (
                  <button
                    key={ed.editionId}
                    type="button"
                    onClick={() => void handleSelectEdition(ed.editionId)}
                    data-testid={`edition-btn-${ed.editionId}`}
                    className={`text-left rounded-xl border p-4 space-y-1.5 cursor-pointer transition-colors ${
                      selected
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]/50'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-[var(--text-primary)]">{ed.textbookName}</span>
                      <Badge tone={ed.mappingStatus === 'user-defined' ? 'mint' : 'fox'}>{ed.mappingStatus}</Badge>
                    </div>
                    <div className="text-xs font-semibold text-[var(--text-secondary)]">{ed.editionLabel}</div>
                    <p className="text-xs text-[var(--text-muted)]">{ed.sourceNoteVi}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Volumes & Kapitels */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeEdition.volumes.map((vol) => (
              <div key={vol.volumeId} className="dq-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-[var(--text-primary)]">{vol.label}</div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {vol.isbn ? `ISBN: ${vol.isbn}` : 'Lộ trình độc lập (không cần ISBN)'}
                    </div>
                  </div>
                  <Badge tone="blue">{vol.level}</Badge>
                </div>

                <div className="space-y-1.5">
                  {vol.kapitels.map((k) => {
                    const isActive = curriculumState?.activeKapitelId === k.kapitelId;
                    const isLearned = curriculumState?.learnedKapitelIds.includes(k.kapitelId) ?? false;
                    return (
                      <div
                        key={k.kapitelId}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                          isActive
                            ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]/50'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => void handleSelectKapitel(vol.volumeId, k.kapitelId)}
                          className="text-left font-semibold text-[var(--text-primary)] cursor-pointer flex-1"
                        >
                          Kapitel {k.number}
                          {isActive && <span className="ml-1.5 text-[var(--brand-primary-ink)]">(Đang học)</span>}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleLearnedKapitel(k.kapitelId)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer ${
                            isLearned
                              ? 'bg-[var(--brand-primary)] text-[var(--brand-on-primary)]'
                              : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          <span>{isLearned ? 'Đã xong' : 'Đánh dấu xong'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
