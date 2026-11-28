/**
 * The two displays: what each shows for a state of the game. Nothing here touches the bar or the clock: `front()`
 * and `back()` turn a View, the state as the app has worked it out, into the elements to draw. So the same code
 * draws the app's screens and the previews of them (shared/states.ts, tools/show).
 *
 * It lies in shared/ and not beside main.ts because the build makes a script of its own of every file in src/, and
 * the package is to be one script.
 */
import { BEST, LANTERN_AT, PIECES, layerAt, mix, type Phase } from "./dig.ts";
import type { Element } from "./screen.ts";

const WHITE = "#FFFFFFFF";
const GOLD = "#FFD23FFF";
/** On the sign: a price the bank does not hold, and what is bought already. */
const RED = "#FF6A55FF";
const GREEN = "#8FE08FFF";

/** The display is so many pixels wide, and a pixel is a centimetre of tunnel. */
const WIDTH = 72;
/** At the mole, the face of the tunnel stands at this column: the tunnel behind it, earth and the distance before it. */
export const FACE_X = 51;
/** The mole's home lies before the tunnel's beginning: the display never looks further left than its wall. */
export const HOME = -44;
/** The picture of the earth at work begins so many columns behind the face: `soilBack` in tools/art. */
const SOIL_BACK = 28;
/**
 * The distance stands in the dark of the tunnel behind the mole and its cart, in the 27 columns left of the
 * cart, which must not cover it: in the condensed font, whose digits are seven rows tall. Its widest form,
 * "9999m", is 25 columns wide and stands from the second column to the last but one (`metres` in shared/dig.ts
 * keeps it to five letters). The bar
 * draws a text two rows below where it is put: so its digits fill rows 6 to 12 of the tunnel's eleven, rows 4
 * to 14: two dark rows over them and two under.
 *
 * In that font a digit is four columns wide with one after it, and a point has a column of its own space on
 * each side besides: two dark columns before it and two after. The author wants one. So a distance with a
 * point is three texts, set where they belong: the metres, the point, and the rest.
 *
 * It lies over the walls and under everything else: under the picture of the mole's home and under the earth not
 * yet dug. So in a new burrow it is not seen, and comes into view from its right end as the home moves out of
 * the display: the mole digs it out. A word a press brought stands in its place, in front of everything.
 */
const TAG_X = 14;
const TAG_Y = 4;
/** A find's name, while OK shows it, stands in the five rows of earth over the tunnel, in the small font. */
const NAME_Y = -2;
/**
 * The tooltip by the thing the wheel has chosen: its name and its price, in the bar's smallest font, in a black
 * box with an edge, just as wide as its words. It took the place of a sign across the whole display, which the
 * author did not like: it hid half the room, and jumped or made the room slide.
 *
 * The smallest font is not of one width. Its capitals, digits and marks are four rows high, from the row under
 * the text's y, and so many columns wide, with one column between two: measured on the bar.
 */
function tiny(text: string): number {
  let w = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    w += (c === "." ? 1 : c === " " ? 2 : "KNOQUZ".indexOf(c) >= 0 ? 4 : "MVWY".indexOf(c) >= 0 ? 5 : 3) + 1;
  }
  return Math.max(0, w - 1);
}
/** The tooltip's edge, the columns between its name and its price, and its height: an edge, a row of air, the letters' four, air, an edge. */
const TIP_EDGE = "#8A5A2BFF";
const TIP_GAP = 4;
const TIP_H = 8;
/** Where it begins: over a thing, a row above the display, so that its upper edge is off it; under a thing on the wall, here. */
const TIP_BELOW = 8;
/** While the mole sleeps in it the burrow is drawn at this part of its brightness. */
const DIM = 35;
/** A find still in the earth is drawn at this part of the brightness it has on the floor. */
const SIT = 70;

/**
 * The ways the mole moves while its lamp burns: the part of its animation, and the part of the earth's that goes
 * with it. In a pause no earth flies. The parts are drawn in tools/art (moleParts, soilParts).
 */
