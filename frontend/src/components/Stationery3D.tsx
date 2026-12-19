import React, { useId, useState } from 'react';
import { motion } from 'motion/react';
import { useI18n } from '../i18n';

/**
 * Vintage fountain pen drawn as one SVG (cap → clip → bands → barrel →
 * section → two-tone nib), tip pointing down. Gradient ids come from useId so
 * several instances never clash.
 */
function FountainPen() {
  const uid = useId().replace(/:/g, '');
  const id = (name: string) => `${name}-${uid}`;
  return (
    <svg width="30" height="204" viewBox="0 0 30 204" fill="none" aria-hidden="true" className="drop-shadow-[0_4px_5px_rgba(20,12,6,0.45)]">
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
      <path d="M7.5 10.2 H22.5 L23.5 66 H6.5 Z" fill={`url(#${id('lacquer')})`} />
      <rect x="10" y="12" width="1.6" height="52" rx="0.8" fill={`url(#${id('gloss')})`} />

      {/* Clip: tapered gold blade ending in a ball */}
      <path d="M13.4 11.5 H16.6 L16.2 52 Q15 55.5 13.8 52 Z" fill={`url(#${id('gold')})`} />
      <path d="M14.6 13 V50" stroke="#fff6e0" strokeOpacity="0.7" strokeWidth="0.5" />
      <circle cx="15" cy="54.2" r="2.3" fill={`url(#${id('gold')})`} />
      <circle cx="14.3" cy="53.5" r="0.7" fill="#fffaf0" opacity="0.8" />

      {/* Cap bands: wide band between two hairlines */}
      <rect x="6.4" y="58.5" width="17.2" height="1" fill={`url(#${id('gold')})`} />
      <rect x="6.3" y="61" width="17.4" height="4.6" fill={`url(#${id('gold')})`} />
      <path d="M6.3 62.6 H23.7 M6.3 64 H23.7" stroke="#4a3010" strokeOpacity="0.35" strokeWidth="0.35" />

      {/* Cap lip and barrel joint */}
      <rect x="6.6" y="66" width="16.8" height="1.4" fill="#0a0604" />
      <rect x="7" y="67.4" width="16" height="1.2" fill={`url(#${id('gold')})`} />

      {/* Barrel, gently tapering */}
      <path d="M7 68.6 H23 L22 146 H8 Z" fill={`url(#${id('lacquer')})`} />
      <rect x="10.4" y="71" width="1.5" height="72" rx="0.75" fill={`url(#${id('gloss')})`} />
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
    </svg>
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
        <span className="text-[10px] font-serif font-bold text-[#ebd7c4] tracking-[0.14em] uppercase">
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
        className="relative flex items-center justify-center gap-2 cursor-pointer"
        onClick={onAuditClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        style={{ transformStyle: 'preserve-3d' }}
      >
        {/* Contact Shadow for Stamp & Seal on Desk */}
        <div 
          className="absolute -inset-2 rounded-full pointer-events-none"
          style={{
            background: 'radial-gradient(ellipse at center, rgba(30,12,8,0.55) 0%, rgba(0,0,0,0) 70%)',
            filter: 'blur(6px)',
            transform: 'translateY(12px)',
          }}
        />

        {/* 1. GENUINE 3D WAX SEAL (Thick Molten Burgundy Wax with Intaglio Relief) */}
        <motion.div 
          animate={isHovered ? { scale: 1.06, rotateZ: 5 } : { scale: 1, rotateZ: 0 }}
          transition={{ type: 'spring', stiffness: 240, damping: 18 }}
          className="relative w-15 h-15 sm:w-16 sm:h-16 xl:w-18 xl:h-18 rounded-full flex items-center justify-center cursor-pointer transition-all duration-300"
          style={{
            background: 'radial-gradient(circle at 35% 30%, #a63d40 0%, #7a1f24 55%, #420f12 100%)',
            boxShadow: `
              0 12px 24px rgba(45, 12, 15, 0.55),
              0 4px 8px rgba(0,0,0,0.35),
              inset 0 3px 6px rgba(255, 255, 255, 0.45),
              inset 0 -4px 8px rgba(20, 5, 6, 0.8),
              inset 3px 0 6px rgba(255, 255, 255, 0.2)
            `,
            transformStyle: 'preserve-3d',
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
            className="w-10 h-10 sm:w-11 sm:h-11 xl:w-13 xl:h-13 rounded-full flex items-center justify-center transition-all duration-300"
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
                transform: 'translateZ(2px)',
              }}
            >
              V
            </span>
          </div>

          {/* Specular Glint Highlight on Wax Surface */}
          <div className="absolute top-2 left-3 w-4 h-2 rounded-full bg-white/35 blur-[1px] rotate-[-30deg] pointer-events-none" />
        </motion.div>

        {/* 2. THE 3D TURNED WOOD & SOLID BRASS SEAL STAMP HANDLE */}
        <motion.div 
          className="relative hidden lg:flex flex-col items-center cursor-pointer -ml-2"
          animate={isHovered ? {
            y: -14,
            rotateX: 12,
            rotateY: -10,
            scale: 1.08,
          } : {
            y: 0,
            rotateX: 0,
            rotateY: 0,
            scale: 1,
          }}
          transition={{ type: 'spring', stiffness: 250, damping: 18 }}
          style={{ transformStyle: 'preserve-3d' }}
          title={t('stationery.sealTitle')}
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
              boxShadow: '0 4px 8px rgba(0,0,0,0.5), inset 0 1px 1px rgba(255,255,255,0.8)',
            }}
          >
            {/* Knurled Detail Rings */}
            <div className="w-full h-[1px] bg-black/30 mt-1" />
            <div className="w-full h-[1px] bg-black/30 mt-0.5" />
          </div>
        </motion.div>
      </div>

      {/* 3D Embossed Brass Desk Plaque Badge ("審計 • AUDIT") */}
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
        <span className="text-[9.5px] sm:text-[10px] font-serif font-bold text-[#ebd7c4] tracking-[0.14em] uppercase">
          {t('stationery.audit')}
        </span>
      </motion.div>
    </div>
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

        <motion.div 
          className="relative flex flex-col items-center pointer-events-none"
          animate={isHovered ? {
            y: -10,
            rotateX: 8,
            rotateZ: 3,
            scale: 1.05,
          } : {
            y: 0,
            rotateX: 0,
            rotateZ: 0,
            scale: 1,
          }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          style={{ transformStyle: 'preserve-3d' }}
        >
        {/* Dynamic Refractive Caustic Shadow on the Desk */}
        <div 
          className="absolute -inset-3 rounded-2xl pointer-events-none"
          style={{
            background: 'radial-gradient(ellipse at center, rgba(10,18,30,0.6) 0%, rgba(20,35,60,0.25) 50%, rgba(0,0,0,0) 75%)',
            filter: 'blur(8px)',
            transform: 'translateY(16px)',
          }}
        />

        {/* 1. BRASS & WOODEN STOPPER CORK (Bottle Cap) */}
        <div 
          className="relative w-6 h-3 sm:w-7 sm:h-3.5 xl:w-8 xl:h-4 rounded-t-sm z-10 transition-all duration-300"
          style={{
            background: 'linear-gradient(180deg, #ffe0a3 0%, #b8863b 60%, #573a0e 100%)',
            boxShadow: '0 2px 4px rgba(0,0,0,0.4), inset 0 1px 1px rgba(255,255,255,0.7)',
          }}
        >
          {/* Cork Plug Collar */}
          <div className="absolute -bottom-1.5 left-1 right-1 h-1.5 bg-[#825c38] rounded-b-xs border-t border-[#402a14]" />
        </div>

        {/* Heavy Flanged Glass Bottle Neck */}
        <div 
          className="w-8 sm:w-9 xl:w-10 h-2 bg-gradient-to-r from-white/30 via-white/70 to-white/20 border-x border-[#2d2926]/40 rounded-xs -mt-0.5 z-10 transition-all duration-300"
          style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.3)' }}
        />

        {/* 2. THE FACETED HEAVY CRYSTAL INKWELL BODY */}
        <div 
          className="relative w-15 h-17 sm:w-16 sm:h-18 xl:w-18 xl:h-20 rounded-xl overflow-hidden flex flex-col items-center justify-between p-1.5 transition-all duration-300"
          style={{
            background: 'linear-gradient(135deg, rgba(255,255,255,0.4) 0%, rgba(200,215,230,0.15) 30%, rgba(20,25,35,0.85) 70%, rgba(10,12,18,0.95) 100%)',
            boxShadow: `
              0 16px 32px rgba(15, 20, 30, 0.6),
              0 4px 10px rgba(0,0,0,0.4),
              inset 0 2px 4px rgba(255,255,255,0.65),
              inset 0 -3px 6px rgba(0,0,0,0.7),
              inset 3px 0 6px rgba(255,255,255,0.3),
              inset -3px 0 6px rgba(0,0,0,0.5)
            `,
            border: '1px solid rgba(255,255,255,0.4)',
          }}
        >
          {/* Faceted Crystal Bevel Refraction Lines */}
          <div className="absolute inset-y-0 left-2.5 w-[1px] bg-gradient-to-b from-white/80 via-white/20 to-transparent pointer-events-none" />
          <div className="absolute inset-y-0 right-2.5 w-[1px] bg-gradient-to-b from-white/60 via-white/10 to-transparent pointer-events-none" />

          {/* Liquid Indigo Ink Reservoir Inside (Shows fluid meniscus) */}
          <div 
            className="absolute bottom-1 inset-x-1.5 h-13 rounded-b-lg overflow-hidden pointer-events-none"
            style={{
              background: 'linear-gradient(180deg, #10213d 0%, #07101e 50%, #02050a 100%)',
              boxShadow: 'inset 0 3px 6px rgba(0, 150, 255, 0.25)',
            }}
          >
            {/* Liquid Surface Meniscus Line */}
            <div className="w-full h-1 bg-gradient-to-r from-cyan-300/40 via-blue-400/20 to-cyan-300/40 blur-[0.5px]" />
          </div>

          {/* 3. VINTAGE PARCHMENT LABEL WRAPPED ON BOTTLE ("ESSENCE OF TIME") */}
          <div 
            className="relative z-10 w-[92%] mt-1.5 bg-[#fdfbf7] rounded-sm py-1 px-1 text-center shadow-md border border-[#2d2926]/30 select-none"
            style={{
              backgroundImage: 'radial-gradient(ellipse at center, #fffdfa 0%, #f4ede1 100%)',
              boxShadow: '0 2px 4px rgba(0,0,0,0.5), inset 0 0 4px rgba(139,94,60,0.2)',
            }}
          >
            <div className="text-[7.5px] font-sans font-bold leading-none tracking-[0.16em] text-[#2d2926]/60 uppercase">
              {t('stationery.labelTop')}
            </div>
            <div className="text-[9px] font-serif font-black tracking-wider text-[#1a1a1a] leading-tight mt-0.5">
              {t('stationery.labelMain')}
            </div>
            <div className="w-3/4 h-[0.5px] bg-[#c4a484] mx-auto my-[2px]" />
            <div className="text-[7px] font-serif italic text-[#8b5e3c] leading-none whitespace-nowrap tracking-tight">
              {t('stationery.labelSub')}
            </div>
          </div>

          {/* Bottom Volume Indicator Stamped in Crystal */}
          <div className="relative z-10 text-[8px] font-mono tracking-widest text-white/50 select-none scale-90">
            35ml
          </div>
        </div>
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
        <span className="text-[9.5px] sm:text-[10px] font-serif font-bold text-[#ebd7c4] tracking-[0.14em] uppercase">
          {t('stationery.ink')}
        </span>
      </motion.div>
    </div>
  );
}
