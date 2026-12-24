import type { CSSProperties } from 'react';
import type { MessageKey } from '../i18n/messages';
import { InkSettings } from '../types';

export const DEFAULT_INK_SETTINGS: InkSettings = {
  color: '#1a1a1a',
  colorName: '漆夜墨黑',
  fontFamily: '"Noto Serif TC", "EB Garamond", serif',
  fontName: '典雅宋體',
  fontSize: 'md',
};

export const INK_COLOR_PRESETS = [
  { color: '#1a1a1a', name: '漆夜墨黑', desc: '經典深邃', border: 'border-[#1a1a1a]', bg: 'bg-[#1a1a1a]' },
  { color: '#1b365d', name: '深海靛藍', desc: '沉靜幽藍', border: 'border-[#1b365d]', bg: 'bg-[#1b365d]' },
  { color: '#7b182b', name: '宮廷緋紅', desc: '熱烈硃砂', border: 'border-[#7b182b]', bg: 'bg-[#7b182b]' },
  { color: '#6e4620', name: '古木赭褐', desc: '歲月暖褐', border: 'border-[#6e4620]', bg: 'bg-[#6e4620]' },
  { color: '#1b4332', name: '松針苔綠', desc: '清新深綠', border: 'border-[#1b4332]', bg: 'bg-[#1b4332]' },
  { color: '#301e43', name: '皇室紫羅蘭', desc: '尊貴高雅', border: 'border-[#301e43]', bg: 'bg-[#301e43]' },
];

/** `name` is what gets stored, so renaming one loses the choice of anyone using it. */
export const INK_FONT_PRESETS = [
  { fontFamily: '"Noto Serif TC", "EB Garamond", serif', name: '典雅宋體' },
  { fontFamily: '"LXGW WenKai TC", "Kaiti TC", DFKai-SB, serif', name: '行草筆墨' },
  { fontFamily: '"Special Elite", "UoqMunThenKhung", "Noto Serif TC", monospace', name: '復古打字機' },
  { fontFamily: '"Noto Sans TC", sans-serif', name: '現代清秀' },
  { fontFamily: '"LXGW Marker Gothic", "Noto Sans TC", sans-serif', name: '麥克筆' },
  { fontFamily: '"WDXL Lubrifont TC", "Noto Sans TC", sans-serif', name: '老招牌' },
];

const STORAGE_KEY = 'vellichor_ink_settings';

export function getStoredInkSettings(): InkSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      // The font behind a preset can change; the stored name says which preset was chosen.
      const preset = INK_FONT_PRESETS.find((p) => p.name === parsed.fontName);
      return { ...DEFAULT_INK_SETTINGS, ...parsed, ...(preset ? { fontFamily: preset.fontFamily } : {}) };
    }
  } catch (e) {}
  return DEFAULT_INK_SETTINGS;
}

export function saveStoredInkSettings(settings: InkSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (e) {}
}

const INK_TEXT_SIZE = { sm: '0.9375rem', md: '1.0625rem', lg: '1.1875rem' } as const;

/** Applies the chosen text size to entry text: overrides the token `text-base` reads from. */
export function inkTextSize(settings?: InkSettings): CSSProperties {
  return { '--text-base': INK_TEXT_SIZE[settings?.fontSize ?? 'md'] } as CSSProperties;
}

type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

/** Display name of the ink colour in the current UI language (stored colorName is legacy). */
export function inkColorLabel(settings: InkSettings, t: Translate): string {
  const idx = INK_COLOR_PRESETS.findIndex((p) => p.color.toLowerCase() === settings.color.toLowerCase());
  return idx === -1 ? t('ink.customColor') : t(`ink.color.${idx}` as MessageKey);
}

/** Display name of the ink font in the current UI language. */
export function inkFontLabel(settings: InkSettings, t: Translate): string {
  const idx = INK_FONT_PRESETS.findIndex((p) => p.fontFamily === settings.fontFamily);
  return idx === -1 ? settings.fontName : t(`ink.font.${idx}` as MessageKey);
}
