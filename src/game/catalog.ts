export type WeaponCategory =
  | 'ar'
  | 'smg'
  | 'sniper'
  | 'shotgun'
  | 'mg'
  | 'pistol'
  | 'melee'
  | 'lethal'
  | 'tactical';

export type WeaponSlot = 1 | 2 | 3 | 4 | 5;

export type WeaponFinish =
  | 'steel'
  | 'black'
  | 'gold'
  | 'wood'
  | 'tan'
  | 'olive'
  | 'chrome'
  | 'silver'
  | 'polymer'
  | 'shark';

export type WeaponArchetype =
  | 'ar_m4'
  | 'ar_ak'
  | 'ar_bullpup'
  | 'ar_scar_g3'
  | 'smg_uzi'
  | 'smg_mp5'
  | 'smg_p90'
  | 'smg_kriss'
  | 'smg_thompson'
  | 'smg_dual'
  | 'sniper_bolt'
  | 'sniper_semi'
  | 'sniper_barrett'
  | 'shotgun_pump'
  | 'shotgun_auto'
  | 'shotgun_double'
  | 'mg_belt'
  | 'mg_gatling'
  | 'mg_dp28'
  | 'pistol_auto'
  | 'pistol_revolver'
  | 'pistol_dual'
  | 'pistol_luger'
  | 'melee_knife'
  | 'melee_hatchet'
  | 'melee_katana'
  | 'melee_machete'
  | 'melee_shark'
  | 'nade_frag'
  | 'nade_pineapple'
  | 'nade_gas'
  | 'nade_smoke'
  | 'nade_flash';

export type WeaponAudioProfile =
  | 'ar'
  | 'ak'
  | 'smg'
  | 'suppressed'
  | 'sniper'
  | 'heavy_sniper'
  | 'shotgun'
  | 'mg'
  | 'gatling'
  | 'pistol'
  | 'revolver'
  | 'melee'
  | 'throw';

export interface WeaponSpec {
  id: string;
  slot: WeaponSlot;
  name: string;
  shortName: string;
  category: WeaponCategory;
  archetype: WeaponArchetype;
  finish: WeaponFinish;
  audio: WeaponAudioProfile;
  special?: boolean;
  desc: string;
  damage: number;
  headshotMult: number;
  fireRate: number; // shots/swings per second
  automatic: boolean;
  magSize: number;
  reserveMax: number;
  reloadTime: number;
  equipTime: number;
  moveSpeedMult: number;
  baseSpread: number;
  moveSpread: number;
  jumpSpread: number;
  crouchMult: number;
  walkMult: number;
  adsSpreadMult: number;
  spreadPerShot: number;
  maxSpread: number;
  spreadRecovery: number;
  recoilPitch: number;
  recoilYaw: number;
  adsFov: number;
  hasScope: boolean;
  tracerColor: number;
  pellets?: number;
  suppressed?: boolean;
  dualWield?: boolean;
  meleeRange?: number;
  throwKind?: 'frag' | 'rgd5' | 'pineapple' | 'gas' | 'smoke' | 'flash';
  blastRadius?: number;
  blastDamage?: number;
}

export interface LoadoutState {
  primary: string;
  secondary: string;
  melee: string;
  lethal: string;
  tactical: string;
}

export const DEFAULT_LOADOUT: LoadoutState = {
  primary: 'golden_uzi',
  secondary: 'deagle',
  melee: 'm9_knife',
  lethal: 'm67',
  tactical: 'flashbang',
};

type PartialSpec = Partial<WeaponSpec> & {
  id: string;
  name: string;
  shortName?: string;
  desc: string;
  archetype: WeaponArchetype;
  finish?: WeaponFinish;
};

function makeAr(p: PartialSpec): WeaponSpec {
  return {
    slot: 1,
    shortName: p.shortName ?? p.name.slice(0, 8).toUpperCase(),
    category: 'ar',
    finish: p.finish ?? 'steel',
    audio: p.audio ?? 'ar',
    damage: 29,
    headshotMult: 2.5,
    fireRate: 9.6,
    automatic: true,
    magSize: 30,
    reserveMax: 90,
    reloadTime: 2.0,
    equipTime: 0.44,
    moveSpeedMult: 0.96,
    baseSpread: 0.0065,
    moveSpread: 0.034,
    jumpSpread: 0.078,
    crouchMult: 0.56,
    walkMult: 0.48,
    adsSpreadMult: 0.34,
    spreadPerShot: 0.0095,
    maxSpread: 0.074,
    spreadRecovery: 0.125,
    recoilPitch: 0.016,
    recoilYaw: 0.009,
    adsFov: 52,
    hasScope: false,
    tracerColor: 0xffd27a,
    ...p,
  };
}

function makeSmg(p: PartialSpec): WeaponSpec {
  return {
    slot: 1,
    shortName: p.shortName ?? p.name.slice(0, 8).toUpperCase(),
    category: 'smg',
    finish: p.finish ?? 'black',
    audio: p.audio ?? 'smg',
    damage: 22,
    headshotMult: 2.35,
    fireRate: 12.8,
    automatic: true,
    magSize: 32,
    reserveMax: 128,
    reloadTime: 1.7,
    equipTime: 0.34,
    moveSpeedMult: 1.04,
    baseSpread: 0.012,
    moveSpread: 0.024,
    jumpSpread: 0.058,
    crouchMult: 0.62,
    walkMult: 0.54,
    adsSpreadMult: 0.46,
    spreadPerShot: 0.0075,
    maxSpread: 0.068,
    spreadRecovery: 0.16,
    recoilPitch: 0.012,
    recoilYaw: 0.01,
    adsFov: 58,
    hasScope: false,
    tracerColor: 0xffe19c,
    ...p,
  };
}

