export type Format =
  'bold' | 'italic' | 'h2' | 'h3' | 'link' | 'list' | 'quote' | 'code';

/** Replace `start`-`end` with `text`, then select `selectStart`-`selectEnd`. */
export type Edit = {
  start: number;
  end: number;
  text: string;
  selectStart: number;
  selectEnd: number;
};

const PLACEHOLDER = {
  bold: 'bold text',
  italic: 'italic text',
  code: 'code',
  link: 'link text',
};

function wrap(
  value: string,
  start: number,
  end: number,
  mark: string,
  placeholder: string
): Edit {
  // Markers must touch the words: `**bold **` isn't bold.
  while (start < end && /\s/.test(value[start])) start++;
  while (end > start && /\s/.test(value[end - 1])) end--;
  const selected = value.slice(start, end);

  // Already formatted: take the markers off. A lone `*` must not match `**`.
  const before = value.slice(0, start);
  const after = value.slice(end);
  const outer = (text: string, side: 'start' | 'end') => {
    const run =
      (side === 'end' ? /\*+$|`+$/ : /^\*+|^`+/).exec(text)?.[0] ?? '';
    return run === mark || run === '***';
  };
  if (selected && outer(before, 'end') && outer(after, 'start')) {
    const from = start - mark.length;
    return {
      start: from,
      end: end + mark.length,
      text: selected,
      selectStart: from,
      selectEnd: from + selected.length,
    };
  }

  const inner = selected || placeholder;
  return {
    start,
    end,
    text: `${mark}${inner}${mark}`,
    selectStart: start + mark.length,
    selectEnd: start + mark.length + inner.length,
  };
}

/** Puts `block` on its own, with a blank line either side. */
export function insertBlock(
  value: string,
  start: number,
  end: number,
  block: string
): Edit {
  const before = value.slice(0, start);
  const after = value.slice(end);
  const lead = !before.trim()
    ? ''
    : '\n'.repeat(Math.max(0, 2 - /\n*$/.exec(before)![0].length));
  const trail = !after.trim()
    ? '\n'
    : '\n'.repeat(Math.max(0, 2 - /^\n*/.exec(after)![0].length));
  const caret = start + lead.length + block.length;
  return {
    start,
    end,
    text: lead + block + trail,
    selectStart: caret,
    selectEnd: caret,
  };
}

function prefixLines(
  value: string,
  start: number,
  end: number,
  format: 'h2' | 'h3' | 'list' | 'quote'
): Edit {
  const lineStart = value.lastIndexOf('\n', start - 1) + 1;
  // Ignore a trailing newline so the next line isn't formatted too.
  const last = end > start && value[end - 1] === '\n' ? end - 1 : end;
  const nextBreak = value.indexOf('\n', last);
  const lineEnd = nextBreak === -1 ? value.length : nextBreak;
  const lines = value.slice(lineStart, lineEnd).split('\n');

  const prefix = { h2: '## ', h3: '### ', list: '- ', quote: '> ' }[format];
  const existing = { h2: /^#{1,6}\s+/, h3: /^#{1,6}\s+/, list: /^[-*]\s+/ };
  const pattern = format === 'quote' ? /^>\s?/ : existing[format];
  const filled = lines.filter((line) => line.trim());
  const active =
    filled.length > 0 && filled.every((line) => line.startsWith(prefix));

  const text = lines
    .map((line) => {
      // Blank lines keep a multi-paragraph quote together; elsewhere skip them.
      if (!line.trim() && lines.length > 1 && format !== 'quote') return line;
      const bare = line.replace(pattern, '');
      return active ? bare : (prefix + bare).trimEnd() + (bare ? '' : ' ');
    })
    .join('\n');

  // Without a blank line, the following text would join the list or quote.
  const joins = format === 'list' || format === 'quote';
  const rest = value.slice(lineEnd);
  const gap = !active && joins && /^\n[^\n]/.test(rest) ? '\n' : '';

  const edited = lineStart + text.length;
  return {
    start: lineStart,
    end: lineEnd,
    text: text + gap,
    selectStart: lines.length > 1 ? lineStart : edited,
    selectEnd: edited,
  };
}

export function formatMarkdown(
  value: string,
  start: number,
  end: number,
  format: Format
): Edit {
  const selected = value.slice(start, end);
  switch (format) {
    case 'bold':
      return wrap(value, start, end, '**', PLACEHOLDER.bold);
    case 'italic':
      return wrap(value, start, end, '*', PLACEHOLDER.italic);
    case 'code':
      return selected.trim().includes('\n')
        ? insertBlock(value, start, end, `\`\`\`\n${selected.trim()}\n\`\`\``)
        : wrap(value, start, end, '`', PLACEHOLDER.code);
    case 'link': {
      const label = selected.trim() || PLACEHOLDER.link;
      const url = 'https://';
      const urlStart = start + label.length + 3;
      return {
        start,
        end,
        text: `[${label}](${url})`,
        selectStart: urlStart,
        selectEnd: urlStart + url.length,
      };
    }
    default:
      return prefixLines(value, start, end, format);
  }
}

export function imageMarkdown(url: string, alt: string, caption: string) {
  const clean = (text: string) => text.replace(/\s+/g, ' ').trim();
  const safeAlt = clean(alt).replace(/[\\[\]]/g, '\\$&');
  const safeCaption = clean(caption).replace(/[\\"]/g, '\\$&');
  return `![${safeAlt}](${url}${safeCaption ? ` "${safeCaption}"` : ''})`;
}
