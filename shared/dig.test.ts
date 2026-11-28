// The rules of Burrow, held to what docs/DESIGN.md says. Run with `npm test` (Node's own test runner; it reads
// TypeScript as it is, so there is nothing to install or build).

import assert from "node:assert/strict";
import { test } from "node:test";
import { BASE_SPEED, PORCH, BEAM_BACK, BEAM_EVERY, BEAM_WIDTH, BEST, CM, FURNITURE, FURNITURE_PRICES, GRAN_AT, NOTES_AT, PIECES as SIGHTS, STAND_PRICES, LEFT_MAX, MAX_LEVEL, SEGMENT, STROKE_MS, UPGRADES, VALUES, WALK, advance, ahead, bites, buy, cartSize, cartValue, coinsBetween, distance, fill, fillMs, findIn, fresh, furnish, lampMs, lampReach, layerAt, metres, beamBetween, beamIn, beamSet, foundAt, foundBetween, leftBetween, nextChange, owns, pickUp, placeName, pocketSize, price, reachable, recall, speed, stand, startOver, storyAt, stroke, waitsAt } from "./dig.ts";
import { FINDS as FIND_WORDS, GRAN as GRAN_WORDS, NOTES as NOTE_WORDS, PIECES as PIECE_WORDS, STAND_LINE, UPGRADE_LINES, row, rows } from "./words.ts";

const FINDS = rows(FIND_WORDS) as [string, string][];
const PIECES = rows(PIECE_WORDS) as [string, string][];
const NOTES = rows(NOTE_WORDS);
const GRAN = rows(GRAN_WORDS).map((line) => line[0]!);
import type { Burrow, Upgrade } from "./dig.ts";

const SEED = 12345;
const MINUTE = 60000;
const HOUR = 60 * MINUTE;
/** Where the earth is loose no longer: most of what is told here begins there, at the pace that then holds. */
const FIRM = 5000;
/** A burrow that began at 0 and has dug through the loose earth, with something changed. */
const burrow = (change: Partial<Burrow> = {}): Burrow => ({ ...fresh(SEED, 0), phase: "dig", mm: FIRM, pos: FIRM, ...change });
const keep = (b: Burrow): string => JSON.stringify(b);
const near = (a: number, b: number, by = 1e-6): boolean => Math.abs(a - b) <= by;
/** The first trip of a new mole: it digs for so long before it turns, and the tunnel is then so long. */
const FIRST_DIG = (30 * MINUTE - (FIRM / WALK) * 1000) / (1 + BASE_SPEED / WALK);
const FIRST_MM = FIRM + (BASE_SPEED * FIRST_DIG) / 1000;

test("a lamp is one trip: the mole digs, turns for home while the lamp still lights the way, and is home as it goes out", () => {
  const b = burrow();
  assert.equal(BASE_SPEED, 2.5);
  assert.equal(advance(b, 4000).mm, FIRM + CM, "a centimetre in four seconds");
  assert.equal(advance(b, 10 * MINUTE).mm, FIRM + 1500);
  assert.equal(lampMs(b.levels), 30 * MINUTE, "half an hour of oil at first");
  // It turns when the oil left is the walk home: after 29 minutes and 43 seconds, with 4.46 m dug and 17 seconds to walk.
  assert.ok(near(FIRST_MM - FIRM, 4457.4, 0.1) && near((30 * MINUTE - FIRST_DIG) / 1000, 17.02, 0.01));
  const digging = advance(b, FIRST_DIG - 1000);
  assert.deepEqual([digging.phase, digging.pos === digging.mm], ["dig", true]);
  const walking = advance(b, FIRST_DIG + 4000);
  assert.equal(walking.phase, "back");
  assert.ok(near(walking.mm, FIRST_MM) && near(walking.pos, FIRST_MM - 4 * WALK) && near(walking.oil, 30 * MINUTE - FIRST_DIG - 4000, 1e-3), "four seconds on its way, and the oil for the rest of it");
  assert.equal(advance(b, 30 * MINUTE - 100).phase, "back", "still a step from its door");
  const home = advance(b, 30 * MINUTE + 1);
  assert.deepEqual([home.phase, home.pos, home.at], ["home", 0, 30 * MINUTE + 1]);
  assert.ok(home.oil < 2 && near(home.mm, FIRST_MM), "home as the lamp goes out, and the tunnel is as long as it dug it");
});

test("at home the mole unloads and sleeps while the lamp fills, and then it sets out again by itself", () => {
  const b = burrow();
  const carried = advance(b, FIRST_DIG + 1000);
  const home = advance(b, 30 * MINUTE + 1);
  assert.equal(home.bank, Math.floor(carried.pockets) + cartValue(carried), "what it carried is in the bank");
  assert.deepEqual([home.cart, home.pockets < 1], [[], true]);
  assert.deepEqual(home.left, carried.left, "what it could not carry still lies in the tunnel");
  // The lamp fills in the time it burns, but in no more than eight hours.
  assert.ok(near(fillMs(home), 30 * MINUTE, 2));
  assert.ok(near(advance(b, 45 * MINUTE).oil, 15 * MINUTE, 1) && advance(b, 45 * MINUTE).phase === "home");
  assert.ok(near(fillMs({ ...home, levels: { ...home.levels, lamp: 7 } }), 8 * HOUR, 1), "the 48 hour lamp fills in a night");
  // Full after an hour: seventeen seconds of walking out, and it digs where it stopped.
  assert.equal(advance(b, HOUR + 4000).phase, "out");
  const again = advance(b, HOUR + 20000);
  assert.equal(again.phase, "dig");
  assert.ok(again.mm > FIRST_MM && again.mm < FIRST_MM + 4 * BASE_SPEED);
  // The second trip is shorter by the walk both ways.
  const second = advance(b, 2 * HOUR).mm - FIRST_MM;
  assert.ok(near(second, (((30 * MINUTE - 2 * (FIRST_MM / WALK) * 1000) / (1 + BASE_SPEED / WALK)) * BASE_SPEED) / 1000, 0.5) && second < FIRST_MM - FIRM - 50, `${Math.round(second)} mm on the second trip`);
});

