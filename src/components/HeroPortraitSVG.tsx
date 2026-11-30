import React from 'react';
import { CommanderId, HeroDef, ItemId, SynergyKey } from '../game/types.ts';

export const HeroPortraitSVG: React.FC<{
  hero: HeroDef;
  size?: number;
  className?: string;
}> = ({ hero, size = 48, className = '' }) => {
  const { primary, secondary, accent, skin } = hero.palette;
  const m = hero.motif;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`bg-${hero.id}`} cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor={primary} stopOpacity="0.85" />
          <stop offset="100%" stopColor={secondary} stopOpacity="1" />
        </radialGradient>
      </defs>
      <rect width="64" height="64" rx="10" fill={`url(#bg-${hero.id})`} />
      <rect
        x="1.5"
        y="1.5"
        width="61"
        height="61"
        rx="9"
        fill="none"
        stroke={accent}
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />

      {/* Solar / Celestial Halos behind head */}
      {(m === 'ra' || m === 'amaterasu' || m === 'apollo') && (
        <circle
          cx="32"
          cy="28"
          r="21"
          fill="none"
          stroke="#fde047"
          strokeWidth="2.5"
          strokeDasharray="4 3"
        />
      )}

      {/* Wings / Cape */}
      {(m === 'hermes' || m === 'freya' || m === 'horus' || m === 'isis' || m === 'gatotkaca') && (
        <path
          d="M12 42 Q4 20 18 24 L24 38 M52 42 Q60 20 46 24 L40 38"
          fill={accent}
          opacity="0.85"
        />
      )}

      {/* Shoulders & Armor */}
      <path d="M10 62 L16 40 L32 36 L48 40 L54 62 Z" fill={secondary} />
      <path
        d="M16 62 L20 42 L32 46 L44 42 L48 62 Z"
        fill={primary}
        stroke={accent}
        strokeWidth="1.5"
      />

      {/* Head */}
      <circle cx="32" cy="28" r="12.5" fill={skin} stroke="#0f172a" strokeWidth="1.5" />

      {/* Jackal / Wolf ears for Anubis & Fenrir */}
      {(m === 'anubis' || m === 'fenrir') && (
        <path
          d="M21 22 L17 5 L27 18 M43 22 L47 5 L37 18"
          fill={primary}
          stroke={accent}
          strokeWidth="1.4"
        />
      )}

      {/* Eyes */}
      <circle cx="27.5" cy="27.5" r="1.8" fill={m === 'anubis' || m === 'ra' || m === 'zeus' ? '#fef08a' : '#0f172a'} />
      <circle cx="36.5" cy="27.5" r="1.8" fill={m === 'anubis' || m === 'ra' || m === 'zeus' ? '#fef08a' : '#0f172a'} />

      {/* Signature Headpiece */}
      {m === 'zeus' && (
        <>
          <path d="M23 33 L32 45 L41 33 Z" fill="#f8fafc" />
          <path d="M20 20 L25 9 L32 16 L39 9 L44 20 Z" fill="#fef08a" />
        </>
      )}
      {(m === 'athena' || m === 'ares') && (
        <>
          <path d="M20 25 A12 12 0 0 1 44 25 Z" fill={accent} />
          <ellipse cx="32" cy="11" rx="4" ry="7" fill={m === 'ares' ? '#ef4444' : '#38bdf8'} />
        </>
      )}
      {(m === 'thor' || m === 'odin') && (
        <path
          d="M20 22 Q11 10 18 6 L25 18 M44 22 Q53 10 46 6 L39 18"
          fill="#e2e8f0"
          stroke="#0f172a"
          strokeWidth="1"
        />
      )}
      {m === 'medusa' && (
        <path
          d="M20 20 Q15 9 23 11 M27 16 Q25 6 31 10 M37 16 Q39 6 33 10 M44 20 Q49 9 41 11"
          fill="none"
          stroke="#a3e635"
          strokeWidth="3"
          strokeLinecap="round"
        />
      )}
      {(m === 'gatotkaca' || m === 'nyiroro') && (
        <path d="M19 20 L25 8 L32 14 L39 8 L45 20 Z" fill="#fbbf24" />
      )}
      {(m === 'wukong' || m === 'hanoman') && (
        <path d="M20 20 Q32 16 44 20" stroke="#facc15" strokeWidth="3.5" fill="none" />
      )}
      {m === 'ra' && <circle cx="32" cy="12" r="5" fill="#fbbf24" />}
    </svg>
  );
};

