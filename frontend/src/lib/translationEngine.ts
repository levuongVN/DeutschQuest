import {
  getUserOfflineDb,
  type MistakeBookRecord,
  type MistakeCategory,
  type PersonalTranslationVariantRecord,
  type TranslationAttemptRecord,
  type TranslationDirection,
} from '@/lib/offlineDb';

export const ALL_MISTAKE_CATEGORIES: { code: MistakeCategory; labelVi: string }[] = [
  { code: 'ARTICLE', labelVi: 'Mạo từ (der/die/das)' },
  { code: 'CASE', labelVi: 'Cách (Nom/Akk/Dat)' },
  { code: 'CONJUGATION', labelVi: 'Chia động từ' },
  { code: 'WORD_ORDER', labelVi: 'Trật tự từ (V2/cuối câu)' },
  { code: 'SPELLING', labelVi: 'Chính tả & Umlaut' },
  { code: 'TENSE', labelVi: 'Thì động từ (Präsens/Perfekt)' },
  { code: 'PREPOSITION', labelVi: 'Giới từ' },
  { code: 'VOCABULARY', labelVi: 'Từ vựng / diễn đạt' },
  { code: 'CAPITALIZATION', labelVi: 'Viết hoa danh từ Đức' },
  { code: 'MISSING_WORD', labelVi: 'Thiếu thành phần câu' },
];

export interface WordDiffToken {
  token: string;
  status: 'equal' | 'missing' | 'extra';
}

export interface DeterministicGradeOutput {
  outcome: 'correct' | 'needs_review' | 'incorrect';
  score: number | null;
  matchedRule: string;
  bestReference: string;
  wordDiff: WordDiffToken[];
  detectedTags: MistakeCategory[];
  explanationVi: string;
  eligibleForAiAdvisory: boolean;
}

export interface AiAdvisoryFeedback {
  score: number | null;
  advisoryOutcome: 'Correct' | 'NeedsReview' | 'Incorrect';
  correctedSentence: string;
  naturalAlternative: string | null;
  explanationVi: string;
  errorTags: MistakeCategory[];
  grammarRefs: string[];
  isAdvisoryOnly: boolean;
  fromCache: boolean;
  modelUsed: string;
  fallbackReason?: string | null;
}

export interface AiQuotaStatus {
  enabled: boolean;
  configured: boolean;
  model: string;
  userUsedToday: number;
  userLimitDaily: number;
  projectUsedToday: number;
  projectLimitDaily: number;
  resetAtUtc: string;
  circuitBreakerOpen: boolean;
  statusMessageVi: string;
}

export interface TranslationBankItem {
  id: string;
  direction: TranslationDirection;
  level: 'A1' | 'A2' | 'B1' | 'B2';
  topic: string;
  kapitelId: string;
  sourcePrompt: string;
  acceptedAnswers: string[];
  hints: string[];
  explanationVi: string;
  grammarId: string;
}

export const STARTER_DE_TO_VI_ITEMS: TranslationBankItem[] = [
  {
    id: 'tr_de_vi_1',
    direction: 'DeToVi',
    level: 'A1',
    topic: 'Đời sống hằng ngày',
    kapitelId: 'a1-1-kapitel-1',
    sourcePrompt: 'Ich wohne seit zwei Jahren in Berlin.',
    acceptedAnswers: [
      'Tôi sống ở Berlin đã hai năm.',
      'Tôi đã sống ở Berlin hai năm rồi.',
      'Tôi sống tại Berlin được hai năm.',
    ],
    hints: ['wohnen = sống', 'seit zwei Jahren = từ hai năm nay / đã hai năm'],
    explanationVi: 'Cấu trúc "seit + Dativ" trong tiếng Đức diễn tả hành động bắt đầu trong quá khứ và vẫn tiếp diễn ở hiện tại.',
    grammarId: 'gram_dativ',
  },
  {
    id: 'tr_de_vi_2',
    direction: 'DeToVi',
    level: 'A1',
    topic: 'Công việc & Giao tiếp',
    kapitelId: 'a1-2-kapitel-8',
    sourcePrompt: 'Ich helfe dem Kollegen im Büro.',
    acceptedAnswers: [
      'Tôi giúp đồng nghiệp trong văn phòng.',
      'Tôi giúp người đồng nghiệp ở văn phòng.',
    ],
    hints: ['helfen + Dativ = giúp ai', 'im Büro = trong văn phòng'],
    explanationVi: 'Động từ helfen đi với cách 3 (Dativ): dem Kollegen.',
    grammarId: 'gram_dativ',
  },
  {
    id: 'tr_de_vi_3',
    direction: 'DeToVi',
    level: 'A2',
    topic: 'Di chuyển & Quá khứ',
    kapitelId: 'a1-2-kapitel-10',
    sourcePrompt: 'Gestern bin ich mit dem Zug nach München gefahren.',
    acceptedAnswers: [
      'Hôm qua tôi đã đi Munich bằng tàu hỏa.',
      'Hôm qua tôi đã đi tàu hỏa tới München.',
      'Hôm qua tôi đi tàu tới Munich.',
    ],
    hints: ['bin ... gefahren = đã đi (Perfekt với sein)', 'mit dem Zug = bằng tàu hỏa'],
    explanationVi: 'fahren chỉ sự di chuyển nên thì Perfekt dùng trợ động từ sein (bin) và Partizip II (gefahren) ở cuối câu.',
    grammarId: 'gram_perfekt',
  },
];

