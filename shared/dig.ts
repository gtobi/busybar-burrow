/**
 * The rules of Burrow: how far the mole has dug at a moment, what it earned and found on the way, what a press
 * does. Nothing here touches the bar. Every function answers from the clock and the record it is given, so the
 * rules are tested off the bar: shared/dig.test.ts, `npm test`.
 *
 * The tunnel runs to the right from the mole's home at 0. A pixel of the display is a centimetre of it; the
 * distance is kept in millimetres, so that a slow mole still gets somewhere.
 */

/** Millimetres in a centimetre, which is a pixel. */
export const CM = 10;
/** The tunnel in stretches of so many centimetres: each holds at most one find, so no two lie on one another. */
export const SEGMENT = 24;
/** The tunnel remembers so many things left behind; older ones the earth takes back. */
export const LEFT_MAX = 100;
/** A fresh mole digs so many millimetres a second: a pixel every four seconds, nine metres an hour. */
export const BASE_SPEED = 2.5;

export type Upgrade = "claws" | "lamp" | "pockets" | "cart";
export const UPGRADES: readonly Upgrade[] = ["claws", "lamp", "pockets", "cart"];
export type Levels = Record<Upgrade, number>;

/**
 * What the mole is doing. `home`: in its burrow, asleep while the lamp fills, or awake where the tunnel is beyond
 * the lamp's reach. `out`: walking to the end of the tunnel. `dig`: digging there. `back`: walking home.
 */
export type Phase = "home" | "out" | "dig" | "back";

/**
 * What is kept on the bar. Written only at a press: it says how things stood at the moment `at`, and how they
 * stand at any later moment follows from it and the clock (`advance`).
 */
export type Burrow = {
  /** What the tunnel holds follows from this number and the place. */
  seed: number;
  /** How far the tunnel reached, millimetres, at the moment `at` (bar clock, ms). */
  mm: number;
  at: number;
  /** Where the mole was then, millimetres from home, and what it was doing. */
  pos: number;
  phase: Phase;
  /** The oil in its lamp then, as the milliseconds it burns. At home it rises. */
  oil: number;
  /** Coins put by. */
  bank: number;
  /** Coins in the mole's pockets, from the earth it moved. Not a whole number: a coin takes many centimetres. */
  pockets: number;
  /** The finds in the cart, each by the stretch of tunnel it lay in. */
  cart: number[];
  /** The finds the cart had no room for, lying where they were found: the latest last, at most LEFT_MAX. */
  left: number[];
  levels: Levels;
  /** The kinds of find that have come into the bank at least once: their numbers, each once, in the order they came. */
  kinds: number[];
  /** How many of them the player has been shown: OK shows the rest. */
  shown: number;
  /** The furniture bought: a bit for each piece of FURNITURE. And the stands of the gallery: a bit for each soil's. */
  owned: number;
  stands: number;
  /** How far the story has been shown: Gran's notes read, 0 to 6, and 7 once the mole has met her. */
  story: number;
};

// ------------------------------------------------------------------------------------------------- the upgrades

const LAMP_MINUTES = [30, 60, 120, 240, 480, 720, 1440, 2880];
const CART_SIZES = [3, 5, 8, 12, 16, 20, 25, 30, 36, 42];
/** The highest level of each. */
export const MAX_LEVEL: Levels = { claws: 20, lamp: LAMP_MINUTES.length - 1, pockets: 20, cart: CART_SIZES.length - 1 };

/**
 * Millimetres a second: 15 in a hundred more with each level of claws. The best claws dig four pixels a second,
 * which the display can still show as a tunnel growing and not as a blur.
 */
export function speed(levels: Levels): number {
  return BASE_SPEED * Math.pow(1.15, levels.claws);
}

/** How long a full lamp burns, ms: half an hour at first, so that looking in falls on a break. */
export function lampMs(levels: Levels): number {
  return LAMP_MINUTES[Math.min(levels.lamp, LAMP_MINUTES.length - 1)]! * 60000;
}

/** How many coins the pockets hold. */
export function pocketSize(levels: Levels): number {
  return 30 * Math.pow(2, levels.pockets);
}

/** How many finds the cart holds. */
export function cartSize(levels: Levels): number {
  return CART_SIZES[Math.min(levels.cart, CART_SIZES.length - 1)]!;
}

/** The first price of each and how it grows: the first few are cheap, so that a new mole is soon a better one. */
const PRICES: Record<Upgrade, [number, number]> = { claws: [4, 2.2], lamp: [60, 4.6], pockets: [10, 2.2], cart: [12, 2.4] };

/** What the next level of an upgrade costs, or null when it is at its highest. */
export function price(levels: Levels, upgrade: Upgrade): number | null {
  if (levels[upgrade] >= MAX_LEVEL[upgrade]) return null;
  const [first, growth] = PRICES[upgrade];
  return Math.round(first * Math.pow(growth, levels[upgrade]));
}

// --------------------------------------------------------------------------------------------------- the earth

/**
 * The layers of the earth, in the order the tunnel meets them: where each begins, centimetres, the picture of
 * its wall (src/images/wall_<n>.png), and how many coins a centimetre of it gives.
 */