test("time away is worked out the same whether it is looked at once or many times", () => {
  const b = burrow({ levels: { claws: 3, lamp: 1, pockets: 2, cart: 2 } });
  const once = advance(b, 7 * 24 * HOUR);
  let stepped = b;
  for (let now = 0; now <= 7 * 24 * HOUR; now += 37 * MINUTE) stepped = advance(stepped, now);
  stepped = advance(stepped, 7 * 24 * HOUR);
  assert.ok(near(stepped.mm, once.mm, 1e-3) && near(stepped.pos, once.pos, 1e-3) && near(stepped.oil, once.oil, 1), `${stepped.mm} and ${once.mm}`);
  assert.deepEqual([stepped.phase, stepped.bank, stepped.cart, stepped.left], [once.phase, once.bank, once.cart, once.left]);
  assert.ok(once.bank > 0 && once.mm > 100000, "a week of trips: the bank filled by itself, and the tunnel is long");
  // A clock set back moves nothing.
  assert.equal(advance(once, 3 * HOUR), once);
  // The app works it out second by second, each time from where it got: deep down, with the best claws, a full
  // cart and a list of things left behind that fills, three hours give the same as at once.
  const deep = burrow({ mm: 9000000, pos: 9000000, oil: 5 * HOUR, levels: { claws: 12, lamp: 6, pockets: 6, cart: 3 } });
  const whole = advance(deep, 3 * HOUR);
  let bySeconds = deep;
  for (let now = 1000; now <= 3 * HOUR; now += 1000) bySeconds = advance(bySeconds, now);
  assert.ok(near(bySeconds.mm, whole.mm, 1e-3) && near(bySeconds.oil, whole.oil, 1) && near(bySeconds.pockets, whole.pockets, 1e-3), `${bySeconds.mm} and ${whole.mm}`);
  assert.deepEqual([bySeconds.phase, bySeconds.bank, bySeconds.cart, bySeconds.left], [whole.phase, whole.bank, whole.cart, whole.left]);
  assert.ok(whole.cart.length === cartSize(deep.levels) && whole.left.length > 20 && whole.mm > deep.mm + 20000, `the cart full, ${whole.left.length} left behind, ${Math.round((whole.mm - deep.mm) / 1000)} m on`);
});

test("the lamp is the mole's reach: where the walk out and back leaves nothing to dig by, it stays home", () => {
  const levels = burrow().levels;
  assert.deepEqual([0, 1, 3, 7].map((lamp) => Math.round(lampReach({ ...levels, lamp }) / 1e6)), [0.5, 1, 4, 48].map(Math.round), "kilometres: half an hour reaches 500 m, 48 hours 48 km");
  assert.equal(Math.round(lampReach(levels)), 500000);
  assert.deepEqual([reachable(490000, levels), reachable(499500, levels), reachable(600000, levels), reachable(600000, { ...levels, lamp: 1 })], [true, false, false, true]);
  // At home with a full lamp and the tunnel too long: it stays, and nothing changes until a better lamp.
  const stuck = burrow({ mm: 600000, pos: 0, phase: "home", oil: 30 * MINUTE });
  assert.deepEqual(advance(stuck, 5 * HOUR), { ...stuck, at: 5 * HOUR });
  assert.equal(nextChange(stuck, 0), Infinity);
  const better = buy({ ...stuck, bank: 60 }, "lamp", MINUTE)!;
  assert.deepEqual([better.bank, better.levels.lamp, better.phase], [0, 1, "home"]);
  assert.equal(advance(better, MINUTE + 31 * MINUTE).phase, "out", "the new lamp fills, and then it sets out");
  // A burrow nobody touches comes to rest a little short of the first lamp's reach.
  const rest = advance(fresh(SEED, 0), 60 * 24 * HOUR);
  assert.ok(rest.mm > 495000 && rest.mm < 500000 && rest.phase === "home", `${distance(rest.mm)} after two months`);
  assert.equal(advance(rest, 90 * 24 * HOUR).mm, rest.mm);
});

test("close to its reach a lamp is mostly walking", () => {
  const far = burrow({ mm: 400000, pos: 0, phase: "home", oil: 30 * MINUTE });
  const trip = advance(far, 30 * MINUTE);
  assert.equal(trip.phase, "home");
  // 12 minutes out, 12 back, 6 to dig: 0.9 m instead of 4.5.
  assert.ok(trip.mm - far.mm > 850 && trip.mm - far.mm < 950, `${Math.round(trip.mm - far.mm)} mm`);
});

test("better claws dig faster, a better lamp burns longer, and each has a highest level", () => {
  const levels = burrow().levels;
  assert.equal(speed({ ...levels, claws: 1 }), 2.5 * 1.15);
  assert.ok(Math.abs(speed({ ...levels, claws: MAX_LEVEL.claws }) - 40.9) < 0.1, "the best claws: four pixels a second");
  assert.equal(lampMs({ ...levels, lamp: 1 }), HOUR);
  assert.equal(lampMs({ ...levels, lamp: MAX_LEVEL.lamp }), 48 * HOUR);
  assert.deepEqual([pocketSize(levels), pocketSize({ ...levels, pockets: 3 })], [30, 240]);
  assert.deepEqual([cartSize(levels), cartSize({ ...levels, cart: MAX_LEVEL.cart })], [3, 42]);
  for (const upgrade of UPGRADES) assert.equal(price({ ...levels, [upgrade]: MAX_LEVEL[upgrade] }, upgrade), null, upgrade);
});

