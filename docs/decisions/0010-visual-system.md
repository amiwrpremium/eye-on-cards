# 10. A visual system: type scale, 8-point grid, layered glass and ambient light

- Status: accepted
- Date: 2026-12-28

## Context

The screens had grown one size at a time: 13 font sizes from 11 to 57 px, spacing on 4-point
steps with 2, 6, 10, 12, 14 and 20 px in places, and tiles of equal weight competing with the one
button that mattered. Each screen read in no clear order, and new screens had no rules to follow.

## Decision

- **Type scale:** eight sizes, each a pair of tokens in `src/styles/tokens.css`: caption 12/16,
  label 14/20, body 16/24, heading 20/28, title 24/32, number 32/40, headline 40/48 and display
  64/64. Every line height is a multiple of 4. The font stays Roboto.
- **8-point grid:** all spacing is a multiple of 8 (`--space-2`, `--space-4`, `--space-6`,
  `--space-8`), with the 4 px half step only for an icon beside its words or tight lines of text.
  Component heights follow: chips 32, icon buttons 48, buttons 56, answers 72.
- **Visual hierarchy:** one solid, lit button per screen for the main action; everything else is
  glass, a quiet link or text. Home reads hero, Start round, round rules with their best score on
  one panel, then How to play. Results leads with the score.
- **The stage:** a band of light across the top that scrolls with the page, which makes Home's
  hero full bleed, and fixed lights in two colors taken from the cards (indigo from the back, rose
  from the hearts) plus a spotlight. The lights stay by the column on wide screens.
- **Layered glass:** four layers, each a step closer: the stage, glass panels (blurred, with a
  thin edge and a highlight), raised glass for secondary buttons and chips, and solid cards and
  main buttons. Raised glass has no blur of its own: it sits on panels or the stage, and a second
  blur costs a phone work for no visible change.
- **Plain fallback:** when the system asks for less transparency or more contrast, glass turns
  solid and the lights go out.
- Text colors are chosen against the stage itself, not the glass, so they pass 4.5:1 where blur
  is missing, as in Safari before version 18.

## Consequences

- New screens take sizes, spacing and surfaces from the tokens instead of inventing them.
- The CSS budget rose from 6 to 7 kB for the lights and glass.
- Blur and fixed lights are more work for the browser than flat colors; panels are the only
  blurred surfaces, and a short screen keeps the same layout with smaller pieces.
