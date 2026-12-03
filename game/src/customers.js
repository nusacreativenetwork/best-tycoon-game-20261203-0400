// The crowd: visitors walk in through the gate, pick a stall, queue, buy
// and leave — happy with a bag, or angry when the queue is long or the
// shelves are bare. Each sale sends a coin flying to the money strip.

import {
  PATIENCE_SECONDS, PRICE_LEVELS, WALK_SPEED,
} from './config.js';
import {
  buildingDef, expectedVisitors, gatePosition, priceLevel,
  sellPrice, serveSeconds,
} from './state.js';

const CUSTOMER_COLOURS = [
  '#e74c3c', '#3498db', '#2ecc71', '#f39c12', '#9b59b6',
  '#1abc9c', '#e67e22', '#fd79a8', '#6c5ce7', '#00b894',
];
const MAX_CROWD = 26;

/** The front of a stall, where its queue stands. */
export function stallFront(market, slotIndex) {
  const slot = market.slots[slotIndex];
  return { x: slot.x + slot.w / 2, y: slot.y + slot.h + 16 };
}

/** A selling stall's pull on one customer: appeal, price and queue length. */
function stallWeight(market, slotIndex) {
  const slot = market.slots[slotIndex];
  const stall = slot.building;
  if (!stall || stall.defId === 'panggung' || stall.stock <= 0) return 0;
  const def = buildingDef(stall.defId);
  const pricePull = priceLevel(stall.priceId).demand;
  const queuePenalty = 1 / (1 + stall.queue.length * 0.45);
  return def.appeal * stall.level * pricePull * queuePenalty;
}

/** Pick a stall to visit, or -1 when nothing is worth visiting. */
function pickStall(market) {
  let total = 0;
  const weights = market.slots.map((_, i) => {
    const w = stallWeight(market, i);
    total += w;
    return w;
  });
  if (total <= 0) return -1;
  let roll = market.rng.next() * total;
  for (let i = 0; i < weights.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return i;
  }
  return weights.length - 1;
}

/** A stall of the stage kind, if the market has one. */
function stageSlot(market) {
  return market.slots.findIndex((s) => s.building && s.building.defId === 'panggung');
}

/** A new visitor at the gate, with a colour and a plan. */
function spawnCustomer(market) {
  const gate = gatePosition();
  const customer = {
    x: gate.x + (market.rng.next() - 0.5) * 160,
    y: gate.y,
    waypoints: [],
    state: 'walk',
    stallIndex: -1,
    wait: 0,
    watch: 0,
    colour: CUSTOMER_COLOURS[market.rng.int(0, CUSTOMER_COLOURS.length - 1)],
    speed: WALK_SPEED * (0.85 + market.rng.next() * 0.3),
    bob: market.rng.next() * Math.PI * 2,
    bought: false,
    angry: false,
    thought: null,
  };
  // A quarter of the crowd stops at the stage first: the music pulls them
  // in, and from there they drift to a selling stall.
  const stage = stageSlot(market);
  if (stage >= 0 && market.rng.next() < 0.3) {
    customer.stallIndex = stage;
    customer.watch = 3 + market.rng.next() * 3;
  } else {
    customer.stallIndex = pickStall(market);
  }
  if (customer.stallIndex < 0) {
    // Nothing to buy: wander to a random stall front, look, leave.
    customer.stallIndex = market.rng.int(0, market.slots.length - 1);
    customer.state = 'browse';
  }
  const front = stallFront(market, customer.stallIndex);
  customer.waypoints = [
    { x: front.x, y: 742 },
    { x: front.x, y: front.y },
  ];
  market.customers.push(customer);
  market.visitorsToday += 1;
  market.totalVisitors += 1;
}

/** Send a gold coin flying from a stall to the money strip. */
export function spawnCoin(market, x, y, value) {
  market.coins.push({
    x, y,
    tx: 330 + market.rng.next() * 40,
    ty: 34,
    t: 0,
    value,
  });
}

/** One customer step: walk, queue, buy, or storm off. */
function updateCustomer(market, customer, dt) {
  customer.bob += dt * 9;
  if (customer.state === 'walk' || customer.state === 'leave') {
    const target = customer.waypoints[0];
    if (!target) {
      if (customer.state === 'leave') return false;
      return true;
    }
    const dx = target.x - customer.x;
    const dy = target.y - customer.y;
    const dist = Math.hypot(dx, dy);
    const step = customer.speed * dt;
    if (dist <= step) {
      customer.x = target.x;
      customer.y = target.y;
      customer.waypoints.shift();
      if (customer.waypoints.length === 0) {
        if (customer.state === 'walk') arriveAtStall(market, customer);
        else return false;
      }
    } else {
      customer.x += (dx / dist) * step;
      customer.y += (dy / dist) * step;
    }
    return true;
  }
  if (customer.state === 'browse') {
    customer.wait += dt;
    if (customer.wait > 2.5) {
      customer.angry = true;
      leaveMarket(market, customer);
    }
    return true;
  }
  if (customer.state === 'queue') {
    const stall = market.slots[customer.stallIndex].building;
    if (!stall) {
      leaveMarket(market, customer);
      return true;
    }
    customer.wait += dt;
    const patience = PATIENCE_SECONDS + stall.staff * 4;
    if (customer.wait > patience) {
      stall.queue = stall.queue.filter((c) => c !== customer);
      customer.angry = true;
      customer.thought = 'Antrean lama!';
      market.angry += 1;
      leaveMarket(market, customer);
    }
    return true;
  }
  if (customer.state === 'watch') {
    customer.watch -= dt;
    if (customer.watch <= 0) {
      customer.stallIndex = pickStall(market);
      if (customer.stallIndex < 0) {
        leaveMarket(market, customer);
      } else {
        const front = stallFront(market, customer.stallIndex);
        customer.waypoints = [{ x: front.x, y: front.y }];
        customer.state = 'walk';
      }
    }
    return true;
  }
  if (customer.state === 'buying') {
    return true;
  }
  return true;
}

