// Everything the eye sees: the night-market ground with its string lights,
// the five stall silhouettes, the walking crowd, the coin flights, the one
// strip holding money, day and stock, the build menu, the ledger and the
// title and profit screens. All drawn with canvas primitives — no images.

import {
  BUILDINGS, DAY_SECONDS, PHASES, PRICE_LEVELS, RUN_DAYS, STAFF_WAGE,
  UPGRADE_COST, VIEW_HEIGHT, VIEW_WIDTH, dayName, formatMoney,
} from './config.js';
import {
  buildingDef, priceLevel, rankFor, sellPrice, totalStock,
} from './state.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TOP_H = 76;
const PANEL_X = 952;
const PANEL_W = 312;
const GROUND = { x: 20, y: 92, w: 916, h: 644 };
const TICKER_Y = 744;

/** Build-card rectangles in the right panel, one per stall type. */
function buildCardRect(index) {
  return { x: PANEL_X + 8, y: 128 + index * 86, w: PANEL_W - 16, h: 78 };
}

/** The stall-control panel under the build menu. */
function stallPanelRect() {
  return { x: PANEL_X + 8, y: 566, w: PANEL_W - 16, h: 164 };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, colour, weight, align) {
  ctx.fillStyle = colour;
  ctx.font = `${weight || 'normal'} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function circle(ctx, x, y, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function star(ctx, x, y, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

/** A row of festival string lights across the market ground. */
function drawStringLights(ctx, y, phase) {
  ctx.strokeStyle = '#5b4a8a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(GROUND.x, y);
  ctx.quadraticCurveTo(480, y + 26, GROUND.x + GROUND.w, y);
  ctx.stroke();
  const colours = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#ff9f1c'];
  for (let i = 0; i < 17; i += 1) {
    const t = i / 16;
    const x = GROUND.x + t * GROUND.w;
    const yy = y + Math.sin(t * Math.PI) * 22;
    const glow = 0.75 + 0.25 * Math.sin(phase * 2 + i * 1.7);
    ctx.globalAlpha = glow;
    circle(ctx, x, yy + 8, 4, colours[i % colours.length]);
  }
  ctx.globalAlpha = 1;
}

function drawGround(ctx, market, time) {
  const g = ctx.createLinearGradient(0, GROUND.y, 0, GROUND.y + GROUND.h);
  g.addColorStop(0, '#241b47');
  g.addColorStop(1, '#171233');
  ctx.fillStyle = g;
  roundRect(ctx, GROUND.x, GROUND.y, GROUND.w, GROUND.h, 14);
  ctx.fill();
  // Plaza tiles.
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let x = GROUND.x + 60; x < GROUND.x + GROUND.w; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND.y);
    ctx.lineTo(x, GROUND.y + GROUND.h);
    ctx.stroke();
  }
  for (let y = GROUND.y + 60; y < GROUND.y + GROUND.h; y += 60) {
    ctx.beginPath();
    ctx.moveTo(GROUND.x, y);
    ctx.lineTo(GROUND.x + GROUND.w, y);
    ctx.stroke();
  }
  drawStringLights(ctx, GROUND.y + 8, time);
  // The gate at the bottom, where visitors walk in.
  ctx.fillStyle = '#3d2b63';
  roundRect(ctx, 560, 742, 160, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('▲ GERBANG MASUK ▲', 640, 759);
}

/** One stall, drawn by type: each silhouette is its own shape. */
function drawStall(ctx, market, slot, time) {
  const stall = slot.building;
  const def = buildingDef(stall.defId);
  const cx = slot.x + slot.w / 2;
  const top = slot.y + 14;
  const selected = market.selectedSlot === market.slots.indexOf(slot);
  // Plot shadow and base.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, slot.y + slot.h - 12, 84, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = selected ? '#4a3a7d' : '#2e2456';
  roundRect(ctx, slot.x + 6, slot.y + 6, slot.w - 12, slot.h - 12, 10);
  ctx.fill();
  ctx.strokeStyle = selected ? '#ffd166' : 'rgba(255,255,255,0.14)';
  ctx.lineWidth = selected ? 3 : 1.5;
  ctx.stroke();

  if (stall.defId === 'sate') {
    // Satay cart: wooden box, two wheels, striped umbrella, smoke.
    ctx.fillStyle = '#8b5a2b';
    roundRect(ctx, cx - 58, top + 52, 116, 52, 8);
    ctx.fill();
    ctx.fillStyle = '#a06a35';
    ctx.fillRect(cx - 58, top + 52, 116, 10);
    circle(ctx, cx - 42, top + 112, 13, '#2b2b2b');
    circle(ctx, cx + 42, top + 112, 13, '#2b2b2b');
    circle(ctx, cx - 42, top + 112, 5, '#888');
    circle(ctx, cx + 42, top + 112, 5, '#888');
    // Skewers fanning out of the grill.
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 16, top + 52);
      ctx.lineTo(cx + i * 22, top + 22);
      ctx.stroke();
    }
    // Umbrella.
    ctx.fillStyle = '#e84a6f';
    ctx.beginPath();
    ctx.moveTo(cx - 66, top + 18);
    ctx.quadraticCurveTo(cx, top - 22, cx + 66, top + 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(cx - 22, top + 18);
    ctx.quadraticCurveTo(cx, top - 22, cx + 22, top + 18);
    ctx.closePath();
    ctx.fill();
    // Smoke puffs drifting up.
    ctx.globalAlpha = 0.5 + 0.2 * Math.sin(time * 2);
    circle(ctx, cx - 10 + Math.sin(time) * 4, top - 2 - ((time * 12) % 18), 7, '#cfc8e8');
    circle(ctx, cx + 16, top - 10 - ((time * 9 + 6) % 18), 5, '#cfc8e8');
    ctx.globalAlpha = 1;
  } else if (stall.defId === 'gorengan') {
    // Fried-snack stall: striped awning, counter, frying pan with bubbles.
    for (let i = 0; i < 6; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#f2b705' : '#e84a6f';
      ctx.beginPath();
      ctx.moveTo(cx - 66 + i * 22, top + 6);
      ctx.lineTo(cx - 55 + i * 22, top + 6);
      ctx.lineTo(cx - 50 + i * 22, top + 30);
      ctx.lineTo(cx - 71 + i * 22, top + 30);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#7a4a21';
    roundRect(ctx, cx - 62, top + 66, 124, 46, 8);
    ctx.fill();
    ctx.fillStyle = '#2b2b2b';
    ctx.beginPath();
    ctx.ellipse(cx, top + 58, 40, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2a541';
    ctx.beginPath();
    ctx.ellipse(cx, top + 58, 30, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    circle(ctx, cx - 12, top + 56, 3, '#ffd166');
    circle(ctx, cx + 8, top + 60, 3, '#ffd166');
    circle(ctx, cx + 18, top + 55, 2.5, '#ffd166');
  } else if (stall.defId === 'es') {
    // Iced-tea stall: a tall glass, straw, ice cubes, cool blue sign.
    ctx.fillStyle = '#1d7d99';
    roundRect(ctx, cx - 46, top + 30, 92, 76, 10);
    ctx.fill();
    ctx.fillStyle = '#7fd4e8';
    roundRect(ctx, cx - 38, top + 38, 76, 60, 8);
    ctx.fill();
    ctx.fillStyle = '#2fa8c9';
    ctx.fillRect(cx - 38, top + 66, 76, 32);
    ctx.fillStyle = '#ffffff';
    ctx.save();
    ctx.translate(cx - 14, top + 52);
    ctx.rotate(0.5);
    ctx.fillRect(-7, -7, 14, 14);
    ctx.restore();
    ctx.save();
    ctx.translate(cx + 16, top + 76);
    ctx.rotate(-0.4);
    ctx.fillRect(-7, -7, 14, 14);
    ctx.restore();
    ctx.strokeStyle = '#e84a6f';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx + 24, top + 40);
    ctx.lineTo(cx + 38, top - 2);
    ctx.stroke();
  } else if (stall.defId === 'mainan') {
    // Toy booth: balloons on strings, gift boxes, a star on top.
    const balloonColours = ['#ef476f', '#ffd166', '#06d6a0'];
    for (let i = 0; i < 3; i += 1) {
      const bx = cx - 40 + i * 40;
      const by = top + 18 + (i % 2) * 8;
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(bx, by + 12);
      ctx.lineTo(bx, top + 78);
      ctx.stroke();
      circle(ctx, bx, by, 13, balloonColours[i]);
      circle(ctx, bx - 4, by - 4, 4, 'rgba(255,255,255,0.5)');
    }
    star(ctx, cx, top + 2, 10, '#ffd166');
    ctx.fillStyle = '#9b3fb0';
    roundRect(ctx, cx - 56, top + 78, 112, 38, 8);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(cx - 30, top + 78, 10, 38);
    ctx.fillRect(cx + 20, top + 78, 10, 38);
  } else if (stall.defId === 'panggung') {
    // Music stage: platform, speaker stacks, spotlight cone, notes.
    const sway = Math.sin(time * 3) * 4;
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(cx - 18, top + 8);
    ctx.lineTo(cx - 62 + sway, top + 96);
    ctx.lineTo(cx + 62 + sway, top + 96);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#3a2b63';
    roundRect(ctx, cx - 70, top + 96, 140, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#241b47';
    for (const side of [-1, 1]) {
      roundRect(ctx, cx + side * 58 - 16, top + 44, 32, 52, 5);
      ctx.fill();
      circle(ctx, cx + side * 58, top + 58, 9, '#111');
      circle(ctx, cx + side * 58, top + 82, 6, '#111');
    }
    // A singer silhouette with a mic, bouncing to the beat.
    const bounce = Math.abs(Math.sin(time * 3)) * 6;
    circle(ctx, cx, top + 66 - bounce, 11, '#ffd166');
    ctx.fillStyle = '#ffd166';
    roundRect(ctx, cx - 9, top + 76 - bounce, 18, 22, 6);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + 10, top + 82 - bounce);
    ctx.lineTo(cx + 22, top + 70 - bounce);
    ctx.stroke();
    text(ctx, '♪', cx - 34, top + 30 + Math.sin(time * 2) * 3, 22, '#ff9f1c', 'bold', 'center');
    text(ctx, '♫', cx + 36, top + 22 + Math.cos(time * 2.4) * 3, 20, '#06d6a0', 'bold', 'center');
  }

  // Name, price, level stars, staff and stock bar under every stall.
  text(ctx, def.name, cx, slot.y + slot.h - 34, 14, '#ffffff', 'bold', 'center');
  const stockLabel = def.stockMax > 0
    ? `Rp ${sellPrice(stall)}  •  Stok ${stall.stock}/${stall.stockMax}`
    : 'Menarik keramaian +80%';
  text(ctx, stockLabel, cx, slot.y + slot.h - 16, 12, '#ffd166', 'normal', 'center');
  if (def.stockMax > 0) {
    const barW = 120;
    const bx = cx - barW / 2;
    const by = slot.y + slot.h - 52;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    roundRect(ctx, bx, by, barW, 7, 3);
    ctx.fill();
    ctx.fillStyle = stall.stock / stall.stockMax > 0.35 ? '#06d6a0' : '#ef476f';
    roundRect(ctx, bx, by, barW * (stall.stock / stall.stockMax), 7, 3);
    ctx.fill();
  }
  for (let i = 0; i < stall.level; i += 1) {
    star(ctx, cx - (stall.level - 1) * 9 + i * 18, slot.y + 22, 6, '#ffd166');
  }
  for (let i = 0; i < stall.staff; i += 1) {
    text(ctx, '👷', cx + 62 + i * 20, slot.y + 22, 13, '#ffffff', 'normal', 'center');
  }
  if (stall.queue.length > 0) {
    circle(ctx, cx + 78, slot.y + slot.h - 24, 11, '#ef476f');
    text(ctx, String(stall.queue.length), cx + 78, slot.y + slot.h - 23, 13, '#ffffff', 'bold', 'center');
  }
}

/** An empty plot: dashed outline, what the selected build would cost. */
function drawEmptySlot(ctx, market, slot, index) {
  const selected = market.selectedSlot === index;
  const def = buildingDef(market.selectedBuild);
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = selected ? '#ffd166' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = selected ? 3 : 2;
  roundRect(ctx, slot.x + 6, slot.y + 6, slot.w - 12, slot.h - 12, 10);
  ctx.stroke();
  ctx.setLineDash([]);
  const cx = slot.x + slot.w / 2;
  text(ctx, 'PLOT KOSONG', cx, slot.y + 58, 15, 'rgba(255,255,255,0.65)', 'bold', 'center');
  text(ctx, `Bangun ${def.name}`, cx, slot.y + 84, 13, '#ffffff', 'normal', 'center');
  text(ctx, `Rp ${def.cost}`, cx, slot.y + 106, 18, def.cost <= market.money ? '#06d6a0' : '#ef476f', 'bold', 'center');
  text(ctx, 'klik plot ini', cx, slot.y + 130, 12, 'rgba(255,255,255,0.5)', 'normal', 'center');
}

function drawCustomers(ctx, market) {
  for (const customer of market.customers) {
    const bob = Math.abs(Math.sin(customer.bob)) * 3;
    const x = customer.x;
    const y = customer.y - bob;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, customer.y + 12, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body and head.
    ctx.fillStyle = customer.colour;
    roundRect(ctx, x - 8, y - 6, 16, 20, 6);
    ctx.fill();
    circle(ctx, x, y - 13, 8, '#f2c9a0');
    ctx.fillStyle = '#2b2b2b';
    ctx.beginPath();
    ctx.arc(x, y - 15, 8, Math.PI, 0);
    ctx.fill();
    if (customer.bought) {
      ctx.fillStyle = '#ffd166';
      roundRect(ctx, x + 9, y - 2, 9, 11, 2);
      ctx.fill();
    }
    if (customer.thought) {
      ctx.fillStyle = '#ffffff';
      roundRect(ctx, x - 34, y - 52, 68, 22, 9);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 4, y - 30);
      ctx.lineTo(x + 4, y - 30);
      ctx.lineTo(x, y - 22);
      ctx.closePath();
      ctx.fill();
      text(ctx, customer.thought, x, y - 41, 11, '#2b2b2b', 'bold', 'center');
    }
    if (customer.angry) {
      text(ctx, '💢', x + 12, y - 26, 14, '#ffffff', 'normal', 'center');
    }
  }
}

function drawCoins(ctx, market) {
  for (const coin of market.coins) {
    const t = coin.t;
    const x = coin.x + (coin.tx - coin.x) * t;
    const y = coin.y + (coin.ty - coin.y) * t - Math.sin(t * Math.PI) * 60;
    circle(ctx, x, y, 9, '#ffd166');
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, 'Rp', x, y + 0.5, 9, '#7a5a00', 'bold', 'center');
  }
}

/** The one strip holding money, day, time, weather, visitors and stock. */
function drawTopStrip(ctx, market) {
  const g = ctx.createLinearGradient(0, 0, VIEW_WIDTH, 0);
  g.addColorStop(0, '#2d1b4e');
  g.addColorStop(0.5, '#3d2b63');
  g.addColorStop(1, '#2d1b4e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_WIDTH, TOP_H);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(0, TOP_H - 3, VIEW_WIDTH, 3);

  text(ctx, '🌙 PASAR MALAM', 18, 26, 24, '#ffd166', 'bold');
  text(ctx, 'T Y C O O N', 18, 54, 13, '#c9b8f0', 'bold');
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(238, 12, 2, 52);

  // Money, big and legible: the gold coin, then the amount.
  circle(ctx, 272, 38, 16, '#ffd166');
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(272, 38, 11, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, formatMoney(market.money), 296, 38, 30, market.money < 0 ? '#ef476f' : '#ffffff', 'bold');

  // Day, weekday, phase and the day's progress bar.
  const phase = PHASES[market.phaseIndex];
  text(ctx, `HARI ${market.day}/${RUN_DAYS}`, 470, 26, 20, '#ffffff', 'bold');
  text(ctx, `${dayName(market.day)} • ${phase.name}`, 470, 52, 14, '#c9b8f0', 'normal');
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, 620, 30, 90, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, 620, 30, 90 * Math.min(1, market.dayTime / DAY_SECONDS), 12, 6);
  ctx.fill();

  // Weather, visitors and stock.
  text(ctx, `${market.weather.icon} ${market.weather.name}`, 726, 26, 16, '#ffffff', 'bold');
  if (market.event.name) text(ctx, `🎪 ${market.event.name}`, 726, 52, 12, '#ff9f1c', 'bold');
  text(ctx, `👥 ${market.visitorsToday}`, 880, 26, 16, '#ffffff', 'bold');
  text(ctx, `pengunjung hari ini`, 880, 52, 12, '#c9b8f0', 'normal');
  text(ctx, `📦 Stok ${totalStock(market)}`, 1020, 26, 15, '#ffffff', 'bold');
  text(ctx, `porsi di rak`, 1020, 52, 12, '#c9b8f0', 'normal');
}

/** The two buttons on the top strip's right end. */
function drawTopButtons(ctx, market) {
  const ledger = { x: 1150, y: 12, w: 118, h: 26 };
  ctx.fillStyle = '#4a3a7d';
  roundRect(ctx, ledger.x, ledger.y, ledger.w, ledger.h, 7);
  ctx.fill();
  ctx.strokeStyle = '#8f7cc9';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, '📖 Buku Kas [L]', ledger.x + ledger.w / 2, ledger.y + 14, 13, '#ffffff', 'bold', 'center');

  const endDay = { x: 1150, y: 42, w: 118, h: 26 };
  ctx.fillStyle = '#e2703a';
  roundRect(ctx, endDay.x, endDay.y, endDay.w, endDay.h, 7);
  ctx.fill();
  text(ctx, '⏭ Tutup Hari [␣]', endDay.x + endDay.w / 2, endDay.y + 14, 13, '#ffffff', 'bold', 'center');
  return { ledger, endDay };
}

/** The build menu: five cards, each with name, cost, price and upkeep. */
function drawBuildMenu(ctx, market) {
  ctx.fillStyle = '#241b47';
  roundRect(ctx, PANEL_X, 92, PANEL_W, 462, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, '🏗  BANGUN LAPAK  (1–5)', PANEL_X + 16, 112, 16, '#ffd166', 'bold');
  BUILDINGS.forEach((def, index) => {
    const r = buildCardRect(index);
    const selected = market.selectedBuild === def.id;
    const afford = market.money >= def.cost;
    ctx.fillStyle = selected ? '#4a3a7d' : '#33265e';
    roundRect(ctx, r.x, r.y, r.w, r.h, 9);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd166' : 'rgba(255,255,255,0.15)';
    ctx.lineWidth = selected ? 2.5 : 1.5;
    ctx.stroke();
    // Colour swatch with the stall's silhouette mark.
    ctx.fillStyle = def.colour;
    roundRect(ctx, r.x + 10, r.y + 10, 46, 58, 8);
    ctx.fill();
    text(ctx, def.short.slice(0, 2), r.x + 33, r.y + 40, 18, '#ffffff', 'bold', 'center');
    text(ctx, def.name, r.x + 66, r.y + 20, 15, '#ffffff', 'bold');
    text(ctx, def.blurb, r.x + 66, r.y + 40, 12, '#c9b8f0', 'normal');
    text(ctx, `Rp ${def.cost}`, r.x + 66, r.y + 60, 16, afford ? '#06d6a0' : '#ef476f', 'bold');
    const right = def.price > 0
      ? `jual Rp ${def.price} • rawat Rp ${def.upkeep}/hari`
      : `rawat Rp ${def.upkeep}/hari`;
    text(ctx, right, r.x + r.w - 10, r.y + 60, 11, '#c9b8f0', 'normal', 'right');
  });
}

/** The selected stall's controls: price, level, staff, restock, demolish. */
function drawStallPanel(ctx, market) {
  const r = stallPanelRect();
  const stall = market.selectedSlot >= 0 ? market.slots[market.selectedSlot].building : null;
  ctx.fillStyle = '#241b47';
  roundRect(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (!stall) {
    text(ctx, '👆  PILIH LAPAK', r.x + 16, r.y + 22, 15, '#ffd166', 'bold');
    text(ctx, 'Klik sebuah lapak di pasar untuk', r.x + 16, r.y + 48, 13, '#ffffff', 'normal');
    text(ctx, 'mengatur harga, karyawan & restok.', r.x + 16, r.y + 68, 13, '#ffffff', 'normal');
    text(ctx, 'Buku kas 3 hari terakhir:', r.x + 16, r.y + 98, 13, '#c9b8f0', 'bold');
    const rows = market.ledger.slice(-3).reverse();
    if (rows.length === 0) {
      text(ctx, 'Belum ada hari yang ditutup.', r.x + 16, r.y + 122, 13, '#c9b8f0', 'normal');
    } else {
      rows.forEach((row, i) => {
        const costs = row.upkeep + row.wages + row.restock;
        text(ctx, `Hari ${row.day}: ${formatMoney(row.income)} − ${formatMoney(costs)} = ${formatMoney(row.profit)}`,
          r.x + 16, r.y + 122 + i * 18, 12, row.profit >= 0 ? '#06d6a0' : '#ef476f', 'normal');
      });
    }
    return;
  }
  const def = buildingDef(stall.defId);
  text(ctx, `${def.name}  •  Lv ${stall.level}${'★'.repeat(stall.level)}`, r.x + 16, r.y + 20, 15, '#ffffff', 'bold');
  text(ctx, `terjual ${stall.sold} • hasil ${formatMoney(stall.earned)} • ${stall.staff} karyawan (Rp ${STAFF_WAGE}/hari)`, r.x + 16, r.y + 42, 12, '#c9b8f0', 'normal');
  // Price buttons.
  PRICE_LEVELS.forEach((level, i) => {
    const bx = r.x + 16 + i * 92;
    const by = r.y + 56;
    const active = stall.priceId === level.id;
    ctx.fillStyle = active ? '#ffd166' : '#33265e';
    roundRect(ctx, bx, by, 84, 26, 7);
    ctx.fill();
    text(ctx, `${level.name} Rp ${Math.round(def.price * level.mult)}`, bx + 42, by + 14, 12, active ? '#2b2b2b' : '#ffffff', 'bold', 'center');
  });
  // Action buttons.
  const actions = [
    { id: 'upgrade', label: stall.level >= 3 ? 'Lv MAKS' : `Naik Lv Rp ${UPGRADE_COST[stall.level]}`, on: stall.level < 3 },
    { id: 'hire', label: stall.staff >= 2 ? 'Staf penuh' : `+Karyawan Rp 40`, on: stall.staff < 2 && stall.defId !== 'panggung' },
    { id: 'restock', label: def.stockMax > 0 ? `Restok Rp ${(stall.stockMax - stall.stock) * def.stockCost}` : '—', on: def.stockMax > 0 && stall.stock < stall.stockMax },
    { id: 'demolish', label: 'Bongkar', on: true },
  ];
  actions.forEach((action, i) => {
    const bx = r.x + 16 + (i % 2) * 148;
    const by = r.y + 92 + Math.floor(i / 2) * 32;
    ctx.fillStyle = action.on ? '#e2703a' : '#3a2f5e';
    if (action.id === 'demolish') ctx.fillStyle = '#5e2f3a';
    roundRect(ctx, bx, by, 140, 26, 7);
    ctx.fill();
    text(ctx, action.label, bx + 70, by + 14, 12, '#ffffff', 'bold', 'center');
  });
}

/** The ticker at the bottom: last message and the controls. */
function drawTicker(ctx, market) {
  ctx.fillStyle = '#1a1440';
  ctx.fillRect(0, TICKER_Y, VIEW_WIDTH, VIEW_HEIGHT - TICKER_Y);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(0, TICKER_Y, VIEW_WIDTH, 2);
  const last = market.messages[market.messages.length - 1] || '';
  text(ctx, `📣 ${last}`, 20, TICKER_Y + 28, 15, '#ffffff', 'normal');
  text(ctx, '1–5 pilih lapak • klik plot kosong untuk bangun • Spasi tutup hari • L buku kas • P jeda',
    VIEW_WIDTH - 20, TICKER_Y + 28, 13, '#c9b8f0', 'normal', 'right');
}

function drawOverlayPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10, 6, 26, 0.72)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.fillStyle = '#241b47';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTitle(ctx, market, best) {
  // The market behind the title, dimmed.
  ctx.fillStyle = 'rgba(10, 6, 26, 0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  text(ctx, '🌙', 640, 150, 64, '#ffd166', 'normal', 'center');
  text(ctx, 'PASAR MALAM', 640, 235, 72, '#ffd166', 'bold', 'center');
  text(ctx, 'T Y C O O N', 640, 300, 34, '#ffffff', 'bold', 'center');
  text(ctx, 'Bangun lapak, layani pengunjung, dan jadi juragan pasar dalam 30 hari.',
    640, 350, 19, '#e8ddff', 'normal', 'center');
  ctx.fillStyle = '#e2703a';
  roundRect(ctx, 490, 385, 300, 56, 12);
  ctx.fill();
  text(ctx, '▶  MULAI BERDAGANG', 640, 414, 22, '#ffffff', 'bold', 'center');
  text(ctx, 'Klik atau tekan Spasi', 640, 462, 15, '#c9b8f0', 'normal', 'center');
  text(ctx, '5 lapak • harga bisa diatur • karyawan & restok • cuaca, akhir pekan & festival mengubah keramaian',
    640, 505, 15, '#ffffff', 'normal', 'center');
  text(ctx, 'Setiap hari: pemasukan − sewa lapak − gaji = laba. Jangan sampai bangkrut!',
    640, 532, 15, '#ffffff', 'normal', 'center');
  if (best > 0) text(ctx, `Rekor pasar: ${formatMoney(best)}`, 640, 580, 17, '#06d6a0', 'bold', 'center');
}

function drawDaySummary(ctx, market) {
  const row = market.daySummary;
  if (!row) return;
  drawOverlayPanel(ctx, 380, 180, 520, 400);
  text(ctx, `HARI ${row.day} SELESAI`, 640, 225, 30, '#ffd166', 'bold', 'center');
  text(ctx, `${dayName(row.day)} • ${market.weather.name} • ${row.visitors} pengunjung`,
    640, 260, 16, '#c9b8f0', 'normal', 'center');
  const lines = [
    ['Pemasukan penjualan', row.income, '#06d6a0'],
    ['Sewa & perawatan lapak', -row.upkeep, '#ef476f'],
    ['Gaji karyawan', -row.wages, '#ef476f'],
    ['Restok & bahan', -row.restock, '#ef476f'],
  ];
  lines.forEach((line, i) => {
    const y = 306 + i * 32;
    text(ctx, line[0], 430, y, 17, '#ffffff', 'normal');
    text(ctx, (line[1] >= 0 ? '+' : '−') + formatMoney(Math.abs(line[1])).replace('Rp ', 'Rp '),
      850, y, 17, line[2], 'bold', 'right');
  });
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(430, 436, 420, 2);
  text(ctx, 'Laba hari ini', 430, 464, 19, '#ffffff', 'bold');
  text(ctx, formatMoney(row.profit), 850, 464, 22, row.profit >= 0 ? '#06d6a0' : '#ef476f', 'bold', 'right');
  text(ctx, `Kas sekarang: ${formatMoney(market.money)}`, 640, 500, 16, '#ffffff', 'normal', 'center');
  ctx.fillStyle = '#e2703a';
  roundRect(ctx, 520, 525, 240, 44, 10);
  ctx.fill();
  text(ctx, 'Lanjut ke Hari Berikutnya ▶', 640, 548, 16, '#ffffff', 'bold', 'center');
}

function drawLedger(ctx, market) {
  drawOverlayPanel(ctx, 330, 90, 620, 620);
  text(ctx, '📖  BUKU KAS', 640, 130, 28, '#ffd166', 'bold', 'center');
  text(ctx, 'Klik di mana saja / tekan L untuk menutup', 640, 160, 14, '#c9b8f0', 'normal', 'center');
  text(ctx, 'Hari', 380, 190, 14, '#c9b8f0', 'bold');
  text(ctx, 'Masuk', 520, 190, 14, '#c9b8f0', 'bold', 'right');
  text(ctx, 'Biaya', 640, 190, 14, '#c9b8f0', 'bold', 'right');
  text(ctx, 'Laba', 770, 190, 14, '#c9b8f0', 'bold', 'right');
  text(ctx, 'Pengunjung', 900, 190, 14, '#c9b8f0', 'bold', 'right');
  const rows = market.ledger.slice(-22);
  rows.forEach((row, i) => {
    const y = 216 + i * 20;
    text(ctx, `Hari ${row.day}`, 380, y, 13, '#ffffff', 'normal');
    text(ctx, formatMoney(row.income), 520, y, 13, '#06d6a0', 'normal', 'right');
    text(ctx, formatMoney(row.upkeep + row.wages + row.restock), 640, y, 13, '#ef476f', 'normal', 'right');
    text(ctx, formatMoney(row.profit), 770, y, 13, row.profit >= 0 ? '#06d6a0' : '#ef476f', 'bold', 'right');
    text(ctx, String(row.visitors), 900, y, 13, '#ffffff', 'normal', 'right');
  });
  const y = 216 + rows.length * 20 + 16;
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(380, y - 10, 520, 2);
  text(ctx, 'Total pemasukan', 380, y + 8, 15, '#ffffff', 'bold');
  text(ctx, formatMoney(market.totalIncome), 770, y + 8, 15, '#06d6a0', 'bold', 'right');
  text(ctx, 'Total biaya (sewa + gaji + restok)', 380, y + 32, 15, '#ffffff', 'bold');
  text(ctx, formatMoney(market.totalUpkeep + market.totalWages + market.totalRestock), 770, y + 32, 15, '#ef476f', 'bold', 'right');
  text(ctx, 'Laba bersih sejauh ini', 380, y + 56, 16, '#ffd166', 'bold');
  text(ctx, formatMoney(market.totalIncome - market.totalUpkeep - market.totalWages - market.totalRestock), 770, y + 56, 16, '#ffd166', 'bold', 'right');
}

function drawProfitScreen(ctx, market, best) {
  drawOverlayPanel(ctx, 300, 100, 680, 580);
  const rank = rankFor(market.money);
  text(ctx, market.bankrupt ? '💸  PASAR TUTUP  💸' : '🎉  LAPORAN AKHIR  🎉', 640, 150, 30, '#ffd166', 'bold', 'center');
  text(ctx, `30 hari berdagang • ${market.totalVisitors} pengunjung • ${market.sold} porsi terjual`,
    640, 186, 16, '#c9b8f0', 'normal', 'center');
  text(ctx, rank.title, 640, 240, 34, '#ffffff', 'bold', 'center');
  text(ctx, rank.line, 640, 274, 16, '#c9b8f0', 'normal', 'center');
  const lines = [
    ['Total pemasukan', market.totalIncome, '#06d6a0'],
    ['Sewa & perawatan', market.totalUpkeep, '#ef476f'],
    ['Gaji karyawan', market.totalWages, '#ef476f'],
    ['Restok & bahan', market.totalRestock, '#ef476f'],
    ['Modal awal', 1000, '#c9b8f0'],
  ];
  lines.forEach((line, i) => {
    const y = 316 + i * 30;
    text(ctx, line[0], 400, y, 17, '#ffffff', 'normal');
    text(ctx, formatMoney(line[1]), 880, y, 17, line[2], 'bold', 'right');
  });
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(400, 472, 480, 2);
  text(ctx, 'Kas akhir', 400, 500, 20, '#ffffff', 'bold');
  text(ctx, formatMoney(market.money), 880, 500, 24, market.money >= 1000 ? '#06d6a0' : '#ef476f', 'bold', 'right');
  text(ctx, `Laba bersih: ${formatMoney(market.money - 1000)}`, 640, 536, 17, '#ffd166', 'bold', 'center');
  if (best > 0) text(ctx, `Rekor: ${formatMoney(best)}`, 640, 564, 15, '#06d6a0', 'normal', 'center');
  ctx.fillStyle = '#e2703a';
  roundRect(ctx, 520, 590, 240, 48, 10);
  ctx.fill();
  text(ctx, '↻  MAIN LAGI  [R]', 640, 615, 18, '#ffffff', 'bold', 'center');
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10, 6, 26, 0.6)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  text(ctx, '⏸  JEDA', 640, 360, 44, '#ffd166', 'bold', 'center');
  text(ctx, 'Tekan P atau klik untuk lanjut', 640, 410, 18, '#ffffff', 'normal', 'center');
}

function drawHelp(ctx) {
  drawOverlayPanel(ctx, 340, 150, 600, 480);
  text(ctx, '❓  CARA BERMAIN', 640, 195, 28, '#ffd166', 'bold', 'center');
  const lines = [
    '1–5  Pilih lapak yang mau dibangun',
    'Klik plot kosong  Bangun lapak di situ',
    'Klik lapak  Atur harga, naik level, rekrut, restok',
    'Stok habis = pelanggan pergi marah. Restok!',
    'Antrean panjang = pelanggan kabur. Rekrut karyawan.',
    'Hujan sepi, akhir pekan ramai, festival membludak.',
    'Panggung tidak menjual — tapi menarik keramaian.',
    'Spasi / N  Tutup hari & hitung laba',
    'L  Buku kas • P  Jeda • R  Ulang (di layar akhir)',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 245 + i * 36, 16, '#ffffff', 'normal', 'center'));
  text(ctx, 'Klik di mana saja untuk menutup', 640, 590, 14, '#c9b8f0', 'normal', 'center');
}

/** Draw the pointer as a small hand, so staged screenshots show the action. */
function drawPointer(ctx, pointer) {
  if (!pointer || pointer.x < 0) return;
  text(ctx, '👆', pointer.x, pointer.y, 26, '#ffffff', 'normal', 'center');
}

/**
 * Every clickable zone on the current screen, in front-to-back order: the
 * first zone a click lands in wins.
 */
export function uiZones(market, screen) {
  const zones = [];
  if (screen === SCREEN_TITLE) return [{ id: 'confirm', x: 0, y: 0, w: VIEW_WIDTH, h: VIEW_HEIGHT }];
  if (screen === SCREEN_OVER) {
    zones.push({ id: 'restart', x: 520, y: 590, w: 240, h: 48 });
    return zones;
  }
  if (market.showHelp) {
    zones.push({ id: 'close-help', x: 0, y: 0, w: VIEW_WIDTH, h: VIEW_HEIGHT });
    return zones;
  }
  if (market.showLedger) {
    zones.push({ id: 'close-ledger', x: 0, y: 0, w: VIEW_WIDTH, h: VIEW_HEIGHT });
    return zones;
  }
  if (market.dayOver) {
    zones.push({ id: 'continue', x: 520, y: 525, w: 240, h: 44 });
    zones.push({ id: 'continue', x: 380, y: 180, w: 520, h: 400 });
    return zones;
  }
  if (screen === SCREEN_PAUSED) {
    zones.push({ id: 'resume', x: 0, y: 0, w: VIEW_WIDTH, h: VIEW_HEIGHT });
    return zones;
  }
  // Play screen: top buttons, build cards, plots, stall panel.
  zones.push({ id: 'ledger', x: 1150, y: 12, w: 118, h: 26 });
  zones.push({ id: 'endday', x: 1150, y: 42, w: 118, h: 26 });
  BUILDINGS.forEach((def, index) => {
    const r = buildCardRect(index);
    zones.push({ id: `build:${def.id}`, x: r.x, y: r.y, w: r.w, h: r.h });
  });
  market.slots.forEach((slot, i) => {
    zones.push({ id: `slot:${i}`, x: slot.x, y: slot.y, w: slot.w, h: slot.h });
  });
  const stall = market.selectedSlot >= 0 ? market.slots[market.selectedSlot].building : null;
  if (stall) {
    const r = stallPanelRect();
    PRICE_LEVELS.forEach((level, i) => {
      zones.push({ id: `price:${level.id}`, x: r.x + 16 + i * 92, y: r.y + 56, w: 84, h: 26 });
    });
    const labels = ['upgrade', 'hire', 'restock', 'demolish'];
    labels.forEach((label, i) => {
      zones.push({
        id: label,
        x: r.x + 16 + (i % 2) * 148,
        y: r.y + 92 + Math.floor(i / 2) * 32,
        w: 140, h: 26,
      });
    });
  }
  return zones;
}

export function createRenderer(canvas) {
  canvas.width = VIEW_WIDTH;
  canvas.height = VIEW_HEIGHT;
  const ctx = canvas.getContext('2d');

  function draw(market, screen, view, time) {
    ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    // Night sky.
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
    sky.addColorStop(0, '#160f33');
    sky.addColorStop(1, '#241b47');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

    drawGround(ctx, market, time);
    market.slots.forEach((slot, i) => {
      if (slot.building) drawStall(ctx, market, slot, time);
      else drawEmptySlot(ctx, market, slot, i);
    });
    drawCustomers(ctx, market);
    drawCoins(ctx, market);
    drawTopStrip(ctx, market);
    drawTopButtons(ctx, market);
    drawBuildMenu(ctx, market);
    drawStallPanel(ctx, market);
    drawTicker(ctx, market);

    if (screen === SCREEN_TITLE) drawTitle(ctx, market, view.best);
    else if (screen === SCREEN_OVER) drawProfitScreen(ctx, market, view.best);
    else if (screen === SCREEN_PAUSED) drawPaused(ctx);
    else if (market.dayOver) drawDaySummary(ctx, market);
    else if (market.showLedger) drawLedger(ctx, market);
    else if (market.showHelp) drawHelp(ctx);
    if (view.pointer) drawPointer(ctx, view.pointer);
  }

  return { draw };
}
