import { BlessingDef, BlessingEffectId } from './types.ts';

export const BLESSING_POOL: BlessingDef[] = [
  {
    id: 'MIDAS_BLESSING',
    name: 'Berkah Midas',
    tier: 'Emas',
    desc: 'Langsung peroleh +15 Gold seketika untuk membangun ekonomi atau memburu Star-Up.',
    accentColor: '#fbbf24',
    iconKey: 'gold',
  },
  {
    id: 'DIVINE_CAPACITY',
    name: 'Kapasitas Dewa',
    tier: 'Prismatic',
    desc: 'Kapasitas maksimum Hero di papan arena bertambah +1 secara permanen.',
    accentColor: '#38bdf8',
    iconKey: 'crown',
  },
  {
    id: 'TWIN_DESTINY',
    name: 'Takdir Kembar',
    tier: 'Prismatic',
    desc: 'Setiap kali Hero mencapai ★2, otomatis ciptakan 1 salinan ★1 Hero yang sama ke Bench.',
    accentColor: '#c084fc',
    iconKey: 'twins',
  },
  {
    id: 'OLYMPUS_FURY',
    name: 'Amarah Olympus',
    tier: 'Emas',
    desc: 'Seluruh unit di papan mendapat +25% Attack Speed permanen.',
    accentColor: '#60a5fa',
    iconKey: 'bolt',
  },
  {
    id: 'ASGARD_BLOOD',
    name: 'Darah Viking',
    tier: 'Emas',
    desc: 'Seluruh unit mendapat +16% Attack Damage & +10% Lifesteal di pertempuran.',
    accentColor: '#f87171',
    iconKey: 'axe',
  },
  {
    id: 'DUAT_BASTION',
    name: 'Benteng Keabadian',
    tier: 'Perak',
    desc: 'Semua unit memulai pertempuran dengan Shield +220 HP tambahan.',
    accentColor: '#f59e0b',
    iconKey: 'ankh',
  },
  {
    id: 'NUSANTARA_SPIRIT',
    name: 'Semangat Pusaka',
    tier: 'Perak',
    desc: 'Seluruh unit mendapat +18 DEF dan memantulkan 12% damage serangan.',
    accentColor: '#34d399',
    iconKey: 'kris',
  },
  {
    id: 'MYTHIC_RELIC_CACHE',
    name: 'Peti Relik Dewata',
    tier: 'Prismatic',
    desc: 'Langsung peroleh 2 Relik Mitologi acak ke dalam inventaris Item + 4 Gold.',
    accentColor: '#fb7185',
    iconKey: 'relic',
  },
];

export const BLESSING_BY_ID: Record<BlessingEffectId, BlessingDef> = Object.fromEntries(
  BLESSING_POOL.map((b) => [b.id, b])
) as Record<BlessingEffectId, BlessingDef>;

export function rollBlessingChoices(owned: BlessingEffectId[], count = 3): BlessingDef[] {
  const available = BLESSING_POOL.filter((b) => !owned.includes(b.id));
  const pool = [...(available.length >= count ? available : BLESSING_POOL)];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}
