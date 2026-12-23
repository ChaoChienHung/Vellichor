import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, Calendar, ShieldCheck, Eye, EyeOff, Hash, Trash2, Library, ChevronLeft, ChevronRight, ChevronUp, Download, FolderArchive, Edit3, Flame, Plus, X, PenTool, Link2, Copy, Check, ChevronDown, Sparkles, Bookmark, Droplets, BarChart3 } from 'lucide-react';
import { DiaryEntry, UserProfile, InkSettings } from '../types';
import { getMoodDisplay } from '../utils/moods';
import MarkdownRenderer from './MarkdownRenderer';
import VintageCalendar from './VintageCalendar';
import DiaryAnalytics from './DiaryAnalytics';
import { useI18n } from '../i18n';
import BookmarkRibbon from './BookmarkRibbon';

// Last Ctrl/Cmd+F request already handled; module-level so a remount does not refocus.
let lastHandledSearchToken = 0;

const SEARCH_HIGHLIGHT = 'vellichor-search';
const SEARCH_HIGHLIGHT_CURRENT = 'vellichor-search-current';

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Text ranges inside `root` that contain `query` (case-insensitive). */
function findTextRanges(root: HTMLElement, query: string): Range[] {
  const ranges: Range[] = [];
  const needle = query.toLowerCase();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    const text = (node.textContent || '').toLowerCase();
    let from = text.indexOf(needle);
    while (from !== -1) {
      const range = document.createRange();
      range.setStart(node, from);
      range.setEnd(node, from + needle.length);
      ranges.push(range);
      from = text.indexOf(needle, from + needle.length);
    }
    node = walker.nextNode();
  }
  return ranges;
}

const highlightRegistry = (): any => (typeof CSS !== 'undefined' && (CSS as any).highlights) || null;

export interface NavHistoryBookmark {
  id: string;
  title: string;
  date: string;
  parentId: string | null;
}

const RIBBON_PALETTE = [
  { bg: 'bg-[#7b182b]', text: 'text-[#fbf0e0]', border: 'border-[#55101d]' }, // Velvet Crimson
  { bg: 'bg-[#1b4332]', text: 'text-[#e8f5e9]', border: 'border-[#10271d]' }, // Forest Ink
  { bg: 'bg-[#1a365d]', text: 'text-[#e8f0fe]', border: 'border-[#10223b]' }, // Midnight Navy
  { bg: 'bg-[#854d0e]', text: 'text-[#fef3c7]', border: 'border-[#583309]' }, // Antique Amber
  { bg: 'bg-[#4a2e68]', text: 'text-[#f3e8fc]', border: 'border-[#301e43]' }, // Regal Damson
];

interface DiarySearchProps {
  entries: DiaryEntry[];
  currentUser: UserProfile;
  initialEntryId?: string | null;
  onSelectEntryId?: (id: string | null) => void;
  onClose: () => void;
  onDelete: (id: string) => void;
  onEdit?: (entry: DiaryEntry) => void;
  onNewEntry?: () => void;
  onOpenImportExport?: (tab?: 'export' | 'import', entry?: DiaryEntry | null) => void;
  inkSettings?: InkSettings;
  onOpenInkStudio?: () => void;
  searchFocusToken?: number;
}

