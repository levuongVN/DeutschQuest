import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Bookmark, BookmarkCheck, CheckCircle2, XCircle } from 'lucide-react';
import { PROTOTYPE_GRAMMAR_LESSONS } from '@/data/prototypeFixtures';
import { Badge, Button } from '@/components/ui/Primitives';
import { usePrototype } from '@/context/PrototypeContext';

export const GrammarPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialId = searchParams.get('id') ?? PROTOTYPE_GRAMMAR_LESSONS[0]!.id;
  const [selectedId, setSelectedId] = useState(initialId);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const { bookmarkedGrammarIds, toggleBookmarkedGrammar } = usePrototype();

  const lesson =
    PROTOTYPE_GRAMMAR_LESSONS.find((l) => l.id === selectedId) ?? PROTOTYPE_GRAMMAR_LESSONS[0]!;
  const isBookmarked = bookmarkedGrammarIds.includes(lesson.id);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Badge tone="mint">Thư viện Ngữ pháp A1–B2</Badge>
            <Badge tone="neutral">Prototype · 3 chủ điểm mẫu</Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Chi tiết Ngữ pháp
          </h1>
        </div>

        <Button variant="secondary" size="sm" onClick={() => toggleBookmarkedGrammar(lesson.id)}>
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
      </div>

      {/* Topic Picker */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Chọn chủ điểm ngữ pháp">
        {PROTOTYPE_GRAMMAR_LESSONS.map((g) => (
          <button
            key={g.id}
            type="button"
            role="tab"
            aria-selected={g.id === lesson.id}
            onClick={() => setSelectedId(g.id)}
            className={`min-h-[42px] rounded-xl border px-3.5 py-2 text-sm font-semibold cursor-pointer transition-colors ${
              g.id === lesson.id
                ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            {g.level} · {g.title}
          </button>
        ))}
      </div>

      {/* Lesson Detail Card */}
      <article className="dq-card p-5 sm:p-7 space-y-6">
        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)]">{lesson.title}</h2>
          <p className="text-sm text-[var(--text-secondary)]">{lesson.subtitleVi}</p>
        </div>

        {/* Formula Callout */}
        <div className="rounded-xl border-l-4 border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]/55 p-4 space-y-1">
          <div className="text-xs font-bold uppercase tracking-wide text-[var(--brand-primary-ink)]">
            Công thức cốt lõi
          </div>
          <div className="text-base font-bold text-[var(--text-primary)]">{lesson.formula}</div>
          <p className="text-sm text-[var(--text-secondary)] pt-1">{lesson.summaryVi}</p>
        </div>

        {/* Responsive Table */}
        <div className="space-y-2">
          <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--text-secondary)]">
            Bảng tổng hợp quy tắc
          </h3>
          <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full text-left text-sm border-collapse">
              <thead className="bg-[var(--bg-subtle)] text-[var(--text-primary)]">
                <tr>
                  {lesson.tableHeaders.map((h) => (
                    <th key={h} className="px-3.5 py-2.5 font-bold whitespace-nowrap">
                      {h}
                    </th>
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

        {/* Bilingual Examples */}
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--text-secondary)]">
            Ví dụ song ngữ DE – VI
          </h3>
          <div className="space-y-2.5">
            {lesson.examples.map((ex, i) => (
              <div key={i} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-1">
                <div className="font-bold text-[var(--text-primary)]" lang="de">{ex.de}</div>
                <div className="text-sm text-[var(--text-secondary)]">{ex.vi}</div>
                {ex.note && <div className="text-xs text-[var(--brand-secondary-ink)] pt-0.5">Lưu ý: {ex.note}</div>}
              </div>
            ))}
          </div>
        </div>

        {/* Common Mistake Callout */}
        <div className="rounded-xl border border-[var(--brand-fox)]/35 bg-[var(--brand-fox-soft)] p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-[var(--brand-fox)] mt-0.5 shrink-0" aria-hidden="true" />
          <div className="space-y-1 text-sm">
            <div className="font-bold text-[var(--brand-fox-ink)]">Lỗi người Việt hay gặp</div>
            <p className="text-[var(--text-primary)]">{lesson.commonMistakeVi}</p>
          </div>
        </div>

        {/* Interactive Mini Exercises */}
        <div className="space-y-3 border-t border-[var(--border-subtle)] pt-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[var(--text-primary)]">Bài tập kiểm tra nhanh (Prototype)</h3>
            <Link to="/translation" className="text-xs font-bold text-[var(--brand-secondary-ink)] underline">
              Áp dụng vào Luyện dịch →
            </Link>
          </div>

          <div className="space-y-4">
            {lesson.exercises.map((ex) => {
              const chosen = answers[ex.id];
              const isAnswered = chosen !== undefined;
              const isCorrect = chosen === ex.correctIndex;
              return (
                <div key={ex.id} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
                  <div className="font-semibold text-sm text-[var(--text-primary)]">{ex.prompt}</div>
                  <div className="flex flex-wrap gap-2">
                    {ex.options.map((opt, idx) => {
                      const active = chosen === idx;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [ex.id]: idx }))}
                          aria-pressed={active}
                          lang="de"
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
      </article>
    </div>
  );
};
