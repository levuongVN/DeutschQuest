import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  Download,
  Layers,
  NotebookPen,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui/Primitives';
import { useAuthSyncStore } from '@/store/useAuthSyncStore';
import { getUserOfflineDb, type NotebookEntryRecord } from '@/lib/offlineDb';
import { convertNoteToFlashcardDraft } from '@/lib/contentService';
import { containsDangerousMarkup, SafeMarkdown } from '@/lib/safeMarkdown';
import { findKapitelLabel, OFFICIAL_CURRICULUM_CATALOG } from '@/lib/curriculumCatalog';

const ALL_KAPITEL_OPTIONS = OFFICIAL_CURRICULUM_CATALOG.flatMap((ed) =>
  ed.volumes.flatMap((v) =>
    v.kapitels.map((k) => ({
      id: k.kapitelId,
      label: `${v.label} · Kapitel ${k.number}`,
    })),
  ),
);

export const NotebookPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const linkedGrammarParam = searchParams.get('grammar') ?? '';

  const { profile } = useAuthSyncStore();
  const effectiveUid = profile?.uid ?? 'guest-local';

  const [entries, setEntries] = useState<NotebookEntryRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [kapitelFilter, setKapitelFilter] = useState('ALL');
  const [tagFilter, setTagFilter] = useState('ALL');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [dateIso, setDateIso] = useState(() => new Date().toISOString().slice(0, 10));
  const [kapitelId, setKapitelId] = useState('a1-1-kapitel-1');
  const [markdownBody, setMarkdownBody] = useState('');
  const [teacherExampleDe, setTeacherExampleDe] = useState('');
  const [teacherExampleVi, setTeacherExampleVi] = useState('');
  const [tagsRaw, setTagsRaw] = useState('lớp học, A1');
  const linkedGrammarIds = useMemo(
    () => (linkedGrammarParam ? [linkedGrammarParam] : []),
    [linkedGrammarParam],
  );

  // Convert-to-flashcard modal/inline form
  const [convertingNote, setConvertingNote] = useState<NotebookEntryRecord | null>(null);
  const [cardLemma, setCardLemma] = useState('');
  const [cardMeaning, setCardMeaning] = useState('');
  const [cardArticle, setCardArticle] = useState<'' | 'der' | 'die' | 'das'>('');
  const [cardPos, setCardPos] = useState<'noun' | 'verb' | 'adj' | 'phrase'>('phrase');

  // Import JSON
  const [importText, setImportText] = useState('');

  const reloadEntries = async () => {
    const db = getUserOfflineDb(effectiveUid);
    const list = await db.notebookEntries.orderBy('updatedAtUtc').reverse().toArray();
    setEntries(list);
  };

  useEffect(() => {
    void reloadEntries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveUid]);

  const allTags = useMemo(() => {
    const s = new Set<string>(['ALL']);
    entries.forEach((e) => e.tags.forEach((t) => s.add(t)));
    return Array.from(s);
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((e) => {
      if (kapitelFilter !== 'ALL' && e.kapitelId !== kapitelFilter) return false;
      if (tagFilter !== 'ALL' && !e.tags.includes(tagFilter)) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.markdownBody.toLowerCase().includes(q) ||
        (e.teacherExampleDe ?? '').toLowerCase().includes(q) ||
        e.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [entries, kapitelFilter, tagFilter, searchQuery]);

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNotice(null);
    if (!title.trim()) {
      setErrorMsg('Vui lòng nhập tiêu đề ghi chú.');
      return;
    }
    if (containsDangerousMarkup(markdownBody) || containsDangerousMarkup(title)) {
      setErrorMsg('Phát hiện mã HTML/script hoặc liên kết không an toàn (XSS) — đã chặn lưu.');
      return;
    }

    const db = getUserOfflineDb(effectiveUid);
    const nowIso = new Date().toISOString();
    const tags = tagsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const record: NotebookEntryRecord = {
      noteId: editingId ?? `note-${crypto.randomUUID().slice(0, 10)}`,
      title: title.trim(),
      dateIso,
      kapitelId,
      markdownBody,
      teacherExampleDe: teacherExampleDe.trim() || undefined,
      teacherExampleVi: teacherExampleVi.trim() || undefined,
      tags,
      linkedWordIds: [],
      linkedGrammarIds,
      updatedAtUtc: nowIso,
    };

    await db.notebookEntries.put(record);
    setEditingId(null);
    setTitle('');
    setMarkdownBody('');
    setTeacherExampleDe('');
    setTeacherExampleVi('');
    setNotice(`Đã lưu ghi chú "${record.title}" vào IndexedDB cá nhân.`);
    await reloadEntries();
  };

  const handleDeleteNote = async (noteId: string) => {
    const db = getUserOfflineDb(effectiveUid);
    await db.notebookEntries.delete(noteId);
    setNotice('Đã xóa ghi chú khỏi Sổ tay cá nhân.');
    await reloadEntries();
  };

  const handleConvertToFlashcard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertingNote || !cardLemma.trim() || !cardMeaning.trim()) return;
    const created = await convertNoteToFlashcardDraft(
      effectiveUid,
      convertingNote,
      cardLemma,
      cardMeaning,
      cardArticle,
      cardPos,
    );
    setNotice(`Đã chuyển thành thẻ Flashcard cá nhân: "${created.lemmaNfc}" — có thể học ngay tại /flashcards!`);
    setConvertingNote(null);
    setCardLemma('');
    setCardMeaning('');
    await reloadEntries();
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `deutschquest-notebook-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async () => {
    setErrorMsg(null);
    setNotice(null);
    try {
      const parsed = JSON.parse(importText);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      const db = getUserOfflineDb(effectiveUid);
      let imported = 0;
      let rejected = 0;

      for (const item of arr) {
        if (!item || typeof item !== 'object' || !item.title || containsDangerousMarkup(String(item.markdownBody ?? ''))) {
          rejected++;
          continue;
        }
        await db.notebookEntries.put({
          noteId: String(item.noteId ?? `note-imp-${crypto.randomUUID().slice(0, 8)}`),
          title: String(item.title).trim(),
          dateIso: String(item.dateIso ?? new Date().toISOString().slice(0, 10)),
          kapitelId: String(item.kapitelId ?? 'a1-1-kapitel-1'),
          markdownBody: String(item.markdownBody ?? ''),
          teacherExampleDe: item.teacherExampleDe ? String(item.teacherExampleDe) : undefined,
          teacherExampleVi: item.teacherExampleVi ? String(item.teacherExampleVi) : undefined,
          tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
          linkedWordIds: Array.isArray(item.linkedWordIds) ? item.linkedWordIds.map(String) : [],
          linkedGrammarIds: Array.isArray(item.linkedGrammarIds) ? item.linkedGrammarIds.map(String) : [],
          updatedAtUtc: new Date().toISOString(),
        });
        imported++;
      }

      setNotice(`Nhập sổ tay hoàn tất: ${imported} hợp lệ, ${rejected} bị từ chối.`);
      setImportText('');
      await reloadEntries();
    } catch {
      setErrorMsg('JSON sổ tay không hợp lệ, không thể nhập.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <Badge tone="blue" className="mb-1.5">Sổ tay học tập cá nhân · Safe Markdown</Badge>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Sổ tay cá nhân (Notebook)
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Ghi chép theo ngày, Kapitel, bảng Markdown và chuyển nhanh ví dụ của giáo viên thành thẻ Flashcard.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={handleExportJson} disabled={entries.length === 0}>
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Xuất JSON ({entries.length})</span>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/flashcards">
              <Layers className="h-4 w-4" aria-hidden="true" />
              <span>Mở Thẻ từ vựng</span>
            </Link>
          </Button>
        </div>
      </div>

      {notice && (
        <div role="status" className="rounded-xl border border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)] px-4 py-2.5 text-sm font-medium text-[var(--brand-primary-ink)]">
          {notice}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="rounded-xl border border-[var(--brand-error)]/40 bg-[var(--brand-error-soft)] px-4 py-2.5 text-sm font-medium text-[var(--brand-error)]">
          {errorMsg}
        </div>
      )}

      {/* Split Editor + Live Safe Markdown Preview */}
      <form onSubmit={(e) => void handleSaveNote(e)} className="dq-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
            <NotebookPen className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
            <span>{editingId ? 'Chỉnh sửa ghi chú' : 'Tạo ghi chú mới'}</span>
          </h2>
          {editingId && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setEditingId(null)}>
              Hủy sửa
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tiêu đề ghi chú (vd: Phân biệt kennen vs wissen)"
            aria-label="Tiêu đề ghi chú"
            data-testid="note-title-input"
            className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
          />
          <input
            type="date"
            value={dateIso}
            onChange={(e) => setDateIso(e.target.value)}
            aria-label="Ngày học"
            className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
          />
          <select
            value={kapitelId}
            onChange={(e) => setKapitelId(e.target.value)}
            aria-label="Chọn Kapitel"
            className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
          >
            {ALL_KAPITEL_OPTIONS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="note-md" className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
              Nội dung Markdown (hỗ trợ bảng `| A | B |`, chống XSS)
            </label>
            <textarea
              id="note-md"
              rows={6}
              value={markdownBody}
              onChange={(e) => setMarkdownBody(e.target.value)}
              placeholder={'| Động từ | Dùng khi |\n|---|---|\n| kennen | Biết người/nơi chốn |\n| wissen | Biết sự thật |'}
              data-testid="note-markdown-input"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-sm font-mono text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Xem trước an toàn (Live Preview)</span>
            </div>
            <div
              data-testid="note-markdown-preview"
              className="min-h-[154px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
            >
              {markdownBody.trim() ? (
                <SafeMarkdown content={markdownBody} />
              ) : (
                <p className="text-xs text-[var(--text-muted)]">Nội dung xem trước sẽ hiển thị tại đây...</p>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            value={teacherExampleDe}
            onChange={(e) => setTeacherExampleDe(e.target.value)}
            placeholder="Ví dụ giáo viên (tiếng Đức)"
            aria-label="Ví dụ tiếng Đức"
            data-testid="note-example-de"
            className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
          />
          <input
            type="text"
            value={teacherExampleVi}
            onChange={(e) => setTeacherExampleVi(e.target.value)}
            placeholder="Nghĩa tiếng Việt"
            aria-label="Nghĩa tiếng Việt"
            data-testid="note-example-vi"
            className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
          />
          <input
            type="text"
            value={tagsRaw}
            onChange={(e) => setTagsRaw(e.target.value)}
            placeholder="Thẻ cách nhau dấu phẩy (vd: A1, động từ)"
            aria-label="Thẻ phân loại"
            className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          {linkedGrammarIds.length > 0 ? (
            <div className="text-xs text-[var(--text-muted)]">
              Liên kết ngữ pháp: <strong>{linkedGrammarIds.join(', ')}</strong>
            </div>
          ) : (
            <span />
          )}
          <Button type="submit" size="sm" data-testid="note-save-btn">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{editingId ? 'Cập nhật ghi chú' : 'Lưu vào Sổ tay'}</span>
          </Button>
        </div>
      </form>

      {/* Convert Note -> Flashcard Draft Drawer/Box */}
      {convertingNote && (
        <form
          onSubmit={(e) => void handleConvertToFlashcard(e)}
          data-testid="convert-flashcard-form"
          className="dq-card border-[var(--brand-primary)] p-5 space-y-3 bg-[var(--brand-primary-soft)]/25"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              Chuyển ghi chú &ldquo;{convertingNote.title}&rdquo; thành bản nháp Flashcard cá nhân
            </h3>
            <Button type="button" variant="ghost" size="sm" onClick={() => setConvertingNote(null)}>
              Đóng
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <select
              value={cardPos}
              onChange={(e) => setCardPos(e.target.value as 'noun' | 'verb' | 'adj' | 'phrase')}
              aria-label="Từ loại"
              className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
            >
              <option value="phrase">Cụm từ</option>
              <option value="noun">Danh từ</option>
              <option value="verb">Động từ</option>
              <option value="adj">Tính từ</option>
            </select>
            {cardPos === 'noun' && (
              <select
                value={cardArticle}
                onChange={(e) => setCardArticle(e.target.value as '' | 'der' | 'die' | 'das')}
                aria-label="Mạo từ"
                className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
              >
                <option value="">Không mạo từ</option>
                <option value="der">der</option>
                <option value="die">die</option>
                <option value="das">das</option>
              </select>
            )}
            <input
              type="text"
              value={cardLemma}
              onChange={(e) => setCardLemma(e.target.value)}
              placeholder="Từ / cụm tiếng Đức"
              data-testid="convert-lemma-input"
              className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
              required
            />
            <input
              type="text"
              value={cardMeaning}
              onChange={(e) => setCardMeaning(e.target.value)}
              placeholder="Nghĩa tiếng Việt"
              data-testid="convert-meaning-input"
              className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
              required
            />
          </div>
          <Button type="submit" size="sm" data-testid="convert-submit-btn">
            Tạo thẻ Flashcard cá nhân
          </Button>
        </form>
      )}

      {/* Search & Filter Entries */}
      <div className="dq-card p-3.5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm trong sổ tay..."
            aria-label="Tìm trong sổ tay"
            className="w-full min-h-[38px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={kapitelFilter}
          onChange={(e) => setKapitelFilter(e.target.value)}
          aria-label="Lọc theo Kapitel"
          className="min-h-[38px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold"
        >
          <option value="ALL">Mọi Kapitel</option>
          {ALL_KAPITEL_OPTIONS.map((k) => (
            <option key={k.id} value={k.id}>
              {k.label}
            </option>
          ))}
        </select>
        <select
          value={tagFilter}
          onChange={(e) => setTagFilter(e.target.value)}
          aria-label="Lọc theo thẻ"
          className="min-h-[38px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold"
        >
          {allTags.map((t) => (
            <option key={t} value={t}>
              {t === 'ALL' ? 'Mọi thẻ (Tag)' : `#${t}`}
            </option>
          ))}
        </select>
      </div>

      {/* Entries List */}
      <div className="space-y-3" data-testid="notebook-list">
        {filteredEntries.length === 0 ? (
          <div className="dq-card p-6 text-center text-sm text-[var(--text-secondary)]">
            Chưa có ghi chú nào. Hãy thêm ghi chú đầu tiên ở khung phía trên!
          </div>
        ) : (
          filteredEntries.map((note) => (
            <article key={note.noteId} className="dq-card p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-[var(--text-primary)]">{note.title}</h3>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      {note.dateIso}
                    </span>
                    <span>· {findKapitelLabel(note.kapitelId)}</span>
                    {note.tags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-0.5 rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]"
                      >
                        <Tag className="h-3 w-3" aria-hidden="true" />
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    data-testid={`convert-note-${note.noteId}`}
                    onClick={() => {
                      setConvertingNote(note);
                      setCardLemma(note.teacherExampleDe ?? note.title);
                      setCardMeaning(note.teacherExampleVi ?? '');
                    }}
                  >
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{note.convertedWordId ? 'Đã tạo thẻ' : '→ Flashcard'}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleDeleteNote(note.noteId)}
                    aria-label={`Xóa ghi chú ${note.title}`}
                  >
                    <Trash2 className="h-4 w-4 text-[var(--brand-error)]" aria-hidden="true" />
                  </Button>
                </div>
              </div>

              {note.markdownBody && <SafeMarkdown content={note.markdownBody} />}

              {note.teacherExampleDe && (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-sm">
                  <div className="font-bold text-[var(--text-primary)]" lang="de">{note.teacherExampleDe}</div>
                  {note.teacherExampleVi && (
                    <div className="text-xs text-[var(--text-secondary)] mt-0.5">{note.teacherExampleVi}</div>
                  )}
                </div>
              )}
            </article>
          ))
        )}
      </div>

      {/* JSON Import */}
      <details className="dq-card p-4">
        <summary className="cursor-pointer text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
          <Upload className="h-4 w-4" aria-hidden="true" />
          <span>Nhập Sổ tay từ JSON (kiểm tra XSS từng dòng)</span>
        </summary>
        <div className="mt-3 space-y-2.5">
          <textarea
            rows={4}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder='[{"title":"Ghi chú mẫu","markdownBody":"- Mục 1","tags":["A1"]}]'
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs font-mono"
          />
          <Button type="button" size="sm" variant="secondary" onClick={() => void handleImportJson()} disabled={!importText.trim()}>
            Nhập JSON
          </Button>
        </div>
      </details>
    </div>
  );
};