export default function DiarySearch({
  entries,
  currentUser,
  initialEntryId,
  onSelectEntryId,
  onClose,
  onDelete,
  onEdit,
  onNewEntry,
  onOpenImportExport,
  inkSettings,
  onOpenInkStudio,
  searchFocusToken = 0
}: DiarySearchProps) {
  const { t, lang } = useI18n();
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const hasDateRange = Boolean(dateFrom || dateTo);
  const [showDateFilter, setShowDateFilter] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);
  
  // Custom Delete Confirmation Modal state
  const [entryToDelete, setEntryToDelete] = useState<DiaryEntry | null>(null);

  // Copy notification toast
  const [copyToast, setCopyToast] = useState<string | null>(null);

  // Gadget dropdown menu state
  const [showGadgetMenu, setShowGadgetMenu] = useState(false);

  const copyToClipboard = (text: string, message: string) => {
    navigator.clipboard.writeText(text);
    setCopyToast(message);
    setTimeout(() => {
      setCopyToast(null);
    }, 2500);
  };

  const copyEntryAsMarkdown = (entry: DiaryEntry) => {
    const moodNote = entry.moodNote || '';
    const body = entry.content || '';
    const lines = [
      '---',
      `id: "${entry.id}"`,
      `title: "${entry.title.replace(/"/g, '\\"')}"`,
      `date: "${entry.date}"`,
      `mood: "${entry.mood || 'reflective'}"`,
    ];
    if (moodNote) {
      lines.push(`moodNote: "${moodNote.replace(/"/g, '\\"')}"`);
    }
    if (entry.signature) {
      lines.push(`signature: "${entry.signature.replace(/"/g, '\\"')}"`);
    }
    if (entry.tags && entry.tags.length > 0) {
      lines.push('tags:');
      entry.tags.forEach(t => lines.push(`  - "${t.replace(/"/g, '\\"')}"`));
    } else {
      lines.push('tags: []');
    }
    lines.push('---');
    lines.push('');
    lines.push(body);
    lines.push('');

    copyToClipboard(lines.join('\n'), t('ledger.copiedMarkdown'));
  };

  // Show plaintext content vs ciphertext blocks
  const [revealCiphertexts, setRevealCiphertexts] = useState<Record<string, boolean>>({});

  // Pagination for search results (Left page items list string)
  const [currentPage, setCurrentPage] = useState(1);
  // Cards have a fixed height; on wide screens the page has a fixed height too,
  // so fit as many whole cards as the list area holds (min 1). Narrow screens keep 4.
  const CARD_HEIGHT = 96;
  const CARD_GAP = 8;
  const listAreaRef = useRef<HTMLDivElement>(null);
  const [itemsPerPage, setItemsPerPage] = useState(4);
  useEffect(() => {
    const el = listAreaRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const wide = window.matchMedia('(min-width: 768px)');
    const measure = () => {
      if (!wide.matches) { setItemsPerPage(4); return; }
      const fit = Math.floor((el.clientHeight + CARD_GAP) / (CARD_HEIGHT + CARD_GAP));
      setItemsPerPage(Math.max(1, fit));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    wide.addEventListener('change', measure);
    measure();
    return () => { observer.disconnect(); wide.removeEventListener('change', measure); };
  });

  // 1. Sort entries from newest to oldest by date
  const sortedEntries = React.useMemo(() => {
    return [...entries].sort((a, b) => {
      const dateA = a.date || (a.createdAt ? a.createdAt.slice(0, 10) : '') || '';
      const dateB = b.date || (b.createdAt ? b.createdAt.slice(0, 10) : '') || '';
      if (dateB !== dateA) return dateB.localeCompare(dateA);
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });
  }, [entries]);

  // Filter entries
  const filteredEntries = React.useMemo(() => {
    return sortedEntries.filter((entry) => {
      const decryptedContent = entry.content || '';
      
      const needle = searchTerm.toLowerCase();
      const matchesSearch =
        entry.title.toLowerCase().includes(needle) ||
        decryptedContent.toLowerCase().includes(needle) ||
        entry.tags.some(tag => tag.toLowerCase().includes(needle));

      // Inclusive date range; either end may be open, and a reversed range is swapped.
      const [lo, hi] = dateFrom && dateTo && dateFrom > dateTo ? [dateTo, dateFrom] : [dateFrom, dateTo];
      const day = entry.date || '';
      const matchesDate = (!lo || day >= lo) && (!hi || day <= hi);

      return matchesSearch && matchesDate;
    });
  }, [sortedEntries, searchTerm, dateFrom, dateTo]);

  // Ribbon navigation history stack
  const [navStack, setNavStack] = useState<NavHistoryBookmark[]>([]);

  // Selected entry defaults to initialEntryId if provided and exists, otherwise newest item
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(() => {
    if (initialEntryId && entries.some(e => e.id === initialEntryId)) {
      return initialEntryId;
    }
    return sortedEntries.length > 0 ? sortedEntries[0].id : null;
  });

  // Track initialEntryId changes (e.g. newly created or edited diary)
  React.useEffect(() => {
    if (initialEntryId && entries.some(e => e.id === initialEntryId)) {
      setSelectedEntryId(initialEntryId);
      const targetIdx = sortedEntries.findIndex(e => e.id === initialEntryId);
      if (targetIdx !== -1) {
        setCurrentPage(Math.floor(targetIdx / itemsPerPage) + 1);
      }
    }
  }, [initialEntryId, entries, sortedEntries]);

  // Sync selectedEntryId if current selected doesn't exist
  React.useEffect(() => {
    if (selectedEntryId && !entries.some(e => e.id === selectedEntryId)) {
      setSelectedEntryId(sortedEntries.length > 0 ? sortedEntries[0].id : null);
    } else if (!selectedEntryId && sortedEntries.length > 0) {
      setSelectedEntryId(sortedEntries[0].id);
    }
  }, [entries, sortedEntries, selectedEntryId]);

  // Auto-sync catalog currentPage in left list whenever selectedEntryId changes
  React.useEffect(() => {
    if (selectedEntryId && filteredEntries.length > 0) {
      const targetIdx = filteredEntries.findIndex(e => e.id === selectedEntryId);
      if (targetIdx !== -1) {
        const pageForEntry = Math.floor(targetIdx / itemsPerPage) + 1;
        setCurrentPage(pageForEntry);
      }
    }
  }, [selectedEntryId, filteredEntries, itemsPerPage]);

  // Calculate pages
  const totalPages = Math.ceil(filteredEntries.length / itemsPerPage);

  // Keep the page valid when the list shrinks (filters, resize).
  useEffect(() => {
    if (totalPages > 0 && currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  // Editable page number: typed value is committed on Enter / blur and clamped.
  const [pageInput, setPageInput] = useState(String(currentPage));
  useEffect(() => setPageInput(String(currentPage)), [currentPage]);
  const commitPageInput = () => {
    const n = parseInt(pageInput, 10);
    if (Number.isNaN(n)) {
      setPageInput(String(currentPage));
      return;
    }
    const target = Math.min(Math.max(1, n), Math.max(1, totalPages));
    setCurrentPage(target);
    setPageInput(String(target));
  };
  const paginatedEntries = filteredEntries.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const selectedEntry = entries.find(e => e.id === selectedEntryId) || filteredEntries[0];

  // Selection from Catalog (Left Ledger Index: parentId is null / 0)
  const handleSelectFromCatalog = (targetId: string) => {
    // Reset/clear stack when selecting from the catalog root
    setNavStack([]);
    setSelectedEntryId(targetId);
    onSelectEntryId?.(targetId);
  };

  // Jump via Ribbon Bookmark click
  const handleJumpToBookmark = (targetIndex: number) => {
    const targetItem = navStack[targetIndex];
    if (!targetItem) return;

    // Pop all items after targetIndex (targetItem becomes active)
    setNavStack(prev => prev.slice(0, targetIndex));
    setSelectedEntryId(targetItem.id);
    onSelectEntryId?.(targetItem.id);

    setCopyToast(t('ledger.bookmarkBack', { title: targetItem.title }));
    setTimeout(() => setCopyToast(null), 2500);
  };

  // Jump via internal Markdown link [date title](entry:id)
  const handleInternalLinkSelect = (targetId: string) => {
    const cleanId = targetId.trim().toLowerCase();
    const found = entries.find(e => 
      (e.id || '').toLowerCase() === cleanId || 
      (e.id || '').toLowerCase().startsWith(cleanId) ||
      (e.title || '').toLowerCase() === cleanId
    );
    if (!found) {
      setCopyToast(t('ledger.linkNotFound', { id: targetId.slice(0, 8) }));
      setTimeout(() => setCopyToast(null), 2500);
      return;
    }

    if (found.id === selectedEntryId) return;

    // Track parent: the entry user is currently reading
    const parentId = selectedEntryId;
    const targetEntry = found;

    setNavStack(prevStack => {
      let stack = [...prevStack];

      // 1. 檢查目標篇章是否已存在於 stack 歷史中（例如深層又點回上一層或祖先篇章）
      const targetIdxInStack = stack.findIndex(item => item.id === targetEntry.id);
      if (targetIdxInStack !== -1) {
        // 目標已在 stack 中：代表回訪該篇章，pop 掉目標及其後續所有子書籤
        // 使當下的 top 精準為該目標篇章的 parent id；若該篇無 parent 則 pop 到底清空
        return stack.slice(0, targetIdxInStack);
      }

      // 2. 目標篇章為新深入的關聯：檢查當前閱讀的前一篇 (parentId) 是否在 stack 內
      const parentIdxInStack = stack.findIndex(item => item.id === parentId);
      if (parentIdxInStack !== -1) {
        // parentId 已經在 stack 裡：pop 到 top 為 parentId 為止
        stack = stack.slice(0, parentIdxInStack + 1);
      } else {
        // parentId 不在 stack 裡：將當前篇章 (parentId) push 入棧，作為目標篇章的父節點書籤
        const currentEntry = entries.find(e => e.id === parentId);
        if (currentEntry) {
          stack.push({
            id: currentEntry.id,
            title: currentEntry.title || t('common.untitled'),
            date: currentEntry.date || '',
            parentId: stack.length > 0 ? stack[stack.length - 1].id : null,
          });
        } else {
          // 無有效 parent 則一併 pop 到底
          stack = [];
        }
      }

      return stack;
    });

    setSelectedEntryId(found.id);
    onSelectEntryId?.(found.id);

    setCopyToast(t('ledger.linkOpened', { title: found.title }));
    setTimeout(() => setCopyToast(null), 2500);
  };

  const getDecryptedContent = (entry: DiaryEntry) => {
    if (entry.content) return entry.content;
    return '';
  };

  const getSlippedSnippet = (text: string, query: string) => {
    if (!text) return '';
    if (!query) {
      return text.length > 55 ? text.substring(0, 55) + '...' : text;
    }
    const idx = text.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) {
      return text.length > 55 ? text.substring(0, 55) + '...' : text;
    }
    const start = Math.max(0, idx - 15);
    const end = Math.min(text.length, idx + 40);
    let snippet = text.substring(start, end);
    if (start > 0) snippet = '...' + snippet;
    if (end < text.length) snippet = snippet + '...';
    return snippet;
  };

  const highlightText = (text: string, highlight: string) => {
    if (!highlight) return <span>{text}</span>;
    const parts = text.split(new RegExp(`(${escapeRegExp(highlight)})`, 'gi'));
    return (
      <span>
        {parts.map((part, i) => 
          part.toLowerCase() === highlight.toLowerCase() 
            ? <mark key={i} className="bg-[#c4a484]/30 text-[#1a1a1a] px-0.5 rounded-lg font-semibold underline decoration-[#c4a484]">{part}</mark> 
            : <span key={i}>{part}</span>
        )}
      </span>
    );
  };

  const toggleRevealCiphertext = (id: string) => {
    setRevealCiphertexts(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  // ---- Ctrl/Cmd+F: focus the search box, highlight matches in the open entry ----
  const searchInputRef = useRef<HTMLInputElement>(null);
  const readingPageRef = useRef<HTMLDivElement>(null);
  const readingContentRef = useRef<HTMLDivElement>(null);
  const matchRangesRef = useRef<Range[]>([]);
  const [matchCount, setMatchCount] = useState(0);
  const [matchIndex, setMatchIndex] = useState(0);

  useEffect(() => {
    if (!searchFocusToken || searchFocusToken === lastHandledSearchToken) return;
    lastHandledSearchToken = searchFocusToken;
    setShowAnalytics(false);
    requestAnimationFrame(() => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    });
  }, [searchFocusToken]);

  const isCipherShown = selectedEntry ? Boolean(revealCiphertexts[selectedEntry.id]) : false;

  useEffect(() => {
    const registry = highlightRegistry();
    // Wait for the entry's enter animation to mount the text before scanning it.
    const timer = window.setTimeout(() => {
      const root = readingContentRef.current;
      const ranges = root && searchTerm.trim() && !isCipherShown ? findTextRanges(root, searchTerm.trim()) : [];
      matchRangesRef.current = ranges;
      setMatchCount(ranges.length);
      setMatchIndex(0);
      if (registry) {
        registry.delete(SEARCH_HIGHLIGHT);
        registry.delete(SEARCH_HIGHLIGHT_CURRENT);
        if (ranges.length) registry.set(SEARCH_HIGHLIGHT, new (window as any).Highlight(...ranges));
      }
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchTerm, selectedEntry?.id, selectedEntry?.content, isCipherShown, showAnalytics]);

  useEffect(() => () => {
    highlightRegistry()?.delete(SEARCH_HIGHLIGHT);
    highlightRegistry()?.delete(SEARCH_HIGHLIGHT_CURRENT);
  }, []);

  // Mark and scroll to the current match inside the reading page.
  useEffect(() => {
    const range = matchRangesRef.current[matchIndex];
    const registry = highlightRegistry();
    registry?.delete(SEARCH_HIGHLIGHT_CURRENT);
    if (!range) return;
    if (registry) registry.set(SEARCH_HIGHLIGHT_CURRENT, new (window as any).Highlight(range));
    const page = readingPageRef.current;
    if (page && page.scrollHeight > page.clientHeight) {
      const rect = range.getBoundingClientRect();
      const box = page.getBoundingClientRect();
      // Scroll only when the match is outside the visible part of the page.
      if (rect.top < box.top + 8 || rect.bottom > box.bottom - 8) {
        page.scrollTo({ top: page.scrollTop + rect.top - box.top - page.clientHeight / 3, behavior: 'smooth' });
      }
    }
  }, [matchIndex, matchCount]);

  const stepMatch = (dir: 1 | -1) => {
    if (!matchCount) return;
    setMatchIndex(i => (i + dir + matchCount) % matchCount);
  };

  if (showAnalytics) return <DiaryAnalytics onBack={() => setShowAnalytics(false)} />;

  return (
    <div className="w-full md:h-full text-[#1a1a1a] flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-[#2d2926]/10" style={{ fontFamily: '"Noto Serif TC", serif' }}>
      
      {/* LEFT PAGE: Ledger Index, Filters & Snippets list */}
      <div className="w-full md:w-1/2 shrink-0 md:shrink p-4 sm:p-5 flex flex-col gap-3 bg-[#fcfaf7] relative rounded-l-lg overflow-y-auto md:h-full">
        {/* Page binding shadow */}
        <div className="absolute right-0 top-0 bottom-0 w-4 bg-gradient-to-r from-transparent to-[#2d2926]/5 pointer-events-none" />

        <div className="space-y-3 shrink-0">
          <div className="flex flex-wrap items-center justify-between border-b border-[#2d2926]/10 pb-2.5 gap-2">
            <div className="shrink-0">
              <h2 className="text-lg font-bold tracking-tight text-[#1a1a1a] flex items-center gap-1.5 min-w-0">
                <Library className="w-4 h-4 sm:w-5 sm:h-5 text-[#c4a484] shrink-0" />
                <span className="truncate">{t('ledger.title')}</span>
              </h2>
              <p className="text-[11px] text-[#2d2926]/60 font-sans mt-0.5 tracking-wide font-medium truncate">
                {t('common.entriesCount', { count: filteredEntries.length })}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap ml-auto">
              <button
                type="button"
                onClick={() => setShowAnalytics(true)}
                title={t('ledger.statsTitle')}
                className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-sans font-medium rounded-lg border border-[#2d2926]/15 text-[#2d2926] hover:bg-[#2d2926]/5 transition-all cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5 text-[#8c6239]" />
                <span>{t('ledger.stats')}</span>
              </button>
              {onNewEntry && (
                <button
                  type="button"
                  onClick={onNewEntry}
                  title={t('ledger.newEntryTitle')}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-sans font-medium rounded-lg bg-[#2d2926] text-[#fcfaf7] hover:bg-[#1a1a1a] transition-all cursor-pointer shadow-xs active:scale-95 shrink-0 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 text-[#c4a484] shrink-0" />
                  <span className="whitespace-nowrap">{t('ledger.newEntry')}</span>
                </button>
              )}
              {onOpenImportExport && (
                <button
                  type="button"
                  onClick={() => onOpenImportExport('export')}
                  title={t('desk.importExportTitle')}
                  aria-label={t('desk.importExportTitle')}
                  className="flex items-center gap-1 px-2 py-1.5 text-[11px] font-sans font-medium rounded-lg border border-[#2d2926]/15 text-[#2d2926] hover:bg-[#2d2926]/5 transition-all cursor-pointer shadow-2xs shrink-0 whitespace-nowrap"
                >
                  <FolderArchive className="w-3.5 h-3.5 text-[#c4a484] shrink-0" />
                </button>
              )}
            </div>
          </div>

          {/* Search row (Ctrl/Cmd+F focuses it) + collapsible date range */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0 flex items-center bg-[#fcfaf7] border border-[#2d2926]/15 rounded-lg px-2.5 py-1.5 focus-within:border-[#2d2926] shadow-2xs">
                <Search className="w-3.5 h-3.5 text-[#2d2926]/40 mr-2 shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder={t('ledger.searchPlaceholder')}
                  aria-label={t('ledger.searchLabel')}
                  value={searchTerm}
                  onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') { e.preventDefault(); stepMatch(e.shiftKey ? -1 : 1); }
                    if (e.key === 'Escape') { setSearchTerm(''); e.currentTarget.blur(); }
                  }}
                  className="bg-transparent border-none text-xs w-full min-w-0 text-[#1a1a1a] p-0 focus:ring-0 focus:outline-none placeholder-[#2d2926]/35 font-serif"
                />
                {searchTerm.trim() && selectedEntry && !isCipherShown && (
                  <span className="flex items-center gap-0.5 ml-1 shrink-0 text-[10px] font-sans text-[#2d2926]/55 tabular-nums" aria-live="polite">
                    <span title={t('ledger.matchesInEntryTitle')}>{matchCount ? `${matchIndex + 1}/${matchCount}` : '0'}</span>
                    <button type="button" onClick={() => stepMatch(-1)} disabled={!matchCount} title={t('ledger.prevMatch')} aria-label={t('ledger.prevMatch')} className="p-0.5 rounded-md hover:bg-[#2d2926]/5 disabled:opacity-30 cursor-pointer">
                      <ChevronUp className="w-3 h-3" />
                    </button>
                    <button type="button" onClick={() => stepMatch(1)} disabled={!matchCount} title={t('ledger.nextMatch')} aria-label={t('ledger.nextMatch')} className="p-0.5 rounded-md hover:bg-[#2d2926]/5 disabled:opacity-30 cursor-pointer">
                      <ChevronDown className="w-3 h-3" />
                    </button>
                  </span>
                )}
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm('')}
                    className="text-[#2d2926]/40 hover:text-[#1a1a1a] ml-1 p-0.5"
                    title={t('ledger.clearSearch')}
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Date range toggle */}
              <button
                type="button"
                onClick={() => setShowDateFilter(prev => !prev)}
                className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-sans rounded-lg border transition-all cursor-pointer shrink-0 ${
                  hasDateRange || showDateFilter
                    ? 'bg-[#2d2926] text-[#fcfaf7] border-[#1a1a1a] shadow-2xs'
                    : 'bg-[#fcfaf7] hover:bg-[#2d2926]/5 text-[#2d2926] border-[#2d2926]/15'
                }`}
                title={showDateFilter ? t('ledger.dateRangeHide') : t('ledger.dateRangeShow')}
                aria-expanded={showDateFilter}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span className="text-[11px] whitespace-nowrap">{t('ledger.dateRange')}</span>
              </button>
            </div>

            {/* Date range: start and end are both optional and inclusive */}
            {(showDateFilter || hasDateRange) && (
              <div className="p-2 bg-[#ebd7c4]/20 border border-[#2d2926]/10 rounded-lg text-xs font-serif space-y-1.5">
                <div className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1.5">
                  <span className="text-[11px] text-[#2d2926]/70 font-sans">{t('ledger.dateFrom')}</span>
                  <VintageCalendar
                    value={dateFrom}
                    onChange={(val) => { setDateFrom(val); setCurrentPage(1); }}
                    placeholder={t('ledger.dateAny')}
                    className="w-full"
                  />
                  <span className="text-[11px] text-[#2d2926]/70 font-sans">{t('ledger.dateTo')}</span>
                  <VintageCalendar
                    value={dateTo}
                    onChange={(val) => { setDateTo(val); setCurrentPage(1); }}
                    placeholder={t('ledger.dateAny')}
                    className="w-full"
                  />
                </div>
                {hasDateRange && (
                  <div className="flex justify-end">
                    <button
                      onClick={() => { setDateFrom(''); setDateTo(''); setShowDateFilter(false); }}
                      className="text-[11px] font-sans text-[#a65d5d] hover:underline cursor-pointer flex items-center gap-0.5"
                    >
                      <X className="w-3 h-3" />
                      <span>{t('ledger.dateReset')}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

        </div>

        {/* Entries list: every card has the same fixed height */}
        <div ref={listAreaRef} className="flex-1 min-h-[96px]">
          <div className="space-y-2">
            {paginatedEntries.length > 0 ? (
              paginatedEntries.map((entry) => {
                const isSelected = selectedEntryId === entry.id;
                const moodNote = entry.moodNote || '';
                const body = entry.content || '';
                return (
                  <div
                    key={entry.id}
                    onClick={() => handleSelectFromCatalog(entry.id)}
                    style={{ height: CARD_HEIGHT }}
                    className={`px-3 py-2 rounded-lg border text-left cursor-pointer transition-all overflow-hidden flex flex-col gap-0.5 ${
                      isSelected
                        ? 'bg-[#ebd7c4]/25 border-[#2d2926]/40 shadow-xs'
                        : 'bg-[#fcfaf7] hover:bg-[#2d2926]/4 border-[#2d2926]/12'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 shrink-0">
                      <h3 className="font-bold text-sm leading-5 tracking-tight text-[#1a1a1a] truncate min-w-0">
                        {highlightText(entry.title, searchTerm)}
                      </h3>
                      <span className="text-[10px] text-[#2d2926]/60 font-sans shrink-0">
                        {entry.date}
                      </span>
                    </div>

                    {/* Tags: one line, overflow hidden so the card height never changes */}
                    <div className="flex flex-nowrap gap-1 h-[18px] overflow-hidden shrink-0">
                      {(entry.tags || []).map((tag, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSearchTerm(tag);
                            setCurrentPage(1);
                          }}
                          title={t('ledger.filterTag', { tag })}
                          className="bg-[#ebd7c4]/25 hover:bg-[#ebd7c4]/50 text-[9px] text-[#2d2926] px-1.5 rounded-md border border-[#2d2926]/15 flex items-center shrink-0 whitespace-nowrap cursor-pointer transition-colors"
                        >
                          <Hash className="w-2 h-2 text-[#8c6239] mr-0.5 shrink-0" />
                          {highlightText(tag, searchTerm)}
                        </button>
                      ))}
                    </div>

                    {/* Snippet: always two lines (mood note + body, or two lines of body) */}
                    <div className="text-xs leading-[18px] font-serif min-h-0">
                      {moodNote && (
                        <div className="truncate text-[#8c6239]">
                          <span className="font-bold text-[#6e4620]">{t('ledger.moodNoteLabel')}</span>{' '}
                          {highlightText(moodNote, searchTerm)}
                        </div>
                      )}
                      <div className={`text-[#2d2926]/80 ${moodNote ? 'truncate' : 'line-clamp-2'}`}>
                        {highlightText(getSlippedSnippet(body, searchTerm), searchTerm)}
                      </div>
                    </div>
                  </div>
                );
              })
            ) : entries.length === 0 ? (
              <div className="h-[220px] flex flex-col items-center justify-center border border-dashed border-[#2d2926]/12 rounded-xl bg-[#2d2926]/2 text-center p-4">
                <span className="text-sm font-bold text-[#1a1a1a] select-none">{t('ledger.emptyTitle')}</span>
                <span className="text-xs text-[#2d2926]/60 mt-1 mb-3 font-sans">
                  {t('ledger.emptyHint')}
                </span>
                {onNewEntry && (
                  <button
                    onClick={onNewEntry}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#2d2926] text-[#fcfaf7] text-xs font-sans rounded-lg hover:bg-[#1a1a1a] transition-colors cursor-pointer shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#c4a484]" />
                    <span>{t('ledger.writeFirst')}</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="h-[220px] flex flex-col items-center justify-center border border-dashed border-[#2d2926]/12 rounded-xl bg-[#2d2926]/2 text-center p-4">
                <span className="text-sm font-bold text-[#1a1a1a] select-none">{t('ledger.noMatchTitle')}</span>
                <span className="text-xs text-[#2d2926]/60 mt-1 mb-2 font-sans">
                  {t('ledger.noMatchHint')}
                </span>
                {(searchTerm || hasDateRange) && (
                  <button
                    onClick={() => { setSearchTerm(''); setDateFrom(''); setDateTo(''); setShowDateFilter(false); }}
                    className="text-xs text-[#8c6239] hover:underline font-serif font-semibold cursor-pointer"
                  >
                    {t('ledger.clearFilters')}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Ledger Bottom Pagination */}
        <div className="flex items-center justify-between border-t border-[#2d2926]/10 pt-3 shrink-0">
          <div className="flex gap-2">
            <button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1 || totalPages <= 1}
              aria-label={t('ledger.prevPage')}
              className="p-1 rounded-lg border border-[#2d2926]/10 hover:bg-[#2d2926]/5 text-[#2d2926] disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            {/* Page number: type a page and press Enter to jump */}
            <label className="text-xs text-[#2d2926] font-sans font-medium flex items-center gap-1 whitespace-nowrap">
              {t('ledger.pagePrefix') && <span>{t('ledger.pagePrefix')}</span>}
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={Math.max(1, totalPages)}
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                onBlur={commitPageInput}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { e.preventDefault(); commitPageInput(); }
                  if (e.key === 'Escape') { setPageInput(String(currentPage)); e.currentTarget.blur(); }
                }}
                onFocus={(e) => e.currentTarget.select()}
                aria-label={t('ledger.pageInputLabel')}
                disabled={totalPages <= 1}
                className="no-spinner w-10 text-center bg-[#fcfaf7] border border-[#2d2926]/15 rounded-md px-1 py-0.5 text-xs tabular-nums focus:outline-none focus:border-[#2d2926]/50 disabled:opacity-60"
              />
              <span>{t('ledger.pageSuffix', { total: totalPages || 1 })}</span>
            </label>
            <button
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages || totalPages <= 1}
              aria-label={t('ledger.nextPage')}
              className="p-1 rounded-lg border border-[#2d2926]/10 hover:bg-[#2d2926]/5 text-[#2d2926] disabled:opacity-30 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-sans tracking-wide border border-[#2d2926]/15 rounded-lg text-[#2d2926] hover:bg-[#2d2926]/5 cursor-pointer"
          >
            {t('ledger.closeBook')}
          </button>
        </div>
      </div>

      {/* RIGHT PAGE: Detailed Journal Reading View (Ciphertext toggle + ink hand signatures) */}
      <div ref={readingPageRef} className={`w-full md:w-1/2 shrink-0 md:shrink p-4 sm:p-5 sm:pb-8 flex flex-col justify-between bg-[#fcfaf7] relative rounded-r-lg overflow-y-auto md:h-full transition-all ${navStack.length > 0 ? 'pr-9 sm:pr-11' : ''}`}>
        {/* Soft folding line shadow accent */}
        <div className="absolute left-0 top-0 bottom-0 w-4 bg-gradient-to-l from-transparent to-[#2d2926]/5 pointer-events-none" />

        {/* PHYSICAL RIGHT-EDGE RIBBON BOOKMARKS (精緻右緣實體古董索引書籤棧) */}
        {navStack.length > 0 && (
          <div className="absolute right-0.5 top-8 sm:top-12 flex flex-col items-end gap-2 z-40 select-none pointer-events-auto">
            <AnimatePresence>
              {navStack.map((item, idx) => {
                const style = RIBBON_PALETTE[idx % RIBBON_PALETTE.length];
                return (
                  <motion.button
                    key={`${item.id}-${idx}`}
                    initial={{ x: 30, opacity: 0, scale: 0.9 }}
                    animate={{ x: 0, opacity: 1, scale: 1 }}
                    exit={{ x: 30, opacity: 0, scale: 0.9 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                    type="button"
                    onClick={() => handleJumpToBookmark(idx)}
                    className={`group relative flex items-center gap-1.5 pl-2.5 pr-2.5 py-1.5 text-xs font-serif rounded-l-lg shadow-[2px_4px_12px_rgba(0,0,0,0.25)] border-y border-l border-amber-300/40 transition-all duration-200 hover:-translate-x-1.5 hover:shadow-[3px_6px_16px_rgba(0,0,0,0.35)] cursor-pointer ${style.bg} ${style.text}`}
                    title={t('ledger.ribbonTitle', { level: idx + 1, title: item.title, date: item.date })}
                  >
                    {/* Right brass binding clip accent */}
                    <div className="absolute right-0 top-0 bottom-0 w-[3px] bg-[#c4a484] rounded-r-xs shadow-xs" />
                    
                    <Bookmark className="w-3.5 h-3.5 fill-current shrink-0 opacity-90" />
                    <span className="font-bold text-[11px] max-w-[75px] sm:max-w-[95px] truncate tracking-wide">
                      {item.title || item.date}
                    </span>
                    <span className="text-[9px] opacity-75 font-mono group-hover:opacity-100 shrink-0">
                      #{idx + 1}
                    </span>
                  </motion.button>
                );
              })}
            </AnimatePresence>

            {/* Retract all ribbons button */}
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              type="button"
              onClick={() => setNavStack([])}
              title={t('ledger.ribbonClear')}
              className="mt-0.5 flex items-center justify-center p-1.5 rounded-l-lg bg-[#2d2926] text-[#c4a484] hover:bg-[#1a1a1a] hover:text-white border-y border-l border-[#c4a484]/30 shadow-md transition-all cursor-pointer text-[10px] font-sans font-bold"
            >
              <X className="w-3.5 h-3.5" />
            </motion.button>
          </div>
        )}

        <AnimatePresence mode="wait">
          {selectedEntry ? (
            <motion.div
              key={selectedEntry.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="h-full flex flex-col justify-between"
            >
              <div ref={readingContentRef} className="space-y-4">
                {/* Meta details header - Line 1: Title, Line 2: Date, Mood, ID, Line 3: Actions */}
                <div className="border-b border-[#2d2926]/10 pb-3 space-y-2">
                  {/* Line 1: Full-width Title */}
                  <h3 
                    className="text-xl sm:text-2xl font-bold font-serif tracking-tight break-words leading-snug transition-colors"
                    style={{
                      color: inkSettings?.color || '#1a1a1a',
                      fontFamily: inkSettings?.fontFamily || '"Noto Serif TC", serif',
                    }}
                  >
                    {selectedEntry.title}
                  </h3>

                  {/* Line 2: Metadata (Date, Mood badge, Entry ID - Single # fixed) */}
                  <div className="flex items-center gap-2 text-xs text-[#2d2926]/65 font-sans font-medium flex-wrap">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#8c6239]" />
                      <span>{selectedEntry.date}</span>
                    </span>

                    <span>•</span>

                    {/* Mood badge */}
                    <span className="capitalize bg-[#ebd7c4]/30 px-2.5 py-0.5 rounded-full text-xs text-[#2d2926] font-serif font-semibold border border-[#2d2926]/12 shadow-2xs inline-flex items-center gap-1">
                      <span>{getMoodDisplay(selectedEntry.mood)}</span>
                    </span>

                    <span>•</span>

                    {/* Entry ID badge - Click to copy ID (Fixed double # bug) */}
                    <button
                      type="button"
                      onClick={() => copyToClipboard(selectedEntry.id, t('ledger.idCopied'))}
                      title={t('ledger.idTitle', { id: selectedEntry.id, short: selectedEntry.id.slice(0, 8) })}
                      className="font-mono text-[11px] text-[#8c6239] bg-[#8c6239]/10 hover:bg-[#8c6239]/20 px-2 py-0.5 rounded-md border border-[#8c6239]/20 transition-colors inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Hash className="w-3 h-3 opacity-70" />
                      <span>{selectedEntry.id.slice(0, 8)}</span>
                    </button>
                  </div>

                  {/* Line 3: Action Toolbar (Edit, Cipher/Hide, Gadget Dropdown, Delete) */}
                  <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                    {/* 0. 書籤：這一篇還有什麼沒做 */}
                    <BookmarkRibbon entryId={selectedEntry.id} />

                    {/* 1. 編輯 */}
                    {onEdit && (
                      <button
                        type="button"
                        onClick={() => onEdit(selectedEntry)}
                        title={t('ledger.editTitle')}
                        className="flex items-center gap-1 px-2.5 py-1 text-xs font-serif rounded-lg border border-[#2d2926]/15 hover:bg-[#2d2926]/5 text-[#2d2926] cursor-pointer transition-colors shadow-2xs"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#2d2926]" />
                        <span>{t('ledger.edit')}</span>
                      </button>
                    )}

                    {/* 2. 隱藏 / 密文切換 */}
                    <button
                      type="button"
                      onClick={() => toggleRevealCiphertext(selectedEntry.id)}
                      title={revealCiphertexts[selectedEntry.id] ? t('ledger.showPlainTitle') : t('ledger.showCipherTitle')}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs font-serif rounded-lg border border-[#2d2926]/15 hover:bg-[#2d2926]/5 text-[#2d2926] cursor-pointer transition-colors shadow-2xs"
                    >
                      {revealCiphertexts[selectedEntry.id] ? (
                        <>
                          <Eye className="w-3.5 h-3.5 text-[#8c6239]" />
                          <span>{t('ledger.showPlain')}</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5 text-[#2d2926]" />
                          <span>{t('ledger.showCipher')}</span>
                        </>
                      )}
                    </button>

                    {/* 3. 隨筆工具 (Gadget Dropdown) */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setShowGadgetMenu(!showGadgetMenu)}
                        title={t('ledger.toolsTitle')}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ebd7c4]/30 hover:bg-[#ebd7c4]/60 text-[#8c6239] cursor-pointer transition-colors border border-[#8c6239]/25 font-medium text-xs font-serif shadow-2xs"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#8c6239]" />
                        <span>{t('ledger.tools')}</span>
                        <ChevronDown className={`w-3 h-3 transition-transform ${showGadgetMenu ? 'rotate-180' : ''}`} />
                      </button>

                      {showGadgetMenu && (
                        <>
                          <div 
                            className="fixed inset-0 z-20" 
                            onClick={() => setShowGadgetMenu(false)} 
                          />
                          <div className="absolute left-0 top-full mt-1.5 w-52 bg-[#fdfcf9] border border-[#2d2926]/15 rounded-lg shadow-xl py-1 z-30 font-serif text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                setShowGadgetMenu(false);
                                const ref = `[${selectedEntry.date} ${selectedEntry.title}](entry:${selectedEntry.id})`;
                                copyToClipboard(ref, t('ledger.refCopied'));
                              }}
                              className="w-full text-left px-3 py-1.5 hover:bg-[#ebd7c4]/35 flex items-center gap-2 text-[#1a1a1a] cursor-pointer transition-colors"
                            >
                              <Link2 className="w-3.5 h-3.5 text-[#8c6239]" />
                              <span>{t('ledger.copyRef')}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setShowGadgetMenu(false);
                                copyEntryAsMarkdown(selectedEntry);
                              }}
                              className="w-full text-left px-3 py-1.5 hover:bg-[#ebd7c4]/35 flex items-center gap-2 text-[#1a1a1a] cursor-pointer transition-colors"
                            >
                              <Copy className="w-3.5 h-3.5 text-[#8c6239]" />
                              <span>{t('ledger.copyMarkdown')}</span>
                            </button>

                            {onOpenInkStudio && (
                              <button
                                type="button"
                                onClick={() => {
                                  setShowGadgetMenu(false);
                                  onOpenInkStudio();
                                }}
                                className="w-full text-left px-3 py-1.5 hover:bg-[#ebd7c4]/35 flex items-center gap-2 text-[#1a1a1a] cursor-pointer transition-colors"
                              >
                                <Droplets className="w-3.5 h-3.5 text-[#8c6239]" />
                                <span>{t('ledger.inkStudio')}</span>
                              </button>
                            )}

                            {onOpenImportExport && (
                              <button
                                type="button"
                                onClick={() => {
                                  setShowGadgetMenu(false);
                                  onOpenImportExport('export', selectedEntry);
                                }}
                                className="w-full text-left px-3 py-1.5 hover:bg-[#ebd7c4]/35 flex items-center gap-2 text-[#1a1a1a] cursor-pointer transition-colors"
                              >
                                <Download className="w-3.5 h-3.5 text-[#8c6239]" />
                                <span>{t('ledger.exportEntry')}</span>
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>

                    {/* 4. 刪除 */}
                    <button
                      type="button"
                      onClick={() => setEntryToDelete(selectedEntry)}
                      title={t('ledger.deleteTitle')}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs font-serif rounded-lg border border-red-900/20 hover:bg-red-50/20 text-[#a65d5d] cursor-pointer transition-colors shadow-2xs"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('ledger.delete')}</span>
                    </button>
                  </div>
                </div>

                {/* Main Content Area */}
                <div className="relative pt-1 min-h-[300px]">
                  <AnimatePresence mode="popLayout">
                    {revealCiphertexts[selectedEntry.id] ? (
                      /* CIPHERTEXT BLOCK MODULE */
                      <motion.div
                        key="cipher"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.1 }}
                        className="bg-[#2d2926] text-[#ebd7c4] font-mono text-xs rounded-lg p-4 space-y-2 border border-[#1a1a1a] shadow-inner overflow-x-auto leading-relaxed select-all"
                      >
                        <div className="flex items-center justify-between border-b border-[#2d2926]/30 pb-1 text-[10px] text-[#c4a484]">
                          <span className="flex items-center gap-1 font-sans">
                            <ShieldCheck className="w-3 h-3 text-[#c4a484]" />
                            <span>{t('ledger.cipherLayer')}</span>
                          </span>
                          <span>{t('ledger.saltDerived')}</span>
                        </div>
                        <div className="break-all whitespace-pre-wrap select-all select-none text-white/90">
                          {selectedEntry.ciphertext || 'AES-GCM::MOCK_ENCRYPTED_STRING'}
                        </div>
                        <div className="text-[10px] text-[#ebd7c4]/65 mt-1 flex flex-col font-mono">
                          <span>nonce: {selectedEntry.nonce || 'stable_nonce'}</span>
                          <span>salt: {selectedEntry.salt || 'stable_salt'}</span>
                        </div>
                      </motion.div>
                    ) : (
                      /* PLAIN TEXT DECRYPTED MODULE */
                      <motion.div
                        key="plain"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.1 }}
                        className="space-y-4 font-serif select-text"
                      >
                        {(() => {
                          const moodNote = selectedEntry.moodNote || '';
                          const body = selectedEntry.content || '';
                          return (
                            <>
                              {/* Mood Note Callout (if present) */}
                              {moodNote && (
                                <div className="p-3 rounded-lg bg-[#ebd7c4]/20 border-l-2 border-[#8c6239] shadow-2xs">
                                  <div className="text-[11px] font-sans font-bold text-[#8c6239] uppercase tracking-wider mb-1">
                                    {t('ledger.moodNoteLabel')}
                                  </div>
                                  <div 
                                    className="text-sm font-serif italic leading-relaxed"
                                    style={{
                                      color: inkSettings?.color || '#3e2e23',
                                      fontFamily: inkSettings?.fontFamily || 'inherit',
                                    }}
                                  >
                                    {moodNote}
                                  </div>
                                </div>
                              )}

                              {/* Main Content Body with Markdown and Antique Photo styling */}
                              <div>
                                <div 
                                  className="text-base leading-relaxed font-serif transition-colors"
                                  style={{ 
                                    color: inkSettings?.color || '#2d2926',
                                    fontFamily: inkSettings?.fontFamily || 'inherit',
                                    backgroundImage: 'linear-gradient(rgba(45, 41, 38, 0.05) 1px, transparent 1px)',
                                    backgroundSize: '100% 2.2rem',
                                    lineHeight: '2.2rem',
                                  }}
                                >
                                  <MarkdownRenderer 
                                    content={body} 
                                    onSelectEntry={handleInternalLinkSelect}
                                    inkColor={inkSettings?.color}
                                    fontFamily={inkSettings?.fontFamily}
                                  />
                                </div>
                              </div>
                            </>
                          );
                        })()}

                        {/* SIGNATURE (Sign of pen name in cursives) & ARCHIVE ID FOOTER */}
                        <div className="mt-8 mb-2 pb-1 text-right flex flex-col items-end">
                          {selectedEntry.signature && (
                            <div className="select-none pointer-events-none mb-1">
                              <div className="text-right text-[10px] font-sans tracking-widest text-[#2d2926]/50 uppercase">
                                {t('ledger.signature')}
                              </div>
                              <div 
                                className="font-serif text-3xl font-italic text-[#a65d5d] mt-0.5 pr-1 leading-normal inline-block" 
                                style={{ fontFamily: '"Great Vibes", "Alex Brush", cursive' }}
                              >
                                {selectedEntry.signature}
                              </div>
                            </div>
                          )}

                          {/* 直線分隔 */}
                          <div className="h-[1px] bg-gradient-to-l from-[#2d2926]/20 via-[#2d2926]/10 to-transparent w-full sm:w-64 my-1.5" />

                          {/* 直線底下的卷宗編號 */}
                          <div className="text-right text-[10px] font-mono text-[#2d2926]/40 flex items-center gap-1">
                            <span>{t('ledger.entryId')}</span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(selectedEntry.id, t('ledger.idCopied'))}
                              className="font-mono text-[#8c6239] hover:underline cursor-pointer tracking-wider"
                              title={t('ledger.copyFullId')}
                            >
                              {selectedEntry.id}
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Tags panel */}
              {selectedEntry.tags && selectedEntry.tags.length > 0 && !revealCiphertexts[selectedEntry.id] && (
                <div className="flex flex-wrap items-center gap-1.5 mt-6 border-t border-[#2d2926]/10 pt-3 select-none">
                  <span className="text-[11px] font-sans font-medium text-[#2d2926]/50 mr-1">{t('ledger.tags')}</span>
                  {selectedEntry.tags.map((tag, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setSearchTerm(tag);
                        setCurrentPage(1);
                      }}
                      title={t('ledger.filterTag', { tag })}
                      className="bg-[#ebd7c4]/20 hover:bg-[#ebd7c4]/45 text-xs text-[#5c3e21] px-2 py-0.5 rounded-md border border-[#8c6239]/20 flex items-center font-serif font-medium cursor-pointer transition-colors"
                    >
                      <Hash className="w-3 h-3 text-[#8c6239] mr-0.5" />
                      {tag}
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 bg-[#2d2926]/2 rounded-xl border border-dashed border-[#2d2926]/12">
              <Library className="w-10 h-10 text-[#2d2926]/30 mb-2" />
              <span className="text-sm font-bold text-[#1a1a1a] select-none">{t('ledger.selectTitle')}</span>
              <span className="text-xs text-[#2d2926]/60 mt-1 font-sans">
                {t('ledger.selectHint')}
              </span>
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* ========================================================= */}
      {/* VINTAGE CONFIRMATION MODAL: 撕去隨筆 • 焚毀確認 */}
      {/* ========================================================= */}
      <AnimatePresence>
        {entryToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none">
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ type: 'spring', stiffness: 280, damping: 24 }}
              className="relative w-full max-w-md bg-[#241a14] text-[#f7efe6] rounded-2xl p-6 shadow-2xl border border-[#c4a484]/30 overflow-hidden"
              style={{
                backgroundImage: 'radial-gradient(ellipse at top, #38281e 0%, #1c140f 100%)',
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.75), inset 0 1px 1px rgba(255, 255, 255, 0.1)',
              }}
            >
              {/* Burnt edge glow accent */}
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-[#a63d40] to-transparent opacity-80" />

              <div className="flex items-start gap-4">
                {/* Crimson Wax Seal / Flame Icon */}
                <div className="w-11 h-11 rounded-full bg-[#521114] border border-[#a63d40]/60 flex items-center justify-center shrink-0 shadow-inner">
                  <Flame className="w-6 h-6 text-[#f28b82]" />
                </div>

                <div className="flex-1">
                  <h3 className="text-base font-serif font-bold text-[#f7efe6] tracking-tight">
                    {t('ledger.deleteConfirmTitle')}
                  </h3>
                  <p className="text-xs text-[#ebd7c4]/80 font-serif leading-relaxed mt-1.5">
                    {t('ledger.deleteConfirmBefore')}<span className="text-amber-200 font-bold">{entryToDelete.title}</span>{t('ledger.deleteConfirmAfter')}
                  </p>
                  <div className="mt-2.5 p-2.5 rounded-lg bg-black/35 border border-red-950/40 text-[11px] font-sans text-red-200/70 leading-normal">
                    {t('ledger.deleteWarning')}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 mt-6 pt-3 border-t border-[#c4a484]/15">
                <button
                  type="button"
                  onClick={() => setEntryToDelete(null)}
                  className="px-4 py-2 text-xs font-sans tracking-wide border border-[#c4a484]/30 rounded-lg text-[#ebd7c4] hover:bg-white/5 transition-colors cursor-pointer"
                >
                  {t('ledger.keepEntry')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = entryToDelete.id;
                    setEntryToDelete(null);
                    onDelete(id);
                    setSelectedEntryId(entries.length > 1 ? entries.filter(e => e.id !== id)[0]?.id || null : null);
                  }}
                  className="px-4 py-2 text-xs font-sans font-bold tracking-wide bg-gradient-to-r from-[#8a1c22] to-[#b3262d] text-white rounded-lg hover:brightness-110 active:scale-95 transition-all shadow-md cursor-pointer border border-[#f28b82]/40"
                >
                  {t('ledger.confirmDelete')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Quick Copy Notification Toast */}
      <AnimatePresence>
        {copyToast && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.95 }}
            className="fixed sm:absolute bottom-6 right-8 z-50 flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#241a14]/90 text-[#ebd7c4] text-xs font-sans shadow-xl border border-[#c4a484]/40 pointer-events-none"
          >
            <Check className="w-3.5 h-3.5 text-[#ebd7c4]" />
            <span>{copyToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
