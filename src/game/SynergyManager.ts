import { getHeroDef } from './HeroData.ts';
import {
  BlessingEffectId,
  CombatRuntimeBuffs,
  CommanderId,
  SynergyKey,
  SynergyRule,
  SynergyStatus,
} from './types.ts';
import { Unit } from './Unit.ts';

export const SYNERGY_RULES: SynergyRule[] = [
  // 4 Factions
  {
    key: 'Olympus',
    kind: 'Faction',
    name: 'Olympus',
    shortTag: 'Yunani',
    color: '#38bdf8',
    thresholds: [2, 4],
    summary: 'Petir langit menyambar musuh berkala & mendongkrak Skill DMG.',
    tier1Desc: '(2) +25% Skill DMG & sambaran petir 140 DMG tiap 3.5 dtk.',
    tier2Desc: '(4) +55% Skill DMG & badai petir ganda 240 DMG tiap 2.8 dtk.',
  },
  {
    key: 'Asgard',
    kind: 'Faction',
    name: 'Asgard',
    shortTag: 'Nordik',
    color: '#f97316',
    thresholds: [2, 4],
    summary: 'Haus darah Viking: Lifesteal & Attack Speed buas saat HP kritis.',
    tier1Desc: '(2) +18% Lifesteal & +25% Atk Spd saat HP di bawah 50%.',
    tier2Desc: '(4) +34% Lifesteal & +55% Atk Spd saat HP di bawah 55%.',
  },
  {
    key: 'Duat',
    kind: 'Faction',
    name: 'Duat',
    shortTag: 'Mesir',
    color: '#fbbf24',
    thresholds: [2, 4],
    summary: 'Sihir pelindung Firaun memberi Shield tebal saat ronde dimulai.',
    tier1Desc: '(2) Seluruh tim mendapat Shield +240 HP di awal ronde.',
    tier2Desc: '(4) Seluruh tim mendapat Shield +520 HP di awal ronde.',
  },
  {
    key: 'Nusantara',
    kind: 'Faction',
    name: 'Nusantara',
    shortTag: 'Nusantara',
    color: '#10b981',
    thresholds: [2, 4],
    summary: 'Ketahanan sakti: DEF tinggi & memantulkan serangan musuh.',
    tier1Desc: '(2) +20 DEF tim & pantul 14% damage masuk.',
    tier2Desc: '(4) +42 DEF tim & pantul 28% damage masuk.',
  },
  // 4 Roles
  {
    key: 'Vanguard',
    kind: 'Role',
    name: 'Vanguard',
    shortTag: 'Benteng',
    color: '#60a5fa',
    thresholds: [2, 4],
    summary: 'Barisan depan kokoh dengan Max HP jauh lebih tinggi.',
    tier1Desc: '(2) Semua unit mendapat +280 Max HP.',
    tier2Desc: '(4) Semua unit mendapat +680 Max HP.',
  },
  {
    key: 'Assassin',
    kind: 'Role',
    name: 'Assassin',
    shortTag: 'Pembunuh',
    color: '#c084fc',
    thresholds: [2, 4],
    summary: 'Melompat ke barisan belakang musuh di awal battle dengan Crit mematikan.',
    tier1Desc: '(2) Assassin melompat ke belakang musuh & +25% Crit Chance.',
    tier2Desc: '(4) Assassin melompat + +48% Crit Chance & 2.0x Crit DMG.',
  },
  {
    key: 'Invoker',
    kind: 'Role',
    name: 'Invoker',
    shortTag: 'Penyihir',
    color: '#818cf8',
    thresholds: [2, 4],
    summary: 'Regenerasi Mana ekstra per serangan agar Ultimate lebih cepat meledak.',
    tier1Desc: '(2) +8 Mana ekstra per serangan untuk seluruh Invoker (+4 untuk tim).',
    tier2Desc: '(4) +16 Mana ekstra per serangan untuk seluruh Invoker (+8 untuk tim).',
  },
  {
    key: 'Marksman',
    kind: 'Role',
    name: 'Marksman',
    shortTag: 'Pemanah',
    color: '#fb7185',
    thresholds: [2, 4],
    summary: 'Jangkauan tembak lebih jauh & Attack Speed bertumpuk tiap tembakan.',
    tier1Desc: '(2) +1 Range & +8% Atk Spd setiap serangan (maks 6 tumpukan).',
    tier2Desc: '(4) +1 Range & +16% Atk Spd setiap serangan (maks 8 tumpukan).',
  },
];

export const SYNERGY_RULE_MAP: Record<SynergyKey, SynergyRule> = Object.fromEntries(
  SYNERGY_RULES.map((r) => [r.key, r])
) as Record<SynergyKey, SynergyRule>;

