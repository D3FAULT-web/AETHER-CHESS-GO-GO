import React from 'react';
import { BlessingEffectId, HUDState } from '../game/types.ts';
import { CommanderPortraitSVG } from './HeroPortraitSVG.tsx';

export const BlessingModal: React.FC<{
  hud: HUDState;
  onChoose: (id: BlessingEffectId) => void;
}> = ({ hud, onChoose }) => {
  if (hud.phase !== 'BLESSING_PICK' || hud.blessingChoices.length === 0) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-3xl p-6 rounded-2xl bg-[#0e172a] border-2 border-amber-400/75 shadow-[0_0_45px_rgba(251,191,36,0.28)]">
        <div className="text-center mb-5">
          <div className="text-xs font-extrabold uppercase tracking-[0.25em] text-amber-300">
            Ronde {hud.round} · Anugerah Dewa
          </div>
          <h2 className="font-mythic text-2xl font-black text-white mt-1">
            GO-GO BLESSINGS
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            Pilih satu kartu berkah permanen untuk mengubah jalannya turnamen
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {hud.blessingChoices.map((b) => (
            <button
              key={b.id}
              type="button"
              data-blessing={b.id}
              onClick={(e) => {
                e.currentTarget.blur();
                onChoose(b.id);
              }}
              className="flex flex-col items-center text-center p-5 rounded-xl bg-[#16233e] hover:bg-[#1e3156] border-2 border-amber-400/50 hover:border-amber-300 transition-transform hover:-translate-y-1 cursor-pointer"
            >
              <span
                className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider mb-3"
                style={{
                  backgroundColor: `${b.accentColor}25`,
                  color: b.accentColor,
                  border: `1px solid ${b.accentColor}`,
                }}
              >
                {b.tier}
              </span>
              <div className="font-mythic text-lg font-extrabold text-amber-100 mb-2">
                {b.name}
              </div>
              <p className="text-xs text-slate-200 leading-relaxed mb-4 flex-1">
                {b.desc}
              </p>
              <div className="w-full py-1.5 rounded-md bg-amber-400 text-slate-950 text-xs font-extrabold uppercase tracking-wider">
                Pilih Berkah
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const PauseModal: React.FC<{
  open: boolean;
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
}> = ({ open, onResume, onRestart, onMenu }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-sm p-6 rounded-2xl bg-[#0e172a] border-2 border-amber-400/70 text-center shadow-2xl">
        <h2 className="font-mythic text-2xl font-black text-amber-200 mb-1">
          PERMAINAN DIJEDA
        </h2>
        <p className="text-xs text-slate-400 mb-5">Tekan P atau Escape untuk lanjut</p>
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm cursor-pointer"
          >
            Lanjutkan
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-semibold text-sm cursor-pointer"
          >
            Ulangi Turnamen
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-semibold text-sm cursor-pointer"
          >
            Ganti Commander
          </button>
        </div>
      </div>
    </div>
  );
};

export const GameOverModal: React.FC<{
  hud: HUDState;
  onPlayAgain: () => void;
  onMenu: () => void;
}> = ({ hud, onPlayAgain, onMenu }) => {
  if (hud.phase !== 'GAMEOVER') return null;

  const isVictory = hud.victoryPlacement === 1;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-md p-6 rounded-2xl bg-[#0e172a] border-2 border-amber-400/80 text-center shadow-[0_0_50px_rgba(251,191,36,0.3)]">
        <div className="text-xs font-extrabold uppercase tracking-[0.25em] text-sky-300 mb-1">
          {isVictory ? 'Penguasa Pantheon' : 'Gugur di Arena'}
        </div>
        <h2
          className={`font-mythic text-3xl font-black mb-4 ${
            isVictory ? 'text-amber-300' : 'text-rose-400'
          }`}
        >
          {isVictory ? 'JUARA #1!' : `PERINGKAT #${hud.victoryPlacement}`}
        </h2>

        {/* Metrics */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-700">
            <div className="text-[10px] uppercase text-slate-400">Ronde</div>
            <div className="font-mono-num text-lg font-extrabold text-white">{hud.round}</div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-700">
            <div className="text-[10px] uppercase text-slate-400">Menang</div>
            <div className="font-mono-num text-lg font-extrabold text-emerald-300">
              {hud.totalRoundsWon}
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-700">
            <div className="text-[10px] uppercase text-slate-400">Total DMG</div>
            <div className="font-mono-num text-lg font-extrabold text-amber-300">
              {hud.totalDamageDealt}
            </div>
          </div>
        </div>

        {/* 4-Commander Standings */}
        <div className="space-y-1.5 mb-5 text-left">
          {hud.commanders.map((c) => (
            <div
              key={c.id}
              className={`flex items-center justify-between px-3 py-1.5 rounded-lg border text-xs ${
                c.isPlayer
                  ? 'bg-[#17284a] border-amber-400'
                  : 'bg-slate-900/90 border-slate-800'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="font-mono-num font-bold text-amber-300">#{c.placement}</span>
                <CommanderPortraitSVG commanderId={c.commanderId} size={22} />
                <span className="font-semibold text-white">{c.name}</span>
              </div>
              <span className="font-mono-num text-slate-300">{c.hp} HP</span>
            </div>
          ))}
        </div>

        <div className="flex gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="flex-1 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm cursor-pointer"
          >
            Main Lagi
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-semibold text-sm cursor-pointer"
          >
            Menu
          </button>
        </div>
      </div>
    </div>
  );
};
