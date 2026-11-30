import { BOARD_COLS, BOARD_ROWS } from './BoardManager.ts';
import { SoundFX } from './SoundFX.ts';
import { CombatRuntimeBuffs, TeamSide } from './types.ts';
import { Unit } from './Unit.ts';

export interface ProjectileVFX {
  x1: number; // grid col
  y1: number; // grid row
  x2: number;
  y2: number;
  progress: number; // 0..1
  speed: number;
  color: string;
  glow: string;
  size: number;
  kind: 'arrow' | 'orb' | 'spear' | 'sun' | 'wave';
}

export interface ParticleVFX {
  col: number;
  row: number;
  z: number; // height
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface FloatingTextVFX {
  col: number;
  row: number;
  z: number;
  text: string;
  color: string;
  isCrit: boolean;
  life: number;
  maxLife: number;
}

export interface LightningArcVFX {
  c1: number;
  r1: number;
  c2: number;
  r2: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface ShockwaveRingVFX {
  col: number;
  row: number;
  maxRadiusTiles: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface SkillBannerVFX {
  heroName: string;
  skillName: string;
  color: string;
  team: TeamSide;
  life: number;
  maxLife: number;
}

export interface CombatResolution {
  finished: boolean;
  winner: TeamSide | 'draw' | null;
  playerSurvivors: number;
  enemySurvivors: number;
  playerDamageDealt: number;
}

export class CombatEngine {
  public units: Unit[] = [];
  public projectiles: ProjectileVFX[] = [];
  public particles: ParticleVFX[] = [];
  public floatingTexts: FloatingTextVFX[] = [];
  public lightningArcs: LightningArcVFX[] = [];
  public shockwaves: ShockwaveRingVFX[] = [];
  public skillBanners: SkillBannerVFX[] = [];

  private playerBuffs!: CombatRuntimeBuffs;
  private enemyBuffs!: CombatRuntimeBuffs;
  private olympusTimerPlayer: number = 0;
  private olympusTimerEnemy: number = 0;
  private elapsed: number = 0;
  private sfx: SoundFX | null;
  private battleEnded: boolean = false;
  private result: CombatResolution = {
    finished: false,
    winner: null,
    playerSurvivors: 0,
    enemySurvivors: 0,
    playerDamageDealt: 0,
  };

  constructor(sfx: SoundFX | null = null) {
    this.sfx = sfx;
  }

  public startBattle(
    playerUnits: Unit[],
    enemyUnits: Unit[],
    playerBuffs: CombatRuntimeBuffs,
    enemyBuffs: CombatRuntimeBuffs
  ): void {
    this.units = [...playerUnits, ...enemyUnits];
    this.playerBuffs = playerBuffs;
    this.enemyBuffs = enemyBuffs;
    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.lightningArcs = [];
    this.shockwaves = [];
    this.skillBanners = [];
    this.olympusTimerPlayer = 2.0;
    this.olympusTimerEnemy = 2.2;
    this.elapsed = 0;
    this.battleEnded = false;
    this.result = {
      finished: false,
      winner: null,
      playerSurvivors: playerUnits.length,
      enemySurvivors: enemyUnits.length,
      playerDamageDealt: 0,
    };

    for (const u of this.units) {
      u.resetForPrep();
      const buffs = u.team === 'player' ? playerBuffs : enemyBuffs;

      // Apply synergy / commander / blessing bonuses
      if (u.def.role === 'Vanguard') {
        u.maxHp += buffs.vanguardHpBonus;
        u.hp = u.maxHp;
      } else if (buffs.vanguardHpBonus > 0) {
        u.maxHp += Math.round(buffs.vanguardHpBonus * 0.45);
        u.hp = u.maxHp;
      }

      u.atk = Math.round(u.atk * (1 + buffs.teamAtkBonusPct));
      u.defStat += buffs.nusantaraDefBonus;
      u.attackSpeed = Number((u.attackSpeed * (1 + buffs.teamAtkSpeedBonus)).toFixed(2));
      u.skillPowerMult *= buffs.skillPowerMult;
      u.lifesteal += buffs.asgardLifesteal;
      u.reflectPct += buffs.nusantaraReflectPct;

      if (u.def.role === 'Assassin') {
        u.critChance = Math.min(0.9, u.critChance + buffs.assassinCritChance);
        u.critMult = Math.max(u.critMult, buffs.assassinCritMult);
      }
      if (u.def.role === 'Marksman') {
        u.range += buffs.marksmanRangeBonus;
      }

      const startShield = buffs.duatShieldAmount + buffs.athenaShieldBonus;
      if (startShield > 0) {
        u.shield += startShield;
      }

      u.visualCol = u.col;
      u.visualRow = u.row;
    }

    // Assassin backline leap at battle start!
    this.triggerAssassinLeaps();
  }

  private triggerAssassinLeaps(): void {
    const occupied = new Set(this.units.map((u) => `${u.col},${u.row}`));

    for (const u of this.units) {
      if (u.def.role !== 'Assassin') continue;
      const buffs = u.team === 'player' ? this.playerBuffs : this.enemyBuffs;
      if (!buffs.assassinLeap) continue;

      const targetRow = u.team === 'player' ? 0 : 5;
      const candidateCols = [u.col, u.col - 1, u.col + 1, 3, 4, 2, 5, 1, 6, 0, 7];

      let chosen: { c: number; r: number } | null = null;
      for (const r of u.team === 'player' ? [0, 1] : [5, 4]) {
        for (const c of candidateCols) {
          if (c < 0 || c >= BOARD_COLS) continue;
          if (!occupied.has(`${c},${r}`)) {
            chosen = { c, r };
            break;
          }
        }
        if (chosen) break;
      }

      if (chosen && chosen.r === targetRow || chosen) {
        occupied.delete(`${u.col},${u.row}`);
        occupied.add(`${chosen.c},${chosen.r}`);
        u.col = chosen.c;
        u.row = chosen.r;
        u.assassinLeaped = true;
        u.jumpHeight = 36;
        this.spawnBurst(u.col, u.row, '#c084fc', 10);
      }
    }
  }

  public step(dt: number): CombatResolution {
    if (this.battleEnded) {
      this.stepVfxOnly(dt);
      return this.result;
    }

    this.elapsed += dt;
    this.stepVfxOnly(dt);

    // Periodic Olympus synergy lightning strikes
    this.stepOlympusLightning(dt);

    // Build cell reservation table for alive units
    const occupied = new Map<string, Unit>();
    for (const u of this.units) {
      if (u.isAlive()) {
        occupied.set(`${u.col},${u.row}`, u);
      }
    }

    const alivePlayer = this.units.filter((u) => u.team === 'player' && u.isAlive());
    const aliveEnemy = this.units.filter((u) => u.team === 'enemy' && u.isAlive());

    if (alivePlayer.length === 0 || aliveEnemy.length === 0) {
      this.battleEnded = true;
      const winner: TeamSide | 'draw' =
        alivePlayer.length > 0
          ? 'player'
          : aliveEnemy.length > 0
            ? 'enemy'
            : 'draw';
      this.result = {
        finished: true,
        winner,
        playerSurvivors: alivePlayer.length,
        enemySurvivors: aliveEnemy.length,
        playerDamageDealt: this.units
          .filter((u) => u.team === 'player')
          .reduce((s, u) => s + u.damageDealtThisRound, 0),
      };
      return this.result;
    }

    // Sudden death overtime boost after 28s so battles always conclude crisply
    const overtimeMult = this.elapsed > 28 ? 1.85 : 1.0;

    for (const u of this.units) {
      if (!u.isAlive()) {
        u.deathProgress = Math.min(1, u.deathProgress + dt * 2.6);
        continue;
      }

      // Smooth visual interpolation toward grid coordinate
      const lerpRate = Math.min(1, dt * 11);
      u.visualCol += (u.col - u.visualCol) * lerpRate;
      u.visualRow += (u.row - u.visualRow) * lerpRate;
      u.jumpHeight = Math.max(0, u.jumpHeight - dt * 95);
      u.lungeX *= Math.max(0, 1 - dt * 14);
      u.lungeY *= Math.max(0, 1 - dt * 14);
      u.hitFlash = Math.max(0, u.hitFlash - dt * 6);
      u.castFlash = Math.max(0, u.castFlash - dt * 2.4);
      u.aegisStunCooldown = Math.max(0, u.aegisStunCooldown - dt);

      if (u.stunTimer > 0) {
        u.stunTimer = Math.max(0, u.stunTimer - dt);
        continue;
      }

      u.slowTimer = Math.max(0, u.slowTimer - dt);
      u.attackCooldown = Math.max(0, u.attackCooldown - dt * overtimeMult);
      u.moveCooldown = Math.max(0, u.moveCooldown - dt);

      const enemies = u.team === 'player' ? aliveEnemy : alivePlayer;
      const target = this.pickNearestTarget(u, enemies);
      if (!target) continue;
      u.targetUid = target.uid;

      const dist = this.gridDistance(u.col, u.row, target.col, target.row);
      const dx = target.col - u.col;
      const dy = target.row - u.row;
      if (dy !== 0) u.facing = dy < 0 ? 1 : -1;

      if (dist <= u.range) {
        // Trigger Ultimate if mana is full
        if (u.mana >= u.manaMax) {
          this.castUltimate(u, target);
          u.mana = 0;
          u.attackCooldown = 0.45;
          continue;
        }

        if (u.attackCooldown <= 0) {
          this.performBasicAttack(u, target, dx, dy);
          const buffs = u.team === 'player' ? this.playerBuffs : this.enemyBuffs;
          let effAs = u.attackSpeed;
          if (u.def.role === 'Marksman' && buffs.marksmanStackAsPct > 0) {
            u.marksmanStacks = Math.min(8, u.marksmanStacks + 1);
            effAs *= 1 + u.marksmanStacks * buffs.marksmanStackAsPct;
          }
          if (u.def.faction === 'Asgard' && buffs.asgardRageAsPct > 0 && u.hp / u.maxHp < 0.55) {
            effAs *= 1 + buffs.asgardRageAsPct;
          }
          if (u.slowTimer > 0) effAs *= 0.72;
          u.attackCooldown = Math.max(0.28, 1 / Math.max(0.35, effAs));
        }
      } else if (u.moveCooldown <= 0) {
        this.stepTowardsTarget(u, target, occupied);
        u.moveCooldown = 0.42;
      }
    }

    return this.result;
  }

  private stepVfxOnly(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.progress += dt * p.speed;
      if (p.progress >= 1) this.projectiles.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.col += pt.vx * dt;
      pt.row += pt.vy * dt;
      pt.z = Math.max(0, pt.z + pt.vz * dt);
      pt.vz -= 22 * dt;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.z += dt * 26;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].life -= dt;
      if (this.lightningArcs[i].life <= 0) this.lightningArcs.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      this.shockwaves[i].life -= dt;
      if (this.shockwaves[i].life <= 0) this.shockwaves.splice(i, 1);
    }

    for (let i = this.skillBanners.length - 1; i >= 0; i--) {
      this.skillBanners[i].life -= dt;
      if (this.skillBanners[i].life <= 0) this.skillBanners.splice(i, 1);
    }
  }

