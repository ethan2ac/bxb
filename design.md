# Design: PYB Attendance

The locked system. Every Hallmark run reads this first and pages share it. Change it on purpose; the file is the rule.

## System
- Genre: modern-minimal
- Shape: app screen (sidebar from 64rem, phone tab bar below it)
- Theme: Dose structure in ocean blue, cool white ground, app scope
- Axes: light/grotesk-sans/chromatic-blue, posture: committed
- Signature: the register. One line per student, the whole line is the control (`RosterPanel`)

## Tokens
`src/tokens.css` is the source of truth; `tailwind.config.ts` only names its values. They are `var()` references, so opacity modifiers (`bg-ink/30`) do not work: add a named token.

## Colour has a job
- Blue: the one primary action, present or expected, progress
- Pale blue (`accent-soft`): the current selection, today
- Amber (`info`): excused, JDY
- Red (`danger`): a no-show or a destructive action, nothing else. Absent is neutral
- `paper-3`: neutral keys, tracks, avatars

## Type
Inter throughout: 600 for headings, 500 for names and labels, 400 for the rest. Sentence case, no tracked capitals, no eyebrows, no middle-dot joins.

## Controls
- `btn` + `btn-primary | btn-secondary | btn-quiet | btn-danger | btn-danger-quiet | btn-icon`: 40px, 44px on touch, 7px radius, flat (no raised edge)
- `field`, `field-label`, `field-hint` · `segmented` picks a view · `chip` filters a list
- `panel` + `rows` is the one container; never a panel inside a panel

## Motion
State only, 120 to 200ms, ends at once under reduced motion.
