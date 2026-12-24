import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, Plus, StickyNote, Trash2, X } from 'lucide-react';
import { Note } from '../types';
import { createNote, deleteNote, listNotes, updateNote } from '../utils/api';
import { useI18n } from '../i18n';

interface Props {
  entryId: string;
  /** Shown while reading and while writing, beside the entry's other actions. */
  className?: string;
}

/**
 * The sticky notes on one entry: what this piece still needs.
 *
 * Deliberately not called a bookmark — a bookmark marks a place to come back
 * to, while these are jobs stuck to the page. (The book's own ribbon bookmarks,
 * which do mark places, are a different thing entirely.) Ticked ones drop out
 * of the list, which is the point: the list is what is left to do, not history.
 */
export default function EntryStickyNotes({ entryId, className = '' }: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!entryId) return;
    try {
      setNotes(await listNotes({ entryId }));
      setError(null);
    } catch {
      setError(t('notes.loadFailed'));
    }
  }, [entryId, t]);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Esc closes the list but leaves the reading view alone.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const add = async () => {
    const content = draft.trim();
    if (!content) return;
    try {
      await createNote({ content, entryId });
      setDraft('');
      await reload();
    } catch {
      setError(t('notes.saveFailed'));
    }
  };

  const tickOff = async (note: Note) => {
    try {
      await updateNote(note.id, { done: true });
      setNotes((prev) => prev.filter((n) => n.id !== note.id));
    } catch {
      setError(t('notes.saveFailed'));
    }
  };

  const remove = async (note: Note) => {
    try {
      await deleteNote(note.id);
      setNotes((prev) => prev.filter((n) => n.id !== note.id));
    } catch {
      setError(t('notes.saveFailed'));
    }
  };

  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t('notes.slipTitle')}
        aria-expanded={open}
        className={`group flex items-center gap-1.5 px-2 py-1 rounded-sm border border-[#2d2926]/20 transition-colors ${
          notes.length ? 'bg-[#e8d58b]/70 hover:bg-[#e8d58b]' : 'bg-[#ebd7c4]/50 hover:bg-[#ebd7c4]'
        }`}
      >
        <StickyNote size={13} className="text-[#8c6239]" fill={notes.length ? '#e8d58b' : 'none'} />
        <span className="text-[12px] font-sans tracking-[0.14em] uppercase text-[#2d2926]/75">
          {notes.length > 0 ? t('notes.slipCount', { count: notes.length }) : t('notes.slipTitle')}
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            // Opens rightward from the tab: anchoring it to the right edge pushed it
            // off the page and the book's own overflow clipped it.
            className="absolute left-0 top-full mt-1.5 z-30 w-[min(18rem,70vw)] rounded-sm border border-[#2d2926]/25 select-text"
            style={{ background: '#f6ecc4', boxShadow: '0 14px 32px -16px rgba(45,41,38,0.5)' }}
          >
            <div className="flex items-center justify-between px-3 py-2 border-b border-[#2d2926]/15 bg-[#e8d58b]/70">
              <span className="text-[12px] font-sans tracking-[0.16em] uppercase text-[#2d2926]/75">
                {t('notes.slipTitle')}
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t('notes.close')}
                className="p-1 text-[#2d2926]/60 hover:text-[#a65d5d] transition-colors"
              >
                <X size={13} />
              </button>
            </div>

            <div className="p-3 space-y-2 max-h-[18rem] overflow-y-auto">
              <div className="flex items-start gap-2">
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                      e.preventDefault();
                      void add();
                    }
                  }}
                  rows={2}
                  placeholder={t('notes.slipPlaceholder')}
                  className="flex-1 resize-none bg-transparent text-sm leading-relaxed text-[#1a1a1a] placeholder:text-[#2d2926]/40 border-b border-dashed border-[#2d2926]/25 focus:outline-none focus:border-[#8c6239] py-1"
                />
                <button
                  type="button"
                  onClick={() => void add()}
                  disabled={!draft.trim()}
                  aria-label={t('notes.add')}
                  className="mt-1 p-1.5 text-[#2d2926]/70 hover:text-[#8c6239] disabled:opacity-30 transition-colors"
                >
                  <Plus size={15} />
                </button>
              </div>

              {error && <p className="text-[12px] font-sans text-[#a65d5d]">{error}</p>}

              {notes.length === 0 && !error && (
                <p className="text-xs font-sans text-[#2d2926]/50 py-1">{t('notes.slipEmpty')}</p>
              )}

              {notes.map((note) => (
                <div key={note.id} className="group flex items-start gap-2 py-1 border-b border-[#2d2926]/10 last:border-b-0">
                  <button
                    type="button"
                    onClick={() => void tickOff(note)}
                    aria-label={t('notes.tickOff')}
                    className="mt-0.5 w-4 h-4 shrink-0 rounded-sm border border-[#2d2926]/35 text-transparent hover:text-[#8c6239] hover:border-[#8c6239] transition-colors flex items-center justify-center"
                  >
                    <Check size={11} />
                  </button>
                  <p className="flex-1 text-sm leading-relaxed text-[#1a1a1a] whitespace-pre-wrap break-words">
                    {note.content}
                  </p>
                  <button
                    type="button"
                    onClick={() => void remove(note)}
                    aria-label={t('notes.delete')}
                    className="mt-0.5 p-0.5 text-[#2d2926]/40 hover:text-[#a65d5d] opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
