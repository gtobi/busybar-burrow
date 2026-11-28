// The two displays, held to what docs/DESIGN.md says of them: a fixed set of elements, the same ids in every state,
// and no file named that is not in the app. Run with `npm test`.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { DIGGING, on, states } from "./states.ts";
import { MOVES, ROOM, ROUND, around, beside, deal, front, keysOf, moveAt, type Move } from "./view.ts";

const all = states();
const frames = all.flatMap((s) => [...s.frames, ...(s.after ? [s.after] : [])].map((elements) => ({ name: s.name, elements })));

test("every state has a name of its own", () => {
  const names = all.map((s) => s.name);
  assert.equal(new Set(names).size, names.length, names.join(" "));
});

test("both displays are a fixed set of elements: the same ids, each once, in every state", () => {
  const ids = (elements: { id: string }[]): string => elements.map((e) => e.id).join(" ");
  const first = ids(frames[0]!.elements);
  assert.equal(first.split(" ").length, 28, "19 on the front, 9 on the back");
  assert.equal(new Set(first.split(" ")).size, 28, "no id twice");
  for (const frame of frames) assert.equal(ids(frame.elements), first, frame.name);
});

/** What the front display says in a state: the text, and with it the point and the rest of a distance that has one. */
const said = (state: Record<string, Record<string, unknown>>): string => `${state.tag!.text}${state.dot!.text}${state.rest!.text}`;

test("an element keeps its type from state to state: the bar cannot change it under the same id", () => {
  const types = new Map<string, unknown>(frames[0]!.elements.map((e) => [e.id, e.type]));
  for (const frame of frames) for (const e of frame.elements) assert.equal(e.type, types.get(e.id), `${frame.name}: ${e.id}`);
});

test("every animation and every picture a state names is in the app", () => {
  for (const frame of frames) {
    for (const e of frame.elements) {
      if (typeof e.path !== "string") continue;
      assert.equal(existsSync(new URL(`../src/${e.path}`, import.meta.url)), true, `${frame.name}: ${e.path}`);
    }
  }
});

/** The names of the parts of a bar animation, read from its file as tools/art/animfile.go writes it. */
function parts(path: string): string[] {
  const file = readFileSync(new URL(`../src/${path}`, import.meta.url));
  const names: string[] = [];
  let at = 34;
  for (let i = file.readUInt32LE(26); i > 0; i--) {
    const end = file.indexOf(0, at + 12);
    names.push(file.toString("latin1", at + 12, end));
    at = end + 1;
  }
  return names;
}

test("every part of an animation a state asks for is in its file", () => {
  const known = new Map<string, string[]>();
  for (const frame of frames) {
    for (const e of frame.elements) {
      if (e.type !== "animation") continue;
      const path = e.path as string;
      if (!known.has(path)) known.set(path, parts(path));
      assert.ok(known.get(path)!.includes(e.section as string), `${frame.name}: ${path} has no part "${e.section}"`);
    }
  }
  assert.deepEqual(parts("animations/find_0.anim"), ["default", "sit", "sit_m", "sit_l", "fall_a", "fall_b", "fall_c", "lie"]);
  assert.deepEqual(parts("animations/toss.anim"), ["default", "toss24m", "toss24l", "toss28m", "toss28l", "toss32m", "toss32l"]);
});

test("what holds the coins is called the wallet", () => {
  assert.equal(by("dig").b_l1!.text, "wallet 34/60");
  assert.deepEqual([by("mark-2").b_big!.text, by("mark-2").tag!.text], ["Wallet 2", "WALLET 2"], "on the back, and on the front's sign");
  for (const frame of frames) for (const e of frame.elements) assert.doesNotMatch(String(e.text ?? ""), /pocket/i, `${frame.name}: ${e.id}`);
});

test("text on the bar is printable ASCII", () => {
  for (const frame of frames) {
    for (const e of frame.elements) {
      if (typeof e.text === "string") assert.match(e.text, /^[\x20-\x7e]*$/, `${frame.name}: ${e.id}`);
    }
  }
});

test("at home the display shows the burrow, dim, the mole asleep on its bed, and nothing asks for anything", () => {
  const by = (name: string): Record<string, Record<string, unknown>> => Object.fromEntries(all.find((s) => s.name === name)!.frames[0]!.map((e) => [e.id, e]));
  const lit = by("dig");
  const out = by("asleep");
  // The burrow is three pictures side by side, each by the furniture in it that is owned: here the rug and the bed.
  assert.deepEqual([lit.w0!.path, lit.w0!.opacity, out.w0!.path, out.w0!.x, out.w0!.opacity], ["images/wall_0_lit.png", 100, "images/room_a_1.png", 0, 35]);
  assert.deepEqual([out.w1!.path, out.w1!.x, out.w1!.opacity, out.w2!.path, out.w2!.x, out.w2!.opacity], ["images/room_b_1.png", 22, 35, "images/room_c_0.png", 40, 35]);
  assert.deepEqual([by("asleep-floor").w0!.path, by("asleep-furnished").w0!.path, by("asleep-furnished").w1!.path, by("asleep-furnished").w2!.path], ["images/room_a_0.png", "images/room_a_3.png", "images/room_b_7.png", "images/room_c_7.png"]);
  assert.deepEqual([out.earth!.opacity, out.face!.opacity, out.piece!.opacity, out.f1!.opacity, out.soil!.opacity], [0, 0, 0, 0, 0], "nothing of the tunnel");
  assert.deepEqual([lit.mole!.path, out.mole!.path, out.mole!.x, out.mole!.opacity, out.b_mole!.path], ["animations/dig.anim", "animations/sleep.anim", 6, 100, "animations/sleep_back.anim"], "between the posts of its bed");
  assert.deepEqual([said(lit), lit.tag!.color, said(out)], ["12.3m", "#FFFFFFFF", ""], "in the house there is no distance: the back display has it");
  assert.deepEqual([out.b_l3!.text, out.b_k1!.text], ["lamp fills, 12 min", "OK wake him   START burrow"]);
  assert.equal(out.icon!.opacity, 0, "and no mark: the burrow is not open");
  for (const e of Object.values(out)) assert.equal("led_notification_color" in e, false);
  // Awake at home: the room is lit, and the back says why the mole is not out.
  const far = by("too-far");
  assert.deepEqual([far.w0!.opacity, far.mole!.path, far.mole!.section, far.mole!.opacity, far.b_l3!.text], [100, "animations/dig.anim", "sniff", 100, "lamp too small"]);
});