test("the tunnel is the same every time: what lies in it follows from the seed and the place", () => {
  const worm = findIn(SEED, 0)!;
  assert.deepEqual([worm.kind, worm.cm, worm.value], [0, 4, 4], "the first find is always a worm, in the roof over the doorstep");
  assert.deepEqual(findIn(999, 0), { ...worm }, "whatever the seed");
  for (let s = 0; s < 400; s++) {
    assert.deepEqual(findIn(SEED, s), findIn(SEED, s));
    const find = findIn(SEED, s);
    if (find && s > 0) assert.ok(find.cm >= s * SEGMENT && find.cm + 9 <= (s + 1) * SEGMENT, `the find of stretch ${s} lies within it`);
  }
  const held = Array.from({ length: 1000 }, (_, s) => findIn(SEED, s + 1)).filter(Boolean).length;
  assert.ok(held > 380 && held < 520, `${held} of 1000 stretches hold a find: about 45 in a hundred`);
  assert.notDeepEqual(Array.from({ length: 40 }, (_, s) => findIn(1, s + 1)?.kind), Array.from({ length: 40 }, (_, s) => findIn(2, s + 1)?.kind), "another seed, another tunnel");
  assert.equal(findIn(SEED, -1), null);
});

test("the layers follow one another, each longer than the last, and come round again deeper down", () => {
  assert.deepEqual([layerAt(0).name, layerAt(1999).name, layerAt(2000).name, layerAt(15000).name, layerAt(80000).name, layerAt(400000).name, layerAt(1500000).name], ["topsoil", "topsoil", "clay", "sand", "rock", "crystal", "deep"]);
  const deep = layerAt(5000000);
  assert.deepEqual([deep.index, deep.picture, deep.name, deep.from, deep.to], [6, 0, "topsoil", 5000000, 10000000]);
  assert.equal(layerAt(10000000).picture, 1);
  assert.ok(deep.rich > layerAt(4999999).rich, "and richer than the last of the six");
  // 10 cm of soil and 10 cm of clay, across the place where they meet.
  assert.ok(Math.abs(coinsBetween(19900, 20100) - (10 * 0.2 + 10 * 0.25)) < 1e-9);
  assert.equal(coinsBetween(500, 500), 0);
});

test("the pockets fill as far as they hold, and the earth moved after that is only dirt", () => {
  // 29 minutes of soil: 435 cm at a fifth of a coin each is 87 coins, and the pockets hold 30.
  assert.equal(advance(burrow(), 29 * MINUTE).pockets, 30);
  assert.ok(near(advance(burrow(), 4 * MINUTE).pockets, 12, 1e-9), "60 cm: 12 coins");
  assert.equal(advance(burrow({ levels: { claws: 0, lamp: 0, pockets: 2, cart: 0 } }), 29 * MINUTE).pockets, 87);
});

test("the cart takes what the mole finds until it is full; the rest stays where it lay, the latest hundred of it", () => {
  const all = (toCm: number): number[] => Array.from({ length: Math.ceil(toCm / SEGMENT) + 1 }, (_, s) => s).filter((s) => { const f = findIn(SEED, s); return f !== null && foundAt(f) > FIRM && foundAt(f) <= toCm * CM; });
  const after = advance(burrow(), 29 * MINUTE);
  const found = all(FIRM / CM + 435);
  assert.ok(found.length > 5, `${found.length} finds in 4.35 m`);
  assert.deepEqual(after.cart, found.slice(0, 3), "the first three, in a cart for three");
  assert.deepEqual(after.left, found.slice(3), "the others left behind, in the order they were passed");
  // A bigger cart leaves less.
  assert.equal(advance(burrow({ levels: { claws: 0, lamp: 0, pockets: 0, cart: 2 } }), 29 * MINUTE).cart.length, Math.min(8, found.length));
  // The best claws and lamp, 40 hours into a trip: thousands of finds passed, a hundred remembered, the last ones.
  const far = advance(burrow({ levels: { claws: 20, lamp: 7, pockets: 0, cart: 0 }, oil: 48 * HOUR }), 40 * HOUR);
  assert.equal(far.phase, "dig");
  assert.equal(far.left.length, LEFT_MAX);
  const passed = all(Math.floor(far.mm / CM));
  assert.ok(passed.length > 5000, `${passed.length} finds passed`);
  assert.deepEqual(far.left, passed.slice(-LEFT_MAX));
  assert.deepEqual(far.cart, passed.slice(0, 3));
});

test("a month away with the best of everything is worked out at once, not centimetre by centimetre", () => {
  const b = burrow({ levels: { claws: 20, lamp: 7, pockets: 20, cart: 9 }, oil: 48 * HOUR });
  const began = Date.now();
  const after = advance(b, 30 * 24 * HOUR);
  assert.ok(Date.now() - began < 200, "in well under a second");
  // Twelve trips of 48 hours and 8 of filling the lamp. The first digs 6.6 km; the later ones are mostly walking,
  // and the tunnel comes close to the 48 km the best lamp reaches.
  assert.ok(near(advance(b, 46 * HOUR).mm, FIRM + (speed(b.levels) * (48 * 3600 - FIRM / WALK)) / (1 + speed(b.levels) / WALK), 1), "the first trip");
  assert.ok(after.mm > 35e6 && after.mm < 48e6, `${distance(after.mm)}`);
  assert.ok(after.bank > 1e6, "and the mole brought it all home");
});

