import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Compass, Flag, MapPin, Sparkles } from 'lucide-react';
import { LEARNING_MAP_MILESTONES, type MapMilestone } from '@/data/prototypeFixtures';
import { Badge, Button, ProgressBar } from '@/components/ui/Primitives';
import { FritzMascot } from '@/assets/mascot/FritzMascot';
import { cn } from '@/lib/cn';

const STATUS_META: Record<
  MapMilestone['status'],
  { label: string; tone: 'mint' | 'fox' | 'blue' | 'neutral'; fill: string; stroke: string }
> = {
  completed: {
    label: 'Đã hoàn thành',
    tone: 'mint',
    fill: '#0B8768',
    stroke: '#16C79A',
  },
  current: {
    label: 'Đang học',
    tone: 'fox',
    fill: '#D95D1E',
    stroke: '#FF9452',
  },
  available: {
    label: 'Mở tự do',
    tone: 'blue',
    fill: '#2563EB',
    stroke: '#68A5FF',
  },
  roadmap: {
    label: 'Lộ trình mở rộng',
    tone: 'neutral',
    fill: '#64748B',
    stroke: '#94A3B8',
  },
};

export const LearningMapPage: React.FC = () => {
  const [selectedId, setSelectedId] = useState<string>('frankfurt');
  const selected =
    LEARNING_MAP_MILESTONES.find((m) => m.id === selectedId) ?? LEARNING_MAP_MILESTONES[0]!;

  const completedChapters = LEARNING_MAP_MILESTONES.reduce((s, m) => s + m.chaptersDone, 0);
  const totalChapters = LEARNING_MAP_MILESTONES.reduce((s, m) => s + m.chaptersTotal, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge tone="mint">Lộ trình A1 → B2 · Ausbildung</Badge>
            <Badge tone="neutral">Prototype · Điều hướng tự do</Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Hành trình từ Việt Nam đến Đức
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Chọn bất kỳ thành phố nào để xem mục tiêu học tập, ghi chú văn hóa Đức và bắt đầu luyện ngay.
          </p>
        </div>

        <div className="dq-card px-4 py-3 flex items-center gap-3 shrink-0">
          <div className="text-right">
            <div className="text-xs font-medium text-[var(--text-secondary)]">Tiến độ mẫu</div>
            <div className="text-sm font-bold text-[var(--text-primary)]">
              {completedChapters}/{totalChapters} chương
            </div>
          </div>
          <div className="w-24">
            <ProgressBar value={completedChapters} max={totalChapters} label="Tiến độ toàn hành trình" />
          </div>
        </div>
      </div>

      {/* Desktop/Tablet Illustrated SVG Journey Map */}
      <section className="hidden md:block dq-card journal-grid-bg p-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Compass className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
            <span>Bản đồ minh họa hành trình (SVG nguyên bản)</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge tone="mint">Đã hoàn thành</Badge>
            <Badge tone="fox">Đang học</Badge>
            <Badge tone="blue">Mở tự do</Badge>
            <Badge tone="neutral">Lộ trình B2+</Badge>
          </div>
        </div>

        <svg
          viewBox="0 0 1100 340"
          className="w-full h-auto select-none"
          role="img"
          aria-label="Bản đồ hành trình học tiếng Đức từ Việt Nam qua 8 chặng thành phố đến mục tiêu Ausbildung"
        >
          {/* Decorative soft regions */}
          <rect x="16" y="16" width="1068" height="308" rx="18" fill="var(--bg-canvas)" fillOpacity="0.55" stroke="var(--border-subtle)" strokeWidth="1.5" />

          {/* Dashed trail path connecting all 9 milestones */}
          <path
            d="M 68 255 Q 130 220, 195 205 T 328 248 T 455 175 T 580 120 T 705 95 T 820 155 T 925 225 T 1030 135"
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth="4"
            strokeDasharray="10 8"
            strokeLinecap="round"
          />

          {/* Completed segment highlight */}
          <path
            d="M 68 255 Q 130 220, 195 205"
            fill="none"
            stroke="var(--brand-primary)"
            strokeWidth="5"
            strokeLinecap="round"
          />

          {LEARNING_MAP_MILESTONES.map((m) => {
            const meta = STATUS_META[m.status];
            const isSelected = m.id === selected.id;
            return (
              <g
                key={m.id}
                transform={`translate(${m.x}, ${m.y})`}
                onClick={() => setSelectedId(m.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedId(m.id);
                  }
                }}
                tabIndex={0}
                role="button"
                aria-pressed={isSelected}
                aria-label={`Chặng ${m.order}: ${m.city} (${m.level}) — ${meta.label}`}
                className="cursor-pointer focus:outline-none"
              >
                {isSelected && (
                  <circle r="26" fill="none" stroke="var(--focus-ring)" strokeWidth="3" strokeDasharray="4 3" />
                )}
                <circle r="18" fill={meta.fill} stroke="var(--bg-surface)" strokeWidth="3" />
                <text
                  y="5"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="13"
                  fontWeight="700"
                >
                  {m.order}
                </text>
                <text
                  y={m.y < 150 ? -38 : 36}
                  textAnchor="middle"
                  fill="var(--text-primary)"
                  fontSize="12"
                  fontWeight="700"
                >
                  {m.city.split(' · ')[0]}
                </text>
                <text
                  y={m.y < 150 ? -24 : 51}
                  textAnchor="middle"
                  fill="var(--text-secondary)"
                  fontSize="11"
                  fontWeight="600"
                >
                  {m.level}
                </text>
              </g>
            );
          })}
        </svg>
      </section>

      {/* Mobile Vertical Journey Timeline (< md) */}
      <section className="md:hidden space-y-2.5" aria-label="Danh sách các chặng học">
        {LEARNING_MAP_MILESTONES.map((m) => {
          const meta = STATUS_META[m.status];
          const isSelected = m.id === selected.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedId(m.id)}
              aria-pressed={isSelected}
              className={cn(
                'w-full text-left dq-card p-3.5 flex items-center justify-between gap-3 cursor-pointer',
                isSelected && 'border-[var(--brand-primary)] ring-2 ring-[var(--brand-primary)]/20',
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="h-9 w-9 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0"
                  style={{ backgroundColor: meta.fill }}
                >
                  {m.order}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-sm text-[var(--text-primary)] truncate">
                    {m.city}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] truncate">
                    {m.level} · {m.titleVi}
                  </div>
                </div>
              </div>
              <Badge tone={meta.tone} className="shrink-0">
                {meta.label}
              </Badge>
            </button>
          );
        })}
      </section>

      {/* Selected Milestone Detail Panel */}
      <section className="dq-card p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={STATUS_META[selected.status].tone}>
              {STATUS_META[selected.status].label}
            </Badge>
            <Badge tone="neutral">Chặng {selected.order} · {selected.level}</Badge>
          </div>

          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2">
              <MapPin className="h-5 w-5 text-[var(--brand-fox)] shrink-0" aria-hidden="true" />
              <span>{selected.city}: {selected.titleVi}</span>
            </h2>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              Hoàn thành {selected.chaptersDone}/{selected.chaptersTotal} chương trong chặng này.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--text-secondary)]">
              Mục tiêu trọng tâm
            </h3>
            <ul className="space-y-2">
              {selected.objectives.map((obj) => (
                <li key={obj} className="flex items-start gap-2.5 text-sm text-[var(--text-primary)]">
                  <CheckCircle2 className="h-4 w-4 text-[var(--brand-primary)] mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <Link to="/flashcards">
              <Button>
                <span>Ôn từ vựng chặng này</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
            <Link to="/grammar">
              <Button variant="secondary">Xem ngữ pháp liên quan</Button>
            </Link>
            <Link to="/translation">
              <Button variant="ghost">Luyện dịch câu</Button>
            </Link>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/65 p-4 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[var(--brand-primary-ink)]">
              <Flag className="h-4 w-4" aria-hidden="true" />
              <span>Ghi chú văn hóa &amp; Ausbildung</span>
            </div>
            <p className="text-sm text-[var(--text-primary)] leading-relaxed">
              {selected.cultureNote}
            </p>
          </div>
          <div className="flex items-center gap-3 pt-2 border-t border-[var(--border-subtle)]">
            <FritzMascot pose={selected.status === 'completed' ? 'celebration' : 'idle'} size={54} decorative />
            <div className="text-xs text-[var(--text-secondary)]">
              <span className="font-semibold text-[var(--text-primary)] block">Gợi ý từ Fritz</span>
              Mỗi ngày 15 phút đều đặn hiệu quả hơn học dồn cuối tuần.
            </div>
          </div>
          {selected.status === 'roadmap' && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-purple)]">
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Nội dung B2 / Ausbildung sẽ mở ở giai đoạn mở rộng (Phase 10).</span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
