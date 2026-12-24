import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Pin, Trash2, Plus, Pencil, Check, ChevronLeft, BookOpen } from 'lucide-react';
import { InkSettings, Note } from '../types';
import { createNote, deleteNote, listNotes, updateNote } from '../utils/api';
import { inkTextSize } from '../utils/inkSettings';
import { useI18n } from '../i18n';
import MarkdownRenderer from './MarkdownRenderer';
import writingGuide from '../../../docs/guide/diary-writing-guide.md?raw';
import reviewingGuide from '../../../docs/guide/diary-reviewing-guide.md?raw';

/** How long after the last keystroke a page is written. Keeps the WAL from
 *  growing on every character, which matters when the DB lives in the Vault. */
const SAVE_DEBOUNCE_MS = 1200;

/** A guide becomes an ordinary page: links between the guides turn into their names,
 *  and paragraphs that point at the project's technical docs are left out. */
const asPage = (markdown: string) =>
  markdown
    .split('\n')
    .filter((line) => !line.includes('](../'))
    .join('\n')
    .replace(/\[[^\]]*\]\(diary-writing-guide\.md\)/g, '寫作指南')
    .replace(/\[[^\]]*\]\(diary-reviewing-guide\.md\)/g, '審閱指南')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const GUIDES = [
  { key: 'notebook.guideWriting', content: asPage(writingGuide) },
  { key: 'notebook.guideReviewing', content: asPage(reviewingGuide) },
] as const;