test("the mole walks out and home: turned round on the way back, dust behind it, and what it passes goes at the pace of its legs", () => {
  const by = (name: string): Record<string, Record<string, unknown>> => Object.fromEntries(all.find((s) => s.name === name)!.frames[0]!.map((e) => [e.id, e]));
  const home = by("walk-home");
  const out = by("set-out");
  // Its fourteen columns stand where they stand when it digs, whichever way it faces.
  assert.deepEqual([out.mole!.section, out.mole!.x, home.mole!.section, home.mole!.x, by("dig").mole!.x], ["walk", 37, "walk_l", 36, 37]);
  assert.deepEqual([out.soil!.section, out.soil!.x, home.soil!.section, home.soil!.x, home.soil!.opacity], ["pass", 23, "pass_l", 17, 100]);
  assert.deepEqual([out.b_mole!.section, home.b_mole!.section, home.b_l3!.text, out.b_l3!.text], ["walk", "walk_l", "walking home", "on his way out"]);
  // The end of the tunnel is far off the display: no earth, no face.
  assert.deepEqual([home.earth!.opacity, home.face!.opacity], [0, 0]);
  // By the rules it walks half a metre between two pictures. So the display shows a walk and not a place: the
  // walls dark and standing still, and one animation of what passes: lanterns and stones, toward it or from behind.
  assert.deepEqual([home.w0!.path, home.w0!.x, home.w1!.path, home.w1!.x, home.w2!.opacity], ["images/wall_0.png", 0, "images/wall_0.png", 72, 0]);
  assert.deepEqual([home.l0!.path, home.l0!.section, home.l0!.x, home.l0!.opacity, home.l1!.opacity, out.l0!.section], ["animations/pass.anim", "back", 0, 100, 0, "out"]);
  assert.deepEqual([home.piece!.opacity, home.f0!.opacity, home.f1!.opacity, said(home)], [0, 0, 0, "7.0m"], "nothing that lies or stands in the tunnel, and the true distance");
  // Near either end the display shows the place again: the door, the earth.
  assert.deepEqual([by("arrive").l0!.path, by("arrive").piece!.path, by("turn").l0!.path], ["animations/lantern.anim", "images/piece_den.png", "animations/lantern.anim"]);
  // At the turn the mole stands where it dug, the other way round.
  assert.deepEqual([by("turn").mole!.section, by("turn").earth!.x], ["walk_l", 51]);
  // The wheel walks the tunnel while the mole is at home: its lanterns burn, and there is no mole in it.
  const look = by("look-asleep");
  assert.deepEqual([look.w0!.path, look.w0!.opacity, look.mole!.opacity, look.soil!.opacity, look.earth!.path], ["images/wall_0_lit.png", 100, 0, 0, "images/earth_0_dim.png"]);
});

const by = (name: string, frame = 0): Record<string, Record<string, unknown>> => Object.fromEntries(all.find((s) => s.name === name)!.frames[frame]!.map((e) => [e.id, e]));

test("what lies on the tunnel's floor is an animation at rest, and the slots with nothing in them are unseen", () => {
  const dig = by("dig");
  // The coin lies in the tunnel's fiftieth stretch: the second of the four slots is its own while it is in view.
  assert.deepEqual([dig.f1!.path, dig.f1!.section, dig.f1!.loop, dig.f1!.opacity, dig.f1!.x], ["animations/find_3.anim", "lie", true, 100, 7], "a coin left behind");
  assert.deepEqual([dig.f0!.opacity, dig.f2!.opacity], [0, 0]);
  assert.equal(by("look-asleep").f1!.opacity, 100, "under a lantern, bright");
});

test("a find still to be found sits in the earth ahead of the mole and over it, dimmer than on the floor", () => {
  const dig = by("dig");
  // Seven tenths of what it would be on the floor there: 19 columns from the mole's lamp, which is 83 in a hundred.
  assert.deepEqual([dig.f3!.path, dig.f3!.section, dig.f3!.loop, dig.f3!.opacity], ["animations/find_17.anim", "sit", true, 58], "a snail ahead");
  assert.ok((dig.f3!.x as number) > (dig.mole!.x as number) + 14, "beyond the face");
  const over = by("over");
  assert.ok((over.f3!.x as number) < (over.mole!.x as number) + 14 && (over.f3!.x as number) + 9 > (over.mole!.x as number), "then over the mole");
  assert.equal(by("look-asleep").f1!.section, "lie");
  // The distance has left the earth ahead of the mole to it: it stands in the tunnel behind the mole, in the
  // middle of the 37 columns there.
  // And behind its cart, which must not cover it: in the 27 columns left of the cart, about their middle.
  const far = by("stone");
  assert.deepEqual([far.tag!.x, far.tag!.y, far.tag!.font, far.tag!.align, far.icon!.x], [14, 4, "condensed", "top_mid", 27]);
  // So it is five letters at most, wherever the tunnel has got: metres, and far down the number alone.
  assert.deepEqual([said(far), far.b_big!.text, said(by("gran-ahead")), by("gran-ahead").b_big!.text], ["1200m", "1.20km", "15099", "15.09km"]);
  for (const s of all) assert.ok(said(by(s.name)).length <= 5 || by(s.name).tag!.color !== "#FFFFFFFF" || by(s.name).tag!.font !== "condensed", `${s.name}: ${said(by(s.name))}`);
  // A distance with a point is three texts: the metres, the point a column after them, the rest a column after
  // the point. "12.3m": two digits of four columns with one between, from column 3 to 11; the point at 13, which
  // its text puts a column right of where it is put; "3m" from 15.
  assert.deepEqual([dig.tag!.text, dig.tag!.x, dig.tag!.align, dig.dot!.text, dig.dot!.x, dig.rest!.text, dig.rest!.x], ["12", 3, "top_left", ".", 12, "3m", 15]);
  assert.deepEqual([far.dot!.text, far.rest!.text], ["", ""], "none where there is no point");
  for (const id of ["dot", "rest"]) assert.deepEqual([dig[id]!.y, dig[id]!.font, dig[id]!.color, dig[id]!.z_index], [dig.tag!.y, "condensed", "#FFFFFFFF", dig.tag!.z_index], id);
  // A word, or a find's name, is one text: the other two are empty.
  assert.deepEqual([by("emptied").dot!.text, by("emptied").rest!.text, by("found").dot!.text, by("found").rest!.text], ["", "", "", ""]);
  // A find's name, while OK shows it, stays in the corner.
  assert.deepEqual([by("found").tag!.x, by("found").tag!.align], [1, "top_left"]);
});

test("a find that drops is sent twice: falling once, in one of three ways, and then lying, which waits for the fall to end", () => {
  const falling = by("drop", 0);
  const lying = by("drop", 1);
  assert.deepEqual([falling.f2!.path, falling.f2!.section, falling.f2!.loop, falling.f2!.await_previous_end, falling.f2!.opacity], ["animations/find_14.anim", "fall_a", false, false, 100]);
  assert.deepEqual([lying.f2!.section, lying.f2!.loop, lying.f2!.await_previous_end], ["lie", true, true]);
  assert.deepEqual([by("tumble", 0).f2!.section, by("hang", 0).f2!.section], ["fall_b", "fall_c"]);
  // It drops right behind the mole: its nine columns end where the mole's fourteen begin.
  assert.equal(falling.f2!.x, 1206 - 1179);
  assert.equal((falling.f2!.x as number) + 9, (falling.mole!.x as number) - 1);
  // The coin beside it lay there before, in a slot of its own, and does not fall again.
  assert.deepEqual([falling.f1!.section, lying.f1!.await_previous_end], ["lie", false]);
});

