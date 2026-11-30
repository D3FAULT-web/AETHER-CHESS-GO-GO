import { HERO_DATABASE, LEVEL_ODDS } from './HeroData.ts';
import { HeroDef } from './types.ts';

export const XP_TABLE: Record<number, number> = {
  3: 4,
  4: 8,
  5: 16,
  6: 24,
  7: 36,
  8: 999,
};

export const REFRESH_COST = 2;
export const BUY_XP_COST = 4;
export const BUY_XP_AMOUNT = 4;
export const MAX_COMMANDER_LEVEL = 8;

export interface ShopSlot {
  hero: HeroDef | null;
  sold: boolean;
}

export class ShopManager {
  public slots: ShopSlot[] = Array.from({ length: 5 }, () => ({
    hero: null,
    sold: false,
  }));

  public rollShop(level: number): void {
    const clampedLevel = Math.max(3, Math.min(8, level));
    const odds = LEVEL_ODDS[clampedLevel] ?? LEVEL_ODDS[3];

    for (let i = 0; i < 5; i++) {
      const tier = this.rollTier(odds);
      const candidates = HERO_DATABASE.filter((h) => h.cost === tier);
      const pool = candidates.length > 0 ? candidates : HERO_DATABASE;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      this.slots[i] = { hero: picked, sold: false };
    }
  }

  private rollTier(odds: [number, number, number, number]): 1 | 2 | 3 | 4 {
    const roll = Math.random() * 100;
    if (roll < odds[0]) return 1;
    if (roll < odds[0] + odds[1]) return 2;
    if (roll < odds[0] + odds[1] + odds[2]) return 3;
    return 4;
  }

  public getInterest(gold: number, maxInterest: number): number {
    return Math.min(maxInterest, Math.floor(Math.max(0, gold) / 10));
  }

  public getStreakBonus(winStreak: number, lossStreak: number): number {
    const best = Math.max(winStreak, lossStreak);
    if (best >= 5) return 3;
    if (best >= 3) return 2;
    if (best >= 2) return 1;
    return 0;
  }

  public computeRoundIncome(
    currentGold: number,
    maxInterest: number,
    winStreak: number,
    lossStreak: number,
    wonPvp: boolean
  ): {
    base: number;
    interest: number;
    streak: number;
    winBonus: number;
    total: number;
  } {
    const base = 5;
    const interest = this.getInterest(currentGold, maxInterest);
    const streak = this.getStreakBonus(winStreak, lossStreak);
    const winBonus = wonPvp ? 1 : 0;
    return {
      base,
      interest,
      streak,
      winBonus,
      total: base + interest + streak + winBonus,
    };
  }
}