test("OK fills the lamp at once: out in the tunnel it banks on the spot, on the way home it turns the mole round, at home it wakes it", () => {
  // While it digs.
  const before = advance(burrow(), 10 * MINUTE);
  const { burrow: after, gained } = fill(burrow(), 10 * MINUTE);
  assert.equal(gained, Math.floor(before.pockets) + cartValue(before));
  assert.ok(gained > 0);
  assert.deepEqual([after.bank, after.cart, after.oil, after.mm], [gained, [], 30 * MINUTE, before.mm]);
  assert.ok(after.pockets < 1, "what is left of a coin stays in the pocket");
  assert.deepEqual(after.left, before.left, "what was left behind is still there");
  assert.deepEqual([advance(after, 10 * MINUTE + 4000).phase, advance(after, 10 * MINUTE + 4000).mm], ["dig", before.mm + CM], "it digs on where it is");
  // On the way home: it turns round, walks back to the end of the tunnel and digs.
  const turned = fill(burrow(), FIRST_DIG + 5000).burrow;
  assert.deepEqual([turned.phase, turned.oil], ["out", 30 * MINUTE]);
  assert.ok(near(turned.pos, FIRST_MM - 5 * WALK));
  assert.equal(advance(turned, FIRST_DIG + 5000 + 2000).phase, "out");
  assert.deepEqual([advance(turned, FIRST_DIG + 5000 + 6000).phase, advance(turned, FIRST_DIG + 5000 + 6000).mm > FIRST_MM], ["dig", true]);
  // At home, asleep: nothing more to bank, and it sets out at once.
  const woken = fill(burrow(), 40 * MINUTE);
  assert.deepEqual([woken.gained, woken.burrow.oil, woken.burrow.bank], [0, 30 * MINUTE, advance(burrow(), 40 * MINUTE).bank]);
  assert.equal(advance(woken.burrow, 40 * MINUTE + 1000).phase, "out");
});

test("what is left behind in a place is found without asking every stretch of the list, and is the same", () => {
  // A hundred stretches that hold a find, as the list of things left behind may be long.
  const left: number[] = [];
  for (let segment = 0; left.length < 100; segment++) if (findIn(SEED, segment)) left.push(segment);
  const b = burrow({ left });
  const all = left.map((segment) => findIn(SEED, segment)!);
  const last = all[all.length - 1]!.cm;
  // Every place the display can show, a centimetre apart, and a few of other widths: the same finds as asking all.
  for (let from = -80; from < last + 80; from++) {
    for (const wide of from % 50 === 0 ? [1, 9, 24, 72, 500] : [72]) {
      const slow = all.filter((find) => find.cm + 9 > from && find.cm < from + wide).map((find) => find.segment);
      assert.deepEqual(leftBetween(b, from, from + wide).map((find) => find.segment), slow, `from ${from}, ${wide} wide`);
    }
  }
  // A find never lies outside its own stretch, with room for its nine columns: that is what the short way rests on.
  for (const find of all) assert.ok(find.cm >= find.segment * 24 && find.cm + 9 <= (find.segment + 1) * 24, `stretch ${find.segment}: ${find.cm}`);
  assert.deepEqual([leftBetween(b, last + 9, last + 500), leftBetween(b, -500, -9)], [[], []]);
});

test("looking back, OK picks up what lies on the screen, and nothing else", () => {
  const b = advance(burrow(), 29 * MINUTE);
  const first = findIn(SEED, b.left[0]!)!;
  assert.deepEqual(leftBetween(b, first.cm, first.cm + 1).map((f) => f.segment), [first.segment]);
  const { burrow: after, gained, count } = pickUp(b, first.cm - 30, first.cm + 30);
  assert.ok(count >= 1 && gained >= first.value);
  assert.equal(after.bank, gained);
  assert.equal(after.left.includes(first.segment), false);
  assert.equal(after.left.length, b.left.length - count);
  assert.deepEqual(pickUp(after, first.cm - 30, first.cm + 30), { burrow: after, gained: 0, count: 0 }, "a second time there is nothing");
  assert.deepEqual(after.cart, b.cart, "the cart is not touched");
});

test("an upgrade is bought with what is in the bank, and counts from that moment", () => {
  assert.equal(price(burrow().levels, "claws"), 4);
  assert.equal(buy(burrow({ bank: 3 }), "claws", MINUTE), null, "three coins are not four");
  const bought = buy(burrow({ bank: 10 }), "claws", MINUTE)!;
  assert.deepEqual([bought.bank, bought.levels.claws, bought.mm], [6, 1, FIRM + 150], "a minute of digging with the old claws first");
  assert.ok(near(advance(bought, 2 * MINUTE).mm, FIRM + 150 + 60 * 2.5 * 1.15), "and a minute with the new");
  assert.ok(near(bought.oil, 29 * MINUTE), "the lamp has the oil it had");
  assert.equal(price(bought.levels, "claws"), 9);
  const prices = (upgrade: Upgrade): number[] => [0, 1, 2, 3].map((level) => price({ ...burrow().levels, [upgrade]: level }, upgrade)!);
  assert.deepEqual([prices("lamp"), prices("pockets"), prices("cart")], [[60, 276, 1270, 5840], [10, 22, 48, 106], [12, 29, 69, 166]]);
  assert.equal(buy(burrow({ bank: 1e9, levels: { claws: 20, lamp: 0, pockets: 0, cart: 0 } }), "claws", 0), null, "the best claws are the best");
});

test("a find drops when the mole has dug past it, and the display is told which have just dropped", () => {
  const worm = findIn(SEED, 0)!;
  assert.equal(foundAt(worm), 280, "the worm over the doorstep: when the tunnel is 28 centimetres long, 8 of them dug");
  assert.deepEqual(foundBetween(SEED, 0, 279), []);
  assert.deepEqual(foundBetween(SEED, 0, 280).map((f) => f.segment), [0]);
  assert.deepEqual(foundBetween(SEED, 280, 290), [], "and not a second time");
  const b = advance(burrow(), 29 * MINUTE);
  assert.deepEqual(foundBetween(SEED, FIRM, b.mm).map((f) => f.segment), [...b.cart, ...b.left], "all that 29 minutes found: in the cart, or left");
  assert.ok(foundBetween(SEED, 0, 1e9).length <= 101, "never more than the last hundred stretches");
});

