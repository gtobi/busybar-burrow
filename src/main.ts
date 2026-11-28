import { BEST, CM, REDRAW_MS, WALK, FURNITURE, FURNITURE_PRICES, GRAN_AT, LANTERN_AT, LANTERN_EVERY, NOTES_AT, PORCH, STAND_PRICES, UPGRADES, VALUES, advance, ahead, beamBetween, beamSet, bites, buy, cartSize, distance, fill, fillMs, foundBetween, furnish, lampReach, lanterns, layerAt, leftBetween, metres, mix, nextChange, owns, pickUp, placeName, PIECES, pocketSize, price, recall, soilOf, speed, stand, startOver, storyAt, stroke, waitsAt } from "@shared/dig";
import type { Burrow, Find, Levels, Upgrade } from "@shared/dig";
import { createDevice } from "@shared/device";
import { createClock } from "@shared/clock";
import { createScreen } from "@shared/screen";
import { flag, loadValues } from "@shared/settings";
import { BEAT_MS, FACE_X, HOME, LANTERN_STEPS, LANTERN_STEP_MS, MOVES, around, away, back, beside, deal, front, keysOf, moveAt, type Card, type Mode, type View } from "@shared/view";
import { FINDS, GRAN, NOTES, PIECES as FURNITURE_WORDS, STAND_LINE, UPGRADE_LINES, row } from "@shared/words";
import manifest from "./appmeta/manifest.json";

/** The wheel's clicks are drawn at once when they come within this of the first of them (see `turning`). */
const TURN_MS = 60;
/**
 * A time away longer than this is worked out so much of it at a round, with the displays drawn first. Worked out
 * in one go, before anything was drawn, two weeks away left the bar empty for eleven seconds.
 */
const SLICE_MS = 8 * 3600000;
/** After an error in a round the next round comes this much later: an error is not to be the last thing done. */
const RETRY_MS = 5000;
/** On a walk far from both ends only the distance changes, and the bar plays the walk: it is drawn this often. */
const FAR_MS = 5000;
/** The bar's clock counts as set back when it reads this much less than a moment ago. */
const BACK_MS = 2000;
/** The name the app draws under; the device clears elements by this id. */
const APP = manifest.id;
/** The bar the app runs on, through the app's own client for it (shared/device.ts). */
const device = createDevice(fetch, __BUSY_ADDR__);
const STORAGE_KEY = "burrow";
/** Kept beside the burrow: whether the app has acted on the setting "Start over" (startOver in shared/dig.ts). */
const OVER_KEY = `${STORAGE_KEY}-over`;
/** A turn of the wheel walks this many centimetres along the tunnel. */
const STEP = 8;
/** Looking along the tunnel, the display returns to the mole after this long without a turn. */
const LOOK_MS = 8000;
/** The word a press brought shows for this long. */
const POP_MS = 2000;
/** A find that OK brought in is shown for this long, and then the next. */
const SHOW_MS = 2200;
/** After a turn of the wheel the mole scrabbles for this long. */
const STROKE_MS = 1000;
/** Hanging a lantern takes the mole this long: the part of its animation, 40 frames of 25 a second. */
const HANG_MS = 1600;
/** The roof gives: the mole looks for this long, 32 frames, and then sets a beam, 40 frames more. */
const STARTLE_MS = 1280;
const PROP_MS = STARTLE_MS + 1600;
/** Turns of the wheel are written to the bar no more often than this. */
const SAVE_MS = 60000;
/** A find the mole takes while nobody watches it lies on the floor for this long after it dropped, and then it is in the cart. */
const TAKE_MS = 4000;
/** A find's fall takes this long: the longest of the three is 47 frames of 25 a second (tools/art), and a little over. */
const FALL_MS = 2000;
/** A throw takes this long: 28 frames, and a little over. */
const TOSS_MS = 1200;
/**
 * The mole goes back for a find that lies: it walks to it for so long, takes it for so long (the part of its
 * animation, 40 frames), and walks to the earth again. The find is gone so long into the taking: its mitt is on it.
 */
const FETCH_WALK_MS = 320;
const FETCH_TAKE_MS = 1600;
const FETCH_GONE_MS = FETCH_WALK_MS + 640;
const FETCH_MS = 2 * FETCH_WALK_MS + FETCH_TAKE_MS;
/** On its way the mole is shown walking, not where it is, while both ends of the tunnel are further off than this: centimetres. */
const STROLL = 100;
/**
 * Leaving home, the mole is seen to step out of its door: it walks the doorstep in so long, at the pace of its
 * legs, in four pictures. By the rules it would be past it in a third of a second.
 */
const STEP_OUT_MS = 1600;
/** A coin the wallet gained is seen for this long: the part of the earth's animation, 32 frames. */
const COIN_MS = 1280;
/**
 * The mole goes back for a find, a lantern or a beam no further than this, columns: a turn of the wheel can take
 * the tunnel so far on at once that their place is off the display. Then the lantern hangs and the beam stands
 * without the mole being seen to do it, and the find is in the cart as it is when nobody watches.
 */
const BACK_MAX = 24;

/** Coins for the display: "240", "1.2k", "15k", "3.4M". */
function coins(n: number): string {
  if (n < 1000) return String(Math.floor(n));
  if (n < 1e6) return `${(Math.floor(n / 100) / 10).toFixed(n < 1e4 ? 1 : 0)}k`;
  return `${(Math.floor(n / 1e5) / 10).toFixed(n < 1e7 ? 1 : 0)}M`;
}

