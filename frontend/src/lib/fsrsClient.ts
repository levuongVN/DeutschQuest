import type {
  FsrsCardRecord,
  FsrsRating,
  FsrsState,
  LearningEventRecord,
  LearningSkill,
} from '@/lib/offlineDb';

export const FSRS_ALGORITHM_VERSION = 'fsrs-5-ref-v1';
const DEFAULT_RETENTION = 0.9;
const MAX_INTERVAL_DAYS = 36500;
const FACTOR = 19.0 / 81.0;
const DECAY = -0.5;

// Exact parity with backend DeutschQuest.Domain.Learning.FsrsScheduler.DefaultWeights
const W = [
  0.40255, 1.18385, 3.173, 15.69105,
  7.1949, 0.5345, 1.4604, 0.0046,
  1.54575, 0.1192, 1.01925, 1.9395,
  0.11, 0.29605, 2.2698, 0.2315,
  2.9898, 0.51655, 0.6621,
] as const;

const RATING_INT: Record<FsrsRating, number> = {
  Again: 1,
  Hard: 2,
  Good: 3,
  Easy: 4,
};

export function buildFsrsCardId(wordId: string, skill: LearningSkill): string {
  return `${wordId.trim()}::${skill.toLowerCase()}`;
}

export function createNewFsrsCard(
  wordId: string,
  skill: LearningSkill,
  nowUtcIso = new Date().toISOString(),
): FsrsCardRecord {
  return {
    cardId: buildFsrsCardId(wordId, skill),
    wordId: wordId.trim(),
    skill,
    state: 'New',
    stability: 0,
    difficulty: 0,
    reps: 0,
    lapses: 0,
    elapsedDays: 0,
    scheduledDays: 0,
    dueAtUtc: nowUtcIso,
    lastReviewAtUtc: null,
    algorithmVersion: FSRS_ALGORITHM_VERSION,
    revision: 0,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function round4(v: number): number {
  return Math.round(v * 10000) / 10000;
}

function forgettingCurve(elapsedDays: number, stability: number): number {
  return Math.pow(1.0 + (FACTOR * elapsedDays) / Math.max(0.1, stability), DECAY);
}

function initDifficulty(rating: number): number {
  return clamp(W[4] - Math.exp(W[5] * (rating - 1)) + 1.0, 1.0, 10.0);
}

function nextDifficulty(d: number, rating: number): number {
  const delta = -W[6] * (rating - 3);
  const next = d + (delta * (10.0 - d)) / 9.0;
  const meanRev = W[7] * initDifficulty(4) + (1.0 - W[7]) * next;
  return clamp(meanRev, 1.0, 10.0);
}

function nextRecallStability(d: number, s: number, r: number, rating: number): number {
  const hardPenalty = rating === 2 ? W[15] : 1.0;
  const easyBonus = rating === 4 ? W[16] : 1.0;
  const factor =
    Math.exp(W[8]) *
    (11.0 - d) *
    Math.pow(s, -W[9]) *
    (Math.exp((1.0 - r) * W[10]) - 1.0) *
    hardPenalty *
    easyBonus;
  return Math.max(0.1, s * (1.0 + factor));
}

function nextForgetStability(d: number, s: number, r: number): number {
  return Math.max(
    0.1,
    W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1.0, W[13]) - 1.0) * Math.exp((1.0 - r) * W[14]),
  );
}

function nextInterval(stability: number, retention = DEFAULT_RETENTION): number {
  const raw = (stability / FACTOR) * (Math.pow(retention, 1.0 / DECAY) - 1.0);
  return clamp(Math.round(raw), 1, MAX_INTERVAL_DAYS);
}

export function scheduleFsrsCard(
  card: FsrsCardRecord,
  rating: FsrsRating,
  reviewedAtUtcIso = new Date().toISOString(),
  retention = DEFAULT_RETENTION,
): FsrsCardRecord {
  const reviewMs = Date.parse(reviewedAtUtcIso);
  const ratingInt = RATING_INT[rating];
  const elapsedDays = card.lastReviewAtUtc
    ? Math.max(0, (reviewMs - Date.parse(card.lastReviewAtUtc)) / 86_400_000)
    : 0;

  let nextS: number;
  let nextD: number;
  let nextState: FsrsState;
  let nextLapses = card.lapses;

  if (card.state === 'New' || card.reps === 0) {
    nextS = Math.max(0.1, W[ratingInt - 1]!);
    nextD = initDifficulty(ratingInt);
    nextState = rating === 'Again' ? 'Learning' : 'Review';
    if (rating === 'Again') nextLapses++;
  } else {
    const r = forgettingCurve(elapsedDays, Math.max(0.1, card.stability));
    nextD = nextDifficulty(card.difficulty, ratingInt);
    if (rating === 'Again') {
      nextLapses++;
      nextState = 'Relearning';
      nextS = nextForgetStability(nextD, card.stability, r);
    } else {
      nextState = 'Review';
      nextS = nextRecallStability(nextD, card.stability, r, ratingInt);
    }
  }

  nextS = round4(Math.max(0.1, nextS));
  nextD = round4(clamp(nextD, 1.0, 10.0));

  const scheduledDays = rating === 'Again' ? 0 : nextInterval(nextS, retention);
  const dueMs = rating === 'Again' ? reviewMs + 10 * 60_000 : reviewMs + scheduledDays * 86_400_000;

  return {
    ...card,
    state: nextState,
    stability: nextS,
    difficulty: nextD,
    reps: card.reps + 1,
    lapses: nextLapses,
    elapsedDays: round4(elapsedDays),
    scheduledDays,
    dueAtUtc: new Date(dueMs).toISOString(),
    lastReviewAtUtc: new Date(reviewMs).toISOString(),
    algorithmVersion: FSRS_ALGORITHM_VERSION,
    revision: card.revision + 1,
  };
}

export function replayCanonicalFsrs(
  wordId: string,
  skill: LearningSkill,
  events: LearningEventRecord[],
  fallbackNowUtcIso = new Date().toISOString(),
): FsrsCardRecord {
  const byId = new Map<string, LearningEventRecord>();
  for (const ev of events) {
    if (ev.wordId === wordId && ev.skill === skill && !byId.has(ev.eventId)) {
      byId.set(ev.eventId, ev);
    }
  }
  const ordered = Array.from(byId.values()).sort(
    (a, b) => Date.parse(a.occurredAtUtc) - Date.parse(b.occurredAtUtc) || a.eventId.localeCompare(b.eventId),
  );
  let state = createNewFsrsCard(wordId, skill, fallbackNowUtcIso);
  for (const ev of ordered) {
    state = scheduleFsrsCard(state, ev.rating, ev.occurredAtUtc);
  }
  return state;
}

export function previewFsrsIntervals(card: FsrsCardRecord, nowUtcIso = new Date().toISOString()): Record<FsrsRating, string> {
  const ratings: FsrsRating[] = ['Again', 'Hard', 'Good', 'Easy'];
  const out = {} as Record<FsrsRating, string>;
  for (const r of ratings) {
    const next = scheduleFsrsCard(card, r, nowUtcIso);
    out[r] = r === 'Again' ? '10 phút' : next.scheduledDays === 1 ? '1 ngày' : `${next.scheduledDays} ngày`;
  }
  return out;
}
