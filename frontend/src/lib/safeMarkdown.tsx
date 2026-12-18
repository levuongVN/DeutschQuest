/* eslint-disable react-refresh/only-export-components */
import React from 'react';

const ALLOWED_SCHEMES = ['https:', 'http:', 'mailto:'];

const DANGEROUS_PATTERNS = [
  /<\s*(script|iframe|object|embed|svg|style)\b/i,
  /on[a-z]+\s*=/i,
  /javascript\s*:/i,
  /vbscript\s*:/i,
  /data\s*:\s*text\/html/i,
];

export function containsDangerousMarkup(input: string): boolean {
  if (!input) return false;
  return DANGEROUS_PATTERNS.some((re) => re.test(input));
}

export function sanitizeLinkHref(rawHref: string): string | null {
  const trimmed = rawHref.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (ALLOWED_SCHEMES.includes(parsed.protocol.toLowerCase())) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Matches: [label](url) | `code` | **bold** | *italic*
  const tokenRegex = /(\[([^\]]+)\]\(([^)]+)\)|`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    if (match[2] !== undefined && match[3] !== undefined) {
      const safeHref = sanitizeLinkHref(match[3]);
      if (safeHref) {
        const isExternal = /^https?:/i.test(safeHref);
        nodes.push(
          <a
            key={`${keyPrefix}-a-${idx++}`}
            href={safeHref}
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noopener noreferrer' : undefined}
            className="font-semibold text-[var(--brand-secondary-ink)] underline hover:opacity-80"
          >
            {match[2]}
          </a>,
        );
      } else {
        nodes.push(
          <span
            key={`${keyPrefix}-blocked-${idx++}`}
            className="rounded bg-[var(--brand-error-soft)] px-1 text-xs text-[var(--brand-error)]"
            title="Liên kết không hợp lệ đã bị chặn"
          >
            [liên kết bị chặn: {match[2]}]
          </span>,
        );
      }
    } else if (match[4] !== undefined) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${idx++}`}
          className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-xs font-mono text-[var(--text-primary)]"
        >
          {match[4]}
        </code>,
      );
    } else if (match[5] !== undefined) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${idx++}`} className="font-bold text-[var(--text-primary)]">
          {match[5]}
        </strong>,
      );
    } else if (match[6] !== undefined) {
      nodes.push(
        <em key={`${keyPrefix}-i-${idx++}`} className="italic">
          {match[6]}
        </em>,
      );
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  return /^\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?$/.test(trimmed);
}

/**
 * Pure React Safe Markdown Renderer:
 * - Zero dangerouslySetInnerHTML: all raw HTML tags (<script>, <img onerror>, <iframe>...) render strictly as escaped text.
 * - Supports headings (#/##/###), bullet/ordered lists, blockquotes, Markdown tables, bold/italic/code, and allowlisted links.
 */
export const SafeMarkdown: React.FC<{ content: string; className?: string }> = ({ content, className }) => {
  const lines = (content || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Markdown Table
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1] ?? '')) {
      const headers = parseTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && (lines[i] ?? '').trim().includes('|')) {
        rows.push(parseTableRow(lines[i] ?? ''));
        i++;
      }
      blocks.push(
        <div key={`tbl-${blockKey++}`} className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] my-2">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="bg-[var(--bg-subtle)] text-[var(--text-primary)]">
              <tr>
                {headers.map((h, hIdx) => (
                  <th key={hIdx} className="px-3 py-2 font-bold whitespace-nowrap">
                    {renderInline(h, `th-${blockKey}-${hIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {rows.map((r, rIdx) => (
                <tr key={rIdx} className="bg-[var(--bg-surface)]">
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 text-[var(--text-secondary)]">
                      {renderInline(r[cIdx] ?? '', `td-${blockKey}-${rIdx}-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1]!.length;
      const text = headingMatch[2]!;
      const cls =
        level === 1
          ? 'text-lg font-bold text-[var(--text-primary)] mt-3'
          : level === 2
            ? 'text-base font-bold text-[var(--text-primary)] mt-2.5'
            : 'text-sm font-bold text-[var(--text-primary)] mt-2';
      blocks.push(
        <div key={`h-${blockKey++}`} className={cls} role="heading" aria-level={level + 2}>
          {renderInline(text, `h-${blockKey}`)}
        </div>,
      );
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && (lines[i] ?? '').trim().startsWith('> ')) {
        quoteLines.push((lines[i] ?? '').trim().slice(2));
        i++;
      }
      blocks.push(
        <blockquote
          key={`q-${blockKey++}`}
          className="border-l-4 border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]/35 px-3.5 py-2 text-sm text-[var(--text-secondary)] rounded-r-lg"
        >
          {renderInline(quoteLines.join(' '), `q-${blockKey}`)}
        </blockquote>,
      );
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test((lines[i] ?? '').trim())) {
        items.push((lines[i] ?? '').trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${blockKey++}`} className="list-disc pl-5 space-y-1 text-sm text-[var(--text-secondary)]">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, `li-${blockKey}-${idx}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // Paragraph
    blocks.push(
      <p key={`p-${blockKey++}`} className="text-sm text-[var(--text-secondary)] leading-relaxed">
        {renderInline(trimmed, `p-${blockKey}`)}
      </p>,
    );
    i++;
  }

  return <div className={className ?? 'space-y-2'}>{blocks}</div>;
};
