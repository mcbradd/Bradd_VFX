---
name: Bradd McBrearty
description: A screening room for real-time visual effects and production art.
colors:
  signal: "#ff493d"
  chalk: "#faf9f6"
  coal: "#090a0b"
  panel-bg: "#17181b"
  hair: "#35363a"
  secondary: "#bcbcc2"
typography:
  display:
    fontFamily: "Poster, sans-serif"
    fontSize: "clamp(66px,8vw,126px)"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "-.02em"
  body:
    fontFamily: "Studio, sans-serif"
    fontSize: "15px"
    fontWeight: 600
  status:
    fontFamily: "Studio, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    letterSpacing: ".04em"
rounded:
  pill: "40px"
spacing:
  edge: "clamp(22px,5vw,120px)"
  controls: "12px"
components:
  explore:
    backgroundColor: "{colors.chalk}"
    textColor: "{colors.coal}"
    rounded: "{rounded.pill}"
    height: "54px"
    padding: "0 26px"
  explore-hover:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.coal}"
  contact:
    rounded: "{rounded.pill}"
    padding: "11px 21px"
  playback:
    rounded: "{rounded.pill}"
    size: "54px"
---

# Design System: Bradd McBrearty

## Overview

**Creative North Star: "The Cinematic Screening Room"**

A hiring lead should see the work before reading about it. Let the opening shot fill the screen and place its title, playback and scene link along the lower edge.

The preview gives way to a live scene when the renderer is ready. Keep the embedded demo’s own controls within reach so a viewer can inspect the work directly.

**Key Characteristics:**

- Full-width imagery with a quiet caption area
- A signal-red BM beside the artist’s name
- Compact project rows with visible credits

## Colors

Coal surrounds the footage. Panel backgrounds separate supporting material, hair marks dividers and chalk carries titles and actions. Use secondary for supporting copy.

**The Signal Rule.** Reserve signal red for the BM, playback status, selected shot and interaction feedback. Use coal lettering on red buttons.

## Typography

Poster (Anton) sets uppercase scene titles and the project index. Studio (Manrope) sets navigation, captions and project names. Keep the status line small and show the orbit hint when the canvas is active.

## Layout

Align the header, caption, shot strip and index to the same edge inset. At 1000px the eight-shot strip becomes four columns and the project list becomes a single column. At 690px put navigation below the name and reduce playback controls to 42px. In short landscape views up to 540px high, give the screen 92svh with a 320px minimum.

## Elevation & Depth

Use flat surfaces and thin dividers. Fade the footage to coal below the caption and shade the header from above. Keep both gradients clear of pointer input.

## Shapes

Keep image frames square at the corners. Use pill outlines for contact and scene actions, a circle for playback and an 8px dot for status.

## Components

- **Header** pairs the BM with the name and gives Contact a fine translucent outline.
- **Screen controls** pair a translucent playback button with a solid Explore scene link. Both turn red on hover. Keep the preview playable while WebGL loads.
- **Shot strip** uses a 2px red outline with a 2px offset on the first thumbnail. Hover enlarges the image by 4% and dims its neighbors.
- **Project rows** pair a 5:3 image with a title, supporting line and arrow.

## Do's and Don'ts

### Do:

- **Do** keep a 3px focus outline with a 3px offset.
- **Do** disable smooth scrolling and transitions for reduced motion.

### Don't:

- **Don't** cover the demo’s native controls with portfolio navigation.
- **Don't** obscure the preview while the renderer loads.
