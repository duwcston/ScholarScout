---
name: ScholarScout
description: A scholarship search that reads like a visa application form you have filled before.
colors:
  ground-paper: "#e6efe8"
  guilloche-line: "#d3e2d8"
  field-paper: "#f6fbf7"
  carbon-ink: "#17201b"
  muted-ink: "#3d4a42"
  soft-rule: "#b9cbbe"
  form-orange: "#b83a08"
  stamp-ultramarine: "#2b4a9b"
  selection-green: "#bfe0c9"
  ground-paper-dark: "#0f1612"
  guilloche-line-dark: "#17231c"
  field-paper-dark: "#17201b"
  carbon-ink-dark: "#e6f0e9"
  muted-ink-dark: "#a9b8ae"
  soft-rule-dark: "#34443a"
  form-orange-dark: "#ff9467"
  stamp-ultramarine-dark: "#9db3ff"
  selection-green-dark: "#2c4a39"
typography:
  name:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 800
    lineHeight: 1.25
  headline:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 800
    letterSpacing: "0.01em"
  body:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Archivo Narrow, Arial Narrow, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    letterSpacing: "0.1em"
  button:
    fontFamily: "Archivo Narrow, Arial Narrow, sans-serif"
    fontSize: "13px"
    fontWeight: 700
    letterSpacing: "0.08em"
  entered:
    fontFamily: "Courier Prime, Courier New, monospace"
    fontSize: "16px"
    fontWeight: 700
rounded:
  none: "0px"
spacing:
  xs: "8px"
  sm: "14px"
  md: "24px"
  lg: "32px"
components:
  button-primary:
    backgroundColor: "{colors.carbon-ink}"
    textColor: "{colors.field-paper}"
    rounded: "{rounded.none}"
    padding: "8px 14px"
    typography: "{typography.button}"
  button-default:
    backgroundColor: "{colors.field-paper}"
    textColor: "{colors.carbon-ink}"
    rounded: "{rounded.none}"
    padding: "8px 14px"
    typography: "{typography.button}"
  field-box:
    backgroundColor: "{colors.field-paper}"
    textColor: "{colors.carbon-ink}"
    rounded: "{rounded.none}"
    padding: "6px 10px 10px"
  date-cell:
    backgroundColor: "{colors.field-paper}"
    textColor: "{colors.carbon-ink}"
    rounded: "{rounded.none}"
    typography: "{typography.entered}"
  status-stamp:
    textColor: "{colors.stamp-ultramarine}"
    rounded: "{rounded.none}"
    padding: "3px 9px"
    typography: "{typography.button}"
  top-bar:
    backgroundColor: "{colors.carbon-ink}"
    textColor: "{colors.field-paper}"
    height: "64px"
---

# Design System: ScholarScout

## Overview

**Creative North Star: "The Visa Form Desk"**

ScholarScout looks like an official form you have filled in before: pale green security paper with a faint guilloche line pattern, carbon ink, form-orange field labels, ultramarine rubber stamps. Labels are small narrow capitals, entered values are typed in a typewriter face, and names and prose stay in a plain sans. Every date is a row of boxed DD/MM/YYYY cells. The dark theme is the same paper turned deep green-black, with the inks lightened.

The system is dense and square. Rules are hairlines or 2px ink lines, corners are never rounded, and depth comes from borders and ink inversion, not shadow. Trust is the product, so confirmed, estimated and projected states are always visibly distinct (solid versus dashed stamps, orange "estimated" basis line).

**Key Characteristics:**
- Security-paper ground with a repeating radial guilloche line, fixed to the viewport.
- Three voices: Archivo (names, prose), Archivo Narrow caps (labels, buttons, stamps), Courier Prime (entered values).
- Zero radius everywhere; 2px ink borders for fields and buttons.
- Boxed date cells and slightly rotated stamps are the signature.
- Automatic light and dark via `prefers-color-scheme`.

## Colors

Two coordinated palettes, light and dark, defined as the two `:root` blocks in `src/styles.css`. Green-tinted neutrals, one ink, one label orange, one stamp blue.

