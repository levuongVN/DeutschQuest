import { PROTOTYPE_GRAMMAR_LESSONS } from '@/data/prototypeFixtures';
import {
  getUserOfflineDb,
  type ContentReviewStatus,
  type CurriculumStateRecord,
  type GrammarLessonRecord,
  type GrammarProgressRecord,
  type GrammarPublishedSnapshotRecord,
  type NotebookEntryRecord,
  type StudyVocabRecord,
} from '@/lib/offlineDb';
import { containsDangerousMarkup } from '@/lib/safeMarkdown';

const STARTER_EXTRA_GRAMMAR: GrammarLessonRecord[] = [
  {
    lessonId: 'gram_dativ',
    title: 'Dativ cơ bản & động từ đi kèm',
    subtitleVi: 'Cách 3 (Dativ) cho đối tượng gián tiếp và động từ phổ biến',
    level: 'A1',
    topicTag: 'Kasus',
    caseTag: 'Dativ',
    formula: 'der/das → dem · die → der · Plural → den (+n)',
    summaryVi:
      'Dativ trả lời câu hỏi "Wem?" (cho ai?). Các động từ A1 hay gặp đi với Dativ: helfen, danken, gefallen, gehören.',
    markdownBody:
      '### Khi nào dùng Dativ?\n- Sau các động từ cố định: `helfen`, `danken`, `antworten`, `gefallen`.\n- Sau giới từ cố định: `mit`, `nach`, `aus`, `zu`, `von`, `bei`, `seit`.\n\n> Mẹo nhớ nhanh: **m-r-m-n** (`dem`, `der`, `dem`, `den + n`).',
    tableHeaders: ['Giống', 'Nominativ', 'Dativ', 'Ví dụ'],
    tableRows: [
      ['Giống đực', 'der Freund', 'dem Freund', 'Ich helfe dem Freund.'],
      ['Giống cái', 'die Kollegin', 'der Kollegin', 'Ich danke der Kollegin.'],
      ['Giống trung', 'das Kind', 'dem Kind', 'Das Buch gefällt dem Kind.'],
      ['Số nhiều', 'die Kinder', 'den Kindern', 'Ich spreche mit den Kindern.'],
    ],
    examples: [
      { de: 'Ich helfe dem Kollegen im Büro.', vi: 'Tôi giúp đồng nghiệp trong văn phòng.', noteVi: 'helfen + Dativ (der Kollege → dem Kollegen)' },
      { de: 'Sie fährt mit dem Bus zur Schule.', vi: 'Cô ấy đi xe buýt tới trường.', noteVi: 'mit + Dativ' },
    ],
    exceptionsVi: [
      'Danh từ số nhiều ở Dativ thường thêm -n ở cuối (trừ khi đã kết thúc bằng -n hoặc -s, ví dụ: mit den Autos).',
    ],
    commonMistakeVi: 'Người Việt hay nhầm "helfen" sang Akkusativ ("Ich helfe den Freund" là sai; phải dùng "dem Freund").',
    exercises: [
      {
        exerciseId: 'gex_dat_1',
        prompt: 'Điền mạo từ Dativ: "Ich helfe ___ (der) Freund."',
        options: ['dem', 'den', 'der'],
        correctIndex: 0,
        explanationVi: 'Động từ helfen đòi hỏi Dativ; der → dem.',
        hintVi: 'helfen đi với cách 3 (Dativ).',
      },
      {
        exerciseId: 'gex_dat_2',
        prompt: 'Điền mạo từ Dativ: "Wir fahren mit ___ (die) U-Bahn."',
        options: ['der', 'die', 'dem'],
        correctIndex: 0,
        explanationVi: 'Giới từ mit luôn đi với Dativ; die → der.',
        hintVi: 'mit + Dativ (giống cái).',
      },
    ],
    kapitelIds: ['a1-2-kapitel-8'],
    status: 'Published',
    revision: 1,
    publishedVersion: 1,
    license: 'Original-Personal',
    sourceAttribution: 'DeutschQuest Starter Personal Bank',
    updatedAtUtc: '2026-12-18T00:00:00Z',
  },
  {
    lessonId: 'gram_perfekt',
    title: 'Thì quá khứ Perfekt (haben / sein)',
    subtitleVi: 'Kể lại sự việc đã xảy ra trong giao tiếp hằng ngày',
    level: 'A2',
    topicTag: 'Perfekt',
    caseTag: 'Nominativ',
    formula: 'haben / sein (Vị trí 2) + ... + Partizip II (Cuối câu)',
    summaryVi:
      'Trong văn nói tiếng Đức, Perfekt là thì quá khứ phổ biến nhất. Dùng sein với động từ di chuyển có đích hoặc thay đổi trạng thái.',
    markdownBody:
      '### Quy tắc chọn trợ động từ\n| Trợ động từ | Dùng khi nào | Ví dụ |\n|---|---|---|\n| **haben** | Phần lớn động từ có tân ngữ hoặc tĩnh | `Ich habe Deutsch gelernt.` |\n| **sein** | Di chuyển (`gehen`, `fahren`, `fliegen`), đổi trạng thái (`aufstehen`), `sein`/`bleiben` | `Ich bin nach Berlin gefahren.` |',
    tableHeaders: ['Động từ nguyên mẫu', 'Trợ động từ', 'Partizip II'],
    tableRows: [
      ['lernen', 'haben', 'gelernt'],
      ['arbeiten', 'haben', 'gearbeitet'],
      ['gehen', 'sein', 'gegangen'],
      ['fahren', 'sein', 'gefahren'],
    ],
    examples: [
      { de: 'Gestern habe ich zwei Stunden Deutsch gelernt.', vi: 'Hôm qua tôi đã học tiếng Đức hai tiếng.' },
      { de: 'Er ist um 8 Uhr zur Arbeit gegangen.', vi: 'Anh ấy đã đi làm lúc 8 giờ.', noteVi: 'gehen di chuyển → dùng sein' },
    ],
    exceptionsVi: ['Động từ bleiben (ở lại) và passieren (xảy ra) luôn dùng sein dù không phải di chuyển.'],
    commonMistakeVi: 'Quên đẩy Partizip II về cuối câu hoặc dùng nhầm haben cho gehen/kommen/fahren.',
    exercises: [
      {
        exerciseId: 'gex_perf_1',
        prompt: 'Chọn trợ động từ đúng: "Ich ___ gestern nach Hause gegangen."',
        options: ['bin', 'habe', 'war'],
        correctIndex: 0,
        explanationVi: 'gehen chỉ sự di chuyển nên Perfekt dùng trợ động từ sein → bin.',
        hintVi: 'gehen là động từ di chuyển.',
      },
    ],
    kapitelIds: ['a1-2-kapitel-10'],
    status: 'Published',
    revision: 1,
    publishedVersion: 1,
    license: 'Original-Personal',
    sourceAttribution: 'DeutschQuest Starter Personal Bank',
    updatedAtUtc: '2026-12-18T00:00:00Z',
  },
];