/** What is left of the lamp: "18 min", "5 h". */
function oil(ms: number): string {
  const minutes = Math.ceil(ms / 60000);
  return minutes < 100 ? `${minutes} min` : `${Math.round(minutes / 60)} h`;
}

/** What the game calls the four. What holds the coins is the wallet; in the code and the record it is `pockets`. */
const NAMES = { claws: "Claws", lamp: "Lamp", pockets: "Wallet", cart: "Cart" } as const;
/** How many kinds of find there are. What OK shows is a kind, or one of Gran's six notes, numbered on from there, or Gran. */
const KINDS = VALUES.length;
const MEETING = KINDS + NOTES_AT.length;
/** Its price and whether the bank holds it; or, where there is nothing to buy, why. */
const dealOf = (here: Burrow, cost: number | null, have: string): string[] => deal(cost === null ? null : coins(cost), have, coins(here.bank), cost === null || here.bank >= cost ? "" : coins(cost - here.bank));

/** Metres an hour, for the display: "9.0", "10.4", "147". */
const pace = (levels: Levels): string => {
  const mh = speed(levels) * 3.6;
  return mh < 100 ? mh.toFixed(1) : String(Math.round(mh));
};

/** What an upgrade does at these levels, in words for the back display, and the number alone. */
function effect(levels: Levels, upgrade: Upgrade): { words: string; bare: string } {
  if (upgrade === "claws") return { words: `digs ${pace(levels)} m an hour`, bare: pace(levels) };
  if (upgrade === "lamp") return { words: `reaches ${distance(lampReach(levels))}`, bare: distance(lampReach(levels)) };
  if (upgrade === "pockets") return { words: `the wallet holds ${coins(pocketSize(levels))} coins`, bare: coins(pocketSize(levels)) };
  return { words: `the cart holds ${cartSize(levels)} finds`, bare: String(cartSize(levels)) };
}

/**
 * What the back display says of the piece of the burrow the mark is on: what it is, what it costs, its line. With
 * no piece chosen: how much of it is furnished, and what Gran says, once she is home.
 */
function pieceCard(here: Burrow, mark: number, gran: string): Card {
  const deal = (cost: number | null, have: string): string[] => dealOf(here, cost, have);
  if (mark < 0) return { title: "Burrow", column: [`bank ${coins(here.bank)}`, `${FURNITURE.filter((piece) => owns(here, piece)).length} of ${FURNITURE.length} pieces`], wide: [gran, "WHEEL choose   START gallery", "BACK mole"] };
  const upgrade = UPGRADES[mark];
  if (upgrade) {
    const cost = price(here.levels, upgrade);
    const has = effect(here.levels, upgrade);
    const next = effect({ ...here.levels, [upgrade]: here.levels[upgrade] + 1 }, upgrade);
    const column = deal(cost, "the best");
    return { title: `${NAMES[upgrade]} ${here.levels[upgrade] + 1}`, column, wide: [row(UPGRADE_LINES, mark)[0]!, cost === null ? has.words : `${next.words}, now ${has.bare}`, keysOf(column, true)] };
  }
  const i = mark - UPGRADES.length;
  const [name, line] = row(FURNITURE_WORDS, i);
  const column = deal(owns(here, FURNITURE[i]!) ? null : FURNITURE_PRICES[i]!, "yours");
  return { title: name!, column, wide: [line!, "", keysOf(column, true)] };
}

/**
 * What the back display says in the gallery: of the board, the note it shows; of a stand, its price and what is
 * on it.
 */
function galleryCard(here: Burrow, mark: number, note: number): Card {
  const read = Math.min(NOTES_AT.length, here.story);
  if (mark < 0) return { title: "Gallery", column: [`bank ${coins(here.bank)}`, `${read} of ${NOTES_AT.length} notes`], wide: ["", "WHEEL choose   START mole", "BACK mole"] };
  if (mark === 0) return read === 0 ? { title: "Notes", column: ["none yet"], wide: ["", "", "WHEEL choose   BACK mole"] } : { title: `Note ${note + 1}`, column: [`of ${read}`, `at ${distance(NOTES_AT[note]! * CM)}`, "OK the next"], wide: row(NOTES, note) };
  const soil = mark - 1;
  const has = (here.stands >> soil) & 1;
  const column = dealOf(here, has ? null : STAND_PRICES[soil]!, "yours");
  return { title: `Stand ${mark}`, column, wide: [STAND_LINE, has ? (here.kinds.includes(BEST[soil]!) ? `On it: ${row(FINDS, BEST[soil]!)[0]}` : `Waiting for the ${soilOf(BEST[soil]!)}'s best`) : "", keysOf(column, false)] };
}

/**
 * Entry point, called at the end of the file: the device runs this script from top to bottom and starts nothing by itself.
 */