test("the face comes out in three bites a centimetre, in changing order, and what is out stays out", () => {
  assert.deepEqual([bites(SEED, 0), bites(SEED, 2.4), bites(SEED, 9.9), bites(SEED, 10)], [0, 0, 7, 0]);
  // Each part of the face, as a place in the tunnel: its whole centimetres, and one more where its bite is out.
  const edge = [0, 0, 0];
  const orders = new Set<string>();
  for (let mm = 0; mm <= 2000; mm += 0.5) {
    const out = bites(SEED, mm);
    for (let part = 0; part < 3; part++) {
      const at = Math.floor(mm / CM) + ((out >> part) & 1);
      assert.ok(at >= edge[part]!, `part ${part} of the face went back at ${mm} mm`);
      edge[part] = at;
    }
    if (mm % CM === 5) orders.add(`${bites(SEED, mm - 2.5)} ${out}`);
  }
  assert.equal(orders.size, 6, "every order three bites can come in");
  assert.equal(bites(SEED, 7), bites(SEED, 7), "the same every time it is asked");
});

test("a find waits in the earth until it is found: in the roof till the mole has dug on under it, or ahead till the mole has reached it", () => {
  const worm = findIn(SEED, 0)!;
  assert.deepEqual(ahead(fresh(SEED, 0), -44, 28), [worm], "a new mole sees the worm in its doorway");
  assert.deepEqual(ahead(burrow({ mm: foundAt(worm) - 1 }), -44, 28), [worm]);
  assert.deepEqual(ahead(burrow({ mm: foundAt(worm) }), -44, 28), [], "found: it is on the floor, or in the cart");
  // Along five metres: every find that waits in view is ahead until it is found, and then it is not.
  for (let cm = 0; cm < 500; cm += 7) {
    const b = burrow({ mm: cm * CM });
    const sitting = ahead(b, cm - 51, cm + 21).map((f) => f.segment);
    const found = foundBetween(SEED, -1, b.mm).map((f) => f.segment);
    for (let s = 0; s <= Math.floor((cm + 21) / SEGMENT); s++) {
      const find = findIn(SEED, s);
      if (!find) continue;
      const inView = waitsAt(find) + 9 > cm - 51 && waitsAt(find) < cm + 21;
      assert.equal(sitting.includes(s), inView && !found.includes(s), `the find of stretch ${s} with the tunnel at ${cm} cm`);
    }
    for (const s of sitting) {
      const find = findIn(SEED, s)!;
      // In the roof it is no further behind the tunnel's end than it comes to lie. In the earth it is ahead of it.
      assert.ok(find.lies ? waitsAt(find) > cm : find.cm > cm - find.back, `stretch ${s} at ${cm} cm`);
    }
  }
  // Where a find waits and how far back it comes to lie are the tunnel's own: each of three, and all of them occur.
  const some = Array.from({ length: 400 }, (_, s) => findIn(SEED, s)).filter((f) => f !== null);
  assert.deepEqual([...new Set(some.map((f) => f.lies))].sort(), [0, 1, 2]);
  assert.deepEqual([...new Set(some.map((f) => f.back))].sort(), [24, 28, 32]);
  for (const find of some) assert.equal(foundAt(find), (find.cm + find.back) * CM);
  // What waits in the earth ahead is found the moment the tunnel reaches it. The worm in the doorway is in the roof.
  for (const find of some) assert.equal(waitsAt(find), find.lies ? foundAt(find) / CM : find.cm);
  assert.deepEqual([worm.lies, worm.back], [0, 24]);
});

test("the screen is looked at again when a bite is out or the tunnel a centimetre longer, not sooner than nine tenths of a second", () => {
  const at = (ms: number, change: Partial<Burrow> = {}): number => nextChange(advance(burrow(change), ms), ms);
  assert.equal(nextChange(burrow(), 0), 1000, "the first bite, a quarter of the centimetre in");
  assert.ok(near(at(1000), 2000));
  assert.ok(near(at(1040), 2000), "a redraw that came a moment late is still in time for the next bite");
  assert.ok(near(at(3200), 4100), "the centimetre's end would be sooner than that");
  assert.equal(nextChange(burrow({ levels: { claws: 5, lamp: 0, pockets: 0, cart: 0 } }), 0), 900, "a bite sooner than that waits");
  assert.equal(nextChange(burrow({ levels: { claws: 20, lamp: 0, pockets: 0, cart: 0 } }), 0), 900, "however fast the mole is");
  // Walking, the mole is somewhere else all the time. Asleep, nothing changes until the lamp is full.
  assert.equal(at(FIRST_DIG + 3000), FIRST_DIG + 3000 + 900);
  assert.ok(near(at(40 * MINUTE), 60 * MINUTE, 1), "at home: when the lamp is full");
});