function buildStarterGrammarLessons(): GrammarLessonRecord[] {
  const fromPrototype: GrammarLessonRecord[] = PROTOTYPE_GRAMMAR_LESSONS.map((g) => ({
    lessonId: g.id,
    title: g.title,
    subtitleVi: g.subtitleVi,
    level: (g.level as 'A1' | 'A2' | 'B1' | 'B2') || 'A1',
    topicTag: g.id === 'gram_v2' ? 'Wortstellung' : 'Kasus',
    caseTag: g.id === 'gram_akk' ? 'Akkusativ' : 'Nominativ',
    formula: g.formula,
    summaryVi: g.summaryVi,
    markdownBody: `### Tóm tắt nhanh\n${g.summaryVi}\n\n> Công thức: **${g.formula}**`,
    tableHeaders: g.tableHeaders,
    tableRows: g.tableRows,
    examples: g.examples.map((e) => ({ de: e.de, vi: e.vi, noteVi: e.note })),
    exceptionsVi: [],
    commonMistakeVi: g.commonMistakeVi,
    exercises: g.exercises.map((ex) => ({
      exerciseId: ex.id,
      prompt: ex.prompt,
      options: ex.options,
      correctIndex: ex.correctIndex,
      explanationVi: ex.explanationVi,
    })),
    kapitelIds: ['a1-1-kapitel-1'],
    status: 'Published',
    revision: 1,
    publishedVersion: 1,
    license: 'Original-Personal',
    sourceAttribution: 'DeutschQuest Starter Personal Bank',
    updatedAtUtc: '2026-12-18T00:00:00Z',
  }));
  return [...fromPrototype, ...STARTER_EXTRA_GRAMMAR];
}

