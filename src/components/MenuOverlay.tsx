import type { GameMode, GraphicsMode, HudSnapshot } from '../game/types';

interface MenuOverlayProps {
  snap: HudSnapshot;
  touchEnabled: boolean;
  onToggleTouch: () => void;
  onOpenArmory: () => void;
  onStart: (mode: GameMode) => void;
  onResume: () => void;
  onReturnMenu: () => void;
  onSetMode: (mode: GameMode) => void;
  onSetGraphics: (gfx: GraphicsMode) => void;
  onSetSensitivity: (sens: number) => void;
}

export function MenuOverlay({
  snap,
  touchEnabled,
  onToggleTouch,
  onOpenArmory,
  onStart,
  onResume,
  onReturnMenu,
  onSetMode,
  onSetGraphics,
  onSetSensitivity,
}: MenuOverlayProps) {
  if (snap.phase === 'loading') {
    return (
      <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#0c1015]/95">
        <div className="font-display-tactical text-5xl font-extrabold tracking-[0.14em] text-white">
          SF <span className="text-amber-400">//</span> SHANGHAI
        </div>
        <div className="mt-6 h-1 w-64 bg-white/15">
          <div
            className="h-full bg-amber-400 transition-all duration-150"
            style={{ width: `${snap.loadProgress}%` }}
          />
        </div>
        <div className="mt-2 font-mono-tech text-[11px] tracking-wider text-stone-400">
          {snap.loadStatus}
        </div>
      </div>
    );
  }

  if (snap.phase === 'menu') {
    return (
      <div className="fixed inset-0 z-30 flex flex-col justify-between bg-gradient-to-r from-[#090d12]/88 via-[#090d12]/48 to-transparent p-10">
        {/* Top Brand Mark */}
        <div>
          <div className="font-mono-tech text-[11px] font-semibold tracking-[0.28em] text-amber-400">
            PORT OF SHANGHAI // 2004 REBUILT
          </div>
          <h1 className="font-display-tactical mt-1 text-7xl font-extrabold uppercase leading-[0.92] tracking-wider text-white">
            SF <span className="text-amber-400">:</span> SHANGHAI
          </h1>
          <p className="mt-3 max-w-md font-mono-tech text-xs leading-relaxed text-stone-300">
            Tactical first-person skirmish on the Shanghai dockyard map featuring 91 weapons, Golden UZI, melee blades, flashbangs, VX gas, and snappy movement.
          </p>
        </div>

        {/* Left Controls Stack */}
        <div className="flex max-w-sm flex-col gap-5">
          {snap.lastError && (
            <div className="border border-red-500/50 bg-red-950/80 px-3 py-2 font-mono-tech text-xs text-red-200">
              {snap.lastError}
            </div>
          )}

          {/* Mode Toggle */}
          <div>
            <div className="mb-1.5 font-mono-tech text-[10px] tracking-[0.2em] text-stone-400">
              MODE
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['tdm', 'practice'] as GameMode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => onSetMode(m)}
                  className={`cursor-pointer border px-3 py-2 font-mono-tech text-xs font-semibold tracking-wider transition-colors ${
                    snap.mode === m
                      ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                      : 'border-white/15 bg-[#0d1217]/80 text-stone-300 hover:border-white/35'
                  }`}
                >
                  {m === 'tdm' ? 'TDM 4V4' : 'PRACTICE'}
                </button>
              ))}
            </div>
          </div>

          {/* Graphics Preset Toggle */}
          <div>
            <div className="mb-1.5 font-mono-tech text-[10px] tracking-[0.2em] text-stone-400">
              GRAPHICS
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['remastered', 'classic'] as GraphicsMode[]).map((g) => (
                <button
                  key={g}
                  onClick={() => onSetGraphics(g)}
                  className={`cursor-pointer border px-3 py-2 font-mono-tech text-xs font-semibold tracking-wider transition-colors ${
                    snap.graphics === g
                      ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                      : 'border-white/15 bg-[#0d1217]/80 text-stone-300 hover:border-white/35'
                  }`}
                >
                  {g === 'remastered' ? 'REMASTERED' : 'CLASSIC 2004'}
                </button>
              ))}
            </div>
          </div>

          {/* Mobile Touch Toggle */}
          <button
            onClick={onToggleTouch}
            className={`cursor-pointer border px-3 py-1.5 font-mono-tech text-[11px] font-semibold tracking-wider transition-colors ${
              touchEnabled
                ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                : 'border-white/15 bg-[#0d1217]/80 text-stone-400 hover:border-white/35'
            }`}
          >
            MOBILE TOUCH CONTROLS: {touchEnabled ? 'ON' : 'OFF'}
          </button>

          {/* Armory Loadout CTA */}
          <button
            onClick={onOpenArmory}
            className="cursor-pointer border border-yellow-400/80 bg-[#0d1217]/88 px-6 py-2.5 font-display-tactical text-xl font-bold uppercase tracking-[0.16em] text-yellow-300 transition-colors hover:bg-yellow-500/20"
          >
            ARMORY &amp; LOADOUT (91)
          </button>

          {/* Deploy CTA */}
          <button
            onClick={() => onStart(snap.mode)}
            className="cursor-pointer bg-amber-500 px-8 py-3.5 font-display-tactical text-2xl font-extrabold uppercase tracking-[0.2em] text-[#0c1015] transition-colors hover:bg-amber-400"
          >
            DEPLOY
          </button>

          {/* Compact Keybind Strip */}
          <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-white/15 pt-3 font-mono-tech text-[10px] text-stone-400">
            <span><strong className="text-stone-200">WASD</strong> MOVE</span>
            <span><strong className="text-stone-200">SPACE</strong> JUMP</span>
            <span><strong className="text-stone-200">CTRL/C</strong> CROUCH</span>
            <span><strong className="text-stone-200">SHIFT</strong> SPRINT</span>
            <span><strong className="text-stone-200">1-5 / Q</strong> SLOTS</span>
            <span><strong className="text-stone-200">G</strong> GRENADE</span>
            <span><strong className="text-stone-200">B</strong> ARMORY</span>
            <span><strong className="text-stone-200">RMB</strong> SCOPE/HEAVY</span>
            <span><strong className="text-stone-200">R</strong> RELOAD</span>
            <span><strong className="text-stone-200">TAB</strong> SCORE</span>
          </div>
        </div>
      </div>
    );
  }

  if (snap.phase === 'paused') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55">
        <div className="flex w-[360px] flex-col gap-4 border border-white/20 bg-[#0d1217]/95 p-7">
          <div className="border-b border-white/10 pb-3">
            <div className="font-mono-tech text-[10px] tracking-[0.22em] text-amber-400">PAUSED</div>
            <div className="font-display-tactical text-4xl font-bold uppercase tracking-wider text-white">
              SF : SHANGHAI
            </div>
          </div>

          <button
            onClick={onResume}
            className="cursor-pointer bg-amber-500 py-2.5 font-display-tactical text-xl font-bold uppercase tracking-[0.18em] text-[#0c1015] hover:bg-amber-400"
          >
            RESUME
          </button>

          <button
            onClick={onOpenArmory}
            className="cursor-pointer border border-yellow-400/70 bg-yellow-500/15 py-2 font-mono-tech text-xs font-semibold tracking-wider text-yellow-300 hover:bg-yellow-500/25"
          >
            ARMORY / LOADOUT
          </button>

          {/* Graphics comparison toggle inside pause */}
          <div>
            <div className="mb-1.5 font-mono-tech text-[10px] tracking-widest text-stone-400">
              GRAPHICS
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['remastered', 'classic'] as GraphicsMode[]).map((g) => (
                <button
                  key={g}
                  onClick={() => onSetGraphics(g)}
                  className={`cursor-pointer border py-1.5 font-mono-tech text-[11px] font-semibold tracking-wider ${
                    snap.graphics === g
                      ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                      : 'border-white/15 bg-black/30 text-stone-300'
                  }`}
                >
                  {g === 'remastered' ? 'REMASTERED' : 'CLASSIC 2004'}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={onToggleTouch}
            className={`cursor-pointer border py-1.5 font-mono-tech text-[11px] font-semibold tracking-wider ${
              touchEnabled
                ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                : 'border-white/15 bg-black/30 text-stone-400'
            }`}
          >
            MOBILE TOUCH CONTROLS: {touchEnabled ? 'ON' : 'OFF'}
          </button>

          {/* Mouse sensitivity */}
          <div>
            <div className="mb-1 flex justify-between font-mono-tech text-[10px] tracking-widest text-stone-400">
              <span>SENSITIVITY</span>
              <span className="text-amber-300">{snap.sensitivity.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min="0.3"
              max="2.2"
              step="0.05"
              value={snap.sensitivity}
              onChange={(e) => onSetSensitivity(parseFloat(e.target.value))}
              className="tactical-slider w-full"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={() => onStart(snap.mode)}
              className="cursor-pointer border border-white/20 py-2 font-mono-tech text-xs tracking-wider text-stone-200 hover:border-white/45"
            >
              RESTART
            </button>
            <button
              onClick={onReturnMenu}
              className="cursor-pointer border border-white/20 py-2 font-mono-tech text-xs tracking-wider text-stone-400 hover:border-white/45 hover:text-white"
            >
              MAIN MENU
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (snap.phase === 'ended') {
    const victory = snap.winner === 'alpha';
    const draw = snap.winner === 'draw';
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70">
        <div className="flex w-[440px] flex-col gap-5 border border-white/20 bg-[#0d1217]/95 p-7">
          <div className="text-center">
            <div
              className={`font-display-tactical text-5xl font-extrabold uppercase tracking-[0.14em] ${
                victory ? 'text-sky-400' : draw ? 'text-amber-400' : 'text-red-400'
              }`}
            >
              {victory ? 'VICTORY' : draw ? 'DRAW' : 'DEFEAT'}
            </div>
            <div className="mt-1 font-mono-tech text-sm tracking-widest text-stone-300">
              ALPHA {snap.alphaScore} — {snap.bravoScore} BRAVO
            </div>
          </div>

          <div className="max-h-56 divide-y divide-white/5 overflow-y-auto border border-white/10 bg-black/25 px-3 py-1">
            {snap.scoreboard.map((row) => (
              <div
                key={row.id}
                className={`flex justify-between py-1.5 font-mono-tech text-xs ${
                  row.isPlayer ? 'font-semibold text-amber-300' : 'text-stone-300'
                }`}
              >
                <span>{row.name}</span>
                <span>
                  {row.kills} / {row.deaths}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => onStart(snap.mode)}
              className="cursor-pointer bg-amber-500 py-2.5 font-display-tactical text-xl font-bold uppercase tracking-widest text-[#0c1015] hover:bg-amber-400"
            >
              PLAY AGAIN
            </button>
            <button
              onClick={onReturnMenu}
              className="cursor-pointer border border-white/20 py-2.5 font-mono-tech text-xs tracking-wider text-stone-200 hover:border-white/45"
            >
              MENU
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