test("the face is a picture for each state of its three bites, at the face, in the layer's dark", () => {
  // The tunnel is eleven rows high, rows 4 to 14, and the face with it. The mole, ten rows tall, stands on its floor.
  assert.deepEqual([by("dig").face!.path, by("dig").face!.x, by("dig").face!.y, by("dig").face!.opacity, by("dig").mole!.y], ["images/face_0_0.png", 51, 4, 100, 5]);
  assert.deepEqual([by("bite-1").face!.path, by("bite-2").face!.path, by("bite-3").face!.path], ["images/face_0_2.png", "images/face_0_3.png", "images/face_0_7.png"]);
  assert.equal(by("stone").face!.path, "images/face_3_0.png");
  // With the lamp out the earth is its dim picture, drawn whole, and the face stays cut out of it.
  assert.deepEqual([by("look-asleep").earth!.path, by("asleep").earth!.opacity, by("asleep").face!.opacity, by("burrow-claws").face!.opacity], ["images/earth_0_dim.png", 0, 0, 0]);
  for (let layer = 0; layer < 6; layer++) {
    for (let bits = 0; bits < 8; bits++) assert.ok(existsSync(new URL(`../src/images/face_${layer}_${bits}.png`, import.meta.url)), `face_${layer}_${bits}.png`);
  }
});

test("the mole moves in many ways, the earth flies to match, and in a pause none does", () => {
  assert.deepEqual([by("dig").mole!.section, by("dig").soil!.section, by("dig").soil!.opacity, by("dig").soil!.x, by("dig").b_mole!.section], ["dig", "spray", 100, 23, "dig"]);
  assert.deepEqual([by("move-both").mole!.section, by("move-both").soil!.section, by("move-both").b_mole!.section], ["both", "burst", "both"]);
  assert.deepEqual([by("move-pebble").mole!.section, by("move-pebble").soil!.section], ["dig", "pebble"]);
  assert.deepEqual([by("move-look").mole!.section, by("move-look").soil!.section, by("move-look").soil!.opacity], ["look", "still", 100], "in a pause only the lamp's light");
  assert.equal(by("stone").soil!.path, "animations/soil_3.anim");
  assert.deepEqual([by("asleep").soil!.opacity, by("burrow-claws").soil!.opacity, by("asleep").mole!.path], [0, 0, "animations/sleep.anim"]);
  assert.deepEqual([by("move-stroke").mole!.section, by("move-stroke").soil!.section], ["fast", "burst"], "after a turn of the wheel");
});

test("how the mole moves follows from the seed and the beat: every way comes up, and never two pauses in a row", () => {
  const seen = new Map<Move, number>();
  let before: Move = "dig";
  for (let beat = 0; beat < 3000; beat++) {
    const move = moveAt(12345, beat);
    assert.equal(move, moveAt(12345, beat), "the same whenever it is asked");
    assert.ok(!(MOVES[move].soil === "" && MOVES[before].soil === ""), `two pauses in a row at beat ${beat}`);
    seen.set(move, (seen.get(move) ?? 0) + 1);
    before = move;
  }
  const begun = ["stroke", "hang", "fetch", "take", "bring", "startle", "prop"];
  assert.deepEqual([...seen.keys()].sort(), Object.keys(MOVES).filter((move) => !begun.includes(move)).sort(), "all but the ones that are not chosen: after a turn of the wheel, hanging a lantern, going back for a find, setting a beam");
  const pauses = (seen.get("sniff") ?? 0) + (seen.get("look") ?? 0) + (seen.get("shake") ?? 0);
  assert.ok(pauses > 350 && pauses < 600, `${pauses} of 3000 beats are a pause: about one in six`);
  assert.notDeepEqual(Array.from({ length: 30 }, (_, beat) => moveAt(1, beat)), Array.from({ length: 30 }, (_, beat) => moveAt(2, beat)), "another burrow, another row of them");
});

test("Start opens the burrow, which is the shop: the room lit, a mark on the chosen piece, and on the back what it is and costs", () => {
  const open = by("burrow");
  assert.deepEqual([open.w0!.path, open.w0!.opacity, open.icon!.opacity, open.mole!.opacity, open.tag!.text], ["images/room_a_1.png", 100, 0, 0, ""], "lit, nothing chosen, the mole out at its work, and nothing over the room");
  assert.deepEqual([open.b_big!.text, open.b_l0!.text, open.b_l1!.text, open.b_k1!.text, open.b_k2!.text], ["Burrow", "bank 240", "2 of 8 pieces", "WHEEL choose   START gallery", "BACK mole"]);
  const claws = by("burrow-claws");
  assert.deepEqual([claws.icon!.path, claws.icon!.x, claws.icon!.y, claws.icon!.opacity], ["animations/cart.anim", 2, 0, 100]);
  assert.deepEqual([claws.b_big!.text, claws.b_l0!.text, claws.b_l1!.text, claws.b_l2!.text], ["Claws 3", "price 19", "bank 240", "OK buys"]);
  assert.deepEqual([claws.b_place!.text, claws.b_k1!.text, claws.b_k2!.text], ["Sharper claws dig faster.", "digs 13.7 m an hour, now 11.9", "OK buy  START gallery  BACK mole"]);
  // The line of keys names OK only where OK buys: not where the bank is short, nor where there is nothing to buy.
  assert.deepEqual([by("burrow-poor").b_k2!.text, by("burrow-yours").b_k2!.text, by("burrow-best").b_k2!.text], ["START gallery  BACK mole", "START gallery  BACK mole", "START gallery  BACK mole"]);
  // In the gallery Start and Back both lead to the mole: Back is named.
  assert.deepEqual([by("gallery-stand").b_k2!.text, by("gallery-coin").b_k2!.text, keysOf(deal("100", "", "240", ""), false)], ["BACK mole", "BACK mole", "OK buy  BACK mole"]);
  // A line of keys fits the back display: 36 letters.
  for (const s of all) for (const id of ["b_k1", "b_k2"]) assert.ok(String(by(s.name)[id]!.text).length <= 36, `${s.name}: ${by(s.name)[id]!.text}`);
  assert.deepEqual([by("burrow-poor").b_l2!.text, by("burrow-yours").b_l0!.text, by("burrow-best").b_l0!.text], ["5.9k short", "yours", "the best"]);
  // Opened while the mole sleeps in it: lit all the same, and the mole stays in its bed.
  const asleep = by("burrow-asleep");
  assert.deepEqual([asleep.w0!.opacity, asleep.mole!.path, asleep.mole!.opacity], [100, "animations/sleep.anim", 100]);
  // Every piece has a place for the mark, and each its own.
  const marks = Array.from({ length: 12 }, (_, i) => `${by(`mark-${i}`).icon!.x},${by(`mark-${i}`).icon!.y}`);
  assert.equal(new Set(marks).size, 12);
  for (const part of ["a_0", "a_3", "b_0", "b_7", "c_0", "c_7", "c_8", "c_15"]) assert.ok(existsSync(new URL(`../src/images/room_${part}.png`, import.meta.url)), part);
});

/**
 * How many columns a text takes in the bar's smallest font, as measured on the bar: most letters and all digits
 * three, some four or five, a point one, a space two, and a column between two. Kept here as well as in the
 * display's code, so that the two are held to each other.
 */