const GERMAN_ARTICLES = new Set([
  'der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einen', 'einem', 'einer', 'eines',
]);

export function normalizePreservingCase(text: string): string {
  return (text || '')
    .normalize('NFC')
    .trim()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeCaseInsensitive(text: string): string {
  return normalizePreservingCase(text).toLowerCase();
}

function buildWordDiff(reference: string, user: string): WordDiffToken[] {
  const refTokens = normalizePreservingCase(reference).split(' ').filter(Boolean);
  const userTokens = normalizePreservingCase(user).split(' ').filter(Boolean);
  const userLower = new Set(userTokens.map((t) => t.toLowerCase()));
  const refLower = new Set(refTokens.map((t) => t.toLowerCase()));

  const diff: WordDiffToken[] = refTokens.map((t) => ({
    token: t,
    status: userLower.has(t.toLowerCase()) ? 'equal' : 'missing',
  }));
  for (const ut of userTokens) {
    if (!refLower.has(ut.toLowerCase())) {
      diff.push({ token: ut, status: 'extra' });
    }
  }
  return diff;
}

function detectCertainTags(reference: string, user: string, direction: TranslationDirection): MistakeCategory[] {
  const tags: MistakeCategory[] = [];
  const refTokens = normalizeCaseInsensitive(reference).split(' ').filter(Boolean);
  const userTokens = normalizeCaseInsensitive(user).split(' ').filter(Boolean);

  if (direction === 'ViToDe') {
    const refArt = refTokens.filter((t) => GERMAN_ARTICLES.has(t));
    const userArt = userTokens.filter((t) => GERMAN_ARTICLES.has(t));
    if (refArt.length > 0 && refArt.join('|') !== userArt.join('|')) {
      tags.push('ARTICLE');
    }
  }

  if (userTokens.length + 2 <= refTokens.length) {
    tags.push('MISSING_WORD');
  }

  const refSorted = [...refTokens].sort().join('|');
  const userSorted = [...userTokens].sort().join('|');
  if (refSorted === userSorted && refTokens.join('|') !== userTokens.join('|')) {
    tags.push('WORD_ORDER');
  }

  return tags;
}

export function gradeTranslationDeterministic(
  direction: TranslationDirection,
  userAnswer: string,
  acceptedAnswers: string[],
  personalVariants: string[] = [],
): DeterministicGradeOutput {
  const allAccepted = [...acceptedAnswers, ...personalVariants].filter((s) => s.trim().length > 0);
  const primaryRef = allAccepted[0] ?? '';
  const userRaw = (userAnswer || '').normalize('NFC').trim();

  if (!userRaw) {
    return {
      outcome: 'incorrect',
      score: 0,
      matchedRule: 'empty_answer',
      bestReference: primaryRef,
      wordDiff: buildWordDiff(primaryRef, ''),
      detectedTags: ['MISSING_WORD'],
      explanationVi: 'Bạn chưa nhập câu trả lời.',
      eligibleForAiAdvisory: false,
    };
  }

  const userCase = normalizePreservingCase(userRaw);
  const userLower = userCase.toLowerCase();

  // 1. Exact NFC match preserving case & umlauts
  for (const acc of allAccepted) {
    if (normalizePreservingCase(acc) === userCase) {
      return {
        outcome: 'correct',
        score: 100,
        matchedRule: 'exact_accepted_variant',
        bestReference: acc,
        wordDiff: buildWordDiff(acc, userRaw),
        detectedTags: [],
        explanationVi: 'Chính xác hoàn toàn theo đáp án hợp lệ!',
        eligibleForAiAdvisory: false,
      };
    }
  }

  // 2. Case-insensitive match
  for (const acc of allAccepted) {
    if (normalizeCaseInsensitive(acc) === userLower) {
      if (direction === 'DeToVi') {
        return {
          outcome: 'correct',
          score: 100,
          matchedRule: 'case_insensitive_vi',
          bestReference: acc,
          wordDiff: buildWordDiff(acc, userRaw),
          detectedTags: [],
          explanationVi: 'Chính xác theo đáp án tiếng Việt!',
          eligibleForAiAdvisory: false,
        };
      }
      return {
        outcome: 'needs_review',
        score: null,
        matchedRule: 'german_capitalization_diff',
        bestReference: acc,
        wordDiff: buildWordDiff(acc, userRaw),
        detectedTags: ['CAPITALIZATION'],
        explanationVi: 'Đúng từ và trật tự nhưng khác chữ viết hoa tiếng Đức (danh từ và đầu câu cần viết hoa).',
        eligibleForAiAdvisory: true,
      };
    }
  }

  // 3. Token overlap -> NeedsReview (never falsely fail uncertain alternatives!) vs Incorrect
  let bestRef = primaryRef;
  let bestOverlap = -1;
  for (const acc of allAccepted) {
    const refToks = normalizeCaseInsensitive(acc).split(' ').filter(Boolean);
    const userToks = normalizeCaseInsensitive(userRaw).split(' ').filter(Boolean);
    const userSet = new Set(userToks);
    const matched = refToks.filter((t) => userSet.has(t)).length;
    const overlap = refToks.length > 0 ? matched / Math.max(refToks.length, userToks.length) : 0;
    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      bestRef = acc;
    }
  }

  const diff = buildWordDiff(bestRef, userRaw);
  const tags = detectCertainTags(bestRef, userRaw, direction);

  if (bestOverlap >= 0.55) {
    return {
      outcome: 'needs_review',
      score: null,
      matchedRule: 'partial_overlap_needs_review',
      bestReference: bestRef,
      wordDiff: diff,
      detectedTags: tags.length > 0 ? tags : ['WORD_ORDER'],
      explanationVi:
        'Câu của bạn gần khớp hoặc là cách diễn đạt khác. Hãy xem diff từ, tự đối chiếu hoặc nhờ Gemini AI tư vấn.',
      eligibleForAiAdvisory: true,
    };
  }

  return {
    outcome: 'incorrect',
    score: 0,
    matchedRule: 'low_overlap_incorrect',
    bestReference: bestRef,
    wordDiff: diff,
    detectedTags: tags.length > 0 ? tags : ['VOCABULARY'],
    explanationVi: 'Câu trả lời chưa khớp nghĩa hoặc thiếu thành phần chính so với đáp án mẫu.',
    eligibleForAiAdvisory: true,
  };
}

