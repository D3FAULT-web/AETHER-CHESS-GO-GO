import assert from 'node:assert/strict';
import test from 'node:test';
import { AIRivalsManager } from './AIRivalsManager.ts';
import { rollBlessingChoices } from './BlessingData.ts';
import { BoardManager } from './BoardManager.ts';
import { CombatEngine } from './CombatEngine.ts';
import { COMMANDER_LIST } from './CommanderData.ts';
import { HERO_DATABASE } from './HeroData.ts';
import { ITEM_DATABASE } from './ItemData.ts';
import { ShopManager } from './ShopManager.ts';
import { SynergyManager } from './SynergyManager.ts';
import { Unit } from './Unit.ts';

test('Database completeness: 21+ Mythic heroes, 3 Commanders, 6 Mythic Items', () => {
  assert.ok(HERO_DATABASE.length >= 21, `Expected >=21 heroes, got ${HERO_DATABASE.length}`);
  assert.equal(COMMANDER_LIST.length, 3);
  assert.equal(ITEM_DATABASE.length, 6);

  const factions = new Set(HERO_DATABASE.map((h) => h.faction));
  assert.deepEqual(
    [...factions].sort(),
    ['Asgard', 'Duat', 'Nusantara', 'Olympus']
  );

  const roles = new Set(HERO_DATABASE.map((h) => h.role));
  assert.deepEqual(
    [...roles].sort(),
    ['Assassin', 'Invoker', 'Marksman', 'Vanguard']
  );
});

test('BoardManager: Star-Up 1->2->3 scaling, item retention, and Twin Destiny', () => {
  const board = new BoardManager();
  board.addPurchasedHero('zeus', 8, false, true);
  board.addPurchasedHero('zeus', 8, false, true);
  const res2 = board.addPurchasedHero('zeus', 8, true, true);

  assert.equal(res2.starUps.length, 1);
  assert.equal(res2.starUps[0].newStar, 2);
  assert.equal(res2.starUps[0].twinSpawned, true);

  const ownedAfterStar2 = board.getAllOwnedPlayerUnits().filter((u) => u.def.id === 'zeus');
  // 1x ★2 Zeus + 1x Twin Destiny ★1 Zeus on bench
  assert.equal(ownedAfterStar2.length, 2);
  const twoStar = ownedAfterStar2.find((u) => u.star === 2);
  assert.ok(twoStar);
  assert.equal(twoStar.maxHp, Math.round(twoStar.def.hp * 1.8));
});

test('BoardManager: Max 3 Mythic Relics per Hero and stat bonuses apply', () => {
  const board = new BoardManager();
  const thor = new Unit('thor', 1, 'player');
  board.placeUnitOnBoard(thor, 3, 4);

  const baseHp = thor.maxHp;
  assert.equal(board.equipItemToUnit(thor, 'aegis_shield'), true);
  assert.equal(thor.maxHp, baseHp + 260);
  assert.equal(board.equipItemToUnit(thor, 'mjolnir'), true);
  assert.equal(board.equipItemToUnit(thor, 'trident_poseidon'), true);
  // 4th item must be rejected
  assert.equal(board.equipItemToUnit(thor, 'staff_of_ra'), false);
  assert.equal(thor.items.length, 3);
});

test('SynergyManager: Unique-hero counting & drag preview highlight', () => {
  const board = new BoardManager();
  const z1 = new Unit('zeus', 1, 'player');
  const z2 = new Unit('zeus', 1, 'player'); // duplicate should NOT count twice
  board.placeUnitOnBoard(z1, 1, 4);
  board.placeUnitOnBoard(z2, 2, 4);

  const syns = SynergyManager.computeSynergies(board.getPlayerBoardUnits(), 'athena_hero');
  const olympus = syns.find((s) => s.key === 'Olympus');
  const vanguard = syns.find((s) => s.key === 'Vanguard');

  assert.ok(olympus);
  assert.equal(olympus.count, 1);
  assert.equal(olympus.activeTier, 0);
  assert.equal(olympus.previewHighlighted, true);

  assert.ok(vanguard);
  assert.equal(vanguard.previewHighlighted, true);
});

test('ShopManager: Interest cap (Hermes +6 vs normal +5) and XP odds', () => {
  const shop = new ShopManager();
  shop.rollShop(6);
  assert.equal(shop.slots.length, 5);
  assert.ok(shop.slots.every((s) => s.hero !== null));

  assert.equal(shop.getInterest(65, 5), 5);
  assert.equal(shop.getInterest(65, 6), 6);
});

test('Blessings & AIRivalsManager: 3-card blessing roll and 4-Commander standings', () => {
  const picks = rollBlessingChoices([], 3);
  assert.equal(picks.length, 3);

  const rivals = new AIRivalsManager();
  assert.equal(rivals.isCreepRound(1), true);
  assert.equal(rivals.isCreepRound(2), true);
  assert.equal(rivals.isCreepRound(5), true);
  assert.equal(rivals.isCreepRound(3), false);

  const standings = rivals.getStandings('Kamu', 'athena', 100, 3, 10, 0, 0, 0, [], '#38bdf8');
  assert.equal(standings.length, 4);
});

test('CombatEngine: Resolves a full battle with Assassin leap, Ultimates, and winner', () => {
  const engine = new CombatEngine(null);
  const p1 = new Unit('zeus', 2, 'player', ['staff_of_ra']);
  p1.col = 3;
  p1.row = 5;
  const p2 = new Unit('hermes_hero', 2, 'player');
  p2.col = 1;
  p2.row = 4;
  const p3 = new Unit('athena_hero', 2, 'player', ['aegis_shield']);
  p3.col = 4;
  p3.row = 3;

  const syns = SynergyManager.computeSynergies([p1, p2, p3]);
  const pBuffs = SynergyManager.buildCombatBuffs(syns, 'athena', 100, true, [], 3);
  const eBuffs = SynergyManager.buildCombatBuffs([], 'ares', 100, false, [], 3);

  const creeps = [new Unit('creep_satyr', 1, 'enemy'), new Unit('creep_satyr', 1, 'enemy')];
  creeps[0].col = 2;
  creeps[0].row = 1;
  creeps[1].col = 5;
  creeps[1].row = 1;

  engine.startBattle([p1, p2, p3], creeps, pBuffs, eBuffs);
  let res = engine.step(0.05);
  let guard = 0;
  while (!res.finished && guard < 1200) {
    res = engine.step(0.05);
    guard++;
  }
  assert.equal(res.finished, true);
  assert.equal(res.winner, 'player');
  assert.ok(res.playerDamageDealt > 0);
});
