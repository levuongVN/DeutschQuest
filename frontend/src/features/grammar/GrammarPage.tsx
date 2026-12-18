import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  FileEdit,
  Filter,
  NotebookPen,
  Search,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { PROTOTYPE_GRAMMAR_LESSONS } from '@/data/prototypeFixtures';
import { Badge, Button } from '@/components/ui/Primitives';
import { usePrototype } from '@/context/PrototypeContext';
import { useAuthSyncStore } from '@/store/useAuthSyncStore';
import {
  getUserOfflineDb,
  type GrammarLessonRecord,
  type GrammarProgressRecord,
} from '@/lib/offlineDb';
import {
  ensureStarterGrammarLessons,
  saveGrammarProgressOffline,
} from '@/lib/contentService';
import { importA1Grammar15IntoDexie } from '@/lib/a1ContentBank';
import { SafeMarkdown } from '@/lib/safeMarkdown';
import { findKapitelLabel } from '@/lib/curriculumCatalog';

const FALLBACK_LESSONS: GrammarLessonRecord[] = PROTOTYPE_GRAMMAR_LESSONS.map((g) => ({
  lessonId: g.id,
  title: g.title,
  subtitleVi: g.subtitleVi,
  level: (g.level as 'A1' | 'A2' | 'B1' | 'B2') || 'A1',
  topicTag: g.id === 'gram_v2' ? 'Wortstellung' : 'Kasus',
  caseTag: g.id === 'gram_akk' ? 'Akkusativ' : 'Nominativ',
  formula: g.formula,
  summaryVi: g.summaryVi,
  markdownBody: `### Tóm tắt nhanh\n${g.summaryVi}`,
  tableHeaders: g.tableHeaders,
  tableRows: g.tableRows,
  examples: g.examples.map((e) => ({ de: e.de, vi: e.vi, noteVi: e.note })),
  exceptionsVi: [],
  commonMistakeVi: g.commonMistakeVi,
  exercises: g.exercises.map((ex) => ({
    exerciseId: ex.id,
    prompt: ex.prompt,
    options: ex.options,
    correctIndex: ex.correctIndex,
    explanationVi: ex.explanationVi,
  })),
  kapitelIds: ['a1-1-kapitel-1'],
  status: 'Published',
  revision: 1,
  publishedVersion: 1,
  license: 'Original-Personal',
  sourceAttribution: 'DeutschQuest Starter Personal Bank',
  updatedAtUtc: '2026-12-18T00:00:00Z',
}));

