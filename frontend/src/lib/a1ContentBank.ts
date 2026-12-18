import {
  getUserOfflineDb,
  type DeckRecord,
  type GrammarLessonRecord,
  type GrammarPublishedSnapshotRecord,
  type StudyVocabRecord,
} from '@/lib/offlineDb';
import type { TranslationBankItem } from '@/lib/translationEngine';

export interface A1TopicMeta {
  topicId: string;
  titleVi: string;
  titleDe: string;
  kapitelId: string;
}

export interface A1VocabItem extends StudyVocabRecord {
  topicId?: string;
  topicTitleVi?: string;
}

export interface A1TranslationItem extends TranslationBankItem {
  topicId?: string;
}

let topicsCache: A1TopicMeta[] | null = null;
let vocabCache: A1VocabItem[] | null = null;
let grammarCache: GrammarLessonRecord[] | null = null;
let translationsCache: A1TranslationItem[] | null = null;

async function fetchPackJson<T>(file: string): Promise<T | null> {
  if (typeof fetch === 'undefined') return null;
  try {
    const res = await fetch(`/packs/a1-bank-v1/${file}`);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function loadA1Topics(): Promise<A1TopicMeta[]> {
  if (topicsCache) return topicsCache;
  const data = await fetchPackJson<A1TopicMeta[]>('topics-a1-15.json');
  if (data) topicsCache = data;
  return data ?? [];
}

export async function loadA1Vocab300(): Promise<A1VocabItem[]> {
  if (vocabCache) return vocabCache;
  const data = await fetchPackJson<A1VocabItem[]>('vocab-a1-300.json');
  if (data) vocabCache = data;
  return data ?? [];
}

export async function loadA1Grammar15(): Promise<GrammarLessonRecord[]> {
  if (grammarCache) return grammarCache;
  const data = await fetchPackJson<GrammarLessonRecord[]>('grammar-a1-15.json');
  if (data) grammarCache = data;
  return data ?? [];
}

export async function loadA1Translations300(): Promise<A1TranslationItem[]> {
  if (translationsCache) return translationsCache;
  const data = await fetchPackJson<A1TranslationItem[]>('translations-a1-300.json');
  if (data) translationsCache = data;
  return data ?? [];
}

export async function importA1Core300VocabIntoDexie(uid: string): Promise<number> {
  const items = await loadA1Vocab300();
  if (items.length === 0) return 0;

  const db = getUserOfflineDb(uid);
  const deck: DeckRecord = {
    deckId: 'deck-a1-core-300',
    name: 'Kho từ vựng A1 chuẩn (300 từ · 15 chủ đề)',
    descriptionVi: '300 từ A1 thực tế gồm 60 động từ, 184 danh từ có mạo từ/số nhiều và 56 tính từ/trạng từ kèm câu ví dụ song ngữ.',
    level: 'A1',
    updatedAtUtc: new Date().toISOString(),
  };

  await db.transaction('rw', db.decks, db.vocabItems, async () => {
    await db.decks.put(deck);
    await db.vocabItems.bulkPut(items);
  });
  return items.length;
}

export async function importA1Grammar15IntoDexie(uid: string): Promise<GrammarLessonRecord[]> {
  const lessons = await loadA1Grammar15();
  if (lessons.length === 0) return [];

  const db = getUserOfflineDb(uid);
  const existing = await db.grammarLessons.toArray();
  const existingIds = new Set(existing.map((g) => g.lessonId));
  const missing = lessons.filter((g) => !existingIds.has(g.lessonId));

  if (missing.length > 0) {
    const snaps: GrammarPublishedSnapshotRecord[] = missing.map((lesson) => ({
      snapshotKey: `${lesson.lessonId}::v1`,
      lessonId: lesson.lessonId,
      publishedVersion: 1,
      contentHash: `a1-bank-v1-${lesson.lessonId}`,
      snapshot: lesson,
      publishedAtUtc: lesson.updatedAtUtc,
    }));

    await db.transaction('rw', db.grammarLessons, db.grammarPublishedSnapshots, async () => {
      await db.grammarLessons.bulkPut(missing);
      await db.grammarPublishedSnapshots.bulkPut(snaps);
    });
  }

  return db.grammarLessons.toArray();
}
