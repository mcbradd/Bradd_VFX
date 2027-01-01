import {pitch,ribPhase} from './tread.js'

// The trailing shoulder separates after rolling through the bottom of
// the contact patch. Distances are in metres along the driven path.
export const radius=.677, shoulder=.176, release=.29
export const spacing=radius*pitch
export const offset=(Math.PI+release-ribPhase(shoulder))/pitch
export const setback=radius*Math.sin(release)
export const height=radius*(1-Math.cos(release))
