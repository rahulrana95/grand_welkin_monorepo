---
name: voicenote-ui-mantine-tamagui
description: Design system, Mantine (Web/Admin) & Tamagui (Mobile) theming, eye-friendly subtle dark tokens, WCAG 2.2 AA/AAA contrast, RTL rules, and Core Web Vitals / mobile size guardrails for VoiceNote AI.
---
# VoiceNote AI UI (Mantine + Tamagui) Skill

## Design Craft Rules (Zero AI Slop)
- **Zero emojis in product UI:** Use crisp `1.75px` stroke Lucide/Tabler SVG icons only.
- **No Tailwind:** Web & Admin use **Mantine** (`createTheme` + CSS Modules); Mobile uses **Tamagui** (`@tamagui/babel-plugin` + OS system fonts).
- **Shared Tokens:** Import all colors, radii, and spacing from `@voicenote/design-tokens`.

## WCAG 2.2 AA/AAA Verified Dark Palette
- Canvas `#131519` · Surface `#1A1D23` · Subtle `#22262E` · Decorative border `#2C313B`
- **Interactive control border:** `#697284` (`>= 3.13:1`, passes WCAG 2.2 SC 1.4.11)
- **Ink:** `#E2E5EC` · **Muted (AA):** `#939AA8` · **Muted (AAA / `prefers-contrast: more`):** `#ABB2C0`
- **Accent:** `#95A3FF` (`4.99:1` on soft/subtle) · **Record:** `#F08080` (`4.67:1` on soft/subtle) · **OK:** `#5EC293`

## Accessibility & RTL Mandates
- Keep Audio Player bar, waveform scrubber (`role="slider"`), and `<bdi>` timecodes **`dir="ltr"`** even in Arabic RTL; transcript paragraphs use `dir="auto"`.
- Scope `Space`/`J`/`K` shortcuts to focused Audio Player + Settings disable/remap toggle (SC 2.1.4).
- Add `scroll-padding-bottom: 112px` above sticky audio players (SC 2.4.11) and `44×44px` `-10s`/`+10s` step buttons (SC 2.5.7).
- On Mobile with VoiceOver/TalkBack active (no headphones), announce `"Recording started"` *before* opening mic, use haptics while hot, and announce `"Recording stopped"` *after* closing mic.
