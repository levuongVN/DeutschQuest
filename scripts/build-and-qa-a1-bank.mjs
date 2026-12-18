import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VOCAB_PART_1 } from './a1-data/vocab-part1.mjs';
import { VOCAB_PART_2 } from './a1-data/vocab-part2.mjs';
import { VOCAB_PART_3 } from './a1-data/vocab-part3.mjs';
import { GRAMMAR_PART_1 } from './a1-data/grammar-part1.mjs';
import { GRAMMAR_PART_2 } from './a1-data/grammar-part2.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const OUT_CONTENT_DIR = path.join(REPO_ROOT, 'content/a1-bank');
const OUT_PUBLIC_DIR = path.join(REPO_ROOT, 'frontend/public/packs/a1-bank-v1');
const OUT_REPORT_DIR = path.join(REPO_ROOT, 'reports/content');

fs.mkdirSync(OUT_CONTENT_DIR, { recursive: true });
fs.mkdirSync(OUT_PUBLIC_DIR, { recursive: true });
fs.mkdirSync(OUT_REPORT_DIR, { recursive: true });

export const A1_TOPICS = [
  { topicId: 't01-begruessung', titleVi: '1. Tự giới thiệu & Chào hỏi', titleDe: 'Vorstellung & Begrüßung', kapitelId: 'a1-1-kapitel-1' },
  { topicId: 't02-familie', titleVi: '2. Gia đình & Bạn bè', titleDe: 'Familie & Freunde', kapitelId: 'a1-1-kapitel-2' },
  { topicId: 't03-essen', titleVi: '3. Ăn uống & Siêu thị', titleDe: 'Essen, Trinken & Einkaufen', kapitelId: 'a1-1-kapitel-3' },
  { topicId: 't04-wohnen', titleVi: '4. Nhà cửa & Thuê phòng', titleDe: 'Wohnen & Möbel', kapitelId: 'a1-1-kapitel-4' },
  { topicId: 't05-alltag', titleVi: '5. Sinh hoạt hằng ngày & Thời gian', titleDe: 'Tagesablauf & Uhrzeit', kapitelId: 'a1-1-kapitel-5' },
  { topicId: 't06-verkehr', titleVi: '6. Giao thông & Chỉ đường', titleDe: 'Verkehr & Orientierung', kapitelId: 'a1-1-kapitel-6' },
  { topicId: 't07-arbeit', titleVi: '7. Nghề nghiệp & Du học nghề Ausbildung', titleDe: 'Beruf & Ausbildung', kapitelId: 'a1-2-kapitel-7' },
  { topicId: 't08-gesundheit', titleVi: '8. Sức khỏe & Khám bác sĩ', titleDe: 'Gesundheit & Körper', kapitelId: 'a1-2-kapitel-8' },
  { topicId: 't09-freizeit', titleVi: '9. Giải trí, Sở thích & Thể thao', titleDe: 'Freizeit & Hobbys', kapitelId: 'a1-2-kapitel-9' },
  { topicId: 't10-wetter', titleVi: '10. Thời tiết & Bốn mùa', titleDe: 'Wetter & Jahreszeiten', kapitelId: 'a1-2-kapitel-10' },
  { topicId: 't11-kleidung', titleVi: '11. Quần áo & Mua sắm', titleDe: 'Kleidung & Farben', kapitelId: 'a1-2-kapitel-11' },
  { topicId: 't12-schule', titleVi: '12. Trường lớp & Học tiếng Đức', titleDe: 'Schule & Lernen', kapitelId: 'a1-2-kapitel-12' },
  { topicId: 't13-stadt', titleVi: '13. Thành phố & Dịch vụ hành chính', titleDe: 'Stadt, Behörde & Bank', kapitelId: 'a1-2-kapitel-12' },
  { topicId: 't14-reisen', titleVi: '14. Du lịch, Khách sạn & Kỳ nghỉ', titleDe: 'Reisen & Urlaub', kapitelId: 'a1-2-kapitel-12' },
  { topicId: 't15-kommunikation', titleVi: '15. Giao tiếp, Cảm xúc & Công nghệ', titleDe: 'Kommunikation & Gefühle', kapitelId: 'a1-2-kapitel-12' },
];