  private stepOlympusLightning(dt: number): void {
    const pTier = this.playerBuffs.olympusLightningTier;
    if (pTier === 1 || pTier === 2) {
      this.olympusTimerPlayer -= dt;
      if (this.olympusTimerPlayer <= 0) {
        this.olympusTimerPlayer = pTier === 2 ? 2.8 : 3.5;
        this.triggerSynergyLightning('player', pTier);
      }
    }
    const eTier = this.enemyBuffs.olympusLightningTier;
    if (eTier === 1 || eTier === 2) {
      this.olympusTimerEnemy -= dt;
      if (this.olympusTimerEnemy <= 0) {
        this.olympusTimerEnemy = eTier === 2 ? 2.8 : 3.5;
        this.triggerSynergyLightning('enemy', eTier);
      }
    }
  }

  private triggerSynergyLightning(casterTeam: TeamSide, tier: 1 | 2): void {
    const targets = this.units.filter((u) => u.team !== casterTeam && u.isAlive());
    if (targets.length === 0) return;

    const count = tier === 2 ? 2 : 1;
    const dmg = tier === 2 ? 240 : 140;

    for (let i = 0; i < count && targets.length > 0; i++) {
      const idx = Math.floor(Math.random() * targets.length);
      const t = targets.splice(idx, 1)[0];
      this.lightningArcs.push({
        c1: t.visualCol + (Math.random() - 0.5) * 0.4,
        r1: Math.max(-0.8, t.visualRow - 2.6),
        c2: t.visualCol,
        r2: t.visualRow,
        color: '#7dd3fc',
        life: 0.34,
        maxLife: 0.34,
      });
      this.applyDamage(null, t, dmg, true, false);
      this.sfx?.playLightning();
    }
  }