export const MOVES = {
  dig: { mole: "dig", soil: "spray" },
  little: { mole: "dig", soil: "trickle" },
  pebble: { mole: "dig", soil: "pebble" },
  both: { mole: "both", soil: "burst" },
  fast: { mole: "fast", soil: "flurry" },
  push: { mole: "push", soil: "trickle" },
  sniff: { mole: "sniff", soil: "" },
  look: { mole: "look", soil: "" },
  shake: { mole: "shake", soil: "" },
  // For a second after a turn of the wheel: it scrabbles, and everything flies. Not one of the ways it chooses.
  stroke: { mole: "fast", soil: "burst" },
  // It hangs a lantern: turned round, a step back, the lantern lifted and held up to the roof. Not chosen either.
  hang: { mole: "hang", soil: "" },
  // It takes a find that lies behind it: it walks back to it, bends and has a mitt on it, and walks to the earth
  // again. Three moves, one after another, and not chosen: the app begins them when a find lies.
  fetch: { mole: "walk_l", soil: "" },
  take: { mole: "take", soil: "" },
  bring: { mole: "walk", soil: "" },
  // The roof gives a little behind it: bits come down, and the mole turns round and looks. Then, a step back,
  // it carries a post and stands it up under the roof. Two moves, one after the other, and not chosen: the app
  // begins them where a beam is to stand. The earth's part is the same in both: so it is not begun anew.
  startle: { mole: "startle", soil: "crumble" },
  prop: { mole: "prop", soil: "crumble" },
} as const;
export type Move = keyof typeof MOVES;

/** The mole keeps to one way of moving for a beat: five rounds of its four steps, which every part divides. */
export const BEAT_MS = 6400;
/** What it does when it digs, each as often as it is named, and when it pauses. */
const DIGS: Move[] = ["dig", "dig", "dig", "little", "pebble", "both", "both", "fast", "fast", "push"];
const PAUSES: Move[] = ["sniff", "look", "shake"];
/** What flies round a lantern, each as often as it is named: a round of the lantern's animation each. */
const VISITORS = ["calm", "calm", "flies", "flies", "flies", "moth", "moth", "bat"];
/**
 * A round has so many steps of so many milliseconds, and a part of the animation begins at each (tools/art,
 * lanternParts). The bar begins an animation that was moved from its first picture, and a lantern moves whenever
 * the tunnel grows: so the app names the part that begins at the step the clock is at, and the round goes on.
 */
export const LANTERN_STEPS = 24;
export const LANTERN_STEP_MS = 120;
/** Where a find waits in the earth: in the roof, in the middle of the earth ahead, or low. A part of its animation each. */
const SITS = ["sit", "sit_m", "sit_l"];
/**
 * The ways a find comes out. The first three are falls out of the roof, parts of its own animation. The others
 * are throws: the mole has dug it out of the earth ahead and throws it back over its shoulder, 24, 28 or 32
 * columns, from the middle or from low. They are parts of one animation of a clod that flies: where it lands,
 * the find lies.
 */
const FALLS = ["fall_a", "fall_b", "fall_c", "toss24m", "toss24l", "toss28m", "toss28l", "toss32m", "toss32l"];

/**
 * How the mole moves in a beat. It follows from the seed and the beat's number: so it looks like chance, and is
 * the same whenever it is asked. About one beat in six is a pause, and never two in a row.
 */
export function moveAt(seed: number, beat: number): Move {
  const rests = (n: number): boolean => mix(seed ^ 0x2545f491, n) % 5 === 0;
  const pick = mix(seed ^ 0x2545f491, beat) >>> 8;
  return rests(beat) && !rests(beat - 1) ? PAUSES[pick % PAUSES.length]! : DIGS[pick % DIGS.length]!;
}

/**
 * What the display is showing. `dig`: it follows the mole, wherever it is: at the end of the tunnel, on its way,
 * or at home. `look`: the tunnel, where the wheel has walked to. `burrow`: the mole's room, which is the shop.
 * `gallery`: the room beside it, with Gran's notes on a board and a stand for each soil's best find.
 */
export type Mode = "dig" | "look" | "burrow" | "gallery";

/**
 * The pieces of the burrow, numbered as the rules have them: the four upgrades as UPGRADES has them, then the
 * furniture as FURNITURE has it. For each, the column and the row where the mark stands when it is
 * chosen: over it. For a piece on the floor that is no higher than row 6, under the tooltip, which is above it;
 * a piece on the wall has its mark at row 0 and its tooltip below it. The room is drawn in tools/art/room.go.
 */
export const ROOM = [2, 0, 1, 7, 26, 0, 44, 6, 22, 11, 12, 7, 27, 6, 53, 6, 44, 0, 35, 6, 60, 6, 11, 0];
/** How many pieces that is: a column and a row for each. */
export const ROOM_PIECES = ROOM.length / 2;

/**
 * The wheel's round in the burrow and in the gallery: the stop after `mark`, forward or back. The stops are the
 * pieces, 0 on, and one more with nothing chosen, -1, where the room is seen with nothing over it: so a turn from
 * the first piece back, or from the last on, shows the room alone.
 */
export const around = (mark: number, forward: boolean, pieces: number): number => ((mark + 1 + (forward ? 1 : pieces)) % (pieces + 1)) - 1;

