// The market itself: money, stalls, staff, stock, the daily ledger and the
// rules that turn a crowd into profit. Every action a player can take lives
// here, and every one returns the message the ticker shows, or null when the
// action was free and quiet.

import {
  BASE_VISITORS, BUILDINGS, DAY_SECONDS, DEMOLISH_REFUND, EVENTS, GATE,
  isWeekend, PHASES, PRICE_LEVELS, RANKS, RUN_DAYS, SLOTS, STAFF_HIRE_COST,
  STAFF_MAX, STAFF_WAGE, START_MONEY, UPGRADE_COST, UPGRADE_SERVE,
  UPGRADE_STOCK, VISITORS_PER_APPEAL, WEATHERS,
} from './config.js';

export function buildingDef(id) {
  return BUILDINGS.find((b) => b.id === id);
}

export function priceLevel(id) {
  return PRICE_LEVELS.find((p) => p.id === id);
}

/** A fresh market on the morning of day 1, stalls empty, purse full. */
export function createMarket(rng) {
  const market = {
    rng,
    money: START_MONEY,
    day: 1,
    dayTime: 0,
    phaseIndex: 0,
    weather: WEATHERS[0],
    event: EVENTS[3],
    slots: SLOTS.map((s) => ({ ...s, building: null })),
    customers: [],
    coins: [],
    ledger: [],
    messages: [],
    selectedSlot: -1,
    selectedBuild: 'sate',
    showLedger: false,
    showHelp: false,
    dayOver: false,
    runOver: false,
    bankrupt: false,
    visitorsToday: 0,
    incomeToday: 0,
    restockToday: 0,
    soldToday: 0,
    totalIncome: 0,
    totalUpkeep: 0,
    totalWages: 0,
    totalRestock: 0,
    totalVisitors: 0,
    happy: 0,
    angry: 0,
    sold: 0,
    spawnedToday: 0,
    spawnTimer: 0,
    daySummary: null,
  };
  rollMorning(market);
  say(market, 'Selamat datang di Pasar Malam! Bangun lapak pertamamu.');
  return market;
}

/** Add a line to the ticker, keeping the last few. */
export function say(market, message) {
  market.messages.push(message);
  if (market.messages.length > 4) market.messages.shift();
}

/** The stall on a slot, or null when the plot is empty. */
export function stallAt(market, slotIndex) {
  const slot = market.slots[slotIndex];
  return slot ? slot.building : null;
}

/** Total appeal: every stall's pull, the stage lifting its neighbours. */
export function marketAppeal(market) {
  let appeal = 0;
  let stages = 0;
  for (const slot of market.slots) {
    if (!slot.building) continue;
    if (slot.building.defId === 'panggung') stages += 1;
    else appeal += buildingDef(slot.building.defId).appeal * slot.building.level;
  }
  return appeal + stages * 1.6;
}

/** Visitors expected today, before the hour-by-hour phases bend it. */
export function expectedVisitors(market) {
  const weekend = isWeekend(market.day) ? 1.45 : 1.0;
  const base = BASE_VISITORS + marketAppeal(market) * VISITORS_PER_APPEAL;
  return Math.round(base * weekend * market.weather.demand * market.event.demand);
}

/** The demand multiplier right now: weather, event, weekend and phase. */
export function demandNow(market) {
  const weekend = isWeekend(market.day) ? 1.45 : 1.0;
  return market.weather.demand * market.event.demand * weekend
    * PHASES[market.phaseIndex].demand;
}

/** Total portions on the shelves across all stalls. */
export function totalStock(market) {
  let stock = 0;
  for (const slot of market.slots) {
    if (slot.building && slot.building.stockMax > 0) stock += slot.building.stock;
  }
  return stock;
}

