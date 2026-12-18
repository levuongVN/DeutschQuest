import {
  getPublicDictionaryDb,
  getUserOfflineDb,
  type CustomWordRecord,
  type PackFormRef,
  type PackLexeme,
  type PackSentencePair,
  type PublicDictionaryDatabase,
  type PublicPackRecord,
} from '@/lib/offlineDb';

export type DictionaryDirection = 'DE-VI' | 'VI-DE' | 'DE-EN';
export type MatchKind =
  | 'personal'
  | 'exact_nfc'
  | 'exact_casefold'
  | 'form'
  | 'prefix'
  | 'umlaut_translit'
  | 'vi_reverse'
  | 'fuzzy';

export interface DictionaryEntryView {
  id: string;
  lexemeId?: string;
  lemmaDisplay: string;
  lemmaNfc: string;
  pos: string;
  article: 'der' | 'die' | 'das' | 'Pl.' | null;
  ipa: string[];
  layer: 'personal' | 'core' | 'extended';
  matchKind: MatchKind;
  score: number;
  matchedForm?: PackFormRef;
  meaningVi: string | null;
  meaningEn: string | null;
  meaningDe: string | null;
  missingViLabel: boolean;
  senses: PackLexeme['senses'];
  sourceId: string;
  attribution: string;
  license: string;
  reviewStatus: string;
  personalOverlay?: CustomWordRecord;
}

export interface DictionarySearchResponse {
  results: DictionaryEntryView[];
  elapsedMs: number;
  packInstalled: boolean;
  packs: PublicPackRecord[];
  totalLexemes: number;
  totalForms: number;
  totalSentences: number;
}

export function normalizeQueryNfc(raw: string): string {
  return raw.normalize('NFC').trim().replace(/\s+/g, ' ');
}

export function foldGermanUmlauts(s: string): string {
  return s
    .normalize('NFC')
    .toLocaleLowerCase('de-DE')
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss');
}

function boundedLevenshtein(a: string, b: string, maxDist = 2): number {
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  const m = a.length;
  const n = b.length;
  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    let rowMin = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const val = Math.min(prev[j]! + 1, curr[j - 1]! + 1, prev[j - 1]! + cost);
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n]!;
}

function inferArticle(lex: PackLexeme): 'der' | 'die' | 'das' | 'Pl.' | null {
  const g = (lex.gender ?? '').toLowerCase();
  if (g === 'm' || g === 'masculine' || g === 'der') return 'der';
  if (g === 'f' || g === 'feminine' || g === 'die') return 'die';
  if (g === 'n' || g === 'neuter' || g === 'das') return 'das';
  if (g === 'p' || g === 'plural' || g === 'pl.') return 'Pl.';
  return null;
}

function extractGlossByLang(lex: PackLexeme, lang: string): string | null {
  for (const s of lex.senses ?? []) {
    for (const g of s.glosses ?? []) {
      if (g.language === lang && g.text?.trim()) {
        return g.text.trim();
      }
    }
  }
  return null;
}

function toEntryView(
  lex: PackLexeme,
  matchKind: MatchKind,
  baseScore: number,
  overlay?: CustomWordRecord,
  matchedForm?: PackFormRef,
): DictionaryEntryView {
  const viFromPack = extractGlossByLang(lex, 'vi');
  const enFromPack = extractGlossByLang(lex, 'en');
  const deFromPack = extractGlossByLang(lex, 'de');

  const layer: DictionaryEntryView['layer'] = overlay
    ? 'personal'
    : lex.layer === 'core' && lex.reviewStatus === 'Reviewed'
      ? 'core'
      : 'extended';

  // Precedence boost: Personal (+1000) > Core (+500) > Extended (+0)
  const layerBoost = layer === 'personal' ? 1000 : layer === 'core' ? 500 : 0;
  const primaryRef = lex.sourceRefs?.[0];

  const effectiveVi = overlay?.meaningVi?.trim() || viFromPack;

  return {
    id: overlay ? `personal::${overlay.wordId}` : lex.lexemeId,
    lexemeId: lex.lexemeId,
    lemmaDisplay: lex.lemmaDisplay,
    lemmaNfc: lex.lemmaNfc,
    pos: overlay?.pos || lex.pos,
    article: overlay?.article ?? inferArticle(lex),
    ipa: lex.ipa ?? [],
    layer,
    matchKind: overlay && matchKind !== 'form' ? 'personal' : matchKind,
    score: baseScore + layerBoost,
    matchedForm,
    meaningVi: effectiveVi,
    meaningEn: enFromPack,
    meaningDe: deFromPack,
    missingViLabel: !effectiveVi,
    senses: lex.senses ?? [],
    sourceId: overlay ? `Personal + ${lex.sourceId}` : lex.sourceId,
    attribution: primaryRef?.attribution ?? `${lex.sourceId} (${lex.licenseGroup})`,
    license: primaryRef?.license ?? lex.licenseGroup,
    reviewStatus: overlay ? 'Personal' : lex.reviewStatus || 'Imported',
    personalOverlay: overlay,
  };
}

