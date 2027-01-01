---
name: Bradd McBrearty
description: A visual project index beside a live scene.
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
    fontSize: "min(8vw,14dvh)"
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
  edge: "clamp(16px,3vw,70px)"
  controls: "12px"
components:
  explore:
    backgroundColor: "{colors.chalk}"
    textColor: "{colors.coal}"
    rounded: "{rounded.pill}"
    height: "50px"
    padding: "0 26px"
  explore-hover:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.coal}"
  contact:
    rounded: "{rounded.pill}"
    padding: "11px 21px"
  playback:
    rounded: "{rounded.pill}"
    size: "50px"
---

# Design System: Bradd McBrearty

## Portfolio index

Keep all five project headings visible on arrival. The first view pairs a live Redline shot with a photographic directory. Each row uses a distinct project still, a uppercase Barlow Condensed heading and a short Manrope caption. Use thin dividers and the same flat coal ground throughout. Reserve red for the BM mark, status, focus and interaction feedback.

## Responsive layout

Use a 56/44 split on wide screens. Stack the scene over the directory in portrait. In short landscape, use a near-even split and remove secondary captions first. Let content grow when visitors enlarge text. Never clip the directory to force a fit.

## Navigation

Use a right arrow for collections opening in place and a diagonal arrow for the film library. Preserve linkable collection fragments and keyboard dismissal. Keep credits, about and contact in the masthead. Use the BM mark as the single home link and render the adjacent name as text.

Each project has one directory entry. VFX scenes includes the shot repair study and all interactive effects. Tools & pipelines holds Local Atelier, Terrain workbench and the searchable field guide. Keep the featured player’s Open scene action available in context. Preserve the visitor’s position and focus when returning to a collection.

The old bare gallery URL opens the scene picker. Named shots keep their own player, playback controls and render passes.

## Motion

Keep preview playback available during the WebGL handoff. Keep the caption above the scrim and preserve orbit input through the caption. Respect reduced motion for both preview and navigation.

## Reading hierarchy

Use Barlow Condensed SemiBold at its native weight for display headings with normal spacing. Use variable Manrope for mixed-case project titles and reading text. Keep card labels, titles and roles visually grouped. Avoid synthetic bold on single-weight faces.