/** A customer reached a stall front: join its queue, or watch the stage. */
function arriveAtStall(market, customer) {
  const slot = market.slots[customer.stallIndex];
  if (!slot || !slot.building) {
    leaveMarket(market, customer);
    return;
  }
  const stall = slot.building;
  if (stall.defId === 'panggung') {
    customer.state = 'watch';
    return;
  }
  if (stall.stock <= 0) {
    customer.angry = true;
    customer.thought = 'Stok habis!';
    market.angry += 1;
    leaveMarket(market, customer);
    return;
  }
  stall.queue.push(customer);
  customer.state = 'queue';
  customer.wait = 0;
  // Queue spots fan out behind the stall front.
  const index = stall.queue.indexOf(customer);
  const front = stallFront(market, customer.stallIndex);
  customer.x = front.x + (index % 2 === 0 ? -14 : 14) * Math.ceil(index / 2);
  customer.y = front.y + Math.floor(index / 2) * 24;
}

/** Walk out through the gate and disappear. */
function leaveMarket(market, customer) {
  const gate = gatePosition();
  customer.state = 'leave';
  customer.waypoints = [
    { x: customer.x, y: 742 },
    { x: gate.x, y: gate.y },
  ];
}

/** After the front of a queue leaves, the rest step forward to the stall. */
function repositionQueue(market, slotIndex) {
  const stall = market.slots[slotIndex].building;
  if (!stall) return;
  const front = stallFront(market, slotIndex);
  stall.queue.forEach((customer, index) => {
    customer.x = front.x + (index % 2 === 0 ? -14 : 14) * Math.ceil(index / 2);
    customer.y = front.y + Math.floor(index / 2) * 24;
  });
}

/** Serve the front of each stall's queue when its timer runs out. */
function serveQueues(market, dt) {
  for (let i = 0; i < market.slots.length; i += 1) {
    const stall = market.slots[i].building;
    if (!stall || stall.defId === 'panggung') continue;
    if (stall.queue.length === 0) {
      stall.serving = 0;
      continue;
    }
    stall.serving -= dt;
    if (stall.serving > 0) continue;
    const customer = stall.queue[0];
    if (stall.stock <= 0) {
      stall.queue.shift();
      repositionQueue(market, i);
      customer.angry = true;
      customer.thought = 'Stok habis!';
      market.angry += 1;
      leaveMarket(market, customer);
      stall.serving = 0;
      continue;
    }
    // One sale: stock down, money up, a coin flies to the strip.
    stall.queue.shift();
    repositionQueue(market, i);
    stall.stock -= 1;
    const price = sellPrice(stall);
    market.money += price;
    market.incomeToday += price;
    market.soldToday += 1;
    market.sold += 1;
    stall.earned += price;
    stall.sold += 1;
    market.happy += 1;
    const front = stallFront(market, i);
    spawnCoin(market, front.x, front.y - 20, price);
    customer.bought = true;
    customer.thought = `Rp ${price}`;
    leaveMarket(market, customer);
    stall.serving = serveSeconds(stall);
  }
}

/** Spawn, walk and serve the whole crowd for one frame. */
export function updateCustomers(market, dt) {
  const expected = expectedVisitors(market);
  const phaseDemand = [0.7, 1.35, 0.55][market.phaseIndex];
  const rate = (expected / 48) * phaseDemand;
  market.spawnTimer += dt * rate;
  while (market.spawnTimer >= 1 && market.customers.length < MAX_CROWD) {
    market.spawnTimer -= 1;
    market.spawnedToday += 1;
    spawnCustomer(market);
  }
  serveQueues(market, dt);
  market.customers = market.customers.filter((c) => updateCustomer(market, c, dt));
}

/** Fly the coins to the money strip; fade the thought bubbles. */
export function updateCoins(market, dt) {
  for (const coin of market.coins) coin.t += dt * 1.6;
  market.coins = market.coins.filter((c) => c.t < 1);
  for (const customer of market.customers) {
    if (customer.thought && customer.state === 'leave') customer.thought = null;
  }
}

/** Price level ids, for the renderer's price buttons. */
export function priceLevels() {
  return PRICE_LEVELS;
}
