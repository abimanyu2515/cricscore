---
name: cricscore-interface
source: extracted-from-code
character: "CricScore uses a dark, technical visual language built for quick score checks. Cyan and lime accents bring energy to compact, data focused surfaces."
tokens: "Existing values live in app/globals.css and the Tailwind utility classes used by components. Read those sources instead of duplicating token values here."
contrast: "White on #0d1420 is 18.45:1, cyan #22d3ee on #0d1420 is 10.21:1, and lime #b9e03c on #0d1420 is 12.12:1. The muted #71717a on #0d1420 is 3.82:1, so reserve it for decorative text."
---

## Build mandate

Keep the interface compact, legible, and specific to the cricket team. Interactive surfaces need clear loading, empty, and error states, visible keyboard focus, and readable contrast.

## Character & direction

The app feels like a focused cricket score console, with a deep navy canvas, zinc panels, cyan emphasis, and a lime underline motif. Mono text gives controls and data a technical rhythm, while player names use the sans face in bold.

## Composition patterns

The home page uses a top navigation, with the mobile drawer kept separate from desktop links. Admin pages place a concise header above grouped management sections. Lists use compact labels and bordered panels, expanding vertically on smaller screens.

## Component & usage rules (do's and don'ts)

Use existing color and font utilities from the app rather than introducing one off values. Use cyan for active controls and lime for restrained hover details. Keep panels on dark surfaces with subtle borders and modest rounding. Use brighter text for meaningful status and helper copy, not the low contrast muted gray. Give icon buttons visible focus, an accessible name, and a touch target suited to mobile.

## Responsive & accessibility direction

Start with the mobile layout and add desktop spacing at the existing breakpoints. Preserve keyboard operation, focus visibility, reduced motion preferences, and screen reader status announcements for changing request data.
