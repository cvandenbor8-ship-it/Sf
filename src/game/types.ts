export type WeaponId = 'm4a1' | 'ak74' | 'psg1' | 'm92f';
export type GameMode = 'tdm' | 'practice';
export type GraphicsMode = 'remastered' | 'classic';
export type Team = 'alpha' | 'bravo';
export type MatchPhase = 'loading' | 'menu' | 'playing' | 'paused' | 'ended';

export interface WeaponSpec {
  id: WeaponId;
  slot: number;
  name: string;
  shortName: string;
  category: 'rifle' | 'sniper' | 'pistol';
  damage: number;
  headshotMult: number;
  fireRate: number; // shots per second
  automatic: boolean;
  magSize: number;
  reserveMax: number;
  reloadTime: number; // seconds
  equipTime: number; // seconds
  moveSpeedMult: number; // Soldier Front weapon weight scaling
  baseSpread: number; // radians
  moveSpread: number; // added while running
  jumpSpread: number; // added while airborne
  crouchMult: number; // spread multiplier when crouched
  walkMult: number; // spread multiplier when shift-walking
  adsSpreadMult: number; // spread multiplier while scoped/ADS
  spreadPerShot: number;
  maxSpread: number;
  spreadRecovery: number; // radians per second
  recoilPitch: number; // upward kick per shot (radians)
  recoilYaw: number; // horizontal kick range per shot (radians)
  adsFov: number;
  hasScope: boolean;
  tracerColor: number;
  muzzleLength: number;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  m4a1: {
    id: 'm4a1',
    slot: 1,
    name: 'M4A1',
    shortName: 'M4A1',
    category: 'rifle',
    damage: 28,
    headshotMult: 2.5,
    fireRate: 10.5,
    automatic: true,
    magSize: 30,
    reserveMax: 90,
    reloadTime: 1.9,
    equipTime: 0.42,
    moveSpeedMult: 1.0,
    baseSpread: 0.006,
    moveSpread: 0.032,
    jumpSpread: 0.075,
    crouchMult: 0.58,
    walkMult: 0.48,
    adsSpreadMult: 0.35,
    spreadPerShot: 0.0085,
    maxSpread: 0.07,
    spreadRecovery: 0.13,
    recoilPitch: 0.014,
    recoilYaw: 0.007,
    adsFov: 52,
    hasScope: false,
    tracerColor: 0xffd27a,
    muzzleLength: 0.92,
  },
  ak74: {
    id: 'ak74',
    slot: 2,
    name: 'AK-74',
    shortName: 'AK74',
    category: 'rifle',
    damage: 36,
    headshotMult: 2.6,
    fireRate: 8.6,
    automatic: true,
    magSize: 30,
    reserveMax: 90,
    reloadTime: 2.15,
    equipTime: 0.48,
    moveSpeedMult: 0.94,
    baseSpread: 0.007,
    moveSpread: 0.038,
    jumpSpread: 0.088,
    crouchMult: 0.56,
    walkMult: 0.46,
    adsSpreadMult: 0.38,
    spreadPerShot: 0.012,
    maxSpread: 0.088,
    spreadRecovery: 0.115,
    recoilPitch: 0.022,
    recoilYaw: 0.014,
    adsFov: 54,
    hasScope: false,
    tracerColor: 0xffaa55,
    muzzleLength: 0.96,
  },
  psg1: {
    id: 'psg1',
    slot: 3,
    name: 'PSG-1',
    shortName: 'PSG1',
    category: 'sniper',
    damage: 105,
    headshotMult: 2.2,
    fireRate: 2.1,
    automatic: false,
    magSize: 5,
    reserveMax: 25,
    reloadTime: 2.45,
    equipTime: 0.58,
    moveSpeedMult: 0.84,
    baseSpread: 0.026, // classic hip/no-scope spread
    moveSpread: 0.065,
    jumpSpread: 0.11,
    crouchMult: 0.5,
    walkMult: 0.45,
    adsSpreadMult: 0.04, // laser accurate when scoped & stopped
    spreadPerShot: 0.032,
    maxSpread: 0.09,
    spreadRecovery: 0.14,
    recoilPitch: 0.036,
    recoilYaw: 0.008,
    adsFov: 24,
    hasScope: true,
    tracerColor: 0xfff0c2,
    muzzleLength: 1.18,
  },
  m92f: {
    id: 'm92f',
    slot: 4,
    name: 'M92F',
    shortName: 'M92F',
    category: 'pistol',
    damage: 24,
    headshotMult: 2.3,
    fireRate: 6.2,
    automatic: false,
    magSize: 15,
    reserveMax: 60,
    reloadTime: 1.45,
    equipTime: 0.28,
    moveSpeedMult: 1.07,
    baseSpread: 0.01,
    moveSpread: 0.022,
    jumpSpread: 0.055,
    crouchMult: 0.65,
    walkMult: 0.55,
    adsSpreadMult: 0.5,
    spreadPerShot: 0.011,
    maxSpread: 0.055,
    spreadRecovery: 0.16,
    recoilPitch: 0.016,
    recoilYaw: 0.006,
    adsFov: 60,
    hasScope: false,
    tracerColor: 0xffe4a8,
    muzzleLength: 0.62,
  },
};

export const WEAPON_ORDER: WeaponId[] = ['m4a1', 'ak74', 'psg1', 'm92f'];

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
  ammo: number;
  reserve: number;
  reloading: boolean;
  reloadProgress: number;
  scoped: boolean;
  scopeStage: 0 | 1 | 2;
  crouched: boolean;
  walking: boolean;
  airborne: boolean;
  crosshairGap: number; // pixels from center
  hitmarkerType: 'none' | 'hit' | 'headshot' | 'kill';
  damageFlash: number;
  damageAngle: number | null; // radians relative to player look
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