function columns(text: string): number {
  const wide: Record<string, number> = { ".": 1, " ": 2, K: 4, N: 4, O: 4, Q: 4, U: 4, Z: 4, M: 5, V: 5, W: 5, Y: 5 };
  return text.split("").reduce((sum, c) => sum + (wide[c] ?? 3) + 1, -1);
}

test("a chosen piece has a tooltip by it on the front display: its name and its price, in a box as wide as its words", () => {
  const [gold, red, green] = ["#FFD23FFF", "#FF6A55FF", "#8FE08FFF"];
  /** The box, where it lies and how wide it is; the name and the price, where they stand; the price's color. */
  const tip = (name: string): unknown[] => [by(name).tip!.x, by(name).tip!.y, by(name).tip!.width, by(name).tag!.text, by(name).tag!.x, by(name).rest!.text, by(name).rest!.x, by(name).rest!.color];
  // The stove stands on the floor: the box is over it, its upper edge off the display, the letters on rows 1 to
  // 4, centred on the mark. "STOVE" is 22 columns and "6.0k" 13, with four between and two at each end. The
  // bank does not hold the price: red.
  assert.deepEqual(tip("burrow-poor"), [15, -1, 43, "STOVE", 17, "6.0k", 43, red]);
  assert.deepEqual([by("burrow-poor").icon!.x, by("burrow-poor").icon!.y, by("burrow-poor").tag!.y, by("burrow-poor").rest!.y], [35, 6, 0, 0], "the mark under the box, on its lower edge");
  // The claws hang on the wall: the box is under them, from row 8, the letters on rows 10 to 13, and the mark
  // over them as before. Kept inside the room's wall at the left. The bank holds the price: gold.
  assert.deepEqual(tip("burrow-claws"), [1, 8, 43, "CLAWS 3", 3, "19", 35, gold]);
  assert.deepEqual([by("burrow-claws").icon!.y, by("burrow-claws").tag!.y, by("burrow-claws").w0!.y], [0, 9, 0], "the mark over the claws, and the room where it is");
  // Nothing to buy: why, in green.
  assert.deepEqual(tip("burrow-yours"), [1, -1, 42, "BED", 3, "YOURS", 18, green]);
  assert.deepEqual(tip("burrow-best"), [1, -1, 47, "LAMP 8", 3, "BEST", 31, green]);
  // The name white, both in the smallest font, over everything but the mark; the box black with an edge.
  const claws = by("burrow-claws");
  assert.deepEqual([claws.tag!.font, claws.tag!.color, claws.tag!.align, claws.rest!.font, claws.rest!.align, claws.dot!.text], ["tiny", "#FFFFFFFF", "top_left", "tiny", "top_left", ""]);
  assert.deepEqual([claws.tip!.type, claws.tip!.height, claws.tip!.fill, claws.tip!.fill_colors, claws.tip!.border_width, claws.tip!.border_color], ["rectangle", 8, "solid", ["#000000FF"], 1, "#8A5A2BFF"]);
  const over = (id: string): number => claws[id]!.z_index as number;
  assert.ok(Math.max(over("w2"), over("piece"), over("mole"), over("f0")) < over("tip") && over("tip") < over("tag") && over("tag") < over("icon") && over("rest") === over("tag"));
  // Every piece and every stand: the box is as wide as its words, inside the room's walls, over a thing on the
  // floor and under one on the wall, and nothing of the room is moved for it.
  const chosen = [...Array.from({ length: 12 }, (_, i) => `mark-${i}`), "burrow-claws", "burrow-lamp", "burrow-table", "burrow-asleep", "gallery-stand", "gallery-coin", "gallery-waiting", "gallery-full"];
  for (const name of chosen) {
    const state = by(name);
    const [x, y, w] = [state.tip!.x as number, state.tip!.y as number, state.tip!.width as number];
    const [label, cost] = [state.tag!.text as string, state.rest!.text as string];
    assert.equal(w, columns(label) + 4 + columns(cost) + 4, `${name}: "${label}" and "${cost}" in ${w} columns`);
    assert.ok(x >= 1 && x + w <= 71, `${name}: from column ${x}, ${w} wide`);
    assert.deepEqual([state.tag!.x, state.rest!.x, state.tag!.y, state.rest!.y], [x + 2, x + 2 + columns(label) + 4, y + 1, y + 1], name);
    const markY = state.icon!.y as number;
    assert.equal(y, markY < 3 ? 8 : -1, `${name}: the mark at row ${markY}`);
    assert.ok(markY < 3 || markY >= 6, `${name}: a mark on the floor's side begins under the box`);
    assert.deepEqual([state.w0!.y, state.w1!.y, state.w2!.y, state.earth!.opacity], [0, 0, 0, 0], `${name}: the room where it is, and no sign`);
  }
  // The longest there are fit: the wallet at its best, the claws with a price in millions, the picture bought.
  for (const [label, cost] of [["WALLET 10", "BEST"], ["CLAWS 20", "13M"], ["PICTURE", "YOURS"], ["STAND 6", "250k"]]) assert.ok(columns(label!) + columns(cost!) + 8 <= 70, `${label} ${cost}`);
  // The gallery: a stand's box is over its mark, which is over the find, which is on the stand.
  assert.deepEqual(tip("gallery-stand"), [4, -1, 46, "STAND 2", 6, "500", 37, red]);
  assert.deepEqual([by("gallery-coin").tag!.text, by("gallery-coin").rest!.text, by("gallery-coin").rest!.color, by("gallery-coin").icon!.y], ["STAND 1", "YOURS", green, 6]);
  // With nothing chosen there is nothing over the room: so the burrow and the gallery open, and so the wheel's
  // round comes by. Nor on the gallery's board, whose notes are read on the back, nor in the tunnel.
  for (const name of ["burrow", "burrow-gran", "gallery", "gallery-board", "asleep", "dig", "found"]) {
    const state = by(name);
    assert.deepEqual([state.tip!.type, state.tip!.fill, state.tip!.border_width, state.tip!.width, state.tip!.height], ["rectangle", "none", 0, 1, 1], `${name}: the box unseen`);
    if (name !== "dig" && name !== "found") assert.deepEqual([state.tag!.text, state.rest!.text, state.icon!.opacity], ["", "", name === "gallery-board" ? 100 : 0], name);
  }
  // The tooltip reads the card. The words of a price are made in one place, for the app and for these states.
  assert.deepEqual([deal("19", "yours", "240", ""), deal("6.0k", "yours", "7", "5.9k"), deal(null, "the best", "240", "")], [["price 19", "bank 240", "OK buys"], ["price 6.0k", "bank 7", "5.9k short"], ["the best", "bank 240"]]);
  assert.deepEqual([by("burrow-claws").b_l0!.text, by("burrow-claws").b_l2!.text, by("burrow-poor").b_l2!.text], ["price 19", "OK buys", "5.9k short"]);
});