export function validateGrammarLesson(lesson: GrammarLessonRecord): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!lesson.lessonId.trim()) errors.push('Thiếu mã bài (lessonId).');
  if (!lesson.title.trim()) errors.push('Thiếu tiêu đề bài ngữ pháp.');
  if (!['A1', 'A2', 'B1', 'B2'].includes(lesson.level)) errors.push(`Trình độ không hợp lệ: ${lesson.level}`);
  if (!lesson.formula.trim()) errors.push('Thiếu công thức cốt lõi.');
  if (!lesson.license.trim() || ['unknown', 'copyrighted'].includes(lesson.license.trim().toLowerCase())) {
    errors.push('Thiếu giấy phép hợp lệ (ví dụ: Original-Personal).');
  }
  if (
    containsDangerousMarkup(lesson.markdownBody) ||
    containsDangerousMarkup(lesson.summaryVi) ||
    containsDangerousMarkup(lesson.formula) ||
    containsDangerousMarkup(lesson.commonMistakeVi)
  ) {
    errors.push('Phát hiện mã HTML/script hoặc liên kết không an toàn (XSS).');
  }

  const seenEx = new Set<string>();
  for (const ex of lesson.exercises) {
    if (!ex.exerciseId.trim() || seenEx.has(ex.exerciseId)) {
      errors.push(`Trùng hoặc thiếu mã bài tập '${ex.exerciseId}'.`);
    }
    seenEx.add(ex.exerciseId);
    if (ex.options.length < 2) errors.push(`Bài tập '${ex.exerciseId}' cần tối thiểu 2 lựa chọn.`);
    if (ex.correctIndex < 0 || ex.correctIndex >= ex.options.length) {
      errors.push(`Bài tập '${ex.exerciseId}' có đáp án đúng ngoài phạm vi.`);
    }
    if (containsDangerousMarkup(ex.prompt) || containsDangerousMarkup(ex.explanationVi)) {
      errors.push(`Bài tập '${ex.exerciseId}' chứa mã không an toàn.`);
    }
  }
  return { valid: errors.length === 0, errors };
}

async function computeSimpleHash(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export async function ensureStarterGrammarLessons(uid: string): Promise<GrammarLessonRecord[]> {
  const db = getUserOfflineDb(uid);
  const existing = await db.grammarLessons.toArray();
  if (existing.length > 0) return existing;

  const starters = buildStarterGrammarLessons();
  const snapshotsToPut: GrammarPublishedSnapshotRecord[] = [];
  for (const lesson of starters) {
    if (lesson.status === 'Published' && lesson.publishedVersion) {
      const hash = await computeSimpleHash(JSON.stringify(lesson));
      snapshotsToPut.push({
        snapshotKey: `${lesson.lessonId}::v${lesson.publishedVersion}`,
        lessonId: lesson.lessonId,
        publishedVersion: lesson.publishedVersion,
        contentHash: hash,
        snapshot: lesson,
        publishedAtUtc: lesson.updatedAtUtc,
      });
    }
  }

  await db.transaction('rw', db.grammarLessons, db.grammarPublishedSnapshots, async () => {
    await db.grammarLessons.bulkPut(starters);
    if (snapshotsToPut.length > 0) {
      await db.grammarPublishedSnapshots.bulkPut(snapshotsToPut);
    }
  });
  return starters;
}

/**
 * Saving edits to a Reviewed or Published lesson auto-demotes to Draft (new revision)
 * while leaving all previously published immutable snapshots untouched.
 */
export async function saveGrammarDraftOffline(
  uid: string,
  incoming: GrammarLessonRecord,
): Promise<{ ok: boolean; errors: string[]; saved?: GrammarLessonRecord }> {
  const validation = validateGrammarLesson(incoming);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }

  const db = getUserOfflineDb(uid);
  const existing = await db.grammarLessons.get(incoming.lessonId);
  const nowIso = new Date().toISOString();

  const next: GrammarLessonRecord = existing
    ? {
        ...incoming,
        status: 'Draft',
        revision: existing.revision + 1,
        publishedVersion: existing.publishedVersion,
        updatedAtUtc: nowIso,
      }
    : {
        ...incoming,
        status: 'Draft',
        revision: 1,
        publishedVersion: null,
        updatedAtUtc: nowIso,
      };

  await db.grammarLessons.put(next);
  return { ok: true, errors: [], saved: next };
}

