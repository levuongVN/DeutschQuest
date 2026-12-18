import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2, Compass, Flag, MapPin, Sparkles } from 'lucide-react';
import { LEARNING_MAP_MILESTONES, type MapMilestone } from '@/data/prototypeFixtures';
import { Badge, Button, ProgressBar } from '@/components/ui/Primitives';
import { FritzMascot } from '@/assets/mascot/FritzMascot';
import { cn } from '@/lib/cn';
import { useAuthSyncStore } from '@/store/useAuthSyncStore';
import { getOrCreateCurriculumState } from '@/lib/contentService';
import { getUserOfflineDb } from '@/lib/offlineDb';

const STATUS_META: Record<
  MapMilestone['status'],
  { label: string; tone: 'mint' | 'fox' | 'blue' | 'neutral'; fill: string }
> = {
  completed: { label: 'Hoàn thành', tone: 'mint', fill: '#09795D' },
  current: { label: 'Đang học', tone: 'fox', fill: '#C95216' },
  available: { label: 'Mở tự do', tone: 'blue', fill: '#1E56D6' },
  roadmap: { label: 'Mở rộng B2+', tone: 'neutral', fill: '#5B6E82' },
};

/** Minimal, authentic architectural silhouettes for each German journey milestone */
const CityLandmark: React.FC<{ id: string }> = ({ id }) => {
  switch (id) {
    case 'vn-start': // Lotus / Pagoda silhouette
      return (
        <g transform="translate(0, -44)" opacity="0.55" fill="var(--brand-primary)">
          <path d="M-12 8 Q0 -6 12 8 Z" />
          <path d="M-8 12 L8 12 L10 16 L-10 16 Z" />
        </g>
      );
    case 'frankfurt': // Main Tower skyline
      return (
        <g transform="translate(0, -48)" opacity="0.5" fill="var(--brand-fox)">
          <rect x="-14" y="4" width="6" height="14" rx="1" />
          <rect x="-5" y="-4" width="8" height="22" rx="1.5" />
          <rect x="6" y="7" width="7" height="11" rx="1" />
        </g>
      );
    case 'muenchen': // Frauenkirche twin domes
      return (
        <g transform="translate(0, -46)" opacity="0.48" fill="var(--brand-secondary)">
          <rect x="-10" y="4" width="6" height="14" />
          <circle cx="-7" cy="3" r="3.5" />
          <rect x="4" y="4" width="6" height="14" />
          <circle cx="7" cy="3" r="3.5" />
          <rect x="-4" y="10" width="8" height="8" />
        </g>
      );
    case 'stuttgart': // Black Forest pines & valley hills
      return (
        <g transform="translate(0, -45)" opacity="0.5" fill="var(--brand-primary)">
          <path d="M-11 16 L-6 2 L-1 16 Z" />
          <path d="M0 16 L6 -2 L12 16 Z" />
        </g>
      );
    case 'koeln': // Kölner Dom twin gothic spires
      return (
        <g transform="translate(0, -64)" opacity="0.5" fill="var(--brand-secondary)">
          <path d="M-10 18 L-6 -4 L-2 18 Z" />
          <path d="M2 18 L6 -4 L10 18 Z" />
          <rect x="-4" y="10" width="8" height="8" />
        </g>
      );
    case 'hamburg': // Elbphilharmonie wave roof
      return (
        <g transform="translate(0, -64)" opacity="0.5" fill="var(--brand-secondary)">
          <path d="M-14 14 L-14 6 Q-7 0 0 6 T14 4 L14 14 Z" />
          <path d="M-16 18 Q-8 15 0 18 T16 18" fill="none" stroke="var(--brand-secondary)" strokeWidth="1.5" />
        </g>
      );
    case 'berlin': // Brandenburger Tor
      return (
        <g transform="translate(0, -46)" opacity="0.5" fill="var(--brand-secondary)">
          <rect x="-14" y="2" width="28" height="3.5" rx="1" />
          <rect x="-12" y="5.5" width="3" height="12" />
          <rect x="-4.5" y="5.5" width="3" height="12" />
          <rect x="1.5" y="5.5" width="3" height="12" />
          <rect x="9" y="5.5" width="3" height="12" />
          <rect x="-6" y="-2" width="12" height="4" rx="1" />
        </g>
      );
    case 'leipzig': // Dresden Frauenkirche dome
      return (
        <g transform="translate(0, -44)" opacity="0.45" fill="var(--text-secondary)">
          <path d="M-10 16 Q0 -4 10 16 Z" />
          <circle cx="0" cy="0" r="2.2" />
        </g>
      );
    case 'ausbildung-goal': // Achievement crest & star
      return (
        <g transform="translate(0, -64)" opacity="0.7" fill="var(--brand-reward)">
          <path d="M0 -4 L3 3 L10 4 L5 9 L6 16 L0 12.5 L-6 16 L-5 9 L-10 4 L-3 3 Z" />
        </g>
      );
    default:
      return null;
  }
};