test("back after a long time: the displays say so at once, while the time away is worked out", () => {
  const back = by("back-after");
  // The burrow as it was left, dim, the mole asleep in its bed, and how long it was in the corner, gold.
  assert.deepEqual([back.w0!.path, back.w0!.opacity, back.mole!.path, back.mole!.opacity], ["images/room_a_1.png", 35, "animations/sleep.anim", 100]);
  assert.deepEqual([back.tag!.text, back.tag!.font, back.tag!.color, back.tag!.x, back.tag!.y, back.dot!.text, back.rest!.text], ["14 DAYS", "tiny", "#FFD23FFF", 3, 0, "", ""]);
  // In a box of its own in the corner, as wide as the word, as a word in the room is. No mark, nothing of the
  // tunnel.
  assert.deepEqual([back.tip!.x, back.tip!.y, back.tip!.width, back.tip!.fill], [1, -1, columns("14 DAYS") + 4, "solid"]);
  assert.deepEqual([back.earth!.opacity, back.icon!.opacity, back.soil!.opacity, back.f0!.opacity], [0, 0, 0, 0]);
  // The back says what is going on, and that Back leaves: no other key is heard meanwhile.
  assert.deepEqual([back.b_big!.text, back.b_l0!.text, back.b_l1!.text, back.b_place!.text, back.b_k1!.text, back.b_k2!.text], ["Away", "14 days", "bank 1.2k", "The mole dug on. Working it out.", "", "BACK leave"]);
});

test("the wheel's round: nothing chosen, the pieces in their order, and nothing again, forward and back", () => {
  const round = (pieces: number, forward: boolean): number[] => {
    const stops = [-1];
    for (let i = 0; i <= pieces; i++) stops.push(around(stops[i]!, forward, pieces));
    return stops;
  };
  // The burrow's twelve pieces: opened with nothing chosen, a click forward is the claws, the thirteenth nothing again.
  assert.deepEqual(round(12, true), [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, -1]);
  assert.deepEqual(round(12, false), [-1, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, -1]);
  // The gallery's board and six stands.
  assert.deepEqual(round(7, true), [-1, 0, 1, 2, 3, 4, 5, 6, -1]);
  assert.deepEqual(round(7, false), [-1, 6, 5, 4, 3, 2, 1, 0, -1]);
  // One click back from the first piece, or one on from the last, shows the room alone.
  assert.deepEqual([around(0, false, 12), around(11, true, 12)], [-1, -1]);
});

test("the wheel goes through the burrow from left to right, and back from right to left", () => {
  const names = ["claws", "lamp", "wallet", "cart", "rug", "bed", "table", "plant", "shelf", "stove", "chair", "picture"];
  // Forward from nothing chosen: every piece once, and then nothing again.
  const forward = [-1];
  for (let i = 0; i < 13; i++) forward.push(beside(forward[i]!, true));
  assert.deepEqual(forward.slice(1, 13).map((piece) => names[piece]), ["claws", "lamp", "picture", "bed", "rug", "wallet", "table", "stove", "shelf", "cart", "plant", "chair"]);
  assert.deepEqual([forward[0], forward[13], [...forward.slice(1, 13)].sort((a, b) => a - b)], [-1, -1, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]]);
  assert.deepEqual(ROUND, forward.slice(1, 13));
  // The mark never goes back to the left. Two pieces in one column, their marks no more than a column apart,
  // are one place: there the one on the wall comes first, its mark at the top.
  for (let i = 1; i < 12; i++) {
    const [was, is] = [forward[i]!, forward[i + 1]!];
    const [x0, y0, x1, y1] = [ROOM[2 * was]!, ROOM[2 * was + 1]!, ROOM[2 * is]!, ROOM[2 * is + 1]!];
    assert.ok(x1 >= x0 - 1, `${names[was]} at column ${x0}, then ${names[is]} at ${x1}`);
    if (Math.abs(x1 - x0) <= 1) assert.ok(y0 < y1, `${names[was]} is over ${names[is]}`);
  }
  // Back is the same, the other way: from nothing chosen the rightmost piece, the chair.
  const back = [-1];
  for (let i = 0; i < 13; i++) back.push(beside(back[i]!, false));
  assert.deepEqual(back, [...forward].reverse());
  assert.deepEqual([names[beside(-1, false)], names[beside(-1, true)], beside(10, true), beside(0, false)], ["chair", "claws", -1, -1]);
});

test("a find waits in the roof or in the earth ahead, and comes out by falling or by being thrown back", () => {
  // Three places to wait in, a part of the find's animation each: the roof, the middle of the earth, low.
  const waits = by("waits");
  const of = (state: Record<string, Record<string, unknown>>, kind: number): Record<string, unknown> => Object.values(state).find((e) => e.path === `animations/find_${kind}.anim` && e.opacity !== 0)!;
  assert.deepEqual([of(waits, 17).section, of(waits, 26).section, of(waits, 5).section], ["sit", "sit_m", "sit_l"]);
  // What waits in the earth ahead is ahead of the tunnel's end; what waits in the roof may be over the mole.
  assert.ok((of(waits, 26).x as number) >= 51 && (of(waits, 5).x as number) >= 51 && (of(waits, 17).x as number) < 51);
  // Thrown, it is a clod that flies, in the element that showed the find: its left end where the find will
  // lie. Then the find lies there, and waits for the clod to land.
  // Lying is sent when the clod has landed: the bar does not wait for one animation to begin another.
  const flying = by("throw", 0);
  const landed = Object.fromEntries(all.find((s) => s.name === "throw")!.after!.map((e) => [e.id, e]));
  assert.deepEqual([flying.f2!.path, flying.f2!.section, flying.f2!.loop, flying.f2!.await_previous_end, flying.f2!.x], ["animations/toss.anim", "toss24m", false, false, 1206 - 1179]);
  assert.deepEqual([landed.f2!.path, landed.f2!.section, landed.f2!.await_previous_end, landed.f2!.x], ["animations/find_26.anim", "lie", false, 27]);
  // The second of the two pictures the app sends as a find comes out is, for a throw, the first again.
  const twice = front({ ...DIGGING, finds: [on(26, 1206, "fall", 3)], landed: true });
  assert.deepEqual(twice.find((e) => e.id === "f2"), flying.f2);
  assert.deepEqual([by("throw-far", 0).f1!.section, by("throw-far", 0).f1!.x], ["toss32l", 19]);
  // Out of the roof it falls, as before.
  assert.equal(by("drop", 0).f2!.path, "animations/find_14.anim");
});

test("the mole goes back for a find that lies: turned round, as far back as the find lies, a mitt on it", () => {
  // The beetle lies 24 columns behind the tunnel's end, at column 27. The mole's picture begins three columns
  // into the find's: its mitt, at the picture's edge, is on it.
  const take = by("take");
  assert.deepEqual([take.mole!.section, take.mole!.x, take.b_mole!.section], ["take", 30, "take"]);
  assert.equal(Object.values(take).find((e) => e.path === "animations/find_14.anim")!.x, 27);
  // To a find further back it walks, turned round, and walks to the earth again: halfway in each picture.
  assert.deepEqual([by("move-fetch").mole!.section, by("move-fetch").mole!.x, by("move-take").mole!.x, by("move-bring").mole!.section, by("move-bring").mole!.x], ["walk_l", 23, 10, "walk", 23]);
  // No earth flies while it does, only its lamp's light.
  assert.deepEqual([take.soil!.section, take.soil!.opacity], ["still", 100]);
  // Hanging a lantern it stands five columns back, as before.
  assert.equal(by("lantern-hang").mole!.x, 32);
});

