---
name: Glovebox
description: A black-and-steel automotive interface with cinematic photography and a responsive voice demo.
colors:
  steel: "#b4c4d0"
  charcoal: "#0b0d0f"
  off-white: "#e4e9ed"
  console: "#151a1f"
  instrument: "#10151a"
  console-rule: "#303940"
  control-fill: "#c9d3db"
typography:
  display:
    fontFamily: "Archivo, Geist, Arial, sans-serif"
    fontSize: "clamp(64px, 7.25vw, 119px)"
    fontWeight: 580
    lineHeight: 0.96
    letterSpacing: "-.04em"
  headline:
    fontFamily: "Archivo, Geist, Arial, sans-serif"
    fontSize: "clamp(53px, 6.05vw, 95px)"
    fontWeight: 560
    lineHeight: 0.99
    letterSpacing: "-.04em"
  body:
    fontFamily: "Geist, Arial, sans-serif"
    fontSize: "clamp(16px, 1.45vw, 19px)"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Geist Mono, monospace"
    fontSize: "11px"
    lineHeight: 1.4
    letterSpacing: ".11em"
  reading:
    fontFamily: "Geist Mono, monospace"
    fontSize: "clamp(21px, 2.5vw, 31px)"
    fontWeight: 440
    letterSpacing: "-.04em"
rounded:
  control: "3px"
  badge: "2px"
  circle: "50%"
spacing:
  control-gap: "8px"
  frame-gutter-total: "clamp(40px, 9vw, 144px)"
  frame-max: "1440px"
components:
  button-primary:
    backgroundColor: "{colors.control-fill}"
    textColor: "#0b0e11"
    rounded: "{rounded.control}"
    padding: "0 17px 0 20px"
  button-playback:
    backgroundColor: "#20262c"
    textColor: "{colors.off-white}"
    rounded: "{rounded.control}"
    padding: "0 10px"
  button-scenario-action:
    backgroundColor: "{colors.off-white}"
    textColor: "#161616"
    rounded: "{rounded.control}"
    padding: "0 10px"
  nav-experience:
    textColor: "{colors.off-white}"
    rounded: "{rounded.control}"
    padding: "12px 16px"
  motion-control:
    backgroundColor: "#10161a78"
    textColor: "#dde7ef"
    rounded: "{rounded.circle}"
    size: "44px"
  capability-diagram:
    textColor: "{colors.steel}"
  simulation-badge:
    backgroundColor: "#192027"
    textColor: "#c5cdd4"
    rounded: "{rounded.badge}"
    padding: "6px 9px"
  route-instrument:
    backgroundColor: "{colors.instrument}"
    textColor: "{colors.off-white}"
  voice-waveform:
    textColor: "{colors.steel}"
---

# Design System: Glovebox

## Overview

**Creative North Star: "Cinematic automotive intelligence"**

Glovebox pairs grayscale automotive photography with black and steel-gray surfaces. Oversized headlines and negative space leave room for the tunnel and cockpit images. The capability diagram connects a single waveform to the three parts of the drive through labeled line icons.

The hero's animated steel strands follow the perspective of the tunnel. In the demo, finer lines frame the conversation and instrument, and steel highlights carry through to the route, gauge, and responsive waveform.

**Key Characteristics:**

- Black and charcoal surfaces with cool steel signals and off-white text.
- Grayscale tunnel and cockpit photography with dark scrims.
- Tightly tracked Archivo headlines, Geist copy, and Geist Mono readings.
- Labeled line icons that connect the platform to its interactive scenarios.
- Quiet background motion with a visible pause control.

## Colors

### Primary

- **Steel** marks the waveform, wordmark, focus ring, scenario selection, and instrument activity. A brighter steel fill identifies the hero action.

### Neutral

- **Charcoal** anchors the page. The cooler console and instrument surfaces give the demo its tonal split, with a narrow console rule outlining the panes.
- **Off-white** carries primary text and the scenario action. Supporting text steps down through cool grays.

**The Steel Signal Rule.** Use steel to show identity, focus, selection, and activity within the black-and-gray palette.

## Typography

- **Archivo** sets display and section headings. The hero uses 90% width, and section titles use 92%. The tightest tracking is `-.04em`.
- **Geist** sets the wordmark, copy, and control labels. The desktop hero paragraph caps at 400px. The driver prompt is larger than the 15px response.
- **Geist Mono** sets uppercase speaker and instrument labels. Instrument readings align with tabular numerals and smaller units.

## Layout

A centered frame caps at 1440px and subtracts `clamp(40px, 9vw, 144px)` from the viewport width. The tunnel image and hero effects span the section. The cockpit image runs behind the platform heading and capability diagram, with a graduated scrim preserving their contrast. The demo sits in a single bordered console, with more width allocated to the instrument pane.

At 1020px and above, the hero removes the optional line break. At 880px and below, the hero crop moves right and the two demo columns become more even. At 670px and below, the demo stacks, the cockpit photograph fills its section, the capability diagram tightens, and the header keeps the Experience link. At 370px and below, the hero and dense labels reduce in size.

## Elevation & Depth

Depth comes from grayscale photos, tonal surfaces, and projected graphics. A hero-wide WebGL field layers moving steel strands over the tunnel, with a softer CSS light sweep alongside it and a stronger sweep when WebGL is unavailable. The 3D route places a bright steel line and markers over a muted terrain and road mesh.

## Shapes

The image sections and console have square edges. Main controls use a 3px radius and the simulation badge uses 2px. Circles mark icon controls, signal nodes, and the gauge. Thin lines connect diagram nodes and divide adjoining console surfaces.

## Components

### Hero rail and background

The rail holds a circular down arrow, a centered steel waveform link, and a circular pause or resume control. The strand field follows a fine pointer with damped motion. The background pauses when the hero leaves the viewport or the document is hidden. Reduced motion leaves a static composition and hides the pause control.

### Capability diagram

The waveform node links to the demo. Three connected, labeled icons open the corresponding Navigation, Vehicle health, and Audio scenarios. The icons brighten on hover and pulse in sequence when the diagram first enters view, subject to the reduced-motion preference.

### Navigation and buttons

The lowercase wordmark pairs a steel waveform with Geist. The header keeps the Experience link outlined. The hero action uses a steel fill and a directional arrow. Playback is dark and outlined, while the scenario action uses an off-white fill. Focus rings are steel, and pressed hero and demo buttons scale to `.97`.

### Scenario console

One Simulated drive badge identifies the data. Tabs combine line icons and labels with a steel underline on the selected tab. Arrow keys, Home, and End move between scenarios. The transcript stays visible while prerecorded speech or music plays. Waveform bars respond to the audio spectrum when Web Audio is available.

### Route instrument

The route draws on entry and redraws after a fuel stop is added. A fine pointer gently adjusts the camera angle. A 2D canvas fallback preserves the route and markers. With reduced motion the full route is visible at a fixed angle. The temperature gauge and audio waveform occupy the same pane in the alternate scenarios.

## Do's and Don'ts

### Do

- Do use grayscale imagery, dark surfaces, and steel activity cues throughout.
- Do use labeled graphics to show relationships and keep action copy brief.
- Do keep the simulation badge visible and give essential audio and visual states a text equivalent.

### Don't

- Don't use orange accents or static white section backgrounds.
- Don't let continuous background motion interfere with legibility or the product demo.
