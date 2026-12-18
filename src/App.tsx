import { useEffect, useRef, useState } from 'react';
import { Hud } from './components/Hud';
import { MenuOverlay } from './components/MenuOverlay';
import { MobileControls } from './components/MobileControls';
import { ShanghaiFpsEngine } from './game/engine';
import type { HudSnapshot } from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ShanghaiFpsEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [isTouch, setIsTouch] = useState(false);
  const [startupError, setStartupError] = useState<string | null>(null);

  useEffect(() => {
    const touchDetected =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 860);
    setIsTouch(touchDetected);

    const container = mountRef.current;
    if (!container) return;
    let engine: ShanghaiFpsEngine;
    try {
      engine = new ShanghaiFpsEngine(container, (snap) => {
        setHud(snap);
      });
      engineRef.current = engine;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setStartupError(message || 'The 3D engine could not start.');
      console.error('SF startup failed:', error);
      return;
    }
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0e1216]">
      {/* Dedicated WebGL canvas mount isolated from React re-renders */}
      <div ref={mountRef} className="fixed inset-0 h-full w-full" />

      {!hud && !startupError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e1216] px-6 text-center text-stone-100">
          <div>
            <div className="text-2xl font-bold tracking-widest">SOLDIER FRONT</div>
            <div className="mt-3 text-sm text-stone-400">Starting 3D engine and loading Shanghai...</div>
            <div className="mx-auto mt-5 h-1 w-48 overflow-hidden rounded bg-stone-800">
              <div className="h-full w-1/3 animate-pulse rounded bg-cyan-500" />
            </div>
          </div>
        </div>
      )}

      {startupError && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0e1216] px-6 text-stone-100">
          <div className="max-w-lg rounded-xl border border-red-500/40 bg-[#171d23] p-6">
            <div className="text-xl font-bold">3D engine failed to start</div>
            <p className="mt-3 break-words text-sm text-stone-300">{startupError}</p>
            <p className="mt-4 text-xs text-stone-500">This is a startup error, not a loading delay. Try a browser with WebGL enabled.</p>
          </div>
        </div>
      )}

      {hud && (hud.phase === 'playing' || hud.phase === 'paused') && (
        <Hud snap={hud} touchMode={isTouch} />
      )}

      {hud && hud.phase === 'playing' && isTouch && (
        <MobileControls
          activeWeapon={hud.weaponId}
          scoped={hud.scoped}
          crouched={hud.crouched}
          onMove={(x, y) => engineRef.current?.setMobileMove(x, y)}
          onLook={(dx, dy) => engineRef.current?.addMobileLook(dx, dy)}
          onFire={(active) => engineRef.current?.setMobileFire(active)}
          onJump={() => engineRef.current?.triggerMobileJump()}
          onCrouch={() => engineRef.current?.triggerMobileCrouch()}
          onScope={() => engineRef.current?.triggerMobileScope()}
          onReload={() => engineRef.current?.triggerMobileReload()}
          onSelectWeapon={(id) => engineRef.current?.switchWeaponById(id)}
          onPause={() => engineRef.current?.returnToMenu()}
        />
      )}

      {hud && (
        <MenuOverlay
          snap={hud}
          touchEnabled={isTouch}
          onToggleTouch={() => setIsTouch((prev) => !prev)}
          onStart={(mode) => engineRef.current?.startMatch(mode)}
          onResume={() => engineRef.current?.resumeMatch()}
          onReturnMenu={() => engineRef.current?.returnToMenu()}
          onSetMode={(mode) => engineRef.current?.setMode(mode)}
          onSetGraphics={(gfx) => engineRef.current?.applyGraphicsMode(gfx)}
          onSetSensitivity={(sens) => engineRef.current?.setSensitivity(sens)}
        />
      )}
    </div>
  );
}
