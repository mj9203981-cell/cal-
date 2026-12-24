---
name: "Calc+ Dual-Layer Design System"
description: "Dual-layer mobile design system pairing a pure utilitarian dark calculator decoy with a warm, intimate dark plum-slate private couple's vault."
---

## Overview

Calc+ is a stealth couple's private cloud app disguised as a working calculator. Its design system intentionally splits into two distinct visual worlds:

1. **Stealth Layer (Calculator Decoy):** Pure utilitarian dark mode (`#0D0D0F` background, `#1C1C1E` charcoal buttons, `#FF9F0A` amber operators). Zero branding, zero lock icons, zero hints, and crisp tabular numerals so the home-screen decoy is indistinguishable from a native system calculator.
2. **Unlocked Vault (Private Space):** Warm, intimate, romantic dark plum-slate theme (`#141118` background, `#1E1926` elevated cards, soft rose `#F472B6` and warm cream `#FFF1F2` accents). Soft rounded corners, subtle glassmorphism, and diffused ambient shadows create a safe, cozy sanctuary for two partners.

## Colors

The palette separates the utilitarian stealth tokens (`calc-*`) from the intimate unlocked vault tokens. All vault surfaces step outward from `#141118` through `#1E1926` to `#282133`, paired with `#FFF1F2` warm cream text and `#F472B6` soft rose primary actions.

- **Primary (`#F472B6`):** Soft rose accent for primary actions, active navigation highlights, heart reactions, and recording rings.
- **Warm Cream (`#FFF1F2`):** Primary foreground text and intimate highlight accents on dark plum-slate surfaces.
- **Stealth Tokens (`calc-*`):** Isolated utilitarian dark palette for the decoy calculator screen only.
- **Status Colors:** Functional green (`#4ADE80`) for online/synced presence, amber (`#FBBF24`) for warnings, and coral red (`#F87171`) for errors.

```yaml
colors:
  primary: "#F472B6"
  on-primary: "#3D0026"
  primary-container: "#4F2039"
  on-primary-container: "#FFECF2"
  secondary: "#F7B3D1"
  on-secondary: "#350B23"
  surface: "#141118"
  on-surface: "#FFF1F2"
  surface-container: "#1E1926"
  on-surface-container: "#FFF1F2"
  surface-container-high: "#282133"
  on-surface-container-high: "#FFF1F2"
  surface-note: "#2B2133"
  on-surface-note: "#FFF1F2"
  on-surface-variant: "#D8C7D1"
  outline: "#544249"
  outline-variant: "#3D2C33"
  warm-cream: "#FFF1F2"
  on-warm-cream: "#1D1A21"
  calc-bg: "#0D0D0F"
  on-calc-bg: "#FFFFFF"
  calc-button: "#1C1C1E"
  on-calc-button: "#FFFFFF"
  calc-button-util: "#2C2C2E"
  on-calc-button-util: "#FFFFFF"
  calc-operator: "#FF9F0A"
  on-calc-operator: "#0D0D0F"
  success: "#4ADE80"
  on-success: "#052E16"
  warning: "#FBBF24"
  on-warning: "#451A03"
  error: "#F87171"
  on-error: "#450A0A"
```

## Typography

**Afacad Flux** brings warm, approachable character to vault headlines and countdown hero numbers, while **Instrument Sans** keeps body copy, chat bubbles, and form labels crisp and legible on 390px mobile screens. **Spline Sans Mono** handles the calculator display, 4-digit PIN inputs, 6-character Room Codes, and timestamps with strict `tabular-nums` alignment.

```yaml
typography:
  display-lg:
    fontFamily: "Afacad Flux"
    fontSize: 48px
    fontWeight: 600
    lineHeight: 52px
    letterSpacing: -1px
  display-lg-mobile:
    fontFamily: "Afacad Flux"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 38px
    letterSpacing: -0.5px
  calc-display:
    fontFamily: "Spline Sans Mono"
    fontSize: 64px
    fontWeight: 400
    lineHeight: 72px
    letterSpacing: -1.5px
  calc-display-mobile:
    fontFamily: "Spline Sans Mono"
    fontSize: 32px
    fontWeight: 400
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Afacad Flux"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Afacad Flux"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 17px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-code:
    fontFamily: "Spline Sans Mono"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 2px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Designed mobile-first for a `390×844` viewport on a 4px/8px spatial grid. Vault screens use `16px` horizontal page margins, `16px` vertical section gaps, and `12px`–`16px` internal card padding, with `96px` bottom clearance above the fixed translucent bottom navigation bar.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 16px
```

## Elevation & Depth

- **Stealth Layer:** Completely flat with crisp tonal contrast between `#0D0D0F` canvas, `#1C1C1E` digit keys, and `#FF9F0A` operators.
- **Unlocked Vault:** Uses tonal surface layering (`#141118` → `#1E1926` → `#282133`) paired with subtle glassmorphism (`backdrop-blur-xl` and `1px` low-opacity `outline-variant` borders) on floating navigation bars, drawers, and overlay badges, plus soft diffused plum shadows (`0 12px 32px rgba(8, 4, 14, 0.45)`).

## Shapes

The stealth calculator uses classic circular keys (`full`) and a wide pill `0` key. The unlocked vault uses generous, comforting rounded corners: `16px`–`24px` for cards, `12px` for inputs and chat bubbles, and `full` pills for category chips, action buttons, and avatars.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel gentle and responsive. Button presses and reaction hearts settle in `120ms`; drawers and bottom sheets enter over `240ms` with a soft decelerating curve; the 3-second Moment capture ring progresses smoothly without jarring jumps.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Warm, private, and reassuring—like a secret note between two people. Avoids corporate cloud jargon ("Synchronization complete") in favor of intimate clarity ("Private • Synced", "Together for 428 Days").
- **Capitalisation:** Title Case for screen titles and primary navigation tabs; sentence case for captions, notes, and chat prompts.
- **Numbers & Dates:** Dates use concise readable format (`Oct 21, 2025`), countdowns use `In 12 days` / `428 days ago`, and timestamps use `2:05 PM` with `tabular-nums`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
