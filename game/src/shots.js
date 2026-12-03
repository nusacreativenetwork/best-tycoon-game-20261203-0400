// The screenshot scenes behind ?shot=start|play|customers|end. Each one
// plays the real rules forward from a fresh market — building stalls,
// restocking shelves, hiring staff, serving real customers day after day —
// so the frame is what a real run looks like and the same seed always gives
// the same frame.

import { DAY_SECONDS } from './config.js';
import { createRandom } from './random.js';
import {
  buildStall, buildingDef, createMarket, endDay, hireStaff, restockStall,
  say, upgradeStall,
} from './state.js';
import { updateCoins, updateCustomers } from './customers.js';
import { advanceClock } from './state.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** The order the staged market builds in, as money allows — the stage
 * comes last, once the market can afford a crowd-puller that sells nothing. */
const BUILD_PLAN = [
  'sate', 'gorengan', 'es', 'mainan', 'gorengan', 'sate',
  'es', 'mainan', 'gorengan', 'sate', 'es', 'panggung',
];
const STEP = 0.1;

/** Build the next planned stall on the first empty plot, keeping a reserve
 * for restocking so a new stall never starves the old ones. */
function autoBuild(market, planIndex) {
  if (planIndex >= BUILD_PLAN.length) return planIndex;
  const def = buildingDef(BUILD_PLAN[planIndex]);
  const reserve = def.id === 'panggung' ? 4000 : 600;
  if (market.money < def.cost + reserve) return planIndex;
  const empty = market.slots.findIndex((s) => !s.building);
  if (empty < 0) return planIndex;
  buildStall(market, empty, def.id);
  return planIndex + 1;
}

/** Total staff on the payroll, across all stalls. */
function staffTotal(market) {
  let total = 0;
  for (const slot of market.slots) {
    if (slot.building) total += slot.building.staff;
  }
  return total;
}

/** One second of autopilot: restock low shelves, hire help where queues
 * form, level up the busiest stall — all only while the purse allows. */
function autopilot(market, plan) {
  for (let i = 0; i < market.slots.length; i += 1) {
    const stall = market.slots[i].building;
    if (!stall) continue;
    if (stall.stockMax > 0 && stall.stock < stall.stockMax * 0.5) {
      restockStall(market, i);
    }
  }
  plan.index = autoBuild(market, plan.index);
  if (market.money > 1500 && staffTotal(market) < 3) {
    for (let i = 0; i < market.slots.length; i += 1) {
      const stall = market.slots[i].building;
      if (stall && stall.defId !== 'panggung' && stall.staff === 0 && stall.queue.length >= 2) {
        hireStaff(market, i);
        break;
      }
    }
  }
  if (market.money > 3000 && market.day > 7) {
    for (let i = 0; i < market.slots.length; i += 1) {
      const stall = market.slots[i].building;
      if (stall && stall.level === 1 && stall.defId !== 'panggung' && stall.sold > 60) {
        upgradeStall(market, i);
        break;
      }
    }
  }
}

/**
 * Play the real game forward until the market reaches `targetDay` at
 * `targetTime` seconds into that day, with the autopilot running the stalls.
 */
function playForward(targetDay, targetTime) {
  const rng = createRandom(1);
  const market = createMarket(rng);
  const plan = { index: 0 };
  let decisionTimer = 0;
  while (!market.runOver) {
    if (market.day === targetDay && market.dayTime >= targetTime) break;
    if (market.day > targetDay) break;
    const dayEnded = advanceClock(market, STEP);
    updateCustomers(market, STEP);
    updateCoins(market, STEP);
    decisionTimer += STEP;
    if (decisionTimer >= 1) {
      decisionTimer = 0;
      autopilot(market, plan);
    }
    if (dayEnded) {
      endDay(market);
      market.dayOver = false;
      market.daySummary = null;
    }
  }
  return market;
}

/**
 * Set the market to the named scene (start, play, customers or end; any
 * other name is start) and return what the renderer needs to paint it.
 */
export function stageShot(name) {
  if (name === 'play') {
    const market = playForward(9, 26);
    market.selectedBuild = 'panggung';
    const empty = market.slots.findIndex((s) => !s.building);
    market.selectedSlot = empty >= 0 ? empty : -1;
    return {
      market,
      screen: SCREEN_PLAY,
      best: 0,
      pointer: { x: 142, y: 610 },
    };
  }
  if (name === 'customers') {
    const market = playForward(14, 24);
    // Open the stall panel on a busy stall, so the staff and price
    // controls show beside the crowd.
    let picked = market.slots.findIndex((s) => s.building && s.building.defId === 'mainan');
    if (picked < 0) picked = market.slots.findIndex((s) => s.building);
    market.selectedSlot = picked;
    market.selectedBuild = 'es';
    const slot = market.slots[picked];
    return {
      market,
      screen: SCREEN_PLAY,
      best: 0,
      pointer: slot ? { x: slot.x + 98, y: slot.y + 60 } : { x: 640, y: 400 },
    };
  }
  if (name === 'end') {
    const market = playForward(30, DAY_SECONDS);
    if (!market.runOver) {
      // The last day's clock ran out inside playForward's loop.
      endDay(market);
    }
    const best = Math.max(1000, market.money);
    say(market, 'Laporan akhir: 30 hari berdagang selesai.');
    return {
      market,
      screen: SCREEN_OVER,
      best,
      pointer: { x: 760, y: 614 },
    };
  }
  // Title: a young market on its first evening, a few stalls trading.
  const market = playForward(1, 9);
  return {
    market,
    screen: SCREEN_TITLE,
    best: 2450,
    pointer: { x: 768, y: 420 },
  };
}