  private gridDistance(c1: number, r1: number, c2: number, r2: number): number {
    // Chebyshev grid distance feels natural on tactical chessboards
    return Math.max(Math.abs(c1 - c2), Math.abs(r1 - r2));
  }

  private pickNearestTarget(attacker: Unit, enemies: Unit[]): Unit | null {
    let best: Unit | null = null;
    let bestScore = Infinity;
    for (const e of enemies) {
      const dist = this.gridDistance(attacker.col, attacker.row, e.col, e.row);
      const manhattan = Math.abs(attacker.col - e.col) + Math.abs(attacker.row - e.row);
      const score = dist * 10 + manhattan;
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  private stepTowardsTarget(
    unit: Unit,
    target: Unit,
    occupied: Map<string, Unit>
  ): void {
    const dirs = [
      { dc: Math.sign(target.col - unit.col), dr: Math.sign(target.row - unit.row) },
      { dc: Math.sign(target.col - unit.col), dr: 0 },
      { dc: 0, dr: Math.sign(target.row - unit.row) },
      { dc: 1, dr: 0 },
      { dc: -1, dr: 0 },
      { dc: 0, dr: 1 },
      { dc: 0, dr: -1 },
    ];

    const curDist =
      Math.abs(target.col - unit.col) + Math.abs(target.row - unit.row);

    for (const d of dirs) {
      if (d.dc === 0 && d.dr === 0) continue;
      const nc = unit.col + d.dc;
      const nr = unit.row + d.dr;
      if (nc < 0 || nc >= BOARD_COLS || nr < 0 || nr >= BOARD_ROWS) continue;
      if (occupied.has(`${nc},${nr}`)) continue;
      const newDist = Math.abs(target.col - nc) + Math.abs(target.row - nr);
      if (newDist <= curDist) {
        occupied.delete(`${unit.col},${unit.row}`);
        unit.col = nc;
        unit.row = nr;
        occupied.set(`${nc},${nr}`, unit);
        return;
      }
    }
  }

  private performBasicAttack(
    attacker: Unit,
    target: Unit,
    dx: number,
    dy: number
  ): void {
    attacker.attackCounter += 1;

    // Lunge direction for melee or recoil for ranged
    const len = Math.max(1, Math.hypot(dx, dy));
    const dirX = dx / len;
    const dirY = dy / len;
    if (attacker.range === 1) {
      attacker.lungeX = dirX * 0.42;
      attacker.lungeY = dirY * 0.42;
    } else {
      attacker.lungeX = -dirX * 0.14;
      attacker.lungeY = -dirY * 0.14;
      this.projectiles.push({
        x1: attacker.visualCol,
        y1: attacker.visualRow,
        x2: target.visualCol,
        y2: target.visualRow,
        progress: 0,
        speed: 4.5,
        color: attacker.def.palette.accent,
        glow: attacker.def.palette.primary,
        size: attacker.def.role === 'Marksman' ? 5 : 7,
        kind: attacker.def.role === 'Marksman' ? 'arrow' : 'orb',
      });
    }

    const isCrit = Math.random() < attacker.critChance;
    let rawDmg = attacker.atk * (isCrit ? attacker.critMult : 1);

    // Trident of Poseidon armor pierce
    const armorIgnore = attacker.hasItem('trident_poseidon') ? 0.25 : 0;
    const effectiveDef = target.defStat * (1 - armorIgnore);
    const mitigation = 100 / (100 + Math.max(0, effectiveDef));
    rawDmg *= mitigation;

    this.applyDamage(attacker, target, rawDmg, false, isCrit);

    // Mjolnir 3rd attack chain lightning
    if (attacker.hasItem('mjolnir') && attacker.attackCounter % 3 === 0) {
      const chainTargets = this.units
        .filter((u) => u.team !== attacker.team && u.isAlive())
        .sort(
          (a, b) =>
            this.gridDistance(target.col, target.row, a.col, a.row) -
            this.gridDistance(target.col, target.row, b.col, b.row)
        )
        .slice(0, 2);

      let prevC = attacker.visualCol;
      let prevR = attacker.visualRow;
      for (const ct of chainTargets) {
        this.lightningArcs.push({
          c1: prevC,
          r1: prevR,
          c2: ct.visualCol,
          r2: ct.visualRow,
          color: '#38bdf8',
          life: 0.28,
          maxLife: 0.28,
        });
        this.applyDamage(attacker, ct, 95 * attacker.skillPowerMult, true, false);
        prevC = ct.visualCol;
        prevR = ct.visualRow;
      }
      this.sfx?.playLightning();
    }

    // Mana generation
    const buffs = attacker.team === 'player' ? this.playerBuffs : this.enemyBuffs;
    const invokerExtra =
      attacker.def.role === 'Invoker'
        ? buffs.invokerManaBonus
        : Math.round(buffs.invokerManaBonus * 0.5);
    attacker.mana = Math.min(attacker.manaMax, attacker.mana + 14 + invokerExtra);

    this.sfx?.playHit(isCrit);
  }

  private applyDamage(
    attacker: Unit | null,
    target: Unit,
    rawAmount: number,
    isMagic: boolean,
    isCrit: boolean
  ): number {
    if (!target.isAlive()) return 0;

    let dmg = Math.max(4, Math.round(rawAmount));
    if (isMagic) {
      const magicMit = 100 / (100 + target.defStat * 0.45);
      dmg = Math.max(6, Math.round(rawAmount * magicMit));
    }

    let remaining = dmg;
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, remaining);
      target.shield -= absorbed;
      remaining -= absorbed;
    }

    target.hp = Math.max(0, target.hp - remaining);
    target.hitFlash = 1.0;
    target.mana = Math.min(target.manaMax, target.mana + 8);

    if (attacker) {
      attacker.damageDealtThisRound += dmg;
      if (attacker.lifesteal > 0) {
        const heal = Math.round(dmg * attacker.lifesteal);
        if (heal > 0) {
          this.healUnit(attacker, heal, false);
        }
      }

      // Reflect damage (Nusantara + Kris Majapahit)
      if (target.reflectPct > 0 && attacker.isAlive()) {
        const refDmg = Math.max(3, Math.round(dmg * target.reflectPct));
        attacker.hp = Math.max(0, attacker.hp - refDmg);
        attacker.hitFlash = 0.5;
      }

      // Aegis Shield passive stun on attacker
      if (target.hasItem('aegis_shield') && target.aegisStunCooldown <= 0 && attacker.isAlive()) {
        target.aegisStunCooldown = 5.0;
        attacker.stunTimer = Math.max(attacker.stunTimer, 1.2);
        this.spawnFloatingText(attacker.visualCol, attacker.visualRow, 'STUN!', '#fde047', false);
      }
    }

    this.spawnFloatingText(
      target.visualCol + (Math.random() - 0.5) * 0.25,
      target.visualRow,
      isCrit ? `${dmg}!` : `${dmg}`,
      isCrit ? '#fbbf24' : isMagic ? '#7dd3fc' : '#f8fafc',
      isCrit
    );
    this.spawnBurst(
      target.visualCol,
      target.visualRow,
      isMagic ? '#38bdf8' : '#fb923c',
      isCrit ? 10 : 5
    );

    return dmg;
  }

