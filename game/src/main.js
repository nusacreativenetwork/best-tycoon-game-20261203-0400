// Boot and the one loop: input is read every frame, the market advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and the final profit screen,
// with the day summary, ledger and help as overlays on play.
//
// ?seed=N fixes the weather and the crowd. ?shot=start|play|customers|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, BUILDINGS } from './config.js';
import { createRandom } from './random.js';
import {
  buildStall, buildingDef, createMarket, demolishStall, endDay, hireStaff,
  restockStall, say, setPriceLevel, upgradeStall,
} from './state.js';
import { advanceClock } from './state.js';
import { updateCoins, updateCustomers } from './customers.js';
import {
  ACTION_CONFIRM, ACTION_END_DAY, ACTION_HELP, ACTION_LEDGER, ACTION_PAUSE,
  ACTION_RESTART, createInput,
} from './input.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer,
  uiZones,
} from './render.js';
import { stageShot } from './shots.js';
import { soundEffects } from './audio.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best then lasts this visit only.
  }
}

/** A market with two stalls already trading, for the title backdrop. */
function titleBackdrop() {
  const market = createMarket(createRandom(seed));
  buildStall(market, 0, 'sate');
  buildStall(market, 1, 'gorengan');
  market.money = 1000;
  return market;
}

function runShot(name) {
  const staged = stageShot(name);
  const view = { best: staged.best, pointer: staged.pointer };
  let painted = 0;
  function paint() {
    renderer.draw(staged.market, staged.screen, view, 1.2);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let market = titleBackdrop();
  let screen = SCREEN_TITLE;
  let best = readBest();
  let time = 0;
  let last = performance.now();
  let accumulator = 0;
  let lastSold = 0;
  let coinCooldown = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    market = createMarket(createRandom(seed));
    accumulator = 0;
    screen = SCREEN_PLAY;
    say(market, 'Hari 1 — bangun lapak pertamamu!');
    announce('Bermain. Bangun lapak, layani pengunjung, tutup hari untuk laba.');
  }

  function finishRun() {
    screen = SCREEN_OVER;
    if (market.money > best) {
      best = market.money;
      saveBest(best);
    }
    announce(`Laporan akhir. Kas ${market.money}. Rekor ${best}.`);
  }

  /** Close the day: settle the books, then the summary or the profit screen. */
  function closeDay() {
    const row = endDay(market);
    soundEffects.dayEnd();
    if (market.runOver) finishRun();
    else {
      say(market, `Hari ${row.day} ditutup: laba ${row.profit >= 0 ? '+' : ''}${row.profit}.`);
      announce(`Hari ${row.day} selesai. Laba ${row.profit}.`);
    }
  }

  /** Continue past the day summary into the next morning. */
  function continueDay() {
    market.dayOver = false;
    market.daySummary = null;
  }

  /** Act on a click zone; returns true when the click did something. */
  function handleZone(zone) {
    const id = zone.id;
    if (id === 'confirm') {
      startGame();
      return true;
    }
    if (id === 'restart') {
      startGame();
      return true;
    }
    if (id === 'resume') {
      screen = SCREEN_PLAY;
      return true;
    }
    if (id === 'close-ledger') {
      market.showLedger = false;
      return true;
    }
    if (id === 'close-help') {
      market.showHelp = false;
      return true;
    }
    if (id === 'continue') {
      continueDay();
      return true;
    }
    if (id === 'ledger') {
      market.showLedger = true;
      return true;
    }
    if (id === 'endday') {
      closeDay();
      return true;
    }
    if (id.startsWith('build:')) {
      market.selectedBuild = id.slice(6);
      market.selectedSlot = -1;
      return true;
    }
    if (id.startsWith('slot:')) {
      const index = Number(id.slice(5));
      const slot = market.slots[index];
      if (!slot) return false;
      if (slot.building) {
        market.selectedSlot = index;
        soundEffects.build();
        return true;
      }
      const message = buildStall(market, index, market.selectedBuild);
      if (message) {
        say(market, message);
        if (message.includes('berdiri')) soundEffects.build();
        else soundEffects.error();
      }
      return true;
    }
    if (id.startsWith('price:')) {
      const message = setPriceLevel(market, market.selectedSlot, id.slice(6));
      if (message) say(market, message);
      return true;
    }
    if (id === 'upgrade' || id === 'hire' || id === 'restock' || id === 'demolish') {
      let message = null;
      if (id === 'upgrade') message = upgradeStall(market, market.selectedSlot);
      else if (id === 'hire') message = hireStaff(market, market.selectedSlot);
      else if (id === 'restock') message = restockStall(market, market.selectedSlot);
      else message = demolishStall(market, market.selectedSlot);
      if (message) {
        say(market, message);
        if (/tidak cukup|penuh|tertinggi|tidak butuh|masih penuh|tidak menjual/.test(message)) soundEffects.error();
        else soundEffects.build();
      }
      return true;
    }
    return false;
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      soundEffects.unlock();
      const zones = uiZones(market, screen);
      for (const zone of zones) {
        if (click.x >= zone.x && click.x <= zone.x + zone.w
          && click.y >= zone.y && click.y <= zone.y + zone.h) {
          if (handleZone(zone)) break;
        }
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const digit = input.takeDigit();
    if (digit >= 1 && digit <= BUILDINGS.length && screen === SCREEN_PLAY) {
      market.selectedBuild = BUILDINGS[digit - 1].id;
      market.selectedSlot = -1;
    }
    if (actions & ACTION_HELP && screen === SCREEN_PLAY) {
      market.showHelp = !market.showHelp;
      return;
    }
    if (actions & ACTION_LEDGER && screen === SCREEN_PLAY) {
      market.showLedger = !market.showLedger;
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (market.showLedger) market.showLedger = false;
      else if (market.showHelp) market.showHelp = false;
      else if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      return;
    }
    if (actions & ACTION_RESTART && screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      else if (market.showLedger) market.showLedger = false;
      else if (market.showHelp) market.showHelp = false;
      else if (market.dayOver) continueDay();
      else if (screen === SCREEN_PLAY) closeDay();
      return;
    }
    if (actions & ACTION_END_DAY && screen === SCREEN_PLAY && !market.dayOver) {
      closeDay();
    }
  }

  function step() {
    const dayEnded = advanceClock(market, STEP);
    updateCustomers(market, STEP);
    updateCoins(market, STEP);
    if (dayEnded) {
      if (screen === SCREEN_TITLE) {
        // The title backdrop just keeps trading: settle the day and, when
        // its 30 days are done, open a fresh market behind the title.
        endDay(market);
        market.dayOver = false;
        market.daySummary = null;
        if (market.runOver) market = titleBackdrop();
      } else {
        closeDay();
      }
    }
    if (market.sold > lastSold) {
      lastSold = market.sold;
      if (coinCooldown <= 0) {
        soundEffects.coin();
        coinCooldown = 0.4;
      }
    }
    coinCooldown = Math.max(0, coinCooldown - STEP);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    time += elapsed;
    handleClicks();
    handleActions();
    const busy = screen === SCREEN_PLAY && !market.dayOver && !market.showLedger && !market.showHelp;
    const backdrop = screen === SCREEN_TITLE;
    if (busy || backdrop) {
      accumulator += elapsed;
      while (accumulator >= STEP && (busy || backdrop)) {
        step();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY && !backdrop) break;
        if (market.dayOver && !backdrop) break;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(market, screen, { best, pointer: input.pointer }, time);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
  });

  // A small read-only handle for automated play-testing: the live market
  // and screen, nothing a player can use to cheat the books.
  window.__pasar = {
    get market() { return market; },
    get screen() { return screen; },
  };

  announce('Pasar Malam Tycoon. Tekan Spasi atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
