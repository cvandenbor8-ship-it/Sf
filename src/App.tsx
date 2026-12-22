import { useEffect, useRef, useState } from 'react';
import { ArmoryModal } from './components/ArmoryModal';
import { Hud } from './components/Hud';
import { MenuOverlay } from './components/MenuOverlay';
import { MobileControls } from './components/MobileControls';
import { ShanghaiFpsEngine } from './game/engine';
import { DEFAULT_LOADOUT, type HudSnapshot, type LoadoutState } from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ShanghaiFpsEngine | null>(null);
  const autoStartedRef = useRef(false);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [isTouch, setIsTouch] = useState(false);
  const [armoryOpen, setArmoryOpen] = useState(false);
  const [loadout, setLoadout] = useState<LoadoutState>(DEFAULT_LOADOUT);

  useEffect(() => {
    const touchDetected =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 860);
    setIsTouch(touchDetected);

    let cancelled = false;
    const container = mountRef.current;
    if (!container) return;
    const engine = new ShanghaiFpsEngine(container, (snap) => {
      if (cancelled) return;
      setHud(snap);
      if (
        !autoStartedRef.current &&
        snap.phase === 'menu' &&
        typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('autostart') === '1'
      ) {
        autoStartedRef.current = true;
        engine.startMatch(snap.mode);
      }
    });
    engineRef.current = engine;
    setLoadout(engine.getLoadout());
    return () => {
      cancelled = true;
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = hud?.phase ?? 'loading';
    }
  }, [hud?.phase]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.code === 'Escape' && armoryOpen) {
        e.preventDefault();
        setArmoryOpen(false);
        return;
      }
      if (isEditable) return;
      if (e.code === 'KeyB') {
        e.preventDefault();
        setArmoryOpen((open) => {
          const next = !open;
          if (next && hud?.phase === 'playing') {
            document.exitPointerLock?.();
          }
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [armoryOpen, hud?.phase]);

  const handleLoadoutChange = (next: LoadoutState) => {
    setLoadout(next);
    engineRef.current?.setLoadout(next);
  };

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#0e1216]"
      data-state={hud?.phase ?? 'loading'}
    >
      {/* Dedicated WebGL canvas mount isolated from React re-renders */}
      <div ref={mountRef} data-testid="game-canvas" className="fixed inset-0 h-full w-full" />

      {hud && (hud.phase === 'playing' || hud.phase === 'paused') && (
        <Hud snap={hud} touchMode={isTouch} />
      )}

      {hud && hud.phase === 'playing' && isTouch && !armoryOpen && (
        <MobileControls
          activeSlot={hud.activeSlot}
          loadout={hud.loadout}
          slotCounts={hud.slotCounts}
          scoped={hud.scoped}
          crouched={hud.crouched}
          onMove={(x, y) => engineRef.current?.setMobileMove(x, y)}
          onLook={(dx, dy) => engineRef.current?.addMobileLook(dx, dy)}
          onFire={(active) => engineRef.current?.setMobileFire(active)}
          onJump={() => engineRef.current?.triggerMobileJump()}
          onCrouch={() => engineRef.current?.triggerMobileCrouch()}
          onScope={() => engineRef.current?.triggerMobileScope()}
          onReload={() => engineRef.current?.triggerMobileReload()}
          onSelectSlot={(slot) => engineRef.current?.switchToSlot(slot)}
          onPause={() => engineRef.current?.returnToMenu()}
        />
      )}

      {hud && !armoryOpen && (
        <MenuOverlay
          snap={hud}
          touchEnabled={isTouch}
          onToggleTouch={() => setIsTouch((prev) => !prev)}
          onOpenArmory={() => setArmoryOpen(true)}
          onStart={(mode) => {
            setArmoryOpen(false);
            engineRef.current?.startMatch(mode);
          }}
          onResume={() => engineRef.current?.resumeMatch()}
          onReturnMenu={() => engineRef.current?.returnToMenu()}
          onSetMode={(mode) => engineRef.current?.setMode(mode)}
          onSetGraphics={(gfx) => engineRef.current?.applyGraphicsMode(gfx)}
          onSetSensitivity={(sens) => engineRef.current?.setSensitivity(sens)}
        />
      )}

      {armoryOpen && (
        <ArmoryModal
          loadout={hud?.loadout ?? loadout}
          onChangeLoadout={handleLoadoutChange}
          onClose={() => setArmoryOpen(false)}
        />
      )}
    </div>
  );
}