test("what is kept comes back as it was; what is not a burrow is a new one", () => {
  for (const ms of [10 * MINUTE, FIRST_DIG + 3000, 40 * MINUTE, 61 * MINUTE]) {
    const b = advance(burrow({ bank: 77, levels: { claws: 2, lamp: 0, pockets: 1, cart: 1 } }), ms);
    assert.deepEqual(recall(keep(b), 1, ms + MINUTE), b, b.phase);
  }
  const b = advance(burrow({ bank: 77, levels: { claws: 2, lamp: 1, pockets: 1, cart: 1 } }), 10 * MINUTE);
  for (const text of [null, "{broken", '"text"', "{}", '{"mm":-5}']) assert.deepEqual(recall(text, 7, 500), fresh(7, 500));
  // Written under a clock that has since been set back: nothing has happened since.
  const back = recall(keep(b), 1, 5 * MINUTE);
  assert.deepEqual([back.at, back.mm, back.oil, back.phase], [5 * MINUTE, b.mm, b.oil, "dig"]);
  const odd = recall(keep({ ...b, levels: { claws: 99, lamp: -1, pockets: "x", cart: 3 }, cart: "y", left: [1, "z", 5], bank: -4, pos: 1e12, oil: 1e12 } as never), 1, 11 * MINUTE);
  assert.deepEqual([odd.levels, odd.cart, odd.left, odd.bank, odd.pos, odd.oil], [{ claws: 20, lamp: 0, pockets: 0, cart: 3 }, [], [1, 5], 0, b.mm, 30 * MINUTE]);
  // A record from before the mole made trips. Its lamp still burned: it digs on. Its lamp was out: it is at home.
  const { pos: _pos, phase: _phase, oil: _oil, ...before } = b;
  const lit = recall(JSON.stringify({ ...before, lampUntil: b.at + 12 * MINUTE }), 1, b.at);
  assert.deepEqual([lit.phase, lit.pos, lit.oil], ["dig", b.mm, 12 * MINUTE]);
  const out = recall(JSON.stringify({ ...before, lampUntil: b.at - HOUR }), 1, b.at);
  assert.deepEqual([out.phase, out.pos, out.oil, out.mm], ["home", 0, 0, b.mm]);
});

test("a new burrow has a doorstep: the door stands free, and the mole steps out before it digs", () => {
  const b = fresh(SEED, 500);
  assert.deepEqual([b.mm, b.pos, b.phase, b.at], [PORCH * CM, 0, "out", 500], "twenty centimetres of tunnel are there, and the mole is at its door");
  // It walks the doorstep, and then it digs.
  const walked = advance(b, 500 + (PORCH * CM * 1000) / WALK + 1);
  assert.deepEqual([walked.phase, walked.pos === walked.mm, near(walked.mm, PORCH * CM, 0.1)], ["dig", true, true]);
  assert.equal(advance(b, 600).phase, "out");
  // The first worm waits in the roof over the doorstep, and is found a few seconds after the digging begins.
  const worm = findIn(SEED, 0)!;
  assert.ok(worm.cm >= 0 && worm.cm + 9 <= PORCH, "over the doorstep");
  assert.deepEqual(ahead(b, -44, 28), [worm]);
  assert.ok(foundAt(worm) > b.mm && foundAt(worm) < b.mm + 100);
});

test("near home the earth is loose, and a turn of the wheel is twenty seconds of digging at once", () => {
  // A tunnel from its very beginning, without the doorstep, for round numbers.
  const b: Burrow = { ...fresh(SEED, 0), mm: 0, phase: "dig" };
  assert.equal(advance(b, 1000).mm, 20, "eight times as fast for the first two metres");
  assert.equal(advance(b, 100000).mm, 2000);
  assert.ok(near(advance(b, 101000).mm, 2007.5), "three times as fast for the next three");
  assert.ok(near(advance(b, 500000).mm, 5000) && near(advance(b, 504000).mm, 5010), "and then a centimetre in four seconds");
  // Six turns of the wheel cross the first two metres.
  let turned = b;
  for (let i = 0; i < 6; i++) turned = stroke(turned, 0);
  assert.ok(turned.mm > 2000 && turned.mm < 2200, `${distance(turned.mm)} after six turns`);
  assert.deepEqual([turned.oil, turned.at, turned.phase, turned.pos === turned.mm], [b.oil, 0, "dig", true], "it costs no oil and no time");
  assert.deepEqual(turned.cart, advance(b, 6 * STROKE_MS).cart, "and finds what that much digging finds");
  assert.ok(turned.pockets > 0);
  // Beyond the loose earth a turn is 5 cm. While the mole walks or sleeps it is nothing.
  assert.equal(stroke(burrow(), 0).mm, FIRM + 50);
  const walking = advance(burrow(), FIRST_DIG + 3000);
  assert.deepEqual(stroke(walking, FIRST_DIG + 3000), walking);
});

test("every kind of find lies in one soil, has a worth, a name and a line, and a soil's best is the find of its last stretch", () => {
  assert.deepEqual([VALUES.length, FINDS.length], [38, 38]);
  for (const [name, line] of FINDS) assert.ok(name.length > 0 && name.length <= 10 && line.length <= 36 && /^[\x20-\x7e]+$/.test(name + line), name);
  // What the tunnel holds in each soil, over a good stretch of it.
  const soils = [[0, 83], [84, 625], [626, 3333], [3334, 16666], [16667, 62500], [62501, 80000]].map(([from, to]) => {
    const kinds = new Set<number>();
    for (let s = from!; s < to!; s++) {
      const find = findIn(SEED, s);
      if (find) kinds.add(find.kind);
    }
    return [...kinds].sort((a, b) => a - b);
  });
  assert.deepEqual(soils.map((kinds) => kinds.length), [8, 7, 6, 6, 6, 5]);
  assert.equal(new Set(soils.flat()).size, 38, "all 38, none in two soils");
  assert.deepEqual(BEST, [3, 26, 28, 9, 8, 13], "coin, ring, pearl, gem, ruby, crown");
  // The last whole stretch before clay begins holds the coin, whatever the seed.
  const last = Math.floor(2000 / SEGMENT) - 1;
  for (const seed of [1, 2, 3, SEED]) assert.deepEqual([findIn(seed, last)!.kind, findIn(seed, last)!.value], [3, 30]);
  assert.equal(findIn(SEED, Math.floor(15000 / SEGMENT) - 1)!.kind, 26, "and the last of the clay the ring");
  // A best find is rare otherwise: about two in a hundred.
  let rings = 0, finds = 0;
  for (let s = 100; s < 600; s++) {
    const find = findIn(SEED, s);
    if (find) { finds++; if (find.kind === 26) rings++; }
  }
  assert.ok(rings <= 12, `${rings} rings among ${finds} finds in the clay`);
});

