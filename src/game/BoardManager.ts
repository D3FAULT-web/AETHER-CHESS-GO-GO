import { ItemId, StarUpEvent } from './types.ts';
import { Unit } from './Unit.ts';

export const BOARD_COLS = 8;
export const BOARD_ROWS = 6;
export const PLAYER_ROWS = [3, 4, 5]; // bottom 3 rows belong to player
export const ENEMY_ROWS = [0, 1, 2]; // top 3 rows belong to enemy
export const BENCH_SIZE = 8;

interface SavedSlot {
  uid: string;
  col: number;
  row: number;
}

export class BoardManager {
  // grid[row][col] -> Unit or null
  public grid: (Unit | null)[][] = [];
  public bench: (Unit | null)[] = new Array(BENCH_SIZE).fill(null);
  private savedFormation: SavedSlot[] = [];

  constructor() {
    this.clearGrid();
  }

  public clearGrid(): void {
    this.grid = Array.from({ length: BOARD_ROWS }, () =>
      new Array<Unit | null>(BOARD_COLS).fill(null)
    );
  }

  public resetAll(): void {
    this.clearGrid();
    this.bench = new Array(BENCH_SIZE).fill(null);
    this.savedFormation = [];
  }

  public getPlayerBoardUnits(): Unit[] {
    const list: Unit[] = [];
    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        const u = this.grid[r][c];
        if (u && u.team === 'player') list.push(u);
      }
    }
    return list;
  }

  public getAllOwnedPlayerUnits(): Unit[] {
    const benchUnits = this.bench.filter((u): u is Unit => u !== null);
    return [...this.getPlayerBoardUnits(), ...benchUnits];
  }

  public countOwnedCopies(heroId: string): number {
    return this.getAllOwnedPlayerUnits().filter((u) => u.def.id === heroId).length;
  }

  public getFreeBenchIndex(): number {
    return this.bench.findIndex((slot) => slot === null);
  }

  public getFreePlayerBoardCell(): { col: number; row: number } | null {
    // Prefer middle front or center back
    const colOrder = [3, 4, 2, 5, 1, 6, 0, 7];
    for (const r of [4, 3, 5]) {
      for (const c of colOrder) {
        if (!this.grid[r][c]) return { col: c, row: r };
      }
    }
    return null;
  }

  public placeUnitOnBoard(unit: Unit, col: number, row: number): void {
    if (row < 0 || row >= BOARD_ROWS || col < 0 || col >= BOARD_COLS) return;
    unit.col = col;
    unit.row = row;
    unit.benchIndex = -1;
    unit.visualCol = col;
    unit.visualRow = row;
    this.grid[row][col] = unit;
  }

  public placeUnitOnBench(unit: Unit, index: number): boolean {
    if (index < 0 || index >= BENCH_SIZE) return false;
    if (this.bench[index] !== null) return false;
    unit.benchIndex = index;
    unit.col = -1;
    unit.row = -1;
    this.bench[index] = unit;
    return true;
  }

  public addPurchasedHero(
    heroId: string,
    boardLimit: number,
    allowTwinDestiny: boolean,
    autoDeployIfSpace: boolean = true
  ): {
    unit: Unit | null;
    starUps: StarUpEvent[];
    error?: string;
  } {
    // Even if bench is full, check if buying this hero immediately triggers a 1-star Star-Up
    const existing1Stars = this.getAllOwnedPlayerUnits().filter(
      (u) => u.def.id === heroId && u.star === 1
    );
    const freeBench = this.getFreeBenchIndex();
    const canAutoDeploy =
      autoDeployIfSpace && this.getPlayerBoardUnits().length < boardLimit;
    const freeBoard = canAutoDeploy ? this.getFreePlayerBoardCell() : null;

    if (freeBench === -1 && !freeBoard && existing1Stars.length < 2) {
      return { unit: null, starUps: [], error: 'Bangku & Papan penuh!' };
    }

    const unit = new Unit(heroId, 1, 'player');
    if (freeBench !== -1) {
      this.placeUnitOnBench(unit, freeBench);
    } else if (freeBoard) {
      this.placeUnitOnBoard(unit, freeBoard.col, freeBoard.row);
    } else {
      // Temp place on bench only for instant merge (guaranteed >=2 existing)
      unit.benchIndex = -1;
    }

    const starUps = this.checkAndProcessStarUps(heroId, unit, allowTwinDestiny);

    // Auto-deploy if player still has free board capacity and this unit sits on bench
    if (
      autoDeployIfSpace &&
      this.getPlayerBoardUnits().length < boardLimit &&
      unit.benchIndex >= 0 &&
      this.bench[unit.benchIndex] === unit
    ) {
      const cell = this.getFreePlayerBoardCell();
      if (cell) {
        this.bench[unit.benchIndex] = null;
        this.placeUnitOnBoard(unit, cell.col, cell.row);
      }
    }

    return { unit, starUps };
  }

  public checkAndProcessStarUps(
    heroId: string,
    newlyAddedUnit: Unit | null,
    allowTwinDestiny: boolean
  ): StarUpEvent[] {
    const events: StarUpEvent[] = [];
    let merged = true;

    while (merged) {
      merged = false;
      for (const targetStar of [1, 2] as const) {
        const owned = this.getAllOwnedPlayerUnits().filter(
          (u) => u.def.id === heroId && u.star === targetStar
        );
        const candidates =
          newlyAddedUnit &&
          newlyAddedUnit.def.id === heroId &&
          newlyAddedUnit.star === targetStar &&
          !owned.includes(newlyAddedUnit)
            ? [...owned, newlyAddedUnit]
            : owned;

        if (candidates.length >= 3) {
          // Prefer keeping a unit already on the board, highest item count second
          const sorted = [...candidates].sort((a, b) => {
            const aBoard = a.col >= 0 ? 1 : 0;
            const bBoard = b.col >= 0 ? 1 : 0;
            if (bBoard !== aBoard) return bBoard - aBoard;
            return b.items.length - a.items.length;
          });

          const survivor = sorted[0];
          const consumed = sorted.slice(1, 3);

          // Gather items (up to 3) from consumed units onto survivor
          const overflowItems: ItemId[] = [];
          for (const cUnit of consumed) {
            for (const itemId of cUnit.items) {
              if (survivor.items.length < 3) {
                survivor.items.push(itemId);
              } else {
                overflowItems.push(itemId);
              }
            }
            this.removeUnitReference(cUnit);
          }
          // Note: overflowItems if ever >3 stay ignored safely or returned if tracked outside

          const newStar = (targetStar + 1) as 2 | 3;
          survivor.star = newStar;
          survivor.starUpGlow = 1.6;
          survivor.recomputeBaseStats();

          // If survivor wasn't placed anywhere yet (bought with full bench), place on bench
          if (survivor.col < 0 && survivor.benchIndex < 0) {
            const fb = this.getFreeBenchIndex();
            if (fb >= 0) this.placeUnitOnBench(survivor, fb);
          }

          let twinSpawned = false;
          if (allowTwinDestiny && newStar === 2) {
            const fb = this.getFreeBenchIndex();
            if (fb >= 0) {
              const twin = new Unit(heroId, 1, 'player');
              this.placeUnitOnBench(twin, fb);
              twinSpawned = true;
            }
          }

          events.push({
            heroId,
            heroName: survivor.def.name,
            newStar,
            col: survivor.col,
            row: survivor.row,
            benchIdx: survivor.benchIndex,
            twinSpawned,
          });
          merged = true;
          break;
        }
      }
    }

    return events;
  }

  public removeUnitReference(unit: Unit): void {
    if (unit.col >= 0 && unit.row >= 0 && this.grid[unit.row]?.[unit.col] === unit) {
      this.grid[unit.row][unit.col] = null;
    }
    if (unit.benchIndex >= 0 && this.bench[unit.benchIndex] === unit) {
      this.bench[unit.benchIndex] = null;
    }
  }

  public moveUnitToBoard(
    unit: Unit,
    targetCol: number,
    targetRow: number,
    boardLimit: number
  ): { ok: boolean; reason?: string } {
    if (!PLAYER_ROWS.includes(targetRow) || targetCol < 0 || targetCol >= BOARD_COLS) {
      return { ok: false, reason: 'Hanya bisa ditaruh di 3 baris area Pemain.' };
    }

    const occupant = this.grid[targetRow][targetCol];
    if (occupant === unit) return { ok: true };

    const isFromBench = unit.benchIndex >= 0;
    const isFromBoard = unit.col >= 0 && unit.row >= 0;

    // If moving from bench to an empty board tile, enforce board capacity
    if (isFromBench && !occupant && this.getPlayerBoardUnits().length >= boardLimit) {
      return {
        ok: false,
        reason: `Kapasitas papan penuh (${boardLimit} Hero). Naikkan Level Commander!`,
      };
    }

    const origCol = unit.col;
    const origRow = unit.row;
    const origBench = unit.benchIndex;

    if (isFromBoard) {
      this.grid[origRow][origCol] = null;
    } else if (isFromBench) {
      this.bench[origBench] = null;
    }

    // Place unit onto target cell
    this.placeUnitOnBoard(unit, targetCol, targetRow);

    // Swap occupant back to origin if there was one
    if (occupant) {
      if (isFromBoard) {
        this.placeUnitOnBoard(occupant, origCol, origRow);
      } else if (isFromBench) {
        this.placeUnitOnBench(occupant, origBench);
      }
    }

    return { ok: true };
  }

  public moveUnitToBench(unit: Unit, targetBenchIndex: number): boolean {
    if (targetBenchIndex < 0 || targetBenchIndex >= BENCH_SIZE) return false;
    const occupant = this.bench[targetBenchIndex];
    if (occupant === unit) return true;

    const origCol = unit.col;
    const origRow = unit.row;
    const origBench = unit.benchIndex;
    const isFromBoard = origCol >= 0 && origRow >= 0;
    const isFromBench = origBench >= 0;

    if (isFromBoard) {
      this.grid[origRow][origCol] = null;
    } else if (isFromBench) {
      this.bench[origBench] = null;
    }

    this.bench[targetBenchIndex] = unit;
    unit.benchIndex = targetBenchIndex;
    unit.col = -1;
    unit.row = -1;

    if (occupant) {
      if (isFromBoard) {
        this.placeUnitOnBoard(occupant, origCol, origRow);
      } else if (isFromBench) {
        this.bench[origBench] = occupant;
        occupant.benchIndex = origBench;
        occupant.col = -1;
        occupant.row = -1;
      }
    }

    return true;
  }

  public sellUnit(unit: Unit): { goldEarned: number; returnedItems: ItemId[] } {
    this.removeUnitReference(unit);
    return {
      goldEarned: unit.getSellValue(),
      returnedItems: [...unit.items],
    };
  }

  public equipItemToUnit(unit: Unit, itemId: ItemId): boolean {
    if (unit.team !== 'player') return false;
    return unit.equipItem(itemId);
  }

  public snapshotPlayerFormation(): void {
    this.savedFormation = this.getPlayerBoardUnits().map((u) => ({
      uid: u.uid,
      col: u.col,
      row: u.row,
    }));
  }

  public restorePlayerFormation(): void {
    const allUnits: Unit[] = [];
    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        const u = this.grid[r][c];
        if (u && u.team === 'player') {
          allUnits.push(u);
        }
        this.grid[r][c] = null;
      }
    }

    for (const saved of this.savedFormation) {
      const match = allUnits.find((u) => u.uid === saved.uid);
      if (match) {
        match.resetForPrep();
        this.placeUnitOnBoard(match, saved.col, saved.row);
      }
    }

    // Any newly auto-deployed unit not in snapshot gets placed safely
    for (const u of allUnits) {
      if (u.col < 0 || this.grid[u.row]?.[u.col] !== u) {
        const cell = this.getFreePlayerBoardCell();
        u.resetForPrep();
        if (cell) {
          this.placeUnitOnBoard(u, cell.col, cell.row);
        }
      }
    }

    for (const b of this.bench) {
      if (b) b.resetForPrep();
    }
  }
}