const topicById = new Map(A1_TOPICS.map((t) => [t.topicId, t]));
const rawVocab = [...VOCAB_PART_1, ...VOCAB_PART_2, ...VOCAB_PART_3];
const rawGrammar = [...GRAMMAR_PART_1, ...GRAMMAR_PART_2];

const nowIso = '2026-12-19T00:00:00Z';

// 1. Normalize & build 300 A1 Vocabulary Records
const vocabRecords = rawVocab.map((w, idx) => {
  const num = String(idx + 1).padStart(3, '0');
  const lemmaNfc = w.lemma.normalize('NFC').trim();
  return {
    wordId: `a1-w-${num}`,
    deckId: 'deck-a1-core-300',
    topicId: w.topicId,
    topicTitleVi: topicById.get(w.topicId)?.titleVi ?? w.topicId,
    lemmaNfc,
    article: w.article ?? null,
    plural: w.plural ? w.plural.normalize('NFC').trim() : null,
    pos: w.pos,
    level: 'A1',
    meaningVi: w.meaningVi.normalize('NFC').trim(),
    exampleDe: w.exampleDe.normalize('NFC').trim(),
    exampleVi: w.exampleVi.normalize('NFC').trim(),
    auxiliary: w.auxiliary ?? null,
    partizipII: w.partizipII ? w.partizipII.normalize('NFC').trim() : null,
    conjugationPraesens: w.praesens3 ? { 'er/sie/es': w.praesens3.normalize('NFC').trim() } : undefined,
    favorite: false,
    // Honestly labelled 'Personal' for immediate study use (owner spot-check pending for official 'Reviewed' sign-off)
    reviewProvenance: 'Personal',
    qaStatus: 'AutomatedQaPassed-PendingOwnerReview',
    license: 'Original-DeutschQuest',
    contentVersion: 'a1-bank-v1.0.0',
    updatedAtUtc: nowIso,
  };
});

// 2. Normalize & build 15 Complete A1-A2 Grammar Lessons (150 exercises)
const grammarRecords = rawGrammar.map((g) => ({
  ...g,
  title: g.title.normalize('NFC').trim(),
  subtitleVi: g.subtitleVi.normalize('NFC').trim(),
  formula: g.formula.normalize('NFC').trim(),
  summaryVi: g.summaryVi.normalize('NFC').trim(),
  markdownBody: g.markdownBody.normalize('NFC').trim(),
  status: 'Published',
  revision: 1,
  publishedVersion: 1,
  license: 'Original-DeutschQuest',
  sourceAttribution: 'DeutschQuest Original A1–A2 Grammar Bank (v1.0.0)',
  qaStatus: 'AutomatedQaPassed-PendingOwnerReview',
  updatedAtUtc: nowIso,
}));

const grammarIdSet = new Set(grammarRecords.map((g) => g.lessonId));

function inferGrammarId(w) {
  const de = w.exampleDe;
  if (/\b(habe|hast|hat|bin|bist|ist)\b.*\bge\w+(t|en)\b/i.test(de)) return 'gram_perfekt';
  if (/\b(kann|kannst|muss|musst|will|darf|möchte|soll)\b/i.test(de)) return 'gram_modal';
  if (/\b(mit|bei|aus|nach|seit|von|zu|zur|zum|helfe|hilft|danke|passt|passen|gefällt)\b/i.test(de)) return 'gram_dativ';
  if (/\b(einen|den|keinen|für|ohne)\b/i.test(de)) return 'gram_akk';
  if (/\b(nicht|kein|keine|keinen)\b/i.test(de)) return 'gram_negation';
  if (/\b(weil|dass|wenn)\b/i.test(de)) return 'gram_nebensatz';
  if (/\b(war|waren|hatte|hatten)\b/i.test(de)) return 'gram_praeteritum';
  if (/\b(auf|ab|an|aus|ein)\.$/.test(de)) return 'gram_trennbar';
  if (w.pos === 'noun') return 'gram_artikel';
  return 'gram_praesens';
}

