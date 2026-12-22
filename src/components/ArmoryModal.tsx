import { useMemo, useState } from 'react';
import { Check, Search, Star, X } from 'lucide-react';
import {
  WEAPON_LIST,
  WEAPONS,
  applyWeaponToLoadout,
  getLoadoutSlots,
  type LoadoutState,
  type WeaponSlot,
  type WeaponSpec,
} from '../game/types';

type FilterTab =
  | 'all'
  | 'special'
  | 'ar'
  | 'smg'
  | 'sniper'
  | 'shotgun'
  | 'mg'
  | 'pistol'
  | 'melee'
  | 'throw';

const TABS: Array<{ id: FilterTab; label: string }> = [
  { id: 'all', label: 'ALL' },
  { id: 'special', label: 'SPECIAL' },
  { id: 'ar', label: 'AR' },
  { id: 'smg', label: 'SMG' },
  { id: 'sniper', label: 'SNIPER' },
  { id: 'shotgun', label: 'SHOTGUN' },
  { id: 'mg', label: 'MG' },
  { id: 'pistol', label: 'SIDEARM' },
  { id: 'melee', label: 'MELEE' },
  { id: 'throw', label: 'THROW' },
];

const SLOT_LABELS: Record<WeaponSlot, string> = {
  1: 'PRIMARY',
  2: 'SECONDARY',
  3: 'MELEE',
  4: 'LETHAL',
  5: 'TACTICAL',
};

function matchesTab(w: WeaponSpec, tab: FilterTab): boolean {
  if (tab === 'all') return true;
  if (tab === 'special') return Boolean(w.special || w.finish === 'gold');
  if (tab === 'throw') return w.category === 'lethal' || w.category === 'tactical';
  return w.category === tab;
}

function dmgPct(w: WeaponSpec): number {
  const effective = w.throwKind
    ? (w.blastDamage ?? 0)
    : w.damage * (w.pellets && w.pellets > 1 ? Math.min(3.5, w.pellets * 0.45) : 1);
  return Math.max(8, Math.min(100, Math.round((effective / 135) * 100)));
}

function rpmPct(w: WeaponSpec): number {
  if (w.throwKind) return 22;
  return Math.max(10, Math.min(100, Math.round((w.fireRate / 18) * 100)));
}

function mobPct(w: WeaponSpec): number {
  return Math.max(12, Math.min(100, Math.round(((w.moveSpeedMult - 0.72) / 0.45) * 100)));
}

interface ArmoryModalProps {
  loadout: LoadoutState;
  onChangeLoadout: (next: LoadoutState) => void;
  onClose: () => void;
}

