export type AssistantIntent =
  | 'ExplainWord'
  | 'ExplainGrammar'
  | 'CompareNearSynonyms'
  | 'CheckNaturalness'
  | 'AnalyzeSyntax'
  | 'ExplainErrorReason'
  | 'SuggestRelatedLessons'
  | 'GenerateExerciseDraft'
  | 'GenerateTranslationDraft'
  | 'VietnameseQa';

export const ALL_ASSISTANT_INTENTS: { code: AssistantIntent; labelVi: string; placeholder: string }[] = [
  { code: 'ExplainWord', labelVi: '1. Giải thích từ & sắc thái', placeholder: 'Ví dụ: sắc thái của "besonders" và "eigentlich"' },
  { code: 'ExplainGrammar', labelVi: '2. Giải thích ngữ pháp', placeholder: 'Ví dụ: khi nào dùng Dativ thay vì Akkusativ với giới từ "in"?' },
  { code: 'CompareNearSynonyms', labelVi: '3. Phân biệt từ gần nghĩa', placeholder: 'Ví dụ: phân biệt "kennen" và "wissen"' },
  { code: 'CheckNaturalness', labelVi: '4. Kiểm tra độ tự nhiên', placeholder: 'Ví dụ: "Ich mache eine Ausbildung als Krankenpfleger" có tự nhiên không?' },
  { code: 'AnalyzeSyntax', labelVi: '5. Phân tích cú pháp', placeholder: 'Ví dụ: cấu trúc Satzklammer trong câu Perfekt' },
  { code: 'ExplainErrorReason', labelVi: '6. Giải thích nguyên nhân lỗi', placeholder: 'Ví dụ: tại sao "Ich helfe den Freund" bị sai?' },
  { code: 'SuggestRelatedLessons', labelVi: '7. Gợi ý bài học liên quan', placeholder: 'Ví dụ: muốn ôn kỹ Dativ và Perfekt A1' },
  { code: 'GenerateExerciseDraft', labelVi: '8. Tạo bản nháp bài tập (Draft)', placeholder: 'Ví dụ: tạo 2 câu điền mạo từ Dativ A1' },
  { code: 'GenerateTranslationDraft', labelVi: '9. Tạo bản nháp câu dịch (Draft)', placeholder: 'Ví dụ: tạo 2 câu dịch chủ đề đi làm Ausbildung' },
  { code: 'VietnameseQa', labelVi: '10. Hỏi đáp tiếng Đức bằng tiếng Việt', placeholder: 'Hỏi bất kỳ thắc mắc nào về tiếng Đức A1–B2...' },
];

export interface SentenceSpan {
  startOffset: number;
  endOffset: number;
  surface: string;
  lemma: string;
  role: 'Time' | 'VerbV2' | 'Subject' | 'DativObject' | 'AkkusativObject' | 'PartizipII' | 'Prepositional' | 'Token' | string;
  grammaticalCase: 'Nominativ' | 'Dativ' | 'Akkusativ' | 'Genitiv' | 'None' | string;
  explanationVi: string;
  linkedGrammarId?: string | null;
}

export interface SentenceAnalysisResult {
  sentence: string;
  wordOrderSummaryVi: string;
  spans: SentenceSpan[];
  grammarRefs: string[];
  uncertaintyNoteVi?: string | null;
  isAdvisoryOnly: boolean;
  fromCache: boolean;
  modelUsed: string;
  fallbackReason?: string | null;
}

export const CANONICAL_ANALYZER_SENTENCE = 'Gestern habe ich meinem Freund ein Buch geschenkt.';

export function validateSpansSafe(
  sentence: string,
  spans: SentenceSpan[],
  validGrammarIds: string[],
): { valid: boolean; cleanSpans: SentenceSpan[]; errors: string[] } {
  const allowed = new Set(validGrammarIds);
  const ordered = [...spans].sort((a, b) => a.startOffset - b.startOffset || a.endOffset - b.endOffset);
  const cleanSpans: SentenceSpan[] = [];
  const errors: string[] = [];
  let lastEnd = 0;

  for (const sp of ordered) {
    if (sp.startOffset < 0 || sp.endOffset > sentence.length || sp.startOffset >= sp.endOffset) {
      errors.push(`Offset không hợp lệ [${sp.startOffset}..${sp.endOffset}].`);
      continue;
    }
    if (sp.startOffset < lastEnd) {
      errors.push(`Span chồng lấn tại vị trí ${sp.startOffset}.`);
      continue;
    }
    cleanSpans.push({
      ...sp,
      surface: sentence.slice(sp.startOffset, sp.endOffset),
      linkedGrammarId: sp.linkedGrammarId && allowed.has(sp.linkedGrammarId) ? sp.linkedGrammarId : null,
    });
    lastEnd = sp.endOffset;
  }

  return { valid: errors.length === 0 && cleanSpans.length > 0, cleanSpans, errors };
}