export async function transitionGrammarStatusOffline(
  uid: string,
  lessonId: string,
  target: ContentReviewStatus,
): Promise<{ ok: boolean; error?: string; lesson?: GrammarLessonRecord; snapshot?: GrammarPublishedSnapshotRecord }> {
  const db = getUserOfflineDb(uid);
  const current = await db.grammarLessons.get(lessonId);
  if (!current) return { ok: false, error: `Không tìm thấy bài ngữ pháp '${lessonId}'.` };

  if (target === 'Reviewed' || target === 'Published') {
    const v = validateGrammarLesson(current);
    if (!v.valid) return { ok: false, error: v.errors.join(' ') };
  }

  const nowIso = new Date().toISOString();
  if (current.status === 'Draft' && target === 'Reviewed') {
    const updated: GrammarLessonRecord = { ...current, status: 'Reviewed', updatedAtUtc: nowIso };
    await db.grammarLessons.put(updated);
    return { ok: true, lesson: updated };
  }

  if (current.status === 'Reviewed' && target === 'Published') {
    const nextPubVer = (current.publishedVersion ?? 0) + 1;
    const updated: GrammarLessonRecord = {
      ...current,
      status: 'Published',
      publishedVersion: nextPubVer,
      updatedAtUtc: nowIso,
    };
    const hash = await computeSimpleHash(JSON.stringify(updated));
    const snapshot: GrammarPublishedSnapshotRecord = {
      snapshotKey: `${updated.lessonId}::v${nextPubVer}`,
      lessonId: updated.lessonId,
      publishedVersion: nextPubVer,
      contentHash: hash,
      snapshot: updated,
      publishedAtUtc: nowIso,
    };
    await db.transaction('rw', db.grammarLessons, db.grammarPublishedSnapshots, async () => {
      await db.grammarLessons.put(updated);
      await db.grammarPublishedSnapshots.put(snapshot);
    });
    return { ok: true, lesson: updated, snapshot };
  }

  if ((current.status === 'Draft' || current.status === 'Reviewed') && target === 'Rejected') {
    const updated: GrammarLessonRecord = { ...current, status: 'Rejected', updatedAtUtc: nowIso };
    await db.grammarLessons.put(updated);
    return { ok: true, lesson: updated };
  }

  if (current.status === 'Rejected' && target === 'Draft') {
    const updated: GrammarLessonRecord = {
      ...current,
      status: 'Draft',
      revision: current.revision + 1,
      updatedAtUtc: nowIso,
    };
    await db.grammarLessons.put(updated);
    return { ok: true, lesson: updated };
  }

  return { ok: false, error: `Chuyển trạng thái không hợp lệ: ${current.status} → ${target}.` };
}

export async function saveGrammarProgressOffline(
  uid: string,
  progress: GrammarProgressRecord,
): Promise<void> {
  const db = getUserOfflineDb(uid);
  await db.grammarProgress.put(progress);
}

export async function getOrCreateCurriculumState(uid: string): Promise<CurriculumStateRecord> {
  const db = getUserOfflineDb(uid);
  const existing = await db.curriculumState.get('main');
  if (existing) return existing;

  const initial: CurriculumStateRecord = {
    id: 'main',
    editionId: 'netzwerk-neu-hybride-allango',
    volumeId: 'a1-1',
    activeKapitelId: 'a1-1-kapitel-1',
    learnedKapitelIds: [],
    mappingStatus: 'unverified',
    updatedAtUtc: new Date().toISOString(),
  };
  await db.curriculumState.put(initial);
  return initial;
}

export async function updateCurriculumStateOffline(
  uid: string,
  next: Omit<CurriculumStateRecord, 'id' | 'updatedAtUtc'>,
): Promise<CurriculumStateRecord> {
  const db = getUserOfflineDb(uid);
  const record: CurriculumStateRecord = {
    id: 'main',
    ...next,
    updatedAtUtc: new Date().toISOString(),
  };
  await db.curriculumState.put(record);
  return record;
}

