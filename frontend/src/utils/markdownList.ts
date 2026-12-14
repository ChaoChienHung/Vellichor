export type ListItemKind = 'ul' | 'ol' | 'task';

export interface ParsedListItem {
  indent: number;
  kind: ListItemKind;
  marker?: string;
  checked?: boolean;
  text: string;
}

export interface ListTreeItem {
  kind: ListItemKind;
  marker?: string;
  checked?: boolean;
  text: string;
  children: ListBlock[];
}

export interface ListBlock {
  tag: 'ul' | 'ol';
  items: ListTreeItem[];
}

/** Measure leading indentation width in half-width space units (tab and CJK full-width space count as 2). */
export function measureIndent(line: string): number {
  let indent = 0;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === ' ') {
      indent += 1;
    } else if (ch === '\t' || ch === '\u3000') {
      indent += 2;
    } else {
      break;
    }
  }
  return indent;
}

/** Parse a single raw line into a list item (ordered, unordered, or task), or null if not a list item. */
export function parseListItem(rawLine: string): ParsedListItem | null {
  const s = rawLine.trimEnd();
  if (/^(\s*[-*_]\s*){3,}$/.test(s)) {
    return null;
  }

  const indent = measureIndent(s);
  const trimmed = s.trimStart();

  const om = trimmed.match(/^(\d{1,3})(?:[.、)）]|\.\s+)\s*(.*)$/);
  if (om) {
    return {
      indent,
      kind: 'ol',
      marker: om[1],
      text: om[2],
    };
  }

  const umSpace = trimmed.match(/^[-*+]\s+(.*)$/);
  const umNoSpace = !umSpace ? trimmed.match(/^[-+](?!\s)(.*)$/) : null;
  const starNoSpace =
    !umSpace && !umNoSpace && /^\*(?!\*|\s)/.test(trimmed) && !trimmed.endsWith('*')
      ? trimmed.slice(1).trim()
      : null;

  let itemText: string | null = null;
  if (umSpace) {
    itemText = umSpace[1];
  } else if (umNoSpace) {
    itemText = umNoSpace[1];
  } else if (starNoSpace !== null) {
    itemText = starNoSpace;
  }

  if (itemText === null) {
    return null;
  }

  const tm = itemText.match(/^\[([ xX])\]\s*(.*)$/);
  if (tm) {
    return {
      indent,
      kind: 'task',
      checked: tm[1].toLowerCase() === 'x',
      text: tm[2],
    };
  }

  return {
    indent,
    kind: 'ul',
    text: itemText,
  };
}

function appendToContainer(blocks: ListBlock[], item: ParsedListItem): ListTreeItem {
  const tag: 'ul' | 'ol' = item.kind === 'ol' ? 'ol' : 'ul';
  const node: ListTreeItem = {
    kind: item.kind,
    marker: item.marker,
    checked: item.checked,
    text: item.text,
    children: [],
  };
  if (blocks.length > 0 && blocks[blocks.length - 1].tag === tag) {
    blocks[blocks.length - 1].items.push(node);
  } else {
    blocks.push({ tag, items: [node] });
  }
  return node;
}

/** Build nested list blocks from consecutive parsed list items using relative indentation. */
export function buildListBlocks(items: ParsedListItem[]): ListBlock[] {
  const rootBlocks: ListBlock[] = [];
  const indentStack: number[] = [];
  const itemStack: ListTreeItem[] = [];

  for (const item of items) {
    if (indentStack.length === 0) {
      indentStack.push(item.indent);
      itemStack.push(appendToContainer(rootBlocks, item));
      continue;
    }

    while (indentStack.length > 1 && item.indent < indentStack[indentStack.length - 1]) {
      indentStack.pop();
      itemStack.pop();
    }

    if (item.indent >= indentStack[indentStack.length - 1] + 2) {
      const parent = itemStack[itemStack.length - 1];
      indentStack.push(item.indent);
      itemStack.push(appendToContainer(parent.children, item));
    } else {
      const container = indentStack.length === 1 ? rootBlocks : itemStack[itemStack.length - 2].children;
      itemStack[itemStack.length - 1] = appendToContainer(container, item);
    }
  }

  return rootBlocks;
}
