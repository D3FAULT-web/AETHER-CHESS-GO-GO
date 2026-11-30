import { getHeroDef } from './HeroData.ts';
import { ITEM_BY_ID } from './ItemData.ts';
import { HeroDef, ItemId, TeamSide } from './types.ts';

let nextUnitUid = 1;

export const STAR_HP_MULT: Record<1 | 2 | 3, number> = {
  1: 1.0,
  2: 1.8,
  3: 3.0,
};

export const STAR_ATK_MULT: Record<1 | 2 | 3, number> = {
  1: 1.0,
  2: 1.8,
  3: 3.0,
};

export class Unit {
  public readonly uid: string;
  public readonly def: HeroDef;
  public star: 1 | 2 | 3;
  public team: TeamSide;

  // Grid placement (-1 means on bench)
  public col: number = -1;
  public row: number = -1;
  public benchIndex: number = -1;

  // Equipped mythic relics (max 3)
  public items: ItemId[] = [];

  // Smooth 2.5D visual kinematics (tile space)
  public visualCol: number = 0;
  public visualRow: number = 0;
  public jumpHeight: number = 0; // height above tile in pixels/world units
  public lungeX: number = 0;
  public lungeY: number = 0;
  public facing: number = 1; // +1 facing up/enemy, -1 facing down/player
  public hitFlash: number = 0;
  public castFlash: number = 0;
  public starUpGlow: number = 0;
  public deathProgress: number = 0; // 0 = alive, >0 = KO dissolve/topple

  // Combat mutable stats
  public maxHp: number = 100;
  public hp: number = 100;
  public shield: number = 0;
  public atk: number = 10;
  public defStat: number = 10;
  public attackSpeed: number = 0.8;
  public range: number = 1;
  public manaMax: number = 80;
  public mana: number = 0;
  public critChance: number = 0.08;
  public critMult: number = 1.6;
  public lifesteal: number = 0;
  public reflectPct: number = 0;
  public skillPowerMult: number = 1.0;

  // Combat timers & states
  public attackCooldown: number = 0;
  public moveCooldown: number = 0;
  public stunTimer: number = 0;
  public slowTimer: number = 0;
  public assassinLeaped: boolean = false;
  public attackCounter: number = 0;
  public marksmanStacks: number = 0;
  public aegisStunCooldown: number = 0;
  public targetUid: string | null = null;
  public damageDealtThisRound: number = 0;

  constructor(
    heroId: string,
    star: 1 | 2 | 3 = 1,
    team: TeamSide = 'player',
    items: ItemId[] = []
  ) {
    const def = getHeroDef(heroId);
    if (!def) {
      throw new Error(`Unknown heroId: ${heroId}`);
    }
    this.uid = `u_${nextUnitUid++}`;
    this.def = def;
    this.star = star;
    this.team = team;
    this.items = [...items].slice(0, 3);
    this.facing = team === 'player' ? 1 : -1;
    this.recomputeBaseStats();
  }

  public recomputeBaseStats(): void {
    const hpMult = STAR_HP_MULT[this.star];
    const atkMult = STAR_ATK_MULT[this.star];

    let bonusHp = 0;
    let bonusAtk = 0;
    let bonusDef = 0;
    let bonusAsPct = 0;
    let bonusCrit = 0;
    let bonusLifesteal = 0;
    let bonusReflect = 0;
    let bonusSkill = 0;
    let startMana = 0;

    for (const itemId of this.items) {
      const item = ITEM_BY_ID[itemId];
      if (!item) continue;
      bonusHp += item.bonuses.hp ?? 0;
      bonusAtk += item.bonuses.atk ?? 0;
      bonusDef += item.bonuses.def ?? 0;
      bonusAsPct += item.bonuses.attackSpeedPct ?? 0;
      bonusCrit += item.bonuses.critChance ?? 0;
      bonusLifesteal += item.bonuses.lifesteal ?? 0;
      bonusReflect += item.bonuses.reflectPct ?? 0;
      bonusSkill += item.bonuses.skillPowerPct ?? 0;
      startMana += item.bonuses.startMana ?? 0;
    }

    this.maxHp = Math.round(this.def.hp * hpMult + bonusHp);
    this.hp = this.maxHp;
    this.shield = 0;
    this.atk = Math.round(this.def.atk * atkMult + bonusAtk);
    this.defStat = Math.round(this.def.def + (this.star - 1) * 6 + bonusDef);
    this.attackSpeed = Number((this.def.attackSpeed * (1 + bonusAsPct)).toFixed(2));
    this.range = this.def.range;
    this.manaMax = this.def.manaMax;
    this.mana = Math.min(this.manaMax - 5, startMana);
    this.critChance = 0.08 + bonusCrit;
    this.critMult = 1.65;
    this.lifesteal = bonusLifesteal;
    this.reflectPct = bonusReflect;
    this.skillPowerMult = 1 + bonusSkill;
  }

  public hasItem(id: ItemId): boolean {
    return this.items.includes(id);
  }

  public equipItem(id: ItemId): boolean {
    if (this.items.length >= 3) return false;
    this.items.push(id);
    this.recomputeBaseStats();
    return true;
  }

  public resetForPrep(): void {
    this.recomputeBaseStats();
    this.attackCooldown = 0;
    this.moveCooldown = 0;
    this.stunTimer = 0;
    this.slowTimer = 0;
    this.assassinLeaped = false;
    this.attackCounter = 0;
    this.marksmanStacks = 0;
    this.aegisStunCooldown = 0;
    this.targetUid = null;
    this.damageDealtThisRound = 0;
    this.jumpHeight = 0;
    this.lungeX = 0;
    this.lungeY = 0;
    this.hitFlash = 0;
    this.castFlash = 0;
    this.deathProgress = 0;
    this.facing = this.team === 'player' ? 1 : -1;
    if (this.col >= 0 && this.row >= 0) {
      this.visualCol = this.col;
      this.visualRow = this.row;
    }
  }

  public getSellValue(): number {
    if (this.star === 1) return this.def.cost;
    if (this.star === 2) return Math.max(2, this.def.cost * 3 - 1);
    return Math.max(5, this.def.cost * 9 - 2);
  }

  public getStarScale(): number {
    if (this.star === 1) return 1.0;
    if (this.star === 2) return 1.15;
    return 1.3;
  }

  public isAlive(): boolean {
    return this.hp > 0;
  }
}
