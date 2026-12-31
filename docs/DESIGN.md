# Design direction

**Design read:** an internal governance tool for compliance reviewers who scan, compare and act.
It is a ledger, not a marketing page. Dials: ENERGY 1, RHYTHM 2, MOTION 1.

**Product facts** (from the schema and engine): AI system inventory, four-pillar risk assessment
(bias, privacy, transparency, security), rule-generated mitigations, audit log, maturity score.
No authentication; one demo workspace with two demo personas.

## Decisions and reasons

| Decision | Choice | Reason |
|---|---|---|
| Accent | Plum | The one hue no risk level uses, so an action never reads as a severity. |
| Neutrals | Warm grey paper, near-black ink | Long reading without glare in either theme. |
| Typeface | Geist Sans with tabular figures | Already shipped; figures line up when scores are compared. |
| Radius | 4px checkboxes, 6px badges and controls, 8px surfaces | Smaller objects get tighter corners. |
| Status control | One round pill with a chevron | It is the only control that both shows and changes a state. |
| Components | shadcn/ui (Radix) restyled with these tokens | Consistent keyboard behaviour for menus, selects and dialogs. |
| Elevation | 1px borders; shadow only on dialogs | A shadow means "this is above the page". |
| Identity motif | The pillar ledger: label, bar, number, in one aligned row | The same row shows risk distribution, pillars and maturity. |
| Charts | Horizontal CSS bars with printed values | Readable without colour, themed by the same tokens, no chart library. |
| Icons | lucide-react, only beside a label or on a named button | Requested; used for state and control, never decoration. |
| Motion | Hover and focus colour changes only | Nothing here needs to move to be understood. |

## Layout

- The shell is exactly the viewport height. Sidebar, top bar and footer stay put; only the content scrolls.
- Desktop (from 1024px): sidebar 256px, collapsible to 64px. Below that it is a drawer.
- Dashboard order: four counts, then maturity beside "Needs attention", then risk distribution beside
  activity, then the inventory.
- The mitigation queue keeps its header, filters and pager in view on screens at least 1024 by 736px.
  Its table scrolls both ways inside its own pane. Smaller screens scroll the whole page.
- Other tables reflow into labelled record blocks when their container is narrower than 896px.
- Phones see the queue's search box; the other filters open from one button.
- Spacing steps: 4, 8, 12, 16, 24, 32px. 16px between dashboard sections and inside a surface.

## Identity

- Mark: four tiles for the four pillars, one corner cut, in `--brand-fill`.
- The demo persona is chosen on `/login` and remembered in the browser. It is not authentication;
  the server only uses it to name the actor in the audit log.

## Type

| Role | Size | Weight |
|---|---|---|
| Page title (one per page) | 24px | 600 |
| Section title | 16px | 600 |
| Body and controls | 14px | 400 / 500 |
| Meta | 12px | 400 |
| Headline figure | 36px | 600, tabular |

## Colour tokens

All colours are declared once in `app/globals.css` with `light-dark()`. Components use token
utilities or `var(--...)` only. `npm run verify:ui` checks this and the contrast pairs.

- Surfaces: `page`, `surface`, `surface-inset` (inputs), `sunken` (hover), `track` (bar background).
- Lines: `line` (cards and rows), `line-input` (resting inputs, deliberately quiet and below 3:1),
  `line-strong` (hovered inputs, checkboxes).
- Text: `ink`, `ink-muted`. Plum: `brand` (text and bars), `brand-fill` (button background),
  `brand-soft` (current location), `focus`.
- shadcn/ui names (`--background`, `--card`, `--primary`, `--muted`, `--input`, `--ring` and the rest)
  are aliases of the tokens above, declared in the same file.
- Messages: `danger-*`, `warn-*`.
- Risk, five levels, three tokens each: `-fill` (bars, 3:1), `-text` (4.5:1 on its `-bg`), `-bg`.

A risk level is always written out. Colour repeats the word, it never replaces it.

## Interaction states

- Focus: 2px `focus` outline, 2px offset, on every control.
- Hover: surface or border shift. Active: one step darker. Disabled: faded, `not-allowed`,
  and a visible sentence saying why.
- Every data view has loading (skeleton with the final layout), empty (what is missing and the
  next action) and error (what failed and a retry) states.
- Dialogs and the mobile menu use Radix: focus is trapped, Escape closes, focus returns. They also
  close when the page is left, including by Back.
- Controls are 32 to 36px high with a mouse and at least 40px on touch screens.

## Copy

Plain, specific verbs ("Register system", "Submit assessment"). No em dashes. No claims about
compliance that the data does not show.
