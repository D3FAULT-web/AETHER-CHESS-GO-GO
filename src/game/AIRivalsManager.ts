import { HERO_DATABASE } from './HeroData.ts';
import { getRandomItem } from './ItemData.ts';
import { SynergyManager } from './SynergyManager.ts';
import {
  CombatRuntimeBuffs,
  CommanderId,
  CommanderStanding,
  MythFaction,
} from './types.ts';
import { Unit } from './Unit.ts';

interface RivalBot {
  id: string;
  name: string;
  commanderId: CommanderId;
  title: string;
  preferredFaction: MythFaction;
  hp: number;
  maxHp: number;
  level: number;
  gold: number;
  eliminated: boolean;
  placement: number;
  winStreak: number;
  wins: number;
  losses: number;
  lastOutcome?: 'W' | 'L' | 'C';
  accentColor: string;
  roster: Unit[];
}

const RIVAL_PRESETS: Array<{
  id: string;
  name: string;
  commanderId: CommanderId;
  title: string;
  preferredFaction: MythFaction;
  accentColor: string;
}> = [
  {
    id: 'ai_odin',
    name: 'Kaisar Valkyrie',
    commanderId: 'ares',
    title: 'Legiun Asgard',
    preferredFaction: 'Asgard',
    accentColor: '#f97316',
  },
  {
    id: 'ai_pharaoh',
    name: 'Firaun Khem',
    commanderId: 'athena',
    title: 'Penjaga Duat',
    preferredFaction: 'Duat',
    accentColor: '#fbbf24',
  },
  {
    id: 'ai_prabu',
    name: 'Prabu Jawadwipa',
    commanderId: 'hermes',
    title: 'Ksatria Nusantara',
    preferredFaction: 'Nusantara',
    accentColor: '#10b981',
  },
];

