import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check, PenLine, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { SIGNATURE_STYLES, signatureStyleKey, type SignatureStyle } from '../utils/signatureStyle';
import Signature from './Signature';

interface SignatureModalProps {
  penName: string;
  signatureStyle: SignatureStyle;
  onSave: (penName: string, style: SignatureStyle) => void;
  onClose: () => void;
}

/** Opened by the wax seal on the desk: the name entries are signed with, and how it is drawn. */
export default function SignatureModal({ penName, signatureStyle, onSave, onClose }: SignatureModalProps) {
  const { t } = useI18n();
  const [name, setName] = useState(penName);
  const [style, setStyle] = useState<SignatureStyle>(signatureStyle);
  const shownName = name.trim() || penName;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.isComposing) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(shownName, style);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-leather/40 backdrop-blur-sm">
      <motion.form
        onSubmit={handleSubmit}
        initial={{ opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 12 }}
        transition={{ type: 'spring', stiffness: 260, damping: 26 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="signature-title"
        className="relative w-full max-w-xl max-h-[calc(100dvh-1.5rem)] flex flex-col bg-paper border border-leather/10 rounded-3xl shadow-[0_24px_60px_rgba(45,41,38,0.18)] text-leather font-serif overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 pt-5 pb-4 border-b border-leather/8 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-parchment/45 flex items-center justify-center">
              <PenLine className="w-[18px] h-[18px] text-sepia" />
            </div>
            <h2 id="signature-title" className="text-lg font-semibold tracking-tight">{t('signature.title')}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            title={t('common.close')}
            className="p-1.5 rounded-lg text-leather/50 hover:text-leather hover:bg-leather/5 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 sm:px-6 py-5 space-y-5 overflow-y-auto">
          <label className="block space-y-1.5">
            <span className="block text-sm font-semibold text-leather/80">{t('signature.name')}</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-paper border border-leather/15 rounded-lg px-3 py-2 text-base focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
              required
            />
            <span className="block text-xs font-sans text-leather/55">{t('signature.nameHint')}</span>
          </label>

          <div className="space-y-1.5">
            <span id="signature-styles" className="block text-sm font-semibold text-leather/80">{t('signature.style')}</span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5" role="radiogroup" aria-labelledby="signature-styles">
              {SIGNATURE_STYLES.map((option) => {
                const selected = option === style;
                return (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={t(signatureStyleKey(option))}
                    onClick={() => setStyle(option)}
                    className={`relative min-w-0 rounded-xl border px-2 pt-2 pb-2 flex flex-col items-center transition-colors cursor-pointer ${
                      selected ? 'border-leather/70 bg-parchment/35 ring-2 ring-sepia/30' : 'border-leather/12 bg-white/60 hover:bg-parchment/20'
                    }`}
                  >
                    <span className="h-20 w-full flex items-center justify-center text-center overflow-hidden">
                      {/* A little smaller than on the page, so a full name stays on one line */}
                      <span className="max-w-full" style={{ zoom: 0.8 }}>
                        <Signature name={shownName} variant={option} />
                      </span>
                    </span>
                    <span className="mt-1 text-xs font-sans text-leather/65">{t(signatureStyleKey(option))}</span>
                    {selected && <Check className="absolute top-2 right-2 w-4 h-4 text-sepia" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="border-t border-leather/8 px-5 sm:px-6 py-3.5 flex items-center justify-end gap-2 shrink-0">
          <button type="button" onClick={onClose} className="px-4 py-1.5 text-xs font-medium rounded-lg border border-leather/15 hover:bg-leather/5 transition-colors cursor-pointer">
            {t('common.cancel')}
          </button>
          <button type="submit" className="px-4 py-1.5 bg-leather/90 hover:bg-leather text-paper text-xs font-medium rounded-lg transition-colors cursor-pointer">
            {t('signature.apply')}
          </button>
        </div>
      </motion.form>
    </div>
  );
}
