import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Pin, Trash2, Plus } from 'lucide-react';
import { Note, NOTE_COLORS } from '../types';
import { createNote, deleteNote, listNotes, updateNote } from '../utils/api';
import { useI18n } from '../i18n';

const COLOR_HEX: Record<string, string> = {
  parchment: '#ebd7c4',
  rouge: '#a65d5d',
  sepia: '#8c6239',
  accent: '#c4a484',
};

/** How long after the last keystroke a note is written. Keeps the WAL from
 *  growing on every character, which matters when the DB lives in the Vault. */
const SAVE_DEBOUNCE_MS = 1200;

interface Props {
  open: boolean;
  onClose: () => void;
}

/**
 * The floating pad: somewhere to put a thought before it has a home.
 *
 * Not a modal — the desk underneath stays usable, the pad can be dragged out of
 * the way, and Esc puts it away. Edits are written after a pause, not on every
 * keystroke.
 */
export default function FloatingNotePad({ open, onClose }: Props) {
  const { t } = useI18n();
  const [notes, setNotes] = useState<Note[]>([]);
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const saveTimer = useRef<number | null>(null);
  const draftRef = useRef<HTMLTextAreaElement | null>(null);

  const reload = useCallback(async () => {
    try {
      setNotes(await listNotes());
      setError(null);
    } catch {
      setError(t('notes.loadFailed'));
    }
  }, [t]);

  useEffect(() => {
    if (open) {
      reload();
      // Focus the blank line, so the pad is ready to be typed into.
      window.setTimeout(() => draftRef.current?.focus(), 80);
    }
  }, [open, reload]);

  // Esc puts the pad away. Flush any pending edit first so nothing is lost.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      void flushEditing();
      onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingId, editingText, onClose]);

  const flushEditing = useCallback(async () => {
    if (saveTimer.current !== null) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    if (!editingId || !editingText.trim()) return;
    try {
      await updateNote(editingId, { content: editingText });
      setNotes((prev) => prev.map((n) => (n.id === editingId ? { ...n, content: editingText } : n)));
    } catch {
      setError(t('notes.saveFailed'));
    }
  }, [editingId, editingText, t]);

  const scheduleSave = (noteId: string, text: string) => {
    setEditingId(noteId);
    setEditingText(text);
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(async () => {
      saveTimer.current = null;
      if (!text.trim()) return;
      try {
        await updateNote(noteId, { content: text });
        setNotes((prev) => prev.map((n) => (n.id === noteId ? { ...n, content: text } : n)));
      } catch {
        setError(t('notes.saveFailed'));
      }
    }, SAVE_DEBOUNCE_MS);
  };

  const addNote = async () => {
    const content = draft.trim();
    if (!content) return;
    try {
      await createNote({ content });
      setDraft('');
      await reload();
    } catch {
      setError(t('notes.saveFailed'));
    }
  };

  const togglePin = async (note: Note) => {
    try {
      await updateNote(note.id, { pinned: !note.pinned });
      await reload();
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

  const cycleColor = async (note: Note) => {
    const idx = note.color ? NOTE_COLORS.indexOf(note.color as (typeof NOTE_COLORS)[number]) : -1;
    const next = NOTE_COLORS[(idx + 1) % NOTE_COLORS.length];
    try {
      await updateNote(note.id, { color: next });
      setNotes((prev) => prev.map((n) => (n.id === note.id ? { ...n, color: next } : n)));
    } catch {
      setError(t('notes.saveFailed'));
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          drag
          dragMomentum={false}
          initial={{ opacity: 0, y: 18, rotate: -1.5 }}
          animate={{ opacity: 1, y: 0, rotate: -0.6 }}
          exit={{ opacity: 0, y: 14, rotate: -1.5 }}
          transition={{ type: 'spring', stiffness: 260, damping: 26 }}
          className="fixed bottom-6 right-6 z-40 w-[min(22rem,calc(100vw-3rem))] pointer-events-auto select-text"
          style={{ boxShadow: '0 18px 40px -18px rgba(45,41,38,0.55)' }}
        >
          <div className="rounded-sm border border-[#2d2926]/25 bg-[#fcfaf7]">
            {/* Drag handle doubles as the title bar. */}
            <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[#2d2926]/15 bg-[#ebd7c4]/60 cursor-grab active:cursor-grabbing">
              <span className="text-[0.7rem] font-sans tracking-[0.18em] uppercase text-[#2d2926]/75">
                {t('notes.padTitle')}
              </span>
              <button
                type="button"
                onClick={() => {
                  void flushEditing();
                  onClose();
                }}
                aria-label={t('notes.close')}
                className="p-1 text-[#2d2926]/60 hover:text-[#a65d5d] transition-colors"
              >
                <X size={14} />
              </button>
            </div>

            <div className="p-3 space-y-2.5 max-h-[22rem] overflow-y-auto">
              <div className="flex items-start gap-2">
                <textarea
                  ref={draftRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                      e.preventDefault();
                      void addNote();
                    }
                  }}
                  rows={2}
                  placeholder={t('notes.padPlaceholder')}
                  className="flex-1 resize-none bg-transparent text-sm leading-relaxed text-[#1a1a1a] placeholder:text-[#2d2926]/40 border-b border-dashed border-[#2d2926]/25 focus:outline-none focus:border-[#8c6239] py-1"
                />
                <button
                  type="button"
                  onClick={() => void addNote()}
                  disabled={!draft.trim()}
                  aria-label={t('notes.add')}
                  className="mt-1 p-1.5 rounded-sm text-[#2d2926]/70 hover:text-[#8c6239] disabled:opacity-30 transition-colors"
                >
                  <Plus size={16} />
                </button>
              </div>

              {error && <p className="text-[0.7rem] font-sans text-[#a65d5d]">{error}</p>}

              {notes.length === 0 && !error && (
                <p className="text-[0.75rem] font-sans text-[#2d2926]/50 py-2">{t('notes.padEmpty')}</p>
              )}

              {notes.map((note) => (
                <div
                  key={note.id}
                  className="group rounded-sm border border-[#2d2926]/15 bg-[#fcfaf7] p-2"
                  style={{ borderLeft: `3px solid ${COLOR_HEX[note.color ?? 'parchment']}` }}
                >
                  <textarea
                    defaultValue={note.content}
                    onChange={(e) => scheduleSave(note.id, e.target.value)}
                    onBlur={() => void flushEditing()}
                    rows={Math.min(5, Math.max(1, note.content.split('\n').length))}
                    className="w-full resize-none bg-transparent text-sm leading-relaxed text-[#1a1a1a] focus:outline-none"
                  />
                  <div className="flex items-center justify-end gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => void cycleColor(note)}
                      aria-label={t('notes.color')}
                      className="w-3.5 h-3.5 rounded-full border border-[#2d2926]/30"
                      style={{ background: COLOR_HEX[note.color ?? 'parchment'] }}
                    />
                    <button
                      type="button"
                      onClick={() => void togglePin(note)}
                      aria-label={t('notes.pin')}
                      className={`p-1 transition-colors ${note.pinned ? 'text-[#8c6239]' : 'text-[#2d2926]/50 hover:text-[#8c6239]'}`}
                    >
                      <Pin size={13} fill={note.pinned ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void remove(note)}
                      aria-label={t('notes.delete')}
                      className="p-1 text-[#2d2926]/50 hover:text-[#a65d5d] transition-colors"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