const LAYERS = [
  { name: "topsoil", from: 0, rich: 0.2 },
  { name: "clay", from: 2000, rich: 0.25 },
  { name: "sand", from: 15000, rich: 0.32 },
  { name: "rock", from: 80000, rich: 0.4 },
  { name: "crystal", from: 400000, rich: 0.5 },
  { name: "deep", from: 1500000, rich: 0.64 },
];
/**
 * Where the six layers end (50 km), and how long each layer after them is: they come round again, each a fifth
 * richer. A mole that is looked after reaches clay in its first hours, sand on its first day, rock in a few
 * days, crystal in a week, the deep in two or three. The best lamp reaches 48 km, so the deep is where it ends.
 */
const DEEP_FROM = 5000000;
const DEEP_LENGTH = 5000000;

export type Layer = { index: number; picture: number; name: string; from: number; to: number; rich: number };

/** The layer at a place, centimetres. */
export function layerAt(cm: number): Layer {
  if (cm < DEEP_FROM) {
    let i = 0;
    while (i + 1 < LAYERS.length && cm >= LAYERS[i + 1]!.from) i++;
    const layer = LAYERS[i]!;
    return { index: i, picture: i, name: layer.name, from: layer.from, to: i + 1 < LAYERS.length ? LAYERS[i + 1]!.from : DEEP_FROM, rich: layer.rich };
  }
  const k = Math.floor((cm - DEEP_FROM) / DEEP_LENGTH);
  const picture = k % LAYERS.length;
  return { index: LAYERS.length + k, picture, name: LAYERS[picture]!.name, from: DEEP_FROM + k * DEEP_LENGTH, to: DEEP_FROM + (k + 1) * DEEP_LENGTH, rich: 0.64 * Math.pow(1.2, k + 1) };
}

/** The coins in the earth between two places, millimetres: the sum over the layers the stretch runs through. */
export function coinsBetween(fromMm: number, toMm: number): number {
  let coins = 0;
  let at = fromMm;
  // Bounded: a stretch that long would run through thousands of layers, and no lamp burns for it.
  for (let i = 0; i < 2000 && at < toMm; i++) {
    const layer = layerAt(Math.floor(at / CM));
    const end = Math.min(toMm, layer.to * CM);
    coins += ((end - at) / CM) * layer.rich;
    at = end;
  }
  return coins;
}

/** What the tunnel passes, each drawn at its place over the wall: the picture, where it begins, how wide it is. */
/**
 * The mole hangs a lantern from the tunnel's roof every so many centimetres, one to a display's width, the first
 * at LANTERN_AT. It hangs one when the tunnel has grown LANTERN_BACK past its place: it steps back to it. They
 * are for the eye and change nothing: how many hang follows from how long the tunnel is, millimetres.
 */
export const LANTERN_EVERY = 72;
export const LANTERN_AT = 36;
export const LANTERN_BACK = 18;
export const lanterns = (mm: number): number => Math.max(0, Math.floor((mm / CM - LANTERN_AT - LANTERN_BACK) / LANTERN_EVERY) + 1);

/** Where Gran's notes lie, centimetres: one near home, and one 20 m into every later soil. */
export const NOTES_AT = [180, 4000, 17000, 82000, 402000, 1502000];
/** Where Gran waits: 100 m into the deep. */
export const GRAN_AT = 1510000;

export const PIECES = [
  { name: "gran", cm: GRAN_AT, width: 24, y: 0, title: "a room, and a kettle on" },
  { name: "den", cm: -44, width: 44, y: 0, title: "home" },
  { name: "carrots", cm: 200, width: 14, y: 0, title: "carrots, from below" },
  { name: "post", cm: 500, width: 4, y: 0, title: "the foot of the garden fence" },
  { name: "pipe", cm: 3000, width: 8, y: 0, title: "a water pipe" },
  { name: "skeleton", cm: 12000, width: 50, y: 0, title: "something very old" },
] as const;

/** Where a place's name begins, centimetres, and the name: in turns, in one list. */
const PLACES: (number | string)[] = [
  0, "at home", 100, "under the lawn", 200, "under the carrots", 500, "under the garden fence", 800, "under the neighbour's lawn",
  1500, "under the road", 3000, "by the water pipe", 5000, "under the old oak", 12000, "by the old bones", 20000, "under the village",
  50000, "under the fields", 150000, "under the hills", 500000, "under the river", 2000000, "under the next town",
];

/**
 * Where the roof gave a little, the mole has set a beam under it, on a post: seen from the side, one post. A stretch of two displays' widths
 * has one at most, at a place the tunnel's seed chooses: so no more than one is in view. Never where a lantern
 * hangs, and none in a stretch where the tunnel passes something. The first stretch always has one: a new mole
 * sets a beam in its first metre. It sets one when the tunnel has grown BEAM_BACK past its place: it steps back
 * to it. Like the lanterns, beams are for the eye and change nothing.
 */
export const BEAM_EVERY = 144;
export const BEAM_WIDTH = 5;
export const BEAM_BACK = 29;

