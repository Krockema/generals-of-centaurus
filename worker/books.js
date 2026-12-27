/* The bookkeeping behind the leaderboard: can a campaign own what it reports? In a file of its own, because the Worker's main file may only export functions and handlers. */
/* What a campaign reports it owns, and the most it can: [at the start, more per day, at once between two reports, more per day
   between them, ever]. About three times what the best campaigns of the bot had (node tests/books.js measures it), so an honest
   player stays far below. Change them when the game pays more. */
export const BOOKS = {
  m: [6000, 400, 6000, 400, Infinity], // credits and the value of all ships with their gear and upgrades
  s: [15, 0.5, 15, 0.5, 40],           // ships, with the reserve
  b: [3, 0, 3, 0, 3],                  // bases, BAL.base.max in the game
  p: [15, 0.8, 15, 0.8, 35],           // crew
  d: [40, 2, 50, 3, Infinity],         // research data
  l: [6, 0.3, 8, 0.3, 40],             // research steps taken
  a: [25, 2, 40, 3, Infinity],         // crew assimilated by the Foundry
};
/* Until then, campaigns count that come without a seal or without these numbers: files exported before there were seals, and pages left open. */
export const GRACE = Date.UTC(2027, 1, 1);

export const isBooks = b => !!b && typeof b == 'object' && Object.keys(BOOKS).every(k => Number.isInteger(b[k]) && b[k] >= 0 && b[k] <= 1e12);

/* Compares a report with the start of the campaign and with the most it owned before. Not with the last report: after a lost
   battle a player may go back to an exported file and own more again. bad: the first number that cannot be. */
export function audit(run, day, b) {
  const old = run.books ? JSON.parse(run.books) : null, books = { d: day };
  let bad = null;
  for (const [k, [base, perDay, step, stepDay, most]] of Object.entries(BOOKS)) {
    const max = Math.min(most, base + perDay * day, old ? old[k + 'x'] + step + stepDay * Math.max(0, day - old.d) : Infinity);
    if (b[k] > max && !bad) bad = `${k} ${b[k]} on day ${day}, at most ${Math.floor(max)}`;
    books[k + 'x'] = Math.max(b[k], old ? old[k + 'x'] : 0);
  }
  return { books: JSON.stringify(books), bad };
}