export async function convertNoteToFlashcardDraft(
  uid: string,
  note: NotebookEntryRecord,
  lemmaDe: string,
  meaningVi: string,
  article: '' | 'der' | 'die' | 'das' = '',
  pos: 'noun' | 'verb' | 'adj' | 'phrase' = 'phrase',
): Promise<StudyVocabRecord> {
  const db = getUserOfflineDb(uid);
  const nowIso = new Date().toISOString();
  const word: StudyVocabRecord = {
    wordId: `note-card-${crypto.randomUUID().slice(0, 10)}`,
    deckId: 'deck-personal-a1-starter',
    lemmaNfc: lemmaDe.normalize('NFC').trim(),
    article: pos === 'noun' && article ? article : null,
    pos,
    level: 'A1',
    meaningVi: meaningVi.trim(),
    exampleDe: note.teacherExampleDe?.trim() || undefined,
    exampleVi: note.teacherExampleVi?.trim() || undefined,
    notesVi: `Chuyển từ Sổ tay: ${note.title}`,
    favorite: false,
    reviewProvenance: 'Personal',
    contentVersion: 'personal-note-v1',
    updatedAtUtc: nowIso,
  };

  await db.transaction('rw', db.vocabItems, db.notebookEntries, async () => {
    await db.vocabItems.put(word);
    await db.notebookEntries.put({
      ...note,
      convertedWordId: word.wordId,
      linkedWordIds: Array.from(new Set([...note.linkedWordIds, word.wordId])),
      updatedAtUtc: nowIso,
    });
  });

  return word;
}

export function validateGrammarImportJson(rawJson: string): {
  validItems: GrammarLessonRecord[];
  invalidRows: { index: number; reason: string }[];
} {
  try {
    const parsed = JSON.parse(rawJson);
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    const validItems: GrammarLessonRecord[] = [];
    const invalidRows: { index: number; reason: string }[] = [];

    arr.forEach((raw, idx) => {
      if (!raw || typeof raw !== 'object') {
        invalidRows.push({ index: idx + 1, reason: 'Dòng không phải đối tượng JSON hợp lệ.' });
        return;
      }
      const candidate: GrammarLessonRecord = {
        lessonId: String(raw.lessonId ?? `gram-imp-${idx + 1}`).trim(),
        title: String(raw.title ?? '').trim(),
        subtitleVi: String(raw.subtitleVi ?? '').trim(),
        level: String(raw.level ?? 'A1').toUpperCase() as GrammarLessonRecord['level'],
        topicTag: String(raw.topicTag ?? 'Chung').trim(),
        caseTag: String(raw.caseTag ?? 'Nominativ').trim(),
        formula: String(raw.formula ?? '').trim(),
        summaryVi: String(raw.summaryVi ?? '').trim(),
        markdownBody: String(raw.markdownBody ?? ''),
        tableHeaders: Array.isArray(raw.tableHeaders) ? raw.tableHeaders.map(String) : [],
        tableRows: Array.isArray(raw.tableRows)
          ? raw.tableRows.map((r: unknown) => (Array.isArray(r) ? r.map(String) : []))
          : [],
        examples: Array.isArray(raw.examples) ? raw.examples : [],
        exceptionsVi: Array.isArray(raw.exceptionsVi) ? raw.exceptionsVi.map(String) : [],
        commonMistakeVi: String(raw.commonMistakeVi ?? ''),
        exercises: Array.isArray(raw.exercises) ? raw.exercises : [],
        kapitelIds: Array.isArray(raw.kapitelIds) ? raw.kapitelIds.map(String) : [],
        status: 'Draft',
        revision: 1,
        publishedVersion: null,
        license: String(raw.license ?? 'Original-Personal'),
        sourceAttribution: String(raw.sourceAttribution ?? 'Personal Import'),
        updatedAtUtc: new Date().toISOString(),
      };
      const v = validateGrammarLesson(candidate);
      if (!v.valid) {
        invalidRows.push({ index: idx + 1, reason: v.errors.join(' ') });
      } else {
        validItems.push(candidate);
      }
    });

    return { validItems, invalidRows };
  } catch {
    return { validItems: [], invalidRows: [{ index: 1, reason: 'JSON sai cú pháp, không thể phân tích.' }] };
  }
}
