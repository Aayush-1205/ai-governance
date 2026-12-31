# antislop Delivery Gate, Step 3.5 UI

Checked on 1 January 2027 against a production build and a temporary database schema, since dropped.
The Step 3 version of this report passed R-32 and C-4 although Back/Forward broke dialogs and focus
was lost after a status change. Both are fixed and were retested.

## Block 1: Hard Gate

| Rule | Result | Evidence |
| --- | --- | --- |
| R-02 em dashes | PASS | `npm run verify:ui` scans 65 files in `app/` and `src/` |
| R-03 mobile | PASS | No horizontal overflow on `/`, `/mitigations`, `/systems/new` at 390px or `/` at 820px. Emulated touch at 390px: selects and menu button 44px, status pill, theme buttons and Details 40px |
| R-17 statistics | PASS | Every number on screen is computed from database rows |
| R-18 testimonials | PASS | There are none |
| R-23 assets | PASS | No logo, photo or avatar. Navigation follows the Step 3 spec |
| R-24 nav links | PASS | The three sidebar links resolve to existing routes |
| R-25 contrast | PASS, one exception | 39 token pairs pass in light and dark; lowest text ratio 5.15. The resting input border is below 3:1 by design request; fields also have an inset fill and a label, and the border strengthens on hover and focus |
| R-26 dead controls | PASS | See R-35 |
| R-27 states | PASS | Empty states in code; error screen observed with the database unreachable; missing systems return HTTP 404 |
| R-28 FAQ | PASS | There is none |
| R-32 keyboard | PASS | Status menu driven by Enter; focus stays on the status control, or moves to the result count when the row leaves the filtered list. Escape closes dialogs, focus returns to Edit and Delete |
| R-33 patching | PASS | All features are in source |
| R-34 themes | PASS | Light, Dark and System switch `data-theme` and background; Dark survives reload |
| R-35 click-through | PASS | Build run. Clicked: navigation, mobile menu, theme, search, filters and clear, register validation, edit and save, delete and keep, a full assessment, status changes with a note, without one and final. 10 data checks in the seed script and 18 API and page checks |
| R-36 claims | PASS | No security or compliance claims; the footer states there is no sign-in |
| R-37 direction | PASS | `docs/DESIGN.md` written before the components |
| R-38 fabricated content | PASS | Sample records are labelled as a demo workspace |
| R-39 semantics | PASS | Labelled fields, `lang`, a title per system, landmarks, one visible h1, reduced motion rule |
| R-40 media and performance | PASS | No images or third-party scripts; no performance figures reported |

Not tested: a real phone or tablet, a screen reader, restoring from the browser's back/forward cache
(`pagehide`), the 409 conflict messages, a failed delete and so the reset of its message, the external
documentation link, and two people editing at once (the last save wins).

In the development server one hydration warning appeared once. Its diff was a `fdprocessedid`
attribute, which a form-filling browser extension adds; twelve further page loads were clean.

## Block 2: Purpose

| Rule | Result | Reason or evidence |
| --- | --- | --- |
| R-01 gradients | PASS | None |
| R-04 icons | PASS | Lucide as requested, only beside a label or on a named button |
| R-06 type | PASS | Geist Sans with tabular figures so scores align |
| R-07 background patterns | PASS | None |
| R-08 arrows | PASS | None |
| R-09 badges | PASS | Tags carry real status, stage, risk or framework values |
| R-10 glass | PASS | None |
| R-12 shadows | PASS | Dialogs, open menus and the active theme segment only |
| R-13 glow | PASS | None |
| R-14 identical cards | PASS | The four counts are peers; the maturity card above carries the hierarchy |
| R-19 animation | PASS | No entrance animation, matching MOTION 1 |
| R-22 illustrations | PASS | None |

## Block 3: Liveliness

| Question | Result | Evidence |
| --- | --- | --- |
| Dials declared | PASS | ENERGY 1, RHYTHM 2, MOTION 1 |
| Output matches dials | PASS | Quiet surfaces, varied section layouts, no motion |
| Focal point per screen | PASS | Maturity figure, risk badge, current question, table |
| Structural whitespace | PASS | Consistent section gaps separate groups |
| One accent | PASS | Plum, used for actions and current location |
| Identity motif | PASS | Pillar ledger: label, bar and number in one row |
| Design Read declared | PASS | In `docs/DESIGN.md` |

## Block 4: Craftsmanship

| Rule | Result | Evidence |
| --- | --- | --- |
| C-1 default choices | PASS | Choices are recorded in `docs/DESIGN.md` |
| C-2 functional | PASS | See R-35 |
| C-3 filler sections | PASS | Each section shows product data |
| C-4 resilience | PASS | Back and Forward with a dialog or menu open, widening past 1024px with the menu open, error-link jumps inside a dialog |
| C-5 claims | PASS | Nothing invented |
| R-05 template layout | PASS | Internal tool layout, no marketing sections |
| R-11 pill shapes | PASS | Pills only for the status control; other radii follow element role |
| R-15 generic actions | PASS | Buttons name their action |
| R-16 buzzwords | PASS | None |
| R-20 generic look | PASS | Plum accent and the pillar ledger are specific to this app |
| R-21 forced dark | PASS | Default follows the system |
| R-29 palette | PASS | Warm neutrals, one accent, five risk colours with text labels |
| R-30 clone | PASS | Not modelled on another product |
| R-31 reasons | PASS | Layout, type, colour and spacing reasons are in `docs/DESIGN.md` |