export const CommanderPortraitSVG: React.FC<{
  commanderId: CommanderId;
  size?: number;
  className?: string;
}> = ({ commanderId, size = 48, className = '' }) => {
  const palette: Record<
    CommanderId,
    { bg1: string; bg2: string; accent: string; emblem: string }
  > = {
    athena: { bg1: '#1d4ed8', bg2: '#0f172a', accent: '#facc15', emblem: 'owl' },
    hermes: { bg1: '#b45309', bg2: '#1e1b4b', accent: '#fef08a', emblem: 'wing' },
    ares: { bg1: '#b91c1c', bg2: '#1f0909', accent: '#fb923c', emblem: 'helm' },
  };
  const p = palette[commanderId];

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`cmd-${commanderId}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={p.bg1} />
          <stop offset="100%" stopColor={p.bg2} />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#cmd-${commanderId})`} stroke={p.accent} strokeWidth="2.5" />
      {commanderId === 'athena' && (
        <>
          <path d="M18 52 L24 36 L40 36 L46 52 Z" fill="#2563eb" stroke={p.accent} strokeWidth="1.5" />
          <circle cx="32" cy="27" r="10" fill="#f5ccb0" />
          <path d="M21 25 A11 11 0 0 1 43 25 Z" fill={p.accent} />
          <ellipse cx="32" cy="12" rx="4" ry="7" fill="#38bdf8" />
        </>
      )}
      {commanderId === 'hermes' && (
        <>
          <path d="M18 52 L24 36 L40 36 L46 52 Z" fill="#0284c7" stroke={p.accent} strokeWidth="1.5" />
          <circle cx="32" cy="28" r="10" fill="#f6ceb0" />
          <path d="M17 21 Q10 11 22 16 M47 21 Q54 11 42 16" fill="#fef08a" />
          <path d="M21 23 L43 23 L32 16 Z" fill="#f59e0b" />
        </>
      )}
      {commanderId === 'ares' && (
        <>
          <path d="M18 52 L23 36 L41 36 L46 52 Z" fill="#991b1b" stroke={p.accent} strokeWidth="1.5" />
          <circle cx="32" cy="28" r="10" fill="#edb995" />
          <path d="M21 26 A11 11 0 0 1 43 26 L40 34 L34 29 L30 29 L24 34 Z" fill="#78350f" stroke={p.accent} strokeWidth="1.4" />
          <ellipse cx="32" cy="11" rx="4.5" ry="7.5" fill="#ef4444" />
        </>
      )}
    </svg>
  );
};

export const ItemRelicSVG: React.FC<{ itemId: ItemId; size?: number }> = ({
  itemId,
  size = 28,
}) => {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="1" y="1" width="30" height="30" rx="7" fill="#0f172a" stroke="#475569" strokeWidth="1.5" />
      {itemId === 'mjolnir' && (
        <>
          <line x1="16" y1="14" x2="16" y2="27" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />
          <rect x="7" y="6" width="18" height="9" rx="2" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.2" />
        </>
      )}
      {itemId === 'aegis_shield' && (
        <path d="M16 5 L25 9 V17 C25 22 20 26 16 28 C12 26 7 22 7 17 V9 Z" fill="#facc15" stroke="#1e3a8a" strokeWidth="1.8" />
      )}
      {itemId === 'trident_poseidon' && (
        <path
          d="M16 5 V27 M10 7 V14 C10 16 22 16 22 14 V7"
          fill="none"
          stroke="#22d3ee"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      )}
      {itemId === 'staff_of_ra' && (
        <>
          <line x1="16" y1="12" x2="16" y2="27" stroke="#d97706" strokeWidth="2.6" />
          <circle cx="16" cy="9" r="4.5" fill="#fde047" stroke="#f59e0b" strokeWidth="1.5" />
        </>
      )}
      {itemId === 'winged_sandals' && (
        <path d="M8 23 H21 L24 19 H14 L10 11 Q18 12 22 9" fill="none" stroke="#c084fc" strokeWidth="2.5" strokeLinecap="round" />
      )}
      {itemId === 'kris_majapahit' && (
        <path
          d="M16 5 L18 10 L14 14 L18 18 L15 22 L16 27"
          fill="none"
          stroke="#34d399"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
};

export const SynergyIconSVG: React.FC<{ synergyKey: SynergyKey; color: string; size?: number }> = ({
  synergyKey,
  color,
  size = 16,
}) => {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {synergyKey === 'Olympus' && (
        <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" fill={color} />
      )}
      {synergyKey === 'Asgard' && (
        <path d="M6 4l12 12M18 4L6 16M5 17l3 3M19 17l-3 3" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
      )}
      {synergyKey === 'Duat' && (
        <path d="M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 8v10M7 14h10" stroke={color} strokeWidth="2.4" fill="none" strokeLinecap="round" />
      )}
      {synergyKey === 'Nusantara' && (
        <path d="M12 2l3 6-3 4 3 4-3 6-3-6 3-4-3-4 3-6z" fill={color} />
      )}
      {synergyKey === 'Vanguard' && (
        <path d="M12 3l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-3z" fill={color} />
      )}
      {synergyKey === 'Assassin' && (
        <path d="M19 4L9 14l-4 5 5-4L20 5l-1-1z" fill={color} />
      )}
      {synergyKey === 'Invoker' && (
        <path d="M12 3l2.5 5.5L20 11l-5.5 2.5L12 19l-2.5-5.5L4 11l5.5-2.5L12 3z" fill={color} />
      )}
      {synergyKey === 'Marksman' && (
        <path d="M5 19L19 5M12 5h7v7M5 12v7h7" stroke={color} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      )}
    </svg>
  );
};