export class SynergyManager {
  /**
   * Computes unique hero synergies on the board.
   * Passing `previewHeroId` highlights matching Faction & Role when dragging from bench/shop!
   */
  public static computeSynergies(
    boardUnits: Unit[],
    previewHeroId?: string | null
  ): SynergyStatus[] {
    const uniqueByKey: Record<SynergyKey, Set<string>> = {
      Olympus: new Set(),
      Asgard: new Set(),
      Duat: new Set(),
      Nusantara: new Set(),
      Vanguard: new Set(),
      Assassin: new Set(),
      Invoker: new Set(),
      Marksman: new Set(),
    };

    for (const u of boardUnits) {
      if (u.def.isCreep) continue;
      uniqueByKey[u.def.faction].add(u.def.id);
      uniqueByKey[u.def.role].add(u.def.id);
    }

    const previewHero = previewHeroId ? getHeroDef(previewHeroId) : undefined;

    const list: SynergyStatus[] = SYNERGY_RULES.map((rule) => {
      const count = uniqueByKey[rule.key].size;
      const activeTier: 0 | 1 | 2 =
        count >= rule.thresholds[1] ? 2 : count >= rule.thresholds[0] ? 1 : 0;

      const previewHighlighted = Boolean(
        previewHero &&
          (previewHero.faction === rule.key || previewHero.role === rule.key)
      );

      return {
        key: rule.key,
        kind: rule.kind,
        name: rule.name,
        color: rule.color,
        count,
        thresholds: rule.thresholds,
        activeTier,
        previewHighlighted,
        summary: rule.summary,
        tier1Desc: rule.tier1Desc,
        tier2Desc: rule.tier2Desc,
      };
    });

    // Sort: active tier desc, then previewHighlighted, then count desc
    return list.sort((a, b) => {
      if (b.activeTier !== a.activeTier) return b.activeTier - a.activeTier;
      if (a.previewHighlighted !== b.previewHighlighted) {
        return a.previewHighlighted ? -1 : 1;
      }
      if (b.count !== a.count) return b.count - a.count;
      return a.kind === 'Faction' && b.kind === 'Role' ? -1 : 1;
    });
  }

  public static buildCombatBuffs(
    synergies: SynergyStatus[],
    commanderId: CommanderId,
    commanderHp: number,
    commanderSkillActive: boolean,
    blessings: BlessingEffectId[],
    round: number
  ): CombatRuntimeBuffs {
    const tierOf = (k: SynergyKey): 0 | 1 | 2 =>
      synergies.find((s) => s.key === k)?.activeTier ?? 0;

    const olympusTier = tierOf('Olympus');
    const asgardTier = tierOf('Asgard');
    const duatTier = tierOf('Duat');
    const nusantaraTier = tierOf('Nusantara');
    const vanguardTier = tierOf('Vanguard');
    const assassinTier = tierOf('Assassin');
    const invokerTier = tierOf('Invoker');
    const marksmanTier = tierOf('Marksman');

    let skillPowerMult = 1.0;
    if (olympusTier === 1) skillPowerMult += 0.25;
    if (olympusTier === 2) skillPowerMult += 0.55;

    let teamAtkSpeedBonus = 0;
    let teamAtkBonusPct = 0;
    let athenaShieldBonus = 0;
    let asgardLifesteal = asgardTier === 2 ? 0.34 : asgardTier === 1 ? 0.18 : 0;
    const asgardRageAsPct = asgardTier === 2 ? 0.55 : asgardTier === 1 ? 0.25 : 0;
    let duatShieldAmount = duatTier === 2 ? 520 : duatTier === 1 ? 240 : 0;
    let nusantaraDefBonus = nusantaraTier === 2 ? 42 : nusantaraTier === 1 ? 20 : 0;
    let nusantaraReflectPct = nusantaraTier === 2 ? 0.28 : nusantaraTier === 1 ? 0.14 : 0;

    // Commander passives & active skills
    if (commanderId === 'athena') {
      athenaShieldBonus += 180 + Math.floor((round - 1) * 20);
      if (commanderSkillActive) {
        athenaShieldBonus += 240;
        nusantaraDefBonus += 18;
      }
    } else if (commanderId === 'ares') {
      teamAtkBonusPct += commanderHp < 60 ? 0.32 : 0.12;
      if (commanderSkillActive) {
        teamAtkSpeedBonus += 0.3;
        asgardLifesteal += 0.15;
      }
    }

    // Go-Go Blessings
    if (blessings.includes('OLYMPUS_FURY')) {
      teamAtkSpeedBonus += 0.25;
    }
    if (blessings.includes('ASGARD_BLOOD')) {
      teamAtkBonusPct += 0.16;
      asgardLifesteal += 0.1;
    }
    if (blessings.includes('DUAT_BASTION')) {
      duatShieldAmount += 220;
    }
    if (blessings.includes('NUSANTARA_SPIRIT')) {
      nusantaraDefBonus += 18;
      nusantaraReflectPct += 0.12;
    }

    return {
      skillPowerMult,
      olympusLightningTier: olympusTier,
      asgardLifesteal,
      asgardRageAsPct,
      duatShieldAmount,
      nusantaraDefBonus,
      nusantaraReflectPct,
      assassinCritChance: assassinTier === 2 ? 0.48 : assassinTier === 1 ? 0.25 : 0,
      assassinCritMult: assassinTier === 2 ? 2.0 : assassinTier === 1 ? 1.8 : 1.65,
      assassinLeap: assassinTier >= 1,
      invokerManaBonus: invokerTier === 2 ? 16 : invokerTier === 1 ? 8 : 0,
      marksmanRangeBonus: marksmanTier >= 1 ? 1 : 0,
      marksmanStackAsPct: marksmanTier === 2 ? 0.16 : marksmanTier === 1 ? 0.08 : 0,
      vanguardHpBonus: vanguardTier === 2 ? 680 : vanguardTier === 1 ? 280 : 0,
      teamAtkSpeedBonus,
      teamAtkBonusPct,
      athenaShieldBonus,
    };
  }
}
