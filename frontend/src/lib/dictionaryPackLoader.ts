import {
  getPublicDictionaryDb,
  type DictionaryPackManifest,
  type PackFormRef,
  type PackLexeme,
  type PackSentencePair,
  type PackShardDescriptor,
  type PublicDictionaryDatabase,
  type PublicPackRecord,
} from '@/lib/offlineDb';

export class PackIntegrityError extends Error {
  readonly code: 'INVALID_MANIFEST' | 'SIZE_MISMATCH' | 'CHECKSUM_MISMATCH' | 'COUNT_MISMATCH' | 'DECOMPRESS_ERROR';

  constructor(
    code: PackIntegrityError['code'],
    message: string,
  ) {
    super(message);
    this.name = 'PackIntegrityError';
    this.code = code;
  }
}

export interface PackInstallProgress {
  packId: string;
  phase: 'manifest' | 'downloading' | 'verifying' | 'importing' | 'activating' | 'done';
  shardIndex: number;
  totalShards: number;
  currentShardId?: string;
  percent: number;
  message: string;
}

export interface StorageQuotaInfo {
  supported: boolean;
  usageBytes: number;
  quotaBytes: number;
  availableBytes: number;
}

export const DEFAULT_ALPHA_PACKS = [
  {
    packId: 'cc-by-sa-wiktionary',
    baseUrl: '/packs/v0.1.0-alpha/cc-by-sa-wiktionary',
    label: 'Wiktionary DE–VI / DE–EN (CC BY-SA 4.0)',
  },
  {
    packId: 'cc-by-tatoeba',
    baseUrl: '/packs/v0.1.0-alpha/cc-by-tatoeba',
    label: 'Tatoeba DE–VI Sentences (CC BY 2.0 FR)',
  },
] as const;

export async function getStorageQuotaInfo(): Promise<StorageQuotaInfo> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return { supported: false, usageBytes: 0, quotaBytes: 0, availableBytes: 0 };
  }
  try {
    const est = await navigator.storage.estimate();
    const usage = est.usage ?? 0;
    const quota = est.quota ?? 0;
    return {
      supported: true,
      usageBytes: usage,
      quotaBytes: quota,
      availableBytes: Math.max(0, quota - usage),
    };
  } catch {
    return { supported: false, usageBytes: 0, quotaBytes: 0, availableBytes: 0 };
  }
}

