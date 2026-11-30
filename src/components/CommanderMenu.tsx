import React, { useEffect } from 'react';
import { COMMANDER_LIST } from '../game/CommanderData.ts';
import { CommanderId } from '../game/types.ts';
import { CommanderPortraitSVG } from './HeroPortraitSVG.tsx';

interface CommanderMenuProps {
  selectedId: CommanderId;
  onSelect: (id: CommanderId) => void;
  onStart: () => void;
}

export const CommanderMenu: React.FC<CommanderMenuProps> = ({
  selectedId,
  onSelect,
  onStart,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStart]);

  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center justify-between px-6 py-7 bg-[rgba(6,9,19,0.72)]">
      {/* Top Mythic Crest Lockup */}
      <div className="flex flex-col items-center text-center mt-1">
        <svg width="480" height="84" viewBox="0 0 480 84" className="max-w-full" aria-label="Mythic Chess: Go Go">
          <defs>
            <linearGradient id="goldTitle" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="55%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <path
            d="M16 42 L68 42 M412 42 L464 42"
            stroke="#f59e0b"
            strokeOpacity="0.65"
            strokeWidth="2"
          />
          <polygon points="78,42 86,35 94,42 86,49" fill="#fbbf24" />
          <polygon points="386,42 394,35 402,42 394,49" fill="#fbbf24" />
          <text
            x="240"
            y="44"
            textAnchor="middle"
            fill="url(#goldTitle)"
            stroke="#1e1b4b"
            strokeWidth="5"
            paintOrder="stroke fill"
            style={{ fontFamily: 'Cinzel, serif', fontWeight: 900, fontSize: '30px', letterSpacing: '3px' }}
          >
            MYTHIC CHESS
          </text>
          <text
            x="240"
            y="69"
            textAnchor="middle"
            fill="#7dd3fc"
            stroke="#0f172a"
            strokeWidth="3"
            paintOrder="stroke fill"
            style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '15px', letterSpacing: '8px' }}
          >
            GO GO
          </text>
        </svg>
        <p className="text-sm text-slate-300 tracking-wide mt-1">
          Pilih <span className="text-amber-300 font-semibold">Little Commander Mitologi</span> untuk memimpin arena
        </p>
      </div>

      {/* 3 Selectable Little Commanders */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 w-full max-w-4xl my-auto">
        {COMMANDER_LIST.map((cmd) => {
          const isSelected = cmd.id === selectedId;
          return (
            <button
              key={cmd.id}
              type="button"
              data-commander={cmd.id}
              onClick={() => onSelect(cmd.id)}
              className={`group relative flex flex-col items-center text-left p-5 rounded-xl border-2 transition-transform duration-150 cursor-pointer ${
                isSelected
                  ? 'bg-[#16233d] border-amber-400 scale-[1.02] shadow-[0_0_28px_rgba(251,191,36,0.28)]'
                  : 'bg-[#0f172a]/95 border-slate-700/80 hover:border-amber-500/60'
              }`}
            >
              <div className="flex items-center gap-3.5 w-full mb-3">
                <CommanderPortraitSVG commanderId={cmd.id} size={56} className="shrink-0" />
                <div>
                  <div className="font-mythic text-xl font-extrabold text-amber-100 leading-tight">
                    {cmd.name}
                  </div>
                  <div className="text-xs font-medium text-sky-300">{cmd.epithet}</div>
                </div>
              </div>

              <div className="w-full space-y-2.5 text-xs">
                <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-700/70">
                  <div className="font-bold text-amber-300 uppercase tracking-wider text-[10px] mb-0.5">
                    Pasif · {cmd.passiveTitle}
                  </div>
                  <div className="text-slate-200 leading-relaxed">{cmd.passiveDesc}</div>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-900/80 border border-sky-900/60">
                  <div className="font-bold text-sky-300 uppercase tracking-wider text-[10px] mb-0.5">
                    Skill Aktif · {cmd.activeTitle}
                  </div>
                  <div className="text-slate-200 leading-relaxed">{cmd.activeDesc}</div>
                </div>
              </div>

              <div
                className={`mt-4 w-full text-center py-1.5 rounded-md text-xs font-bold tracking-wider uppercase ${
                  isSelected
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {isSelected ? 'Commander Terpilih' : 'Pilih Commander'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Primary Start CTA + Single-Line Control Hint */}
      <div className="flex flex-col items-center gap-3 mb-1">
        <button
          type="button"
          data-start="true"
          onClick={(e) => {
            e.currentTarget.blur();
            onStart();
          }}
          className="px-10 py-3.5 rounded-lg bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-mythic text-lg font-black tracking-wider shadow-[0_6px_24px_rgba(251,191,36,0.4)] cursor-pointer transition-transform"
        >
          MASUK ARENA PERTEMPURAN
        </button>

        <div className="text-xs text-slate-400 tracking-wide">
          Klik Toko untuk Beli · Drag Hero ke Papan · Drag Relik ke Hero · P Jeda · M Suara
        </div>
      </div>
    </div>
  );
};
