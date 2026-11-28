// The digging clock: it stands while the mole does not dig, and makes up for it at double pace. Run with `npm test`.

import assert from "node:assert/strict";
import { test } from "node:test";
import { STAND_MAX_MS, createClock } from "./clock.ts";

test("a clock that never stood reads the time", () => {
  const clock = createClock(1000);
  assert.deepEqual([clock.read(1000), clock.read(1500), clock.read(99000)], [1000, 1500, 99000]);
  assert.deepEqual([clock.standing(), clock.owes(5000)], [false, 0]);
  // Told of moments on the way, it reads the same.
  clock.set(2000, false);
  clock.set(7000, false);
  assert.equal(clock.read(9000), 9000);
});

test("standing, it reads what it read, and what stood is paid back at double pace", () => {
  const clock = createClock(0);
  clock.set(10000, true);
  // The mole pauses for 6.4 seconds: nothing is dug.
  assert.deepEqual([clock.read(10000), clock.read(13000), clock.read(16400)], [10000, 10000, 10000]);
  assert.equal(clock.owes(16400), 6400);
  clock.set(16400, false);
  // It scrabbles: two seconds of digging in every second, until it is even.
  assert.deepEqual([clock.read(17400), clock.read(19600), clock.read(22800)], [12000, 16400, 22800]);
  assert.deepEqual([clock.owes(17400), clock.owes(22800), clock.owes(30000)], [5400, 0, 0]);
  // Even, it is the time again, exactly: a mole that was watched has got as far as one that was not.
  assert.deepEqual([clock.read(22801), clock.read(60000)], [22801, 60000]);
});

test("standstills in a row add up, and one in the middle of paying back is added to what is left", () => {
  const clock = createClock(0);
  clock.set(1000, true);
  clock.set(3000, false); // stood two seconds
  clock.set(4000, true); // paid one back, stands again
  assert.deepEqual([clock.read(4000), clock.owes(4000)], [3000, 1000]);
  clock.set(7000, false); // three more
  assert.equal(clock.owes(7000), 4000);
  assert.deepEqual([clock.read(9000), clock.read(11000), clock.read(12000)], [7000, 11000, 12000]);
});

test("a standstill counts for eight seconds at most: past that the mole dug on", () => {
  const clock = createClock(0);
  clock.set(1000, true);
  // The app did not get to look for an hour.
  const hour = 3600000;
  assert.equal(clock.read(1000 + STAND_MAX_MS), 1000);
  assert.equal(clock.read(1000 + hour), 1000 + hour - STAND_MAX_MS);
  clock.set(1000 + hour, false);
  assert.equal(clock.owes(1000 + hour), STAND_MAX_MS);
  // And a clock that is set back does not run backwards.
  assert.equal(clock.read(500), clock.read(1000 + hour));
});

test("put right at a press, it reads the time and still owes what it owed", () => {
  const clock = createClock(0);
  clock.set(1000, true);
  clock.set(5000, false);
  assert.deepEqual([clock.read(6000), clock.owes(6000)], [3000, 3000]);
  // A press sets the burrow's moment to the real clock: so the digging clock reads it too.
  clock.put(6000);
  assert.deepEqual([clock.read(6000), clock.owes(6000)], [6000, 3000]);
  assert.deepEqual([clock.read(7000), clock.read(9000), clock.read(10000)], [8000, 12000, 13000], "three seconds ahead of the time once it is paid: the press took it as even");
  // Standing at the press, it stands on.
  const other = createClock(0);
  other.set(1000, true);
  other.put(2000);
  assert.deepEqual([other.standing(), other.read(2000), other.read(3000)], [true, 2000, 2000]);
});

test("when the clock will read a moment: never while it stands, sooner while it pays back", () => {
  const clock = createClock(0);
  assert.equal(clock.when(1000, 1900), 1900, "running even: when the time is that");
  clock.set(1000, true);
  assert.equal(clock.when(2000, 1900), Infinity);
  clock.set(3000, false); // owes two seconds, reads 1000
  assert.equal(clock.when(3000, 2000), 3500, "a second of digging in half a second");
  assert.equal(clock.when(3000, 5000), 5000, "four seconds of digging: two at double pace, and then it is the time");
  assert.equal(clock.when(3000, 9000), 9000);
  assert.equal(clock.when(3000, 500), 3000, "what is past is now");
  assert.equal(clock.when(3000, Infinity), Infinity);
});
