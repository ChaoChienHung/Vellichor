import { useId, type CSSProperties } from 'react';
import type { SignatureStyle } from '../utils/signatureStyle';

const CJK = /[\u3400-\u9fff\uf900-\ufaff]/;

/** The one or two letters a seal carries: "Ludwig Chao" → "LC". */
function initials(name: string): string {
  const words = name.split(/[\s._-]+/).filter(Boolean);
  return words.slice(0, 2).map((w) => [...w][0].toUpperCase()).join('');
}

const sealChars = (name: string) => [...name].filter((c) => CJK.test(c)).slice(0, 4);

/** Handwritten and typed styles. Latin letters come first; the later fonts supply Chinese. */
const WRITTEN: Partial<Record<SignatureStyle, { className: string; style: CSSProperties }>> = {
  script: {
    className: 'text-[34px] text-rouge',
    style: { fontFamily: '"Great Vibes", "Kaisei Decol", "LXGW WenKai TC", cursive' },
  },
  pen: {
    className: 'text-[25px] text-[#1b365d]',
    style: { fontFamily: '"Homemade Apple", "LXGW WenKai TC", cursive', transform: 'rotate(-4deg) skewX(-6deg)' },
  },
  brush: {
    className: 'text-[36px] text-[#1a1a1a]',
    style: { fontFamily: '"Mr Dafoe", "Yuji Boku", "LXGW WenKai TC", cursive', transform: 'rotate(-2deg)' },
  },
  type: {
    className: 'text-[21px] text-[#2d2926] tracking-[0.06em]',
    style: { fontFamily: '"Special Elite", "UoqMunThenKhung", monospace' },
  },
};

/** Name seal cut in relief: Chinese reads top to bottom, right to left; other names use initials. */
function ChopSeal({ name }: { name: string }) {
  const cjk = sealChars(name);
  const chars = cjk.length ? cjk : [...initials(name)];
  const columns = cjk.length > 2 ? 2 : 1;
  const rows = cjk.length ? Math.ceil(chars.length / columns) : 1;
  const cols = cjk.length ? columns : chars.length;
  const cell = cjk.length ? (rows === 1 ? 40 : 25) : cols === 1 ? 40 : 25;
  const height = cjk.length ? Math.max(rows * cell, 40) : 44;
  const width = Math.max(cols * cell, cjk.length ? cell : 44);
  return (
    <svg viewBox={`0 0 ${width + 12} ${height + 12}`} width={width + 12} height={height + 12} aria-hidden="true" className="-rotate-2">
      <rect x="1" y="1" width={width + 10} height={height + 10} rx="4" fill="#a8322a" />
      <rect x="3.6" y="3.6" width={width + 4.8} height={height + 4.8} rx="2.4" stroke="#fbf3e6" strokeWidth="1.1" fill="none" />
      {chars.map((ch, i) => {
        const col = cjk.length ? cols - 1 - Math.floor(i / rows) : i;
        const row = cjk.length ? i % rows : 0;
        // Three characters: the last one takes the whole left column.
        const alone = cjk.length === 3 && i === 2;
        return (
          <text
            key={i}
            x={6 + (col + 0.5) * (width / cols)}
            y={6 + (alone ? height / 2 : (row + 0.5) * (height / rows))}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={cell * 0.92}
            fill="#fbf3e6"
            fontFamily='"UoqMunThenKhung", "Noto Serif TC", serif'
          >
            {ch}
          </text>
        );
      })}
    </svg>
  );
}

/** Same burgundy wax as the seal on the desk, pressed with the writer's own initial. */
function WaxSeal({ name }: { name: string }) {
  const uid = useId().replace(/:/g, '');
  const mark = sealChars(name)[0] ?? initials(name);
  return (
    <svg viewBox="0 0 72 72" width="66" height="66" aria-hidden="true" className="rotate-6 drop-shadow-[0_2px_2px_rgba(45,12,15,0.4)]">
      <defs>
        <radialGradient id={`wax-${uid}`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#b8474a" />
          <stop offset="0.55" stopColor="#7f2126" />
          <stop offset="1" stopColor="#4a1115" />
        </radialGradient>
        <radialGradient id={`bed-${uid}`} cx="0.6" cy="0.7" r="0.8">
          <stop offset="0" stopColor="#92292e" />
          <stop offset="1" stopColor="#5a1519" />
        </radialGradient>
      </defs>
      <path
        d="M36 3 C44 1 50 7 56 10 C64 13 69 20 68 29 C67 36 71 42 67 50 C63 58 56 60 50 65 C43 70 36 68 29 68 C20 69 14 63 9 57 C3 51 5 44 4 36 C3 27 5 19 12 13 C19 7 27 5 36 3 Z"
        fill={`url(#wax-${uid})`}
      />
      <circle cx="36" cy="36" r="23" fill={`url(#bed-${uid})`} stroke="#3c0d10" strokeOpacity="0.7" strokeWidth="1.4" />
      <path d="M17.5 50 A23.5 23.5 0 0 0 57 47" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <circle cx="36" cy="36" r="19" fill="none" stroke="#e7b9a8" strokeOpacity="0.35" strokeWidth="0.7" strokeDasharray="1.2 1.8" />
      <text x="36" y="37" textAnchor="middle" dominantBaseline="central" fontSize={mark.length > 1 ? 19 : 25} fontWeight="700" fill="#3c0d10" fontFamily='"EB Garamond", "Noto Serif TC", serif'>{mark}</text>
      <text x="35.4" y="36.2" textAnchor="middle" dominantBaseline="central" fontSize={mark.length > 1 ? 19 : 25} fontWeight="700" fill="#efc9bb" fontFamily='"EB Garamond", "Noto Serif TC", serif'>{mark}</text>
      <path d="M15 21 C19 14 25 11 31 9.5" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/** A pen name drawn in the chosen signature style. */
export default function Signature({ name, variant }: { name: string; variant: SignatureStyle }) {
  if (variant === 'chop' || variant === 'wax') {
    return (
      <span role="img" aria-label={name} className="inline-block leading-none">
        {variant === 'chop' ? <ChopSeal name={name} /> : <WaxSeal name={name} />}
      </span>
    );
  }
  const written = WRITTEN[variant]!;
  return (
    <span className={`inline-block max-w-full break-words leading-[1.25] ${written.className}`} style={written.style}>
      {name}
    </span>
  );
}