/** Roll the morning's weather and any special night, for the new day. */
export function rollMorning(market) {
  const roll = market.rng.next();
  market.weather = roll < 0.45 ? WEATHERS[0]
    : roll < 0.65 ? WEATHERS[1]
    : roll < 0.85 ? WEATHERS[3]
    : WEATHERS[2];
  const eventRoll = market.rng.next();
  market.event = eventRoll < 0.14 ? EVENTS[0]
    : eventRoll < 0.26 ? EVENTS[2]
    : eventRoll < 0.36 ? EVENTS[1]
    : EVENTS[3];
  market.phaseIndex = 0;
  market.dayTime = 0;
  market.visitorsToday = 0;
  market.incomeToday = 0;
  market.restockToday = 0;
  market.soldToday = 0;
  market.spawnedToday = 0;
  market.spawnTimer = 0;
  if (market.event.note) say(market, market.event.note);
  say(market, `Hari ${market.day}: ${market.weather.name}, ${market.event.name || 'malam biasa'}.`);
}

/** Advance the day clock; returns true the moment the day ends. */
export function advanceClock(market, dt) {
  market.dayTime += dt;
  let phase = 0;
  let elapsed = market.dayTime;
  for (let i = 0; i < PHASES.length; i += 1) {
    if (elapsed < PHASES[i].seconds) { phase = i; break; }
    elapsed -= PHASES[i].seconds;
    phase = i;
  }
  market.phaseIndex = phase;
  return market.dayTime >= DAY_SECONDS;
}

/** Build a stall on an empty plot, paying its cost. */
export function buildStall(market, slotIndex, buildingId) {
  const slot = market.slots[slotIndex];
  const def = buildingDef(buildingId);
  if (!slot || slot.building) return 'Plot itu sudah terisi.';
  if (!def) return null;
  if (market.money < def.cost) return 'Uang tidak cukup untuk lapak itu.';
  market.money -= def.cost;
  slot.building = {
    defId: def.id,
    level: 1,
    stock: def.stockMax,
    stockMax: def.stockMax,
    priceId: 'normal',
    staff: 0,
    serving: 0,
    queue: [],
    earned: 0,
    sold: 0,
  };
  market.selectedSlot = slotIndex;
  return `${def.name} berdiri! Stok ${def.stockMax} porsi siap dijual.`;
}

/** Raise a stall a level: faster service, more stock. */
export function upgradeStall(market, slotIndex) {
  const stall = stallAt(market, slotIndex);
  if (!stall) return null;
  if (stall.level >= 3) return 'Lapak sudah level tertinggi.';
  const cost = UPGRADE_COST[stall.level];
  if (market.money < cost) return 'Uang tidak cukup untuk naik level.';
  const def = buildingDef(stall.defId);
  market.money -= cost;
  stall.level += 1;
  stall.stockMax = Math.round(def.stockMax * UPGRADE_STOCK[stall.level - 1]);
  stall.stock = stall.stockMax;
  return `${def.name} naik ke level ${stall.level}! Pelayanan lebih cepat.`;
}

/** Hire a worker for a stall: queues move faster, patience lasts longer. */
export function hireStaff(market, slotIndex) {
  const stall = stallAt(market, slotIndex);
  if (!stall) return null;
  if (stall.defId === 'panggung') return 'Panggung tidak butuh karyawan.';
  if (stall.staff >= STAFF_MAX) return 'Lapak ini sudah penuh karyawan.';
  if (market.money < STAFF_HIRE_COST) return 'Uang tidak cukup merekrut.';
  market.money -= STAFF_HIRE_COST;
  stall.staff += 1;
  return `Karyawan baru di ${buildingDef(stall.defId).name} (gaji Rp ${STAFF_WAGE}/hari).`;
}

/** Set a stall's price level: cheap crowds or dear margins. */
export function setPriceLevel(market, slotIndex, priceId) {
  const stall = stallAt(market, slotIndex);
  if (!stall || !priceLevel(priceId)) return null;
  stall.priceId = priceId;
  const def = buildingDef(stall.defId);
  return `${def.name}: harga ${priceLevel(priceId).name.toLowerCase()}.`;
}

