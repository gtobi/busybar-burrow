// The screen, tried with a made-up bar: one that answers, one that refuses, and one that does not answer at all.
// Run with `npm test`.

import assert from "node:assert/strict";
import { test } from "node:test";
import { GIVE_UP_MS, HOLD_MAX_MS, HOLD_MS, createScreen, type Element } from "./screen.ts";

/** Lets everything that is waiting for an answer that has come go on. */
const settle = (): Promise<void> => new Promise((done) => setImmediate(done));

/** A bar that keeps what it was sent, and answers each request when the test says so. */
function madeUpBar() {
  const sent: string[][] = [];
  const cleared: number[] = [];
  const waiting: { answer: () => void; refuse: (why: string) => void }[] = [];
  let hold = false;
  const answerLater = (): Promise<unknown> => (hold ? new Promise((answer, refuse) => waiting.push({ answer: () => answer(null), refuse: (why) => refuse(new Error(why)) })) : Promise.resolve(null));
  return {
    sent,
    cleared,
    waiting,
    /** From now on requests wait for the test to answer them. */
    holdBack(on: boolean): void {
      hold = on;
    },
    bar: {
      draw(request: { elements: Element[] }): Promise<unknown> {
        sent.push(request.elements.map((e) => e.id));
        return answerLater();
      },
      clear(): Promise<unknown> {
        cleared.push(sent.length);
        return answerLater();
      },
    },
  };
}

const screenOf = (n: number, text = "a"): Element[] => Array.from({ length: n }, (_, i) => ({ id: `e${i}`, type: "text", text: i === 0 ? text : "same" }));

test("the screen sends only what changed, a dozen elements to a request", async () => {
  const made = madeUpBar();
  const screen = createScreen("app", made.bar, () => 0);
  screen.draw(screenOf(27));
  await settle();
  assert.deepEqual(made.sent.map((ids) => ids.length), [12, 12, 3], "a whole screen, in three requests");
  screen.draw(screenOf(27, "b"));
  await settle();
  assert.deepEqual(made.sent.slice(3), [["e0"]], "then the one element that is another");
  screen.draw(screenOf(27, "b"));
  await settle();
  assert.equal(made.sent.length, 4, "and nothing for the same screen again");
  // Forgotten, everything is sent again.
  screen.forget();
  screen.draw(screenOf(27, "b"));
  await settle();
  assert.deepEqual(made.sent.slice(4).map((ids) => ids.length), [12, 12, 3]);
});

test("two frames are sent one after the other, and of what waits only the latest is sent", async () => {
  const made = madeUpBar();
  const screen = createScreen("app", made.bar, () => 0);
  screen.draw(screenOf(2, "first"), screenOf(2, "second"));
  await settle();
  assert.deepEqual(made.sent, [["e0", "e1"], ["e0"]]);
  // While the bar is busy with one screen, two more are asked for: the first of them is never sent.
  made.holdBack(true);
  screen.draw(screenOf(2, "third"));
  screen.draw(screenOf(2, "fourth"));
  screen.draw(screenOf(2, "fifth"));
  made.holdBack(false);
  made.waiting.shift()!.answer();
  await settle();
  assert.deepEqual(made.sent.slice(2), [["e0"], ["e0"]], "the third, which was on its way, and the fifth");
});

test("a bar that refuses is cleared and sent everything again", async () => {
  const made = madeUpBar();
  const screen = createScreen("app", made.bar, () => 0);
  screen.draw(screenOf(3));
  await settle();
  made.holdBack(true);
  screen.draw(screenOf(3, "b"));
  made.holdBack(false);
  made.waiting.shift()!.refuse("not drawn");
  await settle();
  assert.deepEqual(made.sent, [["e0", "e1", "e2"], ["e0"], ["e0", "e1", "e2"]]);
  assert.deepEqual(made.cleared, [2], "cleared after the request that was refused");
});

test("a drawing the bar never answers is given up: the next one sends everything, and a late answer changes nothing", async () => {
  const made = madeUpBar();
  let now = 1000;
  const screen = createScreen("app", made.bar, () => now);
  screen.draw(screenOf(3));
  await settle();
  // This request gets no answer.
  made.holdBack(true);
  screen.draw(screenOf(3, "b"));
  await settle();
  made.holdBack(false);
  assert.equal(made.sent.length, 2);
  // For a while what is asked for waits behind it: the bar may only be slow.
  now += GIVE_UP_MS - 1;
  screen.draw(screenOf(3, "c"));
  await settle();
  assert.equal(made.sent.length, 2, "held back");
  // Then it is given up: everything is sent again, as it is now.
  now += 1;
  screen.draw(screenOf(3, "d"));
  await settle();
  assert.deepEqual(made.sent.slice(2), [["e0", "e1", "e2"]], "the whole screen");
  // The app goes on as before.
  screen.draw(screenOf(3, "e"));
  await settle();
  assert.deepEqual(made.sent.slice(3), [["e0"]]);
  // The old request is answered after all: nothing is sent for it, and nothing it knew is believed.
  made.waiting.shift()!.answer();
  await settle();
  assert.equal(made.sent.length, 4);
  screen.draw(screenOf(3, "e"));
  await settle();
  assert.equal(made.sent.length, 4, "the screen still knows what it sent last");
});