test("a kind is found when its coins come into the bank, at home, by OK, or picked up", () => {
  const out = advance(burrow(), 29 * MINUTE);
  assert.deepEqual(out.kinds, [], "in the cart it is not yet found");
  const carried = out.cart.map((s) => findIn(SEED, s)!.kind);
  const home = advance(burrow(), 31 * MINUTE);
  assert.deepEqual([...home.kinds].sort(), [...new Set(carried)].sort(), "unloaded at home");
  assert.deepEqual(fill(burrow(), 29 * MINUTE).burrow.kinds, home.kinds, "or banked on the spot by OK");
  const left = findIn(SEED, out.left[0]!)!;
  const picked = pickUp(out, left.cm - 2, left.cm + 2).burrow;
  assert.deepEqual(picked.kinds, [left.kind]);
  assert.deepEqual(pickUp(picked, 0, 1e6).burrow.kinds.filter((k) => k === left.kind), [left.kind], "each kind once");
});

test("furniture is bought once, costs what it costs, and changes nothing but the room", () => {
  assert.deepEqual([FURNITURE.length, FURNITURE_PRICES.length, PIECES.length], [8, 8, 8]);
  for (const [name, line] of PIECES) assert.ok(name.length > 0 && line.length <= 36, name);
  const b = burrow({ bank: 20 });
  assert.equal(furnish(burrow({ bank: 2 }), "rug", MINUTE), null, "two coins are not three");
  const rug = furnish(b, "rug", MINUTE)!;
  assert.deepEqual([rug.bank, owns(rug, "rug"), owns(rug, "bed"), rug.mm, rug.oil], [17, true, false, advance(b, MINUTE).mm, advance(b, MINUTE).oil]);
  assert.equal(furnish(rug, "rug", 2 * MINUTE), null, "a second rug is not for sale");
  const bed = furnish(rug, "bed", 2 * MINUTE)!;
  assert.deepEqual([bed.bank, owns(bed, "rug"), owns(bed, "bed")], [5, true, true]);
  assert.deepEqual(advance(bed, 3 * HOUR).mm, advance({ ...bed, owned: 0 }, 3 * HOUR).mm, "the mole digs no better for it");
});

test("the story follows the tunnel: a note near home and one 20 m into every later soil, and Gran 100 m into the deep", () => {
  assert.deepEqual(NOTES_AT, [180, ...[2000, 15000, 80000, 400000, 1500000].map((from) => from + 2000)]);
  assert.deepEqual(NOTES_AT.map((cm) => layerAt(cm).name), ["topsoil", "clay", "sand", "rock", "crystal", "deep"]);
  assert.deepEqual([GRAN_AT, layerAt(GRAN_AT).name, SIGHTS.find((p) => p.name === "gran")!.cm], [1510000, "deep", GRAN_AT]);
  assert.deepEqual([0, 1799, 1800, 40000, 15019999, 15020000, 15100000].map((mm) => storyAt(burrow({ mm }))), [0, 0, 1, 2, 5, 6, 7]);
  // A new mole comes by the first note within a minute and a half, in the loose earth.
  assert.equal(storyAt(advance(fresh(SEED, 0), 90000)), 1);
  // The words: six notes of three lines of at most 24 letters, eight lines of Gran's.
  assert.deepEqual([NOTES.length, GRAN.length], [6, 8]);
  for (const note of NOTES) assert.ok(note.length === 3 && note.every((line) => line.length <= 24 && /^[\x20-\x7e]+$/.test(line)), note[0]);
  for (const line of [...GRAN, STAND_LINE]) assert.ok(line.length <= 36, line);
  // The words are kept as texts, a row to a line, and one row is taken out at a time.
  assert.deepEqual([row(FIND_WORDS, 0), row(FIND_WORDS, 37), row(NOTE_WORDS, 5)[2], row(GRAN_WORDS, 7), row(UPGRADE_LINES, 3)], [["Worm", "Not treasure. It disagrees."], ["Egg", "Warm. Do not sit on it."], "me, Digby. Gran", ["38 of 38? Now you show off."], ["A longer cart leaves less behind."]]);
  assert.equal(rows(UPGRADE_LINES).length, 4);
  // What was shown of it is kept, and a record without it has shown nothing.
  assert.equal(recall(keep({ ...burrow(), story: 4 }), 1, 0).story, 4);
  assert.equal(recall(keep({ ...burrow(), story: 99 }), 1, 0).story, 7);
});

test("a stand in the gallery is bought once, for one soil, and changes nothing else", () => {
  assert.deepEqual(STAND_PRICES, [100, 500, 2500, 12000, 60000, 250000]);
  assert.equal(stand(burrow({ bank: 99 }), 0, MINUTE), null);
  const first = stand(burrow({ bank: 700 }), 0, MINUTE)!;
  assert.deepEqual([first.bank, first.stands, first.mm], [600, 1, advance(burrow(), MINUTE).mm]);
  assert.equal(stand(first, 0, 2 * MINUTE), null, "not a second time");
  assert.deepEqual([stand(first, 1, 2 * MINUTE)!.stands, stand(first, 1, 2 * MINUTE)!.bank], [3, 100]);
  assert.equal(recall(keep(first), 1, MINUTE).stands, 1);
});

