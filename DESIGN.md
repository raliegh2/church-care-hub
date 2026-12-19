---
name: "Church Care Hub"
description: "Care records set like a Sabbath bulletin: warm paper, an Adventist green rail, names in serif, history as an order of service."
colors:
  pew-950: "#12301f"
  pew-900: "#183e29"
  pew-800: "#1f4d35"
  pew-700: "#2b6346"
  pew-100: "#e3ebe2"
  on-green: "#f5f0e4"
  on-green-soft: "#c9d6c9"
  sabbath-yellow: "#f2c230"
  sabbath-yellow-ink: "#6b5108"
  sabbath-yellow-wash: "#fbf0c4"
  paper: "#f5f0e4"
  paper-sheet: "#fffcf4"
  paper-sunk: "#efe8d8"
  field: "#fffefa"
  ink: "#1d2721"
  ink-soft: "#3c4740"
  muted: "#5a6158"
  rule: "#d8ceb8"
  rule-strong: "#b3a689"
  danger: "#9b2f2a"
typography:
  masthead:
    fontFamily: "Source Serif 4 Variable, Source Serif 4, Georgia, Times New Roman, serif"
    fontSize: "36px"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.015em"
  record-name:
    fontFamily: "Source Serif 4 Variable, Source Serif 4, Georgia, Times New Roman, serif"
    fontSize: "32px"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.015em"
  section:
    fontFamily: "Source Serif 4 Variable, Source Serif 4, Georgia, Times New Roman, serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  roll-name:
    fontFamily: "Source Serif 4 Variable, Source Serif 4, Georgia, Times New Roman, serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "normal"
  rubric:
    fontFamily: "Source Serif 4 Variable, Source Serif 4, Georgia, Times New Roman, serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "normal"
  body:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "normal"
  label:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "normal"
  metadata:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.04em"
rounded:
  none: "0"
  control: "8px"
  sheet: "12px"
  pill: "999px"
  dot: "50%"
spacing:
  micro: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "20px"
  xl: "24px"
  xxl: "28px"
components:
  button-primary:
    backgroundColor: "{colors.pew-800}"
    textColor: "{colors.on-green}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "11px 18px"
  button-primary-hover:
    backgroundColor: "{colors.pew-950}"
    textColor: "{colors.on-green}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "11px 18px"
  button-secondary:
    backgroundColor: "{colors.paper-sheet}"
    textColor: "{colors.pew-900}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "11px 18px"
  nav-item:
    backgroundColor: "transparent"
    textColor: "{colors.on-green-soft}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    height: "42px"
  nav-active:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.pew-950}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    height: "42px"
  role-pill:
    backgroundColor: "transparent"
    textColor: "{colors.pew-900}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "8px 14px"
  sheet:
    backgroundColor: "{colors.paper-sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    padding: "24px"
  directory-row-selected:
    backgroundColor: "{colors.paper-sunk}"
    textColor: "{colors.pew-950}"
    typography: "{typography.roll-name}"
    rounded: "{rounded.none}"
  field:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "12px 14px"
  order-group:
    textColor: "{colors.pew-800}"
    typography: "{typography.rubric}"
  order-line:
    textColor: "{colors.pew-950}"
    typography: "{typography.roll-name}"
  due-next-dot:
    backgroundColor: "{colors.sabbath-yellow}"
    rounded: "{rounded.dot}"
    size: "9px"
  care-focus:
    backgroundColor: "{colors.pew-900}"
    textColor: "{colors.on-green}"
    rounded: "{rounded.sheet}"
    padding: "20px"
---

# Design System: Church Care Hub

## Overview

**Creative North Star: "The Sabbath Bulletin"**

Church Care Hub reads like the printed order of service a member holds on Sabbath morning. Content sits on warm bulletin paper and cream sheets; people's names and page titles are set in a dignified serif; and each record's history runs in order like the service itself: event, dotted leader, date. A deep Adventist green rail holds the navigation and committed actions, so the workspace stays recognisably Central Islip SDA without shouting.

The register is operational (Operate mode). The world lends type, palette, density and one signature move. It never changes the layout model, navigation or controls the ministry already relies on. All routes, roles, attendance, people, birthday, import and administration features are unchanged.

**Key Characteristics:**
- Warm paper ground with cream sheets, hairline rules and a double rule closing every masthead.
- Deep green rail and actions; the active page is a paper tab lifted out of the green.
- Source Serif 4 for people, page names and record sections; Public Sans for every control, label and number.
- Care history set as an order of service, grouped Since last Sabbath / Past month / Earlier.
- SDA yellow only in the church mark and the due-next dot.
- Flat sheets; the only shadow belongs to dialogs.

## Colors

The palette is paper, ink and one green, with yellow held back as a signal.

