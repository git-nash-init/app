# MileSnap design system: The open road

One continuous road, from golden daylight into night. The website drives down it; the app
uses the same paint, signs and scenery.

The palette and shape rules start from the **Renault** design file in the
[awesome-design-md](https://github.com/VoltAgent/awesome-design-md) collection
(`design-md/renault/DESIGN.md`, MIT licence, copyright (c) 2026 VoltAgent). MileSnap takes
the design language only. Its name, mark, wording and artwork are its own, and it uses no
Renault logos, fonts or imagery.

App tokens live in [`src/ui/theme.ts`](src/ui/theme.ts), website tokens in
[`site-src/src/styles.css`](site-src/src/styles.css). Screens never use raw colour values.

## Colour

| Role | Day | Night | Used for |
|---|---|---|---|
| Road paint | `#FFED00` | `#FFED00` | The one main action on a screen, and whatever is selected. Always black text. |
| Asphalt | `#111111` | `#262624` | Dark panels, tab bar |
| Canvas | `#FFFFFF` | `#0F0F0E` | Page background |
| Surface | `#F4F4F1` | `#1C1C1A` | Cards and grouped rows |
| Guide-sign green | `#0B7A3B` | `#0B7A3B` | Money saved, confirmations. White text. |
| Amber | `#F5A623` | `#F5A623` | Sun, scenery, highlights |
| Brick red | `#B3261E` | `#FF9A8C` | Errors and delete |

- **No blue, indigo, violet or purple**, in tokens, artwork or reports.
- Yellow is never used for text on white; it has almost no contrast there.
- `src/__tests__/theme.test.ts` checks both rules: contrast of every text pairing in both
  themes, and the hue of every colour in the tokens, the PDF report and the illustrations.

## Type

**Overpass**, a free typeface (SIL Open Font License) drawn from US highway-sign lettering.
Headlines are Black weight and tightly set; body text is Regular. On Android the weight
comes from the font file, so styles never set `fontWeight`.

## Shape and surface

- Corners are square or 2 px. Only road signs are rounded (10 px), because real ones are.
- Solid blocks of colour. No blur, no gradients, no soft shadows. Besides the look, this is
  what keeps scrolling cheap on older phones.
- Touch targets are at least 48 dp.

## Recurring parts

| Part | App | Website |
|---|---|---|
| Road scene | `RoadHero`: the car moves along with the month's distance | The 3D road |
| Odometer | `Odometer`: digits roll when a value changes | The counter at the bottom of the page |
| Road sign | `Sign`: deduction on a trip, saved confirmation | Rate calculator, gantry |
| Yearly chart | `YearChart`: thin green bars for this year, grey for last, one month's values in words, and a table view | None |
| Illustrations | `Art` | Reduced-motion and no-WebGL version, privacy, 404 |

## Illustrations

[`scripts/illustrations.mjs`](scripts/illustrations.mjs) draws every scene as SVG from
shared parts (car, trees, hills, receipts) and writes `assets/illustrations/` plus
`src/art/generated.ts` for the app. Edit the script, never the output:

```bash
npm run art
```

## Motion

- App: Reanimated only. Numbers roll, the car drives, a sign drops in when something is
  saved, with a haptic tick. Everything stands still when the phone asks for reduced motion.
- Website: three.js draws the road and GSAP ties it to native scrolling. Scrolling is never
  taken over. Nothing is drawn while nothing moves, and resolution drops by itself if a
  computer cannot keep up. Reduced motion or no WebGL shows the illustrations instead.

## Flow rules

- Logging a trip, checking a receipt and exporting are each one screen.
- Setup is three pages. Permissions are asked for when a feature first needs them.
- One yellow button per screen.