/** Where the beam of a stretch stands, centimetres: its left post. -1: the stretch has none. */
export function beamIn(seed: number, stretch: number): number {
  if (stretch < 0) return -1;
  const from = stretch * BEAM_EVERY;
  if (PIECES.some((p) => p.cm < from + BEAM_EVERY && p.cm + p.width > from)) return -1;
  const h = mix(seed ^ 0x3c6ef372, stretch);
  // Between the two lanterns of the stretch, clear of their pictures, which reach 13 columns to each side.
  return stretch > 0 && h % 3 === 0 ? -1 : from + 52 + ((h >>> 8) % 32);
}

/** The beam that stands between two places, centimetres, in a tunnel so long: where, or -1. */
export function beamBetween(seed: number, mm: number, fromCm: number, toCm: number): number {
  for (let s = Math.max(0, Math.floor(fromCm / BEAM_EVERY)); s <= Math.floor(toCm / BEAM_EVERY); s++) {
    const cm = beamIn(seed, s);
    if (cm >= 0 && cm + BEAM_WIDTH > fromCm && cm < toCm && (cm + BEAM_BACK) * CM <= mm) return cm;
  }
  return -1;
}

/** The beam the mole set while the tunnel grew from one length to another, millimetres: where, or -1. */
export function beamSet(seed: number, fromMm: number, toMm: number): number {
  const cm = beamIn(seed, Math.floor((toMm / CM - BEAM_BACK) / BEAM_EVERY));
  return cm >= 0 && (cm + BEAM_BACK) * CM > fromMm && (cm + BEAM_BACK) * CM <= toMm ? cm : -1;
}

/**
 * Starting over. An app cannot write its settings, so there is no button: there is a switch, and the app keeps
 * whether it has acted on it. `on`: the switch, or null when the bar did not say. `acted`: what was kept. The
 * burrow is begun anew once, when the switch is found on and was not acted on yet; the switch found off makes it
 * ready again. Not knowing the switch changes nothing: a burrow is never lost to a bar that did not answer.
 */
export function startOver(on: boolean | null, acted: boolean): { anew: boolean; acted: boolean } {
  if (on === null) return { anew: false, acted };
  return { anew: on && !acted, acted: on };
}

/** A name for a place, centimetres. */
export function placeName(cm: number): string {
  let name = "";
  for (let i = 0; i < PLACES.length && cm >= (PLACES[i] as number); i += 2) name = PLACES[i + 1] as string;
  return name;
}

/** A distance for the display: "0.4m", "12.3m", "123m", "1.24km". */
export function distance(mm: number): string {
  const m = Math.max(0, mm) / 1000;
  if (m < 100) return `${(Math.floor(m * 10) / 10).toFixed(1)}m`;
  if (m < 1000) return `${Math.floor(m)}m`;
  const km = m / 1000;
  return `${(Math.floor(km * 100) / 100).toFixed(km < 100 ? 2 : 0)}km`;
}

/**
 * A distance for the front display, where it stands left of the mole's cart and has 27 columns, five letters of
 * its font: in metres always. "0.4m", "12.3m", "123m", "1234m", and from ten kilometres on the number alone,
 * "15090": with its "m" it would be a letter too wide.
 */
export function metres(mm: number): string {
  const m = Math.max(0, mm) / 1000;
  return m < 100 ? `${(Math.floor(m * 10) / 10).toFixed(1)}m` : `${Math.floor(m)}${m < 10000 ? "m" : ""}`;
}

// --------------------------------------------------------------------------------------------------- the finds

/**
 * What each kind of find is worth, in the order of their animations (src/animations/find_<n>.anim, tools/art) and
 * of their names and lines (shared/words.ts). 0 worm, 1 acorn, 2 button, 3 coin, 4 key, 5 bone, 6 shell, 7 fern,
 * 8 ruby, 9 gem, 10 emerald, 11 boot, 12 bottle, 13 crown, 14 beetle, 15 ladybird, 16 ant, 17 snail, 18 coal,
 * 19 iron ore, 20 quartz, 21 gold nugget, 22 amethyst, 23 tulip bulb, 24 daffodil bulb, 25 vase, 26 ring,
 * 27 fish, 28 pearl, 29 pick, 30 skull, 31 sword, 32 shroom, 33 geode, 34 prism, 35 gear, 36 mask, 37 egg.
 */
export const VALUES = [
  4, 4, 8, 30, 18, 10, 16, 28, 600, 320, 110, 8, 20, 1500, 5, 6, 3, 9, 120,
  26, 22, 40, 90, 7, 12, 26, 120, 26, 200, 34, 40, 56, 60, 80, 130, 170, 220, 300,
];

/**
 * What lies in each soil: its kinds, each with how many finds in a hundred are of it, as one flat list. Every kind lies in one soil
 * only. The last is the soil's best: two in a hundred, and always the find of the soil's last stretch, so that
 * none can be missed.
 */
