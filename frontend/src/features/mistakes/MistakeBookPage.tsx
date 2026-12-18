import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Filter,
  RotateCcw,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui/Primitives';
import { useAuthSyncStore } from '@/store/useAuthSyncStore';
import {
  getUserOfflineDb,
  type MistakeBookRecord,
  type MistakeCategory,
  type TranslationDirection,
} from '@/lib/offlineDb';
import { ALL_MISTAKE_CATEGORIES } from '@/lib/translationEngine';

export const MistakeBookPage: React.FC = () => {
  const { profile } = useAuthSyncStore();
  const effectiveUid = profile?.uid ?? 'guest-local';

  const [mistakes, setMistakes] = useState<MistakeBookRecord[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | MistakeCategory>('ALL');
  const [directionFilter, setDirectionFilter] = useState<'ALL' | TranslationDirection>('ALL');
  const [statusFilter, setStatusFilter] = useState<'open' | 'resolved' | 'all'>('open');

  const reload = async () => {
    const db = getUserOfflineDb(effectiveUid);
    const list = await db.mistakes.orderBy('updatedAtUtc').reverse().toArray();
    setMistakes(list);
  };

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveUid]);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const m of mistakes) {
      if (m.resolved) continue;
      for (const c of m.categories) {
        map[c] = (map[c] ?? 0) + 1;
      }
    }
    return map;
  }, [mistakes]);

  const filtered = useMemo(() => {
    return mistakes.filter((m) => {
      if (statusFilter === 'open' && m.resolved) return false;
      if (statusFilter === 'resolved' && !m.resolved) return false;
      if (directionFilter !== 'ALL' && m.direction !== directionFilter) return false;
      if (categoryFilter !== 'ALL' && !m.categories.includes(categoryFilter)) return false;
      return true;
    });
  }, [mistakes, statusFilter, directionFilter, categoryFilter]);

  const handleToggleResolved = async (m: MistakeBookRecord) => {
    const db = getUserOfflineDb(effectiveUid);
    await db.mistakes.put({
      ...m,
      resolved: !m.resolved,
      updatedAtUtc: new Date().toISOString(),
    });
    await reload();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <Badge tone="fox" className="mb-1.5">Sổ lỗi sai · 10 nhóm phân loại chuẩn</Badge>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Sổ lỗi sai (Mistake Book)
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Tự động ghi nhận lỗi từ các phiên Luyện dịch, liên kết bài ngữ pháp tương ứng và luyện lại cho tới khi khắc phục.
          </p>
        </div>

        <Button size="sm" asChild>
          <Link to="/translation">
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Mở Luyện dịch</span>
          </Link>
        </Button>
      </div>

      {/* 10-Category Taxonomy Filter Pills */}
      <div className="dq-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lọc theo 10 nhóm lỗi</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['open', 'resolved', 'all'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`min-h-[32px] rounded-lg border px-2.5 text-xs font-bold cursor-pointer ${
                  statusFilter === st
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                {st === 'open' ? 'Cần khắc phục' : st === 'resolved' ? 'Đã sửa xong' : 'Tất cả'}
              </button>
            ))}
            <select
              aria-label="Lọc hướng dịch"
              value={directionFilter}
              onChange={(e) => setDirectionFilter(e.target.value as 'ALL' | TranslationDirection)}
              className="min-h-[32px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs font-semibold"
            >
              <option value="ALL">Cả 2 hướng</option>
              <option value="ViToDe">VI → DE</option>
              <option value="DeToVi">DE → VI</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={`min-h-[34px] rounded-xl border px-3 text-xs font-semibold cursor-pointer ${
              categoryFilter === 'ALL'
                ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
            }`}
          >
            Tất cả ({mistakes.filter((m) => !m.resolved).length})
          </button>
          {ALL_MISTAKE_CATEGORIES.map((cat) => (
            <button
              key={cat.code}
              type="button"
              onClick={() => setCategoryFilter(cat.code)}
              data-testid={`mistake-cat-${cat.code}`}
              className={`min-h-[34px] rounded-xl border px-2.5 text-xs font-semibold cursor-pointer ${
                categoryFilter === cat.code
                  ? 'border-[var(--brand-fox)] bg-[var(--brand-fox-soft)] text-[var(--brand-fox-ink)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
              }`}
            >
              {cat.code} · {cat.labelVi} ({categoryCounts[cat.code] ?? 0})
            </button>
          ))}
        </div>
      </div>

      {/* Mistakes List */}
      <div className="space-y-3" data-testid="mistake-book-list">
        {filtered.length === 0 ? (
          <div className="dq-card p-8 text-center space-y-2">
            <ClipboardList className="h-8 w-8 mx-auto text-[var(--text-muted)]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Chưa có lỗi nào trong bộ lọc này!
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Khi bạn làm bài Luyện dịch và có câu chưa khớp hoặc cần xem lại, hệ thống sẽ tự lưu vào đây.
            </p>
          </div>
        ) : (
          filtered.map((m) => (
            <article key={m.mistakeId} className="dq-card p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="blue">{m.level} · {m.direction === 'ViToDe' ? 'VI → DE' : 'DE → VI'}</Badge>
                  {m.categories.map((c) => (
                    <Badge key={c} tone="fox">{c}</Badge>
                  ))}
                  {m.resolved && <Badge tone="mint">Đã khắc phục</Badge>}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {m.linkedGrammarId && (
                    <Button variant="ghost" size="sm" asChild>
                      <Link to={`/grammar?id=${encodeURIComponent(m.linkedGrammarId)}`}>
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Xem ngữ pháp</span>
                      </Link>
                    </Button>
                  )}
                  <Button variant="secondary" size="sm" asChild>
                    <Link to={`/translation?item=${encodeURIComponent(m.itemId)}`} data-testid={`retry-mistake-${m.itemId}`}>
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Luyện lại</span>
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleToggleResolved(m)}
                    data-testid={`resolve-mistake-${m.itemId}`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                    <span>{m.resolved ? 'Mở lại' : 'Đánh dấu đã sửa'}</span>
                  </Button>
                </div>
              </div>

              <div className="space-y-1 text-sm">
                <div className="font-bold text-[var(--text-primary)]">{m.sourcePrompt}</div>
                <div className="text-xs text-[var(--brand-error)]">
                  Câu của bạn: <span className="font-semibold">{m.userAnswer}</span>
                </div>
                <div className="text-xs text-[var(--brand-primary-ink)]">
                  Đáp án chuẩn: <span className="font-semibold">{m.expectedAnswer}</span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] pt-1">{m.explanationVi}</p>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
};