export class AIRivalsManager {
  public rivals: RivalBot[] = [];

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.rivals = RIVAL_PRESETS.map((p) => ({
      ...p,
      hp: 100,
      maxHp: 100,
      level: 3,
      gold: 10,
      eliminated: false,
      placement: 1,
      winStreak: 0,
      wins: 0,
      losses: 0,
      roster: [],
    }));
    // Seed initial 2 heroes per rival
    this.advanceRivalsForRound(1);
  }

  public isCreepRound(round: number): boolean {
    return round === 1 || round === 2 || round === 5;
  }

  public spawnCreepWave(round: number): Unit[] {
    if (round === 1) {
      return [
        this.makeCreep('creep_satyr', 2, 1),
        this.makeCreep('creep_satyr', 5, 1),
      ];
    }
    if (round === 2) {
      return [
        this.makeCreep('creep_satyr', 1, 1),
        this.makeCreep('creep_golem', 3, 1),
        this.makeCreep('creep_satyr', 6, 1),
      ];
    }
    // Round 5 Boss wave
    return [
      this.makeCreep('creep_golem', 2, 1),
      this.makeCreep('creep_hydra', 4, 0),
      this.makeCreep('creep_golem', 5, 1),
    ];
  }

  private makeCreep(id: string, col: number, row: number): Unit {
    const u = new Unit(id, 1, 'enemy');
    u.col = col;
    u.row = row;
    u.visualCol = col;
    u.visualRow = row;
    return u;
  }

  public advanceRivalsForRound(round: number): void {
    for (const bot of this.rivals) {
      if (bot.eliminated) continue;

      // Level progression curve
      const targetLevel = Math.min(8, 3 + Math.floor(round / 2));
      bot.level = Math.max(bot.level, targetLevel);
      bot.gold = Math.min(50, 8 + round * 3);

      // Desired board size roughly matches level (minus 1 early so Round 3 isn't overwhelming)
      const desiredCount =
        round <= 2 ? 2 : Math.min(bot.level, 2 + Math.floor(round * 0.85));

      const preferredPool = HERO_DATABASE.filter(
        (h) => h.faction === bot.preferredFaction && h.cost <= (round < 4 ? 2 : round < 7 ? 3 : 4)
      );
      const fallbackPool = HERO_DATABASE.filter(
        (h) => h.cost <= (round < 4 ? 2 : round < 7 ? 3 : 4)
      );

      while (bot.roster.length < desiredCount) {
        const usePreferred = Math.random() < 0.72 && preferredPool.length > 0;
        const pool = usePreferred ? preferredPool : fallbackPool;
        const pick = pool[Math.floor(Math.random() * pool.length)];
        const unit = new Unit(pick.id, 1, 'enemy');
        bot.roster.push(unit);
      }

      // Chance to star-up heroes as rounds escalate
      if (round >= 3) {
        const upgradeBudget = round >= 7 ? 2 : 1;
        for (let k = 0; k < upgradeBudget; k++) {
          const candidates = bot.roster.filter((u) => u.star === 1);
          if (candidates.length > 0 && Math.random() < 0.52 + round * 0.04) {
            const target = candidates[Math.floor(Math.random() * candidates.length)];
            target.star = 2;
            target.recomputeBaseStats();
          }
        }
      }
      if (round >= 7) {
        const twoStars = bot.roster.filter((u) => u.star === 2);
        if (twoStars.length > 0 && Math.random() < 0.35) {
          twoStars[0].star = 3;
          twoStars[0].recomputeBaseStats();
        }
      }

      // Give 1 mythic item to strongest unit at Round 4+
      if (round >= 4 && bot.roster.length > 0) {
        const carry = [...bot.roster].sort((a, b) => b.def.cost - a.def.cost)[0];
        if (carry.items.length < (round >= 7 ? 2 : 1)) {
          carry.equipItem(getRandomItem(carry.items).id);
        }
      }

      this.assignEnemyPositions(bot.roster);
    }
  }

  private assignEnemyPositions(units: Unit[]): void {
    const frontSlots = [
      { col: 3, row: 2 },
      { col: 4, row: 2 },
      { col: 2, row: 2 },
      { col: 5, row: 2 },
      { col: 1, row: 2 },
      { col: 6, row: 2 },
      { col: 0, row: 2 },
      { col: 7, row: 2 },
    ];
    const backSlots = [
      { col: 1, row: 0 },
      { col: 6, row: 0 },
      { col: 3, row: 0 },
      { col: 4, row: 0 },
      { col: 2, row: 1 },
      { col: 5, row: 1 },
      { col: 0, row: 0 },
      { col: 7, row: 0 },
    ];

    let fIdx = 0;
    let bIdx = 0;

    for (const u of units) {
      u.resetForPrep();
      const isFront = u.def.range === 1 && u.def.role !== 'Assassin';
      const slot = isFront
        ? frontSlots[fIdx++ % frontSlots.length]
        : backSlots[bIdx++ % backSlots.length];
      u.col = slot.col;
      u.row = slot.row;
      u.visualCol = slot.col;
      u.visualRow = slot.row;
    }
  }

  public pickActiveOpponent(round: number): {
    bot: RivalBot | null;
    units: Unit[];
    buffs: CombatRuntimeBuffs;
  } {
    const alive = this.rivals.filter((r) => !r.eliminated);
    if (alive.length === 0) {
      return {
        bot: null,
        units: [],
        buffs: SynergyManager.buildCombatBuffs([], 'athena', 100, false, [], round),
      };
    }
    const bot = alive[(round - 1) % alive.length];
    // Clone fresh combat units so roster state stays clean
    const cloned = bot.roster.map((orig) => {
      const u = new Unit(orig.def.id, orig.star, 'enemy', orig.items);
      u.col = orig.col;
      u.row = orig.row;
      u.visualCol = orig.col;
      u.visualRow = orig.row;
      return u;
    });
    const syns = SynergyManager.computeSynergies(cloned);
    const buffs = SynergyManager.buildCombatBuffs(
      syns,
      bot.commanderId,
      bot.hp,
      false,
      [],
      round
    );
    return { bot, units: cloned, buffs };
  }

  public recordRoundResults(
    activeBotId: string | null,
    playerWonAgainstBot: boolean,
    damageToLoser: number,
    round: number,
    playerHp: number
  ): void {
    const isCreep = this.isCreepRound(round);

    // Apply result for the bot that fought the player
    if (activeBotId && !isCreep) {
      const foughtBot = this.rivals.find((r) => r.id === activeBotId);
      if (foughtBot && !foughtBot.eliminated) {
        if (playerWonAgainstBot) {
          foughtBot.hp = Math.max(0, foughtBot.hp - damageToLoser);
          foughtBot.losses += 1;
          foughtBot.winStreak = 0;
          foughtBot.lastOutcome = 'L';
        } else {
          foughtBot.wins += 1;
          foughtBot.winStreak += 1;
          foughtBot.lastOutcome = 'W';
        }
      }
    }

    // Simulate clash among the remaining AI rivals
    const otherBots = this.rivals.filter(
      (r) => !r.eliminated && (isCreep || r.id !== activeBotId)
    );

    if (isCreep) {
      for (const b of otherBots) {
        b.wins += 1;
        b.lastOutcome = 'C';
      }
    } else if (otherBots.length >= 2) {
      const b1 = otherBots[0];
      const b2 = otherBots[1];
      const p1 = this.computePower(b1.roster) + Math.random() * 6;
      const p2 = this.computePower(b2.roster) + Math.random() * 6;
      const winner = p1 >= p2 ? b1 : b2;
      const loser = p1 >= p2 ? b2 : b1;
      winner.wins += 1;
      winner.winStreak += 1;
      winner.lastOutcome = 'W';
      const dmg = Math.max(6, Math.min(18, 4 + Math.floor(round * 1.4)));
      loser.hp = Math.max(0, loser.hp - dmg);
      loser.losses += 1;
      loser.winStreak = 0;
      loser.lastOutcome = 'L';
    }

    // Mark eliminations & assign placements
    const aliveNow =
      this.rivals.filter((r) => r.hp > 0).length + (playerHp > 0 ? 1 : 0);
    for (const bot of this.rivals) {
      if (!bot.eliminated && bot.hp <= 0) {
        bot.eliminated = true;
        bot.placement = Math.max(1, aliveNow + 1);
      }
    }
  }

  private computePower(roster: Unit[]): number {
    return roster.reduce((sum, u) => sum + u.def.cost * u.star * 4 + u.items.length * 3, 0);
  }

  public allRivalsEliminated(): boolean {
    return this.rivals.every((r) => r.eliminated);
  }

  public getStandings(
    playerName: string,
    playerCommanderId: CommanderId,
    playerHp: number,
    playerLevel: number,
    playerGold: number,
    playerStreak: number,
    playerWins: number,
    playerLosses: number,
    playerSynergies: string[],
    playerAccent: string
  ): CommanderStanding[] {
    const playerRow: CommanderStanding = {
      id: 'player',
      name: playerName,
      commanderId: playerCommanderId,
      title: 'Kamu',
      hp: playerHp,
      maxHp: 100,
      level: playerLevel,
      gold: playerGold,
      isPlayer: true,
      eliminated: playerHp <= 0,
      placement: 1,
      winStreak: playerStreak,
      wins: playerWins,
      losses: playerLosses,
      synergySummary: playerSynergies,
      accentColor: playerAccent,
    };

    const botRows: CommanderStanding[] = this.rivals.map((b) => {
      const syns = SynergyManager.computeSynergies(b.roster)
        .filter((s) => s.activeTier > 0)
        .slice(0, 2)
        .map((s) => `${s.name} ${s.count}`);
      return {
        id: b.id,
        name: b.name,
        commanderId: b.commanderId,
        title: b.title,
        hp: b.hp,
        maxHp: b.maxHp,
        level: b.level,
        gold: b.gold,
        isPlayer: false,
        eliminated: b.eliminated,
        placement: b.placement,
        winStreak: b.winStreak,
        wins: b.wins,
        losses: b.losses,
        lastOutcome: b.lastOutcome,
        synergySummary: syns,
        accentColor: b.accentColor,
      };
    });

    const all = [playerRow, ...botRows];
    all.sort((a, b) => {
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (b.hp !== a.hp) return b.hp - a.hp;
      return b.wins - a.wins;
    });
    all.forEach((row, idx) => {
      if (!row.eliminated || row.isPlayer) {
        row.placement = idx + 1;
      }
    });
    return all;
  }
}