function makeSniper(p: PartialSpec): WeaponSpec {
  return {
    slot: 1,
    shortName: p.shortName ?? p.name.slice(0, 8).toUpperCase(),
    category: 'sniper',
    finish: p.finish ?? 'black',
    audio: p.audio ?? 'sniper',
    damage: 112,
    headshotMult: 2.4,
    fireRate: 0.85,
    automatic: false,
    magSize: 5,
    reserveMax: 25,
    reloadTime: 2.6,
    equipTime: 0.58,
    moveSpeedMult: 0.82,
    baseSpread: 0.03,
    moveSpread: 0.072,
    jumpSpread: 0.12,
    crouchMult: 0.5,
    walkMult: 0.45,
    adsSpreadMult: 0.035,
    spreadPerShot: 0.036,
    maxSpread: 0.095,
    spreadRecovery: 0.14,
    recoilPitch: 0.042,
    recoilYaw: 0.01,
    adsFov: 24,
    hasScope: true,
    tracerColor: 0xfff0c2,
    ...p,
  };
}

function makeShotgun(p: PartialSpec): WeaponSpec {
  return {
    slot: 1,
    shortName: p.shortName ?? p.name.slice(0, 8).toUpperCase(),
    category: 'shotgun',
    finish: p.finish ?? 'black',
    audio: p.audio ?? 'shotgun',
    damage: 16,
    headshotMult: 1.75,
    fireRate: 1.35,
    automatic: false,
    magSize: 7,
    reserveMax: 35,
    reloadTime: 2.35,
    equipTime: 0.44,
    moveSpeedMult: 0.96,
    baseSpread: 0.048,
    moveSpread: 0.02,
    jumpSpread: 0.04,
    crouchMult: 0.78,
    walkMult: 0.82,
    adsSpreadMult: 0.72,
    spreadPerShot: 0.015,
    maxSpread: 0.09,
    spreadRecovery: 0.15,
    recoilPitch: 0.045,
    recoilYaw: 0.018,
    adsFov: 60,
    hasScope: false,
    tracerColor: 0xffc66d,
    pellets: 7,
    ...p,
  };
}

function makeMg(p: PartialSpec): WeaponSpec {
  return {
    slot: 1,
    shortName: p.shortName ?? p.name.slice(0, 8).toUpperCase(),
    category: 'mg',
    finish: p.finish ?? 'olive',
    audio: p.audio ?? 'mg',
    damage: 27,
    headshotMult: 2.2,
    fireRate: 10.2,
    automatic: true,
    magSize: 100,
    reserveMax: 200,
    reloadTime: 3.3,
    equipTime: 0.68,
    moveSpeedMult: 0.8,
    baseSpread: 0.012,
    moveSpread: 0.042,
    jumpSpread: 0.095,
    crouchMult: 0.52,
    walkMult: 0.5,
    adsSpreadMult: 0.48,
    spreadPerShot: 0.006,
    maxSpread: 0.088,
    spreadRecovery: 0.11,
    recoilPitch: 0.017,
    recoilYaw: 0.014,
    adsFov: 56,
    hasScope: false,
    tracerColor: 0xffbe63,
    ...p,
  };
}

function makePistol(p: PartialSpec): WeaponSpec {
  return {
    slot: 2,
    shortName: p.shortName ?? p.name.slice(0, 8).toUpperCase(),
    category: 'pistol',
    finish: p.finish ?? 'steel',
    audio: p.audio ?? 'pistol',
    damage: 24,
    headshotMult: 2.35,
    fireRate: 6.2,
    automatic: false,
    magSize: 15,
    reserveMax: 60,
    reloadTime: 1.4,
    equipTime: 0.26,
    moveSpeedMult: 1.07,
    baseSpread: 0.01,
    moveSpread: 0.022,
    jumpSpread: 0.055,
    crouchMult: 0.65,
    walkMult: 0.55,
    adsSpreadMult: 0.48,
    spreadPerShot: 0.011,
    maxSpread: 0.055,
    spreadRecovery: 0.17,
    recoilPitch: 0.016,
    recoilYaw: 0.006,
    adsFov: 60,
    hasScope: false,
    tracerColor: 0xffe4a8,
    ...p,
  };
}

function makeMelee(p: PartialSpec): WeaponSpec {
  return {
    slot: 3,
    shortName: p.shortName ?? p.name.slice(0, 8).toUpperCase(),
    category: 'melee',
    finish: p.finish ?? 'steel',
    audio: 'melee',
    damage: 58,
    headshotMult: 1.65,
    fireRate: 1.85,
    automatic: false,
    magSize: 1,
    reserveMax: 0,
    reloadTime: 0,
    equipTime: 0.22,
    moveSpeedMult: 1.16,
    baseSpread: 0,
    moveSpread: 0,
    jumpSpread: 0,
    crouchMult: 1,
    walkMult: 1,
    adsSpreadMult: 1,
    spreadPerShot: 0,
    maxSpread: 0,
    spreadRecovery: 1,
    recoilPitch: 0,
    recoilYaw: 0,
    adsFov: 74,
    hasScope: false,
    tracerColor: 0xffffff,
    meleeRange: 2.55,
    ...p,
  };
}

