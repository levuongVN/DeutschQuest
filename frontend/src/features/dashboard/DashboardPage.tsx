import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Compass,
  Flame,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { FritzMascot } from '@/assets/mascot/FritzMascot';
import { Badge, Button, ProgressBar } from '@/components/ui/Primitives';
import { usePrototype } from '@/context/PrototypeContext';
import { useAuthSyncStore } from '@/store/useAuthSyncStore';
import { ensureStarterPersonalDeck, getUserOfflineDb, type LearningSkill } from '@/lib/offlineDb';
import { buildFsrsCardId } from '@/lib/fsrsClient';

interface SkillEvidenceRow {
  skill: LearningSkill;
  name: string;
  samples: number;
  pct: number | null;
  detail: string;
}

const TRACKED_SKILLS: { skill: LearningSkill; label: string }[] = [
  { skill: 'Meaning', label: 'Từ vựng (Meaning)' },
  { skill: 'Article', label: 'Mạo từ (der/die/das)' },
  { skill: 'Plural', label: 'Số nhiều (Plural)' },
  { skill: 'Spelling', label: 'Chính tả (Spelling)' },
  { skill: 'Conjugation', label: 'Chia động từ & Perfekt' },
];

export const DashboardPage: React.FC = () => {
  const { quests, toggleQuest } = usePrototype();
  const { profile, settings } = useAuthSyncStore();
  const effectiveUid = profile?.uid ?? 'guest-local';
  const dailyTargetMinutes = settings?.dailyTargetMinutes ?? 20;

  const [realStats, setRealStats] = useState<{
    vocabCount: number;
    dueCount: number;
    todayMinutes: number;
    totalXp: number;
    sessionsCount: number;
    skills: SkillEvidenceRow[];
  }>({
    vocabCount: 8,
    dueCount: 8,
    todayMinutes: 0,
    totalXp: 0,
    sessionsCount: 0,
    skills: TRACKED_SKILLS.map((s) => ({
      skill: s.skill,
      name: s.label,
      samples: 0,
      pct: null,
      detail: 'Chưa đủ chứng cứ (0/3 lượt)',
    })),
  });

  useEffect(() => {
    let active = true;
    void (async () => {
      const { vocabItems } = await ensureStarterPersonalDeck(effectiveUid);
      const db = getUserOfflineDb(effectiveUid);
      const [cards, events, sessions] = await Promise.all([
        db.reviewCards.toArray(),
        db.learningEvents.toArray(),
        db.studySessions.toArray(),
      ]);
      if (!active) return;

      const nowIso = new Date().toISOString();
      const cardById = new Map(cards.map((c) => [c.cardId, c]));
      const due = vocabItems.filter((w) => {
        const c = cardById.get(buildFsrsCardId(w.wordId, 'Meaning'));
        return !c || c.dueAtUtc <= nowIso;
      }).length;

      const todayPrefix = nowIso.slice(0, 10);
      const todayMinutes = sessions
        .filter((s) => s.completedAtUtc.startsWith(todayPrefix))
        .reduce((sum, s) => sum + s.durationMinutes, 0);
      const totalXp = sessions.reduce((sum, s) => sum + s.xpEarned, 0);

      const skills: SkillEvidenceRow[] = TRACKED_SKILLS.map(({ skill, label }) => {
        const skEvents = events.filter((e) => e.skill === skill);
        const n = skEvents.length;
        if (n < 3) {
          return {
            skill,
            name: label,
            samples: n,
            pct: null,
            detail: `Chưa đủ chứng cứ (${n}/3 lượt — không suy diễn thành thạo sớm)`,
          };
        }
        const ok = skEvents.filter((e) => e.outcome === 'correct').length;
        const pct = Math.round((ok / n) * 100);
        return {
          skill,
          name: label,
          samples: n,
          pct,
          detail: `${n} lượt thật · ${pct >= 80 ? 'Ổn định' : pct >= 55 ? 'Đang tiến bộ' : 'Cần củng cố'}`,
        };
      });

      setRealStats({
        vocabCount: vocabItems.length,
        dueCount: due,
        todayMinutes,
        totalXp,
        sessionsCount: sessions.length,
        skills,
      });
    })();
    return () => {
      active = false;
    };
  }, [effectiveUid]);

  const completedCount = quests.filter((q) => q.completed).length;
  const earnedTodayXp = quests.reduce((sum, q) => sum + (q.completed ? q.xp : 0), 0) + realStats.totalXp;
  const targetPct = Math.min(100, Math.round((realStats.todayMinutes / Math.max(1, dailyTargetMinutes)) * 100));

  return (
    <div className="space-y-6">
      {/* Editorial Adventure Journal Hero */}
      <section className="dq-card journal-grid-bg p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-start gap-4 sm:gap-5 min-w-0">
            <FritzMascot pose="happy" size={88} className="shrink-0" />
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="mint">A1.1 · Chặng Frankfurt</Badge>
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  Chủ đề: Tự giới thiệu &amp; Làm quen
                </span>
              </div>
              <h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-[var(--text-primary)] leading-tight">
                Chào buổi sáng! Sẵn sàng cho 15 phút tiếng Đức hôm nay?
              </h1>
              <p className="text-sm sm:text-[15px] text-[var(--text-secondary)] max-w-xl">
                Hôm nay tập trung ôn 5 thẻ từ vựng A1 cốt lõi và luyện 2 câu dịch ngắn về giới thiệu bản thân.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 w-full md:w-auto shrink-0">
            <Button asChild size="lg" className="w-full md:w-auto">
              <Link to="/flashcards">
                <span>Tiếp tục bài học hôm nay</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="secondary" size="md" className="w-full md:w-auto">
              <Link to="/translation">Luyện dịch 5 phút</Link>
            </Button>
          </div>
        </div>

        {/* Integrated Study Rhythm Ribbon (clean, non-admin feel) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-5 border-t border-[var(--border-subtle)]">
          <div className="flex items-center gap-3 rounded-xl bg-[var(--bg-surface)]/90 border border-[var(--border-subtle)] px-4 py-3">
            <div className="h-9 w-9 rounded-lg bg-[var(--brand-fox-soft)] text-[var(--brand-fox)] flex items-center justify-center shrink-0">
              <Flame className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-xs text-[var(--text-secondary)]">Thẻ FSRS đến hạn</div>
              <div className="text-base font-bold text-[var(--text-primary)]" data-testid="dashboard-due-count">
                {realStats.dueCount}/{realStats.vocabCount} từ
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-[var(--bg-surface)]/90 border border-[var(--border-subtle)] px-4 py-3">
            <div className="h-9 w-9 rounded-lg bg-[var(--brand-reward-soft)] text-[var(--brand-reward)] flex items-center justify-center shrink-0">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-xs text-[var(--text-secondary)]">XP thực tế đã ghi nhận</div>
              <div className="text-base font-bold text-[var(--text-primary)]" data-testid="dashboard-real-xp">
                {earnedTodayXp} XP ({realStats.sessionsCount} phiên)
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-[var(--bg-surface)]/90 border border-[var(--border-subtle)] px-4 py-3">
            <div className="h-9 w-9 rounded-lg bg-[var(--brand-secondary-soft)] text-[var(--brand-secondary-ink)] flex items-center justify-center shrink-0">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>Mục tiêu hôm nay</span>
                <span className="font-bold text-[var(--text-primary)]">
                  {realStats.todayMinutes}/{dailyTargetMinutes} phút
                </span>
              </div>
              <div className="mt-1.5">
                <ProgressBar value={targetPct} label={`Mục tiêu ${dailyTargetMinutes} phút mỗi ngày`} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main 2-Column Studio Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Daily Quests & Journey Link */}
        <div className="lg:col-span-7 space-y-5">
          <section className="dq-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[var(--text-primary)]">Nhiệm vụ hôm nay</h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Hoàn thành {completedCount}/{quests.length} mục · Sổ từ cá nhân đang có {realStats.vocabCount} từ
                </p>
              </div>
              <Badge tone="reward">+{earnedTodayXp} XP</Badge>
            </div>

            <ProgressBar value={completedCount} max={quests.length} label="Tiến độ nhiệm vụ hằng ngày" />

            <ul className="space-y-2.5">
              {quests.map((q) => (
                <motion.li
                  key={q.id}
                  layout
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => toggleQuest(q.id)}
                    aria-pressed={q.completed}
                    className="flex items-center gap-3 text-left min-w-0 flex-1 min-h-[42px] cursor-pointer"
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
                      className="min-h-[38px] inline-flex items-center rounded-lg px-2.5 text-xs font-bold text-[var(--brand-secondary-ink)] hover:bg-[var(--brand-secondary-soft)]"
                    >
                      Mở
                    </Link>
                  </div>
                </motion.li>
              ))}
            </ul>
          </section>

          {/* Compact Adventure Map Callout */}
          <section className="dq-card p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="h-11 w-11 rounded-xl bg-[var(--brand-primary-soft)] text-[var(--brand-primary-ink)] flex items-center justify-center shrink-0">
                <Compass className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Bản đồ hành trình Việt Nam → Đức
                </h2>
                <p className="text-sm text-[var(--text-secondary)]">
                  Đang ở chặng 2/9 (Frankfurt am Main). Chọn tự do mọi chặng A1–B1.
                </p>
              </div>
            </div>
            <Button asChild variant="secondary" size="sm" className="w-full sm:w-auto shrink-0">
              <Link to="/map">Mở Bản đồ</Link>
            </Button>
          </section>
        </div>

        {/* Right: Skill Readiness & Weak Spot */}
        <section className="dq-card p-5 sm:p-6 lg:col-span-5 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[var(--text-primary)]">Mức độ sẵn sàng</h2>
              <TrendingUp className="h-5 w-5 text-[var(--brand-primary)]" aria-hidden="true" />
            </div>

            <div className="space-y-4">
              {realStats.skills.map((skill) => (
                <div key={skill.skill} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-[var(--text-primary)]">{skill.name}</span>
                    <span className="font-bold text-[var(--text-primary)]">
                      {skill.pct === null ? '—' : `${skill.pct}%`}
                    </span>
                  </div>
                  <ProgressBar value={skill.pct ?? 0} label={`Thành thạo ${skill.name}`} />
                  <div className="text-xs text-[var(--text-secondary)]">{skill.detail}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--brand-fox)]/30 bg-[var(--brand-fox-soft)] p-4 space-y-2">
            <div className="text-xs font-bold uppercase tracking-wide text-[var(--brand-fox-ink)]">
              Gợi ý ôn tập trọng tâm
            </div>
            <p className="text-sm text-[var(--text-primary)] leading-relaxed">
              Ôn lại giống danh từ <strong>die Ausbildung</strong> và quy tắc biến âm ngôi <strong>du</strong> của động từ <em>sprechen</em>.
            </p>
            <Link
              to="/grammar"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-fox-ink)] underline pt-0.5"
            >
              <span>Mở bài Ngữ pháp Präsens</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
};
