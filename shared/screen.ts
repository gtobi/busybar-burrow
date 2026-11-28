// Parts of this file come from the focus-timer example of the BUSY Bar Emulator, Copyright (C) 2026 Flipper FZCO,
// GNU General Public License version 2 or later. This app as a whole is under version 3: see LICENSE.

/**
 * One thing on a display, in the bar's own words (POST /api/display/draw): a text, an image, an animation, a
 * countdown or a rectangle, placed by x, y and align. `display: "back"` puts it on the back display.
 */
export type Element = Record<string, unknown> & { id: string };

/**
 * The two calls of the bar the screen needs: draw elements, and clear the app's screen. They are given to it, so
 * that the screen can be tried with a bar that answers late, or wrongly, or not at all.
 */
export type Bar = {
  draw(request: { application_name: string; priority: number; elements: Element[] }): Promise<unknown>;
  clear(request: { application_name: string }): Promise<unknown>;
};

/** No more elements than this go into one request: a whole screen at once is a large text to hold and to send. */
const AT_ONCE = 12;
/**
 * A drawing the bar has not answered for this long is given up. Without that, one answer that never came would
 * hold every later drawing back for good: the app would go on working and show none of it.
 */
export const GIVE_UP_MS = 8000;
/**
 * A drawing the bar refuses is tried again at once, once, after a clear: that cures an element that changed its
 * type. Refused again, the screen sends nothing for this long, and for twice as long each time in a row, up to
 * the longest: something else may have the display for minutes, and the bar is not to be asked every second.
 */
export const HOLD_MS = 1000;
export const HOLD_MAX_MS = 30000;

/**
 * Draws screens by sending only what changed since the last one.
 *
 * Every call to the bar is an HTTP request its web server handles, so a second-by-second counter should cost one
 * small element, not the whole screen. The screen remembers what it sent by element id; `draw(elements)` sends the
 * elements whose description changed. The app's set of elements is fixed, so none is ever taken away.
 *
 * `later(ms)` is told when the screen sends nothing for a while because the bar refuses: the app is to ask for
 * a drawing again then, in case nothing else brings it to.
 *
 * What it remembers of an element is its description as it was sent, a text. For a while it was a number worked
 * out from that text, to save some kilobytes of heap: but working it out letter by letter took the bar a sixth
 * of a second for every screen drawn, and with the app's own client the heap has the room.
 */
export function createScreen(app: string, bar: Bar, clock: () => number = Date.now, later: (ms: number) => void = () => {}) {
  /** What is on the displays now, by element id: each element's description, as it was sent. */
  const shown = new Map<string, string>();
  /**
   * Draws run one after another. What is asked for meanwhile waits in `next`, and a newer request takes the place of
   * one still waiting: only the latest state is worth sending. A request can be two frames, the second to follow
   * the first at once; they wait and are replaced together.
   */
  let next: Element[][] | null = null;
  /**
   * Whether a run of draws is under way, when it last heard from the bar, and which run it is. A run that was
   * given up finds another number when the bar answers it after all, and stops without a word.
   */
  let busy = false;
  let since = 0;
  let run = 0;
  /** Nothing is known about the displays: the next draw clears them first. */
  let unknown = false;
  /** How many drawings in a row the bar has refused, and until when nothing is sent because of it. */
  let fails = 0;
  let held = 0;

  const report = (err: unknown): void => console.error(`${app}: ${err instanceof Error ? err.message : String(err)}`);

  /**
   * Takes the app's drawing off the displays. The bar refuses that where the app shows nothing, as while something
   * else has the display, or after the bar cleared it itself: then there is nothing to take off, and the drawing
   * that follows says whether the bar takes one. Held to be a failure, it kept the screen from ever drawing again.
   */
  const wipe = (): Promise<unknown> => bar.clear({ application_name: app }).catch(() => undefined);

  /** Sends elements, a request for every dozen. false: this run was given up meanwhile. */
  async function send(elements: Element[], mine: number): Promise<boolean> {
    for (let i = 0; i < elements.length && mine === run; i += AT_ONCE) {
      await bar.draw({ application_name: app, priority: 50, elements: elements.slice(i, i + AT_ONCE) });
    }
    return mine === run;
  }

  async function once(elements: Element[], mine: number): Promise<void> {
    if (unknown) {
      shown.clear();
      await wipe();
      if (mine !== run) return;
      unknown = false;
    }
    const marks = elements.map((e) => JSON.stringify(e));
    try {
      if (!(await send(elements.filter((e, i) => shown.get(e.id) !== marks[i]), mine))) return;
    } catch (err) {
      if (mine !== run) return;
      // Refused once more in a row: no second try now. The screen holds off (work).
      if (fails > 0) throw err;
      // The bar refused: an element cannot change its type under the same id, and something else may have the
      // display. Either way: start from nothing, at once. If that is refused too, the screen holds off.
      report(err);
      fails = 1;
      unknown = true;
      shown.clear();
      await wipe();
      if (mine !== run) return;
      unknown = false;
      if (!(await send(elements, mine))) return;
    }
    fails = 0;
    shown.clear();
    elements.forEach((e, i) => shown.set(e.id, marks[i]!));
  }

  async function work(mine: number): Promise<void> {
    while (next && mine === run && clock() >= held) {
      const [elements, ...rest] = next;
      next = rest.length > 0 ? rest : null;
      // Errors are reported, not thrown: one failed request must not stop the app.
      await once(elements!, mine).catch((err) => {
        report(err);
        if (mine !== run) return;
        // Refused again: nothing is known of the displays, and nothing is sent for a while, longer each time.
        unknown = true;
        shown.clear();
        fails = Math.max(1, fails);
        const wait = Math.min(HOLD_MAX_MS, HOLD_MS * 2 ** (fails - 1));
        fails++;
        held = clock() + wait;
        later(wait);
      });
      if (mine === run) since = clock();
    }
    if (mine === run) busy = false;
  }

  return {
    /**
     * Shows exactly these elements. `then`, when given, is a second frame sent right after the first: for an
     * animation that begins with a part of its own and goes on with a loop, where the same element is sent twice.
     */
    draw(elements: Element[], then: Element[] | null = null): void {
      next = then ? [elements, then] : [elements];
      const now = clock();
      // The bar refuses: what is asked for waits, and the latest of it is sent when the screen tries again.
      if (now < held) return;
      if (busy && now - since < GIVE_UP_MS) return;
      if (busy) {
        // The bar has not answered. What it has drawn of the last screen is not known: everything is sent again.
        report("no answer from the display: drawing everything again");
        shown.clear();
      }
      busy = true;
      since = now;
      void work(++run);
    },
    /**
     * Forgets what was sent: the next draw sends everything. For after a short Back, which clears the app's screen
     * on firmware 1.3.1 and leaves it on 1.4.1: sent again in full, the elements are drawn afresh on the one and
     * replaced in place on the other.
     */
    forget(): void {
      shown.clear();
    },
  };
}