### Primary
- **Pew Green** (#183e29, `pew-900`): the rail, the next-care-focus sheet, legacy evergreen tokens.
- **Action Green** (#1f4d35, `pew-800`): primary buttons, the selected row's inset edge, focus-adjacent accents, period headings.
- **Deep Pew** (#12301f, `pew-950`): headings, names and the primary hover.

### Secondary
- **Sabbath Yellow** (#f2c230): the church mark and the due-next dot. Its ink (#6b5108) carries yellow-coded text such as "Open" and the next-birthday rubric; its wash (#fbf0c4) is reserved for a birthday that is today.

### Neutral
- **Bulletin Paper** (#f5f0e4): page ground and the active nav tab.
- **Sheet** (#fffcf4): panels, the directory and the record.
- **Sunk Paper** (#efe8d8): table headers, the selected row and the order-of-service band.
- **Field** (#fffefa): inputs, kept slightly brighter than the sheet.
- **Ink** (#1d2721), **Soft Ink** (#3c4740), **Muted** (#5a6158): text, by emphasis. Muted on paper measures about 5.6:1.
- **Rule** (#d8ceb8) and **Strong Rule** (#b3a689): hairlines, dotted leaders and the double rule.

### Named Rules
**The Separated Signal Rule.** Green and yellow never share a surface edge. Paper or a hairline sits between them; the brand mark carries a green-and-paper ring for exactly this reason.

**The Due-Next Rule.** Yellow inside the workspace means "this needs someone next": an open care note, the next birthday, the pending-requests count. Selection is green, never yellow.

## Typography

**Display font:** Source Serif 4 (variable, self-hosted via @fontsource-variable/source-serif-4, roman and italic).
**UI font:** Public Sans (variable, self-hosted via @fontsource-variable/public-sans).

The serif gives names the dignity they have on a printed bulletin. The sans keeps forms, tables and counts plain and legible. Both are served from the app's own origin, so the `font-src 'self'` policy stands.

### Hierarchy
- **Masthead** (serif 600, 36px desktop / 30px ≤900px, -0.015em): the page name.
- **Record name** (serif 600, 32px): the selected person.
- **Section** (serif 600, 21–30px): directory, care-entry and dashboard panel titles. History headings use the italic.
- **Roll name** (serif 600, 16–17px): people in the directory, priority queue, birthday roll and order lines.
- **Rubric** (serif italic 500, 14–15px): period headings and card rubrics such as "Next member birthday", in sentence case.
- **Body** (Public Sans 400, 15px, line-height 1.55): descriptions and notes.
- **Label** (Public Sans 600, 14px): buttons, nav, field labels.
- **Metadata** (Public Sans 600, 12px, 0.04em): fact captions and statuses. Numbers use tabular figures.

### Named Rules
**The Name-in-Serif Rule.** Anything that is a person, a page or a section is set in the serif. Anything you click, type into or count is set in the sans.

## Layout

The layout is unchanged from the product: a 252px rail, a masthead, then each page's own grid. On desktop, the directory and the selected record join into one sheet. At 900px and below, the rail becomes a drawer and the panes stack. At 390px the record, its forms and its order of service stack with no horizontal overflow. On desktop the rail's green runs the full page height.

## Elevation & Depth

The world is flat printed paper. Sheets are separated by a 1px rule and a lighter sheet colour, not by shadow.

### Shadow Vocabulary
- **Dialog** (`0 18px 48px rgba(18, 48, 31, .18)`): modals only.
- **Focus glow** (`0 0 0 3px rgba(31, 77, 53, .22)`): focused fields.

### Named Rules
**The One-Elevation Rule.** Only dialogs float. A new surface that wants a shadow is a sheet with a rule.

## Shapes

Controls are 8px. Sheets are 12px. Pills are reserved for the role pill and count chips. Dots are circles. Joined panes share edges, with inner corners at 0.

## Components

### Buttons
Primary is solid Action Green with paper text, hovering to Deep Pew. Secondary is the sheet colour with a strong-rule border and green text. Text buttons ("Mark resolved", "Reopen note") are Action Green.

### Chips
The role pill is an outlined pill on paper. Count chips beside history headings are outlined with tabular figures.

### Cards / Containers
Sheets use `paper-sheet`, a 1px `rule` border, a 12px radius and no shadow. The next-care-focus card is the single green sheet on the dashboard. The next-birthday card is a sheet whose rubric carries the due-next dot.

### Inputs / Fields
Fields use `field` with a strong-rule border and an 8px radius. On focus they take a green border and the focus glow. Placeholders are #737a70.

### Navigation
Items on the rail are on-green-soft with a 42px height. Hover lifts them to paper text on an 8% paper wash. The active item is a paper tab with Deep Pew text and a green icon.

### Order of Service (signature)
Visit history and care notes render as order lines: a serif event name, a flex dotted leader (2px dotted strong rule), then the date and time in tabular sans. A serif-italic period heading (Since last Sabbath / Past month / Earlier) opens each group, followed by a hairline. "Since last Sabbath" runs from the most recent Saturday before today. Open care notes take the due-next dot and an "Open" status in yellow ink. Resolved notes soften to Soft Ink. The full timestamp stays available on each date's title.

### Masthead
The page name is in serif, the description sits in Muted below it, and a 3px double strong rule spans the content width beneath.

## Do's and Don'ts

### Do:
- **Do** set every person's name in the serif, wherever it appears.
- **Do** use the order-line pattern for any chronological care list.
- **Do** keep yellow to the mark and the due-next dot, with paper between it and green.
- **Do** keep fields at 16px or larger on mobile and every control at 44px or taller.
- **Do** use only synthetic, explicitly fictional people in previews and screenshots.

### Don't:
- **Don't** wash selected rows or panels in yellow; selection is Sunk Paper with a green inset edge.
- **Don't** add shadows to sheets or coloured side stripes thicker than 1px.
- **Don't** put uppercase kickers above headings; use a serif-italic rubric in sentence case.
- **Don't** load fonts from a third-party host; the CSP allows only `'self'`.
- **Don't** restyle the local `/crm` mode from this system; it follows `CRM_DESIGN.md`.
