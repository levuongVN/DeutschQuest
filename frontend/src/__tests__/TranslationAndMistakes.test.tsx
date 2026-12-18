import { describe, expect, it } from 'vitest';
import {
  addPersonalVariantOffline,
  ALL_MISTAKE_CATEGORIES,
  gradeTranslationDeterministic,
  recordTranslationAttemptAndMistake,
  STARTER_DE_TO_VI_ITEMS,
} from '@/lib/translationEngine';
import { getUserOfflineDb } from '@/lib/offlineDb';

describe('DeutschQuest Phase 7A — Two-Way Deterministic Translation Grader & Mistake Book', () => {
  it('supports all 10 mistake categories and grades both VI->DE and DE->VI accurately without false failures', () => {
    expect(ALL_MISTAKE_CATEGORIES).toHaveLength(10);

    // VI -> DE exact accepted variant -> Correct (score 100, NOT eligible for AI)
    const exact = gradeTranslationDeterministic('ViToDe', 'Ich heiße Minh.', [
      'Mein Name ist Minh.',
      'Ich heiße Minh.',
    ]);
    expect(exact.outcome).toBe('correct');
    expect(exact.score).toBe(100);
    expect(exact.eligibleForAiAdvisory).toBe(false);

    // VI -> DE lowercase German noun -> NeedsReview (score null) + CAPITALIZATION tag
    const capDiff = gradeTranslationDeterministic('ViToDe', 'ich heiße minh.', ['Ich heiße Minh.']);
    expect(capDiff.outcome).toBe('needs_review');
    expect(capDiff.score).toBeNull();
    expect(capDiff.detectedTags).toContain('CAPITALIZATION');

    // VI -> DE article swap -> NeedsReview + ARTICLE tag
    const artDiff = gradeTranslationDeterministic('ViToDe', 'Ich helfe den Freund.', ['Ich helfe dem Freund.']);
    expect(artDiff.outcome).toBe('needs_review');
    expect(artDiff.detectedTags).toContain('ARTICLE');

    // DE -> VI case-insensitive accepted
    const deVi = gradeTranslationDeterministic('DeToVi', 'tôi sống ở berlin đã hai năm', [
      'Tôi sống ở Berlin đã hai năm.',
    ]);
    expect(deVi.outcome).toBe('correct');
  });

  it('persists mistakes to Dexie, accepts personal variants, and resolves mistake upon correct retry', async () => {
    const uid = `p7a-tr-${crypto.randomUUID().slice(0, 8)}`;
    const item = STARTER_DE_TO_VI_ITEMS[0]!;

    // 1. Wrong attempt creates unresolved mistake in Mistake Book
    const wrongGrade = gradeTranslationDeterministic('DeToVi', 'Tôi đi học', item.acceptedAnswers);
    expect(wrongGrade.outcome).toBe('incorrect');
    const { mistake } = await recordTranslationAttemptAndMistake(uid, item, 'Tôi đi học', wrongGrade);
    expect(mistake).not.toBeNull();
    expect(mistake?.resolved).toBe(false);

    const db = getUserOfflineDb(uid);
    const storedMistakes = await db.mistakes.toArray();
    expect(storedMistakes).toHaveLength(1);
    expect(storedMistakes[0]!.resolved).toBe(false);

    // 2. Save a personal variant & verify deterministic grader now marks it Correct
    const variant = await addPersonalVariantOffline(uid, item.id, 'DeToVi', 'Mình ở Berlin 2 năm rồi');
    const variantGrade = gradeTranslationDeterministic(
      'DeToVi',
      'Mình ở Berlin 2 năm rồi',
      item.acceptedAnswers,
      [variant.variantText],
    );
    expect(variantGrade.outcome).toBe('correct');

    // 3. Correct retry automatically marks mistake resolved in Mistake Book
    await recordTranslationAttemptAndMistake(uid, item, 'Mình ở Berlin 2 năm rồi', variantGrade);
    const afterRetry = await db.mistakes.get(`mistake-${item.id}`);
    expect(afterRetry?.resolved).toBe(true);
  });
});
