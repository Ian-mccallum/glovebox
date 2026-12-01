---
name: skill-ui
description: Design and build interface components, pages and layouts for glovebox, in its own look, with the main event dominating the screen. Use when the user wants to design or build UI, a page, a layout, or a component.
---
<!-- harness-template: skill-ui v1. Edit freely; this copy belongs to glovebox. -->

# User Interface Generator

## This project

| | |
|---|---|
| Product | A voice-first automotive intelligence platform. Give the car you already own a voice. Vehicle intelligence, navigation, entertainment, and diagnostics connected through one conversation. |
| For | Drivers who want to keep the car they already own and make it intelligent. |
| Main event | Experience Glovebox. Use the Chicago drive to show how one conversation connects navigation, estimated fuel range, and entertainment. Let the product experience communicate the value. |
| Look and voice | A premium, cinematic automotive brand. Black and gray surfaces, off-white typography, cool steel gray accents, oversized type, and generous negative space. Use an animated background, automotive imagery, a responsive voice waveform, and editorial composition. Show relationships, states, and capabilities with graphics where possible. Keep the copy concise and confident. |
| Must not | Present simulated telemetry or diagnostics as real or verified. Avoid safety-critical controls, orange accents, static white section backgrounds, text walls, generic AI startup aesthetics, purple gradients, AI orbs, excessive rounded cards, and stock illustrations. |
| Stack | Astro, CSS, JavaScript, and WebGL |
| UI lives in | `src/` |

If a row says "fill in", ask the user for it before designing. A UI built on a guessed look gets thrown away.

> **Perception first.** The interface is not what is on the screen. It is what happens in the user's mind. Design perceptions, conduct attention, and remove the gap between thought and result.

---

## Step 0: Reuse before you draw

1. List what already exists in `src/`: components, tokens, motion helpers, layout primitives.
2. Read the design tokens (Tailwind config, CSS variables, theme file). New colours or spacing values need a reason.
3. Copy the nearest existing component's patterns before inventing new ones.

## Step 1: The hierarchy (non-negotiable)

The main event is **Experience Glovebox. Use the Chicago drive to show how one conversation connects navigation, estimated fuel range, and entertainment. Let the product experience communicate the value.**. Give it the screen.

```
1. MAIN EVENT       ~80% of visual weight. It starts at the top. No filler hero before it.
2. Supporting info  ~15%. Titles, metadata, short descriptions. Never competes.
3. Nav and brand    ~5%. Small, quiet, always reachable.
```

Rules:
- The first screen shows the main event, not a logo, not a slogan.
- Dominate through presence and quantity, not one giant element.
- Nothing on the page pulls attention away from the main event without a reason.

## Step 2: Pick your collaborators

Choose 3 or 4 designers, artists or movements whose work matches **A premium, cinematic automotive brand. Black and gray surfaces, off-white typography, cool steel gray accents, oversized type, and generous negative space. Use an animated background, automotive imagery, a responsive voice waveform, and editorial composition. Show relationships, states, and capabilities with graphics where possible. Keep the copy concise and confident.**. Write one line for each: what they would insist on. Then channel them in order:

1. **The rule-breaker:** what convention should this layout break?
2. **The atmosphere:** what mood, texture and light does the look need?
3. **The reducer:** what can be removed until only the essential is left?
4. **The signature:** what one detail makes it unmistakably glovebox?

Example set (a dark, experimental creative portfolio): David Carson (break typographic rules), Vaughn Oliver (darkness made beautiful), a minimalist creative director (reduction as a statement), Weirdcore (glitch as art). Use it only if it fits the look above.

## Step 3: Visual DNA

Write this down before writing code:

| Decision | Answer for glovebox |
|---|---|
| Palette (3 to 5 tokens, with roles) | |
| Type pairing (display / body / mono) | |
| Layout grammar (grid, masonry, asymmetry, editorial) | |
| Motion character (snappy, cinematic, calm) | |
| Texture (flat, grain, glass, paper) | |
| The screenshot moment | |

## Step 4: Build

1. Build the main-event container first, at real content volume, not 2 placeholder items.
2. Add supporting info, then nav.
3. Every interactive element needs hover, focus-visible, active and disabled states.
4. Mobile, tablet and desktop are designed, not just squeezed.
5. Respect `prefers-reduced-motion`. Keep text contrast at WCAG AA or better.
6. Lazy-load heavy media. Reserve space so nothing jumps while loading.

## Step 5: The collaborator test

After building any component, run each collaborator's filter from Step 2 as a question. If any answer is "no", iterate. Then:

- [ ] Main event is about 80% of visual weight and starts at the top
- [ ] Nothing competes with the main event without a reason
- [ ] Looks like **A premium, cinematic automotive brand. Black and gray surfaces, off-white typography, cool steel gray accents, oversized type, and generous negative space. Use an animated background, automotive imagery, a responsive voice waveform, and editorial composition. Show relationships, states, and capabilities with graphics where possible. Keep the copy concise and confident.**, not like a default template
- [ ] Uses existing tokens and components from `src/`
- [ ] Keyboard reachable, visible focus, AA contrast, reduced motion respected
- [ ] Works at 375px wide with no horizontal scroll
- [ ] Nothing here breaks: Present simulated telemetry or diagnostics as real or verified. Avoid safety-critical controls, orange accents, static white section backgrounds, text walls, generic AI startup aesthetics, purple gradients, AI orbs, excessive rounded cards, and stock illustrations.
- [ ] Someone would screenshot this

## Anti-patterns

- A hero section that delays the main event
- Brand elements bigger than the content
- Safe, default component-library look when the brief says otherwise
- One-off colours and spacing that bypass tokens
- Motion with no purpose, or motion that ignores reduced-motion settings
- Designing with 2 placeholder items when real use has 40

## Verify

Run `make verify`, then open the changed page and use it. A render alone is not done.
