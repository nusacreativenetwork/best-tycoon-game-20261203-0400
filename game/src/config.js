// All tuning for Pasar Malam Tycoon: the market's size, the five stall
// types with their costs and prices, the weather and event tables, and the
// day cycle. One place to balance the whole economy.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;

/** One in-game day lasts this long in real seconds. */
export const DAY_SECONDS = 48;
/** A run lasts this many days, then the profit screen closes the books. */
export const RUN_DAYS = 30;
/** Money a new market opens with. */
export const START_MONEY = 1000;
/** Best-run key for the profit screen. */
export const BEST_KEY = 'pasar-malam-tycoon-best';

/** Phases inside one day: afternoon, night peak, late night. */
export const PHASES = [
  { id: 'sore', name: 'SORE', demand: 0.7, seconds: 14 },
  { id: 'malam', name: 'MALAM', demand: 1.35, seconds: 20 },
  { id: 'larut', name: 'LARUT', demand: 0.55, seconds: 14 },
];

/** Weather rolled each morning: name, visitor multiplier, what it favours. */
export const WEATHERS = [
  { id: 'cerah', name: 'Cerah', icon: '☀', demand: 1.0, favours: ['es', 'mainan'] },
  { id: 'berangin', name: 'Berangin', icon: '🍃', demand: 0.9, favours: ['sate', 'mainan'] },
  { id: 'hujan', name: 'Hujan', icon: '🌧', demand: 0.6, favours: ['sate', 'gorengan'] },
  { id: 'gerimis', name: 'Gerimis', icon: '🌦', demand: 0.8, favours: ['gorengan', 'es'] },
];

/** Special nights, rolled rarely: a reason the crowd swells or stays home. */
export const EVENTS = [
  { id: 'lampion', name: 'Festival Lampion', demand: 1.6, note: 'Lampion menyala — pengunjung membludak!' },
  { id: 'sepi', name: 'Malam Sepi', demand: 0.65, note: 'Jalanan sepi malam ini — warga di rumah.' },
  { id: 'gajian', name: 'Malam Gajian', demand: 1.35, note: 'Warga baru gajian — dompet longgar!' },
  { id: 'none', name: '', demand: 1.0, note: '' },
];

/**
 * The five stall types. Each has its own silhouette, price, stock size and
 * upkeep, so the choice of what to build is the game: cheap stalls pay back
 * fast, the stage pays nothing itself but pulls a crowd to its neighbours.
 */
export const BUILDINGS = [
  {
    id: 'sate', name: 'Gerobak Sate', short: 'SATE',
    cost: 150, price: 15, stockMax: 20, stockCost: 5, upkeep: 7,
    appeal: 1.0, serveSeconds: 3.2, colour: '#e2703a', roof: '#b8451f',
    blurb: 'Sate ayam asap mengepul',
  },
  {
    id: 'gorengan', name: 'Warung Gorengan', short: 'GORENGAN',
    cost: 300, price: 10, stockMax: 30, stockCost: 2, upkeep: 11,
    appeal: 1.25, serveSeconds: 2.2, colour: '#f2b705', roof: '#c78d02',
    blurb: 'Bakwan & pisang goreng',
  },
  {
    id: 'es', name: 'Es Teh Manis', short: 'ES TEH',
    cost: 400, price: 8, stockMax: 36, stockCost: 1, upkeep: 10,
    appeal: 1.15, serveSeconds: 1.8, colour: '#2fa8c9', roof: '#1d7d99',
    blurb: 'Es teh dingin pelepas dahaga',
  },
  {
    id: 'mainan', name: 'Stand Mainan', short: 'MAINAN',
    cost: 650, price: 25, stockMax: 16, stockCost: 11, upkeep: 16,
    appeal: 0.9, serveSeconds: 4.5, colour: '#c65fd6', roof: '#9b3fb0',
    blurb: 'Balon & hadiah untuk anak',
  },
  {
    id: 'panggung', name: 'Panggung Dangdut', short: 'PANGGUNG',
    cost: 1100, price: 0, stockMax: 0, stockCost: 0, upkeep: 35,
    appeal: 1.8, serveSeconds: 0, colour: '#e84a6f', roof: '#a92c4d',
    blurb: 'Musik keras — keramaian datang',
  },
];

/** Price levels a stall owner can set: cheap crowds, dear margins. */
export const PRICE_LEVELS = [
  { id: 'murah', name: 'Murah', mult: 0.7, demand: 1.45 },
  { id: 'normal', name: 'Normal', mult: 1.0, demand: 1.0 },
  { id: 'mahal', name: 'Mahal', mult: 1.5, demand: 0.55 },
];

/** Upgrade a stall: level 2 and 3 cost this much, serve faster, hold more. */
export const UPGRADE_COST = [0, 220, 520];
export const UPGRADE_SERVE = [1, 0.75, 0.55];
export const UPGRADE_STOCK = [1, 1.5, 2];

/** Staff: one hire per stall level, each serving faster and holding queues. */
export const STAFF_HIRE_COST = 40;
export const STAFF_WAGE = 50;
export const STAFF_MAX = 2;

/** Demolishing a stall refunds this share of its build cost. */
export const DEMOLISH_REFUND = 0.5;

/** The 12 buildable plots: 4 columns by 3 rows across the market ground. */
export const SLOTS = [];
for (let row = 0; row < 3; row += 1) {
  for (let col = 0; col < 4; col += 1) {
    SLOTS.push({
      x: 44 + col * 224,
      y: 118 + row * 196,
      w: 196,
      h: 168,
    });
  }
}

/** Where visitors walk in: the gate at the bottom of the market. */
export const GATE = { x: 640, y: 792 };

/** How many visitors a plain empty market draws on a normal day. */
export const BASE_VISITORS = 24;
/** Extra visitors per point of appeal the market has built. */
export const VISITORS_PER_APPEAL = 6;

/** A customer waits this long in a queue before storming off angry. */
export const PATIENCE_SECONDS = 9;
/** Walking speed across the market, pixels per second. */
export const WALK_SPEED = 150;

/** Rank titles for the final profit screen, by closing money. */
export const RANKS = [
  { min: 12000, title: 'JURAGAN PASAR MALAM!', line: 'Pasarmu jadi legenda kampung.' },
  { min: 7000, title: 'Pedagang Besar', line: 'Semua lapak untung besar.' },
  { min: 3500, title: 'Juragan Kecil', line: 'Usaha jalan, untung lumayan.' },
  { min: 1500, title: 'Pedagang Keliling', line: 'Balik modal — nyaris besar.' },
  { min: 0, title: 'Pemula Pasar', line: 'Pasar tutup, pelajaran didapat.' },
  { min: -Infinity, title: 'Bangkrut…', line: 'Utang menumpuk. Coba lagi!' },
];

/** Format rupiah the way the market writes it: Rp 1.250. */
export function formatMoney(value) {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? '-' : '';
  const digits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp ${sign}${digits}`;
}

/** Day of the week for a run day: the market opens on a Monday. */
export function dayName(day) {
  return ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'][(day - 1) % 7];
}

/** Weekend days draw a bigger crowd. */
export function isWeekend(day) {
  const name = dayName(day);
  return name === 'Sabtu' || name === 'Minggu' || name === 'Jumat';
}
