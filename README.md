# Eclipse Flip — 24 two-faced cards, 5 rivals, 12 feats

![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)
![rank](https://make.fun/badge/best-card-game-20261218-0000/guplo-id/eclipse-flip-duel/rank.svg)
![reward](https://make.fun/badge/best-card-game-20261218-0000/guplo-id/eclipse-flip-duel/reward.svg)

Entry for the [make.fun best card game bounty](https://make.fun/bounty/best-card-game-20261218-0000).

**Every card has a Day face and a Night face. Flip the eclipse — every power swaps.**

- 🃏 **24 two-faced cards** in 5 suits told apart by colour *and* shape (▲ Ember, ● Tide, ✦ Thorn, ◆ Void, ■ Gilt), each with cost, attack, health and a keyword per face: GUARD, SWIFT, VENOM, MEND, DRAW, BLAST, SHIELD, ECHO.
- 🌑 **One named mechanism**: once per turn you may flip the whole table from Day to Night or back. Time it so your board grows while theirs shrinks — a wounded card can even die when its frailer face turns up.
- 👁 **Readable rival intent**: lethal warnings, planned flips and heavy plays are telegraphed so you can counter with guards, shields and flip timing.
- 🔮 **Flip forecast**: hovering FLIP previews the other face on every card, and the forecast panel shows both boards' attack before/after, who falls to a frailer face, and a GOOD FLIP / HOLD verdict — every flip is a calculated decision.
- ⚔️ **5-rival ladder** from Pippa the Lamplighter to Selene, Eclipse Queen, with 15 ladder stars and 12 feats to chase, saved between visits.
- 🔊 Synthesized sound, card flip/deal animations, damage popups and spark bursts — no assets, no network, plain static files.

## Play

Open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts        # http://localhost:8080
```

Click a card, then a glowing slot. Click a green-ringed attacker, then its target.
Keys: `1–7` pick a card, `F` flip the eclipse, `E` end turn, `Esc` deselect.
First hero to 0 ♥ falls.

`?test=auto` runs the built-in autopilot playtest (20 full duels).
`?shot=cover|title|win|loss` stages the screenshot states through the real rules.

## Structure

- `game/src/cards.js` — the 24 cards, 5 rivals, 12 feats
- `game/src/state.js` — match state, seeded shuffle, drawing
- `game/src/rules.js` — play, attack, flip, keywords, death
- `game/src/ai.js` — rival brain and its telegraphed intent
- `game/src/render.js` — table, cards, HUD, side panels
- `game/src/effects.js` / `game/src/audio.js` — juice and synthesized sound
- `game/src/main.js` — screens, input, turn flow
- `main.ts` — hands `game/` + `screenshots/` to the grader and writes the dossier

MIT licensed. Original idea, names, art direction and sounds.