/**
 * The wheel's round through the burrow: the pieces from left to right as they are in the room, forward to the
 * right and back to the left. Where two are in one column, one on the wall over one on the floor, the upper
 * comes first: claws, lamp, picture, bed, rug, wallet, table, stove, shelf, cart, plant, chair. In the order of
 * the rules, which the wheel followed at first, the mark jumped from the far left to the middle and back.
 */
export const ROUND = [0, 1, 11, 5, 4, 2, 6, 9, 8, 3, 7, 10];
/** The piece the wheel comes to from `mark` in the burrow, forward or back; -1: none, before the first and after the last. */
export function beside(mark: number, forward: boolean): number {
  const stop = around(ROUND.indexOf(mark), forward, ROUND.length);
  return stop < 0 ? -1 : ROUND[stop]!;
}

/**
 * What the back display says in place of the mole's day: of a find that came in, of a piece of the burrow. A
 * title, up to four short lines beside the mole, and up to three lines of the display's width under it.
 */
export type Card = { title: string; column: string[]; wide: string[] };

/**
 * A card's lines for something that can be bought: its price, the bank, and whether the bank holds it (`short`:
 * what is missing, empty where nothing is). With no price: why there is nothing to buy, and the bank. The front
 * display's sign reads them (`front`): three lines are a price, and the third says "OK buys" or does not.
 */
/**
 * The line of keys under a piece or a stand that is chosen, from its lines: OK where the bank holds its price,
 * and only there; Start where it leads on, from the burrow to the gallery; and Back, the way to the mole.
 */
export const keysOf = (lines: string[], burrow: boolean): string => `${lines[2] === "OK buys" ? "OK buy  " : ""}${burrow ? "START gallery  " : ""}BACK mole`;

export const deal = (cost: string | null, have: string, bank: string, short: string): string[] => (cost === null ? [have, `bank ${bank}`] : [`price ${cost}`, `bank ${bank}`, short ? `${short} short` : "OK buys"]);

export type View = {
  mode: Mode;
  /** What the mole is doing (shared/dig.ts): at home, on its way out, digging, on its way back. */
  phase: Phase;
  /** At home, asleep while the lamp fills. At home and awake is a mole whose lamp does not reach the tunnel's end. */
  asleep: boolean;
  /**
   * On its way, far from both ends of the tunnel. By the rules the mole walks half a metre between two pictures,
   * far too fast for its legs: so the display shows a walk and not a place. The mole walks at its column in the
   * soil it is in, the tunnel round it dark and still, and lanterns and stones pass it at the pace of its legs,
   * in one animation the bar plays. Nothing that lies or stands in the tunnel is shown. The distance is true.
   */
  walk: boolean;
  /** The place at the display's left edge, the place the tunnel has reached, and where the mole is: centimetres. */
  left: number;
  face: number;
  at: number;
  /**
   * The finds between the display's edges, at most four. `sit`: still in the earth, in one of three places
   * (`way`, as SITS has them). `fall`: coming out of it, in one of nine ways (`way`, as FALLS has them). `lie`: on
   * the tunnel's floor, left behind, or just found and about to be taken. `slot`: which of the four elements
   * draws it, the same for as long as it is in view.
   */
  finds: { kind: number; cm: number; slot: number; state: "sit" | "fall" | "lie"; way: number }[];
  /**
   * A find that falls is sent twice: falling, then lying, which waits for the fall to end. false: this is the
   * first of the two.
   */
  landed: boolean;
  /** Which bites of the centimetre being dug are out of the face: bites() in shared/dig.ts, 0 to 7. */
  bites: number;
  /**
   * How many lanterns hang in the tunnel, a number that is another every half minute: what flies round each, and
   * the step of its round the clock is at.
   */
  lanterns: number;
  flutter: number;
  step: number;
  /** How the mole moves in this beat. */
  move: Move;
  /** The wallet has just gained a coin: it is seen to come out of the face and go to the mole. */
  coin: boolean;
  /**
   * How many columns behind its place at the tunnel's end the mole stands: so many that the lantern or the beam
   * in its mitts is where it will hang or stand, and as far as a find lies while it goes back for it.
   */
  aside: number;
  /** Where a beam stands that is in view, centimetres: its left post. -1: none. */
  beam: number;
  /** The distance in the corner: how far the tunnel reaches, or, looking back, where the display's middle is. */
  tag: string;
  /** A word that shows for a moment in the tunnel: "+124" for what a press brought. Empty: none. */
  pop: string;
  /** How far the tunnel reaches, and a name for that place. */
  distance: string;
  place: string;
  bank: string;
  /** The coins in the mole's wallet, and how many it holds. The game says "wallet"; the code says pockets, as the record does. */
  pockets: number;
  pocketSize: number;
  /** The finds in the cart, and how many it holds. A find is in it when the mole has it, not while it still lies. */
  cart: number;
  cartSize: number;
  /** What the lamp's line says: "lamp 18 min", "walking home", "lamp fills, 12 min". */
  lamp: string;
  /** Looking back: what lies in the middle of the display, in words. Empty: nothing. */
  under: string;
  /** Looking back: something left behind lies on the display, for OK to pick up. */
  pick: boolean;
  /**
   * The burrow: the furniture that is there, a bit for each piece of FURNITURE, and the piece of ROOM the mark is
   * on (-1: none). In the gallery the mark is on the board (0) or on a stand (1 to 6).
   */
  owned: number;
  mark: number;
  /** The gallery: how many notes hang on the board, the stands bought, and the soils whose best find is found: a bit for each soil. */
  notes: number;
  stands: number;
  best: number;
  /** Gran is home: the mole has met her. And the mole wears the crown: every kind is found. */
  gran: boolean;
  crowned: boolean;
  /** A find shown for a moment after OK brought it in: its kind (-1: none), and its name in capitals. */
  shown: number;
  name: string;
  /** What the back display says in place of the mole's day. null: the day. */
  card: Card | null;
};

