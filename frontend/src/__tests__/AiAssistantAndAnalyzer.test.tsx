import { describe, expect, it } from 'vitest';
import {
  ALL_ASSISTANT_INTENTS,
  analyzeSentenceOffline,
  CANONICAL_ANALYZER_SENTENCE,
  validateSpansSafe,
} from '@/lib/sentenceAnalyzer';

describe('DeutschQuest Phase 7B — AI Assistant (10 Intents) & Sentence Analyzer', () => {
  it('exposes all 10 required assistant intents and analyzes canonical Perfekt + Dativ + Akkusativ sentence', () => {
    expect(ALL_ASSISTANT_INTENTS).toHaveLength(10);

    const res = analyzeSentenceOffline(CANONICAL_ANALYZER_SENTENCE, [
      'gram_v2',
      'gram_dativ',
      'gram_akk',
      'gram_perfekt',
    ]);

    expect(res.spans).toHaveLength(6);
    expect(res.spans.find((s) => s.surface === 'Gestern')?.role).toBe('Time');
    expect(res.spans.find((s) => s.surface === 'habe')?.role).toBe('VerbV2');
    expect(res.spans.find((s) => s.surface === 'ich')?.grammaticalCase).toBe('Nominativ');
    expect(res.spans.find((s) => s.surface === 'meinem Freund')?.grammaticalCase).toBe('Dativ');
    expect(res.spans.find((s) => s.surface === 'ein Buch')?.grammaticalCase).toBe('Akkusativ');
    expect(res.spans.find((s) => s.surface === 'geschenkt')?.role).toBe('PartizipII');
    expect(res.grammarRefs).toEqual(expect.arrayContaining(['gram_v2', 'gram_dativ', 'gram_akk', 'gram_perfekt']));
  });

  it('rejects out-of-bounds, overlapping, and unknown grammar refs on umlaut sentences', () => {
    const umlaut = 'Ich möchte Bücher für Übermorgen.';
    const { valid, cleanSpans, errors } = validateSpansSafe(
      umlaut,
      [
        { startOffset: 0, endOffset: 3, surface: 'Ich', lemma: 'ich', role: 'Subject', grammaticalCase: 'Nominativ', explanationVi: 'ok', linkedGrammarId: 'gram_v2' },
        { startOffset: 2, endOffset: 10, surface: 'overlap', lemma: 'x', role: 'Token', grammaticalCase: 'None', explanationVi: 'bad' },
        { startOffset: 0, endOffset: 999, surface: 'oob', lemma: 'x', role: 'Token', grammaticalCase: 'None', explanationVi: 'bad', linkedGrammarId: 'fake_id' },
      ],
      ['gram_v2'],
    );

    expect(valid).toBe(false);
    expect(errors).toHaveLength(2);
    expect(cleanSpans).toHaveLength(1);
    expect(cleanSpans[0]!.surface).toBe('Ich');
    expect(cleanSpans[0]!.linkedGrammarId).toBe('gram_v2');
  });
});