const LIES: number[][] = [
  // A kind and its share, in turns. Topsoil: what lives and grows near the top, and what was dropped there.
  [0, 20, 1, 16, 16, 14, 14, 12, 15, 12, 23, 12, 11, 12, 3, 2],
  // Clay: lost things, and what still crawls.
  [5, 22, 2, 18, 17, 16, 24, 14, 4, 16, 25, 12, 26, 2],
  // Sand: a sea was here once.
  [6, 26, 12, 22, 20, 20, 27, 16, 21, 14, 28, 2],
  // Rock: what the stone kept, and what somebody left in it.
  [7, 24, 19, 24, 29, 18, 30, 16, 31, 16, 9, 2],
  // Crystal: it glows down here.
  [32, 24, 33, 22, 22, 20, 10, 18, 34, 14, 8, 2],
  // The deep: warm, and somebody was here.
  [18, 34, 35, 30, 36, 22, 37, 12, 13, 2],
];

/** The best find of each soil: the one a stand in the gallery shows. */
export const BEST = LIES.map((lies) => lies[lies.length - 2]!);

/** The soil a kind of find lies in: its name. */
export const soilOf = (kind: number): string => LAYERS[LIES.findIndex((lies) => lies.some((k, i) => i % 2 === 0 && k === kind))]?.name ?? "";

/** Of a hundred stretches, so many hold a find. */
const FIND_CHANCE = 45;

