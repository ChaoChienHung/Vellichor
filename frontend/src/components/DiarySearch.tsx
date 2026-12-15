import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, Calendar, ShieldCheck, Eye, EyeOff, Hash, Trash2, Library, ChevronLeft, ChevronRight, Download, FolderArchive, Edit3, Flame, Plus, X, PenTool, Link2, Copy, Check, ChevronDown, Sparkles, Bookmark, Droplets, BarChart3 } from 'lucide-react';
import { DiaryEntry, UserProfile, InkSettings } from '../types';
import { parseEntryContent, getMoodDisplay } from '../utils/entryParser';
import MarkdownRenderer from './MarkdownRenderer';
import VintageCalendar from './VintageCalendar';
import DiaryAnalytics from './DiaryAnalytics';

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
  onOpenInkStudio
}: DiarySearchProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [dateQuery, setDateQuery] = useState('');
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
    const { moodNote, body } = parseEntryContent(entry.content || '');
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

    copyToClipboard(lines.join('\n'), '已複製隨筆 Markdown 原文（含 Frontmatter 元數據）');
  };

  // Show plaintext content vs ciphertext blocks
  const [revealCiphertexts, setRevealCiphertexts] = useState<Record<string, boolean>>({});

  // Pagination for search results (Left page items list string)
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 4;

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
      
      const matchesSearch = 
        entry.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        decryptedContent.toLowerCase().includes(searchTerm.toLowerCase()) ||
        entry.tags.some(t => t.toLowerCase().includes(searchTerm.toLowerCase()));
        
      const matchesDate = !dateQuery || entry.date === dateQuery;
      
      return matchesSearch && matchesDate;
    });
  }, [sortedEntries, searchTerm, dateQuery]);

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
  }, [selectedEntryId, filteredEntries]);

  // Calculate pages
  const totalPages = Math.ceil(filteredEntries.length / itemsPerPage);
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

    setCopyToast(`已抽回書籤，翻回篇章：「${targetItem.title}」`);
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
      setCopyToast(`未找到編號或標題為「${targetId.slice(0, 8)}」的隨筆`);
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
            title: currentEntry.title || '無標題隨筆',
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

    setCopyToast(`已隨書籤翻至關聯隨筆：「${found.title}」`);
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
    const parts = text.split(new RegExp(`(${highlight})`, 'gi'));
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

  if (showAnalytics) return <DiaryAnalytics onBack={() => setShowAnalytics(false)} />;

  return (
    <div className="w-full h-full text-[#1a1a1a] flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-[#2d2926]/10" style={{ fontFamily: '"Noto Serif TC", serif' }}>
      
      {/* LEFT PAGE: Ledger Index, Filters & Snippets list */}
      <div className="w-full md:w-1/2 p-4 sm:p-5 flex flex-col justify-between bg-[#fcfaf7] relative rounded-l-lg overflow-y-auto max-h-[80vh] md:max-h-[640px]">
        {/* Page binding shadow */}
        <div className="absolute right-0 top-0 bottom-0 w-4 bg-gradient-to-r from-transparent to-[#2d2926]/5 pointer-events-none" />

        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-[#2d2926]/10 pb-2.5 gap-2">
            <div className="min-w-0 flex-1">
              <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#1a1a1a] flex items-center gap-1.5 truncate">
                <Library className="w-4 h-4 sm:w-5 sm:h-5 text-[#c4a484] shrink-0" />
                <span className="whitespace-nowrap">隨筆歷史編目</span>
              </h2>
              <p className="text-[11px] text-[#2d2926]/60 font-sans mt-0.5 uppercase tracking-wider font-medium truncate">
                Vellichor Logs ({filteredEntries.length} 篇)
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
              <button
                type="button"
                onClick={() => setShowAnalytics(true)}
                title="查看心緒與主題標籤統計"
                className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-sans font-medium rounded-lg border border-[#2d2926]/15 text-[#2d2926] hover:bg-[#2d2926]/5 transition-all cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5 text-[#8c6239]" />
                <span>統計</span>
              </button>
              {onNewEntry && (
                <button
                  type="button"
                  onClick={onNewEntry}
                  title="撰寫全新隨筆 (New Entry)"
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-sans font-medium rounded-lg bg-[#2d2926] text-[#fcfaf7] hover:bg-[#1a1a1a] transition-all cursor-pointer shadow-xs active:scale-95 shrink-0 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 text-[#c4a484] shrink-0" />
                  <span className="whitespace-nowrap">撰寫新篇</span>
                </button>
              )}
              {onOpenImportExport && (
                <button
                  type="button"
                  onClick={() => onOpenImportExport('export')}
                  title="匯入 / 匯出隨筆檔案 (Import & Export)"
                  className="flex items-center gap-1 px-2 py-1.5 text-[11px] font-sans font-medium rounded-lg border border-[#2d2926]/15 text-[#2d2926] hover:bg-[#2d2926]/5 transition-all cursor-pointer shadow-2xs shrink-0 whitespace-nowrap"
                >
                  <FolderArchive className="w-3.5 h-3.5 text-[#c4a484] shrink-0" />
                  <span className="whitespace-nowrap">匯入/匯出</span>
                </button>
              )}
            </div>
          </div>

          {/* Search Inputs Row with Collapsible Date Filter */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="relative flex-1 flex items-center bg-[#fcfaf7] border border-[#2d2926]/15 rounded-lg px-2.5 py-1.5 focus-within:border-[#2d2926] shadow-2xs">
                <Search className="w-3.5 h-3.5 text-[#2d2926]/40 mr-2 shrink-0" />
                <input
                  type="text"
                  placeholder="搜尋隨筆標題、內容或標籤..."
                  value={searchTerm}
                  onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                  className="bg-transparent border-none text-xs w-full text-[#1a1a1a] p-0 focus:ring-0 focus:outline-none placeholder-[#2d2926]/35 font-serif"
                />
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm('')}
                    className="text-[#2d2926]/40 hover:text-[#1a1a1a] ml-1 p-0.5"
                    title="清除搜尋字詞"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Date Filter Toggle Button */}
              <button
                type="button"
                onClick={() => setShowDateFilter(prev => !prev)}
                className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-sans rounded-lg border transition-all cursor-pointer ${
                  dateQuery || showDateFilter
                    ? 'bg-[#2d2926] text-[#fcfaf7] border-[#1a1a1a] shadow-2xs'
                    : 'bg-[#fcfaf7] hover:bg-[#2d2926]/5 text-[#2d2926] border-[#2d2926]/15'
                }`}
                title={showDateFilter ? "收起日期篩選" : "依特定日期篩選"}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span className="text-[11px]">{dateQuery ? dateQuery : '日期篩選'}</span>
              </button>
            </div>

            {/* Expandable Date Picker with VintageCalendar */}
            {(showDateFilter || dateQuery) && (
              <div className="flex items-center gap-2 p-2 bg-[#ebd7c4]/20 border border-[#2d2926]/10 rounded-lg text-xs font-serif">
                <span className="text-[11px] text-[#2d2926]/70 shrink-0 font-sans">限定日期:</span>
                <VintageCalendar
                  value={dateQuery}
                  onChange={(val) => { setDateQuery(val); setCurrentPage(1); }}
                  className="flex-1"
                />
                {dateQuery && (
                  <button
                    onClick={() => { setDateQuery(''); setShowDateFilter(false); }}
                    className="text-[11px] font-sans text-[#a65d5d] hover:underline cursor-pointer ml-auto flex items-center gap-0.5"
                  >
                    <X className="w-3 h-3" />
                    <span>重設</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Entries list */}
          <div className="space-y-3 min-h-[300px]">
            {paginatedEntries.length > 0 ? (
              paginatedEntries.map((entry) => {
                const isSelected = selectedEntryId === entry.id;
                const { moodNote, body } = parseEntryContent(entry.content || '');
                return (
                  <div
                    key={entry.id}
                    onClick={() => handleSelectFromCatalog(entry.id)}
                    className={`p-3 rounded-lg border text-left cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#ebd7c4]/25 border-[#2d2926]/40 shadow-xs'
                        : 'bg-[#fcfaf7] hover:bg-[#2d2926]/4 border-[#2d2926]/12'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-sm tracking-tight text-[#1a1a1a] truncate max-w-[70%]">
                        {entry.title}
                      </h3>
                      <span className="text-[10px] text-[#2d2926]/60 font-sans shrink-0">
                        {entry.date}
                      </span>
                    </div>

                    {/* Tags snippet */}
                    {entry.tags && entry.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {entry.tags.map((t, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSearchTerm(t);
                              setCurrentPage(1);
                            }}
                            title={`篩選標籤 #${t}`}
                            className="bg-[#ebd7c4]/25 hover:bg-[#ebd7c4]/50 text-[9px] text-[#2d2926] px-1.5 py-0.5 rounded-md border border-[#2d2926]/15 flex items-center cursor-pointer transition-colors"
                          >
                            <Hash className="w-2 h-2 text-[#8c6239] mr-0.5 shrink-0" />
                            {highlightText(t, searchTerm)}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Mood Note Snippet (if present) */}
                    {moodNote && (
                      <div className="text-xs text-[#8c6239] font-serif truncate mt-1.5 flex items-baseline gap-1">
                        <span className="font-bold text-[#6e4620] shrink-0">【心情札記】</span>
                        <span className="truncate">{highlightText(moodNote, searchTerm)}</span>
                      </div>
                    )}

                    {/* Content Snippet */}
                    <div className="text-xs text-[#2d2926]/80 font-serif line-clamp-2 mt-0.5 leading-relaxed flex items-baseline gap-1">
                      <span className="font-bold text-[#1a1a1a]/85 shrink-0">【內容】</span>
                      <span>{highlightText(getSlippedSnippet(body, searchTerm), searchTerm)}</span>
                    </div>
                  </div>
                );
              })
            ) : entries.length === 0 ? (
              <div className="h-[220px] flex flex-col items-center justify-center border border-dashed border-[#2d2926]/12 rounded-xl bg-[#2d2926]/2 text-center p-4">
                <span className="text-sm font-bold text-[#1a1a1a] select-none">尚無歷史隨筆記錄</span>
                <span className="text-xs text-[#2d2926]/60 mt-1 mb-3 font-sans">
                  立即執筆寫下您的第一篇加密隨筆
                </span>
                {onNewEntry && (
                  <button
                    onClick={onNewEntry}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#2d2926] text-[#fcfaf7] text-xs font-sans rounded-lg hover:bg-[#1a1a1a] transition-colors cursor-pointer shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#c4a484]" />
                    <span>撰寫第一篇隨筆</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="h-[220px] flex flex-col items-center justify-center border border-dashed border-[#2d2926]/12 rounded-xl bg-[#2d2926]/2 text-center p-4">
                <span className="text-sm font-bold text-[#1a1a1a] select-none">無匹配隨筆項目</span>
                <span className="text-xs text-[#2d2926]/60 mt-1 mb-2 font-sans">
                  請更換搜索字眼、或重置日期篩選
                </span>
                {(searchTerm || dateQuery) && (
                  <button
                    onClick={() => { setSearchTerm(''); setDateQuery(''); setShowDateFilter(false); }}
                    className="text-xs text-[#8c6239] hover:underline font-serif font-semibold cursor-pointer"
                  >
                    清除所有篩選條件
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Ledger Bottom Pagination */}
        <div className="flex items-center justify-between border-t border-[#2d2926]/10 pt-3 mt-4 shrink-0">
          <div className="flex gap-2">
            <button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1 || totalPages <= 1}
              className="p-1 rounded-lg border border-[#2d2926]/10 hover:bg-[#2d2926]/5 text-[#2d2926] disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs text-[#2d2926] font-sans font-medium select-none flex items-center">
              頁碼 {currentPage} / {totalPages || 1}
            </span>
            <button
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages || totalPages <= 1}
              className="p-1 rounded-lg border border-[#2d2926]/10 hover:bg-[#2d2926]/5 text-[#2d2926] disabled:opacity-30 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-sans tracking-wider uppercase border border-[#2d2926]/15 rounded-lg text-[#2d2926] hover:bg-[#2d2926]/5 cursor-pointer"
          >
            闔書返回
          </button>
        </div>
      </div>

      {/* RIGHT PAGE: Detailed Journal Reading View (Ciphertext toggle + ink hand signatures) */}
      <div className={`w-full md:w-1/2 p-4 sm:p-5 sm:pb-8 flex flex-col justify-between bg-[#fcfaf7] relative rounded-r-lg overflow-y-auto max-h-[80vh] md:max-h-[640px] transition-all ${navStack.length > 0 ? 'pr-9 sm:pr-11' : ''}`}>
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
                    title={`點擊翻回第 ${idx + 1} 層書籤隨筆：\n「${item.title}」(${item.date})\n（將自動收回此層之後的所有書籤）`}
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
              title="收回所有右側絲帶書籤"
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
              <div className="space-y-4">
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
                      onClick={() => copyToClipboard(selectedEntry.id, `已複製完整識別碼 (引用時填前 8 碼或完整 36 碼均可)`)}
                      title={`卷宗識別碼 (UUID)：\n${selectedEntry.id}\n\n前 8 碼短碼為 #${selectedEntry.id.slice(0, 8)}。\n點擊即可複製完整代碼（引用時填 8 碼或完整碼皆通用）。`}
                      className="font-mono text-[11px] text-[#8c6239] bg-[#8c6239]/10 hover:bg-[#8c6239]/20 px-2 py-0.5 rounded-md border border-[#8c6239]/20 transition-colors inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Hash className="w-3 h-3 opacity-70" />
                      <span>{selectedEntry.id.slice(0, 8)}</span>
                    </button>
                  </div>

                  {/* Line 3: Action Toolbar (Edit, Cipher/Hide, Gadget Dropdown, Delete) */}
                  <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                    {/* 1. 編輯 */}
                    {onEdit && (
                      <button
                        type="button"
                        onClick={() => onEdit(selectedEntry)}
                        title="修訂此篇日記隨筆 (Edit Entry)"
                        className="flex items-center gap-1 px-2.5 py-1 text-xs font-serif rounded-lg border border-[#2d2926]/15 hover:bg-[#2d2926]/5 text-[#2d2926] cursor-pointer transition-colors shadow-2xs"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#2d2926]" />
                        <span>編輯</span>
                      </button>
                    )}

                    {/* 2. 隱藏 / 密文切換 */}
                    <button
                      type="button"
                      onClick={() => toggleRevealCiphertext(selectedEntry.id)}
                      title={revealCiphertexts[selectedEntry.id] ? "隱藏加密塊 (Show Plain)" : "查看 AES-256 原始密文 (Show Ciphertext)"}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs font-serif rounded-lg border border-[#2d2926]/15 hover:bg-[#2d2926]/5 text-[#2d2926] cursor-pointer transition-colors shadow-2xs"
                    >
                      {revealCiphertexts[selectedEntry.id] ? (
                        <>
                          <Eye className="w-3.5 h-3.5 text-[#8c6239]" />
                          <span>內文</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5 text-[#2d2926]" />
                          <span>密文</span>
                        </>
                      )}
                    </button>

                    {/* 3. 隨筆工具 (Gadget Dropdown) */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setShowGadgetMenu(!showGadgetMenu)}
                        title="隨筆工具 (複製引用、複製原文、研調筆墨、匯出檔案)"
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ebd7c4]/30 hover:bg-[#ebd7c4]/60 text-[#8c6239] cursor-pointer transition-colors border border-[#8c6239]/25 font-medium text-xs font-serif shadow-2xs"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#8c6239]" />
                        <span>隨筆工具</span>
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
                                copyToClipboard(ref, '已複製 Markdown 引用連結 ([日期 標題](entry:id))');
                              }}
                              className="w-full text-left px-3 py-1.5 hover:bg-[#ebd7c4]/35 flex items-center gap-2 text-[#1a1a1a] cursor-pointer transition-colors"
                            >
                              <Link2 className="w-3.5 h-3.5 text-[#8c6239]" />
                              <span>複製 Markdown 引用</span>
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
                              <span>複製 Markdown 原檔</span>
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
                                <span>研調筆墨字跡 (Ink Studio)</span>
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
                                <span>匯出隨筆檔案</span>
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
                      title="撕去並焚毀此篇隨筆"
                      className="flex items-center gap-1 px-2.5 py-1 text-xs font-serif rounded-lg border border-red-900/20 hover:bg-red-50/20 text-[#a65d5d] cursor-pointer transition-colors shadow-2xs"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>刪除</span>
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
                            <span>Vellichor AES-GCM-256 密文儲存層</span>
                          </span>
                          <span>SALT DERIVED</span>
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
                          const { moodNote, body } = parseEntryContent(selectedEntry.content || '');
                          return (
                            <>
                              {/* Mood Note Callout (if present) */}
                              {moodNote && (
                                <div className="p-3 rounded-lg bg-[#ebd7c4]/20 border-l-2 border-[#8c6239] shadow-2xs">
                                  <div className="text-[11px] font-sans font-bold text-[#8c6239] uppercase tracking-wider mb-1">
                                    【心情札記】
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
                                手簽印記 (Inked Signature)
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
                            <span>卷宗編號：</span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(selectedEntry.id, '已複製完整篇章識別碼 (ID)')}
                              className="font-mono text-[#8c6239] hover:underline cursor-pointer tracking-wider"
                              title="點擊複製完整 36 碼 UUID"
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
                  <span className="text-[11px] font-sans font-medium text-[#2d2926]/50 mr-1">標籤:</span>
                  {selectedEntry.tags.map((t, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setSearchTerm(t);
                        setCurrentPage(1);
                      }}
                      title={`點擊以篩選 #${t} 相關隨筆`}
                      className="bg-[#ebd7c4]/20 hover:bg-[#ebd7c4]/45 text-xs text-[#5c3e21] px-2 py-0.5 rounded-md border border-[#8c6239]/20 flex items-center font-serif font-medium cursor-pointer transition-colors"
                    >
                      <Hash className="w-3 h-3 text-[#8c6239] mr-0.5" />
                      {t}
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 bg-[#2d2926]/2 rounded-xl border border-dashed border-[#2d2926]/12">
              <Library className="w-10 h-10 text-[#2d2926]/30 mb-2" />
              <span className="text-sm font-bold text-[#1a1a1a] select-none">選取左頁清單</span>
              <span className="text-xs text-[#2d2926]/60 mt-1 font-sans">
                點選左側目錄中的日記隨筆，即可將其調用解密。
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
                    撕去隨筆 • 焚毀確認
                  </h3>
                  <p className="text-xs text-[#ebd7c4]/80 font-serif leading-relaxed mt-1.5">
                    您確定要撕去並焚毀隨筆「<span className="text-amber-200 font-bold">{entryToDelete.title}</span>」嗎？
                  </p>
                  <div className="mt-2.5 p-2.5 rounded-lg bg-black/35 border border-red-950/40 text-[11px] font-sans text-red-200/70 leading-normal">
                    此動作將自密文資料庫中永久抹除該篇條目與其 AES-256-GCM 密文區塊，無法復原。
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 mt-6 pt-3 border-t border-[#c4a484]/15">
                <button
                  type="button"
                  onClick={() => setEntryToDelete(null)}
                  className="px-4 py-2 text-xs font-sans tracking-wider uppercase border border-[#c4a484]/30 rounded-lg text-[#ebd7c4] hover:bg-white/5 transition-colors cursor-pointer"
                >
                  保留此頁 (Cancel)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = entryToDelete.id;
                    setEntryToDelete(null);
                    onDelete(id);
                    setSelectedEntryId(entries.length > 1 ? entries.filter(e => e.id !== id)[0]?.id || null : null);
                  }}
                  className="px-4 py-2 text-xs font-sans font-bold tracking-wider uppercase bg-gradient-to-r from-[#8a1c22] to-[#b3262d] text-white rounded-lg hover:brightness-110 active:scale-95 transition-all shadow-md cursor-pointer border border-[#f28b82]/40"
                >
                  確認焚毀 (Burn & Delete)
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
