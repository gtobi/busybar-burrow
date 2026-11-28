/**
 * One of each screen of Burrow, as the app draws it. The app's own `front()` and `back()` make them
 * (shared/view.ts) from a View written out by hand for each state, so nothing here can show what the app would
 * not.
 *
 * Two things read them. shared/states.test.ts holds both displays to their fixed set of elements and to files
 * that are there. tools/show puts the states on the emulated bar one after another: `go run -C tools/show .
 * -states`.
 *
 * It runs under Node, as the tests do, which the app does not: so the imports are by file.
 */
import type { Element } from "./screen.ts";
import { SEGMENT, lanterns, metres } from "./dig.ts";
import { FINDS as FIND_WORDS, GRAN as GRAN_WORDS, NOTES as NOTE_WORDS, PIECES as PIECE_WORDS, STAND_LINE, rows } from "./words.ts";

const FINDS = rows(FIND_WORDS);
const PIECES = rows(PIECE_WORDS);
const NOTES = rows(NOTE_WORDS);
const GRAN = rows(GRAN_WORDS).map((line) => line[0]!);
import { MOVES, ROOM_PIECES, away, back, deal, front, keysOf, type Card, type Move, type View } from "./view.ts";

export type State = {
  /** What tools/show calls it. */
  name: string;
  /** What it shows, in a few words. */
  title: string;
  /** For tools/show, which was made for an app with scenes and moments of several seconds: Burrow has neither. */
  scene: string;
  once: string;
  moment: string;
  /** What the app sends as the state begins: one frame, or two where a find drops (falling, then lying). */
  frames: Element[][];
  after: Element[] | null;
};

/**
 * A find: its kind, where it lies, and whether it lies on the floor, still sits in the earth or falls, in one of
 * three ways. Its slot is its stretch of the tunnel's, of four.
 */
export const on = (kind: number, cm: number, state: View["finds"][number]["state"] = "lie", way = 0): View["finds"][number] => ({ kind, cm, slot: ((Math.floor(cm / SEGMENT) % 4) + 4) % 4, state, way });

const card = (title: string, column: string[], ...wide: string[]): Card => ({ title, column, wide });

/** A mole twelve metres in, in the soil, its lamp burning: every state is this with something changed. */
export const DIGGING: View = {
  mode: "dig",
  phase: "dig",
  asleep: false,
  walk: false,
  left: 1230 - 51,
  face: 1230,
  at: 1230,
  // A coin the full cart left behind, on the floor some way back, and a snail in the earth ahead.
  finds: [on(3, 1186), on(17, 1238, "sit")],
  landed: true,
  bites: 0,
  // Seventeen lanterns hang, the last 24 cm behind the mole; nothing flies round the two in view.
  lanterns: 17,
  flutter: 0,
  step: 0,
  move: "dig",
  coin: false,
  aside: 0,
  beam: -1,
  tag: "12.3m",
  pop: "",
  distance: "12.3m",
  place: "under the neighbour's lawn. 9/38 kinds",
  bank: "240",
  pockets: 34,
  pocketSize: 60,
  cart: 3,
  cartSize: 5,
  lamp: "lamp 18 min",
  under: "",
  pick: false,
  // The rug and the bed are bought.
  owned: 0b00000011,
  mark: -1,
  // Two of Gran's notes are read; no stand is bought; the coin, the topsoil's best, is found.
  notes: 2,
  stands: 0,
  best: 0b000001,
  gran: false,
  crowned: false,
  shown: -1,
  name: "",
  card: null,
};