test("a bar that goes on refusing is asked again later, and later each time, and the app is told when", async () => {
  // Something else has the display: every drawing is refused, a clear is taken.
  let refusing = true;
  const draws: number[] = [];
  const clears: number[] = [];
  let now = 0;
  const waits: number[] = [];
  const bar = {
    draw(request: { elements: Element[] }): Promise<unknown> {
      draws.push(request.elements.length);
      return refusing ? Promise.reject(new Error("not drawn due to low priority")) : Promise.resolve(null);
    },
    clear(): Promise<unknown> {
      clears.push(now);
      return Promise.resolve(null);
    },
  };
  const screen = createScreen("app", bar, () => now, (ms) => waits.push(ms));
  // The first refusal is tried again at once, after a clear: that cures an element that changed its type.
  screen.draw(screenOf(3));
  await settle();
  assert.deepEqual([draws, clears, waits], [[3, 3], [0], [HOLD_MS]], "refused twice: the screen holds off for a second, and says so");
  // Until then nothing is sent, whatever is asked for.
  now = HOLD_MS - 1;
  screen.draw(screenOf(3, "b"));
  screen.draw(screenOf(3, "c"));
  await settle();
  assert.equal(draws.length, 2);
  // Then one try: a clear, the whole screen as it is now. Refused: twice as long, and so on up to the longest.
  const expected = [HOLD_MS];
  for (let n = 1; n <= 7; n++) {
    now += expected[expected.length - 1]!;
    screen.draw(screenOf(3, `try ${n}`));
    await settle();
    expected.push(Math.min(HOLD_MAX_MS, HOLD_MS * 2 ** n));
    assert.deepEqual([draws.length, clears.length, waits], [2 + n, 1 + n, expected], `try ${n}: one request, and the next wait`);
    // A moment before the wait is over: still nothing.
    now += expected[expected.length - 1]! - 1;
    screen.draw(screenOf(3, "early"));
    await settle();
    assert.equal(draws.length, 2 + n, `try ${n}: nothing before its time`);
    now -= expected[expected.length - 1]! - 1;
  }
  assert.deepEqual(expected.slice(-3), [HOLD_MAX_MS, HOLD_MAX_MS, HOLD_MAX_MS], "never longer than the longest");
  // The display is free again: the next try is taken, whole, and from then on only what changes is sent, at once.
  refusing = false;
  now += HOLD_MAX_MS;
  screen.draw(screenOf(3, "free"));
  await settle();
  assert.deepEqual([draws.slice(-1), waits.length], [[3], expected.length]);
  screen.draw(screenOf(3, "next"));
  await settle();
  assert.deepEqual(draws.slice(-1), [1]);
  // Refused anew, it begins again with a try at once and a second's wait.
  refusing = true;
  screen.draw(screenOf(3, "again"));
  await settle();
  assert.equal(waits[waits.length - 1], HOLD_MS);
});

test("a clear the bar refuses, having nothing of the app's on the display, does not keep the screen from drawing", async () => {
  // Something else has the display: a drawing is refused, and so is a clear, there being nothing to clear.
  let blocked = true;
  const draws: number[] = [];
  let clears = 0;
  let now = 0;
  const bar = {
    draw(request: { elements: Element[] }): Promise<unknown> {
      draws.push(request.elements.length);
      return blocked ? Promise.reject(new Error("Not drawn due to low priority")) : Promise.resolve(null);
    },
    clear(): Promise<unknown> {
      clears++;
      return blocked ? Promise.reject(new Error("this application_name is currently not displaying anything")) : Promise.resolve(null);
    },
  };
  const screen = createScreen("app", bar, () => now);
  screen.draw(screenOf(3));
  await settle();
  assert.deepEqual([draws, clears], [[3, 3], 1], "refused, a clear that is refused too, and the drawing tried once more all the same");
  // A try later: again a clear and a drawing, both refused.
  now = HOLD_MS;
  screen.draw(screenOf(3, "b"));
  await settle();
  assert.deepEqual([draws.length, clears], [3, 2]);
  // The display is free, and the bar still has nothing of the app's: the clear is refused, the drawing is taken.
  const refusesClear = bar.clear;
  blocked = false;
  bar.clear = (): Promise<unknown> => {
    clears++;
    return Promise.reject(new Error("this application_name is currently not displaying anything"));
  };
  now += 2 * HOLD_MS;
  screen.draw(screenOf(3, "c"));
  await settle();
  assert.deepEqual([draws.slice(-1), clears], [[3], 3], "the whole screen is sent and taken");
  bar.clear = refusesClear;
  screen.draw(screenOf(3, "d"));
  await settle();
  assert.deepEqual([draws.slice(-1), clears], [[1], 3], "and from then on only what changes");
});