function customWordOnlyToView(cw: CustomWordRecord, score: number): DictionaryEntryView {
  return {
    id: `personal::${cw.wordId}`,
    lexemeId: cw.linkedLexemeId ?? undefined,
    lemmaDisplay: cw.lemmaNfc,
    lemmaNfc: cw.lemmaNfc,
    pos: cw.pos || 'custom',
    article: cw.article ?? null,
    ipa: [],
    layer: 'personal',
    matchKind: 'personal',
    score: 1000 + score,
    meaningVi: cw.meaningVi,
    meaningEn: null,
    meaningDe: null,
    missingViLabel: !cw.meaningVi.trim(),
    senses: [],
    sourceId: 'Personal',
    attribution: 'Từ cá nhân do người dùng tự thêm (chỉ lưu trong tài khoản của bạn)',
    license: 'Personal',
    reviewStatus: 'Personal',
    personalOverlay: cw,
  };
}

export async function searchDictionary(options: {
  query: string;
  direction: DictionaryDirection;
  uid?: string | null;
  limit?: number;
  db?: PublicDictionaryDatabase;
}): Promise<DictionarySearchResponse> {
  const start = performance.now();
  const db = options.db ?? getPublicDictionaryDb();
  const limit = Math.min(Math.max(options.limit ?? 30, 1), 60);
  const packs = await db.packs.toArray();
  const wikiPack = packs.find((p) => p.packId === 'cc-by-sa-wiktionary');
  const tatoebaPack = packs.find((p) => p.packId === 'cc-by-tatoeba');

  const totalLexemes = wikiPack?.recordCounts.lexemes ?? 0;
  const totalForms = wikiPack?.recordCounts.forms ?? 0;
  const totalSentences = tatoebaPack?.recordCounts.sentencePairs ?? 0;

  // Load UID-scoped personal customWords (isolated per UID; never stored in DeutschQuest_Public)
  const effectiveUid = options.uid || 'guest-local';
  const personalWords = await getUserOfflineDb(effectiveUid).customWords.toArray();
  const overlayByLexemeId = new Map<string, CustomWordRecord>();
  for (const cw of personalWords) {
    if (cw.linkedLexemeId) overlayByLexemeId.set(cw.linkedLexemeId, cw);
  }

  const qNfc = normalizeQueryNfc(options.query);
  const qLower = qNfc.toLocaleLowerCase('de-DE');
  const qFold = foldGermanUmlauts(qNfc);

  // Empty query -> return personal words first + top sample lexemes from installed pack
  if (!qNfc) {
    const views: DictionaryEntryView[] = [];
    for (const cw of personalWords.slice(0, 10)) {
      if (!cw.linkedLexemeId) {
        views.push(customWordOnlyToView(cw, 90));
      }
    }
    if (wikiPack) {
      const sample = await db.lexemes
        .where('packVersion')
        .equals(wikiPack.activePackVersion)
        .limit(limit)
        .toArray();
      for (const lex of sample) {
        views.push(toEntryView(lex, 'prefix', 40, overlayByLexemeId.get(lex.lexemeId)));
      }
    }
    views.sort((a, b) => b.score - a.score || a.lemmaNfc.localeCompare(b.lemmaNfc, 'de'));
    return {
      results: views.slice(0, limit),
      elapsedMs: Math.round((performance.now() - start) * 100) / 100,
      packInstalled: Boolean(wikiPack),
      packs,
      totalLexemes,
      totalForms,
      totalSentences,
    };
  }

  const candidateMap = new Map<string, { lexemeId: string; matchKind: MatchKind; score: number; form?: PackFormRef }>();
  const addCandidate = (lexemeId: string, matchKind: MatchKind, score: number, form?: PackFormRef) => {
    const existing = candidateMap.get(lexemeId);
    if (!existing || score > existing.score) {
      candidateMap.set(lexemeId, { lexemeId, matchKind, score, form });
    }
  };

  if (wikiPack) {
    const pv = wikiPack.activePackVersion;

    if (options.direction === 'VI-DE') {
      // Vietnamese reverse gloss lookup
      const tokens = qLower.split(/[\s,.;:!?()]+/).filter((t) => t.length >= 2).slice(0, 5);
      const tokenHits = new Map<string, number>();

      for (const tok of tokens) {
        const exactBucket = await db.viReverseIndex.get(`${pv}::${tok}`);
        if (exactBucket) {
          for (const id of exactBucket.lexemeIds) {
            tokenHits.set(id, (tokenHits.get(id) ?? 0) + 2);
          }
        }
        // Prefix scan on vi-reverse keys for partial Vietnamese typing
        const prefixBuckets = await db.viReverseIndex
          .where('[packVersion+key]')
          .between([pv, tok], [pv, `${tok}\uffff`])
          .limit(25)
          .toArray();
        for (const b of prefixBuckets) {
          for (const id of b.lexemeIds) {
            tokenHits.set(id, (tokenHits.get(id) ?? 0) + 1);
          }
        }
      }

      for (const [id, hitScore] of tokenHits.entries()) {
        addCandidate(id, 'vi_reverse', 70 + Math.min(hitScore * 5, 25));
      }
    } else {
      // DE-VI & DE-EN: Exact NFC > Exact Casefold > Form > Prefix > Umlaut Transliteration > Bounded Fuzzy
      const exactCase = await db.exactIndex.get(`${pv}::${qLower}`);
      if (exactCase) {
        for (const id of exactCase.lexemeIds) {
          addCandidate(id, 'exact_casefold', 100);
        }
      }

      // Form index (exact form key + umlaut-folded form key)
      const formBucket = await db.formIndex.get(`${pv}::${qLower}`);
      if (formBucket) {
        for (const f of formBucket.entries.slice(0, 20)) {
          addCandidate(f.lexemeId, 'form', 92 - Math.min(f.rank, 10), f);
        }
      }
      if (qFold !== qLower) {
        const foldFormBucket = await db.formIndex.get(`${pv}::${qFold}`);
        if (foldFormBucket) {
          for (const f of foldFormBucket.entries.slice(0, 15)) {
            addCandidate(f.lexemeId, 'form', 82 - Math.min(f.rank, 10), f);
          }
        }
      }

      // Prefix index (uses 1..3 char prefix bucket then filters by casefold prefix)
      const pKey = qLower.slice(0, Math.min(3, qLower.length));
      const pBucket = await db.prefixIndex.get(`${pv}::${pKey}`);
      if (pBucket) {
        for (const id of pBucket.lexemeIds.slice(0, 80)) {
          addCandidate(id, 'prefix', 65);
        }
      }

      // Secondary umlaut transliteration match (ae/oe/ue/ss -> searchUmlautFold)
      if (candidateMap.size < limit) {
        const foldMatches = await db.lexemes
          .where('[packVersion+searchUmlautFold]')
          .between([pv, qFold], [pv, `${qFold}\uffff`])
          .limit(30)
          .toArray();
        for (const lex of foldMatches) {
          const isExactFold = lex.searchUmlautFold === qFold;
          addCandidate(lex.lexemeId, 'umlaut_translit', isExactFold ? 78 : 55);
        }
      }

      // Bounded fuzzy fallback (Levenshtein <= 2) ONLY when direct matches are scarce & query >= 3 chars
      if (candidateMap.size < 8 && qLower.length >= 3) {
        const firstChar = qLower.slice(0, 1);
        const pool = await db.lexemes
          .where('[packVersion+searchCasefold]')
          .between([pv, firstChar], [pv, `${firstChar}\uffff`])
          .limit(250)
          .toArray();
        for (const lex of pool) {
          const d = boundedLevenshtein(qLower, lex.searchCasefold, 2);
          if (d <= 2) {
            addCandidate(lex.lexemeId, 'fuzzy', 45 - d * 10);
          }
        }
      }
    }
  }

  // Hydrate candidate lexemes from DeutschQuest_Public
  const results: DictionaryEntryView[] = [];
  const seenPersonalWordIds = new Set<string>();

  if (wikiPack && candidateMap.size > 0) {
    const pv = wikiPack.activePackVersion;
    const keys = Array.from(candidateMap.keys()).map((id) => `${pv}::${id}`);
    const hydrated = await db.lexemes.bulkGet(keys);

    for (const lex of hydrated) {
      if (!lex) continue;
      const cand = candidateMap.get(lex.lexemeId)!;
      let score = cand.score;
      let matchKind = cand.matchKind;

      // Exact NFC + exact case/umlaut match outranks casefold-only (Maße > Masse!)
      if (lex.lemmaNfc === qNfc) {
        matchKind = 'exact_nfc';
        score = 120;
      } else if (lex.searchCasefold === qLower) {
        matchKind = 'exact_casefold';
        score = Math.max(score, 105);
      } else if (cand.matchKind === 'prefix' && !lex.searchCasefold.startsWith(qLower) && !lex.searchUmlautFold.startsWith(qFold)) {
        // Filter out non-matching prefix bucket entries
        continue;
      }

      // Boost entries that have glosses in requested direction
      if (options.direction === 'DE-VI' && extractGlossByLang(lex, 'vi')) score += 8;
      if (options.direction === 'DE-EN' && extractGlossByLang(lex, 'en')) score += 8;

      const overlay = overlayByLexemeId.get(lex.lexemeId);
      if (overlay) seenPersonalWordIds.add(overlay.wordId);
      results.push(toEntryView(lex, matchKind, score, overlay, cand.form));
    }
  }

  // Layer 1 Personal standalone / matching customWords (always win precedence)
  for (const cw of personalWords) {
    if (seenPersonalWordIds.has(cw.wordId)) continue;
    const matchesDe =
      cw.lemmaNfc === qNfc ||
      cw.searchCasefold.includes(qLower) ||
      foldGermanUmlauts(cw.lemmaNfc).includes(qFold);
    const matchesVi = cw.meaningVi.toLocaleLowerCase('vi-VN').includes(qLower);

    if ((options.direction === 'VI-DE' && (matchesVi || matchesDe)) || (options.direction !== 'VI-DE' && (matchesDe || matchesVi))) {
      const exactBoost = cw.lemmaNfc === qNfc ? 120 : cw.searchCasefold === qLower ? 105 : 80;
      results.push(customWordOnlyToView(cw, exactBoost));
    }
  }

  results.sort((a, b) => b.score - a.score || a.lemmaNfc.localeCompare(b.lemmaNfc, 'de'));

  return {
    results: results.slice(0, limit),
    elapsedMs: Math.round((performance.now() - start) * 100) / 100,
    packInstalled: Boolean(wikiPack),
    packs,
    totalLexemes,
    totalForms,
    totalSentences,
  };
}