function main(): void {
  // The screen draws and clears through the device. Where the bar refuses, it holds off and says for how long:
  // a round comes then, unless one is due sooner.
  const screen = createScreen(APP, device, Date.now, (ms) => {
    if (stopped || behind || (timer !== undefined && dueAt <= Date.now() + ms)) return;
    cancel();
    dueAt = Date.now() + ms;
    timer = setTimeout(wake, ms + 30);
  });
  /** What is kept (shared/dig.ts). Written only at a press: how things stand now follows from it and the clock. */
  let burrow: Burrow | null = null;
  let sound = true;
  let mode: Mode = "dig";
  /** Looking along the tunnel: the place at the display's left edge, and until when the display stays there. */
  let lookLeft = 0;
  let lookUntil = 0;
  /** The burrow and the gallery, which stay open until Back or Start: which piece the wheel is on (-1: none yet). */
  let mark = -1;
  /** How often the burrow was opened: Gran says something else each time. And which note the gallery's board shows. */
  let visits = 0;
  let note = 0;
  /**
   * How far the tunnel reached when the display was last drawn, and the finds that dropped since and went into
   * the cart: each lies on the floor until the mole has it, in the column of the display it came to lie in
   * (`left` is where the display's left edge was then).
   */
  let seenMm = -1;
  let taken: { find: Find; left: number; until: number }[] = [];
  /** The find the mole goes back for: where it lies, where the display's left edge was when it dropped, and from when. */
  let fetch: { cm: number; left: number; from: number } | null = null;
  /** The finds that are falling: which, where the display's left edge was when each began, and until when. */
  let falls: { segment: number; left: number; until: number }[] = [];
  /**
   * What OK brought to show, one thing after another from this moment: Gran's notes that were not read yet, Gran
   * herself, the kinds of find that came in for the first time.
   */
  let show: { what: number[]; from: number } | null = null;
  /** The word a press brought, and until when it shows. */
  let pop = "";
  let popUntil = 0;
  /** How many lanterns hung when the display was last drawn, and from when until when the mole is hanging the newest. */
  let seenLanterns = -1;
  let hangFrom = 0;
  let hangUntil = 0;
  /** The beam the mole is setting: where, and from when until when. */
  let propCm = -1;
  let propFrom = 0;
  let propUntil = 0;
  /** How many coins were in the wallet when the display was last drawn, and until when the newest is seen. */
  let seenCoins = -1;
  let coinUntil = 0;
  /** Stepping out of its door: whether it has on this trip, and from when until when it does. */
  let stepped = false;
  let outFrom = 0;
  let outUntil = 0;
  /** Until when the mole scrabbles after a turn of the wheel, and when the record was last written. */
  let strokeUntil = 0;
  let savedAt = 0;
  /**
   * The digging clock (shared/clock.ts): the rules are asked with it. It stands while a mole that is watched
   * does not dig, turned round for something or pausing, and makes up for it at double pace afterwards.
   */
  const dig = createClock(Date.now());
  const clock = (now: number): number => dig.read(now);
  /** A press has changed the burrow, as the digging clock has it: its moment is the real clock's again. */
  function settle(b: Burrow, now: number): Burrow {
    dig.put(now);
    return { ...b, at: now };
  }
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** When the timer is due. */
  let dueAt = 0;
  /** A long time away is being worked out (catchUp): no key but Back is heard. And how long the tunnel was at the start. */
  let behind = false;
  let lengthThen = 0;
  /** The last moment the app looked at the clock (heed). */
  let lastNow = 0;

  const report = (err: unknown) => console.error(`${APP}: ${err instanceof Error ? err.message : String(err)}`);

  function save(): void {
    savedAt = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(burrow));
    } catch (err) {
      report(err);
    }
  }

  /** A sound answers a press. Burrow makes none of its own accord. */
  function play(name: "clink" | "pop" | "ding"): void {
    if (sound) void device.play({ application_name: APP, path: `sounds/${name}.snd` }).catch(report);
  }

  function say(word: string, now: number): void {
    pop = word;
    popUntil = now + POP_MS;
  }

  /** The place at the display's left edge when it follows something: that at its column, but never left of home. */
  const follow = (cm: number): number => Math.max(HOME, cm - FACE_X);
  /** Where the mole is, centimetres: at the end of the tunnel while it digs, at 0 when it is home. */
  const moleAt = (b: Burrow): number => (b.phase === "home" ? 0 : Math.floor(b.pos / CM));

  /**
   * A round is drawing and then setting the timer, and both go by one reading of the clock. They once read it
   * each for itself. A round that took long, on a busy bar, could then draw the mole in the last moment of
   * something it was busy with and find, setting the timer, that nothing was to come: the app waited for
   * nothing, the mole walking on the spot, until a key was pressed.
   */
  function render(now: number): void {
    if (stopped || !burrow) return;
    // It has stepped out: the doorstep is behind it, and from there the rules have it walk on, or dig.
    if (outUntil && now >= outUntil) {
      const out = advance(burrow, clock(now));
      if (out.phase === "out") burrow = { ...out, pos: Math.max(out.pos, Math.min(out.mm, PORCH * CM)) };
      outUntil = 0;
    }
    // The burrow as it stands now: worked out for the display, not written down.
    const here = advance(burrow, clock(now));
    // Found leaving home, it steps out of its door first: once on a trip, and only where it is watched.
    if (here.phase === "home") stepped = false;
    else if (!stepped && mode === "dig" && here.phase === "out" && here.pos < PORCH * CM) {
      stepped = true;
      outFrom = now;
      outUntil = now + STEP_OUT_MS;
    }
    const stepping = mode === "dig" && here.phase === "out" && now < outUntil;
    // It has come home and unloaded: what went into the bank is said, where it is watched. No sound: Burrow
    // makes one only for a press.
    if (here.phase === "home" && burrow.phase !== "home" && mode === "dig" && here.bank > burrow.bank) say(`+${coins(here.bank - burrow.bank)}`, now);
    // What is worked out is where the working out starts from next time, at every round: so a round costs the
    // same however long the app stays open. Still nothing is written. Kept only when the mole began something
    // else, every round worked the whole trip out again, and with a full cart that is some two hundred stretches
    // of tunnel asked for their finds: a quarter of a second, three times a round.
    burrow = here;
    const face = Math.floor(here.mm / CM);
    // Stepping out, it is shown a third of the doorstep further in each of four pictures, and the display
    // follows it: at the doorstep's end it stands where it stands when it digs.
    const mole = moleAt(here) + (stepping ? Math.round((PORCH * Math.floor(((now - outFrom) * 4) / STEP_OUT_MS)) / 3) : 0);
    if (mode === "look" && now >= lookUntil) mode = "dig";
    // On its way, far from both ends, the display shows a walk and not a place (View.walk): the walls of the soil
    // the mole is in, standing still, and the mole at its column.
    const walk = mode === "dig" && (here.phase === "out" || here.phase === "back") && mole > STROLL && face - mole > STROLL;
    const left = mode === "look" ? Math.max(HOME, Math.min(lookLeft, follow(face))) : walk ? Math.floor(mole / 72) * 72 : follow(mole);
    // At home the mole sleeps while its lamp fills. Awake there, its lamp does not reach the end of the tunnel.
    const asleep = here.phase === "home" && fillMs(here) > 0;
    // What has dropped out of the earth since the display was last drawn. What the cart took lies there a moment.
    const dropped = seenMm < 0 ? [] : foundBetween(here.seed, seenMm, here.mm);
    const before = seenMm;
    seenMm = here.mm;
    taken = taken.filter((t) => t.until > now && here.cart.includes(t.find.segment));
    // The mole is watched at its work: then it is seen to hang its lanterns and to go back for its finds.
    const watched = mode === "dig" && here.phase === "dig";
    const inView = (find: Find): boolean => find.cm + 9 > left && find.cm < left + 72;
    /** How long a find takes to lie: out of the roof it falls, out of the earth ahead it is thrown. */
    const lands = (find: Find): number => (find.lies ? TOSS_MS : FALL_MS);
    for (const find of dropped) {
      if (!here.cart.includes(find.segment)) continue;
      // Watched, the mole goes back for it when it lies, or when the lantern it is hanging hangs, or the beam stands.
      const from = watched && inView(find) && mole - find.cm - 17 <= BACK_MAX ? Math.max(now + lands(find), hangUntil, propUntil) : 0;
      if (from) fetch = { cm: find.cm, left, from };
      taken.push({ find, left, until: from ? from + FETCH_GONE_MS : now + TAKE_MS });
    }
    // What begins to fall now, where the mole is in view. Until it lies, a find is not sent to the bar again, which
    // would begin its fall anew: so it keeps its column of the display though the tunnel moves on under it. So
    // does a find the mole will take, until it has it.
    falls = mode === "dig" ? falls.filter((f) => f.until > now) : [];
    const begun = mode === "dig" ? dropped.filter(inView) : [];
    for (const find of begun) falls.push({ segment: find.segment, left, until: now + lands(find) });
    const keeps = (find: Find): number => {
      const kept = taken.find((t) => t.find.segment === find.segment)?.left ?? falls.find((f) => f.segment === find.segment)?.left;
      return kept === undefined ? 0 : left - kept;
    };
    // What lies on the floor in view: the things left behind, and the ones about to be taken.
    const behind = leftBetween(here, left, left + 72);
    const lying = [...behind, ...taken.map((t) => t.find).filter((find) => find.cm + keeps(find) + 9 > left && find.cm + keeps(find) < left + 72)];
    // The tunnel has grown past the place of the next lantern: the mole, if it is watched at its work, hangs it.
    // Or past the place of a beam: it sets it. One after the other, if both are due, and a find it was about to
    // go back for waits until it is done.
    const hung = lanterns(here.mm);
    const set = before < 0 || !watched ? -1 : beamSet(here.seed, before, here.mm);
    if (seenLanterns >= 0 && hung > seenLanterns && watched && mole - 13 - ((hung - 1) * LANTERN_EVERY + LANTERN_AT) <= BACK_MAX) {
      hangFrom = Math.max(now, propUntil);
      hangUntil = hangFrom + HANG_MS;
    }
    if (set >= 0 && mole - 14 - set <= BACK_MAX) {
      propCm = set;
      propFrom = Math.max(now, hangUntil);
      propUntil = propFrom + PROP_MS;
    }
    if (fetch && Math.max(hangUntil, propUntil) > fetch.from && now < fetch.from + FETCH_MS) {
      fetch.from = Math.max(hangUntil, propUntil);
      for (const t of taken) if (t.until > now) t.until = fetch.from + FETCH_GONE_MS;
    }
    seenLanterns = hung;
    // The wallet has gained a coin: it is seen to come out of the face.
    const wallet = Math.floor(here.pockets);
    if (seenCoins >= 0 && wallet > seenCoins && watched) coinUntil = now + COIN_MS;
    seenCoins = wallet;
    const hanging = watched && now >= hangFrom && now < hangUntil;
    const propping = watched && now >= propFrom && now < propUntil;
    // The beam in view that stands: not the one the mole is setting, which is in its mitts.
    const standing = beamBetween(here.seed, here.mm, left, left + 72);
    // How far into going back for a find the mole is, milliseconds, and how far back the find lies from where
    // the mole's picture stands when it digs: its mitt is then on the find.
    if (fetch && (!watched || now >= fetch.from + FETCH_MS)) fetch = null;
    const fetching = fetch && now >= fetch.from ? now - fetch.from : -1;
    // The way it moves in this beat, and whether that is a pause: it sniffs, looks at you, shakes the earth off.
    // A turn of the wheel ends a pause: it scrabbles.
    const beat = moveAt(here.seed, Math.floor(now / BEAT_MS));
    const busy = hanging || propping || fetching >= 0 || stepping;
    const pause = watched && !busy && now >= strokeUntil && !MOVES[beat].soil;
    // Busy with something or pausing, the mole does not dig: the digging clock stands from now, or goes on.
    // What it owes for having stood it pays back at double pace, and the mole scrabbles meanwhile.
    const owing = dig.owes(now) > 0;
    dig.set(now, busy || pause);
    const reach = fetch ? mole - fetch.cm - 17 - (left - fetch.left) : 0;
    // Looking along the tunnel: what lies in the middle of the display, in words.
    const middle = left + 36;
    let under = "";
    if (mode === "look") {
      const near = lying.find((find) => find.cm - 6 <= middle && find.cm + 15 >= middle);
      const piece = PIECES.find((p) => p.cm <= middle + 6 && p.cm + p.width >= middle - 6);
      if (near) under = `${row(FINDS, near.kind)[0]}, worth ${near.value}`;
      else if (piece) under = piece.title;
      else under = `${layerAt(Math.max(0, middle)).name}, ${placeName(Math.max(0, middle))}`;
    }
    // What OK brought to show, one thing after another, and then the word OK brought.
    if (show && now >= show.from + show.what.length * SHOW_MS) show = null;
    const item = show ? show.what[Math.max(0, Math.floor((now - show.from) / SHOW_MS))]! : -1;
    // Its picture: the find's own, and for a note the paper, which is drawn as the kind after the last.
    const shown = item < 0 || item === MEETING ? -1 : Math.min(item, KINDS);
    const crowned = here.kinds.length === KINDS;
    // What Gran says in the burrow, once she is home: another line each time it is opened.
    // Six lines at first, a seventh once the egg is found, the eighth once every kind is.
    const gran = here.story > NOTES_AT.length ? row(GRAN, visits % (crowned ? 8 : here.kinds.includes(37) ? 7 : 6))[0]! : "";
    const find = item >= 0 && item < KINDS ? row(FINDS, item) : [];
    const view: View = {
      mode,
      phase: here.phase,
      asleep,
      walk,
      left,
      face,
      at: walk ? left + FACE_X : mole,
      // Four stretches of tunnel are in view at most, each with one find: so each keeps its slot while it is.
      finds: walk ? [] : [
        // Out of the roof a find falls in one of three ways. Out of the earth ahead it is thrown: as far as it
        // lies back, from the height it waited at (FALLS in shared/view.ts).
        ...lying.map((find) => ({ kind: find.kind, cm: find.cm + keeps(find), slot: find.segment % 4, state: falls.some((f) => f.segment === find.segment) ? ("fall" as const) : ("lie" as const), way: find.lies ? 2 + (find.back - 24) / 2 + find.lies : find.segment % 3 })),
        // What is still to be found waits in the earth: in the roof, ahead of the mole and over it, or in the
        // earth ahead of it.
        ...ahead(here, left, left + 72).map((find) => ({ kind: find.kind, cm: waitsAt(find), slot: find.segment % 4, state: "sit" as const, way: find.lies })),
      ],
      landed: true,
      bites: bites(here.seed, here.mm),
      // The lantern the mole is hanging is not on the roof yet: it is in its mitt.
      lanterns: hung - (now < hangUntil ? 1 : 0),
      flutter: mix(here.seed, Math.floor(now / 32000)),
      step: Math.floor(now / LANTERN_STEP_MS) % LANTERN_STEPS,
      move: hanging ? "hang" : propping ? (now < propFrom + STARTLE_MS ? "startle" : "prop") : fetching < 0 ? (now < strokeUntil ? "stroke" : owing && !pause ? "fast" : beat) : fetching < FETCH_WALK_MS ? "fetch" : fetching < FETCH_WALK_MS + FETCH_TAKE_MS ? "take" : "bring",
      // Hanging a lantern it stands so that the lantern in its mitt is where the lantern hangs: its picture
      // begins a column left of the lantern's middle. Setting a beam, so that the post is where it will stand.
      // Going back for a find it is halfway there, then at it, then halfway back. Nothing is dug meanwhile, so
      // these stay what they are while it does.
      coin: watched && now < coinUntil,
      aside: hanging ? mole - 13 - ((hung - 1) * LANTERN_EVERY + LANTERN_AT) : propping ? (now < propFrom + STARTLE_MS ? 0 : mole - 14 - propCm) : !watched || fetching < 0 ? 0 : fetching < FETCH_WALK_MS || fetching >= FETCH_WALK_MS + FETCH_TAKE_MS ? Math.round(reach / 2) : reach,
      beam: walk || (standing === propCm && now < propUntil) ? -1 : standing,
      // The distance in the corner: looking along the tunnel, where the display's middle is; following the mole
      // on its way, how far from home it is; else how far the tunnel reaches.
      tag: metres(mode === "look" ? Math.max(0, middle) * CM : here.phase === "out" || here.phase === "back" ? here.pos : here.mm),
      pop: item === MEETING ? "GRAN!" : item < 0 && now < popUntil ? pop : "",
      distance: distance(here.mm),
      place: `${placeName(face)}. ${here.kinds.length}/${VALUES.length} kinds`,
      bank: coins(here.bank),
      pockets: Math.floor(here.pockets),
      pocketSize: pocketSize(here.levels),
      // A find is in the cart when the mole has gone back for it and has it.
      cart: here.cart.length - taken.length,
      cartSize: cartSize(here.levels),
      lamp: here.phase === "dig" ? `lamp ${oil(here.oil)}` : here.phase === "out" ? "on his way out" : here.phase === "back" ? "walking home" : asleep ? `lamp fills, ${oil(fillMs(here))}` : "lamp too small",
      under,
      pick: mode === "look" && behind.length > 0,
      owned: here.owned,
      mark: mode === "burrow" || mode === "gallery" ? mark : -1,
      notes: Math.min(NOTES_AT.length, here.story),
      stands: here.stands,
      best: BEST.reduce((bits, kind, soil) => bits | (here.kinds.includes(kind) ? 1 << soil : 0), 0),
      gran: here.story > NOTES_AT.length,
      crowned,
      shown,
      name: item < 0 || item === MEETING ? "" : item < KINDS ? find[0]!.toUpperCase() : "NOTE",
      card:
        item === MEETING
          ? { title: "Gran", column: [`after ${distance(GRAN_AT * CM)}`], wide: [row(GRAN, 0)[0]!] }
          : item >= KINDS
            ? { title: `Note ${item - KINDS + 1}`, column: [`at ${distance(NOTES_AT[item - KINDS]! * CM)}`], wide: row(NOTES, item - KINDS) }
            : item >= 0
              ? { title: find[0]!, column: [soilOf(item), `worth ${VALUES[item]}`, `${here.kinds.length} of ${KINDS} kinds`], wide: [find[1]!] }
              : mode === "burrow"
                ? pieceCard(here, mark, gran)
                : mode === "gallery"
                  ? galleryCard(here, mark, note)
                  : null,
    };
    // A find that drops is sent twice: falling, and then lying, which waits for the fall to end.
    if (begun.length > 0) screen.draw([...front({ ...view, landed: false }), ...back(view)], [...front(view), ...back(view)]);
    else screen.draw([...front(view), ...back(view)]);
  }

  /**
   * A turn of the wheel is under way: clicks that come close together are drawn at once, TURN_MS after the first
   * of them. Drawn at every click, the display fell behind the wheel: a click is some work, and a hand turns
   * the wheel many clicks at a time.
   */
  let turning = false;

  /** Clearing a timer that was never set makes the firmware log a warning, so only a pending one is cleared. */
  function cancel(): void {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  }

  /** The one timer: it fires when the display next changes. */
  function schedule(now: number): void {
    cancel();
    if (!burrow) return;
    const dug = clock(now);
    const here = advance(burrow, dug);
    // The tunnel's next change is a moment of the digging clock: when that is, by the real one.
    let at = dig.when(now, nextChange(here, dug));
    // On its way, far from both ends, the bar plays the walk and only the distance changes: drawn every FAR_MS,
    // and when the mole comes within sight of an end, where its place shows again.
    const face = Math.floor(here.mm / CM);
    const mole = moleAt(here);
    const far = mode === "dig" && (here.phase === "out" || here.phase === "back") ? Math.min(mole - STROLL, face - mole - STROLL) : 0;
    if (far > 0) at = dig.when(now, dug + Math.max(REDRAW_MS, Math.min(FAR_MS, ((far * CM) / WALK) * 1000)));
    // A mole that is watched begins and ends a pause with the beat, and is done scrabbling when it owes no more.
    if (mode === "dig" && here.phase === "dig") at = Math.min(at, (Math.floor(now / BEAT_MS) + 1) * BEAT_MS + 20, dig.owes(now) > 0 && !dig.standing() ? now + dig.owes(now) + 20 : Infinity);
    // Asleep at home, the lamp's line counts down by the minute; the mole wakes when the lamp is full.
    if (here.phase === "home" && at !== Infinity) at = Math.min(at, now + 60000);
    if (popUntil > now) at = Math.min(at, popUntil + 20);
    if (strokeUntil > now) at = Math.min(at, strokeUntil + 20);
    if (coinUntil > now) at = Math.min(at, coinUntil + 20);
    for (const ms of [hangFrom, hangUntil, propFrom, propFrom + STARTLE_MS, propUntil]) if (ms > now) at = Math.min(at, ms + 20);
    for (let k = 1; k <= 4; k++) if (outUntil > now && outFrom + (k * STEP_OUT_MS) / 4 > now) at = Math.min(at, outFrom + (k * STEP_OUT_MS) / 4 + 20);
    // Going back for a find: when it sets off, when it is there, when it turns back, when it digs again.
    if (fetch) for (const ms of [0, FETCH_WALK_MS, FETCH_WALK_MS + FETCH_TAKE_MS, FETCH_MS]) if (fetch.from + ms > now) at = Math.min(at, fetch.from + ms + 20);
    if (show) at = Math.min(at, show.from + (Math.floor((now - show.from) / SHOW_MS) + 1) * SHOW_MS);
    if (mode === "look") at = Math.min(at, lookUntil + 20);
    for (const t of taken) at = Math.min(at, t.until + 20);
    for (const f of falls) at = Math.min(at, f.until + 20);
    // While the digging clock stands the app looks again within half a second, whatever else is due: it must
    // never wait for nothing with the mole turned round.
    if (dig.standing()) at = Math.min(at, now + 500);
    if (at === Infinity) return;
    // A moment past it: a timer that fired a hair early would find that nothing has changed yet.
    dueAt = Math.max(now + 50, at) + 25;
    timer = setTimeout(wake, dueAt - now);
  }

  /**
   * The bar's clock was set back, as when it corrects its time: every moment the app keeps would lie in the
   * future, and what is under way would stay under way until the clock got there. So what is under way is over,
   * and the mole goes on from where it is, as of now. Called first in every round.
   */
  function heed(now: number): void {
    if (burrow && now < lastNow - BACK_MS) {
      popUntil = strokeUntil = coinUntil = hangFrom = hangUntil = propFrom = propUntil = outUntil = lookUntil = savedAt = 0;
      fetch = null;
      show = null;
      taken = [];
      falls = [];
      burrow = settle(burrow, now);
    }
    lastNow = now;
  }

  /** An error in a round is said, and the next round comes in a while: it must not be the last thing done. */
  function mend(err: unknown): void {
    report(err);
    if (stopped || timer !== undefined) return;
    dueAt = Date.now() + RETRY_MS;
    timer = setTimeout(wake, RETRY_MS);
  }

  function wake(): void {
    timer = undefined;
    turning = false;
    if (stopped) return;
    try {
      const now = Date.now();
      heed(now);
      render(now);
      schedule(now);
    } catch (err) {
      mend(err);
    }
  }

  /** Leaves the app: with the timer cleared and the handler detached, nothing keeps it alive. */
  function leave(): void {
    stopped = true;
    cancel();
    // Not detached from inside the handler itself: the unbind would stop the app while this handler still runs.
    setTimeout(unbind, 0);
  }

  /**
   * Coming back: what the mole did meanwhile is worked out, SLICE_MS of it at a round, so that the bar hears a
   * key and draws in between. The rules give the same in slices as at once. Then the app begins.
   */
  function catchUp(): void {
    timer = undefined;
    if (stopped || !burrow) return;
    try {
      const now = Date.now();
      burrow = advance(burrow, Math.min(now, burrow.at + SLICE_MS));
      if (burrow.at < now) {
        timer = setTimeout(catchUp, 20);
        return;
      }
      behind = false;
      lastNow = now;
      // How far the mole got while nobody looked, said for a moment.
      if (burrow.mm - lengthThen >= 100) say(`+${distance(burrow.mm - lengthThen)}`, now);
      render(now);
      schedule(now);
    } catch (err) {
      behind = false;
      mend(err);
    }
  }

  /** What a key does. */
  function press(event: BusyInputEvent): void {
    if (stopped) return;
    // A turn of the wheel, or a press and release of a button. Holds do nothing here.
    if (event.key !== "encoder" && event.action !== "short") return;
    // A short Back clears the app's screen on firmware 1.3.1 and leaves it on 1.4.1: whatever comes next is
    // drawn from nothing. Without this, Back out of the burrow left most of the display empty there.
    if (event.key === "back") screen.forget();
    // Before the burrow is read, and while a long time away is worked out, Back leaves and no other key is heard.
    if (!burrow || behind) {
      if (event.key === "back") leave();
      return;
    }
    const now = Date.now();
    heed(now);
    // The rules are asked with the digging clock, and what a press makes of the burrow is settled on the real one.
    const dug = clock(now);
    const here = advance(burrow, dug);
    const face = Math.floor(here.mm / CM);
    const mole = moleAt(here);
    // Whatever was being shown, a press moves on.
    show = null;

    if (mode === "burrow") {
      if (event.key === "encoder") {
        // The wheel moves the mark from piece to piece, left to right through the room, and round by way of no
        // piece at all: the room alone.
        mark = beside(mark, event.delta > 0);
      } else if (event.key === "ok") {
        const upgrade = UPGRADES[mark];
        const bought = mark < 0 ? null : upgrade ? buy(burrow, upgrade, dug) : furnish(burrow, FURNITURE[mark - UPGRADES.length]!, dug);
        if (bought) {
          burrow = settle(bought, now);
          save();
          play("ding");
        }
      } else if (event.key === "start") {
        // Start again goes on to the gallery.
        mode = "gallery";
        mark = -1;
      } else {
        mode = "dig";
      }
    } else if (mode === "gallery") {
      if (event.key === "encoder") {
        // The board, and the six stands, and round, by way of nothing chosen.
        mark = around(mark, event.delta > 0, 7);
      } else if (event.key === "ok" && mark === 0) {
        // On the board OK reads the next of the notes.
        note = (note + 1) % Math.max(1, Math.min(NOTES_AT.length, burrow.story));
      } else if (event.key === "ok") {
        const bought = mark < 0 ? null : stand(burrow, mark - 1, dug);
        if (bought) {
          burrow = settle(bought, now);
          save();
          play("ding");
        }
      } else {
        // Start or Back: to the mole again.
        mode = "dig";
      }
    } else if (event.key === "back") {
      if (mode === "look") {
        mode = "dig";
      } else {
        // Back at the mole leaves the app. Nothing is written: the mole makes its trips by the clock, and what
        // it carries follows from the record.
        leave();
        return;
      }
    } else if (event.key === "start") {
      mode = "burrow";
      mark = -1;
      visits++;
    } else if (event.key === "encoder" && mode === "dig" && event.delta > 0 && here.phase === "dig") {
      // The wheel forward while the mole digs helps it: twenty seconds of its digging at once. Written now and
      // then, not at every turn: a turn that was not written is all that leaving the app can lose.
      // It turns to the earth for it: a lantern or a beam it was busy with is up, a find it went for is in the cart.
      hangFrom = hangUntil = propFrom = propUntil = 0;
      fetch = null;
      for (const t of taken) t.until = Math.min(t.until, now);
      burrow = settle(stroke(burrow, dug), now);
      strokeUntil = now + STROKE_MS;
      if (now - savedAt >= SAVE_MS) save();
    } else if (event.key === "encoder") {
      // The wheel walks along the tunnel from where the mole is: back toward home, and forward as far as the
      // tunnel reaches. Where it comes by the mole again, the display follows the mole.
      const from = mode === "look" ? lookLeft : follow(mole);
      lookLeft = Math.max(HOME, Math.min(follow(face), from + (event.delta > 0 ? STEP : -STEP)));
      mode = Math.abs(lookLeft - follow(mole)) < STEP ? "dig" : "look";
      lookUntil = now + LOOK_MS;
    } else if (mode === "look") {
      // OK while looking along the tunnel: what lies on the display is picked up; with nothing there, back to the mole.
      const taken = pickUp(here, lookLeft, lookLeft + 72);
      if (taken.count > 0) {
        burrow = settle(taken.burrow, now);
        save();
        say(`+${coins(taken.gained)}`, now);
        play("pop");
        lookUntil = now + LOOK_MS;
      } else {
        mode = "dig";
      }
    } else {
      // OK at the mole: the lamp is full at once. Out in the tunnel what it carries goes into the bank, and what
      // was left behind right here, on the display, comes along: the mole only has to turn round for it. At
      // home it has unloaded already, and wakes.
      const filled = fill(burrow, dug);
      const near = here.phase === "home" ? { burrow: filled.burrow, gained: 0 } : pickUp(filled.burrow, follow(mole), follow(mole) + 72);
      // The kinds that came into the bank for the first time since the last OK, by this press or brought home
      // meanwhile: the three dearest are shown, one after another, and then what the press brought.
      const what = near.burrow.kinds.slice(near.burrow.shown).sort((a, b) => VALUES[b]! - VALUES[a]!).slice(0, 3);
      // Before them the story, as far as the tunnel has got: Gran's notes that were not read yet, and Gran. Each
      // of these stays twice as long: there is more to read.
      const told = storyAt(near.burrow);
      if (told > NOTES_AT.length && near.burrow.story <= NOTES_AT.length) what.unshift(MEETING, MEETING);
      for (let n = Math.min(told, NOTES_AT.length) - 1; n >= near.burrow.story; n--) what.unshift(KINDS + n, KINDS + n);
      burrow = settle({ ...near.burrow, shown: near.burrow.kinds.length, story: told }, now);
      save();
      if (what.length > 0) show = { what, from: now };
      if (filled.gained + near.gained > 0) {
        say(`+${coins(filled.gained + near.gained)}`, now);
        popUntil += what.length * SHOW_MS;
        play("clink");
      }
    }
    if (event.key === "encoder") {
      // The wheel: the display is drawn in a moment, for this click and for those that follow it closely.
      if (!turning) {
        turning = true;
        cancel();
        timer = setTimeout(wake, TURN_MS);
      }
      return;
    }
    turning = false;
    render(now);
    schedule(now);
  }

  // The listener keeps the app alive; a long Back is handled by the firmware and quits it.
  const unbind = listen("input", (event) => {
    try {
      press(event);
    } catch (err) {
      mend(err);
    }
  });

  void (async () => {
    const values = await loadValues(device.settings);
    sound = flag(values, "sound", true);
    const now = Date.now();
    let kept: string | null = null;
    let acted = false;
    try {
      kept = localStorage.getItem(STORAGE_KEY);
      acted = localStorage.getItem(OVER_KEY) === "1";
    } catch {
      // Nothing kept.
    }
    // The setting "Start over", found on for the first time: what was kept is not read, and a new burrow begins.
    const over = startOver(values ? flag(values, "start_over", false) : null, acted);
    if (over.anew) kept = null;
    if (over.acted !== acted) {
      try {
        localStorage.setItem(OVER_KEY, over.acted ? "1" : "0");
      } catch (err) {
        report(err);
      }
    }
    // What was kept, or a new burrow whose tunnel no other bar has: the seed is the moment it began.
    const was = recall(kept, (now % 2147483647) | 1, now);
    burrow = was;
    lengthThen = was.mm;
    if (!kept) save();
    const hours = Math.floor((now - was.at) / 3600000);
    if (hours * 3600000 >= SLICE_MS) {
      // Long away: the displays say so at once, and the time is worked out behind them.
      behind = true;
      const view = away(hours < 48 ? `${hours} HOURS` : `${Math.floor(hours / 24)} DAYS`, coins(was.bank), was.owned, was.story > NOTES_AT.length, was.kinds.length === KINDS);
      screen.draw([...front(view), ...back(view)]);
      timer = setTimeout(catchUp, 100);
    } else catchUp();
  })().catch(report);
}

main();