/** Refill a stall's shelves, paying per portion — or as many portions as
 * the purse allows, so a lean day never leaves a stall empty for good. */
export function restockStall(market, slotIndex) {
  const stall = stallAt(market, slotIndex);
  if (!stall) return null;
  const def = buildingDef(stall.defId);
  if (def.stockMax === 0) return 'Panggung tidak menjual barang.';
  const missing = stall.stockMax - stall.stock;
  if (missing <= 0) return 'Stok masih penuh.';
  const fullCost = missing * def.stockCost;
  const affordable = Math.floor(market.money / def.stockCost);
  if (affordable <= 0) return 'Uang tidak cukup untuk restok.';
  const portions = Math.min(missing, affordable);
  const cost = portions * def.stockCost;
  market.money -= cost;
  market.restockToday += cost;
  stall.stock += portions;
  return portions === missing
    ? `Restok ${def.name}: ${portions} porsi (Rp ${cost}).`
    : `Restok sebagian ${def.name}: ${portions} porsi (Rp ${cost}).`;
}

/** Tear a stall down and take back half its build cost. */
export function demolishStall(market, slotIndex) {
  const stall = stallAt(market, slotIndex);
  if (!stall) return null;
  const def = buildingDef(stall.defId);
  const refund = Math.round(def.cost * DEMOLISH_REFUND);
  market.money += refund;
  market.slots[slotIndex].building = null;
  market.selectedSlot = -1;
  return `${def.name} dibongkar, kembali Rp ${refund}.`;
}

/** Serve time for a stall: upgrades and staff both speed it up. */
export function serveSeconds(stall) {
  const def = buildingDef(stall.defId);
  const staffFactor = 1 - stall.staff * 0.22;
  return def.serveSeconds * UPGRADE_SERVE[stall.level - 1] * staffFactor;
}

/** The price one portion sells for at a stall's price level. */
export function sellPrice(stall) {
  const def = buildingDef(stall.defId);
  return Math.round(def.price * priceLevel(stall.priceId).mult);
}

/**
 * Close the day: pay upkeep, wages and restocking, write the ledger row,
 * and open the next morning — or the final profit screen when the run is
 * done. Sales already entered the purse when they happened; only the costs
 * leave it here, so the books stay honest.
 */
export function endDay(market) {
  let upkeep = 0;
  let wages = 0;
  for (const slot of market.slots) {
    if (!slot.building) continue;
    const def = buildingDef(slot.building.defId);
    upkeep += def.upkeep * slot.building.level;
    wages += slot.building.staff * STAFF_WAGE;
  }
  const income = market.incomeToday;
  const restock = market.restockToday;
  const costs = upkeep + wages + restock;
  const profit = income - costs;
  market.money -= costs;
  market.totalIncome += income;
  market.totalUpkeep += upkeep;
  market.totalWages += wages;
  market.totalRestock += restock;
  const row = {
    day: market.day,
    income,
    upkeep,
    wages,
    restock,
    profit,
    visitors: market.visitorsToday,
  };
  market.ledger.push(row);
  market.customers = [];
  market.coins = [];
  market.daySummary = row;
  market.dayOver = true;
  if (market.money < 0 && market.slots.every((s) => !s.building)) {
    market.bankrupt = true;
    market.runOver = true;
    say(market, 'Bangkrut! Pasar tutup sebelum waktunya.');
    return row;
  }
  if (market.day >= RUN_DAYS) {
    market.runOver = true;
    say(market, '30 hari berlalu — laporan akhir siap!');
    return row;
  }
  market.day += 1;
  rollMorning(market);
  return row;
}

/** The rank title the final profit screen shows for closing money. */
export function rankFor(money) {
  return RANKS.find((r) => money >= r.min) ?? RANKS[RANKS.length - 1];
}

/** Gate position, for customers walking in and out. */
export function gatePosition() {
  return { x: GATE.x, y: GATE.y };
}
