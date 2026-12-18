import {
  getUserOfflineDb,
  type CustomStudySessionRecord,
  type GamificationProfileRecord,
  type LearningEventRecord,
  type LearningSkill,
} from '@/lib/offlineDb';

export interface RecommendationWeights {
  weakness: number;
  forgettingRisk: number;
  levelFit: number;
  userGoal: number;
}

export const DEFAULT_WEIGHTS: RecommendationWeights = {
  weakness: 35,
  forgettingRisk: 30,
  levelFit: 20,
  userGoal: 15,
};

export interface WordSkillWeakness {
  wordId: string;
  skill: LearningSkill;
  sampleCount: number;
  accuracyRate: number;
  reasonVi: string;
}

export interface DailyPlanItem {
  id: string;
  actionType: 'review_due' | 'fix_weakness' | 'kapitel_lesson';
  titleVi: string;
  route: string;
  priorityScore: number;
  reasonVi: string;
  estimatedMinutes: number;
}

export interface ShopItem {
  itemId: string;
  nameVi: string;
  descriptionVi: string;
  category: 'outfit' | 'freeze';
  costMuenzen: number;
  badgeText: string;
}

export const FRITZ_SHOP_CATALOG: ShopItem[] = [
  {
    itemId: 'outfit-default',
    nameVi: 'Áo khoác xanh Fritz (Mặc định)',
    descriptionVi: 'Trang phục thám hiểm mặc định của cáo Fritz.',
    category: 'outfit',
    costMuenzen: 0,
    badgeText: 'Mặc định',
  },
  {
    itemId: 'outfit-scarf',
    nameVi: 'Khăn choàng mùa đông Berlin',
    descriptionVi: 'Giữ ấm cho Fritz khi chinh phục chặng Berlin.',
    category: 'outfit',
    costMuenzen: 40,
    badgeText: '40 Münzen',
  },
  {
    itemId: 'outfit-backpack',
    nameVi: 'Ba lô du học Ausbildung',
    descriptionVi: 'Ba lô sổ tay gọn gàng cho hành trình sang Đức.',
    category: 'outfit',
    costMuenzen: 60,
    badgeText: '60 Münzen',
  },
  {
    itemId: 'streak-freeze',
    nameVi: 'Đóng băng Streak (1 ngày)',
    descriptionVi: 'Bảo vệ chuỗi ngày học khi bạn có việc bận đột xuất (0 tiền thật).',
    category: 'freeze',
    costMuenzen: 30,
    badgeText: '30 Münzen',
  },
];

export function normalizeWeights(w: RecommendationWeights): RecommendationWeights {
  const a = Math.max(0, w.weakness);
  const b = Math.max(0, w.forgettingRisk);
  const c = Math.max(0, w.levelFit);
  const d = Math.max(0, w.userGoal);
  const sum = a + b + c + d;
  if (sum <= 0.0001) return { weakness: 0.35, forgettingRisk: 0.3, levelFit: 0.2, userGoal: 0.15 };
  return {
    weakness: Number((a / sum).toFixed(4)),
    forgettingRisk: Number((b / sum).toFixed(4)),
    levelFit: Number((c / sum).toFixed(4)),
    userGoal: Number((d / sum).toFixed(4)),
  };
}

/**
 * Detects word+skill weaknesses strictly from >= 3 confirmed events.
 * Unknown (< 3 events) is NEVER classified as weak.
 */
export function detectWordSkillWeaknesses(events: LearningEventRecord[]): WordSkillWeakness[] {
  const uniqueMap = new Map<string, LearningEventRecord>();
  for (const ev of events) {
    if (!uniqueMap.has(ev.eventId)) uniqueMap.set(ev.eventId, ev);
  }

  const grouped = new Map<string, LearningEventRecord[]>();
  for (const ev of uniqueMap.values()) {
    const key = `${ev.wordId}::${ev.skill}`;
    const arr = grouped.get(key) ?? [];
    arr.push(ev);
    grouped.set(key, arr);
  }

  const weaknesses: WordSkillWeakness[] = [];
  for (const list of grouped.values()) {
    if (list.length < 3) continue; // Minimum evidence gate
    const ok = list.filter((e) => e.outcome === 'correct').length;
    const acc = Math.round((ok / list.length) * 100);
    if (acc < 65) {
      const first = list[0]!;
      weaknesses.push({
        wordId: first.wordId,
        skill: first.skill,
        sampleCount: list.length,
        accuracyRate: acc,
        reasonVi: `Độ chính xác kỹ năng ${first.skill} đạt ${acc}% qua ${list.length} lượt xác nhận.`,
      });
    }
  }

  return weaknesses.sort((a, b) => a.accuracyRate - b.accuracyRate || b.sampleCount - a.sampleCount);
}

