/**
 * Fonts for the ink and signature styles. Every ink font covers Traditional
 * Chinese itself: a stack that leans on a system font (KaiTi, Courier New) turns
 * into another style, or into two styles in one line, on machines without it.
 *
 * Added after the first render so this large stylesheet never holds up the desk.
 * The browser then fetches only the font files that visible text needs.
 */
const STYLESHEET =
  'https://fonts.googleapis.com/css2?family=LXGW+WenKai+TC:wght@400;700&family=Special+Elite&family=UoqMunThenKhung&family=LXGW+Marker+Gothic&family=WDXL+Lubrifont+TC&family=Homemade+Apple&family=Mr+Dafoe&family=Yuji+Boku&family=Kaisei+Decol:wght@400&display=swap';

export function loadWebFonts(): void {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = STYLESHEET;
  document.head.append(link);
}

/** Entries written before the web fonts name only system Kai fonts; put the web one first. */
export function withWebKai(fontFamily: string): string {
  return /kaiti|dfkai/i.test(fontFamily) ? `"LXGW WenKai TC", ${fontFamily}` : fontFamily;
}
