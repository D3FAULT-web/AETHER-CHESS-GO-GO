import { BENCH_SIZE, BOARD_COLS, BOARD_ROWS, PLAYER_ROWS } from './BoardManager.ts';
import {
  CombatEngine,
  FloatingTextVFX,
  LightningArcVFX,
  ParticleVFX,
  ProjectileVFX,
  ShockwaveRingVFX,
  SkillBannerVFX,
} from './CombatEngine.ts';
import { ITEM_BY_ID } from './ItemData.ts';
import { GamePhase, HeroDef, HeroVisualMotif, ItemDef } from './types.ts';
import { Unit } from './Unit.ts';

export interface BoardGeometry {
  width: number;
  height: number;
  topY: number;
  bottomY: number;
  topWidth: number;
  bottomWidth: number;
  centerX: number;
  benchY: number;
  benchSlotW: number;
  benchSlotH: number;
  benchGap: number;
  benchStartX: number;
}

export interface DragRenderPayload {
  kind: 'unit' | 'item';
  unit?: Unit;
  item?: ItemDef;
  pointerX: number;
  pointerY: number;
  hoverCell: { col: number; row: number } | null;
  hoverBench: number | null;
  hoverUnit: Unit | null;
}

export class Board25DRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private staticCanvas: HTMLCanvasElement;
  private staticCtx: CanvasRenderingContext2D;
  private staticDirty: boolean = true;
  private lastStaticKey: string = '';
  private geo!: BoardGeometry;
  private time: number = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D Canvas context unavailable');
    this.ctx = ctx;

    this.staticCanvas = document.createElement('canvas');
    const sCtx = this.staticCanvas.getContext('2d', { alpha: false });
    if (!sCtx) throw new Error('2D offscreen context unavailable');
    this.staticCtx = sCtx;

    this.resize(canvas.clientWidth || 1280, canvas.clientHeight || 720);
  }

  public resize(cssW: number, cssH: number): void {
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const w = Math.max(640, cssW);
    const h = Math.max(420, cssH);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.staticCanvas.width = this.canvas.width;
    this.staticCanvas.height = this.canvas.height;
    this.staticCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.staticDirty = true;

    // Reserve left synergy strip (~210px), right commanders (~200px), top bar (~66px), bottom shop (~156px)
    const availW = Math.max(440, w - 450);
    const availH = Math.max(240, h - 250);

    const bottomWidth = Math.min(availW * 0.96, availH * 2.15);
    const topWidth = bottomWidth * 0.77;
    const boardHeight = Math.min(availH * 0.76, bottomWidth * 0.48);

    const topY = Math.max(76, (h - 156 - boardHeight - 62) * 0.44 + 54);
    const bottomY = topY + boardHeight;
    const centerX = w * 0.5;

    const benchSlotW = Math.min(68, (bottomWidth * 0.92) / BENCH_SIZE - 8);
    const benchSlotH = Math.min(54, benchSlotW * 0.78);
    const benchGap = 8;
    const totalBenchW = BENCH_SIZE * benchSlotW + (BENCH_SIZE - 1) * benchGap;

    this.geo = {
      width: w,
      height: h,
      topY,
      bottomY,
      topWidth,
      bottomWidth,
      centerX,
      benchY: bottomY + 18,
      benchSlotW,
      benchSlotH,
      benchGap,
      benchStartX: centerX - totalBenchW * 0.5,
    };
  }

  public getGeometry(): BoardGeometry {
    return this.geo;
  }

  /**
   * Projects fractional grid coordinates (col: 0..8, row: 0..6) to screen px.
   * Row 0 is top (enemy back), row 6 is bottom edge (player back).
   */
  public project(col: number, row: number): { x: number; y: number; scale: number } {
    const t = row / BOARD_ROWS; // 0 = far/top, 1 = near/bottom
    const perspT = Math.pow(t, 1.07);
    const y = this.geo.topY + (this.geo.bottomY - this.geo.topY) * perspT;
    const rowWidth =
      this.geo.topWidth + (this.geo.bottomWidth - this.geo.topWidth) * perspT;
    const leftX = this.geo.centerX - rowWidth * 0.5;
    const x = leftX + (col / BOARD_COLS) * rowWidth;
    const scale = 0.81 + 0.22 * perspT;
    return { x, y, scale };
  }

  public getTileCenter(col: number, row: number): { x: number; y: number; scale: number } {
    return this.project(col + 0.5, row + 0.52);
  }

  public getBenchSlotRect(index: number): { x: number; y: number; w: number; h: number } {
    return {
      x: this.geo.benchStartX + index * (this.geo.benchSlotW + this.geo.benchGap),
      y: this.geo.benchY,
      w: this.geo.benchSlotW,
      h: this.geo.benchSlotH,
    };
  }

  public hitTestBoard(screenX: number, screenY: number): { col: number; row: number } | null {
    if (screenY < this.geo.topY || screenY > this.geo.bottomY) return null;
    const normY = (screenY - this.geo.topY) / (this.geo.bottomY - this.geo.topY);
    const linearT = Math.pow(Math.max(0, Math.min(1, normY)), 1 / 1.07);
    const row = Math.floor(linearT * BOARD_ROWS);
    if (row < 0 || row >= BOARD_ROWS) return null;

    const rowWidth =
      this.geo.topWidth + (this.geo.bottomWidth - this.geo.topWidth) * normY;
    const leftX = this.geo.centerX - rowWidth * 0.5;
    const normX = (screenX - leftX) / rowWidth;
    if (normX < 0 || normX >= 1) return null;
    const col = Math.floor(normX * BOARD_COLS);
    return { col, row };
  }

  public hitTestBench(screenX: number, screenY: number): number | null {
    for (let i = 0; i < BENCH_SIZE; i++) {
      const r = this.getBenchSlotRect(i);
      if (
        screenX >= r.x &&
        screenX <= r.x + r.w &&
        screenY >= r.y &&
        screenY <= r.y + r.h
      ) {
        return i;
      }
    }
    return null;
  }

  public render(
    dt: number,
    phase: GamePhase,
    boardGrid: (Unit | null)[][],
    bench: (Unit | null)[],
    combat: CombatEngine,
    hoverCell: { col: number; row: number } | null,
    hoverBench: number | null,
    drag: DragRenderPayload | null
  ): void {
    this.time += dt;
    const ctx = this.ctx;
    const { width, height } = this.geo;

    // 1-2. Blit cached Background + 2.5D Board pedestal (rebuild only when hover/drag/phase changes)
    const staticKey = `${phase}|${hoverCell?.col ?? -1},${hoverCell?.row ?? -1}|${drag?.kind ?? ''}`;
    if (this.staticDirty || staticKey !== this.lastStaticKey) {
      this.drawBackground(this.staticCtx, width, height);
      this.drawBoard25D(this.staticCtx, phase, hoverCell, drag);
      this.lastStaticKey = staticKey;
      this.staticDirty = false;
    }

    ctx.drawImage(this.staticCanvas, 0, 0, width, height);

    // Subtle ambient floating motes
    ctx.save();
    ctx.translate(this.geo.centerX, (this.geo.topY + this.geo.bottomY) * 0.5);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
    for (let i = 0; i < 16; i++) {
      const ang = i * 1.7 + this.time * 0.12;
      const rx = Math.sin(ang * 0.7 + i) * (width * 0.42);
      const ry = Math.cos(ang * 0.5 + i * 2) * (height * 0.34);
      const sz = 1.3 + (i % 3) * 0.6;
      ctx.beginPath();
      ctx.arc(rx, ry, sz, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 3. 8 Bench Stone Pedestals under player side
    this.drawBenchSlots(ctx, bench, hoverBench, drag);

    // 4. Collect units to render (combat units during COMBAT_PHASE/ROUND_END, else board units)
    const activeUnits: Unit[] = [];
    if (phase === 'COMBAT_PHASE' || phase === 'ROUND_END') {
      for (const u of combat.units) {
        if (u.deathProgress < 1) activeUnits.push(u);
      }
    } else {
      for (let r = 0; r < BOARD_ROWS; r++) {
        for (let c = 0; c < BOARD_COLS; c++) {
          const u = boardGrid[r][c];
          if (u && drag?.unit !== u) activeUnits.push(u);
        }
      }
    }

    // Painter's depth sort by visualRow so front units cleanly overlap back units
    activeUnits.sort((a, b) => a.visualRow - b.visualRow);

    for (const u of activeUnits) {
      const p = this.project(
        u.visualCol + 0.5 + u.lungeX,
        u.visualRow + 0.54 + u.lungeY
      );
      const isItemDropTarget = Boolean(
        drag?.kind === 'item' && drag.hoverUnit === u && u.team === 'player'
      );
      this.drawUnitOnBoard(ctx, u, p.x, p.y, p.scale, isItemDropTarget);
    }

    // 5. Combat VFX layers
    if (phase === 'COMBAT_PHASE' || phase === 'ROUND_END') {
      this.drawShockwaves(ctx, combat.shockwaves);
      this.drawProjectiles(ctx, combat.projectiles);
      this.drawLightningArcs(ctx, combat.lightningArcs);
      this.drawParticles(ctx, combat.particles);
      this.drawFloatingTexts(ctx, combat.floatingTexts);
      this.drawSkillBanners(ctx, combat.skillBanners);
    }

    // 6. Drag ghost (Unit or Item)
    if (drag) {
      this.drawDragGhost(ctx, drag);
    }
  }

  private drawBackground(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number
  ): void {
    const bgGrad = ctx.createRadialGradient(
      w * 0.5,
      h * 0.36,
      40,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.78
    );
    bgGrad.addColorStop(0, '#1c2841');
    bgGrad.addColorStop(0.5, '#0f172a');
    bgGrad.addColorStop(1, '#060913');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle mythic golden celestial rings behind arena
    ctx.save();
    ctx.translate(this.geo.centerX, (this.geo.topY + this.geo.bottomY) * 0.5);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.06)';
    ctx.lineWidth = 1.5;
    for (const rad of [210, 310, 420]) {
      ctx.beginPath();
      ctx.ellipse(0, 0, rad * 1.35, rad * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawBoard25D(
    ctx: CanvasRenderingContext2D,
    phase: GamePhase,
    hoverCell: { col: number; row: number } | null,
    drag: DragRenderPayload | null
  ): void {
    const tl = this.project(0, 0);
    const tr = this.project(BOARD_COLS, 0);
    const br = this.project(BOARD_COLS, BOARD_ROWS);
    const bl = this.project(0, BOARD_ROWS);

    // Drop shadow beneath sculpted 2.5D stone slab
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.ellipse(
      this.geo.centerX,
      this.geo.bottomY + 14,
      this.geo.bottomWidth * 0.53,
      26,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Extruded stone + gold front slab thickness (gives unmistakable 2.5D depth)
    const slabDepth = 18;
    const slabGrad = ctx.createLinearGradient(0, bl.y, 0, bl.y + slabDepth);
    slabGrad.addColorStop(0, '#47361e');
    slabGrad.addColorStop(0.25, '#8a6424');
    slabGrad.addColorStop(1, '#1c150c');
    ctx.fillStyle = slabGrad;
    ctx.beginPath();
    ctx.moveTo(bl.x - 10, bl.y);
    ctx.lineTo(br.x + 10, br.y);
    ctx.lineTo(br.x + 6, br.y + slabDepth);
    ctx.lineTo(bl.x - 6, bl.y + slabDepth);
    ctx.closePath();
    ctx.fill();

    // Outer beveled marble-gold frame around board
    ctx.fillStyle = '#1e2436';
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tl.x - 8, tl.y - 6);
    ctx.lineTo(tr.x + 8, tr.y - 6);
    ctx.lineTo(br.x + 10, br.y + 2);
    ctx.lineTo(bl.x - 10, bl.y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Individual 8x6 chess tiles
    const isDraggingUnit = drag?.kind === 'unit';
    for (let r = 0; r < BOARD_ROWS; r++) {
      const isPlayerTile = PLAYER_ROWS.includes(r);
      for (let c = 0; c < BOARD_COLS; c++) {
        const p0 = this.project(c, r);
        const p1 = this.project(c + 1, r);
        const p2 = this.project(c + 1, r + 1);
        const p3 = this.project(c, r + 1);

        const isDark = (r + c) % 2 === 1;
        let fill = isPlayerTile
          ? isDark
            ? '#192942'
            : '#223656'
          : isDark
            ? '#241c35'
            : '#2f2445';

        const isHovered = hoverCell?.col === c && hoverCell?.row === r;
        if (isDraggingUnit && isPlayerTile) {
          fill = isDark ? '#1e3a5f' : '#264b78';
        }
        if (isHovered) {
          fill = isPlayerTile ? '#2b5d8f' : '#4a2b5e';
        }

        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        ctx.fill();

        // Subtle inner bevel line
        ctx.strokeStyle =
          isHovered && (isPlayerTile || phase === 'PREP_PHASE')
            ? 'rgba(250, 204, 21, 0.85)'
            : 'rgba(148, 163, 184, 0.18)';
        ctx.lineWidth = isHovered ? 2 : 1;
        ctx.stroke();

        // Valid placement highlight ring while dragging a unit
        if (isDraggingUnit && isPlayerTile && isHovered) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
          ctx.fill();
        }
      }
    }

    // Glowing golden dividing line between Enemy Territory (rows 0-2) & Player Territory (rows 3-5)
    const midL = this.project(0, 3);
    const midR = this.project(BOARD_COLS, 3);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(midL.x, midL.y);
    ctx.lineTo(midR.x, midR.y);
    ctx.stroke();

    ctx.restore();
  }

  private drawBenchSlots(
    ctx: CanvasRenderingContext2D,
    bench: (Unit | null)[],
    hoverBench: number | null,
    drag: DragRenderPayload | null
  ): void {
    for (let i = 0; i < BENCH_SIZE; i++) {
      const r = this.getBenchSlotRect(i);
      const isHovered = hoverBench === i;
      const unit = bench[i];
      const isDropTarget = Boolean(
        drag?.kind === 'item' && unit && drag.hoverUnit === unit
      );

      ctx.save();
      // Stone pedestal depth
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(r.x, r.y + 4, r.w, r.h, 8);
      ctx.fill();

      ctx.fillStyle = isHovered || isDropTarget ? '#253959' : '#162238';
      ctx.strokeStyle =
        isHovered || isDropTarget
          ? '#fbbf24'
          : unit
            ? 'rgba(217, 119, 6, 0.55)'
            : 'rgba(100, 116, 139, 0.35)';
      ctx.lineWidth = isHovered || isDropTarget ? 2 : 1.25;
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      ctx.stroke();

      // Slot index subtle watermark when empty
      if (!unit || drag?.unit === unit) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.26)';
        ctx.font = '700 10px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`B${i + 1}`, r.x + r.w / 2, r.y + r.h / 2 + 4);
      } else {
        this.drawUnitOnBoard(
          ctx,
          unit,
          r.x + r.w / 2,
          r.y + r.h * 0.72,
          0.74,
          isDropTarget,
          true
        );
      }
      ctx.restore();
    }
  }

  private drawUnitOnBoard(
    ctx: CanvasRenderingContext2D,
    unit: Unit,
    x: number,
    y: number,
    boardScale: number,
    isItemDropTarget: boolean = false,
    compactBench: boolean = false
  ): void {
    ctx.save();
    const alpha = unit.deathProgress > 0 ? Math.max(0, 1 - unit.deathProgress) : 1;
    ctx.globalAlpha = alpha;

    const starScale = unit.getStarScale();
    const totalScale = boardScale * starScale;
    const drawY = y - unit.jumpHeight - unit.deathProgress * 12;

    // 1. Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(x, y + 3, 21 * totalScale, 8.5 * totalScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Team & Star Pedestal Ring
    const teamRingColor =
      unit.team === 'player' ? '#38bdf8' : '#ef4444';
    ctx.strokeStyle = isItemDropTarget
      ? '#4ade80'
      : unit.star === 3
        ? '#facc15'
        : unit.star === 2
          ? '#cbd5e1'
          : teamRingColor;
    ctx.lineWidth = unit.star >= 2 || isItemDropTarget ? 2.6 : 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 20 * totalScale, 8 * totalScale, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Blazing Star-3 golden aura glow
    if (unit.star === 3 || unit.starUpGlow > 0) {
      if (unit.starUpGlow > 0) unit.starUpGlow = Math.max(0, unit.starUpGlow - 0.02);
      const pulse = 0.25 + 0.14 * Math.sin(this.time * 5);
      ctx.fillStyle = `rgba(250, 204, 21, ${pulse})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 27 * totalScale, 12 * totalScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Layered Mythological Character Vector Sprite
    const idleBob = unit.isAlive() ? Math.sin(this.time * 3.2 + unit.col) * 1.4 : 0;
    ctx.save();
    ctx.translate(x, drawY + idleBob);
    if (unit.deathProgress > 0) {
      ctx.rotate(unit.deathProgress * 0.9 * (unit.team === 'player' ? -1 : 1));
    }
    const radius = 24 * totalScale;
    drawMythicHeroFigure(ctx, unit.def, radius, unit.hitFlash > 0.2, unit.castFlash > 0.1);
    ctx.restore();

    // 4. Stun / Slow indicator above head
    if (unit.stunTimer > 0 && unit.isAlive()) {
      ctx.fillStyle = '#fde047';
      ctx.font = '800 10px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('STUN', x, drawY - 38 * totalScale);
    }

    // 5. Overhead Compact HP / Shield / Mana Bar & Stars
    if (unit.isAlive()) {
      const barW = (compactBench ? 38 : 44) * Math.min(1.25, totalScale);
      const barH = compactBench ? 5 : 6;
      const barX = x - barW / 2;
      const barY = drawY - (compactBench ? 29 : 36) * totalScale;

      // Star badges above bar
      if (!unit.def.isCreep) {
        const starText = '★'.repeat(unit.star);
        ctx.font = `700 ${compactBench ? 9 : 11}px Outfit, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle =
          unit.star === 3 ? '#facc15' : unit.star === 2 ? '#e2e8f0' : '#cd7f32';
        ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
        ctx.lineWidth = 2.5;
        ctx.strokeText(starText, x, barY - 3);
        ctx.fillText(starText, x, barY - 3);
      }

      // HP Bar background
      ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
      ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + (compactBench ? 2 : 5));

      const hpRatio = Math.max(0, Math.min(1, unit.hp / unit.maxHp));
      ctx.fillStyle = unit.team === 'player' ? '#22c55e' : '#ef4444';
      ctx.fillRect(barX, barY, barW * hpRatio, barH);

      // Shield overlay
      if (unit.shield > 0) {
        const shieldRatio = Math.min(1, unit.shield / unit.maxHp);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(barX, barY, barW * shieldRatio, 2.5);
      }

      // Mana bar (board only)
      if (!compactBench) {
        const manaRatio = Math.max(0, Math.min(1, unit.mana / unit.manaMax));
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(barX, barY + barH + 0.5, barW * manaRatio, 2.5);
      }

      // Equipped Item Relic Dots right next to HP bar
      if (unit.items.length > 0) {
        unit.items.forEach((itemId, idx) => {
          const item = ITEM_BY_ID[itemId];
          if (!item) return;
          const ix = barX + idx * 8 + 4;
          const iy = barY + barH + (compactBench ? 5 : 7.5);
          ctx.fillStyle = item.color;
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(ix, iy, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      }
    }

    ctx.restore();
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, list: ProjectileVFX[]): void {
    for (const p of list) {
      const cx = p.x1 + (p.x2 - p.x1) * p.progress;
      const cy = p.y1 + (p.y2 - p.y1) * p.progress;
      const arcZ = Math.sin(p.progress * Math.PI) * 18;
      const pos = this.project(cx + 0.5, cy + 0.45);
      const sx = pos.x;
      const sy = pos.y - 16 - arcZ;

      ctx.save();
      ctx.shadowColor = p.glow;
      ctx.shadowBlur = 12;
      ctx.fillStyle = p.color;

      if (p.kind === 'arrow' || p.kind === 'spear') {
        const p2 = this.project(p.x2 + 0.5, p.y2 + 0.45);
        const p1 = this.project(p.x1 + 0.5, p.y1 + 0.45);
        const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        ctx.translate(sx, sy);
        ctx.rotate(ang);
        ctx.fillRect(-p.size * 1.4, -2, p.size * 2.8, 4);
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawLightningArcs(ctx: CanvasRenderingContext2D, list: LightningArcVFX[]): void {
    for (const arc of list) {
      const p1 = this.project(arc.c1 + 0.5, arc.r1 + 0.45);
      const p2 = this.project(arc.c2 + 0.5, arc.r2 + 0.45);
      const alpha = Math.max(0, arc.life / arc.maxLife);

      ctx.save();
      ctx.strokeStyle = arc.color;
      ctx.globalAlpha = alpha;
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y - 18);
      for (let s = 1; s <= 4; s++) {
        const t = s / 5;
        const jx = (Math.random() - 0.5) * 22;
        const jy = (Math.random() - 0.5) * 14;
        ctx.lineTo(
          p1.x + (p2.x - p1.x) * t + jx,
          p1.y - 18 + (p2.y - p1.y) * t + jy
        );
      }
      ctx.lineTo(p2.x, p2.y - 14);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawShockwaves(ctx: CanvasRenderingContext2D, list: ShockwaveRingVFX[]): void {
    for (const sw of list) {
      const prog = 1 - sw.life / sw.maxLife;
      const p = this.project(sw.col + 0.5, sw.row + 0.52);
      const rad = (0.3 + prog * sw.maxRadiusTiles) * 44 * p.scale;

      ctx.save();
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = Math.max(0, (1 - prog) * 0.85);
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rad, rad * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, list: ParticleVFX[]): void {
    for (const pt of list) {
      const p = this.project(pt.col + 0.5, pt.row + 0.5);
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y - pt.z, pt.size * p.scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, list: FloatingTextVFX[]): void {
    for (const ft of list) {
      const p = this.project(ft.col + 0.5, ft.row + 0.5);
      ctx.save();
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.font = ft.isCrit
        ? '800 16px Outfit, sans-serif'
        : '700 13px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.92)';
      ctx.lineWidth = 3.5;
      ctx.strokeText(ft.text, p.x, p.y - ft.z);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, p.x, p.y - ft.z);
      ctx.restore();
    }
  }

  private drawSkillBanners(ctx: CanvasRenderingContext2D, list: SkillBannerVFX[]): void {
    const active = list[list.length - 1];
    if (!active) return;

    const alpha = Math.min(1, active.life * 2);
    const slide = Math.min(1, (active.maxLife - active.life) * 5);
    const bx = this.geo.centerX;
    const by = this.geo.topY - 18 + (1 - slide) * -10;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = active.color;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(bx - 160, by - 16, 320, 30, 6);
    ctx.fill();
    ctx.stroke();

    ctx.font = '800 12px Cinzel, Outfit, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = active.color;
    ctx.fillText(
      `${active.heroName.toUpperCase()} — ${active.skillName.toUpperCase()}!`,
      bx,
      by + 3
    );
    ctx.restore();
  }

  private drawDragGhost(ctx: CanvasRenderingContext2D, drag: DragRenderPayload): void {
    ctx.save();
    if (drag.kind === 'unit' && drag.unit) {
      ctx.globalAlpha = 0.92;
      ctx.translate(drag.pointerX, drag.pointerY - 8);
      drawMythicHeroFigure(ctx, drag.unit.def, 26 * drag.unit.getStarScale(), false, true);
    } else if (drag.kind === 'item' && drag.item) {
      ctx.translate(drag.pointerX, drag.pointerY);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = drag.item.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = drag.item.color;
      ctx.font = '800 10px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(drag.item.name.slice(0, 6).toUpperCase(), 0, 4);
    }
    ctx.restore();
  }
}

/**
 * Draws a distinct, layered mythological figure (NOT flat dots) for any HeroDef.
 * Coordinates centered at (0, 0) where y=0 is ground/waist base.
 */
export function drawMythicHeroFigure(
  ctx: CanvasRenderingContext2D,
  def: HeroDef,
  radius: number,
  hitFlash: boolean,
  castFlash: boolean
): void {
  const s = radius / 24;
  const pal = def.palette;
  const motif: HeroVisualMotif = def.motif;

  ctx.save();
  ctx.scale(s, s);

  if (castFlash) {
    ctx.shadowColor = pal.accent;
    ctx.shadowBlur = 16;
  }

  // Back Cape / Wings layer
  if (
    motif === 'hermes' ||
    motif === 'freya' ||
    motif === 'horus' ||
    motif === 'isis' ||
    motif === 'gatotkaca'
  ) {
    ctx.fillStyle = motif === 'freya' || motif === 'isis' ? '#fef3c7' : pal.accent;
    ctx.beginPath();
    ctx.moveTo(-4, -18);
    ctx.quadraticCurveTo(-24, -30, -20, -10);
    ctx.lineTo(-4, -12);
    ctx.moveTo(4, -18);
    ctx.quadraticCurveTo(24, -30, 20, -10);
    ctx.lineTo(4, -12);
    ctx.fill();
  } else if (motif === 'amaterasu' || motif === 'ra') {
    // Solar halo wheel behind shoulders
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -22, 16, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cloak / Torso silhouette
  ctx.fillStyle = hitFlash ? '#ffffff' : pal.secondary;
  ctx.beginPath();
  ctx.moveTo(-13, 0);
  ctx.lineTo(-10, -20);
  ctx.lineTo(10, -20);
  ctx.lineTo(13, 0);
  ctx.closePath();
  ctx.fill();

  // Chest Armor / Sash
  ctx.fillStyle = hitFlash ? '#ffffff' : pal.primary;
  ctx.beginPath();
  ctx.moveTo(-10, -2);
  ctx.lineTo(-11, -19);
  ctx.lineTo(0, -22);
  ctx.lineTo(11, -19);
  ctx.lineTo(10, -2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Shoulder pauldrons
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.arc(-11, -18, 4.5, 0, Math.PI * 2);
  ctx.arc(11, -18, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Head / Mythic Visage
  ctx.fillStyle = hitFlash ? '#ffffff' : pal.skin;
  if (motif === 'anubis' || motif === 'fenrir' || motif === 'sobek' || motif === 'creep_hydra') {
    // Beast snout / Jackal ears / Crocodile jaw
    ctx.beginPath();
    ctx.arc(0, -26, 7.5, 0, Math.PI * 2);
    ctx.fill();

    if (motif === 'anubis' || motif === 'fenrir') {
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.moveTo(-6, -30);
      ctx.lineTo(-9, -42);
      ctx.lineTo(-2, -32);
      ctx.moveTo(6, -30);
      ctx.lineTo(9, -42);
      ctx.lineTo(2, -32);
      ctx.fill();
    }
    // Glowing beast eyes
    ctx.fillStyle = pal.accent;
    ctx.fillRect(-4, -27, 2.5, 2);
    ctx.fillRect(1.5, -27, 2.5, 2);
  } else {
    ctx.beginPath();
    ctx.arc(0, -26, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.7)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Eyes
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-3.2, -26.8, 1.8, 1.8);
    ctx.fillRect(1.4, -26.8, 1.8, 1.8);
  }

  // Signature Crowns / Helmets / Hair
  ctx.fillStyle = pal.accent;
  switch (motif) {
    case 'zeus':
      // Spiked thunder crown & white beard
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(-5, -22);
      ctx.lineTo(0, -14);
      ctx.lineTo(5, -22);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(-7, -32);
      ctx.lineTo(-4, -39);
      ctx.lineTo(0, -34);
      ctx.lineTo(4, -39);
      ctx.lineTo(7, -32);
      ctx.fill();
      break;
    case 'athena':
    case 'ares':
      // Plumed Spartan helm
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.arc(0, -30, 8, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = motif === 'ares' ? '#ef4444' : '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(0, -38, 3, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'medusa':
      // Coiled serpent crown
      ctx.strokeStyle = '#a3e635';
      ctx.lineWidth = 2.2;
      for (const ang of [-0.9, -0.3, 0.3, 0.9]) {
        ctx.beginPath();
        ctx.moveTo(ang * 7, -31);
        ctx.quadraticCurveTo(ang * 14, -38, ang * 11, -41);
        ctx.stroke();
      }
      break;
    case 'thor':
    case 'odin':
      // Winged / Horned Nordic helm
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(-7, -30);
      ctx.quadraticCurveTo(-13, -38, -8, -41);
      ctx.lineTo(-4, -32);
      ctx.moveTo(7, -30);
      ctx.quadraticCurveTo(13, -38, 8, -41);
      ctx.lineTo(4, -32);
      ctx.fill();
      break;
    case 'gatotkaca':
      // Wayang Javanese curved crown + chest star
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(-7, -31);
      ctx.lineTo(0, -41);
      ctx.lineTo(7, -31);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -11, 3.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'nyiroro':
      // Emerald Siger crown
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-8, -31);
      ctx.lineTo(-5, -39);
      ctx.lineTo(0, -35);
      ctx.lineTo(5, -39);
      ctx.lineTo(8, -31);
      ctx.fill();
      break;
    case 'wukong':
    case 'hanoman':
      // Golden headband & plume
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-7, -30);
      ctx.lineTo(7, -30);
      ctx.stroke();
      if (motif === 'wukong') {
        ctx.strokeStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(-2, -32);
        ctx.quadraticCurveTo(-12, -43, -15, -36);
        ctx.moveTo(2, -32);
        ctx.quadraticCurveTo(12, -43, 15, -36);
        ctx.stroke();
      }
      break;
    case 'ra':
    case 'horus':
      // Sun disk crown
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, -38, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    default:
      // Classic mythic diadem
      ctx.fillStyle = pal.accent;
      ctx.fillRect(-6, -33, 12, 3);
      break;
  }

  // Signature Weapon silhouette (right hand / left hand)
  ctx.save();
  if (motif === 'thor') {
    // Mjolnir Hammer
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(14, -8);
    ctx.lineTo(17, -23);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(11, -28, 12, 7);
  } else if (motif === 'zeus') {
    // Jagged Thunder Bolt
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(15, -29);
    ctx.lineTo(11, -18);
    ctx.lineTo(16, -18);
    ctx.lineTo(12, -7);
    ctx.stroke();
  } else if (motif === 'athena') {
    // Round Aegis Shield + Spear
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-13, -13, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(14, -2);
    ctx.lineTo(14, -33);
    ctx.stroke();
  } else if (motif === 'apollo' || motif === 'medusa' || motif === 'horus' || motif === 'amaterasu') {
    // Golden Bow
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(12, -16, 10, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
  } else if (motif === 'wukong' || motif === 'odin' || motif === 'ra' || motif === 'isis') {
    // Long Staff / Gungnir Spear
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(14, 1);
    ctx.lineTo(16, -34);
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(16, -35, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Curved Blade / Kris
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(13, -8);
    ctx.quadraticCurveTo(19, -18, 15, -28);
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}
