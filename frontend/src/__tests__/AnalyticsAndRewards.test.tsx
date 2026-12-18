import { describe, expect, it } from 'vitest';
import {
  buildDailyLearningPlan,
  buyShopItemOfflineAtomic,
  detectWordSkillWeaknesses,
  equipOutfitOffline,
  getOrCreateGamificationProfile,
  normalizeWeights,
} from '@/lib/learningAnalytics';
import type { LearningEventRecord } from '@/lib/offlineDb';

function mkEv(eventId: string, wordId: string, skill: LearningEventRecord['skill'], outcome: LearningEventRecord['outcome']): LearningEventRecord {
  return {
    eventId,
    deviceId: 'dev-p8',
    wordId,
    skill,
    mode: 'Article',
    rating: outcome === 'correct' ? 'Good' : 'Again',
    outcome,
    hintsUsed: 0,
    occurredAtUtc: '2026-12-19T00:00:00.000Z',
    contentVersion: 'personal-v1',
    generationVersion: 'exgen-v1.0.0',
    reliability: 'confirmed',
    synced: false,
  };
}

describe('DeutschQuest Phase 8 — Analytics, Recommendation Engine (35/30/20/15) & Gamification Shop', () => {
  it('separates Apfel Article weakness from Meaning, treats unknown (<3) as NOT weak, and normalizes custom weights', () => {
    const events: LearningEventRecord[] = [
      mkEv('e1', 'w-buch', 'Plural', 'incorrect'),
      mkEv('e2', 'w-buch', 'Plural', 'incorrect'), // Only 2 samples -> NOT weak yet!
      mkEv('e3', 'w-apfel', 'Meaning', 'correct'),
      mkEv('e4', 'w-apfel', 'Meaning', 'correct'),
      mkEv('e5', 'w-apfel', 'Meaning', 'correct'),
      mkEv('e6', 'w-apfel', 'Article', 'incorrect'),
      mkEv('e7', 'w-apfel', 'Article', 'incorrect'),
      mkEv('e8', 'w-apfel', 'Article', 'incorrect'),
      mkEv('e9', 'w-apfel', 'Article', 'correct'),
    ];

    const weaknesses = detectWordSkillWeaknesses(events);
    expect(weaknesses).toHaveLength(1);
    expect(weaknesses[0]!.wordId).toBe('w-apfel');
    expect(weaknesses[0]!.skill).toBe('Article');

    const norm = normalizeWeights({ weakness: 70, forgettingRisk: 15, levelFit: 10, userGoal: 5 });
    expect(norm.weakness + norm.forgettingRisk + norm.levelFit + norm.userGoal).toBeCloseTo(1, 3);

    const plan = buildDailyLearningPlan({
      events,
      dueCardsCount: 4,
      activeKapitelId: 'a1-1-kapitel-1',
      weights: { weakness: 70, forgettingRisk: 15, levelFit: 10, userGoal: 5 },
    });
    expect(plan.isColdStart).toBe(false);
    expect(plan.items[0]!.actionType).toBe('fix_weakness');

    // Cold-start plan with 0 events
    const cold = buildDailyLearningPlan({
      events: [],
      dueCardsCount: 0,
      activeKapitelId: 'a1-1-kapitel-1',
    });
    expect(cold.isColdStart).toBe(true);
    expect(cold.items[0]!.reasonVi).toContain('Cold Start');
  });

  it('enforces atomic Münzen shop purchases (no negative balance) and outfit equipping in Dexie', async () => {
    const uid = `p8-shop-${crypto.randomUUID().slice(0, 8)}`;
    const init = await getOrCreateGamificationProfile(uid);
    expect(init.muenzen).toBe(50);

    // Buy scarf (40 Münzen) -> 10 left
    const buy1 = await buyShopItemOfflineAtomic(uid, 'outfit-scarf');
    expect(buy1.ok).toBe(true);
    expect(buy1.profile.muenzen).toBe(10);
    expect(buy1.profile.ownedItemIds).toContain('outfit-scarf');

    // Attempt to buy backpack (60 Münzen > 10) -> rejected atomically
    const buy2 = await buyShopItemOfflineAtomic(uid, 'outfit-backpack');
    expect(buy2.ok).toBe(false);
    expect(buy2.error).toContain('Không đủ Münzen');
    expect(buy2.profile.muenzen).toBe(10);

    // Equip owned scarf
    const equipped = await equipOutfitOffline(uid, 'outfit-scarf');
    expect(equipped.equippedOutfitId).toBe('outfit-scarf');
  });
});