function makeThrowable(p: PartialSpec & { slot: 4 | 5; throwKind: NonNullable<WeaponSpec['throwKind']> }): WeaponSpec {
  return {
    shortName: p.shortName ?? p.name.slice(0, 8).toUpperCase(),
    category: p.slot === 4 ? 'lethal' : 'tactical',
    finish: p.finish ?? 'olive',
    audio: 'throw',
    damage: 0,
    headshotMult: 1,
    fireRate: 1.2,
    automatic: false,
    magSize: 1,
    reserveMax: p.slot === 4 ? 1 : 2,
    reloadTime: 0,
    equipTime: 0.25,
    moveSpeedMult: 1.12,
    baseSpread: 0,
    moveSpread: 0,
    jumpSpread: 0,
    crouchMult: 1,
    walkMult: 1,
    adsSpreadMult: 1,
    spreadPerShot: 0,
    maxSpread: 0,
    spreadRecovery: 1,
    recoilPitch: 0,
    recoilYaw: 0,
    adsFov: 74,
    hasScope: false,
    tracerColor: 0xffffff,
    blastRadius: 7.5,
    blastDamage: 120,
    ...p,
  };
}

const ALL_SPECS: WeaponSpec[] = [
  // === SPECIAL / FEATURED (Golden UZI first!) ===
  makeSmg({
    id: 'golden_uzi',
    name: 'Golden UZI',
    shortName: 'GOLD UZI',
    archetype: 'smg_uzi',
    finish: 'gold',
    special: true,
    desc: 'Brushed 24k gold edition. Blistering fire rate, extended 36-round mag, top mobility.',
    damage: 25,
    headshotMult: 2.5,
    fireRate: 15.0,
    magSize: 36,
    reserveMax: 144,
    reloadTime: 1.48,
    moveSpeedMult: 1.1,
    recoilPitch: 0.011,
    recoilYaw: 0.0085,
    tracerColor: 0xfde047,
  }),

  // === ASSAULT RIFLES & CARBINES (29) ===
  makeAr({ id: 'ak74', name: 'AK-74', shortName: 'AK-74', archetype: 'ar_ak', finish: 'wood', audio: 'ak', desc: 'Iconic stamped Soviet 5.45mm rifle with hard punch.', damage: 35, fireRate: 8.6, recoilPitch: 0.022, recoilYaw: 0.014, moveSpeedMult: 0.94 }),
  makeAr({ id: 'ak47s_black', name: 'AK-47S Black', shortName: 'AK47 BLK', archetype: 'ar_ak', finish: 'black', audio: 'ak', desc: 'Tactical matte-black AK-47S folding stock carbine.', damage: 39, fireRate: 8.0, recoilPitch: 0.025, recoilYaw: 0.016, moveSpeedMult: 0.94 }),
  makeAr({ id: 'ak47s_gold', name: 'AK-47S Gold', shortName: 'AK47 GLD', archetype: 'ar_ak', finish: 'gold', audio: 'ak', special: true, desc: 'Gold-plated collector AK-47S with heavier stopping power.', damage: 41, fireRate: 8.2, magSize: 32, reserveMax: 96, recoilPitch: 0.023, recoilYaw: 0.014, tracerColor: 0xfacc15 }),
  makeAr({ id: 'ak103', name: 'AK-103', shortName: 'AK-103', archetype: 'ar_ak', finish: 'black', audio: 'ak', desc: 'Modern polymer 7.62×39mm AK platform.', damage: 38, fireRate: 8.3, recoilPitch: 0.023, recoilYaw: 0.014 }),
  makeAr({ id: 'evl_ak103', name: 'EVL_AK103', shortName: 'EVL AK', archetype: 'ar_ak', finish: 'black', audio: 'ak', special: true, desc: 'Scoped tactical EVL AK-103 with enhanced accuracy.', damage: 39, fireRate: 8.2, hasScope: true, adsFov: 36, adsSpreadMult: 0.14, recoilPitch: 0.021 }),
  makeAr({ id: 'ak200', name: 'AK-200', shortName: 'AK-200', archetype: 'ar_ak', finish: 'black', audio: 'ak', desc: 'Railed 200-series Kalashnikov with balanced recoil.', damage: 34, fireRate: 9.2, recoilPitch: 0.018, recoilYaw: 0.011 }),
  makeAr({ id: 'an94', name: 'AN-94', shortName: 'AN-94', archetype: 'ar_ak', finish: 'black', audio: 'ak', desc: 'Hyper-accurate Abakan rifle with crisp bursts.', damage: 33, fireRate: 10.4, baseSpread: 0.005, recoilPitch: 0.014, recoilYaw: 0.008 }),
  makeAr({ id: 'm4a1', name: 'Colt M4A1', shortName: 'M4A1', archetype: 'ar_m4', finish: 'steel', audio: 'ar', desc: 'Standard SF carbine: low recoil, tight grouping, reliable.', damage: 28, fireRate: 10.5, moveSpeedMult: 1.0, recoilPitch: 0.014, recoilYaw: 0.007 }),
  makeAr({ id: 'm16a2', name: 'Colt M16A2', shortName: 'M16A2', archetype: 'ar_m4', finish: 'black', audio: 'ar', desc: 'Full-length service rifle built for mid-range precision.', damage: 31, fireRate: 8.8, baseSpread: 0.0048, recoilPitch: 0.013, recoilYaw: 0.006 }),
  makeAr({ id: 'k1', name: 'Daewoo K1', shortName: 'K1', archetype: 'ar_m4', finish: 'steel', audio: 'smg', desc: 'Compact Korean 5.56mm SMG-carbine hybrid.', damage: 26, fireRate: 11.2, moveSpeedMult: 1.02, recoilPitch: 0.013 }),
  makeAr({ id: 'k2', name: 'Daewoo K2', shortName: 'K2', archetype: 'ar_m4', finish: 'black', audio: 'ar', desc: 'Balanced Daewoo service rifle favored in classic SF.', damage: 30, fireRate: 9.4, baseSpread: 0.0055, recoilPitch: 0.016 }),
  makeAr({ id: 'famas', name: 'FA-MAS', shortName: 'FAMAS', archetype: 'ar_bullpup', finish: 'black', audio: 'ar', desc: 'High-RPM French bullpup shredder in close corridors.', damage: 26, fireRate: 12.2, magSize: 25, reserveMax: 100, moveSpeedMult: 1.0, recoilPitch: 0.015 }),
  makeAr({ id: 'fg42', name: 'FG 42', shortName: 'FG42', archetype: 'ar_scar_g3', finish: 'wood', audio: 'ak', desc: 'WWII paratrooper battle rifle firing full-power rounds.', damage: 39, fireRate: 7.8, magSize: 20, reserveMax: 80, recoilPitch: 0.024 }),
  makeAr({ id: 'stg44', name: 'StG 44', shortName: 'STG44', archetype: 'ar_ak', finish: 'wood', audio: 'ak', desc: 'Original classic assault rifle with heavy punch.', damage: 36, fireRate: 8.0, recoilPitch: 0.021 }),
  makeAr({ id: 'fn_fal', name: 'FN FAL', shortName: 'FN FAL', archetype: 'ar_scar_g3', finish: 'wood', audio: 'ak', desc: 'Hard-hitting 7.62 NATO battle rifle.', damage: 42, fireRate: 7.2, magSize: 20, reserveMax: 80, moveSpeedMult: 0.9, recoilPitch: 0.027 }),
  makeAr({ id: 'scar_h', name: 'FN SCAR-H', shortName: 'SCAR-H', archetype: 'ar_scar_g3', finish: 'tan', audio: 'ak', desc: 'Modular desert-tan 7.62mm assault rifle.', damage: 40, fireRate: 7.8, magSize: 20, reserveMax: 80, recoilPitch: 0.022 }),
  makeAr({ id: 'g3a3', name: 'G3A3', shortName: 'G3A3', archetype: 'ar_scar_g3', finish: 'olive', audio: 'ak', desc: 'Roller-delayed 7.62mm rifle with commanding damage.', damage: 41, fireRate: 7.4, magSize: 20, reserveMax: 80, recoilPitch: 0.026 }),
  makeAr({ id: 'g36c', name: 'G36C', shortName: 'G36C', archetype: 'ar_scar_g3', finish: 'black', audio: 'ar', desc: 'Compact HK polymer carbine built for fast rushes.', damage: 28, fireRate: 10.2, moveSpeedMult: 1.0, recoilPitch: 0.013 }),
  makeAr({ id: 'galil', name: 'Galil', shortName: 'GALIL', archetype: 'ar_ak', finish: 'steel', audio: 'ak', desc: 'Rugged 35-round rifle with steady sustained output.', damage: 31, fireRate: 9.0, magSize: 35, reserveMax: 105, recoilPitch: 0.017 }),
  makeAr({ id: 'hk416', name: 'HK416', shortName: 'HK416', archetype: 'ar_m4', finish: 'black', audio: 'ar', desc: 'Piston-driven elite carbine with razor handling.', damage: 30, fireRate: 10.3, baseSpread: 0.0052, recoilPitch: 0.013 }),
  makeAr({ id: 'type89', name: 'Howa Type 89', shortName: 'TYPE 89', archetype: 'ar_scar_g3', finish: 'black', audio: 'ar', desc: 'Precision Japanese 5.56mm service rifle.', damage: 29, fireRate: 9.8, baseSpread: 0.0054, recoilPitch: 0.014 }),
  makeAr({ id: 'm1_carbine', name: 'M1 Carbine', shortName: 'M1 CARB', archetype: 'ar_scar_g3', finish: 'wood', audio: 'pistol', desc: 'Lightweight walnut semi-auto carbine with crisp taps.', damage: 36, automatic: false, fireRate: 6.5, magSize: 15, reserveMax: 75, moveSpeedMult: 1.03, recoilPitch: 0.015 }),
  makeAr({ id: 'qbz97', name: 'Norinco QBZ-97', shortName: 'QBZ-97', archetype: 'ar_bullpup', finish: 'black', audio: 'ar', desc: '5.56mm export bullpup favored across Shanghai servers.', damage: 30, fireRate: 9.6, recoilPitch: 0.014 }),
  makeAr({ id: 'sg551', name: 'SIG SG551', shortName: 'SG551', archetype: 'ar_scar_g3', finish: 'olive', audio: 'ar', desc: 'Swiss precision carbine with low horizontal drift.', damage: 30, fireRate: 9.3, hasScope: true, adsFov: 40, adsSpreadMult: 0.16, recoilPitch: 0.014 }),
  makeAr({ id: 'aug', name: 'Steyr AUG', shortName: 'AUG', archetype: 'ar_bullpup', finish: 'olive', audio: 'ar', desc: 'Integrated optic bullpup with clean recoil line.', damage: 29, fireRate: 9.6, hasScope: true, adsFov: 38, adsSpreadMult: 0.18, recoilPitch: 0.014 }),
  makeAr({ id: 'aug_a3', name: 'Steyr AUG A3', shortName: 'AUG A3', archetype: 'ar_bullpup', finish: 'black', audio: 'ar', desc: 'Upgraded railed AUG A3 with faster cyclic speed.', damage: 30, fireRate: 10.2, hasScope: true, adsFov: 36, adsSpreadMult: 0.15, recoilPitch: 0.013 }),
  makeAr({ id: 't65k2', name: 'T65K2', shortName: 'T65K2', archetype: 'ar_m4', finish: 'steel', audio: 'ar', desc: 'Taiwanese piston-driven rifle with dependable control.', damage: 29, fireRate: 9.4, recoilPitch: 0.015 }),
  makeAr({ id: 'tar21', name: 'TAR-21', shortName: 'TAR-21', archetype: 'ar_bullpup', finish: 'tan', audio: 'ar', desc: 'Aggressive close-quarters Tavor bullpup.', damage: 29, fireRate: 10.6, moveSpeedMult: 1.0, recoilPitch: 0.015 }),
  makeAr({ id: 'xm8', name: 'XM8', shortName: 'XM8', archetype: 'ar_bullpup', finish: 'polymer', audio: 'ar', desc: 'Futuristic polymer assault rifle with snappy ADS.', damage: 28, fireRate: 10.4, equipTime: 0.38, recoilPitch: 0.012 }),

  // === SUBMACHINE GUNS (11 + Golden UZI above = 12) ===
  makeSmg({ id: 'benelli_mx4', name: 'Benelli MX4', shortName: 'MX4', archetype: 'smg_mp5', finish: 'black', desc: 'High-control 9mm submachine gun for agile flanks.', damage: 22, fireRate: 12.2, magSize: 30, reserveMax: 120 }),
  makeSmg({ id: 'k7', name: 'Daewoo K7', shortName: 'K7', archetype: 'smg_mp5', finish: 'black', audio: 'suppressed', suppressed: true, desc: 'Integrally suppressed 9mm SMG with whisper recoil.', damage: 21, fireRate: 12.6, recoilPitch: 0.009, recoilYaw: 0.007 }),
  makeSmg({ id: 'dual_mp9', name: 'Dual MP9', shortName: 'DUAL MP9', archetype: 'smg_dual', finish: 'black', dualWield: true, desc: 'Akimbo machine pistols spitting alternating storms.', damage: 19, fireRate: 16.5, magSize: 60, reserveMax: 180, reloadTime: 2.25, moveSpread: 0.03 }),
  makeSmg({ id: 'kriss_v', name: 'KRISS Super V', shortName: 'KRISS V', archetype: 'smg_kriss', finish: 'black', desc: 'Recessed recoil vector system for laser full-auto.', damage: 24, fireRate: 14.4, magSize: 28, reserveMax: 112, recoilPitch: 0.0085 }),
  makeSmg({ id: 'mac10', name: 'MAC-10', shortName: 'MAC-10', archetype: 'smg_uzi', finish: 'black', desc: 'Pocket buzzsaw built strictly for point-blank brawls.', damage: 20, fireRate: 16.0, magSize: 30, reserveMax: 120, moveSpeedMult: 1.09, baseSpread: 0.017 }),
  makeSmg({ id: 'mp5', name: 'MP5', shortName: 'MP5', archetype: 'smg_mp5', finish: 'steel', desc: 'Classic counter-terrorist SMG with buttery handling.', damage: 23, fireRate: 11.8, magSize: 30, reserveMax: 120, baseSpread: 0.0095 }),
  makeSmg({ id: 'mp7a1', name: 'MP7A1', shortName: 'MP7A1', archetype: 'smg_mp5', finish: 'polymer', desc: 'Armor-piercing PDW with blistering rate of fire.', damage: 22, fireRate: 13.8, magSize: 40, reserveMax: 160, moveSpeedMult: 1.07 }),
  makeSmg({ id: 'p90', name: 'P90', shortName: 'P90', archetype: 'smg_p90', finish: 'polymer', desc: '50-round top-fed magazine monster for multi-kills.', damage: 21, fireRate: 13.2, magSize: 50, reserveMax: 150, reloadTime: 2.05 }),
  makeSmg({ id: 'thompson_m1', name: 'Thompson M1', shortName: 'TOMMY', archetype: 'smg_thompson', finish: 'wood', audio: 'ak', desc: 'Heavy .45 ACP vintage SMG with wood furniture.', damage: 28, fireRate: 10.2, magSize: 30, reserveMax: 120, moveSpeedMult: 0.97 }),
  makeSmg({ id: 'ump45', name: 'UMP45', shortName: 'UMP45', archetype: 'smg_mp5', finish: 'black', desc: 'Slow-firing .45 ACP SMG packing rifle-like punch.', damage: 30, fireRate: 9.2, magSize: 25, reserveMax: 100 }),
  makeSmg({ id: 'uzi', name: 'UZI', shortName: 'UZI', archetype: 'smg_uzi', finish: 'steel', desc: 'Compact stamped-steel SMG with fast mobility.', damage: 22, fireRate: 13.4, magSize: 32, reserveMax: 128, moveSpeedMult: 1.08 }),

  // === SNIPER & MARKSMAN RIFLES (17) ===
  makeSniper({ id: 'awp', name: 'AWP', shortName: 'AWP', archetype: 'sniper_bolt', finish: 'olive', desc: 'Arctic Warfare magnum bolt-action: reliable one-shot.', damage: 130, fireRate: 0.72, magSize: 10, reserveMax: 30 }),
  makeSniper({ id: 'barrett_m82', name: 'Barrett M82', shortName: 'M82 .50', archetype: 'sniper_barrett', finish: 'black', audio: 'heavy_sniper', desc: '.50 BMG anti-materiel titan with thunderous blast.', damage: 175, fireRate: 1.15, magSize: 10, reserveMax: 30, moveSpeedMult: 0.72, recoilPitch: 0.068 }),
  makeSniper({ id: 'blaser_r93', name: 'Blaser R93', shortName: 'R93', archetype: 'sniper_bolt', finish: 'wood', desc: 'Straight-pull tactical sniper with nimble movement.', damage: 118, fireRate: 0.95, magSize: 5, reserveMax: 25, moveSpeedMult: 0.89 }),
  makeSniper({ id: 'm200', name: 'CheyTac M200', shortName: 'M200', archetype: 'sniper_bolt', finish: 'tan', audio: 'heavy_sniper', desc: 'Intervention long-range bolt rifle. Iconic quick-scoper.', damage: 145, fireRate: 0.76, magSize: 7, reserveMax: 28, adsFov: 20 }),
  makeSniper({ id: 'svd', name: 'Dragunov SVD', shortName: 'SVD', archetype: 'sniper_semi', finish: 'wood', desc: 'Semi-auto Soviet DMR built for rapid follow-ups.', damage: 82, fireRate: 2.5, magSize: 10, reserveMax: 40, recoilPitch: 0.032 }),
  makeSniper({ id: 'fr_f2', name: 'FR-F2', shortName: 'FR-F2', archetype: 'sniper_bolt', finish: 'black', desc: 'French marksman rifle with lightning scope speed.', damage: 115, fireRate: 0.9, magSize: 10, reserveMax: 30, equipTime: 0.45 }),
  makeSniper({ id: 'k14', name: 'K14', shortName: 'K14', archetype: 'sniper_bolt', finish: 'olive', desc: 'Modern Korean tactical bolt rifle.', damage: 120, fireRate: 0.88, magSize: 5, reserveMax: 25 }),
  makeSniper({ id: 'm14_ebr', name: 'M14 EBR', shortName: 'M14 EBR', archetype: 'sniper_semi', finish: 'steel', desc: 'Enhanced Battle Rifle DMR shredding mid-long lanes.', damage: 64, fireRate: 3.8, magSize: 20, reserveMax: 60, recoilPitch: 0.024 }),
  makeSniper({ id: 'm110_sass', name: 'M110 SASS', shortName: 'M110', archetype: 'sniper_semi', finish: 'tan', audio: 'suppressed', suppressed: true, desc: 'Suppressed semi-auto 7.62mm sniper system.', damage: 74, fireRate: 3.1, magSize: 10, reserveMax: 40, recoilPitch: 0.025 }),
  makeSniper({ id: 'msg90', name: 'MSG-90', shortName: 'MSG-90', archetype: 'sniper_semi', finish: 'black', desc: 'Lightweight military cousin to the PSG-1.', damage: 96, fireRate: 2.15, magSize: 5, reserveMax: 25, moveSpeedMult: 0.88 }),
  makeSniper({ id: 'ots48k', name: 'OTs-48K', shortName: 'OTs-48K', archetype: 'sniper_bolt', finish: 'wood', desc: 'Bullpup-converted bolt sniper with compact profile.', damage: 116, fireRate: 0.86, magSize: 5, reserveMax: 25, moveSpeedMult: 0.9 }),
  makeSniper({ id: 'psg1', name: 'PSG-1', shortName: 'PSG-1', archetype: 'sniper_semi', finish: 'black', desc: 'Classic Soldier Front semi-auto king of Shanghai mid.', damage: 105, fireRate: 2.1, magSize: 5, reserveMax: 25, moveSpeedMult: 0.84 }),
  makeSniper({ id: 'sv98', name: 'SV-98', shortName: 'SV-98', archetype: 'sniper_bolt', finish: 'olive', desc: 'Russian competition-grade bolt-action rifle.', damage: 122, fireRate: 0.82, magSize: 10, reserveMax: 30 }),
  makeSniper({ id: 'tac50', name: 'TAC-50', shortName: 'TAC-50', archetype: 'sniper_barrett', finish: 'olive', audio: 'heavy_sniper', desc: 'Record-setting .50 caliber bolt-action eliminator.', damage: 180, fireRate: 0.62, magSize: 5, reserveMax: 20, moveSpeedMult: 0.74, recoilPitch: 0.072 }),
  makeSniper({ id: 'tango51', name: 'Tango 51', shortName: 'TANGO 51', archetype: 'sniper_bolt', finish: 'black', desc: 'Ultralight police sniper with pinpoint consistency.', damage: 118, fireRate: 0.92, magSize: 5, reserveMax: 25, moveSpeedMult: 0.9 }),
  makeSniper({ id: 'wa2000', name: 'WA 2000', shortName: 'WA 2000', archetype: 'sniper_semi', finish: 'wood', desc: 'Rare bullpup precision semi-auto walnut rifle.', damage: 108, fireRate: 2.0, magSize: 6, reserveMax: 30 }),
  makeSniper({ id: 'm76', name: 'Zastava M76', shortName: 'M76', archetype: 'sniper_semi', finish: 'wood', desc: 'Heavy 7.92mm designated marksman rifle.', damage: 78, fireRate: 2.7, magSize: 10, reserveMax: 40 }),

  // === SHOTGUNS (7) ===
  makeShotgun({ id: 'aa12', name: 'AA-12', shortName: 'AA-12', archetype: 'shotgun_auto', finish: 'black', automatic: true, desc: 'Full-auto drum-fed street sweeper.', damage: 13, pellets: 7, fireRate: 4.5, magSize: 20, reserveMax: 60, moveSpeedMult: 0.9 }),
  makeShotgun({ id: 'benelli_m1', name: 'Benelli M1', shortName: 'M1 S90', archetype: 'shotgun_auto', finish: 'black', desc: 'Fast semi-auto Super 90 tactical shotgun.', damage: 16, pellets: 7, fireRate: 2.4, magSize: 7, reserveMax: 35 }),
  makeShotgun({ id: 'benelli_m4', name: 'Benelli M4', shortName: 'M4 BEN', archetype: 'shotgun_auto', finish: 'steel', desc: 'Marine combat semi-auto with crisp pellet pattern.', damage: 17, pellets: 8, fireRate: 2.35, magSize: 7, reserveMax: 35 }),
  makeShotgun({ id: 'desperado', name: 'Desperado', shortName: 'DESPER', archetype: 'shotgun_double', finish: 'wood', desc: 'Sawn-off double-barrel blaster. Instant corridor wipe.', damage: 21, pellets: 9, fireRate: 3.4, magSize: 2, reserveMax: 30, reloadTime: 1.55, moveSpeedMult: 1.05, baseSpread: 0.068 }),
  makeShotgun({ id: 'double_winchester', name: 'Double Winchester', shortName: 'WINCH', archetype: 'shotgun_double', finish: 'silver', desc: 'Long-barrel double coach gun with tighter spread.', damage: 22, pellets: 8, fireRate: 2.8, magSize: 2, reserveMax: 28, reloadTime: 1.65, baseSpread: 0.045 }),
  makeShotgun({ id: 'm870', name: 'Remington M870', shortName: 'M870', archetype: 'shotgun_pump', finish: 'wood', desc: 'Classic pump-action powerhouse with devastating burst.', damage: 19, pellets: 8, fireRate: 1.15, magSize: 6, reserveMax: 30 }),
  makeShotgun({ id: 'spas12', name: 'SPAS-12', shortName: 'SPAS-12', archetype: 'shotgun_pump', finish: 'black', desc: 'Iconic folding-stock combat shotgun.', damage: 18, pellets: 8, fireRate: 1.65, magSize: 8, reserveMax: 32 }),

  // === MACHINE GUNS (5) ===
  makeMg({ id: 'dp28', name: 'Degtyarev DP-28', shortName: 'DP-28', archetype: 'mg_dp28', finish: 'wood', desc: 'Iconic top-pan-fed Soviet light machine gun.', damage: 32, fireRate: 8.4, magSize: 47, reserveMax: 141, reloadTime: 2.7, moveSpeedMult: 0.87 }),
  makeMg({ id: 'm134', name: 'M134 Gatling Gun', shortName: 'M134', archetype: 'mg_gatling', finish: 'black', audio: 'gatling', special: true, desc: 'Six-barrel rotary minigun. Insane volume of fire.', damage: 20, fireRate: 22.0, magSize: 200, reserveMax: 200, reloadTime: 4.1, moveSpeedMult: 0.68, baseSpread: 0.026, recoilPitch: 0.01 }),
  makeMg({ id: 'm249', name: 'M249 SAW', shortName: 'M249', archetype: 'mg_belt', finish: 'olive', desc: '100-round belt-fed squad automatic suppression weapon.', damage: 26, fireRate: 11.2, magSize: 100, reserveMax: 200 }),
  makeMg({ id: 'mg3', name: 'MG3', shortName: 'MG3', archetype: 'mg_belt', finish: 'black', desc: 'Buzzsaw belt-fed GPMG ripping through choke points.', damage: 27, fireRate: 14.5, magSize: 120, reserveMax: 240, moveSpeedMult: 0.78 }),
  makeMg({ id: 'mg36', name: 'MG36', shortName: 'MG36', archetype: 'mg_belt', finish: 'polymer', desc: 'Agile drum-fed LMG derived from the G36 platform.', damage: 26, fireRate: 10.6, magSize: 75, reserveMax: 150, hasScope: true, adsFov: 44, moveSpeedMult: 0.89 }),

  // === SIDEARMS (10) ===
  makePistol({ id: 'm92f', name: 'Beretta M92F', shortName: 'M92F', archetype: 'pistol_auto', finish: 'steel', desc: 'Balanced 15-round standard sidearm.', damage: 24, magSize: 15, reserveMax: 60 }),
  makePistol({ id: 'colt45', name: 'Colt .45 (M1911A1)', shortName: 'COLT .45', archetype: 'pistol_auto', finish: 'silver', desc: 'Heavy .45 ACP classic with crisp kick.', damage: 34, magSize: 7, reserveMax: 42, fireRate: 5.5 }),
  makePistol({ id: 'deagle', name: 'Desert Eagle', shortName: 'DEAGLE', archetype: 'pistol_auto', finish: 'chrome', audio: 'revolver', desc: 'Iconic .50 AE hand cannon with massive headshot threat.', damage: 52, headshotMult: 2.6, magSize: 7, reserveMax: 35, fireRate: 3.6, recoilPitch: 0.036 }),
  makePistol({ id: 'dual_mk23', name: 'Dual MK23s', shortName: 'DUAL MK23', archetype: 'pistol_dual', finish: 'black', audio: 'suppressed', suppressed: true, dualWield: true, desc: 'Pair of suppressed tactical SOCOM pistols.', damage: 24, magSize: 24, reserveMax: 96, fireRate: 9.2, reloadTime: 2.0 }),
  makePistol({ id: 'mk23', name: 'MK23', shortName: 'MK23', archetype: 'pistol_auto', finish: 'black', audio: 'suppressed', suppressed: true, desc: 'Suppressed special-ops .45 pistol.', damage: 28, magSize: 12, reserveMax: 48, fireRate: 5.8 }),
  makePistol({ id: 'glock23', name: 'Glock 23', shortName: 'GLOCK 23', archetype: 'pistol_auto', finish: 'polymer', desc: 'Lightweight compact polymer sidearm with rapid taps.', damage: 22, magSize: 13, reserveMax: 65, fireRate: 7.4 }),
  makePistol({ id: 'luger_p08', name: 'Luger P08', shortName: 'LUGER', archetype: 'pistol_luger', finish: 'steel', special: true, desc: 'Event/capsule toggle-lock collector pistol.', damage: 30, magSize: 8, reserveMax: 48, fireRate: 5.8 }),
  makePistol({ id: 'm629', name: 'M629 Magnum', shortName: 'M629', archetype: 'pistol_revolver', finish: 'chrome', audio: 'revolver', desc: 'Chrome .44 Magnum revolver with devastating punch.', damage: 58, magSize: 6, reserveMax: 30, fireRate: 2.7, reloadTime: 2.1, recoilPitch: 0.044 }),
  makePistol({ id: 'm945c', name: 'M945 Compact', shortName: 'M945C', archetype: 'pistol_auto', finish: 'silver', desc: 'Smooth stainless compact .45 sidearm.', damage: 29, magSize: 8, reserveMax: 48, fireRate: 5.6 }),
  makePistol({ id: 'mr73', name: 'MR73', shortName: 'MR73', archetype: 'pistol_revolver', finish: 'steel', audio: 'revolver', desc: 'French GIGN match-grade revolver with surgical accuracy.', damage: 54, magSize: 6, reserveMax: 30, fireRate: 2.9, baseSpread: 0.005 }),

  // === MELEE WEAPONS (5) ===
  makeMelee({ id: 'm9_knife', name: 'M9 Combat Knife', shortName: 'M9 KNIFE', archetype: 'melee_knife', finish: 'steel', desc: 'Default tactical bayonet. Fast slash and silent speed boost.', damage: 55, fireRate: 2.2, meleeRange: 2.45 }),
  makeMelee({ id: 'hatchet', name: 'Hatchet', shortName: 'HATCHET', archetype: 'melee_hatchet', finish: 'wood', special: true, desc: 'Event/capsule camp hatchet with heavy chopping damage.', damage: 85, fireRate: 1.45, meleeRange: 2.65 }),
  makeMelee({ id: 'katana', name: 'Katana', shortName: 'KATANA', archetype: 'melee_katana', finish: 'chrome', special: true, desc: 'Long-reach forged blade that slices past standard knives.', damage: 95, fireRate: 1.35, meleeRange: 3.65, moveSpeedMult: 1.15 }),
  makeMelee({ id: 'machete', name: 'Machete', shortName: 'MACHETE', archetype: 'melee_machete', finish: 'black', desc: 'Heavy jungle blade built for punishing heavy blows.', damage: 88, fireRate: 1.4, meleeRange: 2.95 }),
  makeMelee({ id: 'shark_knife', name: 'Shark Knife', shortName: 'SHARK', archetype: 'melee_shark', finish: 'shark', special: true, desc: 'Novelty dorsal-fin event blade with rapid slash speed.', damage: 64, fireRate: 2.15, meleeRange: 2.6, moveSpeedMult: 1.18 }),

  // === THROWABLES (6: 4 Lethal Slot 4 + 2 Tactical Slot 5) ===
  makeThrowable({ id: 'm67', slot: 4, throwKind: 'frag', name: 'M67 Frag', shortName: 'M67', archetype: 'nade_frag', finish: 'olive', desc: 'Standard fragmentation grenade. Balanced blast & fuse.', blastRadius: 8.5, blastDamage: 125 }),
  makeThrowable({ id: 'rgd5', slot: 4, throwKind: 'rgd5', name: 'RGD-5', shortName: 'RGD-5', archetype: 'nade_frag', finish: 'olive', desc: 'Russian offensive frag with a wider lethal blast radius.', blastRadius: 11.2, blastDamage: 118 }),
  makeThrowable({ id: 'mk2', slot: 4, throwKind: 'pineapple', name: 'MK II Pineapple', shortName: 'MK II', archetype: 'nade_pineapple', finish: 'olive', desc: 'Classic serrated pineapple frag with heavy shrapnel.', blastRadius: 9.0, blastDamage: 138 }),
  makeThrowable({ id: 'vx_gas', slot: 4, throwKind: 'gas', name: 'VX Gas', shortName: 'VX GAS', archetype: 'nade_gas', finish: 'olive', desc: 'Chemical cloud grenade dealing continuous area damage.', blastRadius: 6.5, blastDamage: 18 }),
  makeThrowable({ id: 'm18_smoke', slot: 5, throwKind: 'smoke', name: 'M18 Smoke', shortName: 'SMOKE', archetype: 'nade_smoke', finish: 'steel', desc: 'Tactical smoke screen blocking enemy line of sight.', blastRadius: 6.8, blastDamage: 0, reserveMax: 2 }),
  makeThrowable({ id: 'flashbang', slot: 5, throwKind: 'flash', name: 'Flashbang', shortName: 'FLASH', archetype: 'nade_flash', finish: 'silver', desc: 'Blinds & deafens operators looking toward detonation.', blastRadius: 14.5, blastDamage: 0, reserveMax: 2 }),
];

