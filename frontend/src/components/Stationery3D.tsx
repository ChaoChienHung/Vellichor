import React, { useId, useState } from 'react';
import { motion } from 'motion/react';
import { useI18n } from '../i18n';

/** One spring for a lifted object and its shadow, so they never drift apart. */
const LIFT_SPRING = { type: 'spring', stiffness: 260, damping: 22 } as const;

/**
 * Vintage fountain pen drawn as one SVG (cap → clip → bands → barrel →
 * section → two-tone nib), tip pointing down. Gradient ids come from useId so
 * several instances never clash. Its height follows the tray at each breakpoint.
 */
function FountainPen() {
  const uid = useId().replace(/:/g, '');
  const id = (name: string) => `${name}-${uid}`;
  return (
    <svg viewBox="0 0 30 224" fill="none" aria-hidden="true" className="shrink-0 h-51 lg:h-[204px] xl:h-[232px] 2xl:h-[262px] w-auto drop-shadow-[0_4px_5px_rgba(20,12,6,0.45)]">
      <defs>
        {/* Deep walnut-burgundy lacquer, lit from the left */}
        <linearGradient id={id('lacquer')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0d0806" />
          <stop offset="0.22" stopColor="#3a2218" />
          <stop offset="0.4" stopColor="#6b4330" />
          <stop offset="0.55" stopColor="#3d2419" />
          <stop offset="0.85" stopColor="#1a0f0a" />
          <stop offset="1" stopColor="#0a0604" />
        </linearGradient>
        <linearGradient id={id('section')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#050302" />
          <stop offset="0.38" stopColor="#2a1f19" />
          <stop offset="0.5" stopColor="#3b2e26" />
          <stop offset="1" stopColor="#050302" />
        </linearGradient>
        {/* Polished gold for trims */}
        <linearGradient id={id('gold')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6b4718" />
          <stop offset="0.3" stopColor="#d2a65e" />
          <stop offset="0.45" stopColor="#fff1d2" />
          <stop offset="0.6" stopColor="#d9b06c" />
          <stop offset="1" stopColor="#5e3d12" />
        </linearGradient>
        <linearGradient id={id('nib')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff4dc" />
          <stop offset="0.4" stopColor="#ddb06a" />
          <stop offset="0.8" stopColor="#9c6c2a" />
          <stop offset="1" stopColor="#5a3a12" />
        </linearGradient>
        <linearGradient id={id('plating')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#dcd8d0" />
          <stop offset="1" stopColor="#9a958c" />
        </linearGradient>
        <linearGradient id={id('gloss')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.15" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.85" stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Finial: domed gold crown with a lacquer jewel */}
      <path d="M9 9 C9 3.5 21 3.5 21 9 Z" fill={`url(#${id('gold')})`} />
      <ellipse cx="15" cy="6.4" rx="3.2" ry="1.6" fill="#2a1810" opacity="0.85" />
      <rect x="8.5" y="8.6" width="13" height="1.6" rx="0.8" fill={`url(#${id('gold')})`} />

      {/* Cap */}
      <path d="M7.5 10.2 H22.5 L23.5 72 H6.5 Z" fill={`url(#${id('lacquer')})`} />
      <rect x="10" y="12" width="1.6" height="58" rx="0.8" fill={`url(#${id('gloss')})`} />

      {/* Clip: tapered gold blade ending in a ball */}
      <path d="M13.4 11.5 H16.6 L16.2 58 Q15 61.5 13.8 58 Z" fill={`url(#${id('gold')})`} />
      <path d="M14.6 13 V56" stroke="#fff6e0" strokeOpacity="0.7" strokeWidth="0.5" />
      <circle cx="15" cy="60.2" r="2.3" fill={`url(#${id('gold')})`} />
      <circle cx="14.3" cy="59.5" r="0.7" fill="#fffaf0" opacity="0.8" />

      <g transform="translate(0 6)">
      {/* Cap bands: wide band between two hairlines */}
      <rect x="6.4" y="58.5" width="17.2" height="1" fill={`url(#${id('gold')})`} />
      <rect x="6.3" y="61" width="17.4" height="4.6" fill={`url(#${id('gold')})`} />
      <path d="M6.3 62.6 H23.7 M6.3 64 H23.7" stroke="#4a3010" strokeOpacity="0.35" strokeWidth="0.35" />

      {/* Cap lip and barrel joint */}
      <rect x="6.6" y="66" width="16.8" height="1.4" fill="#0a0604" />
      <rect x="7" y="67.4" width="16" height="1.2" fill={`url(#${id('gold')})`} />

      {/* Barrel, gently tapering */}
      <path d="M7 68.6 H23 L22 160 H8 Z" fill={`url(#${id('lacquer')})`} />
      <rect x="10.4" y="71" width="1.5" height="86" rx="0.75" fill={`url(#${id('gloss')})`} />
      </g>

      <g transform="translate(0 20)">
      <rect x="7.9" y="145" width="14.2" height="2.4" fill={`url(#${id('gold')})`} />

      {/* Grip section: concave black resin */}
      <path d="M8.6 147.4 H21.4 C20.2 156 19.8 162 19.6 168 H10.4 C10.2 162 9.8 156 8.6 147.4 Z" fill={`url(#${id('section')})`} />
      <path d="M11.4 150 C11.9 156 12 162 12 166" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="0.8" strokeLinecap="round" />
      <rect x="10" y="167.4" width="10" height="1.6" rx="0.4" fill={`url(#${id('gold')})`} />

      {/* Two-tone nib, tip down */}
      <path d="M10.4 169 H19.6 L21.2 176 C20.8 185 17.6 193 15 201 C12.4 193 9.2 185 8.8 176 Z" fill={`url(#${id('nib')})`} stroke="#5c3f15" strokeWidth="0.45" />
      <path d="M11.6 171 H18.4 L19.2 176.5 C18.6 182 16.8 186.5 15 190 C13.2 186.5 11.4 182 10.8 176.5 Z" fill={`url(#${id('plating')})`} opacity="0.92" />
      {/* Scroll engraving */}
      <path d="M12.2 175 C13.6 173.6 16.4 173.6 17.8 175 M12.6 178 C14 176.8 16 176.8 17.4 178" stroke="#8b8378" strokeWidth="0.35" fill="none" />
      {/* Breather hole and slit */}
      <circle cx="15" cy="181.5" r="1.35" fill="#140d08" stroke="#d4a76a" strokeWidth="0.35" />
      <path d="M15 182.8 V200.6" stroke="#140d08" strokeWidth="0.6" />
      {/* Iridium tip */}
      <circle cx="15" cy="200.8" r="0.9" fill="#b9b3a8" />
      </g>
    </svg>
  );
}

/**
 * Shadow an object casts on the desk. It lives outside the lifted body, so it
 * stays put while the object rises, and fades and spreads with the same spring.
 */
function ContactShadow({ lifted, tint = '30,12,8' }: { lifted: boolean; tint?: string }) {
  return (
    <motion.div
      aria-hidden="true"
      className="absolute inset-x-0 -bottom-2 h-1/2 rounded-full pointer-events-none"
      initial={false}
      animate={lifted
        ? { opacity: 0.45, scaleX: 1.12, y: 8, filter: 'blur(8px)' }
        : { opacity: 0.8, scaleX: 1, y: 0, filter: 'blur(4px)' }}
      transition={LIFT_SPRING}
      style={{ background: `radial-gradient(ellipse at center, rgba(${tint},0.75) 0%, rgba(${tint},0) 72%)` }}
    />
  );
}

export function PenTray3D({ onDraftClick }: { onDraftClick: () => void }) {
  const { t } = useI18n();
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div 
      className="relative flex flex-col items-center select-none shrink-0 pointer-events-auto"
      style={{ perspective: 1000 }}
    >
      {/* 3D Solid Carved Walnut Tray Base */}
      <div 
        className="relative w-44 h-20 sm:w-48 sm:h-22 lg:w-18 lg:h-56 xl:w-20 xl:h-64 2xl:w-22 2xl:h-72 rounded-3xl p-2.5 sm:p-3 flex items-center justify-center transition-all duration-300"
        style={{
          background: 'linear-gradient(145deg, #443226 0%, #2a1e16 60%, #1c140f 100%)',
          boxShadow: `
            0 20px 35px -8px rgba(20, 14, 10, 0.6),
            0 6px 16px rgba(0, 0, 0, 0.4),
            inset 0 2px 4px rgba(255, 255, 255, 0.15),
            inset 0 -3px 6px rgba(0, 0, 0, 0.6),
            inset 2px 0 4px rgba(255, 255, 255, 0.08)
          `,
          transform: 'rotateX(14deg) rotateY(-6deg) rotateZ(1deg)',
          transformStyle: 'preserve-3d',
        }}
      >
        {/* Recessed Carved Pen Channel / Well */}
        <div 
          className="absolute inset-2.5 rounded-2xl pointer-events-none"
          style={{
            background: 'linear-gradient(180deg, #18110b 0%, #241a13 50%, #150f0a 100%)',
            boxShadow: 'inset 0 6px 14px rgba(0,0,0,0.9), inset 0 -1px 3px rgba(255,255,255,0.08)',
          }}
        />

        {/* Polished Brass Inlay Trim Liners */}
        <div className="absolute inset-y-4 left-3 w-[1.5px] bg-gradient-to-b from-[#ebd7c4]/60 via-[#c4a484]/80 to-[#8b5e3c]/40 rounded-full opacity-60 hidden lg:block" />
        <div className="absolute inset-y-4 right-3 w-[1.5px] bg-gradient-to-b from-[#ebd7c4]/60 via-[#c4a484]/80 to-[#8b5e3c]/40 rounded-full opacity-60 hidden lg:block" />

        {/* ========================================================= */}
        {/* THE 3D VINTAGE MASTER FOUNTAIN PEN (Interactive Lift) */}
        {/* ========================================================= */}
        <div
          onClick={onDraftClick}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          className="relative cursor-pointer flex flex-col items-center justify-center focus:outline-none z-10 w-full h-full"
          title={t('stationery.penTitle')}
        >
          {/* Extended Invisible Hit Area to guarantee zero oscillation/flicker */}
          <div className="absolute -inset-4 z-30 pointer-events-auto" />

          {/* Dynamic Pen Contact & Hover Shadow inside the well */}
          <motion.div 
            className="absolute rounded-full pointer-events-none"
            animate={isHovered ? {
              opacity: 0.35,
              scaleY: 1.25,
              scaleX: 1.15,
              y: 12,
              filter: 'blur(7px)',
            } : {
              opacity: 0.75,
              scaleY: 1,
              scaleX: 1,
              y: 2,
              filter: 'blur(2.5px)',
            }}
            transition={{ type: 'spring', stiffness: 280, damping: 22 }}
            style={{
              width: '80%',
              height: '10px',
              background: 'radial-gradient(ellipse at center, rgba(10,5,2,0.95) 0%, rgba(10,5,2,0) 75%)',
            }}
          />

          {/* Animated Moving Pen Assembly (Lifts cleanly along Z axis without angular clipping) */}
          <motion.div
            className="flex flex-col items-center pointer-events-none rotate-[-90deg] lg:rotate-0"
            animate={isHovered ? {
              y: -8,
              scale: 1.03,
            } : {
              y: 0,
              scale: 1,
            }}
            transition={{ type: 'spring', stiffness: 280, damping: 22 }}
            style={{ 
              transformStyle: 'preserve-3d',
              willChange: 'transform',
            }}
          >
            <FountainPen />
          </motion.div>
        </div>
      </div>

      {/* 3D Embossed Brass Desk Plaque Badge ("執筆 • DRAFT") */}
      <motion.div 
        animate={isHovered ? { y: -3, scale: 1.05 } : { y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        className="mt-3 px-3 py-1 rounded-md flex items-center gap-1.5 cursor-pointer shadow-md select-none border border-[#f0d8b4]/60"
        style={{
          background: 'linear-gradient(180deg, #3d342c 0%, #1f1a16 100%)',
          boxShadow: '0 4px 8px rgba(0,0,0,0.4), inset 0 1px 1px rgba(255,255,255,0.2)',
        }}
        onClick={onDraftClick}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#d4a76a] shadow-[0_0_4px_#ffe4b3]" />
        <span className="text-[12px] font-serif font-bold text-[#ebd7c4] tracking-[0.14em] uppercase">
          {t('stationery.write')}
        </span>
      </motion.div>
    </div>
  );
}

export function WaxSealAndAudit3D({ onAuditClick }: { onAuditClick: () => void }) {
  const { t } = useI18n();
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div 
      className="relative flex flex-col items-center select-none shrink-0 pointer-events-auto"
      style={{ perspective: 1000 }}
    >
      <div 
        className="relative flex items-center justify-center cursor-pointer"
        onClick={onAuditClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        title={t('stationery.sealTitle')}
      >
        {/* Stationary hitbox: the only layer that takes the pointer */}
        <div className="absolute -inset-4 z-20 pointer-events-auto" />

        {/* 1. GENUINE 3D WAX SEAL (Thick Molten Burgundy Wax with Intaglio Relief) */}
        <div className="relative pointer-events-none">
        <ContactShadow lifted={isHovered} tint="45,12,15" />
        <motion.div 
          initial={false}
          animate={isHovered ? { y: -4, scale: 1.04 } : { y: 0, scale: 1 }}
          transition={LIFT_SPRING}
          className="relative w-15 h-15 sm:w-16 sm:h-16 xl:w-18 xl:h-18 rounded-full flex items-center justify-center"
          style={{
            background: 'radial-gradient(circle at 35% 30%, #a63d40 0%, #7a1f24 55%, #420f12 100%)',
            boxShadow: `
              0 2px 4px rgba(45, 12, 15, 0.45),
              inset 0 3px 6px rgba(255, 255, 255, 0.45),
              inset 0 -4px 8px rgba(20, 5, 6, 0.8),
              inset 3px 0 6px rgba(255, 255, 255, 0.2)
            `,
          }}
        >
          {/* Organic Wax Dripping Ring Lip (Poured Contour Edge) */}
          <div 
            className="absolute inset-1 rounded-full pointer-events-none"
            style={{
              border: '2.5px solid rgba(255,255,255,0.18)',
              boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.4)',
            }}
          />

          {/* Deep Intaglio Pressed Coin Bed */}
          <div 
            className="w-10 h-10 sm:w-11 sm:h-11 xl:w-13 xl:h-13 rounded-full flex items-center justify-center"
            style={{
              background: 'radial-gradient(circle at 40% 40%, #7e1e22 0%, #521114 80%, #38080a 100%)',
              boxShadow: `
                inset 0 4px 8px rgba(0,0,0,0.85),
                inset 0 -2px 4px rgba(255,255,255,0.25),
                0 1px 2px rgba(255,255,255,0.15)
              `,
            }}
          >
            {/* Embossed Monogram V with Deep 3D Chisel Bevel */}
            <span 
              className="font-serif font-black text-xl text-[#f7e6e6] select-none"
              style={{
                textShadow: `
                  0 2px 3px rgba(0,0,0,0.9),
                  0 -1px 1px rgba(255,255,255,0.4),
                  1px 1px 2px rgba(0,0,0,0.8)
                `,
              }}
            >
              V
            </span>
          </div>

          {/* Specular Glint Highlight on Wax Surface */}
          <div className="absolute top-2 left-3 w-4 h-2 rounded-full bg-white/35 blur-[1px] rotate-[-30deg] pointer-events-none" />
        </motion.div>
        </div>

        {/* 2. THE TURNED WOOD & SOLID BRASS SEAL STAMP HANDLE
            Tilts in the desk plane only: a 3D tilt would cut into the seal beside it. */}
        <div className="relative hidden lg:block pointer-events-none">
        <ContactShadow lifted={isHovered} />
        <motion.div 
          className="relative flex flex-col items-center"
          initial={false}
          animate={isHovered ? { y: -12, rotate: 5, scale: 1.04 } : { y: 0, rotate: 0, scale: 1 }}
          transition={LIFT_SPRING}
          style={{ transformOrigin: 'bottom center' }}
        >
          {/* Spherical Crown / Turned Knob */}
          <div 
            className="w-7 h-7 rounded-full"
            style={{
              background: 'radial-gradient(circle at 35% 30%, #8c5a38 0%, #52311c 60%, #29150a 100%)',
              boxShadow: '0 3px 6px rgba(0,0,0,0.45), inset 0 1px 2px rgba(255,255,255,0.3)',
            }}
          />

          {/* Ergonomic Turned Wooden Waist Neck */}
          <div 
            className="w-3.5 h-7 rounded-sm -my-1"
            style={{
              background: 'linear-gradient(90deg, #2b170c 0%, #693e22 40%, #8c5a38 60%, #2b170c 100%)',
              boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.15)',
            }}
          />

          {/* Solid Heavy Machined Brass Base Collar */}
          <div 
            className="w-8 h-4 rounded-b-md"
            style={{
              background: 'linear-gradient(180deg, #ffe0a3 0%, #c4964e 45%, #6e4d17 100%)',
              boxShadow: '0 1px 2px rgba(0,0,0,0.4), inset 0 1px 1px rgba(255,255,255,0.8)',
            }}
          >
            {/* Knurled Detail Rings */}
            <div className="w-full h-[1px] bg-black/30 mt-1" />
            <div className="w-full h-[1px] bg-black/30 mt-0.5" />
          </div>
        </motion.div>
        </div>
      </div>

      {/* 3D Embossed Brass Desk Plaque Badge ("設定 • SETTINGS") */}
      <motion.div 
        animate={isHovered ? { y: -3, scale: 1.05 } : { y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        className="mt-2 sm:mt-2.5 px-2.5 py-1 rounded-md flex items-center gap-1.5 cursor-pointer shadow-md select-none border border-[#f0d8b4]/60"
        style={{
          background: 'linear-gradient(180deg, #3d342c 0%, #1f1a16 100%)',
          boxShadow: '0 4px 8px rgba(0,0,0,0.4), inset 0 1px 1px rgba(255,255,255,0.2)',
        }}
        onClick={onAuditClick}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#d4a76a] shadow-[0_0_4px_#ffe4b3]" />
        <span className="text-[12px] font-serif font-bold text-[#ebd7c4] tracking-[0.14em] uppercase">
          {t('settings.title')}
        </span>
      </motion.div>
    </div>
  );
}

/**
 * Ink bottle drawn as one SVG: brass cap → glass collar → shouldered body.
 * The glass is a light, even wall around the ink; the ink follows the shape of
 * the bottle and its surface shows above the label. The label is packaging, not
 * interface text: it stays the same in every language and may be tiny, because
 * the plaque below the bottle is what names the tool.
 */
function InkBottle() {
  const uid = useId().replace(/:/g, '');
  const id = (name: string) => `${name}-${uid}`;
  return (
    <svg viewBox="0 0 76 96" fill="none" aria-hidden="true" className="w-16 h-20 sm:w-17 sm:h-21.5 xl:w-19 xl:h-24">
      <defs>
        <linearGradient id={id('brass')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7a531f" />
          <stop offset="0.25" stopColor="#d6a95f" />
          <stop offset="0.4" stopColor="#fbe6bb" />
          <stop offset="0.6" stopColor="#cb9c52" />
          <stop offset="1" stopColor="#6a4516" />
        </linearGradient>
        <linearGradient id={id('glass')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#b4bfc6" />
          <stop offset="0.14" stopColor="#eef3f5" />
          <stop offset="0.5" stopColor="#dbe3e7" />
          <stop offset="0.88" stopColor="#c6d0d6" />
          <stop offset="1" stopColor="#93a0a9" />
        </linearGradient>
        {/* Blue-black: reads as black, with a trace of blue where light passes through */}
        <linearGradient id={id('ink')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#05070c" />
          <stop offset="0.2" stopColor="#1b2436" />
          <stop offset="0.5" stopColor="#0c111c" />
          <stop offset="1" stopColor="#030408" />
        </linearGradient>
        <linearGradient id={id('surface')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a0f19" />
          <stop offset="1" stopColor="#33425e" />
        </linearGradient>
        <linearGradient id={id('paper')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e6d9bf" />
          <stop offset="0.3" stopColor="#fbf6ea" />
          <stop offset="0.7" stopColor="#f6eedd" />
          <stop offset="1" stopColor="#ddceb1" />
        </linearGradient>
      </defs>

      {/* Body: soft shoulders, flat foot */}
      <path d="M27 24 C27 30 6 28 6 42 V83 Q6 93 16 93 H60 Q70 93 70 83 V42 C70 28 49 30 49 24 Z" fill={`url(#${id('glass')})`} stroke="#6f7c85" strokeWidth="0.8" />

      {/* Ink, inset by the thickness of the glass, with an elliptical surface */}
      <path d="M10.5 45 V81 Q10.5 88 18 88 H58 Q65.5 88 65.5 81 V45 Z" fill={`url(#${id('ink')})`} />
      <ellipse cx="38" cy="45" rx="27.5" ry="4" fill={`url(#${id('surface')})`} />
      <path d="M11 46 C16 50 60 50 65 46" stroke="#b9c8e0" strokeOpacity="0.45" strokeWidth="0.6" />

      {/* Collar the cap screws onto */}
      <rect x="25" y="19" width="26" height="6.5" rx="2" fill={`url(#${id('glass')})`} stroke="#6f7c85" strokeWidth="0.8" />

      {/* Brass cap with a knurled skirt */}
      <path d="M23 7 Q23 3 27 3 H49 Q53 3 53 7 V19 Q53 20.5 51.5 20.5 H24.5 Q23 20.5 23 19 Z" fill={`url(#${id('brass')})`} stroke="#5a3a12" strokeWidth="0.5" />
      <path d="M23.4 8 H52.6" stroke="#5a3a12" strokeOpacity="0.45" strokeWidth="0.6" />
      <path d="M27 10 V19 M30.5 10 V19 M34 10 V19 M37.5 10 V19 M41 10 V19 M44.5 10 V19 M48 10 V19" stroke="#5a3a12" strokeOpacity="0.3" strokeWidth="0.6" />

      {/* Maker's label: double frame with notched corners, several typefaces, a red seal */}
      <rect x="14.5" y="51.5" width="47" height="34" rx="0.8" fill={`url(#${id('paper')})`} stroke="#8c6f45" strokeWidth="0.4" />
      <path d="M18.5 53 H57.5 Q57.5 55.5 60 55.5 V81.5 Q57.5 81.5 57.5 84 H18.5 Q18.5 81.5 16 81.5 V55.5 Q18.5 55.5 18.5 53 Z" stroke="#8b5e3c" strokeWidth="0.55" />
      <path d="M19.6 54 H56.4 Q56.8 56.2 59 56.6 V80.4 Q56.8 80.8 56.4 83 H19.6 Q19.2 80.8 17 80.4 V56.6 Q19.2 56.2 19.6 54 Z" stroke="#c4a484" strokeWidth="0.3" />
      <g textAnchor="middle" fill="#2d2926">
        <text x="38.4" y="59.4" fontSize="4.4" fontWeight="600" letterSpacing="0.8" fontFamily='"EB Garamond", serif'>VELLICHOR</text>
        <text x="38" y="70.3" fontSize="10.5" fontWeight="700" letterSpacing="0.6" fontFamily='"Noto Serif TC", serif'>墨韻</text>
        <text x="38" y="77" fontSize="6.2" fill="#8b5e3c" fontFamily='"Great Vibes", cursive'>Essence of Time</text>
        <text x="38" y="81.6" fontSize="3.4" fontWeight="600" letterSpacing="0.35" fontFamily='"EB Garamond", serif'>1928 · 35 ML</text>
      </g>
      <path d="M19.5 66.5 H24 M52 66.5 H56.5" stroke="#8b5e3c" strokeWidth="0.4" />
      <path d="M25.4 65.4 L26.5 66.5 L25.4 67.6 L24.3 66.5 Z" fill="#8b5e3c" />
      <rect x="49.4" y="64.4" width="3.8" height="4.2" rx="0.5" fill="#9c2f2a" />
      <path d="M50.3 65.6 L51.3 67.6 L52.3 65.6" stroke="#f6eedd" strokeWidth="0.45" />

      {/* Reflections on the glass */}
      <path d="M10 43 C10 36 17 34 24 32" stroke="#ffffff" strokeOpacity="0.95" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M12.3 53 V80" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M17 90.6 H59" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="0.9" strokeLinecap="round" />
    </svg>
  );
}

export function CrystalInkwell3D({ onInkClick }: { onInkClick: () => void }) {
  const { t } = useI18n();
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div 
      className="relative flex flex-col items-center select-none shrink-0 pointer-events-auto"
      style={{ perspective: 1000 }}
    >
      <div 
        onClick={onInkClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="group relative flex flex-col items-center cursor-pointer p-1"
        title={t('stationery.inkTitle')}
      >
        {/* Stationary Hitbox */}
        <div className="absolute -inset-4 z-20 pointer-events-auto" />

        <ContactShadow lifted={isHovered} tint="10,18,30" />

        <motion.div 
          className="relative flex flex-col items-center pointer-events-none"
          initial={false}
          animate={isHovered ? { y: -8, rotate: 2, scale: 1.04 } : { y: 0, rotate: 0, scale: 1 }}
          transition={LIFT_SPRING}
        >
          <InkBottle />
      </motion.div>
    </div>

      {/* 3D Embossed Brass Desk Plaque Badge ("墨水 • INK") */}
      <motion.div 
        animate={isHovered ? { y: -3, scale: 1.05 } : { y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        className="mt-2 sm:mt-2.5 px-2.5 py-1 rounded-md flex items-center gap-1.5 cursor-pointer shadow-md select-none border border-[#f0d8b4]/60"
        style={{
          background: 'linear-gradient(180deg, #3d342c 0%, #1f1a16 100%)',
          boxShadow: '0 4px 8px rgba(0,0,0,0.4), inset 0 1px 1px rgba(255,255,255,0.2)',
        }}
        onClick={onInkClick}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#d4a76a] shadow-[0_0_4px_#ffe4b3]" />
        <span className="text-[12px] font-serif font-bold text-[#ebd7c4] tracking-[0.14em] uppercase">
          {t('stationery.ink')}
        </span>
      </motion.div>
    </div>
  );
}

/**
 * The clothbound notebook on the desk: guides, checklists and other pages worth
 * coming back to. Ctrl/Cmd + J opens it too; this is what a phone has instead.
 */
export function Notebook3D({ onOpen, active = false }: { onOpen: () => void; active?: boolean }) {
  const { t } = useI18n();
  const uid = useId().replace(/:/g, '');
  const id = (name: string) => `${name}-${uid}`;
  const [isHovered, setIsHovered] = useState(false);
  const lifted = isHovered || active;

  return (
    <div className="relative flex flex-col items-center select-none shrink-0 pointer-events-auto">
      <div
        className="relative flex items-center justify-center cursor-pointer"
        onClick={onOpen}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        title={t('notebook.title')}
      >
        {/* Stationary hitbox: the only layer that takes the pointer */}
        <div className="absolute -inset-4 z-20 pointer-events-auto" />
        <ContactShadow lifted={lifted} tint="18,24,14" />

        <motion.div
          initial={false}
          animate={lifted ? { y: -7, rotate: 0, scale: 1.04 } : { y: 0, rotate: -3, scale: 1 }}
          transition={LIFT_SPRING}
          className="relative pointer-events-none"
        >
          <svg viewBox="0 0 68 84" fill="none" aria-hidden="true" className="w-14 h-17.5 sm:w-15 sm:h-18.5 xl:w-17 xl:h-21">
            <defs>
              <linearGradient id={id('cloth')} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#5d6b55" />
                <stop offset="0.5" stopColor="#445039" />
                <stop offset="1" stopColor="#2f3928" />
              </linearGradient>
              <linearGradient id={id('spine')} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#1f271a" />
                <stop offset="0.45" stopColor="#4c5842" />
                <stop offset="1" stopColor="#2a3323" />
              </linearGradient>
              <pattern id={id('weave')} width="2" height="2" patternUnits="userSpaceOnUse">
                <path d="M0 0.5 H2 M0.5 0 V2" stroke="#ffffff" strokeOpacity="0.07" strokeWidth="0.4" />
              </pattern>
            </defs>

            {/* Page block showing at the fore edge and foot, then the back cover's edge */}
            <path d="M5 4 H63 Q66 4 66 7 V79 Q66 82 63 82 H5 Z" fill="#263020" />
            <path d="M5 4 H61.5 Q64 4 64 6.5 V77.5 Q64 80 61.5 80 H5 Z" fill="#efe6d2" />
            <path d="M62 6 V78 M63 6 V78 M6 78.4 H62 M6 79.3 H62" stroke="#b9a988" strokeOpacity="0.7" strokeWidth="0.35" />

            {/* Front cover in green cloth */}
            <path d="M4 2 H58.5 Q61.5 2 61.5 5 V74.5 Q61.5 77.5 58.5 77.5 H4 Q2 77.5 2 75.5 V4 Q2 2 4 2 Z" fill={`url(#${id('cloth')})`} />
            <path d="M4 2 H58.5 Q61.5 2 61.5 5 V74.5 Q61.5 77.5 58.5 77.5 H4 Q2 77.5 2 75.5 V4 Q2 2 4 2 Z" fill={`url(#${id('weave')})`} />
            <path d="M4 2 H9.5 V77.5 H4 Q2 77.5 2 75.5 V4 Q2 2 4 2 Z" fill={`url(#${id('spine')})`} />
            <path d="M11 3 V76.5" stroke="#1a2115" strokeOpacity="0.6" strokeWidth="0.7" />
            <path d="M11 2.7 H58.3 Q60.8 2.7 60.8 5.2 V74" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="0.6" />

            {/* Paper label pasted on the cover */}
            <rect x="17" y="15" width="30" height="20" rx="0.8" fill="#f6efdf" stroke="#c4a484" strokeWidth="0.5" />
            <rect x="18.6" y="16.6" width="26.8" height="16.8" stroke="#8b5e3c" strokeOpacity="0.6" strokeWidth="0.35" />
            <text x="32" y="25" textAnchor="middle" fontSize="6.4" fontStyle="italic" fontWeight="600" fill="#2d2926" fontFamily='"EB Garamond", serif'>Notes</text>
            <path d="M22 28 H42 M25 30.6 H39" stroke="#8b5e3c" strokeOpacity="0.55" strokeWidth="0.4" />

            {/* Elastic band and ribbon */}
            <path d="M53 2 V77.5" stroke="#181d13" strokeWidth="2.4" />
            <path d="M52.4 2 V77.5" stroke="#ffffff" strokeOpacity="0.14" strokeWidth="0.5" />
            <path d="M22 79.6 L21.4 83.6 L23.4 82.4 L25.2 83.8 L25 79.6 Z" fill="#9c2f2a" />
          </svg>
        </motion.div>
      </div>

      {/* Brass desk plaque, same as the seal's and the inkwell's */}
      <motion.div
        animate={lifted ? { y: -3, scale: 1.05 } : { y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        className="mt-2 sm:mt-2.5 px-2.5 py-1 rounded-md flex items-center gap-1.5 cursor-pointer shadow-md select-none border border-[#f0d8b4]/60"
        style={{
          background: 'linear-gradient(180deg, #3d342c 0%, #1f1a16 100%)',
          boxShadow: '0 4px 8px rgba(0,0,0,0.4), inset 0 1px 1px rgba(255,255,255,0.2)',
        }}
        onClick={onOpen}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#a9bb98] shadow-[0_0_4px_#cfdcc3]" />
        <span className="text-[12px] font-serif font-bold text-[#ebd7c4] tracking-[0.14em] uppercase">
          {t('notebook.title')}
        </span>
      </motion.div>
    </div>
  );
}