test("where the roof gave the mole sets a beam, and it stands: in the element of what the tunnel passes, as bright as the light there", () => {
  const z = (e: Record<string, unknown>): number => e.z_index as number;
  // The beam at 1204 cm with the display's left edge at 1179: at column 25, right behind the mole and near its lamp.
  const beam = by("beam");
  assert.deepEqual([beam.piece!.path, beam.piece!.x, beam.piece!.y, beam.piece!.opacity], ["images/piece_beam.png", 25, 0, 90]);
  assert.ok(z(beam.piece!) > z(beam.tag!) && z(beam.piece!) < z(beam.mole!) && z(beam.piece!) < z(beam.f0!), "over the distance, behind the mole and the finds");
  // Further from the mole's lamp and from the lantern it is fainter, and never as faint as nothing.
  const far = by("beam-far").piece!.opacity as number;
  assert.ok(far < 100 && far >= 30, String(far));
  // With no beam in view the element shows nothing; with something the tunnel passes in view, that.
  assert.deepEqual([by("dig").piece!.opacity, by("carrots").piece!.path], [0, "images/piece_carrots.png"]);
  // Setting it: bits of the roof come down in the earth's picture, and the mole turns round where it stands.
  // Then, twelve columns back, it holds the beam where it will stand. The earth's picture is the same in both.
  const looks = by("move-startle");
  const prop = by("move-prop");
  assert.deepEqual([looks.mole!.section, looks.mole!.x, looks.soil!.section], ["startle", 37, "crumble"]);
  assert.deepEqual([prop.mole!.section, prop.mole!.x, prop.soil!.section, prop.b_mole!.section], ["prop", 22, "crumble", "prop"]);
  assert.deepEqual(looks.soil, prop.soil);
  // On a walk and at home nothing of it shows.
  assert.equal(front({ ...DIGGING, beam: 1204, walk: true, phase: "back" }).find((e) => e.id === "piece")!.opacity, 0);
  assert.equal(front({ ...DIGGING, beam: 1204, phase: "home" }).find((e) => e.id === "piece")!.opacity, 0);
});

test("a new burrow: the door stands free of earth, and the mole steps out of it before it digs", () => {
  // Twenty centimetres of tunnel are there already. The home's picture ends at column 44, the earth begins at 64.
  const start = by("start");
  assert.deepEqual([(start.piece!.x as number) + 44, start.earth!.x, start.face!.x, start.earth!.opacity], [44, 64, 64, 100]);
  // The mole stands at its door, its picture ending there, and walks: it does not dig.
  assert.deepEqual([start.mole!.section, start.mole!.x, start.soil!.section], ["walk", 30, "pass"]);
  // Stepping out it is further out on the doorstep in each picture, and the display follows it: here two
  // thirds of the doorstep, the home's picture six columns further left, the mole where it stands when it digs.
  const out = by("step-out");
  assert.deepEqual([out.mole!.section, out.mole!.x, (out.piece!.x as number) + 44, out.soil!.x], ["walk", 37, 38, 23]);
  // At the doorstep's end it digs, where it digs in every other state: at the earth.
  assert.deepEqual([by("out-1").mole!.section, by("out-1").mole!.x, by("out-1").earth!.x], ["dig", 37, 51]);
  // The first worm waits in the roof over the doorstep.
  const worm = Object.values(start).find((e) => e.path === "animations/find_0.anim" && e.opacity !== 0)!;
  assert.deepEqual([worm.section, worm.x], ["sit", 48]);
});

test("the cart is with the mole: behind it on the tunnel's floor, tied to it with a rope, loaded as it is full", () => {
  const z = (e: Record<string, unknown>): number => e.z_index as number;
  // Cart and rope are ten columns and end where the mole's picture begins, at column 37. One animation, a part
  // for each load, in the element that is the mark in the burrow.
  const dig = by("dig");
  assert.deepEqual([dig.icon!.path, dig.icon!.section, dig.icon!.x, dig.icon!.y, dig.icon!.opacity], ["animations/cart.anim", "load2", 27, 9, 100], "three finds of five: half");
  assert.ok(z(dig.icon!) < z(dig.mole!) && z(dig.icon!) < z(dig.f0!) && z(dig.icon!) > z(dig.tag!), "behind the mole and the finds, before the distance");
  assert.deepEqual(["cart-empty", "cart-little", "cart-heaped"].map((name) => by(name).icon!.section), ["load0", "load1", "load3"]);
  // On its way out it pulls it behind it. On its way home it looks left and pulls it too: the cart is turned
  // round and on its right, where its picture ends.
  const home = by("walk-home");
  assert.deepEqual([by("set-out").icon!.section, by("set-out").icon!.x, home.icon!.section, home.icon!.x, (home.mole!.x as number) + 15], ["load0", 27, "back3", 51, 51]);
  // At the turn the earth is where the cart would be: it stays on the mole's left until there is room.
  const turn = by("turn");
  assert.deepEqual([turn.icon!.section, (turn.icon!.x as number) + 10, turn.mole!.x], ["load3", 36, 36]);
  // The rope moves while the mole pulls on it: digging, where earth flies out of the face, and walking. While it
  // stands the rope is still: in a pause, hanging a lantern, bending for a find, startled, setting a beam.
  const rope = (name: string): string => (by(name).icon!.section as string).slice(0, 4);
  assert.deepEqual(["move-sniff", "move-look", "move-shake", "move-hang", "move-take", "move-startle", "move-prop"].map(rope), Array(7).fill("rest"), "standing");
  assert.deepEqual(["dig", "move-little", "move-pebble", "move-both", "move-fast", "move-push", "move-stroke", "move-fetch", "move-bring", "step-out", "set-out", "turn"].map(rope), Array(12).fill("load"), "digging, and walking with the cart on its left");
  assert.deepEqual([rope("walk-home"), rope("far-home")], ["back", "back"], "and walking home, the cart on its right");
  // Still, the cart is the same cart: at its place, with its load.
  assert.deepEqual([by("move-sniff").icon!.x, by("move-sniff").icon!.y, by("move-sniff").icon!.section], [dig.icon!.x, dig.icon!.y, "rest2"]);
  // The mole stepped back for a lantern stands in front of its cart.
  assert.ok((by("lantern-hang").mole!.x as number) < (by("lantern-hang").icon!.x as number) + 7);
  // In the burrow the element is the mark, a part of the same animation, and with the mole at home no cart is
  // in the tunnel.
  const claws = by("burrow-claws");
  assert.deepEqual([claws.icon!.path, claws.icon!.section, claws.icon!.opacity, z(claws.icon!) > z(claws.w0!), by("look-asleep").icon!.opacity], ["animations/cart.anim", "mark", 100, true, 0]);
});