export async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function decompressGzipUtf8(bytes: Uint8Array): Promise<string> {
  if (typeof DecompressionStream === 'undefined') {
    throw new PackIntegrityError('DECOMPRESS_ERROR', 'Trình duyệt không hỗ trợ DecompressionStream(gzip).');
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const stream = new Blob([copy.buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
  const text = await new Response(stream).text();
  return text;
}

function validateManifestSchema(raw: unknown): DictionaryPackManifest {
  const m = raw as Partial<DictionaryPackManifest> | null;
  if (
    !m ||
    typeof m.schemaVersion !== 'string' ||
    typeof m.datasetVersion !== 'string' ||
    typeof m.licenseGroup !== 'string' ||
    typeof m.canonicalContentSha256 !== 'string' ||
    !Array.isArray(m.shards) ||
    m.shards.length === 0 ||
    !m.recordCounts
  ) {
    throw new PackIntegrityError('INVALID_MANIFEST', 'Manifest gói từ điển thiếu trường bắt buộc hoặc sai định dạng.');
  }
  return m as DictionaryPackManifest;
}

async function cleanupPackVersion(db: PublicDictionaryDatabase, packVersion: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.lexemes, db.exactIndex, db.prefixIndex, db.formIndex, db.viReverseIndex, db.sentences],
    async () => {
      await db.lexemes.where('packVersion').equals(packVersion).delete();
      await db.exactIndex.where('packVersion').equals(packVersion).delete();
      await db.prefixIndex.where('packVersion').equals(packVersion).delete();
      await db.formIndex.where('packVersion').equals(packVersion).delete();
      await db.viReverseIndex.where('packVersion').equals(packVersion).delete();
      await db.sentences.where('packVersion').equals(packVersion).delete();
    },
  );
}

export interface InstallPackOptions {
  packId: string;
  baseUrl: string;
  db?: PublicDictionaryDatabase;
  signal?: AbortSignal;
  onProgress?: (p: PackInstallProgress) => void;
  fetchFn?: typeof fetch;
  gunzipFn?: (bytes: Uint8Array) => Promise<string>;
  forceReinstall?: boolean;
}

/**
 * Downloads, verifies (byte size + SHA-256 + GZip + exact recordCount), stages into a versioned namespace,
 * and atomically activates the dictionary pack in DeutschQuest_Public.
 * If ANY step fails or is cancelled, staging rows are rolled back and any previously active version remains intact.
 */
export async function installDictionaryPack(options: InstallPackOptions): Promise<PublicPackRecord> {
  const db = options.db ?? getPublicDictionaryDb();
  const fetchFn = options.fetchFn ?? fetch;
  const gunzipFn = options.gunzipFn ?? decompressGzipUtf8;
  const baseUrl = options.baseUrl.replace(/\/+$/, '');

  options.onProgress?.({
    packId: options.packId,
    phase: 'manifest',
    shardIndex: 0,
    totalShards: 1,
    percent: 5,
    message: `Đang tải manifest gói ${options.packId}...`,
  });

  const manifestResp = await fetchFn(`${baseUrl}/manifest.json`, { signal: options.signal });
  if (!manifestResp.ok) {
    throw new Error(`Không thể tải manifest (${manifestResp.status}) từ ${baseUrl}/manifest.json`);
  }
  const manifest = validateManifestSchema(await manifestResp.json());

  // Skip if exact same canonical SHA-256 is already installed & active
  const existing = await db.packs.get(options.packId);
  if (
    !options.forceReinstall &&
    existing &&
    existing.canonicalSha256 === manifest.canonicalContentSha256 &&
    existing.datasetVersion === manifest.datasetVersion
  ) {
    options.onProgress?.({
      packId: options.packId,
      phase: 'done',
      shardIndex: manifest.shards.length,
      totalShards: manifest.shards.length,
      percent: 100,
      message: `Gói ${options.packId} (${manifest.datasetVersion}) đã sẵn sàng offline.`,
    });
    return existing;
  }

  const stagingVersion = `${options.packId}@${manifest.datasetVersion}@${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const totalShards = manifest.shards.length;
  let totalCompressed = 0;
  let totalUncompressed = 0;

  try {
    for (let i = 0; i < totalShards; i++) {
      const shard: PackShardDescriptor = manifest.shards[i]!;
      options.signal?.throwIfAborted();

      options.onProgress?.({
        packId: options.packId,
        phase: 'downloading',
        shardIndex: i + 1,
        totalShards,
        currentShardId: shard.id,
        percent: Math.round(10 + ((i + 0.3) / totalShards) * 75),
        message: `Đang tải shard ${i + 1}/${totalShards}: ${shard.id}...`,
      });

      const shardResp = await fetchFn(`${baseUrl}/${shard.path}`, { signal: options.signal });
      if (!shardResp.ok) {
        throw new Error(`Không thể tải shard ${shard.path} (${shardResp.status})`);
      }
      const rawBytes = new Uint8Array(await shardResp.arrayBuffer());
      const isGzipMagic = rawBytes.byteLength >= 2 && rawBytes[0] === 0x1f && rawBytes[1] === 0x8b;
      const serverTransparentlyDecompressed =
        !isGzipMagic &&
        (shardResp.headers?.get('content-encoding')?.toLowerCase().includes('gzip') ?? false);

      let jsonText: string;

      if (serverTransparentlyDecompressed) {
        // Static servers (e.g. Vite preview / CDN) may send `Content-Encoding: gzip` on `.json.gz`,
        // causing browser Fetch API to transparently decompress the payload before JS receives it.
        if (rawBytes.byteLength !== shard.uncompressedBytes) {
          throw new PackIntegrityError(
            'SIZE_MISMATCH',
            `Shard ${shard.id} sai kích thước sau giải nén (kỳ vọng ${shard.uncompressedBytes} B, thực tế ${rawBytes.byteLength} B).`,
          );
        }
        options.onProgress?.({
          packId: options.packId,
          phase: 'verifying',
          shardIndex: i + 1,
          totalShards,
          currentShardId: shard.id,
          percent: Math.round(10 + ((i + 0.6) / totalShards) * 75),
          message: `Đang kiểm kích thước & cấu trúc ${shard.id}...`,
        });
        jsonText = new TextDecoder('utf-8').decode(rawBytes);
      } else {
        if (rawBytes.byteLength !== shard.compressedBytes) {
          throw new PackIntegrityError(
            'SIZE_MISMATCH',
            `Shard ${shard.id} sai kích thước nén (kỳ vọng ${shard.compressedBytes} B, thực tế ${rawBytes.byteLength} B).`,
          );
        }

        options.onProgress?.({
          packId: options.packId,
          phase: 'verifying',
          shardIndex: i + 1,
          totalShards,
          currentShardId: shard.id,
          percent: Math.round(10 + ((i + 0.6) / totalShards) * 75),
          message: `Đang kiểm SHA-256 & giải nén ${shard.id}...`,
        });

        const actualSha = await computeSha256Hex(rawBytes);
        if (actualSha.toLowerCase() !== shard.sha256.toLowerCase()) {
          throw new PackIntegrityError(
            'CHECKSUM_MISMATCH',
            `Shard ${shard.id} sai mã băm SHA-256 — đã hủy nâng cấp và giữ nguyên bản cũ an toàn.`,
          );
        }

        jsonText = await gunzipFn(rawBytes);
      }
      const parsed: unknown = JSON.parse(jsonText);

      options.onProgress?.({
        packId: options.packId,
        phase: 'importing',
        shardIndex: i + 1,
        totalShards,
        currentShardId: shard.id,
        percent: Math.round(10 + ((i + 0.85) / totalShards) * 75),
        message: `Đang nạp ${shard.id} vào IndexedDB staging...`,
      });

      await stageShardData(db, stagingVersion, shard, parsed);
      totalCompressed += shard.compressedBytes;
      totalUncompressed += shard.uncompressedBytes;
    }

    options.onProgress?.({
      packId: options.packId,
      phase: 'activating',
      shardIndex: totalShards,
      totalShards,
      percent: 95,
      message: `Đang kích hoạt nguyên tử gói ${options.packId}...`,
    });

    const record: PublicPackRecord = {
      packId: options.packId,
      datasetVersion: manifest.datasetVersion,
      activePackVersion: stagingVersion,
      licenseGroup: manifest.licenseGroup,
      canonicalSha256: manifest.canonicalContentSha256,
      compressedBytesTotal: totalCompressed,
      uncompressedBytesTotal: totalUncompressed,
      recordCounts: manifest.recordCounts,
      sources: manifest.sources,
      installedAtUtc: new Date().toISOString(),
    };

    // Atomic activation flip: only after ALL shards verified & staged
    await db.transaction('rw', db.packs, async () => {
      await db.packs.put(record);
    });

    // Clean up old superseded version rows ONLY AFTER new version is active
    if (existing && existing.activePackVersion && existing.activePackVersion !== stagingVersion) {
      await cleanupPackVersion(db, existing.activePackVersion);
    }

    options.onProgress?.({
      packId: options.packId,
      phase: 'done',
      shardIndex: totalShards,
      totalShards,
      percent: 100,
      message: `Đã cài đặt gói ${options.packId} (${manifest.datasetVersion}) thành công.`,
    });

    return record;
  } catch (err) {
    // Rollback partial staging rows without touching previously active version!
    try {
      await cleanupPackVersion(db, stagingVersion);
    } catch {
      // Ignore secondary cleanup error during rollback
    }
    throw err;
  }
}

async function stageShardData(
  db: PublicDictionaryDatabase,
  packVersion: string,
  shard: PackShardDescriptor,
  parsed: unknown,
): Promise<void> {
  if (shard.kind === 'lexemes') {
    if (!Array.isArray(parsed)) {
      throw new PackIntegrityError('INVALID_MANIFEST', `Shard ${shard.id} phải là mảng lexemes.`);
    }
    if (parsed.length !== shard.recordCount) {
      throw new PackIntegrityError(
        'COUNT_MISMATCH',
        `Shard ${shard.id} lệch số bản ghi (kỳ vọng ${shard.recordCount}, thực tế ${parsed.length}).`,
      );
    }
    const rows = (parsed as PackLexeme[]).map((item) => ({
      ...item,
      pk: `${packVersion}::${item.lexemeId}`,
      packVersion,
    }));
    await bulkPutChunked(db.lexemes, rows, 400);
    return;
  }

  if (shard.kind === 'sentences') {
    if (!Array.isArray(parsed)) {
      throw new PackIntegrityError('INVALID_MANIFEST', `Shard ${shard.id} phải là mảng câu ví dụ.`);
    }
    if (parsed.length !== shard.recordCount) {
      throw new PackIntegrityError(
        'COUNT_MISMATCH',
        `Shard ${shard.id} lệch số câu (kỳ vọng ${shard.recordCount}, thực tế ${parsed.length}).`,
      );
    }
    const rows = (parsed as PackSentencePair[]).map((s) => ({
      ...s,
      pk: `${packVersion}::${s.pairId}`,
      packVersion,
    }));
    await bulkPutChunked(db.sentences, rows, 400);
    return;
  }

  // Index shards (Record<string, ...>)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new PackIntegrityError('INVALID_MANIFEST', `Index shard ${shard.id} phải là JSON object.`);
  }
  const entries = Object.entries(parsed as Record<string, unknown>);
  if (entries.length !== shard.recordCount) {
    throw new PackIntegrityError(
      'COUNT_MISMATCH',
      `Index ${shard.id} lệch số khóa (kỳ vọng ${shard.recordCount}, thực tế ${entries.length}).`,
    );
  }

  if (shard.id === 'index-form') {
    const rows = entries.map(([key, val]) => ({
      id: `${packVersion}::${key}`,
      packVersion,
      key,
      entries: val as PackFormRef[],
    }));
    await bulkPutChunked(db.formIndex, rows, 500);
  } else if (shard.id === 'index-exact') {
    const rows = entries.map(([key, val]) => ({
      id: `${packVersion}::${key}`,
      packVersion,
      key,
      lexemeIds: val as string[],
    }));
    await bulkPutChunked(db.exactIndex, rows, 500);
  } else if (shard.id === 'index-prefix') {
    const rows = entries.map(([key, val]) => ({
      id: `${packVersion}::${key}`,
      packVersion,
      key,
      lexemeIds: val as string[],
    }));
    await bulkPutChunked(db.prefixIndex, rows, 500);
  } else if (shard.id === 'index-vi-reverse') {
    const rows = entries.map(([key, val]) => ({
      id: `${packVersion}::${key}`,
      packVersion,
      key,
      lexemeIds: val as string[],
    }));
    await bulkPutChunked(db.viReverseIndex, rows, 500);
  }
}

async function bulkPutChunked<T>(
  table: { bulkPut: (items: T[]) => Promise<unknown> },
  items: T[],
  chunkSize: number,
): Promise<void> {
  for (let i = 0; i < items.length; i += chunkSize) {
    await table.bulkPut(items.slice(i, i + chunkSize));
  }
}

export async function installDefaultAlphaPacks(options?: {
  db?: PublicDictionaryDatabase;
  signal?: AbortSignal;
  onProgress?: (p: PackInstallProgress) => void;
  fetchFn?: typeof fetch;
  gunzipFn?: (bytes: Uint8Array) => Promise<string>;
  forceReinstall?: boolean;
}): Promise<PublicPackRecord[]> {
  const installed: PublicPackRecord[] = [];
  for (const pack of DEFAULT_ALPHA_PACKS) {
    const rec = await installDictionaryPack({
      packId: pack.packId,
      baseUrl: pack.baseUrl,
      db: options?.db,
      signal: options?.signal,
      onProgress: options?.onProgress,
      fetchFn: options?.fetchFn,
      gunzipFn: options?.gunzipFn,
      forceReinstall: options?.forceReinstall,
    });
    installed.push(rec);
  }
  return installed;
}
