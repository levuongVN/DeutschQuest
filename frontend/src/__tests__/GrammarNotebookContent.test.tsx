import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { containsDangerousMarkup, SafeMarkdown, sanitizeLinkHref } from '@/lib/safeMarkdown';
import {
  convertNoteToFlashcardDraft,
  ensureStarterGrammarLessons,
  getOrCreateCurriculumState,
  saveGrammarDraftOffline,
  transitionGrammarStatusOffline,
  updateCurriculumStateOffline,
  validateGrammarImportJson,
} from '@/lib/contentService';
import {
  getUserOfflineDb,
  recordLearningEventOfflineAtomic,
  type GrammarLessonRecord,
  type NotebookEntryRecord,
} from '@/lib/offlineDb';
import { createNewFsrsCard, scheduleFsrsCard } from '@/lib/fsrsClient';

describe('DeutschQuest Phase 6 — Safe Markdown XSS, Content Workflow, Notebook & Curriculum', () => {
  it('blocks XSS payloads (<script>, javascript:, onerror, <iframe>) and renders safe Markdown tables', () => {
    expect(containsDangerousMarkup('<script>alert(1)</script>')).toBe(true);
    expect(containsDangerousMarkup('<img src=x onerror=alert(1)>')).toBe(true);
    expect(containsDangerousMarkup('<iframe src="https://evil.test"></iframe>')).toBe(true);
    expect(containsDangerousMarkup('[click](javascript:alert(1))')).toBe(true);
    expect(containsDangerousMarkup('## Bình thường\n| Giống | Dativ |\n|---|---|\n| der | dem |')).toBe(false);

    expect(sanitizeLinkHref('javascript:alert(1)')).toBeNull();
    expect(sanitizeLinkHref('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeLinkHref('https://www.klett-sprachen.de/netzwerk-neu')).toBe(
      'https://www.klett-sprachen.de/netzwerk-neu',
    );
    expect(sanitizeLinkHref('/grammar?id=gram_dativ')).toBe('/grammar?id=gram_dativ');

    const md = [
      '## Bảng Dativ',
      '| Giống | Dativ |',
      '|---|---|',
      '| der | dem |',
      '',
      'Thử XSS: <script>alert(1)</script> và [link độc](javascript:alert(2)) và [link sạch](/grammar).',
    ].join('\n');

    const { container } = render(<SafeMarkdown content={md} />);
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('table')).not.toBeNull();
    expect(screen.getByText('dem')).toBeInTheDocument();
    expect(screen.getByText(/\[liên kết bị chặn: link độc\]/)).toBeInTheDocument();
    const safeLink = screen.getByRole('link', { name: 'link sạch' });
    expect(safeLink).toHaveAttribute('href', '/grammar');
  });

  it('enforces Draft -> Reviewed -> Published immutable snapshot and rejects invalid JSON import rows', async () => {
    const uid = `p6-wf-${crypto.randomUUID().slice(0, 8)}`;
    await ensureStarterGrammarLessons(uid);

    const draft: GrammarLessonRecord = {
      lessonId: 'gram-modal-test',
      title: 'Modalverben A1',
      subtitleVi: 'Động từ khuyết thiếu',
      level: 'A1',
      topicTag: 'Modalverben',
      caseTag: 'Nominativ',
      formula: 'Modalverb (V2) + ... + Infinitiv (cuối câu)',
      summaryVi: 'können, müssen, wollen',
      markdownBody: '### Ví dụ\n- `Ich kann Deutsch sprechen.`',
      tableHeaders: [],
      tableRows: [],
      examples: [],
      exceptionsVi: [],
      commonMistakeVi: 'Chia luôn động từ thứ 2 là sai.',
      exercises: [
        {
          exerciseId: 'ex-m1',
          prompt: 'Ich ___ gut schwimmen.',
          options: ['kann', 'können'],
          correctIndex: 0,
          explanationVi: 'Ngôi ich → kann.',
        },
      ],
      kapitelIds: ['a1-1-kapitel-4'],
      status: 'Draft',
      revision: 1,
      publishedVersion: null,
      license: 'Original-Personal',
      sourceAttribution: 'Personal',
      updatedAtUtc: new Date().toISOString(),
    };

    const saved = await saveGrammarDraftOffline(uid, draft);
    expect(saved.ok).toBe(true);

    const rev = await transitionGrammarStatusOffline(uid, 'gram-modal-test', 'Reviewed');
    expect(rev.ok).toBe(true);
    expect(rev.lesson?.status).toBe('Reviewed');

    const pub = await transitionGrammarStatusOffline(uid, 'gram-modal-test', 'Published');
    expect(pub.ok).toBe(true);
    expect(pub.lesson?.publishedVersion).toBe(1);
    expect(pub.snapshot?.snapshotKey).toBe('gram-modal-test::v1');

    // Editing published lesson auto-demotes to Draft rev 2 WITHOUT mutating v1 snapshot
    const edited = await saveGrammarDraftOffline(uid, {
      ...pub.lesson!,
      title: 'Modalverben A1 (Bản sửa mới)',
    });
    expect(edited.ok).toBe(true);
    expect(edited.saved?.status).toBe('Draft');
    expect(edited.saved?.revision).toBe(2);

    const db = getUserOfflineDb(uid);
    const snapV1 = await db.grammarPublishedSnapshots.get('gram-modal-test::v1');
    expect(snapV1?.snapshot.title).toBe('Modalverben A1');

    // Validate JSON import rejects XSS & missing formula rows with clear reasons
    const importCheck = validateGrammarImportJson(
      JSON.stringify([
        { lessonId: 'g-ok', title: 'Hợp lệ', level: 'A1', formula: 'S + V', license: 'Original-Personal' },
        { lessonId: 'g-xss', title: 'Độc hại', level: 'A1', formula: 'S + V', markdownBody: '<script>x()</script>' },
        { lessonId: 'g-bad', title: '', level: 'Z9', formula: '' },
      ]),
    );
    expect(importCheck.validItems).toHaveLength(1);
    expect(importCheck.invalidRows).toHaveLength(2);
    expect(importCheck.invalidRows[0]!.reason).toContain('XSS');
  });

  it('converts Notebook entry to Personal Flashcard draft and preserves learning history across Curriculum edition switch', async () => {
    const uid = `p6-nb-${crypto.randomUUID().slice(0, 8)}`;
    const db = getUserOfflineDb(uid);

    // 1. Record an FSRS learning event before switching curriculum edition
    const nowIso = '2026-12-18T12:00:00.000Z';
    const nextCard = scheduleFsrsCard(createNewFsrsCard('w-tisch', 'Article', nowIso), 'Good', nowIso);
    await recordLearningEventOfflineAtomic(
      uid,
      {
        eventId: 'ev-p6-preserve-1',
        deviceId: 'dev-test',
        wordId: 'w-tisch',
        skill: 'Article',
        mode: 'Article',
        rating: 'Good',
        outcome: 'correct',
        hintsUsed: 0,
        occurredAtUtc: nowIso,
        contentVersion: 'personal-v1',
        generationVersion: 'exgen-v1.0.0',
        reliability: 'confirmed',
        synced: false,
      },
      nextCard,
      { queueSync: false },
    );

    // 2. Switch curriculum from Netzwerk neu A1.1 -> B2 Independent
    const initCurr = await getOrCreateCurriculumState(uid);
    expect(initCurr.editionId).toBe('netzwerk-neu-hybride-allango');

    const switched = await updateCurriculumStateOffline(uid, {
      editionId: 'deutschquest-b2-ausbildung-independent',
      volumeId: 'b2-1',
      activeKapitelId: 'b2-1-kapitel-1',
      learnedKapitelIds: ['a1-1-kapitel-1'],
      mappingStatus: 'user-defined',
    });
    expect(switched.editionId).toBe('deutschquest-b2-ausbildung-independent');

    // Verify FSRS event & card are 100% intact!
    const eventsAfterSwitch = await db.learningEvents.toArray();
    expect(eventsAfterSwitch.some((e) => e.eventId === 'ev-p6-preserve-1')).toBe(true);

    // 3. Convert Notebook entry -> Personal Flashcard draft
    const note: NotebookEntryRecord = {
      noteId: 'note-1',
      title: 'Cụm từ văn phòng',
      dateIso: '2026-12-18',
      kapitelId: 'b2-1-kapitel-1',
      markdownBody: '- **Bescheid geben**: báo lại thông tin',
      teacherExampleDe: 'Bitte geben Sie mir kurz Bescheid.',
      teacherExampleVi: 'Vui lòng báo lại ngắn gọn cho tôi nhé.',
      tags: ['B2', 'công sở'],
      linkedWordIds: [],
      linkedGrammarIds: [],
      updatedAtUtc: nowIso,
    };
    await db.notebookEntries.put(note);

    const createdCard = await convertNoteToFlashcardDraft(uid, note, 'Bescheid geben', 'báo lại thông tin', '', 'phrase');
    expect(createdCard.reviewProvenance).toBe('Personal');
    expect(createdCard.lemmaNfc).toBe('Bescheid geben');

    const storedVocab = await db.vocabItems.get(createdCard.wordId);
    expect(storedVocab?.meaningVi).toBe('báo lại thông tin');
    const updatedNote = await db.notebookEntries.get('note-1');
    expect(updatedNote?.convertedWordId).toBe(createdCard.wordId);
  });
});