export async function getFormsForLexeme(
  lexemeId: string,
  db: PublicDictionaryDatabase = getPublicDictionaryDb(),
): Promise<PackFormRef[]> {
  const wikiPack = await db.packs.get('cc-by-sa-wiktionary');
  if (!wikiPack) return [];
  const allFormBuckets = await db.formIndex.where('packVersion').equals(wikiPack.activePackVersion).toArray();
  const collected: PackFormRef[] = [];
  for (const b of allFormBuckets) {
    for (const entry of b.entries) {
      if (entry.lexemeId === lexemeId) {
        collected.push(entry);
      }
    }
  }
  return collected.sort((a, b) => a.rank - b.rank || a.formNfc.localeCompare(b.formNfc, 'de')).slice(0, 24);
}

export async function findTatoebaExamples(
  lemmaNfc: string,
  limit = 4,
  db: PublicDictionaryDatabase = getPublicDictionaryDb(),
): Promise<PackSentencePair[]> {
  const tatoebaPack = await db.packs.get('cc-by-tatoeba');
  if (!tatoebaPack) return [];
  const needle = lemmaNfc.normalize('NFC').trim().toLocaleLowerCase('de-DE');
  if (needle.length < 2) return [];

  const all = await db.sentences.where('packVersion').equals(tatoebaPack.activePackVersion).toArray();
  const matches: PackSentencePair[] = [];
  for (const pair of all) {
    if (pair.deText.toLocaleLowerCase('de-DE').includes(needle)) {
      matches.push(pair);
      if (matches.length >= limit) break;
    }
  }
  return matches;
}
