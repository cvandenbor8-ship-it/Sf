import { useRef, useState } from 'react';
import { Crosshair, RotateCw } from 'lucide-react';
import { WEAPONS, getLoadoutSlots, type LoadoutState, type WeaponSlot } from '../game/types';

interface MobileControlsProps {
  activeSlot: WeaponSlot;
  loadout: LoadoutState;
  slotCounts: Record<WeaponSlot, number>;
  scoped: boolean;
  crouched: boolean;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onFire: (active: boolean) => void;
  onJump: () => void;
  onCrouch: () => void;
  onScope: () => void;
  onReload: () => void;
  onSelectSlot: (slot: WeaponSlot) => void;
  onPause: () => void;
}

export function MobileControls({
  activeSlot,
  loadout,
  slotCounts,
  scoped,
  crouched,
  onMove,
  onLook,
  onFire,
  onJump,
  onCrouch,
  onScope,
  onReload,
  onSelectSlot,
  onPause,
}: MobileControlsProps) {
  const [joyOffset, setJoyOffset] = useState({ x: 0, y: 0 });
  const joyTouchId = useRef<number | null>(null);
  const joyCenter = useRef({ x: 0, y: 0 });

  const lookTouchId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });

  const MAX_RADIUS = 44;

  const handleJoyStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (joyTouchId.current !== null) return;
    const t = e.changedTouches[0];
    joyTouchId.current = t.identifier;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    joyCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(t.clientX, t.clientY);
  };

  const handleJoyMove = (e: React.TouchEvent) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchId.current) {
        updateJoy(t.clientX, t.clientY);
        break;
      }
    }
  };

  const handleJoyEnd = (e: React.TouchEvent) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId.current) {
        joyTouchId.current = null;
        setJoyOffset({ x: 0, y: 0 });
        onMove(0, 0);
        break;
      }
    }
  };

  const updateJoy = (cx: number, cy: number) => {
    let dx = cx - joyCenter.current.x;
    let dy = cy - joyCenter.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }
    setJoyOffset({ x: dx, y: dy });
    onMove(dx / MAX_RADIUS, -dy / MAX_RADIUS);
  };

  const handleLookStart = (e: React.TouchEvent) => {
    if (lookTouchId.current !== null) return;
    const t = e.changedTouches[0];
    lookTouchId.current = t.identifier;
    lookLast.current = { x: t.clientX, y: t.clientY };
  };

  const handleLookMove = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId.current) {
        const dx = t.clientX - lookLast.current.x;
        const dy = t.clientY - lookLast.current.y;
        lookLast.current = { x: t.clientX, y: t.clientY };
        onLook(dx, dy);
        break;
      }
    }
  };

  const handleLookEnd = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId.current) {
        lookTouchId.current = null;
        break;
      }
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-30 touch-none select-none">
      {/* Right-half invisible swipe-to-aim look surface */}
      <div
        className="pointer-events-auto fixed inset-y-0 right-0 w-[60%]"
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        onTouchCancel={handleLookEnd}
      />

      {/* Top-right compact Pause button for touch devices */}
      <button
        type="button"
        onTouchStart={(e) => {
          e.stopPropagation();
          onPause();
        }}
        className="pointer-events-auto fixed right-2 top-2 border border-white/25 bg-[#0e1318]/88 px-2.5 py-1 font-mono-tech text-[10px] font-semibold tracking-wider text-stone-200 sm:right-4 sm:top-4"
      >
        MENU
      </button>

      {/* Left Virtual Movement Joystick */}
      <div
        onTouchStart={handleJoyStart}
        onTouchMove={handleJoyMove}
        onTouchEnd={handleJoyEnd}
        onTouchCancel={handleJoyEnd}
        className="pointer-events-auto fixed bottom-[76px] left-3 flex h-[104px] w-[104px] items-center justify-center rounded-full border-2 border-white/25 bg-[#0d1217]/55 sm:bottom-24 sm:left-6 sm:h-[116px] sm:w-[116px]"
      >
        <div
          className="h-11 w-11 rounded-full border-2 border-amber-400/90 bg-amber-500/35 sm:h-12 sm:w-12"
          style={{ transform: `translate(${joyOffset.x}px, ${joyOffset.y}px)` }}
        />
      </div>

      {/* Bottom-center tappable 5-slot weapon strip for quick mobile switching */}
      <div className="pointer-events-auto fixed bottom-2 left-1/2 flex -translate-x-1/2 gap-1 sm:bottom-5 sm:gap-1.5">
        {getLoadoutSlots(loadout).map(({ slot, id }) => {
          const w = WEAPONS[id];
          const active = slot === activeSlot;
          const isGold = w?.finish === 'gold' || id === 'golden_uzi';
          const isThrow = Boolean(w?.throwKind);
          const count = slotCounts?.[slot];
          return (
            <button
              key={slot}
              type="button"
              onTouchStart={(e) => {
                e.stopPropagation();
                onSelectSlot(slot);
              }}
              className={`border px-1.5 py-1.5 font-mono-tech text-[9px] font-semibold tracking-wide sm:px-2.5 sm:text-[10px] sm:tracking-wider ${
                active
                  ? isGold
                    ? 'border-yellow-400 bg-yellow-500/30 text-yellow-200'
                    : 'border-amber-400 bg-amber-500/30 text-amber-200'
                  : isGold
                    ? 'border-yellow-500/45 bg-[#0d1217]/80 text-yellow-300/85'
                    : 'border-white/20 bg-[#0d1217]/80 text-stone-300'
              }`}
            >
              {w?.shortName ?? id}
              {isThrow && typeof count === 'number' ? `×${count}` : ''}
            </button>
          );
        })}
      </div>

      {/* Right Action Buttons Cluster */}
      <div className="pointer-events-auto fixed bottom-[74px] right-3 flex flex-col items-end gap-2 sm:bottom-24 sm:right-5 sm:gap-2.5">
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Reload */}
          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              onReload();
            }}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-[#0d1217]/80 text-stone-200 active:bg-white/20 sm:h-11 sm:w-11"
            aria-label="Reload"
          >
            <RotateCw className="h-4 w-4" />
          </button>

          {/* Scope / ADS */}
          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              onScope();
            }}
            className={`flex h-11 w-11 items-center justify-center rounded-full border sm:h-12 sm:w-12 ${
              scoped
                ? 'border-amber-400 bg-amber-500/40 text-amber-200'
                : 'border-white/30 bg-[#0d1217]/80 text-stone-200'
            }`}
            aria-label="Scope"
          >
            <Crosshair className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
        </div>

        <div className="flex items-end gap-2.5 sm:gap-3">
          {/* Crouch & Jump stack */}
          <div className="flex flex-col gap-1.5 sm:gap-2">
            <button
              type="button"
              onTouchStart={(e) => {
                e.stopPropagation();
                onJump();
              }}
              className="flex h-10 w-14 items-center justify-center border border-white/30 bg-[#0d1217]/80 font-mono-tech text-[9px] font-semibold tracking-wider text-stone-200 active:bg-white/20 sm:h-11 sm:w-16 sm:text-[10px]"
            >
              JUMP
            </button>
            <button
              type="button"
              onTouchStart={(e) => {
                e.stopPropagation();
                onCrouch();
              }}
              className={`flex h-10 w-14 items-center justify-center border font-mono-tech text-[9px] font-semibold tracking-wider sm:h-11 sm:w-16 sm:text-[10px] ${
                crouched
                  ? 'border-amber-400 bg-amber-500/35 text-amber-200'
                  : 'border-white/30 bg-[#0d1217]/80 text-stone-200'
              }`}
            >
              CROUCH
            </button>
          </div>

          {/* Primary Fire Button */}
          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              onFire(true);
            }}
            onTouchEnd={(e) => {
              e.stopPropagation();
              onFire(false);
            }}
            onTouchCancel={(e) => {
              e.stopPropagation();
              onFire(false);
            }}
            className="flex h-[74px] w-[74px] items-center justify-center rounded-full border-2 border-amber-400 bg-amber-500/45 font-display-tactical text-lg font-extrabold tracking-widest text-white active:bg-amber-500/80 sm:h-20 sm:w-20 sm:text-xl"
          >
            FIRE
          </button>
        </div>
      </div>
    </div>
  );
}