test("what the mole gathers is seen: a coin for the wallet comes out of the face, and at home the burrow says what it brought", () => {
  // The coin is a part of the earth's animation, played where earth flies: not in a pause, not on a walk.
  assert.deepEqual([by("coin").soil!.section, by("dig").soil!.section], ["coin", "spray"]);
  assert.equal(front({ ...DIGGING, coin: true, move: "sniff" }).find((e) => e.id === "soil")!.section, "still");
  assert.equal(front({ ...DIGGING, coin: true, phase: "back" }).find((e) => e.id === "soil")!.section, "pass_l");
  // At home the word stands in the corner, gold, in a small box of its own, as wide as the word: where the
  // distance stands in the tunnel is its bed, and bare, the z's of the mole asleep rise through the word.
  const home = by("home-with");
  assert.deepEqual([home.tag!.text, home.tag!.font, home.tag!.color, home.tag!.x, home.tag!.y, home.tag!.align, home.b_l0!.text], ["+124", "tiny", "#FFD23FFF", 3, 0, "top_left", "bank 364"]);
  assert.deepEqual([home.tip!.x, home.tip!.y, home.tip!.width, home.tip!.fill, home.rest!.text, home.icon!.opacity], [1, -1, 19, "solid", "", 0]);
  assert.ok((home.tip!.z_index as number) > (home.mole!.z_index as number) && (home.tag!.z_index as number) > (home.tip!.z_index as number), "over the mole and its z's");
  // Out in the tunnel it stands where the distance does, as before.
  assert.deepEqual([by("emptied").tag!.font, by("emptied").tag!.x], ["condensed", 14]);
});

test("the burrow has a door: open while the mole is out, shut while it is at home, or Gran is", () => {
  // In the burrow the door is in its right part, which has a bit for it after its three pieces of furniture.
  assert.deepEqual([by("burrow").w2!.path, by("burrow-asleep").w2!.path, by("asleep").w2!.path], ["images/room_c_8.png", "images/room_c_0.png", "images/room_c_0.png"]);
  assert.deepEqual([by("mark-0").w2!.path, by("asleep-furnished").w2!.path], ["images/room_c_15.png", "images/room_c_7.png"]);
  // And at the tunnel's beginning, where the mole walks out through it and the wheel finds it shut.
  assert.deepEqual([by("start").piece!.path, by("arrive").piece!.path, by("look-home").piece!.path, by("look-home-shut").piece!.path], ["images/piece_den.png", "images/piece_den.png", "images/piece_den.png", "images/piece_den_shut.png"]);
  // Gran keeps it shut once she is home: she sits where its leaf would stand open.
  assert.deepEqual([by("burrow-gran").w2!.path, by("asleep-gran").w2!.path], ["images/room_c_7.png", "images/room_c_7.png"]);
  // The other things the tunnel passes have no door.
  assert.equal(by("carrots").piece!.path, "images/piece_carrots.png");
});

test("a kind OK brought in for the first time is shown: its picture and name at the left, its line on the back", () => {
  const found = by("found");
  // In an element no find of the tunnel is using: the coin has the second, the snail the fourth.
  assert.deepEqual([found.f0!.path, found.f0!.section, found.f0!.x, found.f0!.opacity], ["animations/find_26.anim", "lie", 2, 100]);
  assert.deepEqual([found.tag!.text, found.tag!.color, found.tag!.font, found.tag!.y], ["RING", "#FFD23FFF", "small", -2], "its name in the corner over the tunnel, small, and no distance meanwhile");
  assert.deepEqual([found.b_big!.text, found.b_l0!.text, found.b_l1!.text, found.b_l2!.text, found.b_place!.text], ["Ring", "clay", "worth 120", "10 of 38 kinds", "Engraved G. Gran will want it."]);
  assert.deepEqual([by("found-room").f0!.path, by("found-room").f0!.opacity, by("found-room").tag!.text, by("found-room").tag!.font], ["animations/find_0.anim", 100, "WORM", "small"]);
  assert.equal(by("dig").b_place!.text, "under the neighbour's lawn. 9/38 kinds");
});

test("the story: OK shows a note with its three lines, Gran waits in the earth ahead, and then she is home", () => {
  const note = by("note");
  assert.deepEqual([note.f0!.path, note.f0!.opacity, note.tag!.text], ["animations/find_38.anim", 100, "NOTE"], "the paper, and what it is");
  assert.deepEqual([note.b_big!.text, note.b_l0!.text, note.b_place!.text, note.b_k1!.text, note.b_k2!.text], ["Note 1", "at 1.8m", "Digby. Gone east to see", "what is under the hill.", "Mind the house. Gran"]);
  // Her room is a piece of the tunnel like the carrots: it shows through the earth not yet dug.
  const ahead = by("gran-ahead");
  assert.deepEqual([ahead.piece!.path, ahead.piece!.x, ahead.piece!.opacity], ["images/piece_gran.png", 61, 100]);
  assert.deepEqual([by("meeting").tag!.text, by("meeting").b_big!.text, by("meeting").b_place!.text], ["GRAN!", "Gran", "Tea is ready. It always is."]);
  // Home: the same element shows her in the burrow, and no longer in the tunnel.
  const home = by("burrow-gran");
  assert.deepEqual([home.piece!.path, home.piece!.x, home.piece!.opacity, home.b_place!.text], ["images/gran.png", 56, 100, "Mind the rug."]);
  assert.deepEqual([by("asleep-gran").piece!.path, by("asleep-gran").piece!.opacity], ["images/gran.png", 35]);
  assert.equal(by("burrow").piece!.opacity, 0);
});

test("the gallery: a paper on the board for every note read, and each stand shows its soil's best find once both are there", () => {
  const open = by("gallery");
  assert.deepEqual([open.w0!.path, open.w0!.x, open.w1!.path, open.w1!.x, open.w2!.path, open.w2!.x], ["images/gal_a_2.png", 0, "images/gal_b_0.png", 14, "images/gal_c_0.png", 42]);
  assert.deepEqual([open.icon!.opacity, open.tag!.text, open.rest!.text, open.b_big!.text, open.b_l1!.text], [0, "", "", "Gallery", "2 of 6 notes"]);
  // The coin is found, but its stand is not bought: nothing on it. Bought: the coin, lifted onto it.
  assert.equal(open.f0!.opacity, 0);
  const coin = by("gallery-coin");
  assert.deepEqual([coin.w1!.path, coin.f0!.path, coin.f0!.section, coin.f0!.x, coin.f0!.y, coin.f0!.opacity, coin.f1!.opacity], ["images/gal_b_1.png", "animations/find_3.anim", "lie", 16, -2, 100, 0]);
  assert.equal(by("gallery-waiting").f1!.opacity, 0, "the stand is there, the ring is not found");
  // Six stands in the six elements that are animations, and the mark on the board or over a stand.
  const full = by("gallery-full");
  assert.deepEqual(["f0", "f1", "f2", "f3", "mole", "soil"].map((id) => [full[id]!.path, full[id]!.x, full[id]!.opacity]), [3, 26, 28, 9, 8, 13].map((kind, i) => [`animations/find_${kind}.anim`, [16, 25, 34, 43, 52, 60][i], 100]));
  // Each stands in the very middle of its stand, which is seven columns wide and begins at column 15 + 9 i: the
  // first five are five columns wide and stand a column in; the crown, seven wide, fills its stand.
  assert.deepEqual([full.f0!.x, full.soil!.x], [15 + 1, 15 + 9 * 5]);
  assert.deepEqual([full.w0!.path, full.w1!.path, full.w2!.path], ["images/gal_a_6.png", "images/gal_b_7.png", "images/gal_c_7.png"]);
  assert.deepEqual([[by("gallery-board").icon!.x, by("gallery-board").icon!.y], [full.icon!.x, full.icon!.y]], [[5, 0], [62, 6]]);
  assert.deepEqual([by("gallery-board").b_big!.text, by("gallery-board").b_place!.text, by("gallery-stand").b_l2!.text, coin.b_k1!.text], ["Note 2", "Clay. Slow going.", "260 short", "On it: Coin"]);
  for (let n = 0; n <= 6; n++) assert.ok(existsSync(new URL(`../src/images/gal_a_${n}.png`, import.meta.url)));
  for (let bits = 0; bits < 8; bits++) for (const part of ["b", "c"]) assert.ok(existsSync(new URL(`../src/images/gal_${part}_${bits}.png`, import.meta.url)));
});