/**
 * What both displays show while a long time away is worked out, which takes the bar some seconds: the burrow as
 * it was left, dim, the mole asleep in it, how long it was in the corner, and on the back a word about it. The
 * first thing drawn after such a time: without it the displays stayed empty until the working out was done.
 */
export const away = (word: string, bank: string, owned: number, gran: boolean, crowned: boolean): View => ({
  mode: "dig",
  phase: "home",
  asleep: true,
  walk: false,
  left: 0,
  face: 0,
  at: 0,
  finds: [],
  landed: true,
  bites: 0,
  lanterns: 0,
  flutter: 0,
  step: 0,
  move: "sniff",
  coin: false,
  aside: 0,
  beam: -1,
  tag: "",
  pop: word,
  distance: "",
  place: "",
  bank,
  pockets: 0,
  pocketSize: 0,
  cart: 0,
  cartSize: 0,
  lamp: "",
  under: "",
  pick: false,
  owned,
  mark: -1,
  notes: 0,
  stands: 0,
  best: 0,
  gran,
  crowned,
  shown: -1,
  name: "",
  card: { title: "Away", column: [word.toLowerCase(), `bank ${bank}`], wide: ["The mole dug on. Working it out.", "", "BACK leave"] },
});

/**
 * Both displays are a fixed set of elements, the same ids in every state. A state that has no use for one sends it
 * unseen. So a change of state is one request that redraws what differs, and nothing is ever cleared.
 */

/**
 * The front display, 72x16, faces the room: the tunnel, the mole at its face, and a distance in the corner. Or
 * the mole's burrow: when it is opened, and when the display follows a mole that is at home.
 *
 * The tunnel is pictures moved by their x. A wall is as wide as the display, the widest a picture may be, so two
 * lie side by side and a third begins where the next layer does. The earth not yet dug lies over them from the
 * face on, and over its edge what is dug out of the face: a picture for each state of its three bites. The mole
 * is an animation the firmware plays, a part of it for each way it moves, and so is the earth it throws, and so
 * is each find: it sits in the earth, drops out of the roof once, and lies on the floor.
 */
