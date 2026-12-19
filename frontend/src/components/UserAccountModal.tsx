import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Settings, KeyRound, ScrollText, Lock, CheckCircle, RefreshCcw, LogOut, Languages, X, PenLine } from 'lucide-react';
import { UserProfile } from '../types';
import { useI18n, LANGUAGES } from '../i18n';

interface UserAccountModalProps {
  currentUser: UserProfile;
  securityLogs: string[];
  onUpdateUser: (updated: Partial<UserProfile>) => void;
  onClose: () => void;
  onRekey: (oldPass: string, newPass: string) => Promise<boolean>;
  onLogout?: () => void;
}

/**
 * Settings (formerly 執筆人證): interface language, pen name, master password
 * re-key and the session security log. Soft parchment palette: low-contrast
 * borders, no black panels.
 */
export default function UserAccountModal({
  currentUser,
  securityLogs,
  onUpdateUser,
  onClose,
  onRekey,
  onLogout
}: UserAccountModalProps) {
  const { t, lang, setLang } = useI18n();
  const [penName, setPenName] = useState(currentUser.penName);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordFeedback, setPasswordFeedback] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [isRekeying, setIsRekeying] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUser({ penName });
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  const handlePasswordRewrite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPassword || !newPassword) {
      setPasswordFeedback(t('settings.rekeyMissing'));
      return;
    }
    setIsRekeying(true);
    onRekey(oldPassword, newPassword)
      .then((success) => {
        if (success) {
          setPasswordFeedback(t('settings.rekeySuccess'));
          setOldPassword('');
          setNewPassword('');
        } else {
          setPasswordFeedback(t('settings.rekeyWrong'));
        }
      })
      .catch(() => {
        setPasswordFeedback(t('settings.rekeyError'));
      })
      .finally(() => {
        setIsRekeying(false);
        setTimeout(() => setPasswordFeedback(null), 5000);
      });
  };

  const panel = 'rounded-xl border border-leather/10 bg-parchment/15 p-4 shadow-[0_1px_2px_rgba(45,41,38,0.04)]';
  const heading = 'text-sm font-semibold text-leather/90 flex items-center gap-1.5 mb-3';
  const fieldLabel = 'text-xs font-medium text-leather/65';
  const input = 'w-full bg-paper/90 border border-leather/15 rounded-lg px-3 py-1.5 text-sm text-leather placeholder-leather/35 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors';
  const primaryButton = 'px-4 py-1.5 bg-leather/90 hover:bg-leather text-paper text-xs font-medium rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-leather/40 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 12 }}
        transition={{ type: 'spring', stiffness: 260, damping: 26 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="relative w-full max-w-2xl bg-paper border border-leather/10 rounded-3xl shadow-[0_24px_60px_rgba(45,41,38,0.18)] text-leather font-serif overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 pt-5 pb-4 border-b border-leather/8">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-parchment/45 flex items-center justify-center">
              <Settings className="w-[18px] h-[18px] text-sepia" />
            </div>
            <div>
              <h2 id="settings-title" className="text-lg font-semibold tracking-tight text-leather">{t('settings.title')}</h2>
              <p className="text-[11px] font-sans text-leather/55">{t('settings.subtitle')}</p>
            </div>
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 px-5 sm:px-6 py-5 max-h-[68vh] overflow-y-auto">
          <div className="space-y-4">
            {/* Interface language */}
            <section className={panel} aria-labelledby="settings-language">
              <h3 id="settings-language" className={heading}>
                <Languages className="w-4 h-4 text-sepia" />
                <span>{t('settings.language')}</span>
              </h3>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-parchment/25 border border-leather/8" role="radiogroup" aria-labelledby="settings-language">
                {LANGUAGES.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={lang === option.value}
                    lang={option.value}
                    onClick={() => setLang(option.value)}
                    className={`px-3 py-1.5 rounded-md text-xs font-sans transition-all cursor-pointer ${
                      lang === option.value
                        ? 'bg-paper text-leather shadow-[0_1px_3px_rgba(45,41,38,0.12)] font-semibold'
                        : 'text-leather/60 hover:text-leather'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] font-sans text-leather/50 mt-2 leading-relaxed">{t('settings.languageHint')}</p>
            </section>

            {/* Pen name */}
            <form onSubmit={handleSaveProfile} className={`${panel} space-y-3`}>
              <h3 className={heading}>
                <PenLine className="w-4 h-4 text-sepia" />
                <span>{t('settings.profile')}</span>
              </h3>

              <div className="space-y-1">
                <span className={fieldLabel}>{t('settings.username')}</span>
                <div className="w-full bg-parchment/20 border border-leather/8 rounded-lg px-3 py-1.5 text-sm text-leather/70 font-mono">
                  {currentUser.username}
                </div>
              </div>

              <label className="block space-y-1">
                <span className={fieldLabel}>{t('settings.penName')}</span>
                <input
                  type="text"
                  value={penName || ''}
                  onChange={(e) => setPenName(e.target.value)}
                  className={input}
                  required
                />
              </label>

              <div className="bg-parchment/20 px-3 py-2 border border-leather/8 rounded-lg text-center">
                <div className="text-[10px] font-sans text-leather/45">{t('settings.signaturePreview')}</div>
                <div
                  className="text-3xl text-sepia min-h-11 flex items-center justify-center py-0.5 leading-normal"
                  style={{ fontFamily: '"Great Vibes", "Alex Brush", cursive' }}
                >
                  {penName || 'Ludwig'}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button type="submit" className={primaryButton}>
                  {isSaved ? <CheckCircle className="w-3.5 h-3.5" /> : <RefreshCcw className="w-3.5 h-3.5" />}
                  <span>{t('settings.savePenName')}</span>
                </button>
                {isSaved && (
                  <span className="text-[11px] font-sans text-sepia">{t('settings.saved')}</span>
                )}
              </div>
            </form>
          </div>

          <div className="space-y-4">
            {/* Master password re-key */}
            <form onSubmit={handlePasswordRewrite} className={`${panel} space-y-3`}>
              <h3 className={heading}>
                <KeyRound className="w-4 h-4 text-sepia" />
                <span>{t('settings.rekey')}</span>
              </h3>
              <p className="text-[11px] font-sans text-leather/55 leading-relaxed">
                {t('settings.rekeyHint')}
              </p>

              <input
                type="password"
                placeholder={t('settings.oldPassword')}
                aria-label={t('settings.oldPassword')}
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                className={input}
                autoComplete="current-password"
                required
              />
              <input
                type="password"
                placeholder={t('settings.newPassword')}
                aria-label={t('settings.newPassword')}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={input}
                autoComplete="new-password"
                required
              />

              <button type="submit" disabled={isRekeying} className={`${primaryButton} w-full`}>
                <Lock className="w-3.5 h-3.5" />
                <span>{isRekeying ? t('settings.rekeying') : t('settings.rekeyRun')}</span>
              </button>

              {passwordFeedback && (
                <div role="status" className="text-[11px] font-sans text-leather/80 leading-relaxed text-center bg-parchment/25 p-2 rounded-lg border border-leather/8">
                  {passwordFeedback}
                </div>
              )}
            </form>

            {/* Session security log */}
            <section className={panel}>
              <h3 className={heading}>
                <ScrollText className="w-4 h-4 text-sepia" />
                <span>{t('settings.logs')}</span>
              </h3>
              <p className="text-[11px] font-sans text-leather/55 leading-relaxed mb-2">
                {t('settings.logsHint')}
              </p>
              <div className="bg-parchment/15 border border-leather/8 p-2.5 rounded-lg font-mono text-[10px] text-leather/70 space-y-1 overflow-y-auto h-[120px] select-text">
                {securityLogs.length > 0 ? (
                  securityLogs.map((log, idx) => (
                    <div key={idx} className="break-all border-b border-leather/5 pb-1 last:border-0">
                      {log}
                    </div>
                  ))
                ) : (
                  <div className="text-leather/40 font-sans text-center pt-9">
                    {t('settings.noLogs')}
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-leather/8 px-5 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <span className="hidden sm:inline text-[11px] font-sans text-leather/45">
            {t('settings.footer')}
          </span>
          <div className="flex items-center gap-2 ml-auto">
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-rouge/8 hover:bg-rouge/15 text-rouge text-xs font-medium rounded-lg border border-rouge/20 transition-colors cursor-pointer"
                title={t('settings.logoutTitle')}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t('settings.logout')}</span>
              </button>
            )}
            <button type="button" onClick={onClose} className={primaryButton}>
              {t('common.close')}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