test("a distance and a place have short names", () => {
  assert.deepEqual([distance(0), distance(456), distance(12345), distance(99999), distance(123456), distance(1234567), distance(123456789)], ["0.0m", "0.4m", "12.3m", "99.9m", "123m", "1.23km", "123km"]);
  // On the front display, left of the cart, a distance has five letters: metres always, and from ten kilometres
  // on without the "m". The best lamp reaches 48 km.
  assert.deepEqual([metres(0), metres(456), metres(12345), metres(99999), metres(123456), metres(1234567), metres(9999999), metres(10000000), metres(15099900), metres(48000000)], ["0.0m", "0.4m", "12.3m", "99.9m", "123m", "1234m", "9999m", "10000", "15099", "48000"]);
  for (let mm = 0; mm < 48e6; mm += 12347) assert.ok(metres(mm).length <= 5, metres(mm));
  assert.deepEqual([placeName(0), placeName(150), placeName(250), placeName(600), placeName(3100), placeName(12500)], ["at home", "under the lawn", "under the carrots", "under the garden fence", "by the water pipe", "by the old bones"]);
});

test("a new mole is soon a better one, and a mole that is looked after gets somewhere", () => {
  // In the loose earth by its door a new mole has a find after eight seconds, and after 110 seconds what OK
  // brings buys better claws and the rug.
  assert.deepEqual(advance(fresh(SEED, 0), 8000).cart, [0], "the worm in the doorway");
  const first = fill(fresh(SEED, 0), 110000).burrow;
  assert.ok(first.bank >= price(first.levels, "claws")! + FURNITURE_PRICES[0]!, `${first.bank} coins after 110 seconds`);
  assert.ok(first.mm > 2000 && first.mm < 2200, "two metres in a hundred seconds, and slower from there");
  // An office day: looked at every half hour from nine to five, buying the cheapest thing it can.
  let b = fresh(SEED, 0);
  for (let now = 0; now <= 8 * HOUR; now += 30 * MINUTE) {
    b = fill(b, now).burrow;
    for (;;) {
      const affordable = UPGRADES.filter((u) => price(b.levels, u) !== null && price(b.levels, u)! <= b.bank).sort((x, y) => price(b.levels, x)! - price(b.levels, y)!);
      if (affordable.length === 0) break;
      b = buy(b, affordable[0]!, now)!;
    }
  }
  assert.ok(b.mm / 1000 > 20 && b.mm / 1000 < 400, `${distance(b.mm)} after the first day: past the soil, not yet in stone`);
  assert.ok(b.levels.claws >= 5 && b.levels.claws <= 12, `claws ${b.levels.claws}`);
});

test("beams: one to a stretch at most, clear of the lanterns and of what the tunnel passes, and set once the tunnel is past them", () => {
  const all = Array.from({ length: 600 }, (_, s) => beamIn(SEED, s));
  // The first stretch always has one. About two in three of the others do.
  assert.ok(all[0]! >= 0);
  const some = all.filter((cm) => cm >= 0);
  assert.ok(some.length > 330 && some.length < 470, String(some.length));
  for (const [s, cm] of all.entries()) {
    if (cm < 0) continue;
    assert.ok(cm >= s * BEAM_EVERY && cm + BEAM_WIDTH <= (s + 1) * BEAM_EVERY, "in its stretch");
    // A lantern hangs every 72 cm from 36 on, and its picture reaches 13 columns to each side.
    for (let k = 0; k < 2; k++) {
      const lantern = s * BEAM_EVERY + 36 + 72 * k;
      assert.ok(cm + BEAM_WIDTH <= lantern - 13 || cm > lantern + 13, `the beam at ${cm} and the lantern at ${lantern}`);
    }
    for (const sight of SIGHTS) assert.ok(cm + BEAM_WIDTH <= sight.cm || cm >= sight.cm + sight.width, `the beam at ${cm} and ${sight.name}`);
  }
  // Two that follow each other are further apart than the display is wide: one in view at most.
  for (let i = 1; i < some.length; i++) assert.ok(some[i]! - some[i - 1]! >= 72 + BEAM_WIDTH);
  // None where the tunnel passes the carrots, which are in the second stretch.
  assert.equal(all[1], -1);
  // It stands once the tunnel's end is BEAM_BACK past it, and is the one in view from then on.
  const first = all[0]!;
  assert.equal(beamBetween(SEED, (first + BEAM_BACK) * CM - 1, 0, 144), -1);
  assert.equal(beamBetween(SEED, (first + BEAM_BACK) * CM, 0, 144), first);
  assert.equal(beamBetween(SEED, 1e9, first + BEAM_WIDTH, first + BEAM_WIDTH + 72), -1, "out of view");
  assert.equal(beamBetween(SEED, 1e9, first - 71, first + 1), first);
  // The moment it is set: while the tunnel grows past that length, and at no other time.
  assert.equal(beamSet(SEED, (first + BEAM_BACK) * CM - 5, (first + BEAM_BACK) * CM), first);
  assert.equal(beamSet(SEED, (first + BEAM_BACK) * CM, (first + BEAM_BACK) * CM + 50), -1);
  assert.equal(beamSet(SEED, 0, (first + BEAM_BACK) * CM - 1), -1);
});

test("starting over is a switch the app acts on once: on begins a new burrow, off makes it ready again", () => {
  assert.deepEqual(startOver(false, false), { anew: false, acted: false }, "off: nothing");
  assert.deepEqual(startOver(true, false), { anew: true, acted: true }, "found on: a new burrow, and that is kept");
  assert.deepEqual(startOver(true, true), { anew: false, acted: true }, "still on at the next start: not again");
  assert.deepEqual(startOver(false, true), { anew: false, acted: false }, "off again: ready for the next time");
  // The bar did not say how the switch stands: nothing is begun anew, and nothing is forgotten.
  assert.deepEqual([startOver(null, false), startOver(null, true)], [{ anew: false, acted: false }, { anew: false, acted: true }]);
});