export function front(v: View): Element[] {
  // The burrow shows when it is opened, and when the display follows a mole that is at home.
  const gallery = v.mode === "gallery";
  const burrow = v.mode === "burrow";
  const room = burrow || gallery || (v.mode === "dig" && v.phase === "home");
  const tunnel = !room;
  // The mole is in the tunnel, and its lamp with it. At home the burrow lies dim while it sleeps, unless it
  // has been opened.
  const lit = v.phase !== "home";
  // The burrow's door is shut while somebody is in: the mole, or Gran. While the mole is out alone it stands open.
  const shut = !lit || v.gran;
  const light = tunnel ? 100 : 0;
  const glow = !room ? 0 : burrow || gallery || !v.asleep ? 100 : DIM;
  const image = (id: string, path: string, x: number, y: number, opacity: number, z: number): Element => ({ id, type: "image", path: `images/${path}.png`, x, y, opacity, z_index: z });
  const text = (id: string, value: string, font: string, color: string, x: number, y: number, align: string, z: number): Element => ({ id, type: "text", text: value, font, color, x, y, align, z_index: z });

  // The walls: the layer at the display's left edge, in two pictures that follow the tunnel as it scrolls.
  const at = Math.max(0, v.left);
  const here = layerAt(at);
  const shift = ((v.left % WIDTH) + WIDTH) % WIDTH;
  // Where the next layer begins, if that is on the display: its wall lies over the others from there on.
  const edge = here.to - v.left;
  const next = edge > 0 && edge < WIDTH && !v.walk ? layerAt(here.to) : null;
  // The earth not yet dug, from the face on, in the layer the face is in.
  const faceX = v.face - v.left;
  // The tunnel is dark but for its lights: the lantern in the middle of each stretch of wall that has one yet,
  // and the mole's lamp. A stretch is as wide as the display, so two of them are in view.
  const tile = Math.floor(v.left / WIDTH);
  const hung = (k: number): boolean => k >= 0 && k < v.lanterns && !v.walk;
  const moleX = v.at - v.left;
  const lights = [tile, tile + 1].filter(hung).map((k) => k * WIDTH + LANTERN_AT - v.left);
  if (lit) lights.push(moleX - 7);
  /** How bright a thing in the tunnel is at a column: by how far the nearest light is. */
  const shine = (x: number): number => {
    const d = Math.min(...lights.map((l) => Math.abs(l - x)));
    return d < 14 ? 100 : d > 34 ? 30 : Math.round(100 - (d - 14) * 3.5);
  };
  // A lantern that does not show is the same whatever the clock says and wherever the tunnel is: so it is
  // not sent again at every redraw.
  const lamp = (id: string, k: number): Element => {
    const on = tunnel && hung(k);
    return { id, type: "animation", path: "animations/lantern.anim", section: on ? `${VISITORS[(v.flutter >>> ((k & 3) * 3)) & 7]}${v.step}` : "calm0", loop: true, x: on ? k * WIDTH + LANTERN_AT - v.left - 13 : 0, y: 0, opacity: on ? 100 : 0, z_index: 8 };
  };
  // What the tunnel passes: the first piece that reaches into the display. The mole's home, before the tunnel's
  // beginning, has a picture for its door shut.
  const piece = v.walk ? undefined : PIECES.find((p) => p.cm + p.width > v.left && p.cm < v.left + WIDTH && (p.name !== "gran" || !v.gran));
  // In the gallery a stand shows its soil's best find once the stand is bought and the find found: the find's
  // own picture, lifted onto the stand, two rows high. Six stands, in the six elements that are animations. A stand is seven
  // columns wide, the first at column 15, the others nine apart. A find's picture begins at its left end: the
  // first five are five columns wide and stand a column in, and the crown, seven wide, fills its stand. So each
  // stands in the very middle.
  const onStand = (id: string, soil: number): Element => ({ id, type: "animation", path: `animations/find_${BEST[soil]}.anim`, section: "lie", loop: true, await_previous_end: false, x: (soil < 5 ? 16 : 15) + 9 * soil, y: -2, opacity: (v.stands >> soil) & (v.best >> soil) & 1 ? 100 : 0, z_index: 10 });
  // The burrow is three pictures side by side, each one of a few: a bit for each piece of furniture that
  // stands in it and is owned (tools/art/room.go has the same lists). The part the door is in begins with a bit
  // for the door: it is open.
  const part = (name: string, bits: number, ...pieces: number[]): string => `room_${name}_${pieces.reduce((all, p, i) => all | (((v.owned >> p) & 1) << i), bits)}`;
  // A find drops right behind the mole. It is drawn over everything in the tunnel: nothing hides its fall. A
  // find that OK brought in is shown for a moment at the left, in an element no find of the tunnel is using.
  const free = v.shown < 0 ? -1 : [0, 1, 2, 3].find((i) => !v.finds.some((f) => f.slot === i)) ?? -1;
  const finds: Element[] = [];
  for (let i = 0; i < 4; i++) {
    if (gallery) {
      finds.push(onStand(`f${i}`, i));
      continue;
    }
    const find = i === free ? { kind: v.shown, cm: v.left + 2, slot: i, state: "lie" as const, way: 0 } : tunnel ? v.finds.find((f) => f.slot === i) : undefined;
    // A find that falls is sent twice at once: falling, and then lying, which the bar begins when the fall has
    // ended. A find that is thrown is a clod of another animation until it lands, and the bar does not wait for
    // one animation to begin another: so it stays the clod in both, and the app sends it lying when it has landed.
    const thrown = find?.state === "fall" && find.way > 2;
    const falls = find?.state === "fall" && (!v.landed || find.way > 2);
    finds.push({
      id: `f${i}`,
      type: "animation",
      path: thrown ? "animations/toss.anim" : `animations/find_${find ? find.kind : 0}.anim`,
      section: find?.state === "sit" ? SITS[find.way]! : falls ? FALLS[find.way]! : "lie",
      loop: !falls,
      await_previous_end: find?.state === "fall" && !falls,
      x: find ? find.cm - v.left : 0,
      y: 0,
      opacity: !find ? 0 : i === free ? 100 : Math.round((shine(find.cm - v.left + 4) * (find.state === "sit" ? SIT : 100)) / 100),
      z_index: 10,
    });
  }
  const move = MOVES[v.move];
  const layer = layerAt(Math.max(0, v.face)).picture;
  // The mole: its fourteen columns end at the place it is, whichever way it faces. Digging there, walking out,
  // or walking home, turned round. At home: asleep between the posts of its bed, or on the floor there, under
  // its z's, which need the display's whole height; or standing awake.
  // Hanging a lantern, or gone back for a find, it stands some columns back.
  const way = v.phase === "dig" ? move.mole : v.phase === "out" ? "walk" : v.phase === "back" ? "walk_l" : "sniff";
  const mole: Element = gallery
    ? onStand("mole", 4)
    : room && v.asleep
      ? { id: "mole", type: "animation", path: "animations/sleep.anim", section: "default", loop: true, await_previous_end: false, x: 6, y: 0, opacity: 100, z_index: 9 }
      : { id: "mole", type: "animation", path: `animations/dig${v.crowned ? "_crown" : ""}.anim`, section: way, loop: true, await_previous_end: false, x: room ? 40 : v.phase === "back" ? moleX - 15 : moleX - 14 - v.aside, y: 5, opacity: (room && v.phase === "home") || (tunnel && lit) ? 100 : 0, z_index: 9 };
  // A find's name stands in the corner over the tunnel, and so does a word in the burrow.
  const corner = v.shown >= 0 || room;
  // The distance, where it is what the text shows, and where its point is: -1, it has none. With a point it is
  // 5 columns for each digit before it and 12 for the point, the digit after it and the "m".
  const far = tunnel && v.shown < 0 && !v.pop ? v.tag : "";
  const point = far.indexOf(".");
  const from = TAG_X - Math.floor((5 * point + 12) / 2);
  // On its way home the mole pulls its cart on its right, where the tunnel is as long as cart and rope are.
  const pulled = v.phase === "back" && faceX - moleX >= 10;
  // The rope moves while the mole pulls on it: on its way, walking for a find, and digging, where earth flies
  // out of the face. While it stands the rope hangs still: in a pause, hanging a lantern, bending for a find,
  // setting a beam, where what comes down is the roof's.
  const pulls = v.phase !== "dig" || move.mole === "walk" || move.mole === "walk_l" || (move.soil !== "" && move.soil !== "crumble");
  const mark = v.mark < 0 ? undefined : burrow ? [ROOM[2 * v.mark]!, ROOM[2 * v.mark + 1]!] : gallery ? (v.mark === 0 ? [5, 0] : [8 + 9 * v.mark, 6]) : undefined;
  // The tooltip: what the chosen piece is called and what it costs, for whoever cannot see the back display. It
  // says what the card says: its title, and the last word of its first line: the price, gold where the bank
  // holds it and red where it does not, or "YOURS" or "BEST", green. The gallery's board has none: its notes
  // are read on the back. With nothing chosen there is none: the room is seen with nothing over it.
  const lines = v.card && v.shown < 0 && v.mark >= (burrow ? 0 : gallery ? 1 : Infinity) ? v.card.column : null;
  const priced = lines !== null && lines.length > 2;
  const word = lines ? lines[0]!.slice(lines[0]!.lastIndexOf(" ") + 1) : "";
  // A word in the room where the mole is at home, "+124" as it comes in or how long it was away, has such a box
  // too, in the corner, gold. Bare, the z's of a mole asleep rose through all but the shortest word.
  const said = room && !burrow && !gallery && v.shown < 0 ? v.pop : "";
  const name = lines ? v.card!.title.toUpperCase() : said;
  const cost = !lines ? "" : priced ? word : word.toUpperCase();
  // As wide as its words, with a column of air and the edge at each end. Over a thing on the floor and over a
  // stand, where the mark is between the two; under a thing on the wall. Centred on the mark, inside the walls.
  const tipW = name ? tiny(name) + (cost ? TIP_GAP + tiny(cost) : 0) + 4 : 0;
  const tipX = lines && mark ? Math.max(1, Math.min(WIDTH - 1 - tipW, mark[0] + 1 - (tipW >> 1))) : 1;
  const tipY = lines && mark && mark[1] < 3 ? TIP_BELOW : -1;
  return [
    gallery ? image("w0", `gal_a_${v.notes}`, 0, 0, 100, 1) : room ? image("w0", part("a", 0, 1, 7), 0, 0, glow, 1) : image("w0", `wall_${here.picture}${hung(tile) ? "_lit" : ""}`, 0 - shift, 0, light, 1),
    gallery ? image("w1", `gal_b_${v.stands & 7}`, 14, 0, 100, 1) : room ? image("w1", part("b", 0, 0, 2, 5), 22, 0, glow, 1) : image("w1", `wall_${here.picture}${hung(tile + 1) ? "_lit" : ""}`, WIDTH - shift, 0, light, 1),
    gallery ? image("w2", `gal_c_${v.stands >> 3}`, 42, 0, 100, 2) : room ? image("w2", part("c", shut ? 0 : 8, 3, 4, 6), 40, 0, glow, 2) : image("w2", `wall_${next ? next.picture : here.picture}`, next ? edge : 0, 0, next ? light : 0, 2),
    // The earth not yet dug: lit from its edge by the mole's lamp while it digs there, dark when it does not.
    image("earth", `earth_${layer}${v.phase === "dig" ? "" : "_dim"}`, Math.min(WIDTH, Math.max(-WIDTH, faceX)), 0, tunnel && faceX < WIDTH ? 100 : 0, 4),
    // What is dug out of the face: its ragged edge, and a column more where a bite is out.
    image("face", `face_${layer}_${v.bites}`, Math.min(WIDTH, Math.max(-WIDTH, faceX)), 4, tunnel && faceX < WIDTH ? 100 : 0, 5),
    // In the burrow this element is Gran, once she is home: in her chair, or where it will stand.
    room && !gallery && v.gran ? image("piece", "gran", 56, 5, glow, 7) : piece
      ? image("piece", `piece_${piece.name}${piece.cm < 0 && shut ? "_shut" : ""}`, piece.cm - v.left, piece.y, light, 7)
      : // Or a beam the mole set where the roof gave: as bright as the light where it stands.
        image("piece", "piece_beam", v.beam < 0 ? 0 : v.beam - v.left, 0, tunnel && !v.walk && v.beam >= 0 ? shine(v.beam - v.left + 2) : 0, 7),
    ...finds,
    // On a walk the first of the two is what the mole passes: lanterns and stones, toward it or from behind.
    v.walk && tunnel ? { id: "l0", type: "animation", path: "animations/pass.anim", section: v.phase === "back" ? "back" : "out", loop: true, x: 0, y: 0, opacity: 100, z_index: 8 } : lamp("l0", tile),
    lamp("l1", tile + 1),
    mole,
    // The earth at work while the mole digs, in the colors of the layer: a spark where a mitt strikes, and what
    // it loosened flies out behind the mole. A part for each way of digging. Walking, the dust it kicks up behind
    // it: the same picture turned round when it walks home. Every picture of it has the light of the mole's lamp
    // on the roof and the floor as its ground, and in a pause that is all of it: so it lies under the mole.
    gallery ? onStand("soil", 5) : {
      id: "soil",
      type: "animation",
      await_previous_end: false,
      // In the colors of the soil the mole is in, which on its way is not the soil it digs.
      path: `animations/soil_${layerAt(Math.max(0, v.at)).picture}.anim`,
      // A coin the wallet has just gained comes out with the earth, where earth flies.
      section: v.phase === "back" ? "pass_l" : v.phase === "out" ? "pass" : v.coin && move.soil ? "coin" : move.soil || "still",
      loop: true,
      // The picture is 48 columns wide, the mole's place in it from 14 to 28: turned round, from 19 to 33.
      x: v.phase === "back" ? moleX - 34 : moleX - SOIL_BACK,
      y: 0,
      opacity: tunnel && lit ? 100 : 0,
      z_index: 6,
    },
    // One text, in three places. The name of a find that OK shows: in the corner over the tunnel, small, gold.
    // A word a press brought ("+124"): in the tunnel where the distance stands, gold, in front of everything.
    // Else, in the tunnel, the distance: under everything but the walls. In the burrow there is none.
    // In the burrow a word stands in the corner too, small: what the mole brought as it came in. In the tunnel's
    // place there is its bed. On the sign: the name of the chosen piece, at its left.
    name ? text("tag", name, "tiny", lines ? WHITE : GOLD, tipX + 2, tipY + 1, "top_left", 12) : text(
      "tag",
      v.shown >= 0 ? v.name : v.pop || (point < 0 ? far : far.slice(0, point)),
      corner ? "small" : "condensed",
      v.shown >= 0 || v.pop ? GOLD : WHITE,
      corner ? 1 : point < 0 ? TAG_X : from,
      corner ? NAME_Y : TAG_Y,
      corner || point >= 0 ? "top_left" : "top_mid",
      v.shown >= 0 || v.pop ? 12 : 3,
    ),
    // The distance's point, a column after its metres, and what follows it, a column after the point. The
    // point's own picture has a column of space on its left: so it is put a column further left.
    text("dot", point < 0 ? "" : ".", "condensed", WHITE, from + 5 * point - 1, TAG_Y, "top_left", 3),
    // On the sign: the price, at its right, or what the bank holds.
    name
      ? text("rest", cost, "tiny", !lines || lines[2] === "OK buys" ? GOLD : priced ? RED : GREEN, tipX + 2 + tiny(name) + TIP_GAP, tipY + 1, "top_left", 12)
      : text("rest", point < 0 ? "" : far.slice(point + 1), "condensed", WHITE, from + 5 * point + 2, TAG_Y, "top_left", 3),
    // In the burrow and the gallery: the mark on the piece the wheel has chosen. In the tunnel, where there is no
    // mark: the cart the mole has with it, on the floor, tied to the mole with a rope, with what shows of its
    // load. One animation, a part for the mark and for each load, the rope moving or still. The cart is behind the
    // mole: on its left while it digs and on its way out, and on its right on its way home, turned round,
    // where there is room for it. At the turn there is not: the earth is there.
    {
      id: "icon",
      type: "animation",
      path: "animations/cart.anim",
      section: room ? "mark" : `${pulled ? "back" : pulls ? "load" : "rest"}${v.cart <= 0 ? 0 : v.cart >= v.cartSize ? 3 : 2 * v.cart >= v.cartSize ? 2 : 1}`,
      loop: true,
      x: room ? (mark ? mark[0] : 0) : pulled ? moleX : moleX - (v.phase === "back" ? 25 : 24),
      y: room ? (mark ? mark[1] : 0) : 9,
      opacity: room ? (mark ? 100 : 0) : lit ? 100 : 0,
      z_index: room ? 13 : 7,
    },
    // The tooltip's box, the bar's own rectangle: unseen where there is no tooltip.
    name
      ? { id: "tip", type: "rectangle", x: tipX, y: tipY, width: tipW, height: TIP_H, fill: "solid", fill_colors: ["#000000FF"], border_width: 1, border_color: TIP_EDGE, z_index: 11 }
      : { id: "tip", type: "rectangle", x: 0, y: 0, width: 1, height: 1, fill: "none", fill_colors: ["#000000FF"], border_width: 0, border_color: TIP_EDGE, z_index: 11 },
  ];
}