export async function recordTranslationAttemptAndMistake(
  uid: string,
  item: TranslationBankItem,
  userAnswer: string,
  grade: DeterministicGradeOutput,
  aiAdvisoryUsed = false,
): Promise<{ attempt: TranslationAttemptRecord; mistake: MistakeBookRecord | null }> {
  const db = getUserOfflineDb(uid);
  const nowIso = new Date().toISOString();

  const attempt: TranslationAttemptRecord = {
    attemptId: `tr-att-${crypto.randomUUID().slice(0, 10)}`,
    itemId: item.id,
    direction: item.direction,
    level: item.level,
    topic: item.topic,
    sourcePrompt: item.sourcePrompt,
    userAnswer: userAnswer.trim(),
    bestReference: grade.bestReference,
    outcome: grade.outcome,
    score: grade.score,
    categories: grade.detectedTags,
    aiAdvisoryUsed,
    occurredAtUtc: nowIso,
  };

  let mistake: MistakeBookRecord | null = null;
  await db.transaction('rw', db.translationAttempts, db.mistakes, async () => {
    await db.translationAttempts.put(attempt);
    if (grade.outcome !== 'correct') {
      const mistakeId = `mistake-${item.id}`;
      const prev = await db.mistakes.get(mistakeId);
      mistake = {
        mistakeId,
        itemId: item.id,
        direction: item.direction,
        level: item.level,
        sourcePrompt: item.sourcePrompt,
        userAnswer: userAnswer.trim(),
        expectedAnswer: grade.bestReference,
        categories: grade.detectedTags.length > 0 ? grade.detectedTags : ['VOCABULARY'],
        explanationVi: item.explanationVi,
        linkedGrammarId: item.grammarId,
        resolved: false,
        retryCount: (prev?.retryCount ?? 0) + (prev ? 1 : 0),
        createdAtUtc: prev?.createdAtUtc ?? nowIso,
        updatedAtUtc: nowIso,
      };
      await db.mistakes.put(mistake);
    } else {
      const prev = await db.mistakes.get(`mistake-${item.id}`);
      if (prev && !prev.resolved) {
        await db.mistakes.put({
          ...prev,
          resolved: true,
          retryCount: prev.retryCount + 1,
          updatedAtUtc: nowIso,
        });
      }
    }
  });

  return { attempt, mistake };
}

export async function addPersonalVariantOffline(
  uid: string,
  itemId: string,
  direction: TranslationDirection,
  variantText: string,
): Promise<PersonalTranslationVariantRecord> {
  const db = getUserOfflineDb(uid);
  const record: PersonalTranslationVariantRecord = {
    variantId: `pv-${crypto.randomUUID().slice(0, 10)}`,
    itemId,
    direction,
    variantText: variantText.normalize('NFC').trim(),
    createdAtUtc: new Date().toISOString(),
  };
  await db.personalVariants.put(record);
  return record;
}