export const WEAPON_LIST: WeaponSpec[] = ALL_SPECS;

export const WEAPONS: Record<string, WeaponSpec> = Object.fromEntries(
  ALL_SPECS.map((w) => [w.id, w])
);

export const WEAPON_ORDER: string[] = ALL_SPECS.map((w) => w.id);

export function getSlotWeaponId(loadout: LoadoutState, slot: WeaponSlot): string {
  switch (slot) {
    case 1:
      return loadout.primary;
    case 2:
      return loadout.secondary;
    case 3:
      return loadout.melee;
    case 4:
      return loadout.lethal;
    case 5:
      return loadout.tactical;
  }
}

export function getLoadoutSlots(loadout: LoadoutState): Array<{ slot: WeaponSlot; id: string }> {
  return [
    { slot: 1, id: loadout.primary },
    { slot: 2, id: loadout.secondary },
    { slot: 3, id: loadout.melee },
    { slot: 4, id: loadout.lethal },
    { slot: 5, id: loadout.tactical },
  ];
}

export function applyWeaponToLoadout(loadout: LoadoutState, weaponId: string): LoadoutState {
  const spec = WEAPONS[weaponId];
  if (!spec) return loadout;
  switch (spec.slot) {
    case 1:
      return { ...loadout, primary: weaponId };
    case 2:
      return { ...loadout, secondary: weaponId };
    case 3:
      return { ...loadout, melee: weaponId };
    case 4:
      return { ...loadout, lethal: weaponId };
    case 5:
      return { ...loadout, tactical: weaponId };
  }
}