  private healUnit(unit: Unit, amount: number, showText: boolean = true): void {
    if (!unit.isAlive()) return;
    const prev = unit.hp;
    unit.hp = Math.min(unit.maxHp, unit.hp + Math.round(amount));
    const gained = unit.hp - prev;
    if (showText && gained > 0) {
      this.spawnFloatingText(unit.visualCol, unit.visualRow, `+${gained}`, '#4ade80', false);
      this.spawnBurst(unit.visualCol, unit.visualRow, '#4ade80', 6);
    }
  }

  private castUltimate(caster: Unit, primaryTarget: Unit): void {
    caster.castFlash = 1.0;
    caster.jumpHeight = 14;
    this.sfx?.playUltimate();

    this.skillBanners.push({
      heroName: caster.def.name,
      skillName: caster.def.ultimateName,
      color: caster.def.palette.accent,
      team: caster.team,
      life: 1.5,
      maxLife: 1.5,
    });

    const allies = this.units.filter((u) => u.team === caster.team && u.isAlive());
    const enemies = this.units.filter((u) => u.team !== caster.team && u.isAlive());
    if (enemies.length === 0) return;

    const sp = caster.skillPowerMult;

    switch (caster.def.ultimateType) {
      case 'OLYMPUS_THUNDER_STRIKE': {
        this.sfx?.playLightning();
        const picks = [...enemies].sort(() => Math.random() - 0.5).slice(0, 4);
        for (const e of picks) {
          this.lightningArcs.push({
            c1: caster.visualCol,
            r1: caster.visualRow,
            c2: e.visualCol,
            r2: e.visualRow,
            color: '#bae6fd',
            life: 0.42,
            maxLife: 0.42,
          });
          this.applyDamage(caster, e, caster.atk * 2.9 * sp, true, true);
        }
        break;
      }

      case 'AEGIS_DIVINE_WALL': {
        this.shockwaves.push({
          col: caster.visualCol,
          row: caster.visualRow,
          maxRadiusTiles: 1.8,
          color: '#facc15',
          life: 0.5,
          maxLife: 0.5,
        });
        for (const a of allies) {
          if (this.gridDistance(caster.col, caster.row, a.col, a.row) <= 2) {
            a.shield += Math.round(340 * sp);
            this.spawnFloatingText(a.visualCol, a.visualRow, '+SHIELD', '#93c5fd', false);
          }
        }
        primaryTarget.stunTimer = Math.max(primaryTarget.stunTimer, 1.5);
        this.applyDamage(caster, primaryTarget, caster.atk * 1.9 * sp, true, false);
        break;
      }

      case 'THOR_MJOLNIR_SMASH': {
        this.sfx?.playLightning();
        this.shockwaves.push({
          col: primaryTarget.visualCol,
          row: primaryTarget.visualRow,
          maxRadiusTiles: 2.0,
          color: '#38bdf8',
          life: 0.52,
          maxLife: 0.52,
        });
        for (const e of enemies) {
          if (this.gridDistance(primaryTarget.col, primaryTarget.row, e.col, e.row) <= 1) {
            e.stunTimer = Math.max(e.stunTimer, 1.4);
            this.applyDamage(caster, e, caster.atk * 2.4 * sp, true, false);
          }
        }
        break;
      }

      case 'ODIN_GUNGNIR_JUDGMENT': {
        this.projectiles.push({
          x1: caster.visualCol,
          y1: caster.visualRow,
          x2: primaryTarget.visualCol,
          y2: primaryTarget.visualRow,
          progress: 0,
          speed: 3.6,
          color: '#fbbf24',
          glow: '#818cf8',
          size: 10,
          kind: 'spear',
        });
        const targets = [...enemies].slice(0, 3);
        for (const e of targets) {
          this.applyDamage(caster, e, caster.atk * 2.6 * sp, true, true);
        }
        for (const a of allies) {
          a.atk = Math.round(a.atk * 1.1);
        }
        break;
      }

      case 'FREYA_VALKYRIE_BLESSING':
      case 'ISIS_NILE_SANCTUARY': {
        const sortedAllies = [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
        for (const a of sortedAllies.slice(0, 3)) {
          this.healUnit(a, 240 * sp, true);
          a.shield += Math.round(180 * sp);
        }
        this.shockwaves.push({
          col: caster.visualCol,
          row: caster.visualRow,
          maxRadiusTiles: 2.2,
          color: '#4ade80',
          life: 0.5,
          maxLife: 0.5,
        });
        this.applyDamage(caster, primaryTarget, caster.atk * 1.4 * sp, true, false);
        break;
      }

      case 'MEDUSA_PETRIFY_GAZE': {
        for (const e of enemies) {
          if (this.gridDistance(caster.col, caster.row, e.col, e.row) <= 3) {
            e.stunTimer = Math.max(e.stunTimer, 1.6);
            this.applyDamage(caster, e, caster.atk * 1.85 * sp, true, false);
          }
        }
        this.shockwaves.push({
          col: caster.visualCol,
          row: caster.visualRow,
          maxRadiusTiles: 2.6,
          color: '#a3e635',
          life: 0.45,
          maxLife: 0.45,
        });
        break;
      }

      case 'APOLLO_SOLAR_VOLLEY':
      case 'AMATERASU_DAWN_NOVA': {
        const targets = [...enemies].sort((a, b) => b.hp - a.hp).slice(0, 4);
        for (const e of targets) {
          this.projectiles.push({
            x1: caster.visualCol,
            y1: caster.visualRow,
            x2: e.visualCol,
            y2: e.visualRow,
            progress: 0,
            speed: 4.8,
            color: '#fef08a',
            glow: '#f59e0b',
            size: 7,
            kind: 'sun',
          });
          this.applyDamage(caster, e, caster.atk * 2.0 * sp, true, true);
        }
        if (caster.def.ultimateType === 'AMATERASU_DAWN_NOVA') {
          for (const a of allies.slice(0, 2)) this.healUnit(a, 180 * sp, true);
        }
        break;
      }

      case 'RA_SOLAR_BEAM': {
        caster.shield += Math.round(280 * sp);
        const lineEnemies = [...enemies]
          .sort((a, b) => Math.abs(a.col - primaryTarget.col) - Math.abs(b.col - primaryTarget.col))
          .slice(0, 3);
        for (const e of lineEnemies) {
          this.lightningArcs.push({
            c1: caster.visualCol,
            r1: caster.visualRow,
            c2: e.visualCol,
            r2: e.visualRow,
            color: '#fde047',
            life: 0.45,
            maxLife: 0.45,
          });
          this.applyDamage(caster, e, caster.atk * 3.0 * sp, true, true);
        }
        break;
      }

      case 'GATOTKACA_IRON_METEOR':
      case 'WUKONG_CUDGEL_TEMPEST': {
        caster.jumpHeight = 42;
        caster.shield += Math.round(220 * sp);
        this.shockwaves.push({
          col: caster.visualCol,
          row: caster.visualRow,
          maxRadiusTiles: 2.0,
          color: '#fbbf24',
          life: 0.55,
          maxLife: 0.55,
        });
        for (const e of enemies) {
          if (this.gridDistance(caster.col, caster.row, e.col, e.row) <= 2) {
            e.stunTimer = Math.max(e.stunTimer, 1.2);
            this.applyDamage(caster, e, caster.atk * 2.35 * sp, false, true);
          }
        }
        break;
      }

      case 'NYI_RORO_TIDAL_WAVE': {
        const waveTargets = [...enemies].slice(0, 3);
        for (const e of waveTargets) {
          this.projectiles.push({
            x1: caster.visualCol,
            y1: caster.visualRow,
            x2: e.visualCol,
            y2: e.visualRow,
            progress: 0,
            speed: 3.2,
            color: '#34d399',
            glow: '#059669',
            size: 11,
            kind: 'wave',
          });
          e.slowTimer = 3.0;
          this.applyDamage(caster, e, caster.atk * 2.35 * sp, true, false);
        }
        break;
      }

      case 'ANUBIS_SOUL_SIPHON':
      case 'FENRIR_FERAL_REND':
      case 'ARES_BLOOD_CLEAVE': {
        const dealt = this.applyDamage(caster, primaryTarget, caster.atk * 2.55 * sp, true, true);
        this.healUnit(caster, Math.max(120, dealt * 0.42), true);
        this.shockwaves.push({
          col: primaryTarget.visualCol,
          row: primaryTarget.visualRow,
          maxRadiusTiles: 1.4,
          color: '#a855f7',
          life: 0.4,
          maxLife: 0.4,
        });
        break;
      }

      case 'LOKI_SHADOW_AMBUSH':
      case 'HERMES_PHANTOM_FLURRY':
      case 'HANOMAN_GARUDA_LEAP': {
        const weakest = [...enemies].sort((a, b) => a.hp - b.hp)[0] ?? primaryTarget;
        this.applyDamage(caster, weakest, caster.atk * 2.75 * sp, false, true);
        this.spawnBurst(weakest.visualCol, weakest.visualRow, '#c084fc', 14);
        break;
      }

      case 'SOBEK_RIVER_JAW': {
        caster.shield += Math.round(240 * sp);
        this.applyDamage(caster, primaryTarget, caster.atk * 2.15 * sp, false, false);
        break;
      }

      case 'HORUS_SKY_DIVE': {
        const farthest = [...enemies].sort(
          (a, b) =>
            this.gridDistance(caster.col, caster.row, b.col, b.row) -
            this.gridDistance(caster.col, caster.row, a.col, a.row)
        )[0] ?? primaryTarget;
        this.projectiles.push({
          x1: caster.visualCol,
          y1: caster.visualRow,
          x2: farthest.visualCol,
          y2: farthest.visualRow,
          progress: 0,
          speed: 5.2,
          color: '#facc15',
          glow: '#38bdf8',
          size: 9,
          kind: 'spear',
        });
        this.applyDamage(caster, farthest, caster.atk * 2.6 * sp, true, true);
        break;
      }

      default: {
        this.applyDamage(caster, primaryTarget, caster.atk * 1.9 * sp, false, false);
        break;
      }
    }
  }

  private spawnBurst(col: number, row: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.7 + Math.random() * 1.9;
      this.particles.push({
        col,
        row,
        z: 10 + Math.random() * 12,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 8 + Math.random() * 14,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        size: 2.2 + Math.random() * 2.5,
        color,
      });
    }
  }

  private spawnFloatingText(
    col: number,
    row: number,
    text: string,
    color: string,
    isCrit: boolean
  ): void {
    this.floatingTexts.push({
      col,
      row,
      z: 36,
      text,
      color,
      isCrit,
      life: isCrit ? 0.95 : 0.75,
      maxLife: isCrit ? 0.95 : 0.75,
    });
  }
}
