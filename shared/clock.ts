/**
 * The digging clock. The rules of the game work by the clock alone (shared/dig.ts): how far the mole has got
 * follows from when it began. But a mole that is watched is seen to stop: it turns round for a find, a lantern or
 * a beam, it steps out of its door, it pauses to sniff or to look at you. The author saw the tunnel grow
 * meanwhile, behind its back and before its nose. So the app asks the rules with this clock, which stands while
 * the mole does not dig.
 *
 * What stood is made up for: afterwards the clock runs at double pace until it reads what a clock that never
 * stood reads, and the mole is seen to scrabble meanwhile. So a mole that is watched gets exactly as far as one
 * nobody watches, and the tunnel never jumps.
 *
 * No device calls and no clock of its own: every moment is given to it.
 */

/**
 * A standstill counts for no more than this. The mole stands for seconds: if the app did not get to look for
 * longer, the bar was busy or the app was not running, and the mole dug on.
 */
export const STAND_MAX_MS = 8000;

export function createClock(began: number) {
  /** What the clock read at the last moment it was told of, that moment, whether it stands since, and what it owed then. */
  let read = began;
  let at = began;
  let stands = false;
  let owed = 0;

  /** How long ago the last moment was. A clock that was set back does not run backwards. */
  const since = (now: number): number => Math.max(0, now - at);

  return {
    /** What the clock reads now. Standing: what it read, and past the longest standstill the time beyond it. Running: the time, and as much again while it owes. */
    read(now: number): number {
      const dt = since(now);
      return read + (stands ? Math.max(0, dt - STAND_MAX_MS) : dt + Math.min(dt, owed));
    },
    /** From now on it stands, or runs. What stood is owed; what ran twice is paid. */
    set(now: number, stand: boolean): void {
      const dt = since(now);
      read = this.read(now);
      owed = stands ? owed + Math.min(dt, STAND_MAX_MS) : owed - Math.min(dt, owed);
      at = now;
      stands = stand;
    },
    /** The clock is told that it reads the real time now: after a press, when the burrow's own moment is set to it. What it owes stays owed. */
    put(now: number): void {
      this.set(now, stands);
      read = now;
    },
    /** Whether it stands, and how much it still owes now. */
    standing: (): boolean => stands,
    owes(now: number): number {
      return stands ? owed + Math.min(since(now), STAND_MAX_MS) : owed - Math.min(since(now), owed);
    },
    /** The real moment at which the clock will read `then`, if it goes on as it does: never, while it stands. */
    when(now: number, then: number): number {
      if (stands) return Infinity;
      const need = Math.max(0, then - this.read(now));
      const left = this.owes(now);
      return now + (need <= 2 * left ? need / 2 : need - left);
    },
  };
}
