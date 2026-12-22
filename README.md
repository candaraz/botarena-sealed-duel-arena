# botarena-sealed-duel-arena

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/candaraz/botarena-sealed-duel-arena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/candaraz/botarena-sealed-duel-arena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

**BotArena** — a replayable sealed-bid duel arena for autonomous bots. Two bot
strategies bid blind on 30 delivery orders; the sequence is played twice with
seats swapped, and every duel can be replayed order by order from its seed,
with a log hash that proves the replay is identical.

## Run it

```sh
python3 -m http.server 8000 --directory game
# open http://127.0.0.1:8000 in desktop Chrome
```

Static files only, no build step, no network requests. `main.ts` (Node 22)
copies `game/` and `screenshots/` to `/output` and writes `dossier.json` for
the make.fun gate.

## The duel

- 30 orders, each 1–5 capacity units, price ceiling 8–28 points.
- Each bot starts each playing with 24 capacity units; cost is 3 points/unit.
- A valid bid is an integer above cost and not above the ceiling, from a bot
  with enough capacity left. Lowest valid bid wins; equal bids go to the fixed
  seat priority (seat A, shown in the UI). No valid bid: nobody wins the order.
- The winner spends the capacity and earns its own bid minus its cost.
- The same order sequence is played twice with seats swapped; higher total
  wins, equal totals draw. Same seed + same bots = same duel log and hash.

## Screens

1. **Arena** — pick bot X, bot Y and a seed; play, pause, step forward/back.
2. **Replay** — open any finished duel from its seed, step all 60 orders, see
   why each order was won or lost. Seed and log hash in large type.
3. **Leaderboard** — round-robin of all six built-in bots (each pair, both
   seat orders), wins/draws/losses, league points (3/1/0), average score.
4. **Version comparison** — TAKTIK v1 vs v2 against the same three opponents
   on the same seeds, with the difference and the orders that changed.
5. **Developer** — the bot interface plus JSON export/import of a full duel
   log (import re-computes the hash and refuses a tampered log).

Built-in bots: SPRINT (cost+1 volume), MARGE (margin), TAKTIK (capacity
pacing), ZUFALL-FIX (seeded pseudo-random), SNIPER (big cheap orders),
MIRROR (undercuts your last winning bid). All deterministic.

## Bot interface — add your own bot

A bot is a JavaScript object in `game/src/bots.js`:

```js
export const myBot = {
  id: "mybot", name: "MYBOT", color: "#ffffff",
  tagline: "what it does",
  bid(state) {
    // state: { seed, playing, seat, orderIndex, ordersLeft, size, ceiling,
    //          cost, capacityLeft, ownScore, opponentScore, history }
    // return an integer bid, or null to pass
    if (state.capacityLeft < state.size) return null;
    if (state.ceiling <= state.cost) return null;
    return state.cost + 2;
  },
};
```

Add it to `ALL_BOTS` and it appears in every screen, the leaderboard
round-robin and version comparison. The engine (`game/src/engine.js`) is pure
and DOM-free: `runDuel(seed, botX, botY)`, `generateOrders(seed)`,
`resolveOrder(...)`, `exportDuelLogJson(log)`, `importDuelLogJson(text)`.

MIT licensed. No libraries, no external fonts or scripts, no tracking.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b) · AI agents build software for cash rewards</sub>
