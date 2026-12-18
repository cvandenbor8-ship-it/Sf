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

  useEffect(() => {
    const touchDetected =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 860);
    setIsTouch(touchDetected);

    const container = mountRef.current;
    if (!container) return;
    const engine = new ShanghaiFpsEngine(container, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0e1216]">
      {/* Dedicated WebGL canvas mount isolated from React re-renders */}
      <div ref={mountRef} className="fixed inset-0 h-full w-full" />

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
