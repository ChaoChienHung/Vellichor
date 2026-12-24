import type { MessageKey } from '../i18n/messages';

export const SIGNATURE_STYLES = ['script', 'pen', 'brush', 'chop', 'wax', 'type'] as const;
export type SignatureStyle = (typeof SIGNATURE_STYLES)[number];

const STORAGE_KEY = 'vellichor_signature_style';

/** How signatures are drawn, for every entry. A display preference of this browser, like the ink. */
export function getStoredSignatureStyle(): SignatureStyle {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (SIGNATURE_STYLES.includes(raw as SignatureStyle)) return raw as SignatureStyle;
  } catch {
    // Storage blocked: use the default.
  }
  return 'script';
}

export function saveStoredSignatureStyle(style: SignatureStyle): void {
  try {
    localStorage.setItem(STORAGE_KEY, style);
  } catch {
    // Storage blocked: the choice lasts until reload.
  }
}

export const signatureStyleKey = (style: SignatureStyle) => `signature.style.${style}` as MessageKey;
