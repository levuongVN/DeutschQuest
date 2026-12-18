import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Compass,
  Flame,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { FritzMascot } from '@/assets/mascot/FritzMascot';
import { Badge, Button, ProgressBar } from '@/components/ui/Primitives';
import { usePrototype } from '@/context/PrototypeContext';
import { ALPHA_PACK_METRICS } from '@/data/prototypeFixtures';

const SKILL_MASTERY = [
  { name: 'Từ vựng A1', pct: 68, sample: 'Mẫu: 14 lượt', confidence: 'Độ tin cậy: Trung bình' },
  { name: 'Mạo từ (der/die/das)', pct: 44, sample: 'Mẫu: 9 lượt', confidence: 'Cần ôn thêm' },
  { name: 'Chia động từ Präsens', pct: 76, sample: 'Mẫu: 12 lượt', confidence: 'Độ tin cậy: Trung bình' },
  { name: 'Dịch câu VI → DE', pct: 52, sample: 'Mẫu: 6 lượt', confidence: 'Mẫu nhỏ · Prototype' },
];

export const DashboardPage: React.FC = () => {
  const { quests, toggleQuest, savedWordIds } = usePrototype();
  const completedCount = quests.filter((q) => q.completed).length;
  const totalXp = quests.reduce((sum, q) => sum + (q.completed ? q.xp : 0), 120);

  return (
    <div className="space-y-6">
      {/* Hero Banner — Adventure Journal + Learning Studio */}
      <section className="dq-card journal-grid-bg p-5 sm:p-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-start gap-4 sm:gap-5 min-w-0">
          <FritzMascot pose="happy" size={84} className="shrink-0" />
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="mint">A1.1 · Chặng Frankfurt</Badge>
              <Badge tone="neutral">Prototype · Dữ liệu mẫu</Badge>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              Chào buổi sáng, cùng tiến thêm một bước tới Ausbildung!
            </h1>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-2xl">
              Chủ đề đang mở: <strong>Tự giới thiệu &amp; Làm quen</strong> ({ALPHA_PACK_METRICS.alphaDraftCount} mục Draft chờ duyệt ở Phase 8.5). Hôm nay ưu tiên ôn 5 thẻ từ vựng và 2 câu luyện dịch ngắn.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 w-full md:w-auto shrink-0">
          <Link to="/flashcards" className="w-full md:w-auto">
            <Button size="lg" className="w-full">
              <span>Tiếp tục bài học hôm nay</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
          <Link to="/translation" className="w-full md:w-auto">
            <Button variant="secondary" size="md" className="w-full">
              Luyện dịch 5 phút
            </Button>
          </Link>
        </div>
      </section>

      {/* Compact Metrics Strip */}
      <section aria-label="Chỉ số học tập mẫu" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="dq-card p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[var(--brand-fox-soft)] text-[var(--brand-fox)] flex items-center justify-center shrink-0">
            <Flame className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-[var(--text-secondary)]">Chuỗi ngày (mẫu)</div>
            <div className="text-lg font-bold text-[var(--text-primary)]">6 ngày</div>
          </div>
        </div>

        <div className="dq-card p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[var(--brand-reward-soft)] text-[var(--brand-reward)] flex items-center justify-center shrink-0">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-[var(--text-secondary)]">XP tuần này</div>
            <div className="text-lg font-bold text-[var(--text-primary)]">{totalXp} XP</div>
          </div>
        </div>

        <div className="dq-card p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)] flex items-center justify-center shrink-0">
            <Target className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-[var(--text-secondary)]">Mục tiêu hôm nay</div>
            <div className="text-base sm:text-lg font-bold text-[var(--text-primary)] whitespace-nowrap">15/20 phút</div>
          </div>
        </div>

        <div className="dq-card p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[var(--brand-secondary-soft)] text-[var(--brand-secondary-ink)] flex items-center justify-center shrink-0">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-[var(--text-secondary)]">Từ đã lưu mẫu</div>
            <div className="text-lg font-bold text-[var(--text-primary)]">{savedWordIds.length} từ</div>
          </div>
        </div>
      </section>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Daily Quests */}
        <section className="dq-card p-5 lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">Nhiệm vụ hằng ngày</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Nhấn để đánh dấu hoàn thành thử trong prototype ({completedCount}/{quests.length} hoàn thành)
              </p>
            </div>
            <Badge tone="reward">+{totalXp - 120} XP hôm nay</Badge>
          </div>

          <ProgressBar value={completedCount} max={quests.length} label="Tiến độ nhiệm vụ hằng ngày" />

          <ul className="space-y-2.5">
            {quests.map((q) => (
              <li
                key={q.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3"
              >
                <button
                  type="button"
                  onClick={() => toggleQuest(q.id)}
                  aria-pressed={q.completed}
                  className="flex items-center gap-3 text-left min-w-0 flex-1 min-h-[40px] cursor-pointer"
                >
                  {q.completed ? (
                    <CheckCircle2 className="h-5 w-5 text-[var(--brand-primary)] shrink-0" aria-hidden="true" />
                  ) : (
                    <Circle className="h-5 w-5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <div
                      className={
                        q.completed
                          ? 'text-sm font-semibold line-through text-[var(--text-muted)]'
                          : 'text-sm font-semibold text-[var(--text-primary)]'
                      }
                    >
                      {q.title}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">{q.progressText}</div>
                  </div>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge tone={q.completed ? 'mint' : 'neutral'}>+{q.xp} XP</Badge>
                  <Link
                    to={q.route}
                    className="min-h-[36px] inline-flex items-center rounded-lg px-2.5 text-xs font-semibold text-[var(--brand-secondary-ink)] hover:bg-[var(--brand-secondary-soft)]"
                  >
                    Mở
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Skill Mastery & Weakness Insight */}
        <section className="dq-card p-5 lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">Mức thành thạo theo kỹ năng</h2>
            <TrendingUp className="h-5 w-5 text-[var(--brand-primary)]" aria-hidden="true" />
          </div>

          <div className="space-y-3.5">
            {SKILL_MASTERY.map((skill) => (
              <div key={skill.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-[var(--text-primary)]">{skill.name}</span>
                  <span className="font-bold text-[var(--text-primary)]">{skill.pct}%</span>
                </div>
                <ProgressBar value={skill.pct} label={`Thành thạo ${skill.name}`} />
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <span>{skill.sample}</span>
                  <span>{skill.confidence}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-[var(--brand-fox)]/30 bg-[var(--brand-fox-soft)] p-3.5 space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-wide text-[var(--brand-fox-ink)]">
              Điểm cần chú ý (Prototype)
            </div>
            <p className="text-sm text-[var(--text-primary)]">
              Bạn hay nhầm giống danh từ <strong>die Ausbildung</strong> và biến âm ngôi <strong>du</strong> của <em>sprechen</em>.
            </p>
            <Link
              to="/grammar"
              className="inline-flex items-center gap-1 text-xs font-bold text-[var(--brand-fox-ink)] underline pt-1"
            >
              Xem nhanh bài Ngữ pháp Präsens <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>

      {/* Learning Map Preview Card */}
      <section className="dq-card p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)] flex items-center justify-center shrink-0">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Bản đồ hành trình: Việt Nam → 8 thành phố Đức → Ausbildung
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Đang ở chặng 2/9 (Frankfurt am Main · A1.1). Bạn có thể chọn tự do bất kỳ chặng A1–B1 nào mà không bị khóa tuần tự.
            </p>
          </div>
        </div>
        <Link to="/map" className="shrink-0 w-full sm:w-auto">
          <Button variant="secondary" className="w-full sm:w-auto">
            Mở Bản đồ hành trình
          </Button>
        </Link>
      </section>
    </div>
  );
};
