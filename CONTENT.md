# Sequence puzzle content rules

Puzzles live in `src/data/puzzles.json`, keyed by date (America/New_York):
`{ prompt, items (shown order), answer (correct order), hint }`, 6 items each.

## Rules for new puzzles (from the 2027 Q2 batch on)

1. **Stable facts only.** Release/founding/birth years, physical and
   geographic constants, record values that don't drift. Avoid per-capita
   stats, "number of X in a country", rankings, prices, and anything that
   changes year to year or varies by source.
2. **Clear margins.** Adjacent items in the answer must be far enough apart
   that any reasonable source agrees on the order (years: at least 2 apart;
   measurements: at least ~10% apart).
3. **Fresh topics.** No prompt subject repeated within 120 days (the
   validator compares subject words, ignoring ordering boilerplate). Prefer
   topics the bank hasn't used at all.
4. **Fun mix.** Rotate pop culture, food, nature, science, history, sports,
   and everyday objects. Seasonal hooks where they fit.
5. **Readable items.** Each item 30 characters or fewer (rows wrap to two
   lines), no em dashes.
6. **Shown order** is a seeded shuffle that is neither the answer nor its
   reverse, never starts with the correct first item, and leaves at most one
   item already in place.
7. **Audit trail.** Each batch keeps its ordering values and notes in
   `content/<batch>.json` so any answer can be re-checked later.
   `scripts/validate-batch.mjs` checks structure, ordering, margins, item
   length, and topic repeats before anything is merged into puzzles.json.

## Never edit a played date

Only add or fix dates in the future. A date someone already played must not
change (see the Mirror stale-save lesson in the hub's notes).
