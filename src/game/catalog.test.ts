import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WEAPON_LIST,
  WEAPONS,
  DEFAULT_LOADOUT,
  applyWeaponToLoadout,
  getLoadoutSlots,
  getSlotWeaponId,
} from './catalog';

const EXPECTED_IDS = [
  // Throwables (6)
  'm67', 'rgd5', 'mk2', 'vx_gas', 'm18_smoke', 'flashbang',
  // Melee (5)
  'm9_knife', 'hatchet', 'katana', 'machete', 'shark_knife',
  // AR & Carbines (29)
  'ak74', 'ak47s_black', 'ak47s_gold', 'ak103', 'evl_ak103', 'ak200', 'an94',
  'm4a1', 'm16a2', 'k1', 'k2', 'famas', 'fg42', 'stg44', 'fn_fal', 'scar_h',
  'g3a3', 'g36c', 'galil', 'hk416', 'type89', 'm1_carbine', 'qbz97', 'sg551',
  'aug', 'aug_a3', 't65k2', 'tar21', 'xm8',
  // SMGs (12)
  'benelli_mx4', 'k7', 'dual_mp9', 'kriss_v', 'mac10', 'mp5', 'mp7a1', 'p90',
  'thompson_m1', 'ump45', 'uzi', 'golden_uzi',
  // Snipers & DMRs (17)
  'awp', 'barrett_m82', 'blaser_r93', 'm200', 'svd', 'fr_f2', 'k14', 'm14_ebr',
  'm110_sass', 'msg90', 'ots48k', 'psg1', 'sv98', 'tac50', 'tango51', 'wa2000', 'm76',
  // Shotguns (7)
  'aa12', 'benelli_m1', 'benelli_m4', 'desperado', 'double_winchester', 'm870', 'spas12',
  // Machine Guns (5)
  'dp28', 'm134', 'm249', 'mg3', 'mg36',
  // Sidearms (10)
  'm92f', 'colt45', 'deagle', 'dual_mk23', 'mk23', 'glock23', 'luger_p08', 'm629', 'm945c', 'mr73',
];

test('catalog contains all 91 requested weapons, melees, throwables, and Golden UZI', () => {
  assert.equal(EXPECTED_IDS.length, 91);
  assert.equal(WEAPON_LIST.length, 91);
  for (const id of EXPECTED_IDS) {
    assert.ok(WEAPONS[id], `missing weapon id: ${id}`);
  }
  assert.equal(WEAPONS.golden_uzi.finish, 'gold');
  assert.equal(WEAPONS.golden_uzi.special, true);
});

test('all weapon specs have valid numeric bounds', () => {
  for (const w of WEAPON_LIST) {
    assert.ok(w.fireRate > 0, `${w.id} fireRate`);
    assert.ok(w.magSize >= 1, `${w.id} magSize`);
    assert.ok(w.moveSpeedMult >= 0.6 && w.moveSpeedMult <= 1.25, `${w.id} moveSpeedMult`);
    assert.ok([1, 2, 3, 4, 5].includes(w.slot), `${w.id} slot`);
  }
});

test('loadout slot helpers update the right slot cleanly', () => {
  assert.equal(getSlotWeaponId(DEFAULT_LOADOUT, 1), 'golden_uzi');
  let lo = applyWeaponToLoadout(DEFAULT_LOADOUT, 'awp');
  assert.equal(lo.primary, 'awp');
  lo = applyWeaponToLoadout(lo, 'katana');
  assert.equal(lo.melee, 'katana');
  lo = applyWeaponToLoadout(lo, 'rgd5');
  assert.equal(lo.lethal, 'rgd5');
  lo = applyWeaponToLoadout(lo, 'm18_smoke');
  assert.equal(lo.tactical, 'm18_smoke');
  assert.equal(getLoadoutSlots(lo).length, 5);
});
