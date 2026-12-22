import { useEffect, useState } from 'react';
import { Crosshair, Shield, Skull } from 'lucide-react';
import { WEAPONS, getLoadoutSlots, type HudSnapshot } from '../game/types';

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function Hud({ snap, touchMode = false }: { snap: HudSnapshot; touchMode?: boolean }) {
  const [showTabBoard, setShowTabBoard] = useState(false);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        setShowTabBoard(true);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Tab') setShowTabBoard(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const spec = WEAPONS[snap.weaponId] ?? Object.values(WEAPONS)[0];
  const isScoped = spec.hasScope && snap.scoped && snap.alive;
  const isMelee = spec.category === 'melee';
  const isThrowable = Boolean(spec.throwKind);
  const isGoldActive = spec.finish === 'gold' || spec.id === 'golden_uzi';

  // Radar helper projection (percentage-based so radar scales smoothly on mobile)
  const b = snap.radarBounds;
  const bw = b.maxX - b.minX;
  const bh = b.maxZ - b.minZ;
  const mapToRadarPct = (x: number, z: number) => ({
    px: ((x - b.minX) / bw) * 100,
    py: ((z - b.minZ) / bh) * 100,
  });

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {/* Damage red edge vignette */}
      {snap.damageFlash > 0.02 && (
        <div
          className="fixed inset-0 border-[18px] border-red-600/70 transition-opacity duration-75"
          style={{
            opacity: snap.damageFlash * 0.72,
            boxShadow: 'inset 0 0 90px rgba(220, 38, 38, 0.55)',
          }}
        />
      )}

      {/* VX Gas chemical vignette */}
      {snap.gasAlpha > 0.02 && (
        <div
          className="fixed inset-0 transition-opacity duration-100"
          style={{
            opacity: snap.gasAlpha,
            background:
              'radial-gradient(circle at center, rgba(132, 204, 22, 0.14) 0%, rgba(101, 163, 13, 0.42) 65%, rgba(54, 83, 20, 0.72) 100%)',
          }}
        />
      )}

      {/* Flashbang whiteout */}
      {snap.flashAlpha > 0.01 && (
        <div
          className="fixed inset-0 bg-[#fafbf7]"
          style={{ opacity: Math.min(1, snap.flashAlpha) }}
        />
      )}

      {/* 2-Stage Tactical Sniper Scope */}
      {isScoped && (
        <div className="fixed inset-0 flex items-center justify-center">
          {/* Dark vignette surround */}
          <div
            className="h-full w-full"
            style={{
              background:
                'radial-gradient(circle at center, transparent 0%, transparent 32vh, rgba(5, 7, 9, 0.96) 33vh, rgba(5, 7, 9, 0.99) 100%)',
            }}
          />
          {/* Crosshair hairlines */}
          <div className="fixed h-[66vh] w-[1px] bg-black/90" />
          <div className="fixed h-[1px] w-[66vh] bg-black/90" />
          {/* Mil-dot notches */}
          {[-18, -12, -6, 6, 12, 18].map((offset) => (
            <div
              key={`mx-${offset}`}
              className="fixed h-2 w-[1.5px] bg-black"
              style={{ transform: `translateX(${offset * 0.9}vh)` }}
            />
          ))}
          {[-18, -12, -6, 6, 12, 18].map((offset) => (
            <div
              key={`my-${offset}`}
              className="fixed h-[1.5px] w-2 bg-black"
              style={{ transform: `translateY(${offset * 0.9}vh)` }}
            />
          ))}
          <div className="fixed h-1.5 w-1.5 rounded-full bg-red-500" />
          <div className="font-mono-tech fixed bottom-[21vh] text-[11px] font-semibold tracking-widest text-amber-400/90">
            {spec.name.toUpperCase()} // {snap.scopeStage === 2 ? '4.0×' : '2.0×'}
          </div>
        </div>
      )}

      {/* Dynamic Classic Emerald Crosshair (when not scoped) */}
      {snap.alive && !isScoped && (
        <div className="fixed inset-0 flex items-center justify-center">
          <div className="relative h-0 w-0">
            {/* Center dot */}
            <div className="absolute -left-[1px] -top-[1px] h-[2px] w-[2px] bg-[#52ff78]" />
            {/* Top */}
            <div
              className="absolute -left-[1px] h-[8px] w-[2px] bg-[#52ff78] shadow-[0_0_2px_rgba(0,0,0,0.85)]"
              style={{ bottom: `${snap.crosshairGap}px` }}
            />
            {/* Bottom */}
            <div
              className="absolute -left-[1px] h-[8px] w-[2px] bg-[#52ff78] shadow-[0_0_2px_rgba(0,0,0,0.85)]"
              style={{ top: `${snap.crosshairGap}px` }}
            />
            {/* Left */}
            <div
              className="absolute -top-[1px] h-[2px] w-[8px] bg-[#52ff78] shadow-[0_0_2px_rgba(0,0,0,0.85)]"
              style={{ right: `${snap.crosshairGap}px` }}
            />
            {/* Right */}
            <div
              className="absolute -top-[1px] h-[2px] w-[8px] bg-[#52ff78] shadow-[0_0_2px_rgba(0,0,0,0.85)]"
              style={{ left: `${snap.crosshairGap}px` }}
            />

            {/* Hitmarker X */}
            {snap.hitmarkerType !== 'none' && (
              <svg
                width="30"
                height="30"
                viewBox="0 0 30 30"
                className="absolute -left-[15px] -top-[15px]"
              >
                <g
                  stroke={
                    snap.hitmarkerType === 'headshot' || snap.hitmarkerType === 'kill'
                      ? '#ef4444'
                      : '#ffffff'
                  }
                  strokeWidth={snap.hitmarkerType === 'headshot' ? '2.6' : '2'}
                  strokeLinecap="square"
                >
                  <line x1="6" y1="6" x2="11" y2="11" />
                  <line x1="24" y1="6" x2="19" y2="11" />
                  <line x1="6" y1="24" x2="11" y2="19" />
                  <line x1="24" y1="24" x2="19" y2="19" />
                </g>
              </svg>
            )}

            {/* Directional damage arc */}
            {snap.damageAngle !== null && (
              <div
                className="absolute -left-[52px] -top-[52px] h-[104px] w-[104px]"
                style={{ transform: `rotate(${(-snap.damageAngle * 180) / Math.PI}deg)` }}
              >
                <div className="mx-auto h-1.5 w-12 rounded-sm bg-red-500/85" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Top-Left Real-Geometry Tactical Radar */}
      <div className="fixed left-2 top-2 flex flex-col gap-1 sm:left-4 sm:top-4">
        <div className="relative h-[78px] w-[78px] overflow-hidden border border-white/20 bg-[#0c1116]/90 sm:h-[122px] sm:w-[122px]">
          {snap.radarMapUrl && (
            <img
              src={snap.radarMapUrl}
              alt=""
              className="h-full w-full object-fill opacity-85"
              draggable={false}
            />
          )}
          {snap.radarBlips.map((blip, i) => {
            const { px, py } = mapToRadarPct(blip.x, blip.z);
            if (px < 2 || py < 2 || px > 98 || py > 98) return null;
            if (blip.isPlayer) {
              return (
                <div
                  key="p"
                  className="absolute -ml-[4px] -mt-[4px] h-[8px] w-[8px] sm:-ml-[5px] sm:-mt-[5px] sm:h-[10px] sm:w-[10px]"
                  style={{
                    left: `${px}%`,
                    top: `${py}%`,
                    transform: `rotate(${(-blip.yaw * 180) / Math.PI}deg)`,
                  }}
                >
                  <div className="mx-auto h-0 w-0 border-b-[7px] border-l-[3.5px] border-r-[3.5px] border-b-amber-400 border-l-transparent border-r-transparent sm:border-b-[9px] sm:border-l-[4.5px] sm:border-r-[4.5px]" />
                </div>
              );
            }
            return (
              <div
                key={`b-${i}`}
                className="absolute -ml-[2.5px] -mt-[2.5px] h-[5px] w-[5px] rounded-full border border-black/70 sm:-ml-[3px] sm:-mt-[3px] sm:h-[6px] sm:w-[6px]"
                style={{
                  left: `${px}%`,
                  top: `${py}%`,
                  backgroundColor: blip.team === 'alpha' ? '#38bdf8' : '#ef4444',
                }}
              />
            );
          })}
          <div className="absolute inset-x-0 bottom-0 truncate bg-[#0c1116]/85 px-1 py-0.5 font-mono-tech text-[7px] font-semibold tracking-wider text-amber-300/90 sm:px-1.5 sm:text-[9px]">
            {snap.zoneLabel}
          </div>
        </div>
      </div>

      {/* Top-Center Match Score & Clock */}
      <div className="fixed left-1/2 top-2 flex -translate-x-1/2 items-stretch border border-white/15 bg-[#0e1318]/90 text-white sm:top-4">
        <div className="flex items-center gap-1.5 border-r border-white/10 px-2 py-1 sm:gap-2 sm:px-3.5 sm:py-1.5">
          <span className="h-2 w-2 shrink-0 bg-sky-400" />
          <span className="hidden font-mono-tech text-[10px] tracking-wider text-sky-300 sm:inline">ALPHA</span>
          <span className="font-display-tactical text-xl font-bold leading-none text-white sm:text-2xl">
            {snap.alphaScore}
          </span>
        </div>
        <div className="flex flex-col items-center justify-center px-2 py-0.5 sm:px-4 sm:py-1">
          <span className="font-mono-tech text-xs font-semibold tracking-wider text-amber-400 sm:text-sm sm:tracking-widest">
            {snap.mode === 'practice' ? 'FREE' : formatClock(snap.timeRemaining)}
          </span>
          <span className="font-mono-tech text-[8px] leading-none text-stone-400 sm:text-[9px]">
            {snap.mode === 'practice' ? (
              'PRAC'
            ) : (
              <>
                <span className="sm:hidden">FT{snap.scoreLimit}</span>
                <span className="hidden sm:inline">FIRST TO {snap.scoreLimit}</span>
              </>
            )}
          </span>
        </div>
        <div className="flex items-center gap-1.5 border-l border-white/10 px-2 py-1 sm:gap-2 sm:px-3.5 sm:py-1.5">
          <span className="font-display-tactical text-xl font-bold leading-none text-white sm:text-2xl">
            {snap.bravoScore}
          </span>
          <span className="hidden font-mono-tech text-[10px] tracking-wider text-red-400 sm:inline">BRAVO</span>
          <span className="h-2 w-2 shrink-0 bg-red-500" />
        </div>
      </div>

      {/* Top-Right Kill Feed */}
      <div
        className={`fixed right-2 flex flex-col items-end gap-1 sm:right-4 ${
          touchMode ? 'top-11 sm:top-12' : 'top-12 sm:top-4'
        }`}
      >
        {snap.killFeed.map((item, idx) => (
          <div
            key={item.id}
            className={`${
              idx >= 2 ? 'hidden sm:flex' : 'flex'
            } max-w-[235px] items-center gap-1 border border-white/10 bg-[#0d1217]/88 px-1.5 py-0.5 font-mono-tech text-[9px] sm:max-w-none sm:gap-2 sm:px-2.5 sm:py-1 sm:text-[11px]`}
          >
            <span
              className={`truncate ${
                item.killerTeam === 'alpha' ? 'font-semibold text-sky-300' : 'font-semibold text-red-400'
              }`}
            >
              {item.killer}
            </span>
            <span className="flex shrink-0 items-center gap-0.5 text-[8px] text-stone-300 sm:gap-1 sm:text-[10px]">
              [{item.weapon}]
              {item.headshot ? (
                <Crosshair className="h-2.5 w-2.5 text-red-400 sm:h-3 sm:w-3" />
              ) : (
                <Skull className="h-2.5 w-2.5 text-stone-400 sm:h-3 sm:w-3" />
              )}
            </span>
            <span
              className={`truncate ${
                item.victimTeam === 'alpha' ? 'font-semibold text-sky-300' : 'font-semibold text-red-400'
              }`}
            >
              {item.victim}
            </span>
          </div>
        ))}
      </div>

      {/* Bottom-Left HP & AP Status */}
      <div className="fixed bottom-2 left-2 flex items-end gap-3 sm:bottom-5 sm:left-5">
        <div className="border border-white/15 bg-[#0e1318]/90 px-2 py-1.5 sm:px-4 sm:py-2.5">
          <div className="flex items-end gap-2.5 sm:gap-5">
            <div>
              <div className="font-mono-tech text-[8px] tracking-widest text-stone-400 sm:text-[9px]">HP</div>
              <div
                className={`font-display-tactical text-2xl font-bold leading-none sm:text-4xl ${
                  snap.hp <= 30 ? 'text-red-400' : 'text-white'
                }`}
              >
                {snap.hp}
              </div>
              <div className="mt-1 h-1 w-10 bg-white/15 sm:w-20">
                <div
                  className={`h-full transition-all duration-100 ${snap.hp <= 30 ? 'bg-red-500' : 'bg-emerald-400'}`}
                  style={{ width: `${Math.max(0, (snap.hp / snap.maxHp) * 100)}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-0.5 font-mono-tech text-[8px] tracking-widest text-stone-400 sm:gap-1 sm:text-[9px]">
                <Shield className="h-2 w-2 text-sky-400 sm:h-2.5 sm:w-2.5" /> AP
              </div>
              <div className="font-display-tactical text-xl font-bold leading-none text-sky-200 sm:text-3xl">
                {snap.ap}
              </div>
              <div className="mt-1 h-1 w-8 bg-white/15 sm:w-14">
                <div
                  className="h-full bg-sky-400 transition-all duration-100"
                  style={{ width: `${Math.max(0, (snap.ap / snap.maxAp) * 100)}%` }}
                />
              </div>
            </div>
          </div>
          <div className="mt-2 hidden items-center gap-3 font-mono-tech text-[9px] tracking-wider text-stone-400 sm:flex">
            <span>
              {snap.crouched
                ? 'CROUCH'
                : snap.sprinting
                  ? 'SPRINT'
                  : snap.walking
                    ? 'SILENT WALK'
                    : snap.airborne
                      ? 'AIRBORNE'
                      : 'STAND'}
            </span>
            <span className="text-stone-600">|</span>
            <span>{snap.speedKmh} KM/H</span>
          </div>
        </div>
      </div>

      {/* Bottom-Right Weapon & Ammo Readout */}
      <div className="fixed bottom-2 right-2 flex flex-col items-end gap-1.5 sm:bottom-5 sm:right-5">
        {/* Compact 5-Slot Loadout Strip (hidden on touch mode where MobileControls renders interactive slots) */}
        {!touchMode && (
          <div className="hidden gap-1 sm:flex">
            {getLoadoutSlots(snap.loadout).map(({ slot, id }) => {
              const w = WEAPONS[id];
              const active = slot === snap.activeSlot;
              const isGold = w?.finish === 'gold' || id === 'golden_uzi';
              const isThrow = Boolean(w?.throwKind);
              const count = snap.slotCounts?.[slot];
              return (
                <div
                  key={slot}
                  className={`border px-2 py-0.5 font-mono-tech text-[10px] tracking-wide ${
                    active
                      ? isGold
                        ? 'border-yellow-400 bg-[#1c1604]/92 font-semibold text-yellow-300'
                        : 'border-amber-400 bg-[#1d1405]/92 font-semibold text-amber-300'
                      : isGold
                        ? 'border-yellow-500/45 bg-[#0e1318]/90 text-yellow-300/85'
                        : 'border-white/15 bg-[#0e1318]/88 text-stone-300'
                  }`}
                >
                  {slot} {w?.shortName ?? id}
                  {isThrow && typeof count === 'number' ? ` ×${count}` : ''}
                </div>
              );
            })}
          </div>
        )}

        {/* Active Ammo Box */}
        <div
          className={`min-w-[82px] border bg-[#0e1318]/90 px-2 py-1.5 text-right sm:min-w-[176px] sm:px-4 sm:py-2 ${
            isGoldActive ? 'border-yellow-400/60' : 'border-white/15'
          }`}
        >
          <div
            className={`truncate font-mono-tech text-[8px] font-semibold tracking-wider sm:text-[10px] sm:tracking-widest ${
              isGoldActive ? 'text-yellow-300' : 'text-amber-400'
            }`}
          >
            <span className="sm:hidden">{spec.shortName}</span>
            <span className="hidden sm:inline">{spec.name}</span>
          </div>
          <div className="flex items-baseline justify-end gap-1 sm:gap-1.5">
            {isMelee ? (
              <span className="font-display-tactical text-2xl font-bold leading-none text-white sm:text-5xl">
                ∞
              </span>
            ) : isThrowable ? (
              <>
                <span className="font-display-tactical text-2xl font-bold leading-none text-white sm:text-5xl">
                  {snap.slotCounts?.[snap.activeSlot] ?? snap.ammo}
                </span>
                <span className="font-mono-tech text-[10px] text-stone-400 sm:text-sm">LEFT</span>
              </>
            ) : (
              <>
                <span
                  className={`font-display-tactical text-2xl font-bold leading-none sm:text-5xl ${
                    snap.ammo <= Math.ceil(spec.magSize * 0.25) ? 'text-red-400' : 'text-white'
                  }`}
                >
                  {snap.ammo}
                </span>
                <span className="font-mono-tech text-[10px] text-stone-400 sm:text-sm">
                  / {snap.reserve}
                </span>
              </>
            )}
          </div>
          {snap.reloading && (
            <div className="mt-1 h-1 w-full bg-white/15 sm:mt-1.5">
              <div
                className="h-full bg-amber-400"
                style={{ width: `${Math.round(snap.reloadProgress * 100)}%` }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Respawn overlay */}
      {!snap.alive && (
        <div className="fixed inset-0 flex flex-col items-center justify-center bg-black/45">
          <div className="font-display-tactical text-5xl font-bold tracking-wider text-red-400">
            ELIMINATED
          </div>
          <div className="mt-2 font-mono-tech text-sm tracking-widest text-stone-200">
            RESPAWNING IN {snap.respawnTimer.toFixed(1)}S
          </div>
        </div>
      )}

      {/* TAB Scoreboard */}
      {showTabBoard && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/50 px-3">
          <div className="w-full max-w-[460px] border border-white/20 bg-[#0d1217]/95 p-5">
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
              <span className="font-display-tactical text-2xl font-bold tracking-wider text-white">
                SHANGHAI // {snap.mode === 'tdm' ? 'TDM 4V4' : 'PRACTICE'}
              </span>
              <span className="font-mono-tech text-xs text-amber-400">
                {snap.alphaScore} — {snap.bravoScore}
              </span>
            </div>
            <div className="grid grid-cols-12 pb-1 font-mono-tech text-[10px] uppercase tracking-wider text-stone-400">
              <span className="col-span-6">Operator</span>
              <span className="col-span-2 text-center">Team</span>
              <span className="col-span-2 text-right">K</span>
              <span className="col-span-2 text-right">D</span>
            </div>
            <div className="divide-y divide-white/5">
              {snap.scoreboard.map((row) => (
                <div
                  key={row.id}
                  className={`grid grid-cols-12 py-1.5 font-mono-tech text-xs ${
                    row.isPlayer ? 'bg-amber-500/15 font-semibold text-amber-200' : 'text-stone-200'
                  }`}
                >
                  <span className="col-span-6">{row.name}</span>
                  <span
                    className={`col-span-2 text-center text-[10px] uppercase ${
                      row.team === 'alpha' ? 'text-sky-400' : 'text-red-400'
                    }`}
                  >
                    {row.team}
                  </span>
                  <span className="col-span-2 text-right">{row.kills}</span>
                  <span className="col-span-2 text-right text-stone-400">{row.deaths}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
