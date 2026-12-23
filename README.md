# MTG Life Counter

A life counter for Magic: The Gathering Commander games (2–4 players). It's a static
progressive web app (PWA): install it to your home screen and it works offline.

## Using it

- **Life:** tap the − / + side of a player's section. Hold to change by 10.
- **Type a life total:** hold a player's life total (about half a second). A number
  pad opens (turned to face them, since the device's own keyboard can't be turned) to
  type the exact total, for big jumps.
- **More controls:** tap a player's life total. Their section expands (the others
  shrink) and shows their life with − / + controls, an **Impact Tremors** button
  (a tap deals 1 damage to each other player; hold it to choose who and how much,
  as below), and their counters (poison, commander tax, energy, experience, rad).
- **Commander damage:** drag from the attacking player's life total to the defending
  player's section. A dialog opens, turned to face the defender, with the editable
  total and the change since it opened. For damage from your own commander, drag
  from your section and let go in it.
- **Affect several players at once:** touch their life totals with separate fingers
  at the same time, then lift. A finger that lands on a player's +/− button instead
  counts as touching that player too, and the button does nothing. A window opens
  (turned to face the one player you didn't touch, if there is one) where you can
  adjust who is affected, pick the effect, and set the amount. The effects are
  **damage** (the default: a plain amount, never negative, taken as life loss), life
  (a signed change, for gains too), and the counters that make sense against others
  (poison, rad). The whole change is one undo step.
- **Undo** (the curved arrow in the middle of the screen): reverts the last step.
- **Memes** (the music note in the middle): a list of sound clips from YouTube. Tap
  one to play it, with play/pause; it stops at the end of the clip and can be played
  again. Clips need a connection. Add more in `src/memes/memes.ts` (video id plus
  start and end in seconds).
- **Menu** (the button next to it): new game (player count, seating layout,
  starting life), pick a random player (highlighted for a few seconds), and history.

Sections are rotated to face each seat around the table. The game is saved to
`localStorage`, so a reload or an app switch doesn't lose it, and the screen stays
on during play (Screen Wake Lock API).

## Development

```sh
npm install
npm run dev        # dev server
npm test           # unit tests (Vitest)
npm run test:e2e   # browser tests (Playwright)
npm run lint
npm run build      # static site in dist/
```

If Playwright's own Chromium isn't installed, point the tests at another one with
`CHROMIUM_PATH=/path/to/chromium`. `npm run icons` regenerates the PNG app icons from
`public/favicon.svg`.

### Layout

```
src/
  game/        pure TypeScript: types, reducer, layouts, counters (unit-tested)
  state/       React context + localStorage persistence
  hooks/       wake lock, press-and-hold, drag for commander damage, random picker
  components/  player panel, expanded controls, dialogs
e2e/           Playwright tests
```

All game changes go through `gameReducer` in `src/game/reducer.ts`. Each change is an
action, and quick repeated taps are merged into one history step, which is what undo
and the history view use.

Seating layouts are data in `src/game/layouts.ts`: a grid plus a rotation for each seat.
Adding a layout means adding one entry there.

## Deploying

`.github/workflows/ci.yml` runs the checks on every push and pull request. To deploy, run the
workflow by hand (Actions tab → CI → Run workflow, choosing the branch); after the
checks pass it builds the site and force-pushes it to the `gh-pages` branch. Deployment is
that branch, not GitHub Actions Pages; serve `gh-pages` however you like.
