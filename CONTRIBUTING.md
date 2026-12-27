# Contributing

Bug reports, ideas and code are welcome, in English or German.

- **Bugs and ideas:** [fill in a form](https://github.com/Krockema/generals-of-centaurus/issues/new/choose).
  Look through the [open ones](https://github.com/Krockema/generals-of-centaurus/issues) first. Issues are public, so
  please leave out personal data.
- **Small fixes:** open a pull request straight away.
- **Bigger changes** (new ships, rules, screens): open an idea first, so that you don't build something that doesn't fit.

Martin decides what goes into the game. Not every good idea will.

## Making a change

1. Fork the repository and make a branch from `main`.
2. `npm start` and open http://localhost:8765. The README explains how the game is built and lists the tests.
3. `npm install && npx playwright install chromium`, then `npm run check` and the tests that fit your change.
4. Open a pull request against `main` and fill in the template. One topic per pull request.

After a merge, `main` goes live at https://generals-of-centaurus.app by itself.

## Rules that are easy to miss

- **Texts:** every text the player sees goes through `$t` and gets a German line in `lang/de.js`. If you don't speak
  German, say so in the pull request.
- **Saved campaigns** have to keep working. Don't rename the browser storage keys that start with `lodestar`.
- **Balance:** numbers sit in `BAL`. Show what a change does, for example with `node tests/balance.js` before and after.
- **Outside material:** only what may be used and passed on freely (public domain, CC0, MIT, OFL and the like), with its
  source and licence. Nothing from other games, films or series, also not names.
- **Private by default:** the game loads nothing from other sites. Say so clearly if your change stores or sends something new.

## Licence

The game is under the [AGPL, version 3](LICENSE), and so is everything you contribute. You keep the copyright to
your part. Only send what you made yourself or are allowed to pass on; if you made it at work, your employer may have to
agree.