/** The states. Nothing in them counts down, so the moment is not asked for. */
export function states(): State[] {
  const list: State[] = [];
  const add = (name: string, title: string, change: Partial<View>): void => {
    const v: View = { ...DIGGING, ...change };
    list.push({ name, title, scene: "", once: "", moment: "", frames: [[...front(v), ...back(v)]], after: null });
  };
  /** The mole at a place, the display following it. */
  /** The tunnel so long, the mole at its end: on the back how far that is, on the front the same in metres. */
  const at = (cm: number, far: string, place: string): Partial<View> => ({ face: cm, at: cm, left: Math.max(-44, cm - 51), tag: metres(cm * 10), distance: far, place, lanterns: lanterns(cm * 10) });
  /** The mole somewhere along its tunnel, which ends where it does in every other state, the display following it. */
  const walking = (cm: number, phase: View["phase"], lamp: string): Partial<View> => ({ phase, at: cm, left: Math.max(-44, cm - 51), lamp, finds: [] });
  /** The same far from both ends of the tunnel: the display shows a walk, the walls of the soil the mole is in standing still. */
  const strolling = (cm: number, phase: View["phase"], lamp: string, tag: string): Partial<View> => ({ phase, walk: true, left: Math.floor(cm / 72) * 72, at: Math.floor(cm / 72) * 72 + 51, lamp, tag, finds: [] });

  // A new burrow has a doorstep: twenty centimetres of tunnel before its door. The mole steps out, and digs.
  const fresh: Partial<View> = { face: 20, at: 0, left: -44, phase: "out", tag: "0.0m", distance: "0.2m", place: "at home. 0/38 kinds", lanterns: 0, finds: [on(0, 4, "sit")], bank: "0", pockets: 0, pocketSize: 30, cart: 0, cartSize: 3, lamp: "on his way out" };
  add("start", "A new burrow: the mole at its door, the doorstep free of earth, a worm in the roof over it", fresh);
  add("step-out", "It steps out of its door: two thirds of the doorstep, and the display follows", { ...fresh, at: 13, left: -38 });
  // The distance stands in the tunnel behind the mole, and the home lies over it: it comes out as the home goes.
  add("out-1", "At the doorstep's end it begins to dig: the distance is still behind the home", { ...at(20, "0.2m", "at home"), finds: [on(0, 4, "sit")], bank: "0", pockets: 0, pocketSize: 30, cart: 0, cartSize: 3 });
  add("out-2", "35 cm: its last letters show", { ...at(35, "0.3m", "at home"), finds: [], bank: "0", pockets: 7, pocketSize: 30, cart: 1, cartSize: 3 });
  add("out-3", "50 cm: the home is gone, the distance stands whole", { ...at(50, "0.5m", "at home"), finds: [], bank: "0", pockets: 10, pocketSize: 30, cart: 1, cartSize: 3 });
  // A find drops when the mole has dug past it: it falls out of the roof behind the mole, and lies there.
  const drop = (name: string, title: string, change: Partial<View>): void => {
    const v: View = { ...DIGGING, ...change };
    list.push({ name, title, scene: "", once: "fall", moment: "", frames: [[...front({ ...v, landed: false }), ...back(v)], [...front(v), ...back(v)]], after: null });
  };
  drop("first-find", "The first seconds of digging: the worm drops onto the doorstep, behind the mole", { ...at(28, "0.3m", "at home"), finds: [on(0, 4, "fall")], bank: "0", pockets: 1, pocketSize: 30, cart: 1, cartSize: 3, lamp: "lamp 30 min" });
  add("dig", "The mole digs: a coin it could not carry behind it, a snail in the earth ahead", {});
  add("over", "The snail is over the mole now, and a ruby shows ahead", { ...at(1250, "12.5m", "under the neighbour's lawn"), finds: [on(17, 1238, "sit"), on(8, 1262, "sit")] });
  drop("drop", "A beetle drops, to be taken: straight down, and a bounce", { finds: [on(3, 1186), on(14, 1206, "fall", 0), on(17, 1238, "sit")] });
  drop("tumble", "A key drops turning over, and bounces twice", { finds: [on(3, 1186), on(4, 1206, "fall", 1), on(17, 1238, "sit")] });
  drop("hang", "A boot hangs on a moment, and then it drops", { finds: [on(3, 1186), on(11, 1206, "fall", 2), on(17, 1238, "sit")] });
  // Not every find waits in the roof. Some wait in the earth ahead: the mole digs them out and throws them back.
  add("waits", "Where finds wait: a ring in the middle of the earth ahead, a bone low, a snail in the roof over the mole", { finds: [on(26, 1232, "sit", 1), on(5, 1250, "sit", 2), on(17, 1212, "sit")] });
  // A throw is another animation than the find's own: the app sends the find lying when the clod has landed.
  const toss = (name: string, title: string, flying: View["finds"], lying: View["finds"]): void => {
    const v: View = { ...DIGGING, finds: flying };
    const then: View = { ...DIGGING, finds: lying };
    list.push({ name, title, scene: "", once: "", moment: "toss", frames: [[...front(v), ...back(v)]], after: [...front(then), ...back(then)] });
  };
  toss("throw", "The mole has dug the ring out and throws it back: a clod flies over it and lands, and there the ring lies", [on(26, 1206, "fall", 3), on(5, 1246, "sit", 2)], [on(26, 1206), on(5, 1246, "sit", 2)]);
  toss("throw-far", "A bone from low in the earth, thrown eight columns further", [on(5, 1198, "fall", 8)], [on(5, 1198)]);
  add("take", "The beetle lies: the mole has gone back to it and has a mitt on it", { move: "take", aside: 7, finds: [on(14, 1206), on(17, 1238, "sit")] });
  // Where the roof gave, a beam on a post, seen from the side: the mole set it. It is as bright as the light where it stands.
  add("beam", "A beam the mole set, behind it: near its lamp, bright", { beam: 1204, finds: [on(17, 1238, "sit")] });
  add("beam-far", "The same further back, between the lantern's light and the mole's: fainter", { ...at(1244, "12.4m", "under the neighbour's lawn"), beam: 1204, finds: [] });
  add("beam-look", "Looking back along the tunnel: a beam, a lantern, something left behind", { mode: "look", left: 1160, tag: "11.9m", beam: 1204, under: "Coin, worth 30", pick: true });
  // What the mole gathers is seen. A coin for its wallet comes out of the face; at home the burrow says what it
  // brought.
  add("coin", "The wallet gains a coin: it comes out of the face over the mole's nose, and hops to the mole", { coin: true });
  // Coming back after a long time: the first thing drawn, while what the mole did meanwhile is worked out.
  add("back-after", "Back after two weeks: the burrow as it was left, and how long it was, while the time away is worked out", away("14 DAYS", "1.2k", 0b00000011, false, false));
  add("home-with", "It has come home and unloaded: the burrow says what went into the bank", { phase: "home", asleep: true, at: 0, lamp: "lamp fills, 30 min", pop: "+124", bank: "364", pockets: 0, cart: 0 });
  // The cart the mole has with it, behind it: what shows over its rim is how full it is.
  add("cart-empty", "The cart behind the mole, empty", { cart: 0, finds: [on(17, 1238, "sit")] });
  add("cart-little", "A find or two in it", { cart: 1, finds: [on(17, 1238, "sit")] });
  add("cart-heaped", "As many as it holds: heaped", { cart: 5, finds: [on(17, 1238, "sit")] });
  // Light and dark: a lantern in the middle of every stretch of wall that has one yet, and the mole's lamp.
  add("lantern-flies", "Flies round the lantern behind the mole", { flutter: 0b010 });
  add("lantern-moth", "A moth at the lantern", { flutter: 0b101 });
  add("lantern-bat", "A bat round the lantern", { flutter: 0b111 });
  add("lantern-joined", "The lantern was moved: the flies go on from the middle of their round", { flutter: 0b010, step: 13 });
  add("lantern-hang", "The mole hangs the next lantern: it is in its mitt, not on the roof yet", { ...at(1206, "12.0m", "under the neighbour's lawn"), move: "hang", aside: 5, lanterns: 16, finds: [on(3, 1186)] });
  add("dark", "No lantern near: the mole's lamp is the only light, and the coin behind it is faint", { ...at(1260, "12.6m", "under the neighbour's lawn"), lanterns: 15, finds: [on(3, 1212), on(5, 1236)] });
  // The centimetre the mole is digging comes out in three bites, in changing order.
  add("bite-1", "The face: the first bite is out, here the middle", { bites: 2 });
  add("bite-2", "The face: two bites are out", { bites: 3 });
  add("bite-3", "The face: all three are out, and the tunnel is about to be a pixel longer", { bites: 7 });
  // The ways the mole moves, one for each beat of 6.4 seconds.
  const TITLES: Record<Move, string> = {
    dig: "its mitts in turn, a spray behind it",
    little: "its mitts in turn, and little comes of it",
    pebble: "a pebble comes out, flies far and bounces",
    both: "both mitts at once, with a lunge",
    fast: "a fast scrabble",
    push: "it leans in with its whole weight",
    sniff: "a pause: it sniffs",
    look: "a pause: it looks at you and waves",
    shake: "a pause: it shakes the earth off and sneezes",
    stroke: "after a turn of the wheel: it scrabbles, and everything flies",
    hang: "it hangs a lantern: turned round, a step back, the lantern lifted and held up to the roof",
    fetch: "a find lies behind it: it walks back to it",
    take: "it bends to the find, a mitt on it, and has it",
    bring: "and walks to the earth again",
    startle: "the roof gives behind it: bits come down, it turns round and looks",
    prop: "a step back, it carries a post and stands it up under the roof",
  };
  // Hanging, and going back for the coin that lies 44 columns behind the tunnel's end, the mole stands back.
  const ASIDE: Partial<Record<Move, number>> = { hang: 5, fetch: 14, take: 27, bring: 14, prop: 15 };
  for (const move of Object.keys(MOVES) as Move[]) if (move !== "dig") add(`move-${move}`, `The mole: ${TITLES[move]}`, { move, aside: ASIDE[move] ?? 0 });
  add("emptied", "OK at the mole: what it brought", { pop: "+124", bank: "364", pockets: 0, cart: 0, lamp: "lamp 30 min" });
  add("full", "Wallet and cart are full: what drops now stays on the floor", { pockets: 60, cart: 5, finds: [on(3, 1186), on(23, 1206), on(17, 1238, "sit")] });
  // A lamp is one trip: out to the end of the tunnel, digging, home while the lamp still lights the way.
  add("turn", "The oil left is the walk home: the mole turns round", { ...walking(1230, "back", "walking home"), finds: [on(3, 1186), on(17, 1238, "sit")], pockets: 60, cart: 5 });
  add("walk-home", "Walking home: lanterns and stones pass at the pace of its legs, the distance runs", { ...strolling(700, "back", "walking home", "7.0m"), pockets: 60, cart: 5 });
  add("far-home", "A long way home: the tunnel ends in the rock, the mole walks in the clay", { ...at(120000, "1.20km", "under the fields"), ...strolling(9000, "back", "walking home", "90.0m") });
  add("arrive", "Nearly home", { ...walking(12, "back", "walking home"), pockets: 60, cart: 5 });
  add("asleep", "At home: it has unloaded, and sleeps in its bed while the lamp fills. Nothing asks for anything", { phase: "home", asleep: true, at: 0, lamp: "lamp fills, 12 min", bank: "341", pockets: 0, cart: 0 });
  add("asleep-floor", "Asleep on the floor: the bed is not bought yet", { phase: "home", asleep: true, at: 0, lamp: "lamp fills, 12 min", bank: "7", pockets: 0, cart: 0, owned: 0 });
  add("asleep-furnished", "Asleep in a burrow with all its furniture", { phase: "home", asleep: true, at: 0, lamp: "lamp fills, 3 h", bank: "12k", pockets: 0, cart: 0, owned: 255 });
  add("set-out", "The lamp is full: on his way out again, the lanterns coming toward him", { ...strolling(300, "out", "on his way out", "3.0m"), bank: "341", pockets: 0, cart: 0 });
  add("too-far", "At home, awake: the tunnel is longer than the lamp reaches", { ...at(60000, "600m", "under the fields"), phase: "home", asleep: false, at: 0, lamp: "lamp too small", finds: [], pockets: 0, cart: 0 });
  add("look-asleep", "The wheel walks the dim tunnel while the mole sleeps at home", { mode: "look", phase: "home", asleep: true, at: 0, lamp: "lamp fills, 12 min", left: 1160, tag: "11.9m", under: "Coin, worth 30", pick: true, pockets: 0, cart: 0 });
  add("away", "Opened after a while: how far the mole got", { ...at(4810, "48.1m", "by the water pipe"), finds: [], pop: "+35.8m" });
  add("carrots", "Two metres in: carrots, from below", { ...at(226, "2.2m", "under the carrots"), finds: [on(24, 184)] });
  add("clay", "Where the soil ends and the clay begins", { ...at(2030, "20.3m", "under the road"), finds: [on(17, 1990)] });
  add("stone", "Deep in the stone", { ...at(120000, "1.20km", "under the fields"), finds: [on(19, 119960), on(21, 119978)] });
  add("ember", "Deeper: ember", { ...at(1600000, "16.0km", "under the river"), finds: [on(22, 1599960)] });
  add("look", "Looking back along the tunnel, something left behind in view", { mode: "look", left: 1160, tag: "11.9m", under: "Coin, worth 30", pick: true });
  add("look-home", "Looking back as far as home: its door stands open while the mole is out", { mode: "look", left: -44, tag: "0.0m", finds: [], under: "home", pick: false });
  add("look-home-shut", "The same while the mole is at home: the door is shut", { mode: "look", phase: "home", asleep: true, at: 0, lamp: "lamp fills, 12 min", left: -44, tag: "0.0m", finds: [], under: "home", pick: false, pockets: 0, cart: 0 });
  add("look-bones", "Looking back at something very old", { ...at(13000, "130m", "by the old bones"), mode: "look", left: 11990, tag: "120m", finds: [], under: "something very old" });
  add("picked", "Looking back: OK picked it up", { mode: "look", left: 1160, tag: "11.9m", pop: "+12", bank: "252", finds: [] });
  // Every kind there is, four to a screen, lying in the tunnel a little way back.
  for (let n = 0; n < FINDS.length; n += 4) {
    const some = FINDS.slice(n, n + 4).map((_, i) => ({ kind: n + i, cm: 1180 + 9 * i, slot: i, state: "lie" as const, way: 0 }));
    const names = FINDS.slice(n, n + 4).map((find) => find[0]!.toLowerCase()).join(", ");
    add(`finds-${n / 4 + 1}`, `What there is to find, on the floor: ${names}`, { finds: some });
    add(`sits-${n / 4 + 1}`, `The same, still in the earth: ${names}`, { finds: some.map((f, i) => ({ ...f, cm: 1206 + 12 * i, state: "sit" as const })) });
  }
  // OK brought in a kind for the first time: it is shown for a moment, and the back has its line.
  add("found", "OK brought a ring, the first: its picture and name, and on the back its line", { shown: 26, name: "RING", bank: "364", pockets: 0, cart: 0, card: card("Ring", ["clay", "worth 120", "10 of 38 kinds"], "Engraved G. Gran will want it.") });
  add("found-room", "The same at home: the mole brought it in while nobody looked", { phase: "home", asleep: true, at: 0, lamp: "lamp fills, 12 min", shown: 0, name: "WORM", card: card("Worm", ["topsoil", "worth 4", "1 of 38 kinds"], "Not treasure. It disagrees.") });
  // The burrow, opened with Start: the mole's room, which is the shop. The mole is out at its work.
  // With a piece chosen the line of keys follows from its lines, as in the app (keysOf).
  const room = (title: string, mark: number, change: Partial<View>, name: string, column: string[], ...wide: string[]): void =>
    add(title.split(":")[0]!, `The burrow: ${title.split(": ")[1]}`, { mode: "burrow", mark, card: card(name, column, ...wide, ...(mark < 0 ? [] : [keysOf(column, true)])), ...change });
  room("burrow: just opened, nothing chosen", -1, {}, "Burrow", ["bank 240", "2 of 8 pieces"], "", "WHEEL choose   START gallery", "BACK mole");
  room("burrow-claws: the claws, what the next do and their price", 0, {}, "Claws 3", ["price 19", "bank 240", "OK buys"], "Sharper claws dig faster.", "digs 13.7 m an hour, now 11.9");
  room("burrow-lamp: the lamp, and how far the next reaches", 1, {}, "Lamp 1", ["price 60", "bank 240", "OK buys"], "Burns longer, and reaches further.", "reaches 1.00km, now 500m");
  room("burrow-best: the best lamp there is", 1, {}, "Lamp 8", ["the best", "bank 240"], "Burns longer, and reaches further.", "reaches 48.00km");
  room("burrow-table: a piece of furniture not bought yet", 6, {}, "Table", ["price 60", "bank 240", "OK buys"], "For tea. Two cups, to be safe.", "");
  room("burrow-poor: not enough in the bank", 9, { bank: "7" }, "Stove", ["price 6.0k", "bank 7", "5.9k short"], "Keeps a glow through the night.", "");
  room("burrow-yours: a piece that is bought", 5, {}, "Bed", ["yours", "bank 240"], "He sleeps here, not on the floor.", "");
  room("burrow-asleep: opened while the mole sleeps in it", 4, { phase: "home", asleep: true, at: 0, lamp: "lamp fills, 12 min" }, "Rug", ["yours", "bank 240"], "Warm feet. Changes nothing else.", "");
  // The mark on every piece in turn, in a burrow with all its furniture.
  for (let i = 0; i < ROOM_PIECES; i++) {
    const name = i < 4 ? ["Claws", "Lamp", "Wallet", "Cart"][i]! : PIECES[i - 4]![0]!;
    // One of the four has a level and a price, a piece of furniture is bought once: the sign on the front says so.
    room(`mark-${i}: the mark on the ${name.toLowerCase()}, and the sign for it`, i, { owned: 255 }, i < 4 ? `${name} 2` : name, i < 4 ? deal("60", "", "240", "") : deal(null, "yours", "240", ""), "", "");
  }
  // The story. OK shows a note that was not read yet, its three lines on the back.
  add("note", "OK shows one of Gran's notes, the first", { shown: FINDS.length, name: "NOTE", card: card("Note 1", ["at 1.8m"], ...NOTES[0]!) });
  // Where Gran waits, 100 m into the deep: her room shows in the earth ahead, and OK is the meeting.
  add("gran-ahead", "Deep down: a room in the earth ahead, a kettle on", { ...at(1509990, "15.09km", "under the river"), finds: [] });
  add("meeting", "The meeting: Gran and the mole nose to nose", { ...at(1510008, "15.10km", "under the river"), finds: [], pop: "GRAN!", card: card("Gran", ["after 15.10km"], GRAN[0]!) });
  add("burrow-gran", "The burrow with Gran home: she has something to say", { mode: "burrow", owned: 255, gran: true, notes: 6, card: card("Burrow", ["bank 240", "8 of 8 pieces"], GRAN[5]!, "WHEEL choose   START gallery", "BACK mole") });
  add("asleep-gran", "Asleep at home, and Gran in her chair", { phase: "home", asleep: true, at: 0, lamp: "lamp fills, 3 h", owned: 255, gran: true, pockets: 0, cart: 0 });
  add("crowned", "Every kind is found: the mole wears the crown", { crowned: true, place: "under the neighbour's lawn. 38/38 kinds" });
  // The gallery, on Start again: the board with Gran's notes, and a stand for each soil's best find.
  const hall = (name: string, title: string, mark: number, change: Partial<View>, head: string, column: string[], ...wide: string[]): void =>
    add(name, `The gallery: ${title}`, { mode: "gallery", mark, card: card(head, column, ...wide, ...(mark < 1 ? [] : [keysOf(column, false)])), ...change });
  hall("gallery", "just opened, two notes on the board, no stand yet", -1, {}, "Gallery", ["bank 240", "2 of 6 notes"], "", "WHEEL choose   START mole", "BACK mole");
  hall("gallery-board", "the board, and the note it shows", 0, {}, "Note 2", ["of 2", "at 40.0m", "OK the next"], ...NOTES[1]!);
  hall("gallery-stand", "a stand not bought yet", 2, {}, "Stand 2", ["price 500", "bank 240", "260 short"], STAND_LINE, "");
  hall("gallery-coin", "the topsoil's stand, bought, with the coin on it", 1, { stands: 0b000001 }, "Stand 1", ["yours", "bank 140"], STAND_LINE, "On it: Coin");
  hall("gallery-waiting", "a stand whose find is not found yet", 2, { stands: 0b000011 }, "Stand 2", ["yours", "bank 140"], STAND_LINE, "Waiting for the clay's best");
  hall("gallery-full", "every note, every stand, every best find", 6, { notes: 6, stands: 63, best: 63 }, "Stand 6", ["yours", "bank 1.2M"], STAND_LINE, "On it: Crown");
  return list;
}
