# Generals of Centaurus

[![A battle in front of a ringed gas giant: five ships of the Concord against a purple Foundry fleet](docs/battle.webp)](https://generals-of-centaurus.app)

A single-player starship strategy game for the browser. Pick a side, explore the
galaxy, run missions, fit out a small flotilla and fight in 3D.

**[Play it now at generals-of-centaurus.app](https://generals-of-centaurus.app)**: free, in English and German, on a computer
or a phone, with no account and nothing to install.

| Plan your way across the galaxy | Bring your fleet along |
| --- | --- |
| ![The star chart with a planned route through several systems](docs/star-chart.webp) | ![The fleet in front of a gas giant with rings](docs/fleet-gas-giant.webp) |

**Read on:** [The game](#sides-and-endings) · [How it is built](#how-it-is-built) · [Run it](#run-it) ·
[Publishing](#publishing) · [Tests](#tests) · [Contributing](#contributing) · [Licence](#licence)

## Sides and endings

| Side | Crew | How to win |
| --- | --- | --- |
| Concord (humans) | Hired at starbases | Break the dreadnought |
| Iskari (living ships) | Grows over time | Bring the seed ship alive to The Cradle |
| Foundry (machines) | Assimilated from enemies | Assimilate 50 crew, then beat the coalition |

## Bases

Clear a raider den or outpost, or take a belt, a colony or a resolved anomaly from
the raiders, and claim it with research data. Three bases at most. Mining bases make
hulls and repairs cheaper, research bases have an extra module slot, colonies give
crew, fortresses quieten the neighbourhood. Attacks are announced days ahead. A base
nobody defends goes dark until you take it back. The later research steps need a
laboratory at a base of your own.

The big hulls are opened by conquest (`BAL.base.ladder`): the first place you turn into
a base allows Heavy Hulls, the second Fleet Link, the third Siege Lances and Carrier
Decks. A base you lose later still counts.

Raider stations are captured, not blown up. When the core gives up, the station is yours with every module
your ships spared, and they only shoot at modules on your order (`spare()`). Keep it as a base or scrap it for credits.
Its core burns until the battle is won (`burn3()`, picture only); the modules stay whole.
No two places are alike: `planOf()` gives each den and many outposts a plan (twin stations, hollow rock, minefield,
warships in the dock) or a twist (reinforcements, solar storm, treasure ship), always the same for a place. Before the
attack you can hire raiders for credits or half the pay. The numbers are in `BAL.base`.

Every attack on a base of yours brings one surprise (`RAIDS`), named days ahead and never the same twice in a row: a second
wave, ships from behind the station, a fire ship, sabotage, a solar storm, or a merchant in the dock who pays if they survive.
`raiders()` marks the attackers, and raiders can be hired for credits here too.

Stations are real targets in battle: a core, a shield generator and modules that can
be shot off. Their layout is the table `STL`, their numbers are `BAL.base`, and
`crownPart()` draws the parts from `models/s_*.json`; `stationPart()` shows simple shapes until those files are loaded.

## How it is built

The whole game runs in the player's browser. A small Cloudflare Worker hands out the files and keeps the leaderboard and the totals.

![What runs where: the browser draws the star chart, battles and panels from index.html, Cloudflare serves the files and asks the D1 database](docs/stack.webp)

The battle rules know nothing about pictures. They stand between `//#SIM` and `//#ENDSIM` in `index.html`, so the
battle, the win forecast, the simulator and the balance tests all use the same code.

![One set of battle rules, used four times: battle, win forecast, simulator and balance tests](docs/rules.webp)

No ship is drawn by hand: scripts describe the parts. See [Change a ship](#change-a-ship).

![Seven lines of the interceptor's script and the part each one makes, the finished mesh, and the ship in the game](docs/ships.webp)

It is made with Claude: Martin has the ideas and decides, Claude writes the code, each task in a thread and a branch of its own.

![The software factory: from idea to threads, drawings, tests and decision, with the pull requests of 24 to 27 December 2026](docs/factory.webp)

## Planets, suns and sky

No picture files: the graphics card paints each surface once from noise (`PSURF`, `PCLD`,
`PSKY`, `PPUF`) and reuses it. What a planet looks like follows from its type and its
seed `p.sd` (`kindOf()`, `ringK()`, `moonsOf()`, `twinSun()`), so it is never saved.
Looks are the table `PKIND`; `SKYL` holds where the light comes from. `paintW()` picks
the size (2048 dots, 1024 on phones, 512 on slow machines), `paintStep()` paints the big version in
strips, `picSweep()` frees what no longer shows.

Keep shaders small for Windows: browsers there copy out every function call and every loop
with a fixed count before they translate a shader, and a large one freezes the whole browser
(the first planet shader took over two minutes in Microsoft's compiler). So loops run to
`7*U1` (see `LOOP1`), each surface is a shader of its own (`K`), painters are kept, and
`paintStep()` starts at most one new shader per frame. Check with `tests/shaders.js`.

## Simulator and campaigns

Menu, Battle simulator: any ships, sides and upgrades against any others (`SIM`). The
button Rehearse, before a real fight, plays it with copies; enemy upgrades stay hidden.
Both run as `startBattle` with `ctx.sim` and never write to the campaign `G`.

Menu, Campaigns: three campaigns side by side in the browser, each saves itself, with
export and import as a file. `readSave()` takes all markup out of an imported file.

## Battle statistics

`hurt()` books every hit through `credit()` into `u.sc`: damage by module, taken by shield
and hull, dodged, shot down, decoyed. `rptHtml()` shows both fleets in one
scale, one line per ship that unfolds its guns and defences: behind the button Battle report after a real battle, at once in the simulator. `keepRec()` adds real battles, never simulated ones, to `s.rec` on the ship: kills,
assists and the last five loadouts, shown under Record in the ship's page. Damage per gun
needs the module: pass it as the last arguments of a new `hurt()` call.

## Specials

Every ship has one special per battle. `SP` lists them by class, `SPF` holds those that only
one side has; always ask `spOf(u)`. The numbers sit in `BAL.sk`.

| Class | Iskari | Foundry |
|---|---|---|
| Science Vessel | Repair Wave | Salvage Weld: welds hull, more for every wreck in reach. Its small repair mends hull too |
| Command Cruiser | EMP Burst | Override: an enemy ship fights for you for 8 seconds and fires twice as fast, yours fights for the enemy for 4 |
| Destroyer | Bulwark | Dig In: stands still, takes less damage, draws fire, all guns fire all round |
| Siege Lancer | Chain Beam: jumps to up to four ships | Nova Shot |
| Carrier | Final Dive: its fighters dive into the target | Scramble |

Raiders fly with the shared ones. A ship that is taken over changes `u.side` for that time and
keeps its home in `u.hs`: use `homeOf(u)` for anything that counts ships.
`node tests/skills.js 3cmd` compares a special with the shared one it replaces and with none.

## Captains

Three captains at most, one per ship, moved between ships at any dock. They are never
bought: raider dens hold one prisoner, some outposts and raider stations do too, and a
starbase offers a rescue contract now and then. If their ship is lost they are wounded
for some days, not dead.

| Captain | Gives | Costs |
|---|---|---|
| Ace | Fly-by and engine burn recharge faster | Weaker shield |
| Gunner | Aims at guns, shields or engines | Steady course first, easier to hit while aiming |
| Engineer | Mends one broken system at a time in a few seconds | The reactor stays on Even |
| Raider | The special works twice | Each use tears off hull |
| Warden | Enemies shoot at this ship, not at its neighbours | Slower |

A general comes aboard with the command ship (Lodestar or Command Cruiser), takes no
captain's place, and gives the whole fleet one order per battle, chosen before it starts:

- Attack, "Breach": when an enemy shield breaks, the fleet turns its guns on that ship and does 30% more damage to it for 6 seconds, once per enemy. Your own shields recharge at half speed.
- Defence, "Reactor overload": once per ship, a deadly hit or a fast loss of hull does not kill, and half the shield jumps back (at least a fifth of the hull, for the Foundry's thin shields). That ship cannot fire for 5 seconds and its shield never recharges again.
- Manoeuvre, "On their tail": a ship that hits an enemy from behind does 35% more damage for 6 seconds, again after 14. Engine burn and fly-by are ready again twice as fast.

Each side's general is better at one of them. The order ends when the command ship is lost.
Numbers are `BAL.gen`, `s.gen` on the command ship is the order.

Captains' numbers are `BAL.cap`, texts and suitable ships are `CPT`, `s.cpt` on a ship is its captain.

## German and English

Menu, Deutsch / English. The first visit follows the browser's language. The English texts stand in
`index.html`, the German ones in `lang/de.js`, which only loads for German.

A new text goes through `$t('…')` or `` $t`… ${x} …` `` and gets a line in `lang/de.js`: left the English
text with `{0}`, `{1}` for its `${}` parts, right the German one. Keep whole sentences together. Texts in
the `SIM` tables only need the line. `node tests/language.js` lists what is missing.

## Run it

The game needs a web server, because it loads the ship models as files:

    npm start        # then open http://localhost:8765

Everything it needs is in this repository, nothing is loaded from other sites.
Progress is saved in the browser, under names that still start with `lodestar`:
renaming them would lose everybody's campaigns.

## What is where

- `index.html`: the whole game (markup, styles, script)
- `lang/de.js`: the German texts
- `models/`: ship models the game loads (glTF as JSON)
- `lib/`: three.js r128 and the font Outfit, each with its licence
- `sounds/`: the effects pack, how it is mixed, and where every recording comes from
- `ships/foundry/`: the Foundry fleet (prefix `f_`), generated with Python and numpy:
  `python3 ships/foundry/fleet.py models`
- `ships/stations.py`: the stations in the Crown style (prefix `s_`), one file per part: `python3 ships/stations.py models`
- `ships/starbases.py`: the starbases you dock at, two for each side and a free port: `python3 ships/starbases.py models`
- `ships/raiders.py`: the Raider fleet, night hunters (prefix `r_`): `python3 ships/raiders.py models`
- `ships/`: Sculta sources for those models. Prefix `p_` Concord, `r_` Raiders,
  `i_` Iskari, `f_` Foundry
- `tests/`: checks and autopilot balance runs
- `docs/`: the pictures in this README, not published with the game

## Change a ship

The Iskari destroyer and frigate are the exception (needs numpy): `cd ships && python3 i_dst.py`
and `python3 ships/i_frg.py models/i_frg.json`. All other Iskari ships: `python3 ships/iskari.py models/`.
All others come from Sculta:

With [Sculta](https://github.com/wrong-nebula/sculta) installed in some folder:

    SCULTA_DIR=/path/to/that/folder ships/build.sh p_int.s
    cd ships && node tojson.js f_int

## Publishing

A Cloudflare Worker called `generals-of-centaurus` serves the game at
https://generals-of-centaurus.app. Cloudflare watches this repository and publishes `main`
after every merge; other branches get a preview address of their own.

![From a merge to the live game: a branch gets a preview, a merge into main is published by Cloudflare](docs/publishing.webp)

- `wrangler.jsonc`: name, address and settings. The name has to match the Worker at Cloudflare.
- `.assetsignore`: the files that are published. It leaves everything out except what it
  lists, so a new folder the game loads from has to be added there.
- `preview.jpg`: the picture that Reddit, WhatsApp and others show for a link to the game. The tags for it are at the top of
  `index.html`. After changing the picture, give it a new file name: these sites keep the old one for a while.
- `icons/`, `favicon.ico`, `manifest.webmanifest`: the game's icon for browser tabs, bookmarks and home screens. Change the
  drawing in `icons/build.js`, then run `node icons/build.js`.

Try it as Cloudflare serves it: `npx wrangler dev`. See what would be published, without
publishing: `npx wrangler deploy --dry-run`.

Campaigns are saved in the browser per address, so a change of address leaves them behind.

### Leaderboard

![What the game sends for the leaderboard and the totals, what the Worker checks, and what the database keeps](docs/data.webp)

Menu, Leaderboard, and after a win: the fastest campaigns of each side, by the day in the game. Entering a
nickname is voluntary. `worker/index.js` answers under `/api/` and keeps everything in the D1 database
`leaderboard` (`migrations/`). Without it, for example at another address, the game plays on and says so.

A campaign gets a secret id from the server once its first days have passed, and reports its day every ten days and at
the goal (`lbSee()`), together with what it owns (`lbBooks()`): credits and ships by value, ships, bases, crew, research, assimilated crew. A result counts if the campaign has been known for 15 minutes, was never seen on a later day, and
took at least 30 days (`RULES`), and never owned more than `worker/books.js` allows, about three times what the bot ever had. Run
`node tests/books.js` after changing what the game pays: it plays campaigns and shows how close they come to the limits.

An exported file carries a seal, a signature by the server over the file's text (`/api/seal`, key in the table `seal_key`).
An edited file loses its seal and no longer counts. Neither does a file without a seal, for
example one exported offline.

That stops edited files and big jumps, not small changes in the browser's storage, nor somebody who writes a program to
imitate a whole campaign: the game runs in the player's browser, so nothing there can be secret. The server signs
whatever file a browser says it has just exported.

A campaign refused by mistake: `SELECT n, day, bad, books FROM runs WHERE bad IS NOT NULL;` shows why, and
`UPDATE runs SET bad = NULL, books = NULL WHERE n = 123;` lets it count again. If the value is honest, raise its limit in `BOOKS`.

Campaigns without an entry are deleted a year after their first report, every night (`forget()`, `RULES.keep`). The privacy notice says so.

Take a rude name off, at Cloudflare under D1, `leaderboard`, Console (the number comes from the first line):

    SELECT n, side, win, name FROM runs WHERE name IS NOT NULL ORDER BY at DESC;
    UPDATE runs SET name = NULL, win = NULL, at = NULL WHERE n = 123;

Try it: `npx wrangler d1 migrations apply leaderboard --local`, then `npx wrangler dev`. A new migration has to be
applied by hand with `--remote` before the merge that needs it.

### Totals over all players

https://generals-of-centaurus.app/stats shows enemy ships destroyed, own ships lost, hours, battles and players, with a
text ready to post. `?from=2027-01-01&to=2027-01-07` picks days. Nothing links to the page, but anybody with the address can open it.

The game sends what was played (`TOLD` in `index.html`) after the first minute, then every ten minutes and when its window is
hidden. Only real battles count, not the simulator or the practice battle, and time only while somebody is playing.
`worker/stats.js` adds it up per day. Fighters and parts of stations are no ships, towed ships are not lost.

Players are counted without storing anything in their browser: address and browser type are hashed with a salt that is made
anew each day, and the first report of a day deletes the old ones. So somebody who plays on three days counts three
times, and the page gives a range. Browsers that ask not to be tracked send nothing. The leaderboard page tells players all this.

Reports can be made up. The limits in `MAX` keep that small, and a day that looks wrong can be deleted at Cloudflare:
`DELETE FROM stat_day WHERE day = '2027-01-03'`.

### Impressum and privacy notice

`impressum.html` and `privacy.html` (look: `legal.css`) are plain pages in German and English that work without the
game. The menu, the side pick screen, About the game, the leaderboard and `/stats` link to them. `privacy.html` describes what the game and the
server do. When something new is stored or sent, change it there too, in both languages.

## Tests

    npm install && npx playwright install chromium
    npm run check    # script syntax, ship slots and power
    npm start        # in a second terminal
    npm test         # plays all three endings
    npm run test:bot # random clicking
    node tests/bases.js        # claim, defend, lose and retake bases (add `phone` for a small screen)
    node tests/stations-ui.js  # raider stations: briefing, every plan and twist, capture, scrap or keep (add `phone`, and `de` for German)
    node tests/defence-ui.js   # every surprise when your base is attacked (add `phone`, and `de` for German)
    node tests/captains-ui.js  # rescue, assign, fight with and lose captains (add `phone`)
    node tests/totals.js       # totals over all players: what the game reports and the server counts (needs no `npm start`)
    node tests/leaderboard.js  # the score service and its page in the game (add `phone`, and `de` for German)
    node tests/legal.js        # Impressum and privacy notice: complete, published, linked (add `phone`)
    node tests/books.js        # how close honest campaigns come to the leaderboard's limits
    node tests/chart.js        # a selected star glides to the middle of the chart (add `phone`)
    node tests/route.js        # flying inside a system: a smooth line around the sun (add `phone`)
    node tests/contracts.js    # every contract list shows all it pays (add `phone`, and `de` for German)
    node tests/captains.js all 0 # what each captain is worth on each ship, on autopilot
    node tests/starbases.js    # who has which starbase, and a picture of each (add `phone` for a small screen)
    node tests/orders.js all   # sample battles: the general's three orders against each other and none
    node tests/rest.js         # the resting fleet: no ship touches another or the station (add `phone`)
    node tests/controls.js     # battle controls: always in reach, sound panel, order circle (add `phone 390 844`)
    node tests/tutorial.js     # plays the tutorial on a desktop and a phone screen, and skips it
    node tests/settings.js     # range and reactor settings stay with their ship
    node tests/balance.js      # win rate, losses, length and enemies per campaign stage
    node tests/stations.js     # win rate against every kind of raider station (HIRE=1 with hired raiders)
    node tests/defence.js      # win rate for every surprise when your base is attacked (HIRE=1 with hired raiders)
    node tests/manoeuvres.js   # do Get behind and Fly-by pay, against no orders at all?
    node tests/broadside.js    # do the long ships fight better side-on than bow on?
    node tests/simulator.js    # simulator, rehearsal and campaign slots leave the campaign alone (add `phone`)
    node tests/stats.js        # statistics after a battle and ship records: do the sums agree? (add `phone`)
    node tests/loading.js      # what shows while ship models load, and when a file is missing (add `phone`)
    node tests/language.js     # plays through the German version: missing texts, too long texts, switching (add `phone`)
    node tests/shaders.js      # shaders stay small enough for Windows, one new painter per frame (add `list`)
    node tests/planets.js      # paints every kind of planet, sun and sky, with pictures (add `phone`)
    node tests/glare.js        # turn the camera all the way round beside planets: no direction may fill the screen with light
    node tests/speed.js        # draw commands per frame, and do old ship models leave the graphics card?
    node tests/upgrades.js 2   # is every ship upgrade worth the same? (2 = levels)
    node tests/campaign.js 0 3 # whole campaigns with a simple bot (0 Concord, 2 Iskari, 3 Foundry). Ends with a money book: income, spending and what held the next ship back
    node tests/forecast.js     # is the win forecast honest?

All balance numbers sit in one table, `BAL`, near the top of the script in `index.html`.
Prices: bare hulls are `cost` in `CL`, guns and gear are `cr` in `MD` times `BAL.gear`.

## Contributing

Bugs and ideas: [fill in a form](https://github.com/Krockema/generals-of-centaurus/issues/new/choose).
Code: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

© 2026 Martin Krockert and contributors. The code, ship models and texts are licensed under the
[GNU Affero General Public License, version 3](LICENSE) (`AGPL-3.0-only`), without any warranty.
You may play, copy, change and share the game, also for money. If you pass it on, or let
others play a changed version on a website, you must offer them the source code under the same licence.

**The name is not included.** As section 7(e) of the licence allows, it grants no rights to the name
"Generals of Centaurus". Please publish a changed version under another name, and with your own
donation link, Impressum and privacy notice.

The recordings in `sounds/` are public domain or CC0 (see `sounds/CREDITS.md`).
three.js (MIT) and the font Outfit (SIL Open Font License) are in `lib/` and keep
their own licences. The game shows all this under Menu, About the game.