/** A number that looks like chance and follows from the seed and a place: the same tunnel every time. */
export function mix(seed: number, n: number): number {
  let h = (seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * A find. `cm`: where it comes to lie, on the tunnel's floor. `back`: how far behind the tunnel's end that is
 * when it is found: right behind the mole, or a little further. `lies`: where it waits in the earth until then.
 * 0: in the roof over where it will lie: the mole digs on under it, and it drops. 1 and 2: in the earth ahead,
 * in its middle or low, as far ahead as the tunnel's end will be: the mole digs it out, and throws it back.
 */
export type Find = { segment: number; kind: number; cm: number; value: number; back: number; lies: number };

/** The first find lies here, before the tunnel's beginning: in the doorway of the mole's home. */
export const DOORWAY = 4;

/**
 * A new burrow has so many centimetres of tunnel already: the doorstep. The door stands free of earth, and the
 * mole steps out of it before it digs.
 */
export const PORCH = 20;

/**
 * The find in a stretch of the tunnel, or null. `cm` is where it lies. The first is always a worm, in the mole's
 * own doorway, so that a new mole finds something in its first minute.
 */
export function findIn(seed: number, segment: number): Find | null {
  if (segment < 0) return null;
  const h = mix(seed, segment);
  const layer = layerAt(segment * SEGMENT);
  const lies = LIES[layer.picture]!;
  // The last whole stretch of a soil holds its best find.
  const last = segment === Math.floor(layer.to / SEGMENT) - 1;
  if (segment > 0 && !last && h % 100 >= FIND_CHANCE) return null;
  let kind = lies[lies.length - 2]!;
  if (segment === 0) kind = 0;
  else if (!last) {
    let pick = (h >>> 8) % 100;
    for (let i = 0; i < lies.length; i += 2) {
      if (pick < lies[i + 1]!) {
        kind = lies[i]!;
        break;
      }
      pick -= lies[i + 1]!;
    }
  }
  const cm = segment * SEGMENT + (segment === 0 ? DOORWAY : (h >>> 16) % (SEGMENT - 9));
  // Where it waits and how far back it comes to lie: by another number, so that neither follows from its kind.
  const g = segment === 0 ? 0 : mix(seed ^ 0x51ed270b, segment);
  // Where the soils come round again, far below what a lamp reaches, the same thing is worth more.
  return { segment, kind, cm, value: Math.round(VALUES[kind]! * Math.max(1, layer.index - 4)), back: PASSED + 4 * (g % 3), lies: (g >>> 8) % 3 };
}

/** A find comes to lie at least this far behind the tunnel's end: its own width and the mole's length. */
export const PASSED = 24;

/**
 * Where a find is found, millimetres: when the tunnel's end is as far past where it will lie as it lies back.
 * From the roof it drops then, behind the mole. From the earth ahead the mole has just reached it.
 */
export const foundAt = (find: Find): number => (find.cm + find.back) * CM;

/** Where a find waits in the earth until it is found, centimetres: over where it will lie, or ahead of it. */
export const waitsAt = (find: Find): number => find.cm + (find.lies ? find.back : 0);

// ---------------------------------------------------------------------------------------------------- the trips

/** The mole walks so many millimetres a second: two kilometres an hour. */
export const WALK = 2000000 / 3600;
/** At home the lamp fills in the time it burns, but in no more than this: a night. */
const FILL_MAX_MS = 8 * 3600000;
/** A trip that would dig less than this is not set out on: the tunnel is beyond the lamp's reach. */
const WORTH = CM;
/** No more than this many trips are worked out at once: after years away the mole is simply where it then is. */
const TRIPS_MAX = 4000;

/** How long the mole walks so many millimetres, ms. */
const walkMs = (mm: number): number => (mm / WALK) * 1000;

/**
 * Near home the earth is loose: up to so many millimetres it is dug so many times as fast. A new mole has its
 * first find after eight seconds, and something to show for its first minutes.
 */
const LOOSE: [number, number][] = [[2000, 8], [5000, 3]];
/** A turn of the wheel while the mole digs is so much of its own digging at once, ms. */
export const STROKE_MS = 20000;

/** How fast the mole digs at a place, millimetres a second, and where that pace ends, millimetres. */
function paceAt(mm: number, levels: Levels): { v: number; until: number } {
  for (const [until, times] of LOOSE) if (mm < until) return { v: speed(levels) * times, until };
  return { v: speed(levels), until: Infinity };
}

/** A lamp's reach, millimetres: half of what the mole walks while it burns. Beyond it lies no trip out and back. */
export function lampReach(levels: Levels): number {
  return ((lampMs(levels) / 1000) * WALK) / 2;
}

/** With a full lamp, from home: the walk out and back leaves the oil to dig something worth the trip. */
export function reachable(mm: number, levels: Levels): boolean {
  const { v } = paceAt(mm, levels);
  return (((lampMs(levels) - 2 * walkMs(mm)) / (1 + v / WALK)) * v) / 1000 >= WORTH;
}

/** How long the lamp takes to fill at home from where it is, ms. */
export function fillMs(b: Burrow): number {
  const full = lampMs(b.levels);
  return Math.max(0, ((full - b.oil) * Math.min(full, FILL_MAX_MS)) / full);
}

/** A new burrow: the mole at its door, which is the end of its tunnel, the lamp full, nothing in its pockets. */
export function fresh(seed: number, now: number): Burrow {
  const levels: Levels = { claws: 0, lamp: 0, pockets: 0, cart: 0 };
  return { seed, mm: PORCH * CM, at: now, pos: 0, phase: "out", oil: lampMs(levels), bank: 0, pockets: 0, cart: [], left: [], levels, kinds: [], shown: 0, owned: 0, stands: 0, story: 0 };
}

/**
 * Digging at the end of the tunnel for at most `ms`, with `oil` in the lamp: how long it dug, how far the tunnel
 * then reaches, and whether the mole turned for home. It turns at the moment the oil left is the walk home, and
 * the walk home grows as it digs.
 */
function digFor(mm: number, oil: number, ms: number, levels: Levels): { ms: number; mm: number; turned: boolean } {
  let used = 0;
  // The paces along a tunnel are few: this ends long before the bound.
  for (let i = 0; i < 16 && used < ms; i++) {
    const { v, until } = paceAt(mm, levels);
    const turnIn = (oil - used - walkMs(mm)) / (1 + v / WALK);
    if (turnIn <= 0) return { ms: used, mm, turned: true };
    const paceIn = until === Infinity ? Infinity : ((until - mm) / v) * 1000;
    const dt = Math.min(turnIn, paceIn, ms - used);
    mm = dt === paceIn ? until : mm + (v * dt) / 1000;
    used += dt;
    if (dt === turnIn) return { ms: used, mm, turned: true };
  }
  return { ms: used, mm, turned: false };
}

/**
 * The tunnel grows from `b.mm` to `to`: the pockets fill as far as they hold, and what the mole finds is in the
 * cart or, when the cart is full, left where it lay.
 *
 * A long lamp with fast claws is thousands of stretches. They are not all looked at: the finds only until the
 * cart is full, and of the rest only the last LEFT_MAX, which are the ones the tunnel remembers.
 */
function gather(b: Burrow, to: number): Burrow {
  if (to <= b.mm) return b;
  const pockets = Math.min(pocketSize(b.levels), b.pockets + coinsBetween(b.mm, to));
  const room = cartSize(b.levels);
  const cart = b.cart.slice();
  let left = b.left;
  // The stretches whose find the tunnel reached on this run: after `b.mm`, up to `to`.
  let segment = Math.max(0, Math.floor(b.mm / CM / SEGMENT) - 1);
  const last = Math.floor(to / CM / SEGMENT);
  const reached = (s: number): Find | null => {
    const find = findIn(b.seed, s);
    return find && foundAt(find) > b.mm && foundAt(find) <= to ? find : null;
  };
  for (; segment <= last && cart.length < room; segment++) if (reached(segment)) cart.push(segment);
  if (segment <= last) {
    // The cart is full. From the far end back: the last things left behind, until the tunnel can remember no more.
    const more: number[] = [];
    for (let s = last; s >= segment && more.length < LEFT_MAX; s--) if (reached(s)) more.push(s);
    left = [...b.left, ...more.reverse()].slice(-LEFT_MAX);
  }
  return { ...b, mm: to, pockets, cart, left };
}

/** What the cart's finds are worth. */
export function cartValue(b: Burrow): number {
  let value = 0;
  for (const segment of b.cart) value += findIn(b.seed, segment)?.value ?? 0;
  return value;
}

/** The kinds found, with the kinds of these finds among them. The same list where none is new. */
function marked(b: Burrow, segments: number[]): number[] {
  let kinds = b.kinds;
  for (const segment of segments) {
    const kind = findIn(b.seed, segment)?.kind;
    if (kind !== undefined && !kinds.includes(kind)) kinds = [...kinds, kind];
  }
  return kinds;
}

/** What the mole carries goes into the bank: the whole coins in its pockets, and the cart's finds, whose kinds are found from now on. */
function unload(b: Burrow): { burrow: Burrow; gained: number } {
  const coins = Math.floor(b.pockets);
  const gained = coins + cartValue(b);
  return { burrow: { ...b, bank: b.bank + gained, pockets: b.pockets - coins, cart: [], kinds: marked(b, b.cart) }, gained };
}

/** The tunnel's length after `ms` of digging from `mm`, through the paces of the earth. */
function dugIn(mm: number, ms: number, levels: Levels): number {
  for (let i = 0; i < 16 && ms > 0; i++) {
    const { v, until } = paceAt(mm, levels);
    const paceIn = until === Infinity ? Infinity : ((until - mm) / v) * 1000;
    const dt = Math.min(ms, paceIn);
    mm = dt === paceIn ? until : mm + (v * dt) / 1000;
    ms -= dt;
  }
  return mm;
}

/**
 * A turn of the wheel forward while the mole digs: STROKE_MS of its own digging at once, coins, finds and all.
 * It costs no oil. At any other time it does nothing.
 */
export function stroke(b: Burrow, now: number): Burrow {
  const here = advance(b, now);
  if (here.phase !== "dig") return here;
  const mm = dugIn(here.mm, STROKE_MS, here.levels);
  return { ...gather(here, mm), pos: mm };
}

/**
 * The burrow as it stands at `now`. A lamp is one trip: the mole walks out to the end of the tunnel, digs, turns
 * for home while the oil still lights the way, and is home as the lamp goes out. There it unloads and sleeps
 * while the lamp fills, and then it sets out again. All of it follows from the record and the clock, so the mole
 * has made its trips whether the app was open or not.
 *
 * Each trip costs the same to work out however long it was, and no more than TRIPS_MAX of them are looked at.
 */
export function advance(b: Burrow, now: number): Burrow {
  if (now <= b.at) return b;
  let s = b;
  let t = b.at;
  for (let i = 0; i < TRIPS_MAX * 4 && t < now; i++) {
    const full = lampMs(s.levels);
    const left = now - t;
    if (s.phase === "home") {
      const need = fillMs(s);
      if (need > left) {
        s = { ...s, oil: s.oil + (left * full) / Math.min(full, FILL_MAX_MS) };
        t = now;
      } else if (need > 0) {
        s = { ...s, oil: full };
        t += need;
      } else if (reachable(s.mm, s.levels)) s = { ...s, phase: "out" };
      // The tunnel is beyond the lamp's reach: it stays, awake, until a better lamp.
      else t = now;
    } else if (s.phase === "out") {
      const need = walkMs(s.mm - s.pos);
      // Not the oil to get there and home with any left to dig by: it turns for home where it is.
      if (s.oil - need <= walkMs(s.mm)) s = { ...s, phase: "back" };
      else if (need > left) {
        s = { ...s, pos: s.pos + (left / 1000) * WALK, oil: s.oil - left };
        t = now;
      } else {
        s = { ...s, pos: s.mm, oil: s.oil - need, phase: "dig" };
        t += need;
      }
    } else if (s.phase === "dig") {
      const dug = digFor(s.mm, s.oil, left, s.levels);
      s = { ...gather(s, dug.mm), pos: dug.mm, oil: s.oil - dug.ms, phase: dug.turned ? "back" : "dig" };
      t = dug.turned ? t + dug.ms : now;
    } else {
      const need = walkMs(s.pos);
      if (need > left) {
        s = { ...s, pos: s.pos - (left / 1000) * WALK, oil: Math.max(0, s.oil - left) };
        t = now;
      } else {
        // Home, as the lamp goes out: it unloads.
        s = unload({ ...s, pos: 0, oil: Math.max(0, s.oil - need), phase: "home" }).burrow;
        t += need;
      }
    }
  }
  return { ...s, at: now };
}

/**
 * OK: the lamp is full at once, wherever the mole is. Out in the tunnel what it carries also goes into the bank
 * on the spot, and a mole on its way home turns round. At home it wakes, and sets out. `gained` is what came
 * into the bank by this press.
 */
export function fill(b: Burrow, now: number): { burrow: Burrow; gained: number } {
  const here = advance(b, now);
  const oil = lampMs(here.levels);
  if (here.phase === "home") return { burrow: { ...here, oil }, gained: 0 };
  const { burrow, gained } = unload(here);
  return { burrow: { ...burrow, oil, phase: "out" }, gained };
}

/**
 * The things left behind between two places, centimetres. A find lies within its own stretch of the tunnel, so
 * only the stretches that reach into the place are asked for theirs. The list is a hundred long and a find is
 * some work to work out: asked of every one, at every turn of the wheel, the display fell seconds behind the
 * wheel.
 */
export function leftBetween(b: Burrow, fromCm: number, toCm: number): Find[] {
  const there: Find[] = [];
  for (const segment of b.left) {
    if ((segment + 1) * SEGMENT <= fromCm || segment * SEGMENT >= toCm) continue;
    const find = findIn(b.seed, segment);
    if (find && find.cm + 9 > fromCm && find.cm < toCm) there.push(find);
  }
  return there;
}

/** OK while looking back: what lies between two places is picked up, straight into the bank. */
export function pickUp(b: Burrow, fromCm: number, toCm: number): { burrow: Burrow; gained: number; count: number } {
  const taken = leftBetween(b, fromCm, toCm);
  if (taken.length === 0) return { burrow: b, gained: 0, count: 0 };
  let gained = 0;
  for (const find of taken) gained += find.value;
  const segments = taken.map((find) => find.segment);
  return { burrow: { ...b, bank: b.bank + gained, left: b.left.filter((segment) => !segments.includes(segment)), kinds: marked(b, segments) }, gained, count: taken.length };
}

/** An upgrade is bought, if the bank holds its price. The mole has dug up to now with what it had. */
export function buy(b: Burrow, upgrade: Upgrade, now: number): Burrow | null {
  const cost = price(b.levels, upgrade);
  if (cost === null || b.bank < cost) return null;
  const here = advance(b, now);
  return { ...here, bank: here.bank - cost, levels: { ...here.levels, [upgrade]: here.levels[upgrade] + 1 } };
}

// --------------------------------------------------------------------------------------------------- the burrow

/**
 * The furniture of the burrow, in the order the wheel moves through it, and what each piece costs. Bought once.
 * It changes nothing but the room.
 */
export const FURNITURE = ["rug", "bed", "table", "plant", "shelf", "stove", "chair", "picture"] as const;
export type Piece = (typeof FURNITURE)[number];
export const FURNITURE_PRICES = [3, 12, 60, 300, 1500, 6000, 30000, 120000];

/** A piece of furniture is in the burrow. */
export const owns = (b: Burrow, piece: Piece): boolean => (b.owned & (1 << FURNITURE.indexOf(piece))) !== 0;

/** A piece of furniture is bought, if it is not there yet and the bank holds its price. Nothing else changes. */
export function furnish(b: Burrow, piece: Piece, now: number): Burrow | null {
  const cost = FURNITURE_PRICES[FURNITURE.indexOf(piece)]!;
  if (owns(b, piece) || b.bank < cost) return null;
  const here = advance(b, now);
  return { ...here, bank: here.bank - cost, owned: here.owned | (1 << FURNITURE.indexOf(piece)) };
}

/**
 * A stand in the gallery is bought, for the best find of one soil: once, and it changes nothing but the gallery.
 * What each costs, in the order of the soils.
 */
export const STAND_PRICES = [100, 500, 2500, 12000, 60000, 250000];
export function stand(b: Burrow, soil: number, now: number): Burrow | null {
  const cost = STAND_PRICES[soil]!;
  if ((b.stands >> soil) & 1 || b.bank < cost) return null;
  const here = advance(b, now);
  return { ...here, bank: here.bank - cost, stands: here.stands | (1 << soil) };
}

/**
 * How far the story has got by what the tunnel has reached: the notes it has come by, 0 to 6, and 7 once it has
 * reached Gran. A note pays nothing and is never left behind: the mole has it, and the next OK shows it.
 */
export const storyAt = (b: Burrow): number => NOTES_AT.filter((cm) => b.mm >= cm * CM).length + (b.mm >= GRAN_AT * CM ? 1 : 0);

/**
 * The finds that are still to be found and wait between two places, centimetres: in the roof, ahead of the mole
 * and over it, until it has dug on under them; or in the earth ahead, until it has reached them.
 */
export function ahead(b: Burrow, fromCm: number, toCm: number): Find[] {
  const there: Find[] = [];
  for (let s = Math.max(0, Math.floor((fromCm - 8) / SEGMENT) - 2); s <= Math.floor(toCm / SEGMENT); s++) {
    const find = findIn(b.seed, s);
    if (find && foundAt(find) > b.mm && waitsAt(find) + 9 > fromCm && waitsAt(find) < toCm) there.push(find);
  }
  return there;
}

/**
 * The finds the tunnel reached between two moments of its length, millimetres: the ones that have just dropped.
 * For the display, which shows a find fall as it is found. Not for a long stretch: at most a hundred of them.
 */
export function foundBetween(seed: number, fromMm: number, toMm: number): Find[] {
  const found: Find[] = [];
  const last = Math.floor(toMm / CM / SEGMENT);
  for (let s = Math.max(0, last - 100, Math.floor(fromMm / CM / SEGMENT) - 1); s <= last; s++) {
    const find = findIn(seed, s);
    if (find && foundAt(find) > fromMm && foundAt(find) <= toMm) found.push(find);
  }
  return found;
}

// ---------------------------------------------------------------------------------------------------- the face

/** The centimetre the mole is digging comes out in three bites: when so many millimetres of it are done. */
const BITE_AT = [2.5, 5, 7.5];
/** The six orders three bites can come in, one after another: which part of the face (0 the top, 1 the middle, 2 the bottom) goes when. */
const ORDERS = [0, 1, 2, 0, 2, 1, 1, 0, 2, 1, 2, 0, 2, 0, 1, 2, 1, 0];

/**
 * Which bites of the centimetre being dug are out: 1 the top of the face, 2 its middle, 4 its bottom. Their order
 * follows from the seed and the place, so it changes from one centimetre to the next and is the same every time
 * it is asked. A bite that is out stays out: when all three are, the tunnel is a centimetre longer, and that is
 * the same face one further on.
 */
export function bites(seed: number, mm: number): number {
  const cm = Math.floor(mm / CM);
  const order = (mix(seed ^ 0x5bd1e995, cm) % 6) * 3;
  let out = 0;
  for (let i = 0; i < BITE_AT.length; i++) if (mm - cm * CM >= BITE_AT[i]!) out |= 1 << ORDERS[order + i]!;
  return out;
}

/**
 * The display is not redrawn sooner than this after it was, however fast the mole is. A little under the second
 * a bite takes at the first claws: were it the whole second, a redraw that came a moment late would push the next
 * one past its bite, and the last bite of a centimetre would never be seen.
 */
export const REDRAW_MS = 900;

/**
 * When the screen next changes, for a burrow as it stands at `now`. Digging: a bite is out of the face, or the
 * tunnel is a centimetre longer. Walking: the mole is somewhere else all the time. Not sooner than REDRAW_MS from
 * now either way. At home: when the lamp is full and the mole sets out; never, where the tunnel is beyond the
 * lamp's reach.
 */
export function nextChange(here: Burrow, now: number): number {
  if (here.phase === "home") {
    const need = fillMs(here);
    return need > 0 ? now + need : reachable(here.mm, here.levels) ? now + REDRAW_MS : Infinity;
  }
  if (here.phase !== "dig") return now + REDRAW_MS;
  const part = here.mm % CM;
  const to = BITE_AT.find((at) => at > part) ?? CM;
  return Math.max(now + REDRAW_MS, now + ((to - part) / paceAt(here.mm, here.levels).v) * 1000);
}

// ------------------------------------------------------------------------------------------------- what is kept

const count = (value: unknown, max = Number.MAX_SAFE_INTEGER): number => (typeof value === "number" && isFinite(value) && value >= 0 ? Math.min(max, Math.floor(value)) : 0);
const segments = (value: unknown, max: number): number[] => (Array.isArray(value) ? value.filter((s) => typeof s === "number" && isFinite(s) && s >= 0).map(Math.floor).slice(-max) : []);

/**
 * What was kept, as a burrow, or a fresh one where nothing was or it is not ours. A moment that lies ahead of the
 * clock was written under a clock that has since been set back: the mole has dug nothing since.
 */
export function recall(text: string | null, seed: number, now: number): Burrow {
  let saved: Partial<Burrow> | null = null;
  try {
    saved = JSON.parse(text ?? "null") as Partial<Burrow> | null;
  } catch {
    // Not ours: as if nothing was kept.
  }
  if (!saved || typeof saved !== "object" || typeof saved.mm !== "number" || !isFinite(saved.mm) || saved.mm < 0) return fresh(seed, now);
  const kept = (saved.levels ?? {}) as Partial<Levels>;
  const levels: Levels = { claws: count(kept.claws, MAX_LEVEL.claws), lamp: count(kept.lamp, MAX_LEVEL.lamp), pockets: count(kept.pockets, MAX_LEVEL.pockets), cart: count(kept.cart, MAX_LEVEL.cart) };
  const at = typeof saved.at === "number" && isFinite(saved.at) && saved.at <= now ? saved.at : now;
  const full = lampMs(levels);
  const amount = (value: unknown, max: number): number => (typeof value === "number" && isFinite(value) && value >= 0 ? Math.min(value, max) : 0);
  // A record from before the mole made trips: it dug where the tunnel ended while its lamp burned, and slept there.
  // Now it is at home when its lamp is out.
  const old = saved as { lampUntil?: unknown };
  const lit = typeof old.lampUntil === "number" && isFinite(old.lampUntil) ? old.lampUntil - at : 0;
  const phase: Phase = saved.phase === "home" || saved.phase === "out" || saved.phase === "dig" || saved.phase === "back" ? saved.phase : lit > 0 ? "dig" : "home";
  return {
    seed: count(saved.seed) || seed,
    mm: saved.mm,
    at,
    pos: phase === "home" ? 0 : saved.phase === phase ? amount(saved.pos, saved.mm) : saved.mm,
    phase,
    oil: saved.phase === phase ? amount(saved.oil, full) : amount(lit, full),
    bank: count(saved.bank),
    pockets: typeof saved.pockets === "number" && isFinite(saved.pockets) && saved.pockets >= 0 ? Math.min(saved.pockets, pocketSize(levels)) : 0,
    cart: segments(saved.cart, cartSize(levels)),
    left: segments(saved.left, LEFT_MAX),
    levels,
    kinds: [...new Set(segments(saved.kinds, VALUES.length).filter((kind) => kind < VALUES.length))],
    shown: count(saved.shown, VALUES.length),
    owned: count(saved.owned, (1 << FURNITURE.length) - 1),
    stands: count(saved.stands, (1 << STAND_PRICES.length) - 1),
    story: count(saved.story, NOTES_AT.length + 1),
  };
}
