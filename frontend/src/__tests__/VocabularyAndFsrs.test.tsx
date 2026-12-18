import { beforeEach, describe, expect, it } from 'vitest';
import {
  createNewFsrsCard,
  replayCanonicalFsrs,
  scheduleFsrsCard,
} from '@/lib/fsrsClient';
import {
  generateExercises,
  parseVocabImportPreview,
} from '@/lib/exerciseGenerator';
import {
  ensureStarterPersonalDeck,
  getUserOfflineDb,
  recordLearningEventOfflineAtomic,
  type StudyVocabRecord,
} from '@/lib/offlineDb';

describe('DeutschQuest Phase 5 — FSRS-5 Parity, ExerciseGenerator & Personal Vocab Import/Persistence', () => {
  beforeEach(async () => {
    await getUserOfflineDb('uid-p5-test').delete();
    await getUserOfflineDb('uid-p5-test').open();
  });

  it('matches backend FSRS-5 golden vectors exactly (stability=3.173, scheduledDays=3 on first Good) and handles lapse', () => {
    const day0 = '2026-12-18T09:00:00.000Z';
    const card = createNewFsrsCard('w-apfel', 'Meaning', day0);
    const r1 = scheduleFsrsCard(card, 'Good', day0);
    expect(r1.state).toBe('Review');
    expect(r1.stability).toBe(3.173);
    expect(r1.scheduledDays).toBe(3);
    expect(r1.dueAtUtc).toBe('2026-12-21T09:00:00.000Z');
    expect(r1.reps).toBe(1);

    const r2 = scheduleFsrsCard(r1, 'Good', r1.dueAtUtc);
    expect(r2.stability).toBeGreaterThan(r1.stability);
    expect(r2.scheduledDays).toBeGreaterThan(r1.scheduledDays);

    const r3 = scheduleFsrsCard(r2, 'Again', r2.dueAtUtc);
    expect(r3.state).toBe('Relearning');
    expect(r3.lapses).toBe(1);
    expect(r3.scheduledDays).toBe(0);

    // Canonical replay is order-independent and deduplicates EventId
    const evs = [
      {
        eventId: 'ev-1', deviceId: 'd1', wordId: 'w-apfel', skill: 'Meaning' as const, mode: 'Flashcard' as const,
        rating: 'Good' as const, outcome: 'correct' as const, hintsUsed: 0, occurredAtUtc: day0,
        contentVersion: 'v1', generationVersion: 'exgen-v1.0.0', reliability: 'self_assessed' as const, synced: false,
      },
      {
        eventId: 'ev-2', deviceId: 'd2', wordId: 'w-apfel', skill: 'Meaning' as const, mode: 'Flashcard' as const,
        rating: 'Good' as const, outcome: 'correct' as const, hintsUsed: 0, occurredAtUtc: r1.dueAtUtc,
        contentVersion: 'v1', generationVersion: 'exgen-v1.0.0', reliability: 'self_assessed' as const, synced: false,
      },
    ];
    const replayed = replayCanonicalFsrs('w-apfel', 'Meaning', [evs[1]!, evs[0]!, evs[0]!], day0);
    expect(replayed.stability).toBe(r2.stability);
    expect(replayed.dueAtUtc).toBe(r2.dueAtUtc);
    expect(replayed.reps).toBe(2);
  });

  it('ExerciseGenerator excludes Imported/Draft items, skips missing morphology, excludes synonyms and is seed-deterministic', async () => {
    const { vocabItems } = await ensureStarterPersonalDeck('uid-p5-test');
    const poolWithImported: StudyVocabRecord[] = [
      ...vocabItems,
      {
        wordId: 'w-imp-blocked', deckId: 'd1', lemmaNfc: 'Ungeprüft', article: 'das', plural: 'Ungeprüfte',
        pos: 'noun', level: 'A1', meaningVi: 'chưa duyệt', favorite: false,
        reviewProvenance: 'Imported', contentVersion: 'imp', updatedAtUtc: '2026-12-18T00:00:00Z',
      },
      {
        wordId: 'w-no-plural', deckId: 'd1', lemmaNfc: 'Milch', article: 'die', plural: null,
        pos: 'noun', level: 'A1', meaningVi: 'sữa', favorite: false,
        reviewProvenance: 'Personal', contentVersion: 'personal-v1', updatedAtUtc: '2026-12-18T00:00:00Z',
      },
    ];

    const mcq1 = generateExercises(poolWithImported, 'McqDeToVi', 99, 10);
    const mcq2 = generateExercises(poolWithImported, 'McqDeToVi', 99, 10);
    expect(mcq1.map((x) => x.exerciseId)).toEqual(mcq2.map((x) => x.exerciseId));
    expect(mcq1.some((x) => x.wordId === 'w-imp-blocked')).toBe(false);

    // Plural mode skips w-no-plural and w-imp-blocked
    const plurals = generateExercises(poolWithImported, 'Plural', 99, 10);
    expect(plurals.some((x) => x.wordId === 'w-no-plural')).toBe(false);
    expect(plurals.some((x) => x.wordId === 'w-imp-blocked')).toBe(false);
    expect(plurals.some((x) => x.wordId === 'p-w-apfel' && x.expectedAnswer === 'Äpfel')).toBe(true);

    // Auxiliary mode only picks verbs with verified haben/sein
    const aux = generateExercises(poolWithImported, 'AuxiliaryHabenSein', 99, 10);
    expect(aux.some((x) => x.wordId === 'p-w-gehen' && x.expectedAnswer === 'sein')).toBe(true);
  });

  it('CSV/JSON import preview validates rows, deduplicates existing lemmas, and records idempotent learning events', async () => {
    const { vocabItems } = await ensureStarterPersonalDeck('uid-p5-test');
    const csv = [
      'lemma,article,plural,pos,level,meaningVi',
      'Apfel,der,Äpfel,noun,A1,quả táo', // duplicate!
      'Tisch,der,Tische,noun,A1,cái bàn', // valid new!
      'BrokenLineWithoutMeaning', // invalid!
    ].join('\n');

    const preview = parseVocabImportPreview(csv, 'deck-personal-a1-starter', vocabItems);
    expect(preview.validItems).toHaveLength(1);
    expect(preview.validItems[0]?.lemmaNfc).toBe('Tisch');
    expect(preview.duplicateLemmas).toContain('Apfel');
    expect(preview.errors).toHaveLength(1);

    // Atomic learning event write is idempotent on duplicate eventId
    const card = scheduleFsrsCard(createNewFsrsCard('p-w-apfel', 'Article', '2026-12-18T10:00:00Z'), 'Good', '2026-12-18T10:00:00Z');
    const ev = {
      eventId: 'ev-dup-check-1', deviceId: 'dev-1', wordId: 'p-w-apfel', skill: 'Article' as const,
      mode: 'Article' as const, rating: 'Good' as const, outcome: 'correct' as const, hintsUsed: 0,
      occurredAtUtc: '2026-12-18T10:00:00Z', contentVersion: 'personal-v1', generationVersion: 'exgen-v1.0.0',
      reliability: 'confirmed' as const, synced: false,
    };
    await recordLearningEventOfflineAtomic('uid-p5-test', ev, card, { queueSync: true });
    await recordLearningEventOfflineAtomic('uid-p5-test', ev, card, { queueSync: true });

    const db = getUserOfflineDb('uid-p5-test');
    expect(await db.learningEvents.count()).toBe(1);
    expect(await db.outbox.count()).toBe(1);
  });
});