export const GrammarPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialId = searchParams.get('id') ?? FALLBACK_LESSONS[0]!.lessonId;

  const [lessons, setLessons] = useState<GrammarLessonRecord[]>(FALLBACK_LESSONS);
  const [progressMap, setProgressMap] = useState<Record<string, GrammarProgressRecord>>({});
  const [selectedId, setSelectedId] = useState(initialId);
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<'ALL' | 'A1' | 'A2' | 'B1' | 'B2'>('ALL');
  const [caseFilter, setCaseFilter] = useState<string>('ALL');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);

  const { bookmarkedGrammarIds, toggleBookmarkedGrammar, announce } = usePrototype();
  const { profile } = useAuthSyncStore();
  const effectiveUid = profile?.uid ?? 'guest-local';

  useEffect(() => {
    let active = true;
    void (async () => {
      let loaded = await ensureStarterGrammarLessons(effectiveUid);
      if (loaded.length < 15) {
        const enriched = await importA1Grammar15IntoDexie(effectiveUid);
        if (enriched.length > loaded.length) loaded = enriched;
      }
      const db = getUserOfflineDb(effectiveUid);
      const allProgress = await db.grammarProgress.toArray();
      if (!active) return;

      setLessons(loaded.length > 0 ? loaded : FALLBACK_LESSONS);
      const map: Record<string, GrammarProgressRecord> = {};
      for (const p of allProgress) map[p.lessonId] = p;
      setProgressMap(map);
    })();
    return () => {
      active = false;
    };
  }, [effectiveUid]);

  const caseOptions = useMemo(() => {
    const set = new Set<string>(['ALL']);
    lessons.forEach((l) => {
      if (l.caseTag) set.add(l.caseTag);
    });
    return Array.from(set);
  }, [lessons]);

  const filteredLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return lessons.filter((l) => {
      if (levelFilter !== 'ALL' && l.level !== levelFilter) return false;
      if (caseFilter !== 'ALL' && l.caseTag !== caseFilter) return false;
      const isBm = progressMap[l.lessonId]?.bookmarked ?? bookmarkedGrammarIds.includes(l.lessonId);
      if (onlyBookmarked && !isBm) return false;
      if (!q) return true;
      return (
        l.title.toLowerCase().includes(q) ||
        l.subtitleVi.toLowerCase().includes(q) ||
        l.topicTag.toLowerCase().includes(q) ||
        l.formula.toLowerCase().includes(q)
      );
    });
  }, [lessons, levelFilter, caseFilter, onlyBookmarked, searchQuery, progressMap, bookmarkedGrammarIds]);

  const lesson =
    filteredLessons.find((l) => l.lessonId === selectedId) ??
    lessons.find((l) => l.lessonId === selectedId) ??
    filteredLessons[0] ??
    lessons[0]!;

  const currentProgress = progressMap[lesson.lessonId];
  const isBookmarked = currentProgress?.bookmarked ?? bookmarkedGrammarIds.includes(lesson.lessonId);
  const answers = currentProgress?.answersByExerciseId ?? {};

  const handleToggleBookmark = async () => {
    toggleBookmarkedGrammar(lesson.lessonId);
    const nextBookmarked = !isBookmarked;
    const nextProg: GrammarProgressRecord = {
      lessonId: lesson.lessonId,
      bookmarked: nextBookmarked,
      answersByExerciseId: answers,
      completedExerciseIds: currentProgress?.completedExerciseIds ?? [],
      publishedVersion: lesson.publishedVersion,
      updatedAtUtc: new Date().toISOString(),
    };
    setProgressMap((prev) => ({ ...prev, [lesson.lessonId]: nextProg }));
    await saveGrammarProgressOffline(effectiveUid, nextProg);
    announce(nextBookmarked ? `Đã đánh dấu ${lesson.title}` : `Đã bỏ đánh dấu ${lesson.title}`);
  };

  const handleSelectAnswer = async (exerciseId: string, optionIdx: number, correctIndex: number) => {
    // Only grade Published lessons officially; Draft lessons warn clearly
    const nextAnswers = { ...answers, [exerciseId]: optionIdx };
    const completed = new Set(currentProgress?.completedExerciseIds ?? []);
    if (optionIdx === correctIndex) completed.add(exerciseId);

    const nextProg: GrammarProgressRecord = {
      lessonId: lesson.lessonId,
      bookmarked: isBookmarked,
      answersByExerciseId: nextAnswers,
      completedExerciseIds: Array.from(completed),
      publishedVersion: lesson.publishedVersion,
      updatedAtUtc: new Date().toISOString(),
    };
    setProgressMap((prev) => ({ ...prev, [lesson.lessonId]: nextProg }));
    await saveGrammarProgressOffline(effectiveUid, nextProg);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <Badge tone="mint" className="mb-1.5">Thư viện Ngữ pháp A1–B2 · Offline Dexie</Badge>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Chi tiết Ngữ pháp
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => void handleToggleBookmark()} data-testid="grammar-bookmark-btn">
            {isBookmarked ? (
              <>
                <BookmarkCheck className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                <span>Đã đánh dấu bài</span>
              </>
            ) : (
              <>
                <Bookmark className="h-4 w-4" aria-hidden="true" />
                <span>Đánh dấu bài học</span>
              </>
            )}
          </Button>
          <Button variant="secondary" size="sm" asChild>
            <Link to={`/notebook?grammar=${encodeURIComponent(lesson.lessonId)}`}>
              <NotebookPen className="h-4 w-4" aria-hidden="true" />
              <span>Ghi chú vào Sổ tay</span>
            </Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/content">
              <FileEdit className="h-4 w-4" aria-hidden="true" />
              <span>Quản lý nội dung</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="dq-card p-3.5 flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm chủ điểm ngữ pháp (Dativ, Perfekt, V2...)"
            aria-label="Tìm chủ điểm ngữ pháp"
            data-testid="grammar-search-input"
            className="w-full min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-9 pr-3 text-sm text-[var(--text-primary)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Filter className="h-4 w-4 text-[var(--text-muted)] hidden sm:inline" aria-hidden="true" />
          {(['ALL', 'A1', 'A2', 'B1', 'B2'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={`min-h-[36px] rounded-lg border px-2.5 text-xs font-bold cursor-pointer ${
                levelFilter === lvl
                  ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              {lvl === 'ALL' ? 'Tất cả' : lvl}
            </button>
          ))}

          <select
            aria-label="Lọc theo cách ngữ pháp"
            value={caseFilter}
            onChange={(e) => setCaseFilter(e.target.value)}
            className="min-h-[36px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)]"
          >
            {caseOptions.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? 'Mọi cách (Kasus)' : c}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setOnlyBookmarked((b) => !b)}
            data-testid="grammar-filter-bookmarked"
            className={`min-h-[36px] rounded-lg border px-2.5 text-xs font-semibold cursor-pointer ${
              onlyBookmarked
                ? 'border-[var(--brand-fox)] bg-[var(--brand-fox-soft)] text-[var(--brand-fox-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            Đã đánh dấu
          </button>
        </div>
      </div>

      {/* Topic Picker */}
      {filteredLessons.length === 0 ? (
        <div className="dq-card p-6 text-center text-sm text-[var(--text-secondary)]">
          Không tìm thấy chủ điểm ngữ pháp phù hợp với bộ lọc hiện tại.
        </div>
      ) : (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Chọn chủ điểm ngữ pháp">
          {filteredLessons.map((g) => (
            <button
              key={g.lessonId}
              type="button"
              role="tab"
              aria-selected={g.lessonId === lesson.lessonId}
              onClick={() => setSelectedId(g.lessonId)}
              data-testid={`grammar-tab-${g.lessonId}`}
              className={`min-h-[42px] rounded-xl border px-3.5 py-2 text-sm font-semibold cursor-pointer transition-colors flex items-center gap-1.5 ${
                g.lessonId === lesson.lessonId
                  ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <span>{g.level} · {g.title}</span>
              {g.status !== 'Published' && (
                <span className="rounded bg-[var(--brand-fox-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--brand-fox-ink)]">
                  {g.status}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Lesson Detail Card */}
      <motion.article
        key={lesson.lessonId}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16 }}
        className="dq-card p-5 sm:p-7 space-y-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="mint">{lesson.level}</Badge>
              <Badge tone="blue">{lesson.topicTag}</Badge>
              {lesson.caseTag && <Badge tone="neutral">{lesson.caseTag}</Badge>}
              <Badge tone={lesson.status === 'Published' ? 'mint' : 'fox'}>
                {lesson.status === 'Published'
                  ? `Published v${lesson.publishedVersion ?? 1} · ${lesson.license}`
                  : `${lesson.status} (chưa xuất bản chính thức)`}
              </Badge>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)]">{lesson.title}</h2>
            <p className="text-sm text-[var(--text-secondary)]">{lesson.subtitleVi}</p>
            {lesson.kapitelIds.length > 0 && (
              <div className="text-xs text-[var(--text-muted)]">
                Liên kết giáo trình: {lesson.kapitelIds.map(findKapitelLabel).join(' · ')}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl border-l-4 border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]/55 p-4 space-y-1">
          <div className="text-xs font-bold uppercase tracking-wide text-[var(--brand-primary-ink)]">
            Công thức cốt lõi
          </div>
          <div className="text-base font-bold text-[var(--text-primary)]">{lesson.formula}</div>
          <p className="text-sm text-[var(--text-secondary)] pt-1">{lesson.summaryVi}</p>
        </div>

        {lesson.markdownBody.trim() && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
            <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)] mb-2 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Giải thích chi tiết (Safe Markdown)</span>
            </div>
            <SafeMarkdown content={lesson.markdownBody} />
          </div>
        )}

        {lesson.tableHeaders.length > 0 && lesson.tableRows.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
              Bảng tổng hợp quy tắc
            </h3>
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="bg-[var(--bg-subtle)] text-[var(--text-primary)]">
                  <tr>
                    {lesson.tableHeaders.map((h) => (
                      <th key={h} className="px-3.5 py-2.5 font-bold whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {lesson.tableRows.map((row, rIdx) => (
                    <tr key={rIdx} className="bg-[var(--bg-surface)]">
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`px-3.5 py-2.5 ${cIdx === 0 ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}
                          lang={cIdx > 0 ? 'de' : 'vi'}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {lesson.examples.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
              Ví dụ song ngữ DE – VI
            </h3>
            <div className="space-y-2.5">
              {lesson.examples.map((ex, i) => (
                <div key={i} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-1">
                  <div className="font-bold text-[var(--text-primary)]" lang="de">{ex.de}</div>
                  <div className="text-sm text-[var(--text-secondary)]">{ex.vi}</div>
                  {ex.noteVi && <div className="text-xs text-[var(--brand-secondary-ink)] pt-0.5">Lưu ý: {ex.noteVi}</div>}
                </div>
              ))}
            </div>
          </div>
        )}

        {lesson.exceptionsVi.length > 0 && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 p-4 space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
              Ngoại lệ cần nhớ
            </div>
            <ul className="list-disc pl-5 text-sm text-[var(--text-primary)] space-y-1">
              {lesson.exceptionsVi.map((exc, i) => (
                <li key={i}>{exc}</li>
              ))}
            </ul>
          </div>
        )}

        {lesson.commonMistakeVi && (
          <div className="rounded-xl border border-[var(--brand-fox)]/35 bg-[var(--brand-fox-soft)] p-4 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-[var(--brand-fox)] mt-0.5 shrink-0" aria-hidden="true" />
            <div className="space-y-1 text-sm">
              <div className="font-bold text-[var(--brand-fox-ink)]">Lỗi người Việt hay gặp</div>
              <p className="text-[var(--text-primary)]">{lesson.commonMistakeVi}</p>
            </div>
          </div>
        )}

        <div className="space-y-3 border-t border-[var(--border-subtle)] pt-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              Bài tập kiểm tra nhanh ({currentProgress?.completedExerciseIds.length ?? 0}/{lesson.exercises.length} đúng)
            </h3>
            <Link to="/translation" className="text-xs font-bold text-[var(--brand-secondary-ink)] underline">
              Áp dụng vào Luyện dịch →
            </Link>
          </div>

          {lesson.status !== 'Published' && (
            <div className="rounded-xl border border-[var(--brand-fox)]/40 bg-[var(--brand-fox-soft)] px-3.5 py-2.5 text-xs text-[var(--brand-fox-ink)]">
              Bài học đang ở trạng thái <strong>{lesson.status}</strong> (chưa Published). Kết quả làm thử chỉ mang tính xem trước, không tính vào điểm thành thạo chính thức.
            </div>
          )}

          <div className="space-y-4">
            {lesson.exercises.map((ex) => {
              const chosen = answers[ex.exerciseId];
              const isAnswered = chosen !== undefined;
              const isCorrect = chosen === ex.correctIndex;
              return (
                <div key={ex.exerciseId} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
                  <div className="font-semibold text-sm text-[var(--text-primary)]">{ex.prompt}</div>
                  <div className="flex flex-wrap gap-2">
                    {ex.options.map((opt, idx) => {
                      const active = chosen === idx;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => void handleSelectAnswer(ex.exerciseId, idx, ex.correctIndex)}
                          aria-pressed={active}
                          lang="de"
                          data-testid={`gex-${ex.exerciseId}-opt-${idx}`}
                          className={`min-h-[42px] rounded-xl border px-4 py-2 text-sm font-semibold cursor-pointer transition-colors ${
                            active
                              ? idx === ex.correctIndex
                                ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                                : 'border-[var(--brand-error)] bg-[var(--brand-error-soft)] text-[var(--brand-error)]'
                              : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {isAnswered && (
                    <div className="flex items-start gap-2 text-xs pt-1" role="status">
                      {isCorrect ? (
                        <CheckCircle2 className="h-4 w-4 text-[var(--brand-primary)] shrink-0 mt-0.5" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-4 w-4 text-[var(--brand-error)] shrink-0 mt-0.5" aria-hidden="true" />
                      )}
                      <span className="text-[var(--text-secondary)]">
                        <strong className="text-[var(--text-primary)]">{isCorrect ? 'Chính xác! ' : 'Chưa đúng. '}</strong>
                        {ex.explanationVi}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </motion.article>
    </div>
  );
};