### Primary
- **Stamp Ultramarine** (#2b4a9b light, #9db3ff dark): status stamps, text-button links, checkbox accent, the focus ring, pressed save state.

### Secondary
- **Form Orange** (#b83a08 light, #ff9467 dark): field labels, table headers, the running-head summary, "estimated" basis lines, unverified notes, and the closing-soon stamp.

### Neutral
- **Ground Paper** (#e6efe8 / #0f1612): page ground, with Guilloche Line (#d3e2d8 / #17231c) as the repeating background pattern.
- **Field Paper** (#f6fbf7 / #17201b): inputs, field boxes, date cells, open row, default button.
- **Carbon Ink** (#17201b / #e6f0e9): text, 2px rules, and the inverted fill for the top bar, primary button and active view tab.
- **Muted Ink** (#3d4a42 / #a9b8ae): secondary text, counts, placeholders, "later" stamps.
- **Soft Rule** (#b9cbbe / #34443a): row separators, footer rule, scrollbar.
- **Selection Green** (#bfe0c9 / #2c4a39): text selection.

### Named Rules
**The One Ink Rule.** Everything that is text or structure is carbon ink; color is reserved for labels (orange) and status (blue). No third accent.
**The Inverted Fill Rule.** Emphasis is ink inversion (ink background, paper text), never a colored fill.

## Typography

**Display/Body Font:** Archivo (variable, 400 to 800, system-ui fallback)
**Label Font:** Archivo Narrow (500 to 700, Arial Narrow fallback)
**Entered-value Font:** Courier Prime (400, 700, Courier New fallback)

**Character:** A printed form: condensed caps print the questions, a typewriter fills in the answers, a plain grotesque carries names and sentences. All three are self-hosted woff2.

### Hierarchy
- **Headline** (800, 22px, letter-spacing 0.01em): product name in the top bar. Compare heading is 800 20px.
- **Name** (800, 17px, 1.25): scholarship programme name in each row.
- **Body** (400, 15px, 1.5): prose, list text; lede capped at 68ch, footer at 70ch.
- **Label** (Archivo Narrow 700, 11 to 13px, 0.08 to 0.1em, uppercase): field legends, table headers, running head, stamps, buttons, basis lines.
- **Entered** (Courier Prime 700, 15 to 16px; 400 13 to 14px for counts and empty dates): search text, select values, dates, reference numbers, detail values.

### Named Rules
**The Typed Answer Rule.** Anything the data supplies (dates, references, counts, selected filter values) is set in Courier Prime; anything the form asks (labels, buttons) is Archivo Narrow caps.

## Layout

Top bar (min 64px) over a two-column grid: a 300px filter rail and a fluid main column. The rail is separated by a 2px ink border and its body is sticky at 16px from the top. Main padding is 24px 32px 48px; the top bar uses 32px side padding. Spacing rhythm observed: 4, 8, 12, 14, 24, 32px.

Results are a semantic table with a running head above it (named deadline span and result count). Detail opens in place as a two-column grid (max 960px). At 1180px and below, date cells and field column tighten. At 959px and below the rail becomes a collapsible details block above the results, the top bar wraps with search on its own line, and table rows become stacked entries with `data-label` captions.

## Elevation & Depth

Flat. There are no shadows. Depth is shown by 2px ink borders, field-paper fills against the ground, ink inversion on hover (`.btn:hover` swaps to ink background), and the open row's field-paper fill with a 2px bottom rule. The only transforms are the stamp's -2deg rotation and the 180deg chevron flip (200ms, cubic-bezier(.16, 1, .3, 1)); the loading skeleton sweeps for 1.4s. Both respect `prefers-reduced-motion`.

### Named Rules
**The Flat Form Rule.** Surfaces stay flat at rest and on hover; hierarchy comes from rule weight (1px soft, 2px ink) and ink inversion.

## Shapes

Square. Every control, field, date cell, stamp and button has 0 radius. Stamps are 2.5px outlined rectangles tilted -2deg. Date cells are 1.5px ink-bordered boxes 1.25em wide and 1.7em high. Focus is a 3px ultramarine outline with 2px offset; field groups show it on the whole box via `:focus-within`.

## Components

### Buttons
- **Shape:** square, 2px ink border, padding 8px 14px.
- **Default:** field-paper fill, ink text, Archivo Narrow 700 13px caps, 0.08em tracking.
- **Primary:** ink fill, paper text.
- **Hover:** inverts to ink fill with ground-paper text; disabled drops to 50% opacity.
- **Text button:** ultramarine, underlined (3px offset), no border.
- **Icon button:** transparent 2px border that becomes ink on hover; pressed state turns ultramarine. Icons are inline SVG, 16px, 1.75 stroke, round caps.

### Inputs / Fields
- **Style:** a 2px ink-bordered fieldset on field paper, orange narrow-caps legend, borderless Courier Prime 700 16px value inside.
- **Focus:** whole box outlined 3px ultramarine.
- Top bar search is a field-paper box with a transparent 2px border and Courier Prime 16px.

### Date Cells (signature)
Each digit of DD/MM/YYYY sits in its own boxed cell, slashes between in muted ink, Courier Prime 700 16px (13px in the running head), tabular numerals. The accessible name is the long-form date. Confirmed dates have solid cell borders, estimates have dashed ones, and a month-only date leaves the day cells empty with a dash, because the page never gave a day. A missing date reads "No dates published yet" in Courier Prime 400, muted, with a link to the official page.

### Status Stamps (signature)
Narrow caps in a 2.5px outlined box, rotated -2deg. Solid ultramarine means accepting applications; solid orange means closing within 30 days; dashed muted ink means not yet open or expected.

### Results Table
Orange narrow-caps column headers, 1px soft rule between rows, open row on field paper with a 2px ink rule below. Programme name in Archivo 800 17px with a muted 13px sub-line.

### View Tabs
Bordered narrow-caps buttons; the current view is ink-filled.

## Do's and Don'ts

### Do:
- **Do** set every date as boxed DD/MM/YYYY cells and label estimated ones with the orange basis line.
- **Do** use Courier Prime for values the data supplies and Archivo Narrow caps for labels.
- **Do** keep corners at 0 and rules at 1px (soft) or 2px (ink).
- **Do** express emphasis by inverting ink and paper.
- **Do** define any new color for both light and dark `:root` blocks.

### Don't:
- **Don't** use shadows, rounded corners, gradients or colored card fills.
- **Don't** introduce a third accent beside form orange and stamp ultramarine.
- **Don't** replace the table with a card grid or style Apply as a blue pill button.
- **Don't** mark estimated or projected dates as confirmed.
