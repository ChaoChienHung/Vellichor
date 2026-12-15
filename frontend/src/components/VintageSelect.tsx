import { useEffect, useId, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, ChevronDown } from 'lucide-react';

export interface VintageSelectOption<T extends string | number> {
  value: T;
  label: string;
}

interface VintageSelectProps<T extends string | number> {
  value: T;
  options: VintageSelectOption<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
  /** Classes for the trigger button; defaults to a soft paper pill. */
  triggerClassName?: string;
  align?: 'left' | 'center' | 'right';
}

/**
 * Paper-styled replacement for a native <select>, so the popup matches the
 * Vellichor look instead of the OS menu. Implements the listbox keyboard
 * pattern: arrows / Home / End move, Enter / Space pick, Escape closes.
 */
export default function VintageSelect<T extends string | number>({
  value,
  options,
  onChange,
  ariaLabel,
  className = '',
  triggerClassName,
  align = 'left',
}: VintageSelectProps<T>) {
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const selectedIndex = Math.max(0, options.findIndex(o => o.value === value));
  const selected = options[selectedIndex];

  useEffect(() => {
    if (!isOpen) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    listRef.current?.focus();
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, activeIndex]);

  const open = () => {
    setActiveIndex(selectedIndex);
    setIsOpen(true);
  };

  const close = (refocus = true) => {
    setIsOpen(false);
    if (refocus) triggerRef.current?.focus();
  };

  const pick = (index: number) => {
    const option = options[index];
    if (option) onChange(option.value);
    close();
  };

  const onListKeyDown = (e: React.KeyboardEvent) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActiveIndex(i => Math.min(options.length - 1, i + 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActiveIndex(i => Math.max(0, i - 1));
        break;
      case 'Home':
        e.preventDefault();
        setActiveIndex(0);
        break;
      case 'End':
        e.preventDefault();
        setActiveIndex(options.length - 1);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        pick(activeIndex);
        break;
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        close();
        break;
      case 'Tab':
        close(false);
        break;
    }
  };

  const alignClass =
    align === 'center' ? 'left-1/2 -translate-x-1/2' : align === 'right' ? 'right-0' : 'left-0';

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={`${id}-list`}
        aria-label={ariaLabel}
        onClick={() => (isOpen ? close() : open())}
        onKeyDown={e => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            open();
          }
        }}
        className={
          triggerClassName ??
          'inline-flex items-center gap-1.5 rounded-full border border-[#2d2926]/12 bg-[#fffdf9] px-3 py-1 text-sm text-[#2d2926] transition-colors hover:border-[#c4a484]/60 hover:bg-[#f7f0e6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c4a484]/30 cursor-pointer'
        }
      >
        <span>{selected?.label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-[#c4a484] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.ul
            ref={listRef}
            id={`${id}-list`}
            role="listbox"
            tabIndex={-1}
            aria-label={ariaLabel}
            aria-activedescendant={`${id}-opt-${activeIndex}`}
            onKeyDown={onListKeyDown}
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className={`absolute top-full z-50 mt-2 max-h-64 min-w-[7.5rem] overflow-y-auto rounded-2xl border border-[#2d2926]/8 bg-[#fffdf9]/95 p-1.5 backdrop-blur-sm focus:outline-none ${alignClass}`}
            style={{ boxShadow: '0 12px 32px rgba(45, 41, 38, 0.12), 0 2px 6px rgba(45, 41, 38, 0.06)' }}
          >
            {options.map((option, index) => {
              const isSelected = index === selectedIndex;
              const isActive = index === activeIndex;
              return (
                <li
                  key={String(option.value)}
                  id={`${id}-opt-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => pick(index)}
                  className={`flex cursor-pointer items-center justify-between gap-3 whitespace-nowrap rounded-xl px-3 py-1.5 font-serif text-sm transition-colors ${
                    isSelected
                      ? 'bg-[#ebd7c4]/55 text-[#2d2926] font-semibold'
                      : isActive
                        ? 'bg-[#ebd7c4]/30 text-[#2d2926]'
                        : 'text-[#2d2926]/75'
                  }`}
                >
                  <span>{option.label}</span>
                  {isSelected && <Check className="h-3.5 w-3.5 text-[#a07a58]" />}
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
