import { ItemDef, ItemId } from './types.ts';

export const ITEM_DATABASE: ItemDef[] = [
  {
    id: 'mjolnir',
    name: 'Mjolnir',
    subtitle: 'Palu Petir Asgard',
    desc: '+22 ATK · +15% Atk Spd · Setiap serangan ke-3 memicu petir berantai ke 2 musuh (95 DMG).',
    color: '#38bdf8',
    glow: '#bae6fd',
    bonuses: { atk: 22, attackSpeedPct: 0.15 },
    passiveKey: 'CHAIN_LIGHTNING',
  },
  {
    id: 'aegis_shield',
    name: 'Aegis Shield',
    subtitle: 'Perisai Suci Athena',
    desc: '+260 HP · +20 DEF · Saat terkena serangan pertama kali tiap 5 dtk, musuh terkena Stun 1.2 dtk.',
    color: '#facc15',
    glow: '#fef08a',
    bonuses: { hp: 260, def: 20 },
    passiveKey: 'STUN_ATTACKER',
  },
  {
    id: 'trident_poseidon',
    name: 'Trident of Poseidon',
    subtitle: 'Trisula Samudra',
    desc: '+28 ATK · +25% Atk Spd · Serangan menembus 25% DEF target.',
    color: '#06b6d4',
    glow: '#a5f3fc',
    bonuses: { atk: 28, attackSpeedPct: 0.25 },
    passiveKey: 'TIDAL_PIERCE',
  },
  {
    id: 'staff_of_ra',
    name: 'Staff of Ra',
    subtitle: 'Tongkat Matahari Duat',
    desc: '+35% Skill Power · +35 Mana Awal · Ultimate langsung siap lebih cepat.',
    color: '#f59e0b',
    glow: '#fde68a',
    bonuses: { skillPowerPct: 0.35, startMana: 35 },
    passiveKey: 'SOLAR_SURGE',
  },
  {
    id: 'winged_sandals',
    name: 'Winged Sandals',
    subtitle: 'Sandal Sayap Hermes',
    desc: '+30% Atk Spd · +20% Crit Chance · Serangan terasa kilat.',
    color: '#a855f7',
    glow: '#e9d5ff',
    bonuses: { attackSpeedPct: 0.3, critChance: 0.2 },
    passiveKey: 'SWIFT_EVASION',
  },
  {
    id: 'kris_majapahit',
    name: 'Kris Majapahit',
    subtitle: 'Pusaka Keramat Nusantara',
    desc: '+18 ATK · +18% Lifesteal · Memantulkan 15% damage yang diterima.',
    color: '#10b981',
    glow: '#a7f3d0',
    bonuses: { atk: 18, lifesteal: 0.18, reflectPct: 0.15 },
    passiveKey: 'SOUL_REFLECT',
  },
];

export const ITEM_BY_ID: Record<ItemId, ItemDef> = Object.fromEntries(
  ITEM_DATABASE.map((item) => [item.id, item])
) as Record<ItemId, ItemDef>;

export function getRandomItem(excludeIds: ItemId[] = []): ItemDef {
  const candidates = ITEM_DATABASE.filter((i) => !excludeIds.includes(i.id));
  const pool = candidates.length > 0 ? candidates : ITEM_DATABASE;
  return pool[Math.floor(Math.random() * pool.length)];
}