export function buildDailyLearningPlan(params: {
  events: LearningEventRecord[];
  dueCardsCount: number;
  activeKapitelId: string;
  weights?: RecommendationWeights;
}): { isColdStart: boolean; appliedWeights: RecommendationWeights; items: DailyPlanItem[] } {
  const w = normalizeWeights(params.weights ?? DEFAULT_WEIGHTS);
  const weaknesses = detectWordSkillWeaknesses(params.events);
  const isColdStart = params.events.length < 3;
  const items: DailyPlanItem[] = [];

  if (params.dueCardsCount > 0) {
    items.push({
      id: 'rec-due-fsrs',
      actionType: 'review_due',
      titleVi: `Ôn ${params.dueCardsCount} thẻ FSRS đến hạn`,
      route: '/flashcards',
      priorityScore: Number((w.forgettingRisk * 100 + w.userGoal * 40).toFixed(1)),
      reasonVi: `Ưu tiên nguy cơ quên (${Math.round(w.forgettingRisk * 100)}%): giữ trí nhớ dài hạn trước khi nạp từ mới.`,
      estimatedMinutes: Math.max(3, Math.min(10, params.dueCardsCount)),
    });
  }

  if (weaknesses.length > 0) {
    const top = weaknesses[0]!;
    items.push({
      id: `rec-weak-${top.wordId}-${top.skill}`,
      actionType: 'fix_weakness',
      titleVi: `Củng cố điểm yếu kỹ năng ${top.skill} (${weaknesses.length} mục)`,
      route: '/flashcards',
      priorityScore: Number((w.weakness * 100 + w.levelFit * 35).toFixed(1)),
      reasonVi: `Trọng số điểm yếu (${Math.round(w.weakness * 100)}%): ${top.reasonVi}`,
      estimatedMinutes: 5,
    });
  }

  items.push({
    id: `rec-kapitel-${params.activeKapitelId}`,
    actionType: 'kapitel_lesson',
    titleVi: isColdStart
      ? `Khởi động nhẹ nhàng với chương hiện tại (${params.activeKapitelId})`
      : `Luyện dịch & Ngữ pháp theo chương (${params.activeKapitelId})`,
    route: '/translation',
    priorityScore: Number((w.levelFit * 100 + w.userGoal * 50).toFixed(1)),
    reasonVi: isColdStart
      ? 'Chế độ Cold Start (0 AI): bắt đầu từ Kapitel đang chọn và ôn thẻ đến hạn.'
      : `Phù hợp trình độ (${Math.round(w.levelFit * 100)}%) & mục tiêu ngày (${Math.round(w.userGoal * 100)}%).`,
    estimatedMinutes: 7,
  });

  return {
    isColdStart,
    appliedWeights: w,
    items: items.sort((a, b) => b.priorityScore - a.priorityScore),
  };
}

export async function getOrCreateGamificationProfile(uid: string): Promise<GamificationProfileRecord> {
  const db = getUserOfflineDb(uid);
  const existing = await db.gamificationProfile.get('main');
  if (existing) return existing;

  const initial: GamificationProfileRecord = {
    id: 'main',
    totalXp: 0,
    level: 1,
    muenzen: 50,
    streakDays: 1,
    streakFreezes: 1,
    lastActiveLocalDate: new Date().toISOString().slice(0, 10),
    equippedOutfitId: 'outfit-default',
    ownedItemIds: ['outfit-default'],
    awardedEventIds: [],
    unlockedAchievements: ['welcome-ausbildung'],
    updatedAtUtc: new Date().toISOString(),
  };
  await db.gamificationProfile.put(initial);
  return initial;
}

export async function buyShopItemOfflineAtomic(
  uid: string,
  itemId: string,
): Promise<{ ok: boolean; error?: string; profile: GamificationProfileRecord }> {
  const db = getUserOfflineDb(uid);
  const current = await getOrCreateGamificationProfile(uid);
  const item = FRITZ_SHOP_CATALOG.find((x) => x.itemId === itemId);
  if (!item) return { ok: false, error: 'Vật phẩm không tồn tại.', profile: current };
  if (item.category === 'outfit' && current.ownedItemIds.includes(item.itemId)) {
    return { ok: false, error: 'Bạn đã sở hữu trang phục này rồi.', profile: current };
  }
  if (current.muenzen < item.costMuenzen) {
    return {
      ok: false,
      error: `Không đủ Münzen (cần ${item.costMuenzen}, hiện có ${current.muenzen}).`,
      profile: current,
    };
  }

  const updated: GamificationProfileRecord = {
    ...current,
    muenzen: current.muenzen - item.costMuenzen,
    ownedItemIds:
      item.category === 'outfit'
        ? Array.from(new Set([...current.ownedItemIds, item.itemId]))
        : current.ownedItemIds,
    streakFreezes: item.category === 'freeze' ? current.streakFreezes + 1 : current.streakFreezes,
    updatedAtUtc: new Date().toISOString(),
  };
  await db.gamificationProfile.put(updated);
  return { ok: true, profile: updated };
}

export async function equipOutfitOffline(
  uid: string,
  outfitId: string,
): Promise<GamificationProfileRecord> {
  const db = getUserOfflineDb(uid);
  const current = await getOrCreateGamificationProfile(uid);
  if (!current.ownedItemIds.includes(outfitId)) return current;
  const updated: GamificationProfileRecord = {
    ...current,
    equippedOutfitId: outfitId,
    updatedAtUtc: new Date().toISOString(),
  };
  await db.gamificationProfile.put(updated);
  return updated;
}

export async function saveCustomStudySession(
  uid: string,
  session: CustomStudySessionRecord,
): Promise<void> {
  const db = getUserOfflineDb(uid);
  await db.customSessionState.put(session);
}

export async function loadCustomStudySession(uid: string): Promise<CustomStudySessionRecord | null> {
  const db = getUserOfflineDb(uid);
  return (await db.customSessionState.get('active')) ?? null;
}