export function analyzeSentenceOffline(
  rawSentence: string,
  validGrammarIds: string[] = ['gram_v2', 'gram_dativ', 'gram_akk', 'gram_perfekt'],
): SentenceAnalysisResult {
  const sentence = (rawSentence || '').normalize('NFC').trim();
  const allowed = new Set(validGrammarIds);
  const refIf = (id: string) => (allowed.has(id) ? id : null);

  if (
    sentence.toLowerCase() === CANONICAL_ANALYZER_SENTENCE.toLowerCase() ||
    sentence.toLowerCase() === CANONICAL_ANALYZER_SENTENCE.slice(0, -1).toLowerCase()
  ) {
    const specs: { phrase: string; lemma: string; role: SentenceSpan['role']; gCase: SentenceSpan['grammaticalCase']; expl: string; gram: string }[] = [
      {
        phrase: 'Gestern',
        lemma: 'gestern',
        role: 'Time',
        gCase: 'None',
        expl: 'Trạng ngữ chỉ thời gian ở vị trí 1 (Vorfeld) — đẩy chủ ngữ ra sau động từ.',
        gram: 'gram_v2',
      },
      {
        phrase: 'habe',
        lemma: 'haben',
        role: 'VerbV2',
        gCase: 'None',
        expl: 'Trợ động từ chia ở ngôi ich, cố định ở vị trí 2 (V2).',
        gram: 'gram_perfekt',
      },
      {
        phrase: 'ich',
        lemma: 'ich',
        role: 'Subject',
        gCase: 'Nominativ',
        expl: 'Chủ ngữ ở cách 1 (Nominativ).',
        gram: 'gram_v2',
      },
      {
        phrase: 'meinem Freund',
        lemma: 'der Freund',
        role: 'DativObject',
        gCase: 'Dativ',
        expl: 'Tân ngữ gián tiếp (người nhận) ở cách 3 (Dativ): mein → meinem.',
        gram: 'gram_dativ',
      },
      {
        phrase: 'ein Buch',
        lemma: 'das Buch',
        role: 'AkkusativObject',
        gCase: 'Akkusativ',
        expl: 'Tân ngữ trực tiếp (vật được tặng) ở cách 4 (Akkusativ): das Buch → ein Buch.',
        gram: 'gram_akk',
      },
      {
        phrase: 'geschenkt',
        lemma: 'schenken',
        role: 'PartizipII',
        gCase: 'None',
        expl: 'Partizip II đặt ở cuối câu tạo khung Satzklammer của thì Perfekt.',
        gram: 'gram_perfekt',
      },
    ];

    const spans: SentenceSpan[] = [];
    let cursor = 0;
    for (const s of specs) {
      const idx = sentence.toLowerCase().indexOf(s.phrase.toLowerCase(), cursor);
      if (idx >= 0) {
        spans.push({
          startOffset: idx,
          endOffset: idx + s.phrase.length,
          surface: sentence.slice(idx, idx + s.phrase.length),
          lemma: s.lemma,
          role: s.role,
          grammaticalCase: s.gCase,
          explanationVi: s.expl,
          linkedGrammarId: refIf(s.gram),
        });
        cursor = idx + s.phrase.length;
      }
    }

    const refs = Array.from(new Set(spans.map((s) => s.linkedGrammarId).filter((x): x is string => Boolean(x))));
    return {
      sentence,
      wordOrderSummaryVi:
        'Cấu trúc Perfekt đảo ngữ (Satzklammer): Thời gian (V1) → Trợ động từ haben (V2) → Chủ ngữ (Nominativ) → Dativ (người nhận) → Akkusativ (vật) → Partizip II (cuối câu).',
      spans,
      grammarRefs: refs,
      uncertaintyNoteVi: null,
      isAdvisoryOnly: true,
      fromCache: false,
      modelUsed: 'offline-curated-analyzer-v1',
    };
  }

  // Generic safe offline tokenizer
  const spans: SentenceSpan[] = [];
  const tokenRe = /[\p{L}\p{N}ßäöüÄÖÜ-]+/gu;
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(sentence)) !== null) {
    const surface = m[0];
    const lower = surface.toLowerCase();
    let role: SentenceSpan['role'] = 'Token';
    let gCase: SentenceSpan['grammaticalCase'] = 'None';
    let expl = 'Từ trong câu — nhấn để tra từ điển offline hoặc bật Gemini để phân tích sâu.';

    if (['ich', 'du', 'er', 'sie', 'es', 'wir', 'ihr'].includes(lower)) {
      role = 'Subject';
      gCase = 'Nominativ';
      expl = 'Đại từ nhân xưng thường làm chủ ngữ (Nominativ).';
    } else if (['dem', 'einem', 'meinem', 'mit', 'bei', 'nach'].includes(lower)) {
      role = 'DativObject';
      gCase = 'Dativ';
      expl = 'Dấu hiệu cách 3 (Dativ).';
    } else if (['den', 'einen', 'meinen', 'für', 'ohne'].includes(lower)) {
      role = 'AkkusativObject';
      gCase = 'Akkusativ';
      expl = 'Dấu hiệu cách 4 (Akkusativ).';
    } else if (['habe', 'hast', 'hat', 'bin', 'bist', 'ist', 'kann', 'muss'].includes(lower)) {
      role = 'VerbV2';
      expl = 'Động từ chia / trợ động từ ở vị trí 2 (V2).';
    }

    spans.push({
      startOffset: m.index,
      endOffset: m.index + surface.length,
      surface,
      lemma: lower,
      role,
      grammaticalCase: gCase,
      explanationVi: expl,
      linkedGrammarId: null,
    });
  }

  return {
    sentence,
    wordOrderSummaryVi:
      'Phân tích sơ bộ offline theo từ vựng & dấu hiệu mạo từ/động từ. Khi cấu hình GEMINI_API_KEY, bạn có thể phân tích sâu toàn bộ cụm từ.',
    spans,
    grammarRefs: refIf('gram_v2') ? ['gram_v2'] : [],
    uncertaintyNoteVi:
      'Chế độ offline chỉ gắn nhãn dấu hiệu chắc chắn; không tự suy diễn vai trò cụm từ phức tạp.',
    isAdvisoryOnly: true,
    fromCache: false,
    modelUsed: 'offline-curated-analyzer-v1',
  };
}