test("with every kind found the mole wears the crown, on both displays", () => {
  assert.deepEqual([by("dig").mole!.path, by("crowned").mole!.path, by("crowned").b_mole!.path, by("crowned").mole!.section], ["animations/dig.anim", "animations/dig_crown.anim", "animations/dig_crown_back.anim", "dig"]);
});

test("the distance stands in the tunnel behind the mole, under the home's picture and the earth: the mole digs it out", () => {
  const z = (e: Record<string, unknown>): number => e.z_index as number;
  const dig = by("dig");
  assert.ok(z(dig.tag!) > z(dig.w0!) && z(dig.tag!) > z(dig.w2!), "over the walls");
  for (const id of ["earth", "face", "piece", "f0", "mole", "soil"]) assert.ok(z(dig.tag!) < z(dig[id]!), `under ${id}`);
  // A new burrow: the home's picture covers the display's left, where the distance stands, and moves out.
  const home = (name: string): number => (by(name).piece!.x as number) + 44;
  assert.deepEqual([by("out-1").piece!.path, home("out-1"), home("out-2"), home("out-3")], ["images/piece_den.png", 31, 16, 1], "the column the home ends at: all of the distance behind it, some, none");
  assert.deepEqual([said(by("out-1")), said(by("out-3"))], ["0.2m", "0.5m"]);
  // The longest distance there is ends before the mole begins.
  assert.equal(by("meeting").mole!.x, 37);
  // A word a press brought stands in the distance's place, gold, and in front of everything.
  const word = by("emptied");
  assert.deepEqual([word.tag!.text, word.tag!.color, word.tag!.font, word.tag!.y], ["+124", "#FFD23FFF", "condensed", 4]);
  for (const id of ["earth", "piece", "f0", "mole", "soil"]) assert.ok(z(word.tag!) > z(word[id]!), `over ${id}`);
  assert.deepEqual([by("meeting").tag!.text, by("meeting").tag!.color], ["GRAN!", "#FFD23FFF"]);
});

test("the tunnel is dark but for its lights: a lantern in each stretch of wall that has one yet, and the mole's lamp", () => {
  const z = (e: Record<string, unknown>): number => e.z_index as number;
  const dig = by("dig");
  // Seventeen lanterns hang. The stretch at the display's left is the seventeenth and lit; the next is not yet.
  assert.deepEqual([dig.w0!.path, dig.w1!.path], ["images/wall_0_lit.png", "images/wall_0.png"]);
  assert.deepEqual([dig.l0!.path, dig.l0!.x, dig.l0!.opacity, dig.l1!.opacity], ["animations/lantern.anim", 9 - 13, 100, 0], "the lantern in the middle of its stretch, at column 9");
  assert.ok(z(dig.l0!) > z(dig.piece!) && z(dig.l0!) < z(dig.mole!), "behind the mole");
  // The mole's lamp: on the earth it digs at, and on roof and floor around it, in the element of the earth it
  // throws, which lies under the mole and leaves the tunnel's dark band to the distance.
  assert.deepEqual([dig.earth!.path, dig.soil!.opacity], ["images/earth_0.png", 100]);
  assert.ok(z(dig.soil!) < z(dig.mole!) && z(dig.soil!) > z(dig.tag!));
  assert.equal(by("turn").earth!.path, "images/earth_0_dim.png", "no lamp on the earth when the mole has turned from it");
  // The lamp's light is in the colors of the soil the mole is in: on its way home from the rock, in the clay.
  assert.deepEqual([by("stone").soil!.path, by("far-home").soil!.path, by("far-home").w0!.path], ["animations/soil_3.anim", "animations/soil_1.anim", "images/wall_1.png"]);
  // What flies round a lantern is a part of its animation.
  // A round can be joined at any of its 24 steps: the part's name ends in the step the clock is at.
  assert.deepEqual(["dig", "lantern-flies", "lantern-moth", "lantern-bat", "lantern-joined"].map((name) => by(name).l0!.section), ["calm0", "flies0", "moth0", "bat0", "flies13"]);
  // A lantern that does not show is the same at every step of the clock: it is not sent again.
  assert.deepEqual(front({ ...DIGGING, step: 5 }).find((e) => e.id === "l1"), front({ ...DIGGING, step: 6, left: 1180 }).find((e) => e.id === "l1"));
  // A find is as bright as it lies near a light: 13 columns from the mole's lamp, bright; 37, faint.
  const dark = by("dark");
  assert.deepEqual([dark.w0!.path, dark.w1!.path, dark.l0!.opacity, dark.l1!.opacity], ["images/wall_0.png", "images/wall_0.png", 0, 0]);
  const bone = Object.values(dark).find((e) => e.path === "animations/find_5.anim")!;
  const coin = Object.values(dark).find((e) => e.path === "animations/find_3.anim")!;
  assert.deepEqual([bone.opacity, coin.opacity], [100, 30]);
});

test("the mole hangs the next lantern: turned round, four columns back, the lantern in its mitt where it will hang", () => {
  const hang = by("lantern-hang");
  // The tunnel reaches 1206 cm: the seventeenth lantern's place is 18 cm back, at column 33.
  assert.deepEqual([hang.mole!.section, hang.mole!.x, hang.soil!.section], ["hang", 51 - 18 - 1, "still"]);
  assert.deepEqual([hang.w0!.path, hang.l0!.opacity, hang.l1!.opacity], ["images/wall_0.png", 0, 0], "not on the roof yet: the stretch is still dark");
  // Hung: the lantern's own picture has it in its middle, 13 columns in, and one column is the hook's left.
  const hung = by("dig");
  assert.equal((hang.mole!.x as number) + 1, 33);
  assert.equal(((hung.l0!.x as number) + 13) % 72, 9);
});