/**
 * The back display, 160x80 in gray, faces the player: the mole, large; beside it how far the tunnel reaches, the
 * bank, the wallet, the cart and the lamp; below, a name for the place and what each control does now. Or a
 * card: of a find that came in, of a piece of the burrow. The firmware's status bar takes the right 12 px.
 */
export function back(v: View): Element[] {
  const text = (id: string, value: string, font: string, x: number, y: number, align = "top_left"): Element => ({ id, type: "text", text: value, font, x, y, align, display: "back" });
  const card = v.card;
  // The column right of the mole: four lines.
  const lines = card ? card.column : [`bank ${v.bank}`, `wallet ${v.pockets}/${v.pocketSize}`, `cart ${v.cart}/${v.cartSize}`, v.lamp];
  const keys = card
    ? [card.wide[1] ?? "", card.wide[2] ?? ""]
    : v.mode === "look" ? [`${v.pick ? "OK pick up" : "OK to the mole"}   START burrow`, "WHEEL walk   BACK to the mole"]
    : v.phase === "home" ? [v.asleep ? "OK wake him   START burrow" : "START burrow: a better lamp", "WHEEL look along   BACK leave"]
    : v.phase === "dig" ? ["OK fill lamp, bank   START burrow", "WHEEL dig, look back   BACK leave"]
    : ["OK fill lamp, bank   START burrow", "WHEEL look along   BACK leave"];
  return [
    // The mole three times the size. Asleep, its picture is taller by the room its z's need.
    v.asleep
      ? { id: "b_mole", type: "animation", path: "animations/sleep_back.anim", section: "default", loop: true, x: 0, y: 2, display: "back" }
      : { id: "b_mole", type: "animation", path: `animations/dig${v.crowned ? "_crown" : ""}_back.anim`, section: v.phase === "dig" ? MOVES[v.move].mole : v.phase === "out" ? "walk" : v.phase === "back" ? "walk_l" : "sniff", loop: true, x: 0, y: 17, display: "back" },
    text("b_big", card ? card.title : v.mode === "look" ? v.tag : v.distance, "bold", 72, 2),
    text("b_l0", lines[0] ?? "", "small", 72, 15),
    text("b_l1", lines[1] ?? "", "small", 72, 24),
    text("b_l2", lines[2] ?? "", "small", 72, 33),
    text("b_l3", lines[3] ?? "", "small", 72, 42),
    text("b_place", card ? (card.wide[0] ?? "") : v.mode === "look" ? v.under || v.place : v.place, "small", 74, 53, "top_mid"),
    text("b_k1", keys[0]!, "small", 74, 62, "top_mid"),
    text("b_k2", keys[1]!, "small", 74, 71, "top_mid"),
  ];
}