/** Pages have no title field: the first non-empty line stands in for it. */
const titleOf = (content: string) =>
  (content.split('\n').find((line) => line.trim()) ?? '').replace(/^\s*(#{1,6}|[-*>])\s+/, '').replace(/[*_`]/g, '').trim();

interface Props {
  open: boolean;
  onClose: () => void;
  onOpenEntry: (entryId: string) => void;
  inkSettings?: InkSettings;
}

/**
 * The notebook: pages worth coming back to, such as a writing guide or a review
 * checklist. A pocket notebook, a little smaller than the closed diary: one upright
 * page at a time, turning between the contents and a page. Pages are the notes
 * with no `entryId`.
 */
export default function Notebook({ open, onClose, onOpenEntry, inkSettings }: Props) {
  const { t } = useI18n();
  const [pages, setPages] = useState<Note[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState(false);
  const [pageShown, setPageShown] = useState(false); // false: the contents page
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // What is on the page but not yet written, and which page it belongs to (null: a new page).
  const unsaved = useRef<string | null>(null);
  const pageId = useRef<string | null>(null);
  const timer = useRef<number | null>(null);
  const saving = useRef<Promise<boolean>>(Promise.resolve(true));
  const pageScroll = useRef<HTMLDivElement>(null);

  /** Write the pending text. Saves run one after another, so a new page is created only once. */
  const save = useCallback((): Promise<boolean> => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    saving.current = saving.current.then(async () => {
      const content = unsaved.current;
      if (content === null) return true;
      unsaved.current = null;
      if (!content.trim()) return true; // a blank page is not stored
      try {
        if (pageId.current) {
          const id = pageId.current;
          await updateNote(id, { content });
          setPages((prev) => prev.map((p) => (p.id === id ? { ...p, content } : p)));
        } else {
          const id = await createNote({ content });
          pageId.current = id;
          setSelectedId(id);
          setPages(await listNotes());
        }
        setError(null);
        return true;
      } catch {
        if (unsaved.current === null) unsaved.current = content; // keep it for the next try
        setError(t('notes.saveFailed'));
        return false;
      }
    });
    return saving.current;
  }, [t]);

  const showPage = useCallback((page: Note | null, edit = false) => {
    pageId.current = page?.id ?? null;
    setSelectedId(page?.id ?? null);
    setText(page?.content ?? '');
    setEditing(edit);
    setConfirmingDelete(false);
    pageScroll.current?.scrollTo(0, 0);
  }, []);

  const wasOpen = useRef(false);
  useEffect(() => {
    if (open === wasOpen.current) return;
    wasOpen.current = open;
    if (!open) {
      void save();
      return;
    }
    setConfirmingDelete(false);
    void (async () => {
      const ok = await save();
      try {
        const list = await listNotes();
        setPages(list);
        setLoaded(true);
        if (ok) {
          setError(null);
          // Open where it was left; the first time, or if that page is gone, at the contents.
          const last = list.find((p) => p.id === pageId.current) ?? null;
          showPage(last);
          if (!last) setPageShown(false);
        }
      } catch {
        setError(t('notes.loadFailed'));
      }
    })();
  }, [open, save, showPage, t]);

  /** Leave the current page; stays put when it could not be saved. */
  const leavePage = async (next: () => void) => {
    if (await save()) next();
  };

  const close = useCallback(async () => {
    if (await save()) onClose();
  }, [save, onClose]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      // Esc also cancels an input method's candidate list; that one is not ours.
      if (e.key !== 'Escape' || e.isComposing) return;
      e.stopPropagation();
      if (editing && pageId.current) {
        void save();
        setEditing(false);
      } else {
        void close();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, editing, save, close]);

  const onType = (value: string) => {
    setText(value);
    unsaved.current = value;
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void save(), SAVE_DEBOUNCE_MS);
  };

  const newPage = () => leavePage(() => {
    showPage(null, true);
    setPageShown(true);
  });

  const addGuide = (content: string) => leavePage(async () => {
    try {
      const id = await createNote({ content });
      const list = await listNotes();
      setPages(list);
      showPage(list.find((p) => p.id === id) ?? null);
      setPageShown(true);
    } catch {
      setError(t('notes.saveFailed'));
    }
  });

  const togglePin = async (page: Note) => {
    try {
      await updateNote(page.id, { pinned: !page.pinned });
      setPages(await listNotes());
    } catch {
      setError(t('notes.saveFailed'));
    }
  };

  const remove = async () => {
    const id = pageId.current;
    if (!id) return;
    if (timer.current !== null) window.clearTimeout(timer.current);
    unsaved.current = null;
    await saving.current;
    try {
      await deleteNote(id);
      const rest = pages.filter((p) => p.id !== id);
      setPages(rest);
      showPage(null);
      setPageShown(false);
    } catch {
      setError(t('notes.saveFailed'));
    }
  };

  const selected = pages.find((p) => p.id === selectedId) ?? null;
  const onNewPage = editing && !selected;
  const missingGuides = GUIDES.filter((g) => !pages.some((p) => titleOf(p.content) === titleOf(g.content)));
  const bodyStyle = { fontFamily: inkSettings?.fontFamily, ...(inkSettings ? inkTextSize(inkSettings) : {}) } as React.CSSProperties;
  const toolButton = 'flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="notebook"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => { if (e.target === e.currentTarget) void close(); }}
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/55 backdrop-blur-xs"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t('notebook.title')}
            initial={{ opacity: 0, scale: 0.72, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.86, y: 18, transition: { duration: 0.16 } }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            className="relative w-full max-w-[500px] h-[calc(100dvh-2.5rem)] sm:h-[min(660px,calc(100dvh-7rem))] rounded-l-md rounded-r-[22px] pl-4 sm:pl-5 pr-2.5 py-2.5 font-serif shadow-[0_30px_70px_rgba(0,0,0,0.5)]"
            style={{ background: 'linear-gradient(90deg, #1f271a 0, #4d5a47 9px, #2a3323 15px, #46523c 20px, #3b4734 60%, #2f3928 100%)' }}
          >
            {/* Ribbon marker hanging out of the foot */}
            <div aria-hidden="true" className="absolute left-14 -bottom-3 w-3 h-6 bg-[#9c2f2a] shadow-md" style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%)' }} />
            {/* Leaves underneath, showing at the fore edge */}
            <div aria-hidden="true" className="absolute left-5 right-1.5 inset-y-3.5 rounded-r-[18px] bg-[#e3d8c0]" />
            <div aria-hidden="true" className="absolute left-5 right-2 inset-y-3 rounded-r-[18px] bg-[#efe6d2]" />

            <div
              className="relative w-full h-full flex rounded-l-sm rounded-r-2xl overflow-hidden bg-[#fbf7ee]"
              style={{ backgroundImage: 'linear-gradient(90deg, rgba(45,41,38,0.14) 0, rgba(45,41,38,0) 22px), radial-gradient(rgba(45,41,38,0.13) 0.7px, transparent 0.8px)', backgroundSize: '100% 100%, 20px 20px' }}
            >

              {/* CONTENTS */}
              {!pageShown && (
              <motion.nav
                key="contents"
                initial={{ opacity: 0, x: -18 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="flex w-full flex-col p-5 sm:p-7"
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#2d2926]/10">
                  <h2 className="text-xl font-bold tracking-tight text-[#1a1a1a]">{t('notebook.title')}</h2>
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => void newPage()} className={`${toolButton} bg-[#36412f] border-[#283023] text-[#fcfaf7] hover:bg-[#283023]`}>
                      <Plus className="w-3.5 h-3.5" />
                      {t('notebook.newPage')}
                    </button>
                    <button type="button" onClick={() => void close()} aria-label={t('notes.close')} title={t('notes.close')} className="p-2 rounded-lg cursor-pointer text-[#2d2926]/55 hover:text-[#1a1a1a] hover:bg-[#2d2926]/5 transition-colors">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto py-2 -mx-1.5">
                  {pages.map((page) => {
                    const isSelected = page.id === selectedId;
                    return (
                      <button
                        key={page.id}
                        type="button"
                        aria-current={isSelected ? 'page' : undefined}
                        onClick={() => void leavePage(() => {
                          if (!isSelected) showPage(page);
                          setPageShown(true);
                        })}
                        className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-left cursor-pointer transition-colors ${isSelected ? 'bg-[#36412f]/12' : 'hover:bg-[#2d2926]/5'}`}
                      >
                        <span className={`flex-1 min-w-0 truncate text-base text-[#1a1a1a] ${isSelected ? 'font-bold' : ''}`}>
                          {titleOf(page.content) || t('notebook.untitled')}
                        </span>
                        {page.pinned && <Pin className="w-3 h-3 shrink-0 text-[#8c6239]" fill="currentColor" />}
                      </button>
                    );
                  })}
                  {loaded && pages.length === 0 && (
                    <p className="px-3 py-3 text-sm leading-relaxed text-[#2d2926]/65">{t('notebook.empty')}</p>
                  )}
                </div>

                {loaded && missingGuides.length > 0 && (
                  <div className="pt-3 border-t border-[#2d2926]/10">
                    <p className="mb-1.5 text-xs font-sans text-[#2d2926]/60">{t('notebook.addGuide')}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {missingGuides.map((guide) => (
                        <button key={guide.key} type="button" onClick={() => void addGuide(guide.content)} className={`${toolButton} border-[#2d2926]/15 text-[#2d2926] hover:bg-[#2d2926]/5`}>
                          <BookOpen className="w-3.5 h-3.5 text-[#8c6239]" />
                          {t(guide.key)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </motion.nav>
              )}

              {/* A PAGE: read or edit */}
              {pageShown && (
              <motion.section
                key="page"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-1 min-w-0 flex-col"
              >
                <div className="flex items-center gap-1.5 px-5 sm:px-7 pt-4 sm:pt-5 pb-3">
                  <button type="button" onClick={() => void leavePage(() => { setPageShown(false); if (onNewPage) showPage(null); })} className={`${toolButton} border-[#2d2926]/15 text-[#2d2926]`}>
                    <ChevronLeft className="w-3.5 h-3.5" />
                    {t('notebook.contents')}
                  </button>
                  {error && <p role="alert" className="text-xs font-sans text-[#a65d5d] truncate">{error}</p>}
                  <div className="flex items-center gap-1.5 ml-auto">
                    {selected && (
                      <>
                        <button
                          type="button"
                          onClick={() => { void save(); setEditing((v) => !v); setConfirmingDelete(false); }}
                          className={`${toolButton} border-[#2d2926]/15 text-[#2d2926] hover:bg-[#2d2926]/5`}
                        >
                          {editing ? <Check className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
                          {editing ? t('notebook.done') : t('notebook.edit')}
                        </button>
                        <button
                          type="button"
                          onClick={() => void togglePin(selected)}
                          aria-pressed={selected.pinned}
                          aria-label={t('notes.pin')}
                          title={t('notes.pin')}
                          className={`p-2 rounded-lg cursor-pointer transition-colors hover:bg-[#2d2926]/5 ${selected.pinned ? 'text-[#8c6239]' : 'text-[#2d2926]/55'}`}
                        >
                          <Pin className="w-4 h-4" fill={selected.pinned ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          type="button"
                          onClick={() => (confirmingDelete ? void remove() : setConfirmingDelete(true))}
                          onBlur={() => setConfirmingDelete(false)}
                          aria-label={confirmingDelete ? t('notebook.confirmDelete') : t('notes.delete')}
                          title={t('notes.delete')}
                          className={confirmingDelete
                            ? `${toolButton} border-[#a65d5d] bg-[#a65d5d] text-white`
                            : 'p-2 rounded-lg cursor-pointer transition-colors text-[#2d2926]/55 hover:text-[#a65d5d] hover:bg-[#2d2926]/5'}
                        >
                          {confirmingDelete ? t('notebook.confirmDelete') : <Trash2 className="w-4 h-4" />}
                        </button>
                      </>
                    )}
                    <button type="button" onClick={() => void close()} aria-label={t('notes.close')} title={t('notes.close')} className="p-2 rounded-lg cursor-pointer text-[#2d2926]/55 hover:text-[#1a1a1a] hover:bg-[#2d2926]/5 transition-colors">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <div ref={pageScroll} className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-8 pb-6 select-text" style={bodyStyle}>
                  {editing ? (
                    <textarea
                      key={onNewPage ? 'new' : 'edit'}
                      autoFocus
                      value={text}
                      onChange={(e) => onType(e.target.value)}
                      onBlur={() => void save()}
                      aria-label={t('notebook.placeholder')}
                      placeholder={t('notebook.placeholder')}
                      className="block w-full h-full resize-none bg-transparent text-base leading-[1.9] text-[#1a1a1a] placeholder:text-[#2d2926]/40 focus:outline-none"
                    />
                  ) : selected ? (
                    <div className="text-base">
                      <MarkdownRenderer
                        content={text}
                        fontFamily={inkSettings?.fontFamily}
                        onSelectEntry={(id) => void leavePage(() => onOpenEntry(id))}
                      />
                    </div>
                  ) : null}
                </div>
              </motion.section>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