export const LearningMapPage: React.FC = () => {
  const { profile } = useAuthSyncStore();
  const effectiveUid = profile?.uid ?? 'guest-local';
  const [selectedId, setSelectedId] = useState<string>('frankfurt');
  const [realLearnedCount, setRealLearnedCount] = useState<number>(0);
  const [realSessionsCount, setRealSessionsCount] = useState<number>(0);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [curr, sessions] = await Promise.all([
        getOrCreateCurriculumState(effectiveUid),
        getUserOfflineDb(effectiveUid).studySessions.toArray(),
      ]);
      if (!active) return;
      setRealLearnedCount(curr.learnedKapitelIds.length);
      setRealSessionsCount(sessions.length);
    })();
    return () => {
      active = false;
    };
  }, [effectiveUid]);

  const selected =
    LEARNING_MAP_MILESTONES.find((m) => m.id === selectedId) ?? LEARNING_MAP_MILESTONES[0]!;

  const completedChapters = realLearnedCount;
  const totalChapters = LEARNING_MAP_MILESTONES.reduce((s, m) => s + m.chaptersTotal, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <Badge tone="mint" className="mb-1.5">Lộ trình A1 → B2 · Ausbildung</Badge>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Hành trình từ Việt Nam đến Đức
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Chọn tự do bất kỳ thành phố nào để xem mục tiêu bài học, ghi chú văn hóa và bắt đầu luyện ngay.
          </p>
        </div>

        <div className="dq-card px-4 py-3 flex items-center gap-3 shrink-0">
          <div className="text-right">
            <div className="text-xs font-medium text-[var(--text-secondary)]">
              Tiến độ thật ({realSessionsCount} phiên)
            </div>
            <div className="text-sm font-bold text-[var(--text-primary)]">
              {completedChapters}/{totalChapters} chương
            </div>
          </div>
          <div className="w-24">
            <ProgressBar value={completedChapters} max={totalChapters} label="Tiến độ toàn hành trình" />
          </div>
        </div>
      </div>

      {/* Desktop/Tablet Illustrated Adventure Map SVG */}
      <section className="hidden md:block dq-card journal-grid-bg p-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Compass className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
            <span>Bản đồ hành trình Adventure Journal</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge tone="mint">Hoàn thành</Badge>
            <Badge tone="fox">Đang học</Badge>
            <Badge tone="blue">Mở tự do</Badge>
            <Badge tone="neutral">Mở rộng B2+</Badge>
          </div>
        </div>

        <svg
          viewBox="0 0 1100 356"
          className="w-full h-auto select-none"
          role="img"
          aria-label="Bản đồ hành trình học tiếng Đức minh họa qua 9 chặng từ Việt Nam đến các thành phố Đức và Ausbildung"
        >
          {/* Journal Map Frame + Topographic Arcs */}
          <rect
            x="14"
            y="14"
            width="1072"
            height="328"
            rx="20"
            fill="var(--bg-canvas)"
            fillOpacity="0.65"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <path d="M 30 290 Q 240 245, 440 295 T 860 280 T 1065 250" fill="none" stroke="var(--border-subtle)" strokeWidth="1" opacity="0.8" />
          <path d="M 30 95 Q 320 45, 620 85 T 1065 70" fill="none" stroke="var(--border-subtle)" strokeWidth="1" opacity="0.7" />

          {/* Subtle Compass Rose (top-left) */}
          <g transform="translate(64, 58)" opacity="0.55" stroke="var(--text-secondary)" fill="var(--text-secondary)">
            <circle r="18" fill="none" strokeWidth="1.2" strokeDasharray="3 2" />
            <path d="M0 -14 L3.5 -2 L0 0 L-3.5 -2 Z" />
            <path d="M0 14 L2.5 2 L0 0 L-2.5 2 Z" opacity="0.45" />
            <text x="0" y="-21" textAnchor="middle" fontSize="9" fontWeight="700" stroke="none">N</text>
          </g>

          {/* Dashed Scenic Trail */}
          <path
            d="M 68 265 Q 130 230, 195 215 T 328 258 T 455 185 T 580 130 T 705 105 T 820 165 T 925 235 T 1030 145"
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth="4.5"
            strokeDasharray="10 8"
            strokeLinecap="round"
          />

          {/* Completed Trail Highlight */}
          <path
            d="M 68 265 Q 130 230, 195 215"
            fill="none"
            stroke="var(--brand-primary)"
            strokeWidth="5.5"
            strokeLinecap="round"
          />

          {LEARNING_MAP_MILESTONES.map((m) => {
            const meta = STATUS_META[m.status];
            const isSelected = m.id === selected.id;
            const cy = m.y + 10;
            const labelAbove = cy < 160;
            return (
              <g
                key={m.id}
                transform={`translate(${m.x}, ${cy})`}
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
                <CityLandmark id={m.id} />

                {isSelected && (
                  <circle r="27" fill="none" stroke="var(--focus-ring)" strokeWidth="3" strokeDasharray="4 3" />
                )}
                <circle r="19" fill={meta.fill} stroke="var(--bg-surface)" strokeWidth="3.5" />
                <text y="5" textAnchor="middle" fill="#FFFFFF" fontSize="13" fontWeight="700">
                  {m.order}
                </text>

                <text
                  y={labelAbove ? -36 : 38}
                  textAnchor="middle"
                  fill="var(--text-primary)"
                  fontSize="12"
                  fontWeight="700"
                >
                  {m.city.split(' · ')[0]}
                </text>
                <text
                  y={labelAbove ? -23 : 52}
                  textAnchor="middle"
                  fill="var(--text-secondary)"
                  fontSize="11"
                  fontWeight="600"
                >
                  {m.level}
                </text>

                {/* Active explorer marker badge for current milestone */}
                {m.status === 'current' && (
                  <g transform="translate(26, -24)">
                    <circle r="12" fill="var(--brand-fox-soft)" stroke="var(--brand-fox)" strokeWidth="1.5" />
                    <path d="M-5 2 L-4 -5 L0 -1 L4 -5 L5 2 Q0 7 -5 2 Z" fill="#E86A28" />
                    <circle cx="-2" cy="1" r="1" fill="#1B2A3B" />
                    <circle cx="2" cy="1" r="1" fill="#1B2A3B" />
                  </g>
                )}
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
                'w-full text-left dq-card p-3.5 flex items-center justify-between gap-3 cursor-pointer transition-colors',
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
                  <div className="font-bold text-sm text-[var(--text-primary)] truncate">{m.city}</div>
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

      {/* Animated Chapter Detail Panel */}
      <motion.section
        key={selected.id}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16 }}
        className="dq-card p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6"
      >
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
            <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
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
            <Button asChild>
              <Link to="/flashcards">
                <span>Ôn từ vựng chặng này</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="secondary">
              <Link to="/grammar">Ngữ pháp liên quan</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link to="/translation">Luyện dịch câu</Link>
            </Button>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/65 p-4 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[var(--brand-primary-ink)]">
              <Flag className="h-4 w-4" aria-hidden="true" />
              <span>Văn hóa Đức &amp; Ausbildung</span>
            </div>
            <p className="text-sm text-[var(--text-primary)] leading-relaxed">{selected.cultureNote}</p>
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
              <span>Nội dung B2 / Ausbildung nằm trong lộ trình mở rộng.</span>
            </div>
          )}
        </div>
      </motion.section>
    </div>
  );
};
