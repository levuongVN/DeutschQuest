import 'fake-indexeddb/auto';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  getPublicDictionaryDb,
  getUserOfflineDb,
  PublicDictionaryDatabase,
  saveCustomWordOfflineAtomic,
} from '@/lib/offlineDb';
import {
  installDefaultAlphaPacks,
  installDictionaryPack,
  PackIntegrityError,
} from '@/lib/dictionaryPackLoader';
import {
  findTatoebaExamples,
  foldGermanUmlauts,
  getFormsForLexeme,
  searchDictionary,
} from '@/lib/dictionarySearch';

const gunzipAsync = promisify(zlib.gunzip);
const PACKS_ROOT = path.resolve(process.cwd(), 'public/packs');

async function localPackFetch(input: RequestInfo | URL): Promise<Response> {
  const urlStr = typeof input === 'string' ? input : input.toString();
  const rel = urlStr.replace(/^\/packs\//, '');
  const fullPath = path.join(PACKS_ROOT, rel);
  const data = await fs.readFile(fullPath);
  return new Response(new Uint8Array(data), { status: 200 });
}

async function nodeGunzipUtf8(bytes: Uint8Array): Promise<string> {
  const out = await gunzipAsync(Buffer.from(bytes));
  return out.toString('utf-8');
}

describe('DeutschQuest Phase 4 — Real Alpha Dictionary Pack Loader, Integrity & 3-Layer Search', () => {
  let sharedPublicDb: PublicDictionaryDatabase;

  beforeAll(async () => {
    sharedPublicDb = new PublicDictionaryDatabase(`DeutschQuest_Public_Shared_${Date.now()}`);
    await sharedPublicDb.open();
    await installDefaultAlphaPacks({
      db: sharedPublicDb,
      fetchFn: localPackFetch as unknown as typeof fetch,
      gunzipFn: nodeGunzipUtf8,
    });
  }, 30_000);

  beforeEach(async () => {
    await getUserOfflineDb('uid-p4-a').delete();
    await getUserOfflineDb('uid-p4-b').delete();
    await getUserOfflineDb('uid-p4-a').open();
    await getUserOfflineDb('uid-p4-b').open();
  });

  it('installs BOTH real v0.1.0-alpha packs (Wiktionary + Tatoeba) with SHA-256 & exact count verification', async () => {
    const installed = await sharedPublicDb.packs.toArray();
    expect(installed).toHaveLength(2);
    const wiki = installed.find((p) => p.packId === 'cc-by-sa-wiktionary')!;
    const tatoeba = installed.find((p) => p.packId === 'cc-by-tatoeba')!;

    expect(wiki.recordCounts.lexemes).toBe(2066);
    expect(wiki.recordCounts.forms).toBe(6081);
    expect(tatoeba.recordCounts.sentencePairs).toBe(470);

    expect(await sharedPublicDb.lexemes.count()).toBe(2066);
    expect(await sharedPublicDb.sentences.count()).toBe(470);
    expect(await sharedPublicDb.formIndex.count()).toBe(4666);
    expect(await sharedPublicDb.viReverseIndex.count()).toBe(1765);
  });

  it('rejects corrupted shard SHA-256 and atomically preserves previous active version (rollback)', async () => {
    const initial = (await sharedPublicDb.packs.get('cc-by-sa-wiktionary'))!;
    const originalActiveVersion = initial.activePackVersion;

    // Simulate a corrupted upgrade where lexemes-0001.json.gz has 1 flipped byte
    const corruptedFetch = async (input: RequestInfo | URL): Promise<Response> => {
      const urlStr = typeof input === 'string' ? input : input.toString();
      const resp = await localPackFetch(urlStr);
      if (urlStr.endsWith('lexemes-0001.json.gz')) {
        const buf = new Uint8Array(await resp.arrayBuffer());
        buf[buf.length - 1] = (buf[buf.length - 1]! ^ 0xff) & 0xff;
        return new Response(buf, { status: 200 });
      }
      return resp;
    };

    await expect(
      installDictionaryPack({
        packId: 'cc-by-sa-wiktionary',
        baseUrl: '/packs/v0.1.0-alpha/cc-by-sa-wiktionary',
        db: sharedPublicDb,
        fetchFn: corruptedFetch as unknown as typeof fetch,
        gunzipFn: nodeGunzipUtf8,
        forceReinstall: true,
      }),
    ).rejects.toThrow(PackIntegrityError);

    // Previous active version and ALL 2,066 lexemes remain intact!
    const afterRollback = await sharedPublicDb.packs.get('cc-by-sa-wiktionary');
    expect(afterRollback?.activePackVersion).toBe(originalActiveVersion);
    expect(await sharedPublicDb.lexemes.count()).toBe(2066);
  }, 20_000);

  it('ranks NFC exact > umlaut transliteration, resolves real form index & VI-DE reverse, and labels missing VI honestly', async () => {
    // 1. Secondary umlaut transliteration: zwoelfjaehriger -> zwölfjähriger
    expect(foldGermanUmlauts('Maße')).toBe('masse');
    const umlautRes = await searchDictionary({
      query: 'zwoelfjaehriger',
      direction: 'DE-VI',
      uid: 'uid-p4-a',
      db: sharedPublicDb,
    });
    expect(umlautRes.results.some((r) => r.lemmaNfc === 'zwölfjähriger')).toBe(true);

    // 2. Exact German entry with EN-only gloss (S1) honestly sets missingViLabel = true
    const enOnly = await searchDictionary({
      query: 'El Salvador',
      direction: 'DE-VI',
      uid: 'uid-p4-a',
      db: sharedPublicDb,
    });
    expect(enOnly.results[0]?.lemmaNfc).toBe('El Salvador');
    expect(enOnly.results[0]?.missingViLabel).toBe(true);
    expect(enOnly.results[0]?.reviewStatus).toBe('Imported');

    // 3. Real form lookup from formIndex (pick a genuine multi-char form key from installed pack)
    const sampleFormBucket = await sharedPublicDb.formIndex
      .filter((b) => b.key.length >= 4 && b.entries.length > 0 && /^[a-zäöüß]+$/.test(b.key))
      .first();
    expect(sampleFormBucket).toBeDefined();
    const formRes = await searchDictionary({
      query: sampleFormBucket!.key,
      direction: 'DE-VI',
      uid: 'uid-p4-a',
      db: sharedPublicDb,
    });
    expect(formRes.results.some((r) => r.lexemeId === sampleFormBucket!.entries[0]!.lexemeId)).toBe(true);

    const formsForParent = await getFormsForLexeme(sampleFormBucket!.entries[0]!.lexemeId, sharedPublicDb);
    expect(formsForParent.length).toBeGreaterThan(0);

    // 4. VI-DE reverse lookup
    const viRes = await searchDictionary({
      query: 'sinh cách',
      direction: 'VI-DE',
      uid: 'uid-p4-a',
      db: sharedPublicDb,
    });
    expect(viRes.results.length).toBeGreaterThan(0);

    // 5. Tatoeba bilingual sentence lookup with attribution
    const tatoebaExamples = await findTatoebaExamples('Freunde', 3, sharedPublicDb);
    expect(tatoebaExamples.length).toBeGreaterThan(0);
    expect(tatoebaExamples[0]?.attribution).toContain('Tatoeba:');
  });

  it('Personal override wins precedence without mutating public pack and stays isolated per UID', async () => {
    const before = await searchDictionary({
      query: 'El Salvador',
      direction: 'DE-VI',
      uid: 'uid-p4-a',
      db: sharedPublicDb,
    });
    const target = before.results[0]!;
    expect(target.missingViLabel).toBe(true);

    // User A adds a personal Vietnamese override (atomic with outbox)
    await saveCustomWordOfflineAtomic('uid-p4-a', {
      wordId: `ov-${target.lexemeId}`,
      linkedLexemeId: target.lexemeId!,
      lemmaNfc: target.lemmaNfc,
      article: null,
      pos: target.pos,
      meaningVi: 'Nước El Salvador (ghi chú cá nhân của User A)',
      notesVi: 'Nhớ viết hoa',
      savedToDeck: true,
    });

    // User A sees Personal layer first with custom meaning
    const afterA = await searchDictionary({
      query: 'El Salvador',
      direction: 'DE-VI',
      uid: 'uid-p4-a',
      db: sharedPublicDb,
    });
    expect(afterA.results[0]?.layer).toBe('personal');
    expect(afterA.results[0]?.meaningVi).toContain('ghi chú cá nhân của User A');
    expect(await getUserOfflineDb('uid-p4-a').outbox.count()).toBe(1);

    // User B sees original unmodified extended pack (zero cross-UID leak, original public pack untouched!)
    const afterB = await searchDictionary({
      query: 'El Salvador',
      direction: 'DE-VI',
      uid: 'uid-p4-b',
      db: sharedPublicDb,
    });
    expect(afterB.results[0]?.layer).toBe('extended');
    expect(afterB.results[0]?.missingViLabel).toBe(true);
    expect(getPublicDictionaryDb()).toBeDefined();
  });
});
