import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { KeyRound, Shield, Sparkles, UserPlus, LogIn, Lock, Feather } from 'lucide-react';
import { apiLogin, apiSignup } from '../utils/api';
import { useI18n } from '../i18n';

interface DeskUnlockModalProps {
  isOpen: boolean;
  suggestedUsername?: string;
  onSuccess: () => void;
}

export default function DeskUnlockModal({ isOpen, suggestedUsername, onSuccess }: DeskUnlockModalProps) {
  const { t } = useI18n();
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [username, setUsername] = useState(suggestedUsername || 'Ludwig');
  const [password, setPassword] = useState('');
  const [penName, setPenName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (suggestedUsername) {
      setUsername(suggestedUsername);
    }
  }, [suggestedUsername]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setErrorCode(null);
    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setError(t('auth.missing_fields'));
      return;
    }

    setIsLoading(true);
    try {
      if (mode === 'login') {
        await apiLogin({ username: cleanUser, password });
      } else {
        await apiSignup({ username: cleanUser, password, pen_name: penName.trim() || cleanUser });
      }
      onSuccess();
    } catch (err: any) {
      setErrorCode(err?.code || null);
      setError(err?.code ? err.message : t('auth.unlockFailed'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs select-none">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 16 }}
        transition={{ type: 'spring', stiffness: 280, damping: 26 }}
        className="relative w-full max-w-md bg-[#241a14] text-[#ede2d4] rounded-2xl p-7 shadow-[0_20px_50px_rgba(0,0,0,0.55)] border border-[#c4a484]/20 overflow-hidden"
        style={{
          fontFamily: '"Noto Serif TC", serif',
          backgroundImage: 'radial-gradient(ellipse at top, #32241c 0%, #211812 100%)',
        }}
      >
        {/* Subtle gold trim line */}
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-[#c4a484] to-transparent opacity-35" />

        {/* Header with Wax Seal Stamp visual */}
        <div className="flex items-center gap-3.5 border-b border-[#c4a484]/12 pb-4 mb-5">
          <div className="w-12 h-12 rounded-full bg-[#3a2520] border border-[#b07a62]/35 flex items-center justify-center shrink-0 shadow-inner">
            <Lock className="w-5 h-5 text-[#d4a088]" strokeWidth={1.75} />
          </div>
          <div>
            <h2 className="text-xl font-semibold font-serif text-[#e6d3bf] tracking-tight flex items-center gap-2">
              <span>Vellichor</span>
              <span className="text-xs font-sans font-normal text-[#c4a484]/60 px-1.5 py-0.5 rounded-md border border-[#c4a484]/20">
                AES-256
              </span>
            </h2>
            <p className="text-xs text-[#ebd7c4]/60 font-sans mt-0.5">
              {mode === 'login' ? t('auth.loginSubtitle') : t('auth.signupSubtitle')}
            </p>
          </div>
        </div>

        {/* Tab switch between Login & Signup */}
        <div className="flex rounded-xl bg-black/25 p-1 mb-5 border border-[#c4a484]/12">
          <button
            type="button"
            onClick={() => { setMode('login'); setError(null); }}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-sans font-medium rounded-lg transition-all cursor-pointer ${
              mode === 'login'
                ? 'bg-[#3a2a20] text-[#ede2d4] shadow-xs border border-[#c4a484]/25 font-semibold'
                : 'text-[#ebd7c4]/50 hover:text-[#ede2d4]'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>{t('auth.loginTab')}</span>
          </button>
          <button
            type="button"
            onClick={() => { setMode('signup'); setError(null); }}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-sans font-medium rounded-lg transition-all cursor-pointer ${
              mode === 'signup'
                ? 'bg-[#3a2a20] text-[#ede2d4] shadow-xs border border-[#c4a484]/25 font-semibold'
                : 'text-[#ebd7c4]/50 hover:text-[#ede2d4]'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{t('auth.signupTab')}</span>
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-sans text-[#ebd7c4]/65 flex items-center gap-1">
              <span>{t('auth.username')}</span>
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => { setUsername(e.target.value); setError(null); }}
              placeholder={t('auth.usernamePlaceholder')}
              autoFocus={!username}
              className="w-full leather-input bg-[#1f1611] border border-[#c4a484]/20 rounded-lg px-3.5 py-2.5 text-sm text-[#ede2d4] placeholder-[#ebd7c4]/25 transition-colors focus:outline-none focus:border-[#c4a484]/55 focus:ring-2 focus:ring-[#c4a484]/10 font-serif"
              disabled={isLoading}
              required
            />
          </div>

          {mode === 'signup' && (
            <div className="space-y-1.5">
              <label className="text-xs font-sans text-[#ebd7c4]/65 flex items-center gap-1">
                <span>{t('auth.penName')}</span>
              </label>
              <input
                type="text"
                value={penName}
                onChange={(e) => setPenName(e.target.value)}
                placeholder={t('auth.usernamePlaceholder')}
                className="w-full leather-input bg-[#1f1611] border border-[#c4a484]/20 rounded-lg px-3.5 py-2.5 text-sm text-[#ede2d4] placeholder-[#ebd7c4]/25 transition-colors focus:outline-none focus:border-[#c4a484]/55 focus:ring-2 focus:ring-[#c4a484]/10 font-serif"
                disabled={isLoading}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-sans text-[#ebd7c4]/65 flex items-center gap-1">
              <KeyRound className="w-3.5 h-3.5 text-[#c4a484]/80" />
              <span>{t('auth.password')}</span>
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(null); }}
              placeholder={t('auth.passwordPlaceholder')}
              autoFocus={Boolean(username)}
              className="w-full leather-input bg-[#1f1611] border border-[#c4a484]/20 rounded-lg px-3.5 py-2.5 text-sm text-[#ede2d4] placeholder-[#ebd7c4]/25 transition-colors focus:outline-none focus:border-[#c4a484]/55 focus:ring-2 focus:ring-[#c4a484]/10 font-sans"
              disabled={isLoading}
              required
            />
          </div>

          {error && (
            <div className="text-xs text-[#e0a090] bg-[#3a1f1a]/50 border border-[#8a4a3a]/30 px-3 py-2.5 rounded-lg font-sans space-y-1.5">
              <div>{error}</div>
              {mode === 'signup' && errorCode === 'username_taken' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                    setErrorCode(null);
                  }}
                  className="mt-1 text-xs text-[#ebd7c4] hover:text-white underline font-medium flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <LogIn className="w-3 h-3" />
                  <span>{t('auth.switchToLogin')}</span>
                </button>
              )}
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 px-4 bg-[#7d5639] hover:bg-[#8a6142] active:scale-98 text-[#f6ece1] rounded-lg font-sans font-medium text-sm transition-all shadow-sm cursor-pointer flex items-center justify-center gap-2 border border-[#c4a484]/25 disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-[#f6ece1]/80 border-t-transparent rounded-full animate-spin" />
                  <span>{t('auth.unlocking')}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-[#e8c9a0]/80" />
                  <span>{mode === 'login' ? t('auth.unlock') : t('auth.register')}</span>
                </>
              )}
            </button>
          </div>
        </form>

        <div className="mt-4 pt-3 border-t border-[#c4a484]/10 text-center text-[10.5px] font-sans text-[#ebd7c4]/40">
          {t('auth.footer')}
        </div>
      </motion.div>
    </div>
  );
}
