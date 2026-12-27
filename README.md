# Pixel Compliment Engine

An offline pixel-style compliment machine. Pick a flavor, enter a handle, and earn a score for every kind message generated.

Open `index.html` directly in a browser. It has no dependencies, network calls, build tools, or API keys. The session score is intentionally ephemeral.

## Features

Choose one of four hand-written **power-up flavors**.

- `CREATIVE CRAFT` — the craft bank, for makers and tinkerers
- `BOLD MOVES` — the brave bank, for courage under boss music
- `KIND ENERGY` — the kind bank, for the party's healer
- `CHAOTIC GOOD` — the chaos bank, for the delightful wildcard

**Scoring** — each generated compliment shows its own roll of 50–99 points. The same compliment cannot appear twice in a row. The session score adds them up and the bar tracks each 1,000-point goal. An exact hit fills the bar. Extra points roll into the next goal, so a score of 1,042 gives one goal and 42 points toward the next. `COMBO` counts how many compliments you have generated this session.

The **rarity tier** comes from the points earned by that single compliment.

| Points | Tier |
| --- | --- |
| 50-65 | NICE |
| 66-85 | RARE |
| 86-99 | ULTRA RARE |

`MAXIMUM NICE ACHIEVED` is the best single compliment rolled this session, so it only moves when you beat your own high roll.

**SHOW BEST** recalls the highest-scoring compliment when it differs from the latest roll. Ties keep the first record. Press **SHOW LATEST** to return. You can copy either one. Viewing a previous compliment does not change your score, combo, handle or flavor.

**Reset score** clears both compliments, score, combo, goals and best roll. Your handle and flavor stay ready for the next session.

## Manual check

1. Enter a handle and press GENERATE PRAISE. The compliment appears, the score grows, `COMBO` increments, and the rarity tier matches the table above.
2. Press COPY. The label flips to `COPIED!` and back to `COPY`.
3. If the browser blocks clipboard access, the label reads `SELECT TEXT` for a moment and the compliment is selected for you to copy by hand. Pressing COPY again retries.

## Tests

Run the Node suite for the templates, rarity thresholds and progress from 0 through 20,000 points. Linux GitHub Actions also runs the real page in Chrome. Set `CHROME_BIN` to a Chrome or Chromium executable to include those tests locally.

```
npm test
```

## License

MIT. See `LICENSE`.