// 3. Build 300 Two-Way Translation Sentences (150 VI->DE + 150 DE->VI, 20 per topic)
const perTopicIndex = new Map();
const translationRecords = vocabRecords.map((w, idx) => {
  const tIdx = perTopicIndex.get(w.topicId) ?? 0;
  perTopicIndex.set(w.topicId, tIdx + 1);
  // First 10 items of each topic -> VI->DE (150 total); Next 10 items of each topic -> DE->VI (150 total)
  const direction = tIdx < 10 ? 'ViToDe' : 'DeToVi';
  const grammarId = inferGrammarId(w);
  const topicMeta = topicById.get(w.topicId);
  const num = String(idx + 1).padStart(3, '0');

  const keyWordHint =
    w.pos === 'noun'
      ? `${w.article} ${w.lemmaNfc} (Pl.: ${w.plural}) = ${w.meaningVi}`
      : w.pos === 'verb'
        ? `${w.lemmaNfc} (${w.auxiliary} + ${w.partizipII}) = ${w.meaningVi}`
        : `${w.lemmaNfc} = ${w.meaningVi}`;

  return {
    id: `a1-tr-${num}`,
    direction,
    level: 'A1',
    topicId: w.topicId,
    topic: topicMeta?.titleVi ?? w.topicId,
    kapitelId: topicMeta?.kapitelId ?? 'a1-1-kapitel-1',
    sourcePrompt: direction === 'ViToDe' ? w.exampleVi : w.exampleDe,
    acceptedAnswers: [direction === 'ViToDe' ? w.exampleDe : w.exampleVi],
    hints: [
      `Từ khóa trọng tâm: ${keyWordHint}`,
      direction === 'ViToDe'
        ? `Chú ý động từ chia ở vị trí 2 (V2) và viết hoa danh từ tiếng Đức.`
        : `Dịch tự nhiên sang tiếng Việt theo ngữ cảnh câu.`,
    ],
    explanationVi: `Câu mẫu chủ đề "${topicMeta?.titleVi ?? w.topicId}" ứng dụng từ "${w.article ? `${w.article} ` : ''}${w.lemmaNfc}" (${w.meaningVi}).`,
    grammarId,
    linkedWordId: w.wordId,
    license: 'Original-DeutschQuest',
    qaStatus: 'AutomatedQaPassed-PendingOwnerReview',
  };
});

// ======================== AUTOMATED QA GATES ========================
const defects = [];
const dangerousRe = /<\s*(script|iframe|object|embed|svg|style)\b|on[a-z]+\s*=|javascript\s*:/i;

// Vocab QA
const seenWordIds = new Set();
const seenLemmas = new Set();
let verbCount = 0;
const topicVocabCounts = {};

for (const w of vocabRecords) {
  if (seenWordIds.has(w.wordId)) defects.push(`Duplicate wordId: ${w.wordId}`);
  seenWordIds.add(w.wordId);

  const lemmaKey = `${w.pos}::${w.lemmaNfc.toLowerCase()}`;
  if (seenLemmas.has(lemmaKey)) defects.push(`Duplicate lemma: ${lemmaKey}`);
  seenLemmas.add(lemmaKey);

  if (!topicById.has(w.topicId)) defects.push(`Unknown topicId on ${w.wordId}: ${w.topicId}`);
  topicVocabCounts[w.topicId] = (topicVocabCounts[w.topicId] ?? 0) + 1;

  if (!w.meaningVi || !w.exampleDe || !w.exampleVi) defects.push(`Missing fields on ${w.wordId}`);
  if (w.pos === 'noun' && (!['der', 'die', 'das'].includes(w.article) || !w.plural)) {
    defects.push(`Noun missing article/plural: ${w.wordId} (${w.lemmaNfc})`);
  }
  if (w.pos === 'verb') {
    verbCount++;
    if (!['haben', 'sein'].includes(w.auxiliary) || !w.partizipII) {
      defects.push(`Verb missing auxiliary/partizipII: ${w.wordId} (${w.lemmaNfc})`);
    }
  }
  if (dangerousRe.test(`${w.lemmaNfc} ${w.meaningVi} ${w.exampleDe} ${w.exampleVi}`)) {
    defects.push(`XSS pattern detected in vocab ${w.wordId}`);
  }
}

