import type { ExerciseMode, LearningSkill, StudyVocabRecord } from '@/lib/offlineDb';

export const GENERATION_VERSION = 'exgen-v1.0.0';

export interface GeneratedExerciseItem {
  exerciseId: string;
  wordId: string;
  skill: LearningSkill;
  mode: ExerciseMode;
  prompt: string;
  subPrompt: string;
  expectedAnswer: string;
  acceptedAnswers: string[];
  choices?: string[];
  item: StudyVocabRecord;
  contentVersion: string;
  generationVersion: string;
}

class DeterministicRng {
  private state: number;

  constructor(seed: number) {
    this.state = (seed === 0 ? 0x6d2b79f5 : seed) >>> 0;
  }

  nextUInt(): number {
    let t = (this.state = (this.state + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }

  nextInt(maxExclusive: number): number {
    return maxExclusive <= 1 ? 0 : this.nextUInt() % maxExclusive;
  }
}

function shuffleDeterministic<T>(items: readonly T[], rng: DeterministicRng): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = rng.nextInt(i + 1);
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

export function isEligibleForGrading(item: StudyVocabRecord): boolean {
  return item.reviewProvenance === 'Reviewed' || item.reviewProvenance === 'Personal';
}

export function generateExercises(
  pool: StudyVocabRecord[],
  mode: ExerciseMode,
  seed: number,
  maxCount = 10,
): GeneratedExerciseItem[] {
  const dedup = new Map<string, StudyVocabRecord>();
  for (const item of pool) {
    if (isEligibleForGrading(item) && !dedup.has(item.wordId)) {
      dedup.set(item.wordId, item);
    }
  }
  const eligible = Array.from(dedup.values()).sort((a, b) => a.wordId.localeCompare(b.wordId));
  const rng = new DeterministicRng(seed);
  const shuffled = shuffleDeterministic(eligible, rng);
  const output: GeneratedExerciseItem[] = [];

  for (const item of shuffled) {
    if (output.length >= maxCount) break;
    const ex = tryBuild(item, eligible, mode, rng);
    if (ex) output.push(ex);
  }
  return output;
}

function tryBuild(
  item: StudyVocabRecord,
  pool: StudyVocabRecord[],
  mode: ExerciseMode,
  rng: DeterministicRng,
): GeneratedExerciseItem | null {
  switch (mode) {
    case 'Flashcard':
      return {
        exerciseId: `ex-Flashcard-${item.wordId}`,
        wordId: item.wordId,
        skill: 'Meaning',
        mode,
        prompt: item.article ? `${item.article} ${item.lemmaNfc}` : item.lemmaNfc,
        subPrompt: item.pos,
        expectedAnswer: item.meaningVi,
        acceptedAnswers: [item.meaningVi, ...(item.acceptedVariants ?? [])],
        item,
        contentVersion: item.contentVersion,
        generationVersion: GENERATION_VERSION,
      };

    case 'McqDeToVi':
    case 'McqViToDe': {
      const deToVi = mode === 'McqDeToVi';
      const correct = deToVi
        ? item.meaningVi.trim()
        : item.article
          ? `${item.article} ${item.lemmaNfc}`
          : item.lemmaNfc;
      const excluded = new Set<string>([
        correct.toLowerCase(),
        item.lemmaNfc.toLowerCase(),
        item.meaningVi.toLowerCase(),
        ...(item.acceptedVariants ?? []).map((v) => v.trim().toLowerCase()),
        ...(item.synonyms ?? []).map((s) => s.trim().toLowerCase()),
      ]);

      const distractors: string[] = [];
      const seenDist = new Set<string>();
      const sorted = [...pool]
        .filter((o) => o.wordId !== item.wordId)
        .sort((a, b) => {
          const posDiff = Number(b.pos === item.pos) - Number(a.pos === item.pos);
          if (posDiff !== 0) return posDiff;
          const lvlDiff = Number(b.level === item.level) - Number(a.level === item.level);
          if (lvlDiff !== 0) return lvlDiff;
          return a.wordId.localeCompare(b.wordId);
        });

      for (const other of sorted) {
        const val = deToVi
          ? other.meaningVi.trim()
          : other.article
            ? `${other.article} ${other.lemmaNfc}`
            : other.lemmaNfc;
        const key = val.toLowerCase();
        if (!val || excluded.has(key) || seenDist.has(key)) continue;
        seenDist.add(key);
        distractors.push(val);
        if (distractors.length === 3) break;
      }

      if (distractors.length < 3) return null;
      const choices = shuffleDeterministic([correct, ...distractors], rng);
      return {
        exerciseId: `ex-${mode}-${item.wordId}`,
        wordId: item.wordId,
        skill: 'Meaning',
        mode,
        prompt: deToVi ? (item.article ? `${item.article} ${item.lemmaNfc}` : item.lemmaNfc) : item.meaningVi,
        subPrompt: deToVi ? 'Chọn nghĩa tiếng Việt đúng' : 'Chọn từ tiếng Đức đúng',
        expectedAnswer: correct,
        acceptedAnswers: [correct],
        choices,
        item,
        contentVersion: item.contentVersion,
        generationVersion: GENERATION_VERSION,
      };
    }

    case 'Article': {
      if (item.pos !== 'noun' || !item.article || !['der', 'die', 'das'].includes(item.article)) return null;
      return {
        exerciseId: `ex-Article-${item.wordId}`,
        wordId: item.wordId,
        skill: 'Article',
        mode,
        prompt: item.lemmaNfc,
        subPrompt: `Chọn mạo từ đúng (${item.meaningVi})`,
        expectedAnswer: item.article,
        acceptedAnswers: [item.article],
        choices: ['der', 'die', 'das'],
        item,
        contentVersion: item.contentVersion,
        generationVersion: GENERATION_VERSION,
      };
    }

    case 'Plural': {
      if (item.pos !== 'noun' || !item.plural?.trim()) return null;
      return {
        exerciseId: `ex-Plural-${item.wordId}`,
        wordId: item.wordId,
        skill: 'Plural',
        mode,
        prompt: item.article ? `${item.article} ${item.lemmaNfc}` : item.lemmaNfc,
        subPrompt: `Nhập dạng số nhiều (${item.meaningVi})`,
        expectedAnswer: item.plural.trim(),
        acceptedAnswers: [item.plural.trim()],
        item,
        contentVersion: item.contentVersion,
        generationVersion: GENERATION_VERSION,
      };
    }

    case 'Spelling':
      return {
        exerciseId: `ex-Spelling-${item.wordId}`,
        wordId: item.wordId,
        skill: 'Spelling',
        mode,
        prompt: item.meaningVi,
        subPrompt: `Gõ chính tả tiếng Đức (${item.pos})`,
        expectedAnswer: item.lemmaNfc,
        acceptedAnswers: item.article ? [item.lemmaNfc, `${item.article} ${item.lemmaNfc}`] : [item.lemmaNfc],
        item,
        contentVersion: item.contentVersion,
        generationVersion: GENERATION_VERSION,
      };

    case 'ConjugationPraesens': {
      if (item.pos !== 'verb' || !item.conjugationPraesens) return null;
      const keys = Object.keys(item.conjugationPraesens).sort();
      if (keys.length === 0) return null;
      const pronoun = keys[rng.nextInt(keys.length)]!;
      const expected = item.conjugationPraesens[pronoun]?.trim();
      if (!expected) return null;
      return {
        exerciseId: `ex-Conjugation-${item.wordId}-${pronoun}`,
        wordId: item.wordId,
        skill: 'Conjugation',
        mode,
        prompt: `${pronoun} ___ (${item.lemmaNfc})`,
        subPrompt: `Chia động từ thì hiện tại Präsens (${item.meaningVi})`,
        expectedAnswer: expected,
        acceptedAnswers: [expected, `${pronoun} ${expected}`],
        item,
        contentVersion: item.contentVersion,
        generationVersion: GENERATION_VERSION,
      };
    }

    case 'AuxiliaryHabenSein': {
      if (item.pos !== 'verb' || !item.auxiliary || !['haben', 'sein'].includes(item.auxiliary)) return null;
      return {
        exerciseId: `ex-Auxiliary-${item.wordId}`,
        wordId: item.wordId,
        skill: 'Conjugation',
        mode,
        prompt: item.lemmaNfc,
        subPrompt: `Chọn trợ động từ Perfekt (${item.meaningVi})`,
        expectedAnswer: item.auxiliary,
        acceptedAnswers: [item.auxiliary],
        choices: ['haben', 'sein'],
        item,
        contentVersion: item.contentVersion,
        generationVersion: GENERATION_VERSION,
      };
    }

    case 'PartizipII': {
      if (item.pos !== 'verb' || !item.partizipII?.trim()) return null;
      return {
        exerciseId: `ex-PartizipII-${item.wordId}`,
        wordId: item.wordId,
        skill: 'Conjugation',
        mode,
        prompt: item.lemmaNfc,
        subPrompt: `Nhập dạng Partizip II (${item.meaningVi})`,
        expectedAnswer: item.partizipII.trim(),
        acceptedAnswers: [item.partizipII.trim()],
        item,
        contentVersion: item.contentVersion,
        generationVersion: GENERATION_VERSION,
      };
    }

    default:
      return null;
  }
}

export interface VocabImportPreview {
  validItems: StudyVocabRecord[];
  duplicateLemmas: string[];
  errors: string[];
}

export function parseVocabImportPreview(
  rawText: string,
  deckId: string,
  existingItems: StudyVocabRecord[],
): VocabImportPreview {
  const trimmed = rawText.trim();
  const errors: string[] = [];
  const validItems: StudyVocabRecord[] = [];
  const duplicateLemmas: string[] = [];
  const existingKeys = new Set(existingItems.map((i) => i.lemmaNfc.toLowerCase()));
  const seenImport = new Set<string>();
  const now = new Date().toISOString();

  if (!trimmed) {
    return { validItems, duplicateLemmas, errors: ['Nội dung nhập rỗng.'] };
  }

  // JSON array import
  if (trimmed.startsWith('[')) {
    try {
      const arr = JSON.parse(trimmed) as unknown[];
      if (!Array.isArray(arr)) throw new Error('JSON phải là một mảng đối tượng.');
      arr.forEach((raw, idx) => {
        const obj = raw as Record<string, unknown>;
        const lemma = String(obj.lemma ?? obj.lemmaNfc ?? '').normalize('NFC').trim();
        const meaningVi = String(obj.meaningVi ?? '').trim();
        if (!lemma || !meaningVi) {
          errors.push(`Dòng JSON #${idx + 1}: thiếu lemma hoặc meaningVi.`);
          return;
        }
        const key = lemma.toLowerCase();
        if (existingKeys.has(key) || seenImport.has(key)) {
          duplicateLemmas.push(lemma);
          return;
        }
        seenImport.add(key);
        const articleRaw = String(obj.article ?? '').trim();
        validItems.push({
          wordId: `imp-${crypto.randomUUID().slice(0, 10)}`,
          deckId,
          lemmaNfc: lemma,
          article: ['der', 'die', 'das', 'Pl.'].includes(articleRaw) ? (articleRaw as 'der' | 'die' | 'das' | 'Pl.') : null,
          plural: obj.plural ? String(obj.plural).trim() : null,
          pos: String(obj.pos ?? 'noun').trim() || 'noun',
          level: String(obj.level ?? 'A1').trim() || 'A1',
          meaningVi,
          notesVi: obj.notesVi ? String(obj.notesVi).trim() : undefined,
          favorite: false,
          reviewProvenance: 'Personal',
          contentVersion: 'personal-v1',
          updatedAtUtc: now,
        });
      });
      return { validItems, duplicateLemmas, errors };
    } catch (e) {
      return { validItems: [], duplicateLemmas: [], errors: [e instanceof Error ? e.message : 'JSON không hợp lệ.'] };
    }
  }

  // CSV import: lemma,article,plural,pos,level,meaningVi
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const startIdx = lines[0]?.toLowerCase().includes('lemma') ? 1 : 0;
  for (let i = startIdx; i < lines.length; i++) {
    const cols = lines[i]!.split(',').map((c) => c.trim());
    if (cols.length < 2) {
      errors.push(`Dòng CSV #${i + 1}: cần tối thiểu cột lemma và meaningVi.`);
      continue;
    }
    const lemma = (cols[0] ?? '').normalize('NFC').trim();
    const articleRaw = cols.length >= 6 ? cols[1] ?? '' : '';
    const pluralRaw = cols.length >= 6 ? cols[2] ?? '' : '';
    const posRaw = cols.length >= 6 ? cols[3] || 'noun' : 'noun';
    const levelRaw = cols.length >= 6 ? cols[4] || 'A1' : 'A1';
    const meaningVi = (cols.length >= 6 ? cols[5] : cols[1]) ?? '';

    if (!lemma || !meaningVi) {
      errors.push(`Dòng CSV #${i + 1}: thiếu từ tiếng Đức hoặc nghĩa tiếng Việt.`);
      continue;
    }
    const key = lemma.toLowerCase();
    if (existingKeys.has(key) || seenImport.has(key)) {
      duplicateLemmas.push(lemma);
      continue;
    }
    seenImport.add(key);
    validItems.push({
      wordId: `imp-${crypto.randomUUID().slice(0, 10)}`,
      deckId,
      lemmaNfc: lemma,
      article: ['der', 'die', 'das', 'Pl.'].includes(articleRaw) ? (articleRaw as 'der' | 'die' | 'das' | 'Pl.') : null,
      plural: pluralRaw || null,
      pos: posRaw,
      level: levelRaw,
      meaningVi,
      favorite: false,
      reviewProvenance: 'Personal',
      contentVersion: 'personal-v1',
      updatedAtUtc: now,
    });
  }
  return { validItems, duplicateLemmas, errors };
}

export function exportVocabAsCsv(items: StudyVocabRecord[]): string {
  const header = 'lemma,article,plural,pos,level,meaningVi';
  const rows = items.map((i) =>
    [i.lemmaNfc, i.article ?? '', i.plural ?? '', i.pos, i.level, i.meaningVi.replace(/,/g, ';')].join(','),
  );
  return [header, ...rows].join('\n');
}
