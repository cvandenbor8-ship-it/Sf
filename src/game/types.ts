export {
  WEAPONS,
  WEAPON_LIST,
  WEAPON_ORDER,
  DEFAULT_LOADOUT,
  applyWeaponToLoadout,
  getLoadoutSlots,
  getSlotWeaponId,
  type LoadoutState,
  type WeaponArchetype,
  type WeaponAudioProfile,
  type WeaponCategory,
  type WeaponFinish,
  type WeaponSlot,
  type WeaponSpec,
} from './catalog';

import type { LoadoutState, WeaponSlot } from './catalog';

export type WeaponId = string;
export type GameMode = 'tdm' | 'practice';
export type GraphicsMode = 'remastered' | 'classic';
export type Team = 'alpha' | 'bravo';
export type MatchPhase = 'loading' | 'menu' | 'playing' | 'paused' | 'ended';

export interface KillFeedItem {
  id: number;
  killer: string;
  killerTeam: Team;
  victim: string;
  victimTeam: Team;
  weapon: string;
  headshot: boolean;
  timestamp: number;
}

export interface ScoreRow {
  id: string;
  name: string;
  team: Team;
  kills: number;
  deaths: number;
  isPlayer: boolean;
  alive: boolean;
}

export interface RadarBlip {
  x: number;
  z: number;
  yaw: number;
  team: Team;
  isPlayer: boolean;
  firing: boolean;
}

export interface HudSnapshot {
  phase: MatchPhase;
  loadProgress: number;
  loadStatus: string;
  mode: GameMode;
  graphics: GraphicsMode;
  hp: number;
  maxHp: number;
  ap: number;
  maxAp: number;
  alive: boolean;
  respawnTimer: number;
  weaponId: WeaponId;
  activeSlot: WeaponSlot;
  loadout: LoadoutState;
  slotCounts: Record<WeaponSlot, number>;
  ammo: number;
  reserve: number;
  reloading: boolean;
  reloadProgress: number;
  scoped: boolean;
  scopeStage: 0 | 1 | 2;
  crouched: boolean;
  walking: boolean;
  sprinting: boolean;
  airborne: boolean;
  crosshairGap: number; // pixels from center
  hitmarkerType: 'none' | 'hit' | 'headshot' | 'kill';
  damageFlash: number;
  damageAngle: number | null; // radians relative to player look
  flashAlpha: number;
  gasAlpha: number;
  alphaScore: number;
  bravoScore: number;
  scoreLimit: number;
  timeRemaining: number;
  winner: Team | 'draw' | null;
  killFeed: KillFeedItem[];
  scoreboard: ScoreRow[];
  radarBlips: RadarBlip[];
  radarMapUrl: string | null;
  radarBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  speedKmh: number;
  sensitivity: number;
  pointerLocked: boolean;
  lastError: string | null;
  zoneLabel: string;
}