export function ArmoryModal({ loadout, onChangeLoadout, onClose }: ArmoryModalProps) {
  const [tab, setTab] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');

  const equippedIds = useMemo(
    () => new Set(getLoadoutSlots(loadout).map((s) => s.id)),
    [loadout]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = WEAPON_LIST.filter((w) => {
      if (!matchesTab(w, tab)) return false;
      if (!q) return true;
      return (
        w.name.toLowerCase().includes(q) ||
        w.shortName.toLowerCase().includes(q) ||
        w.category.toLowerCase().includes(q) ||
        w.desc.toLowerCase().includes(q)
      );
    });
    // Float special/gold items (including Golden UZI) to top when viewing All/Special
    return [...list].sort((a, b) => {
      if (a.id === 'golden_uzi') return -1;
      if (b.id === 'golden_uzi') return 1;
      const aSpec = a.special || a.finish === 'gold' ? 1 : 0;
      const bSpec = b.special || b.finish === 'gold' ? 1 : 0;
      return bSpec - aSpec;
    });
  }, [tab, query]);

  const handleEquip = (weaponId: string) => {
    onChangeLoadout(applyWeaponToLoadout(loadout, weaponId));
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Armory and Loadout"
    >
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col border border-white/20 bg-[#0d1217] text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-white/15 px-4 py-3 sm:px-6 sm:py-4">
          <div>
            <div className="font-mono-tech text-[10px] tracking-[0.26em] text-amber-400">
              PORT OF SHANGHAI // ARSENAL ({WEAPON_LIST.length})
            </div>
            <h2 className="font-display-tactical text-2xl font-extrabold uppercase tracking-[0.12em] text-white sm:text-3xl">
              ARMORY <span className="text-amber-400">&amp;</span> LOADOUT
            </h2>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search weapons..."
                aria-label="Search weapons"
                className="w-44 border border-white/20 bg-black/40 py-1.5 pl-8 pr-7 font-mono-tech text-xs text-white placeholder:text-stone-500 focus:border-amber-400 focus:outline-none sm:w-64"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-stone-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer bg-amber-500 px-4 py-1.5 font-display-tactical text-lg font-bold uppercase tracking-[0.14em] text-[#0c1015] transition-colors hover:bg-amber-400 sm:px-6"
            >
              DONE
            </button>
          </div>
        </div>

        {/* Equipped 5-Slot Loadout Bar */}
        <div className="shrink-0 grid grid-cols-2 gap-1.5 border-b border-white/10 bg-black/30 px-4 py-2.5 sm:grid-cols-5 sm:px-6">
          {getLoadoutSlots(loadout).map(({ slot, id }) => {
            const w = WEAPONS[id];
            const isGold = w?.finish === 'gold' || w?.id === 'golden_uzi';
            return (
              <div
                key={slot}
                className={`border px-2.5 py-1.5 ${
                  isGold
                    ? 'border-yellow-400/70 bg-yellow-500/12'
                    : 'border-white/15 bg-[#121820]'
                }`}
              >
                <div className="font-mono-tech text-[9px] tracking-[0.18em] text-stone-400">
                  [{slot}] {SLOT_LABELS[slot]}
                </div>
                <div
                  className={`truncate font-mono-tech text-[11px] font-semibold ${
                    isGold ? 'text-yellow-300' : 'text-white'
                  }`}
                >
                  {w?.name ?? id}
                </div>
              </div>
            );
          })}
        </div>

        {/* Category Filter Tabs */}
        <div className="shrink-0 flex gap-1 overflow-x-auto border-b border-white/10 bg-[#0b1014] px-4 py-2 sm:px-6">
          {TABS.map((t) => {
            const count = WEAPON_LIST.filter((w) => matchesTab(w, t.id)).length;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`shrink-0 cursor-pointer border px-2.5 py-1 font-mono-tech text-[10px] font-semibold tracking-wider transition-colors ${
                  active
                    ? t.id === 'special'
                      ? 'border-yellow-400 bg-yellow-500/20 text-yellow-300'
                      : 'border-amber-400 bg-amber-500/20 text-amber-300'
                    : 'border-white/10 bg-black/25 text-stone-400 hover:border-white/30 hover:text-stone-200'
                }`}
              >
                {t.label} <span className="opacity-65">({count})</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Weapons Grid */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {filtered.length === 0 ? (
            <div className="py-16 text-center font-mono-tech text-xs text-stone-400">
              No weapons match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((w) => {
                const equipped = equippedIds.has(w.id);
                const isGold = w.finish === 'gold' || w.id === 'golden_uzi';
                const isSpecial = Boolean(w.special);
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => handleEquip(w.id)}
                    className={`flex cursor-pointer flex-col justify-between border p-3 text-left transition-colors ${
                      equipped
                        ? isGold
                          ? 'border-yellow-400 bg-yellow-500/18'
                          : 'border-amber-400 bg-amber-500/15'
                        : isGold
                          ? 'border-yellow-500/45 bg-yellow-500/6 hover:border-yellow-400/80 hover:bg-yellow-500/12'
                          : 'border-white/12 bg-[#11171f] hover:border-white/35 hover:bg-[#161e28]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {(isGold || isSpecial) && (
                              <Star
                                className={`h-3 w-3 shrink-0 ${
                                  isGold ? 'fill-yellow-400 text-yellow-400' : 'text-amber-400'
                                }`}
                              />
                            )}
                            <span
                              className={`truncate font-display-tactical text-lg font-bold tracking-wide ${
                                isGold ? 'text-yellow-300' : 'text-white'
                              }`}
                            >
                              {w.name}
                            </span>
                          </div>
                          <div className="font-mono-tech text-[9px] uppercase tracking-[0.16em] text-stone-400">
                            SLOT {w.slot} · {w.category}
                            {w.dualWield ? ' · DUAL' : ''}
                            {w.hasScope ? ' · SCOPE' : ''}
                            {w.suppressed ? ' · SUPPRESSED' : ''}
                          </div>
                        </div>

                        {equipped ? (
                          <span
                            className={`flex shrink-0 items-center gap-1 border px-1.5 py-0.5 font-mono-tech text-[9px] font-bold tracking-wider ${
                              isGold
                                ? 'border-yellow-400 bg-yellow-400/20 text-yellow-200'
                                : 'border-amber-400 bg-amber-400/20 text-amber-200'
                            }`}
                          >
                            <Check className="h-2.5 w-2.5" /> EQUIPPED
                          </span>
                        ) : (
                          <span className="shrink-0 font-mono-tech text-[9px] text-stone-500">
                            {w.category === 'melee'
                              ? 'MELEE'
                              : w.throwKind
                                ? `×${w.reserveMax}`
                                : `${w.magSize}/${w.reserveMax}`}
                          </span>
                        )}
                      </div>

                      <p className="mt-1.5 line-clamp-2 font-mono-tech text-[10px] leading-relaxed text-stone-300/90">
                        {w.desc}
                      </p>
                    </div>

                    {/* Stat Bars */}
                    <div className="mt-2.5 space-y-1 border-t border-white/8 pt-2">
                      <StatBar label="DMG" value={dmgPct(w)} gold={isGold} />
                      <StatBar label="RPM" value={rpmPct(w)} gold={isGold} />
                      <StatBar label="MOB" value={mobPct(w)} gold={isGold} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatBar({ label, value, gold }: { label: string; value: number; gold: boolean }) {
  return (
    <div className="flex items-center gap-2 font-mono-tech text-[9px]">
      <span className="w-7 text-stone-500">{label}</span>
      <div className="h-1 flex-1 bg-white/10">
        <div
          className={gold ? 'h-full bg-yellow-400' : 'h-full bg-amber-400/90'}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}