// Grammar QA
let totalGrammarExercises = 0;
const seenExIds = new Set();
for (const g of grammarRecords) {
  if (!g.formula || !g.title || g.exercises.length === 0) defects.push(`Incomplete grammar lesson: ${g.lessonId}`);
  if (dangerousRe.test(`${g.title} ${g.markdownBody} ${g.summaryVi}`)) {
    defects.push(`XSS pattern detected in grammar ${g.lessonId}`);
  }
  for (const ex of g.exercises) {
    totalGrammarExercises++;
    if (seenExIds.has(ex.exerciseId)) defects.push(`Duplicate grammar exerciseId: ${ex.exerciseId}`);
    seenExIds.add(ex.exerciseId);
    if (ex.options.length < 2 || ex.correctIndex < 0 || ex.correctIndex >= ex.options.length) {
      defects.push(`Invalid exercise options/index: ${ex.exerciseId}`);
    }
  }
}

// Translation QA
const seenPrompts = new Set();
let viToDeCount = 0;
let deToViCount = 0;
for (const tr of translationRecords) {
  if (!grammarIdSet.has(tr.grammarId)) defects.push(`Broken grammarId on ${tr.id}: ${tr.grammarId}`);
  if (tr.acceptedAnswers.length === 0 || !tr.sourcePrompt) defects.push(`Missing translation prompt/answer: ${tr.id}`);
  const pKey = `${tr.direction}::${tr.sourcePrompt.toLowerCase()}`;
  if (seenPrompts.has(pKey)) defects.push(`Duplicate translation prompt: ${tr.id} (${tr.sourcePrompt})`);
  seenPrompts.add(pKey);
  if (tr.direction === 'ViToDe') viToDeCount++;
  else deToViCount++;
}

// Threshold checks (PHASE_08_5.md)
if (vocabRecords.length < 300) defects.push(`Vocab count ${vocabRecords.length} < 300`);
if (verbCount < 50) defects.push(`Verb count ${verbCount} < 50`);
if (Object.keys(topicVocabCounts).length < 15) defects.push(`Populated topics ${Object.keys(topicVocabCounts).length} < 15`);
if (grammarRecords.length < 15) defects.push(`Grammar lessons ${grammarRecords.length} < 15`);
if (totalGrammarExercises < 150) defects.push(`Grammar exercises ${totalGrammarExercises} < 150`);
if (translationRecords.length < 300) defects.push(`Translations ${translationRecords.length} < 300`);

if (defects.length > 0) {
  console.error('A1 CONTENT BANK QA FAILED:\n' + defects.map((d) => `  - ${d}`).join('\n'));
  process.exit(1);
}

// Write deterministic JSON files + SHA-256 manifest
function writeJsonAndHash(filename, data) {
  const text = JSON.stringify(data, null, 2) + '\n';
  const sha256 = crypto.createHash('sha256').update(text, 'utf8').digest('hex');
  fs.writeFileSync(path.join(OUT_CONTENT_DIR, filename), text, 'utf8');
  fs.writeFileSync(path.join(OUT_PUBLIC_DIR, filename), text, 'utf8');
  return { filename, bytes: Buffer.byteLength(text, 'utf8'), sha256 };
}

const files = [
  writeJsonAndHash('topics-a1-15.json', A1_TOPICS),
  writeJsonAndHash('vocab-a1-300.json', vocabRecords),
  writeJsonAndHash('grammar-a1-15.json', grammarRecords),
  writeJsonAndHash('translations-a1-300.json', translationRecords),
];

