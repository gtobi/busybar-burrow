# Burrow

An idle game for the [BUSY Bar](https://busy.bar). Digby the mole digs a tunnel across the front display while you
work, and keeps digging while you are away. Gran dug this way before, and left notes.

![Digby digs at thirteen metres: a lantern over him, his cart behind him, a boot in the roof ahead](screenshots/front-1@8x.png)

![Six kilometres in, in the crystal: an emerald waits in the earth ahead](screenshots/front-2@8x.png)

![The back display: how far, the bank, the wallet, the cart and the lamp, and what each control does now](screenshots/back-1@4x.png)

Burrow respects your focus. It never blinks, never makes a sound of its own accord and never asks for anything.
You look in when you choose.

## How it plays

- **The mole digs in real time**, a centimetre for every pixel, also while the app is closed. When the app opens
  again, it says how far the mole got. After days away it first says how long it was, and takes a moment to
  work out what the mole did.
- **A lamp is one trip.** The mole walks out to the end of his tunnel, digs, and turns for home while the lamp
  still lights the way. At home he unloads and sleeps while the lamp fills, and then he sets out again. Your OK
  fills the lamp at once, wherever the mole is.
- **The lamp is how far he can go**: half an hour reaches 500 m. A longer tunnel wants a better lamp.
- **You see him work.** The earth in front of him comes out bite by bite, and flies out behind him. He digs
  with his mitts in turn, with both at once, in a fast scrabble; now and then he stops to sniff, to look at
  you, or to shake the earth off.
- **He lights his way.** The tunnel is dark but for the lamp on his helmet and the lanterns he hangs as he
  goes. Flies find them, and a moth, and now and then a bat. Where the roof gives a little, he sets a beam.
- **Turn the wheel and he digs faster**: every click is twenty seconds of his digging at once.
- **His wallet and his cart fill up, and you see them do it.** Coins come from the earth he moves: each hops
  out of the face to the mole. His cart is tied to him with a rope and stands behind him, with what it holds
  heaped over the rim. What he will find shows in the earth: in the roof, or right in his way. It drops behind
  the mole, or the mole digs it out and throws it over his shoulder, and then he turns round and takes it.
  There are 38 kinds, each in one of six soils and each with a line of its own: worms and beetles in the
  topsoil, a ring in the clay, a pearl in the sand, a sword in the rock, and deeper down stranger things.
- **What he cannot carry stays on the tunnel's floor.** Walk back with the wheel and pick it up. The tunnel
  remembers the last hundred things left behind.
- **His burrow is the shop.** Start opens the mole's room: claws that dig faster, a lamp that burns longer and
  reaches further, a fatter wallet, a longer cart, and furniture that does nothing but make the room his own.
  Turn the wheel to a piece and a small label by it says its name and its price, gold if you can pay it. It
  is also where the mole sleeps, in his bed once you have bought one. Its door stands open while nobody is in.
- **The earth changes**: topsoil, clay, sand, rock, crystal, and the deep, each longer than the last. On the way
  the tunnel passes carrots from below, the foot of the garden fence, a water pipe, and something very old.
- **Gran's notes** lie along the way, one in each soil. OK shows a note the mole has come by, and they hang on a
  board in the gallery beside the burrow, where a stand waits for the best find of each soil. Where the notes
  lead is for you to dig out.

The tunnel is the same every time you look at it: what lies in it follows from a number the burrow got when it
began, and the place.

## Controls

| Control | At the mole | Looking along the tunnel | In the burrow and the gallery |
| --- | --- | --- | --- |
| OK (a press of the wheel) | Fills the lamp at once. Out in the tunnel it also banks what the mole carries and picks up what lies on the display. Then it shows what is new: a note of Gran's the tunnel has come by, and what was found for the first time. At home it wakes the mole | Picks up what lies on the display; nothing there: back to the mole | Buys what the wheel has chosen, if the bank holds its price. On the gallery's board: the next note |
| Start | Opens the burrow | Opens the burrow | Goes on to the gallery, and from there back to the mole |
| Wheel | Forward while he digs: he digs faster. Otherwise: looks along the tunnel | Walks | Chooses a piece or a stand, from left to right. Before the first and after the last: nothing, and the room alone |
| Back | Leaves the app | Back to the mole | Back to the mole |

The front display, 72x16, faces the room and shows the tunnel. The back display, 160x80, faces you: the distance,
the bank, wallet, cart and lamp, a name for where the mole is, and what each control does now.

## Settings

On the BUSY Bar's web page, under Apps, Burrow.

| Setting | What it changes |
| --- | --- |
| Sound | A small sound answers a press. On to begin with. Burrow makes no sound by itself either way |
| Start over | Switch it on and start Burrow again: the tunnel, the bank and everything bought are gone, and a new burrow begins. It happens once, however long the switch stays on. Switch it off afterwards, and it is ready for the next time |

## Building

With the [BUSY Bar Emulator](https://github.com/busy-app/busybar-emulator), in this folder:

```sh
~/.busy-emulator/bin/busy-emulator dev
```

builds the app, puts it on the emulated BUSY Bar and starts it again on every save. With a BUSY Bar on USB and
Node 24: `npm install`, `npm run build`, `npm run app:install`, `npm run app:run`.

`npm test` runs the tests of the game's rules (`shared/dig.ts`), of what the two displays show
(`shared/states.ts`) and of the app's other parts, with Node's own test runner.

The pictures, animations and sounds in `src/` are made by a tool that is not part of this repository. Where a
comment names `tools/art` or `tools/show`, it means that tool.

Burrow sends nothing anywhere: it talks to the BUSY Bar it runs on, and to nothing else. Its tunnel stays on
your BUSY Bar.

## License

Burrow is free software under the [GNU General Public License, version 3](LICENSE). Copyright (C) 2026 Tobias
Gehrig. That covers the code and the art alike: the animations, the pictures, the icons and the sounds.

Two of its files, `shared/screen.ts` and `shared/settings.ts`, come from the `focus-timer` example of the
[BUSY Bar Emulator](https://github.com/busy-app/busybar-emulator), Copyright (C) 2026 Flipper FZCO, which is
under the GNU General Public License, version 2 or later.
