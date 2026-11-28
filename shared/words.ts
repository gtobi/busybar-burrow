/**
 * Every name and every line of Burrow, in one place. Most of them are the author's, from the documents the game's
 * content and story were written in. The lines of fourteen finds those documents do not have were written here
 * in the same voice: the ant, the beetle, the ladybird, the tulip bulb, the button, the snail, the daffodil bulb,
 * the quartz, the gold nugget, the fern, the iron ore, the amethyst, the emerald and the coal.
 *
 * A name fits the corner of the front display. A line fits the back display's width: 36 letters.
 *
 * Each table is one text: a row to a line, the parts of a row between bars. As lists of lists they would be some
 * two hundred small things, each with a place of its own in a heap that has little room: so they are kept as
 * they are written, and a row is taken out when it is said (`row`).
 */

/** The parts of the row of a table that has so many rows before it. */
export function row(table: string, before: number): string[] {
  let from = 0;
  for (; before > 0; before--) from = table.indexOf("\n", from) + 1;
  const to = table.indexOf("\n", from);
  return table.slice(from, to < 0 ? table.length : to).split("|");
}

/** Every row of a table. For the tests and the previews: the app takes one row at a time. */
export const rows = (table: string): string[][] => table.split("\n").map((line) => line.split("|"));

/** The finds, in the order of VALUES in shared/dig.ts: what each is called, and its line. */
export const FINDS = `Worm|Not treasure. It disagrees.
Acorn|A tree that did not happen.
Button|Four holes. Lost by a shirt.
Coin|Heads on both sides. Lucky.
Key|Opens something. Not here.
Bone|Some dog is still looking.
Shell|Proof that the sea was here.
Fern|A leaf the stone remembered.
Ruby|Red as a stove door.
Gem|Blue all the way through.
Emerald|Green as the lawn up there.
Boot|Left foot. Nobody asks why.
Bottle|The note inside says: found.
Crown|Mole size. Somebody knew.
Beetle|Shiny, and knows it.
Ladybird|Seven spots. Count them.
Ant|Busy. Does not say with what.
Snail|In no hurry. Never has been.
Coal|A forest, pressed flat.
Iron ore|Heavy. A nail, some day.
Quartz|Sand that stayed together.
Nugget|Gold. The river dropped it.
Amethyst|Purple, for no reason at all.
Tulip bulb|A flower that has not begun.
Daffodil|Spring, waiting its turn.
Vase|Empty. It was always empty.
Ring|Engraved G. Gran will want it.
Fish|Swam here when this was water.
Pearl|The shell had been saving it.
Pick|Too big for Gran. Whose, then?
Skull|Somebody large. Long ago.
Sword|Blunt. Good for butter.
Shroom|It glows. Do not eat it.
Geode|A plain rock with a secret.
Prism|Turns a lantern into a rainbow.
Gear|Part of something very big.
Mask|It looks pleased with itself.
Egg|Warm. Do not sit on it.`;

/** The burrow's furniture, in the order of FURNITURE in shared/dig.ts: what each is called, and its line. */
export const PIECES = `Rug|Warm feet. Changes nothing else.
Bed|He sleeps here, not on the floor.
Table|For tea. Two cups, to be safe.
Plant|Grows without sun. Somehow.
Shelf|Books about holes, mostly.
Stove|Keeps a glow through the night.
Chair|Too fine to sit in. For Gran.
Picture|The hill, seen from outside.`;

/** The four things that make the mole better at its work, in the order of UPGRADES: the line of each. */
export const UPGRADE_LINES = `Sharper claws dig faster.
Burns longer, and reaches further.
A fatter wallet holds more coins.
A longer cart leaves less behind.`;

/** A stand's line, in the gallery. */
export const STAND_LINE = "For the best find of its soil.";

/** Gran's notes, in the order the tunnel comes by them: three lines each. */
export const NOTES = `Digby. Gone east to see|what is under the hill.|Mind the house. Gran
Clay. Slow going.|Found a ring and lost it|again. Keep yours.
Sand! A sea was here|once. Hold a shell to|your ear and listen.
Hard rock. Someone dug|here before me and left|a pick. In a hurry.
It glows down here. I|put the lantern out to|look. You should too.
Warm at last. Kettle is|on. Come and sit with|me, Digby. Gran`;

/**
 * What Gran says in the burrow once she is home, one line each time it is opened. The seventh only once the egg
 * is found, the eighth once every kind is: its count is the author's 24 made Burrow's 38.
 */
export const GRAN = `Tea is ready. It always is.
You dig like your grandfather.
That hat suits you. Keep it.
I meant to dig on. Then: kettle.
Sit down. The deep can wait.
Mind the rug.
The egg is not ours. Be kind.
38 of 38? Now you show off.`;