const manifest = {
  packId: 'deutschquest-a1-bank',
  version: '1.0.0',
  generatedAtUtc: nowIso,
  license: 'Original-DeutschQuest',
  automatedQaPassed: true,
  ownerHumanReviewCompleted: false,
  counts: {
    topics: A1_TOPICS.length,
    vocabTotal: vocabRecords.length,
    verbs: verbCount,
    nouns: vocabRecords.filter((w) => w.pos === 'noun').length,
    adjectivesAndOthers: vocabRecords.filter((w) => w.pos !== 'noun' && w.pos !== 'verb').length,
    grammarLessons: grammarRecords.length,
    grammarExercises: totalGrammarExercises,
    translationsTotal: translationRecords.length,
    translationsViToDe: viToDeCount,
    translationsDeToVi: deToViCount,
  },
  files,
};

writeJsonAndHash('manifest.json', manifest);

const qaReportJson = {
  generatedAtUtc: nowIso,
  status: 'AUTOMATED_QA_PASS_PENDING_OWNER_SPOT_CHECK',
  defectsCount: 0,
  thresholds: {
    vocabMin300: { actual: vocabRecords.length, pass: vocabRecords.length >= 300 },
    verbsMin50: { actual: verbCount, pass: verbCount >= 50 },
    topicsMin15: { actual: Object.keys(topicVocabCounts).length, pass: Object.keys(topicVocabCounts).length >= 15 },
    grammarLessonsMin15: { actual: grammarRecords.length, pass: grammarRecords.length >= 15 },
    grammarExercisesMin150: { actual: totalGrammarExercises, pass: totalGrammarExercises >= 150 },
    translationsMin300: { actual: translationRecords.length, pass: translationRecords.length >= 300 },
  },
  manifest,
};

fs.writeFileSync(path.join(OUT_REPORT_DIR, 'a1-bank-qa-report.json'), JSON.stringify(qaReportJson, null, 2) + '\n', 'utf8');
fs.writeFileSync(
  path.join(OUT_REPORT_DIR, 'a1-bank-qa-report.md'),
  [
    '# Phase 8.5 — A1 Content Bank QA Report (v1.0.0)',
    '',
    '- **Trạng thái Automated QA:** **PASS (0 lỗi schema / 0 trùng lặp / 0 link gãy / 0 XSS)**',
    '- **Trạng thái Human Bilingual Review độc lập:** `PENDING_OWNER_SPOT_CHECK` (không giả lập xác nhận của người duyệt thứ 3; sẵn sàng học ngay dưới nguồn `Original-DeutschQuest`).',
    '',
    '| Tiêu chí Phase 8.5 (`Q01`) | Mục tiêu | Thực tế đo được | Kết quả |',
    '|---|---|---|---|',
    `| Từ vựng A1 duy nhất | >= 300 | **${vocabRecords.length}** | **PASS** |`,
    `| Trong đó: Động từ đủ trợ động từ & Partizip II | >= 50 | **${verbCount}** | **PASS** |`,
    `| Chủ đề có dữ liệu đầy đủ | >= 15 | **${A1_TOPICS.length}** (20 từ/chủ đề) | **PASS** |`,
    `| Bài ngữ pháp A1–A2 hoàn chỉnh | >= 15 | **${grammarRecords.length}** | **PASS** |`,
    `| Bài tập ngữ pháp có đáp án & giải thích | >= 150 | **${totalGrammarExercises}** (10 bài/chủ điểm) | **PASS** |`,
    `| Câu luyện dịch 2 chiều (VI↔DE) | >= 300 | **${translationRecords.length}** (${viToDeCount} VI→DE · ${deToViCount} DE→VI) | **PASS** |`,
    '',
    '## SHA-256 Checksums',
    ...files.map((f) => `- \`${f.filename}\` (${f.bytes} B): \`${f.sha256}\``),
    '',
  ].join('\n'),
  'utf8',
);

console.log('A1 CONTENT BANK QA PASSED (0 DEFECTS)!');
console.log(JSON.stringify(manifest.counts, null, 2));
