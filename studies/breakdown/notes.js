// Per scene: clip, title, observation, build notes and implementation.
export const notes = {
 "arc": [
  [
   "leader",
   "First strike",
   "I pin both ends to the metal and let the middle snap into a new shape with each strike.",
   [
    "I set the ends at x = ±0.77 and height 2.05, just inside the tips. I halve that 1.54-unit gap five times. That gives me 32 segments, about one bend every 0.048 units across the gap. The first midpoint can shift up to 0.25 units vertically and in depth, enough to bend the whole path. I multiply that allowance by 0.56 at each split. By the last pass I have about 0.025 units of play for fine kinks.",
    "I face each strip toward the camera so the white core stays visible in orbit. Two violet fades give it a bright edge and a soft halo. I add their light without writing depth so the joints overlap.",
    "I slow the usual five strikes a second to one, then stretch three strikes over four seconds here so you can trace each path."
   ],
   "lab/arc.js"
  ],
  [
   "forks",
   "Branch growth",
   "Watch the little forks die out in midair. I borrowed that branching shape from a lightning bolt.",
   [
    "I scatter four forks along the main path and alternate up and down to leave space between them. Three splits give each fork eight segments for a jagged outline. I split each shorter twig twice to carry that detail over four segments.",
    "I show 45% of each fork immediately so the strike already has a silhouette. I attach the twig three segments out and subtract that same 3/8 from its growth. That leaves just 7.5% of the twig visible as the fork clears the junction. I draw a partial segment at each growing tip so it slides forward.",
    "I start forks at 58% of the main channel’s power and twigs at 37% to keep the branches distinct. I fade power linearly but scale width by the square root of that fade so the dim ends stay thick enough to see."
   ],
   "lab/arc.js"
  ],
  [
   "cascade",
   "Parallel arcs",
   "I wanted a sheet of electricity with enough air between the threads to see them separate as the camera moves.",
   [
    "I send a pair of paths above and below the gap, then add five more for Cascade. I push their midpoints 0.23 to 0.37 units off the centerline to open the sheet and vary depth by up to 0.34 so the threads shift against one another in orbit.",
    "Four splits per half give each bridge 32 segments, matching the leader’s detail. I give the first pair 54% power and the extra five 31% so their overlap leaves the leader readable.",
    "I reuse one buffer for the segment endpoints, spans, widths and power. Its 304 slots fit eight 32-segment paths and four 12-segment branches. I hide those branches here and stretch 1.4 seconds across four so you can follow the pulse."
   ],
   "lab/arc.js"
  ],
  [
   "contact",
   "Hot contacts",
   "I took away the bolt and its lights so you can see where each flash meets the metal.",
   [
    "I center a camera-facing square at x = ±0.765, right where each rounded tip meets the gap. I use a 64 × 64 texture for 32 pixels of falloff from center to edge. I write the fade into the green channel because that’s where the opacity map reads it.",
    "I set the radius to one at the edge. With exp(−5 × radius), the glow there is down to about 0.007 of its peak. I subtract that much and clamp at zero so the square disappears.",
    "I add the glow without writing depth. At normal intensity each square spans 0.68 units, wide enough for the halo to reach beyond the metal. I multiply that width by the square root of gain so area tracks gain. I use the bolt’s brightness decay to keep both flares in sync."
   ],
   "lab/arc.js"
  ],
  [
   "spill",
   "Light on copper",
   "I hid the bolt so you can see the flash catch the copper windings and the glaze below.",
   [
    "I use three point lights to approximate the long channel. I place the outer pair at x = ±0.63, close to the electrodes, and give all three four units of reach so the light gets down to the bases. I move the middle light with each new midpoint and bring it 0.2 units forward to catch the camera-facing metal.",
    "I set the middle light to 19 and each side to 10.5 so the brightest reflection can jump with the path while the tips stay lit. I multiply those levels by gain and by 0.42 + 0.58 × exp(−5 × strike phase). Halfway through a strike, only about 8% of the extra flash remains. The 42% floor keeps the insulators visible between strikes."
   ],
   "lab/arc.js"
  ],
  [
   "hot",
   "Hot wire",
   "I switched the halo to orange and kept the center white so the bolt still looks hot.",
   [
    "I keep the endpoints fixed and change the random seed five times a second to redraw the 32-segment bolt and its branches. I stretch 1.4 seconds across four here so you can pick out the two fainter paths framing the main one.",
    "I tint the halo #ff5011 for a red edge with enough green to push it toward orange. I use the same color for the contacts and spill in the full scene.",
    "I boost brightness by up to 55% to send a visible pulse along each path. I measure distance from the pulse as a fraction of the segment count. With exp(−90 × distance²), just a tenth of a path away the boost drops to about 41% of its peak. That keeps the bright patch short enough to follow."
   ],
   "lab/arc.js"
  ]
 ],
 "engine": [
  [
   "vanes",
   "Blade twist",
   "I twisted the blade so a reflection bends as it travels from the hub to the rim.",
   [
    "I divide the span from radius 0.37 at the hub to 1.38 just inside the casing into 22 intervals. That puts a section roughly every 0.046 units to follow the changing twist. I wrap 36 steps around each section, clustering them at the edges to round the nose and narrow the trailing edge.",
    "A spinning blade’s tip travels faster than its root, so the airflow meets it at a different angle. I borrow that twist, going from a steep 0.92 radians at the hub to a flatter 0.39 at the tip. I measure v from zero at the root to one at the tip. A sweep of 0.14v − 0.31v³ radians bends the blade one way near the hub, then hooks it back at the rim. I add 0.11v² units of lift so only a quarter of the rise happens by midspan.",
    "I cap the tip, polish the leading edge and repeat the blade 22 times for evenly spaced highlights."
   ],
   "lab/engine.js"
  ],
  [
   "drive",
   "Counter-rotation",
   "I turn neighboring rows in opposite directions so you can follow the second row through the gaps in the first.",
   [
    "I use 22, 28, 32 and 26 blades to vary the spacing behind the front fan. I narrow the inner blades to 83% of the front profile to leave room for those denser rows. I mirror alternating rows so the curved edges face opposite ways as they turn.",
    "I set the throttle animation to average 16 turns in 18 seconds at the default intensity. That’s close to a turn a second, fast enough for the highlights to run together. I multiply the loop angle by 16 and subtract 12 times its sine. The difference starts the rotor at a quarter of its average speed so you can pick out individual blades.",
    "The sine returns to zero at the end of the loop, leaving exactly 16 turns. I show the first five seconds here to catch the acceleration."
   ],
   "lab/engine.js"
  ],
  [
   "travel",
   "Exploded stages",
   "I pulled the rows apart so you can follow the shaft through the gaps between hubs.",
   [
    "I start the front row at 0.64 units along the axis and space the others 0.48 apart for a compact stack. I add 0.64 × (1.5 − i) to each row’s position, counting rows from i = 0. The midpoint between the middle rows stays fixed while the spacing opens to 1.12 units, leaving space to see each blade in profile.",
    "I stretch the 2.04-unit shaft to 1.96 times its length. That adds just under two units, enough to cover the extra 0.96 at each end. In the full view I move the intake and rear support out by that same 0.96 to follow the outer rows. I hide the casing and supports here and move each hub, root and blade together so the rows stay aligned."
   ],
   "lab/engine.js"
  ],
  [
   "shell",
   "Cutaway reveal",
   "I hid the fan to show how the casing turns away while the intake rim stays round.",
   [
    "I build the casing in two halves around the fan axis and hide one half for the cutaway. I attach the flanges, bolts and ports to their own half so the seams stay intact as the body turns. I keep the intake ring whole to frame the opening.",
    "In the full scene I turn the shell and fan assembly together. Over the 18-second loop I use (1 − cos θ) / 2, where θ is the loop angle. That takes the reveal smoothly from zero to one and back.",
    "I swing the body by 0.35 × sin θ radians to show the outside first. I subtract 0.94 radians times the reveal so the larger turn brings the cut edge into view. I fit the first nine seconds into five here to show the opening in one pass."
   ],
   "lab/engine.js"
  ]
 ],
 "clock": [
  [
   "ratio",
   "Meshing teeth",
   "I hid the bridges so you can compare the red jewels. The silver wheel turns twice as far as the brass one.",
   [
    "I picture two pitch circles, imaginary rims rolling against each other. I use the same module on both wheels, 0.03 units of pitch diameter per tooth. That spaces the 48 brass teeth and 24 silver teeth equally. I add the pitch radii of 0.72 and 0.36 to set the centers 1.08 units apart.",
    "I use involute curves for the sides of the teeth. That shape keeps the speed ratio constant as contact moves. I set the slope at the pitch circle with a standard 20° pressure angle. At that circle each tooth extends 0.24 of a tooth spacing either side of center, leaving a little clearance.",
    "I turn the silver wheel twice as fast in the opposite direction. I offset it by π/24 radians, half a tooth step, to line up teeth with gaps."
   ],
   "lab/clock.js"
  ],
  [
   "tick",
   "Stepped drive",
   "I wanted all five wheels to snap forward and stop together on every tick.",
   [
    "I round elapsed time down to the nearest fifth of a second before I calculate any angles. That gives each pose time to register at five ticks a second. At the default speed I use one driver turn per 18 seconds so each tick moves the large brass wheel four degrees, just over half a tooth.",
    "I multiply that step by each gear ratio so the smaller wheels turn farther through the same number of teeth. I keep their starting offsets fixed to line up teeth with gaps. Since I use elapsed time, a late frame still lands on the right step without accumulating drift."
   ],
   "lab/clock.js"
  ],
  [
   "reverse",
   "Reverse sweep",
   "I run the train backward so you can follow the change of direction at each mesh.",
   [
    "I reverse the shared driver angle and let time run continuously so you can follow the jewels through each turn. The 48-tooth brass wheel drives both 24-tooth silver wheels in the opposite direction. I turn them twice as fast because each silver wheel needs two turns to pass all 48 teeth on the driver.",
    "I use the same rule above and below the right-hand silver wheel. The 18-tooth brass wheel turns 48/18 times as fast as the driver and the 24-tooth copper wheel turns twice as fast. Both turn with the driver because the second mesh reverses direction again.",
    "I add the original offsets after reversing the travel so the tooth centers still face gaps."
   ],
   "lab/clock.js"
  ],
  [
   "bridge",
   "Bearing separation",
   "I separated the bearings to show which pieces turn and which ones hold the axle.",
   [
    "I put each wheel and its rim jewel in a group that rotates inside the assembly. I leave the axle and blue bridge outside that group so they stay still as the spokes pass underneath. I aim each bridge from its hub toward its anchor to keep the bearing centered on the axle.",
    "I bring the first assembly forward 0.34 units to clear the mounting plane. I add 0.16 units per wheel, more than the 0.091-unit gear plate plus its bevels, so you can see a gap between the rims from the side. I shift each bridge from 0.164 to 0.52 units ahead of its wheel to expose the end of the axle.",
    "I keep driving the wheels from the same angle so the train stays in time even with the teeth apart."
   ],
   "lab/clock.js"
  ]
 ],
 "silk": [
  [
   "contact",
   "Cloth contact",
   "I’ve opened up the wire grid so you can see where the cloth leaves the gold ball.",
   [
    "I start with a square 3.72 units across. Along each ray from the center I divide the half-width of 1.86 by the larger absolute sine or cosine of its angle. That takes me to the first side I hit and leaves about 41% more fabric along the diagonals.",
    "I wrap the sheet at radius 0.79, just 0.01 above the brass. I let it fall away about 1.14 radians from the top, where the surface is already steep. Three broad waves and five smaller ones stagger that release. I push stray points back outside the sphere each frame so I can scrub in either direction.",
    "I use 256 columns for about 20 samples per main fold and 84 rows for roughly 30 to 40 steps over the shoulder. Here I use 80 by 28 so you can see through it."
   ],
   "lab/silk.js"
  ],
  [
   "folds",
   "Gust and loose hem",
   "I let the purple corners swing wide while the crown rides with the ball.",
   [
    "Picture a square napkin draped over a ball. At my usual release angle I have about 0.96 units of cloth hanging free at the middle of a side and 1.73 at a corner. I gather the surplus into 13 pleats, roughly three per side. A weaker wave at twice that frequency sharpens the ridges. I twist them as they descend and add 17 fine ripples so the same detail won’t land on every ridge.",
    "I measure distance d beyond the release line and ease in the bend with d / (0.35 + d). That gives me half strength about a third of the way down the short side. I multiply sideways travel and lift by d times that fade so the corners swing furthest. I boost the wind by 65% here to show the difference and recalculate the surface normals so the light follows each bend."
   ],
   "lab/silk.js"
  ],
  [
   "satin",
   "Satin highlights",
   "I follow the long reflection as it slides over the red folds. The dashed seam stays put.",
   [
    "I draw the weave and stitching on a flat 1,024-pixel square before I drape it. A line every four pixels gives me 256 threads each way, with room to alternate bright patches between crossings. I reuse the color map for relief at a bump scale of 0.007 so the grain breaks up the reflection without overpowering the folds.",
    "Smooth, aligned yarns catch light along a preferred direction. I stretch the reflection with an anisotropy setting of 0.54 and keep roughness at 0.37 so I get a distinct band as the camera turns. I add a red sheen of 0.8 to pick out the shoulder at grazing angles. I dial the wind down to 38% here so the loose folds move less under that sliding highlight."
   ],
   "lab/silk.js"
  ],
  [
   "silk",
   "Silk sheen",
   "I turn the reflection across the blue cloth and watch the softer band of light sweep over the crown.",
   [
    "I keep the same fine weave as the satin, one thread every four pixels on a 1,024-pixel square. I anchor it to the flat sheet so the threads follow the bends. A bump scale of 0.007 gives the highlight just a little grain.",
    "I turn the direction of reflection by π/2, a quarter turn from the satin setting. I raise anisotropy to 0.68 to keep the reflection stretched along that axis even as I soften its edges with a roughness of 0.49.",
    "At a shallow viewing angle, a silk fold can look much lighter than the same fabric seen face on. I pair a deep blue base with a brighter blue sheen of 0.92 to bring out that change. I set sheen roughness to 0.42 to keep the blue concentrated in a band."
   ],
   "lab/silk.js"
  ],
  [
   "linen",
   "Linen weave",
   "I let the pale linen catch a broad patch of light. The grain stands out even where the folds turn away.",
   [
    "I open the spacing from four to six pixels on the same 1,024-pixel map. That gives me about a third fewer threads across the sheet, so you can pick out individual crossings. I raise the bump scale to 0.015, about twice the satin setting, to make the relief show up in soft light. I anchor the pattern to the flat sheet so it bends with the cloth.",
    "I give the linen a roughness of 0.88 to spread the highlight over the uneven weave. I cut directional stretch to 0.08 and sheen to 0.27 so only a faint glint survives at the edges. I also scale the wind to 56% of the satin setting to give the corners a heavier swing."
   ],
   "lab/silk.js"
  ]
 ],
 "pilot": [
  [
   "match",
   "Aligned donor",
   "I borrowed the two screws on the right from five frames earlier, while the helmet was in a similar pose.",
   [
    "I crop to 544 × 352 pixels to keep the surrounding helmet. I match a ring 51 to 107 pixels from the ear cup’s center, leaving a five-pixel gap around the fault and a wide arc to track rotation.",
    "I start with no offset. OpenCV’s findTransformECC shifts and rotates the donor to match grayscale detail. I stop when the score changes by a millionth or less to skip tiny refinements. I cap the search at 60 passes in case it never settles.",
    "I blend four neighboring donor pixels at each mapped position for subpixel accuracy. I blur a 53-pixel-radius mask with a Gaussian sigma of three pixels so the seam falls on clean metal. Across 32 frames the mean channel error drops from 7.05 for direct paste to 2.00 out of 255. A moving highlight can still give the repair away."
   ],
   "../tools/repair-pilot.py"
  ],
  [
   "fault",
   "Making the fault",
   "I kept the clean ear cup on the right so you can see exactly which details I distorted.",
   [
    "I use frames 12 through 43 at 16 frames per second. That gives me two seconds of helmet motion and leaves earlier footage to borrow from. I keep every original so I can check whether a repair actually puts the screws back.",
    "I center the fault at pixel (392, 155) in the crop. A radius of 46 pixels covers the screws and leaves the outer rim intact. At the center I sample 46 pixels right and 92 pixels up. That reaches a full disc diameter upward into the red helmet. I taper the offset linearly to zero at the edge so the surrounding metal stretches into the hole.",
    "I average absolute color channel differences against the clean frames inside that disc. The damage alone scores 14.52 levels on the 0–255 scale."
   ],
   "../tools/repair-pilot.py"
  ],
  [
   "paste",
   "Direct paste",
   "Look for the jump where the metal disc meets the helmet. I left the borrowed pixels at their original coordinates.",
   [
    "I use the same clean donor as the aligned pass, five frames back. At 16 frames per second that’s about 0.31 seconds, enough time for the helmet to shift while the same hardware stays visible. Using the same donor isolates the effect of alignment.",
    "I extend the mask seven pixels beyond the damage. That’s over twice the three-pixel standard deviation of my Gaussian blur, so the donor still covers almost all of the fault at its edge. I use the blurred mask to set the donor’s share of each color channel and take the rest from the damaged frame.",
    "The blend softens the cut but leaves the screws moving out of step with the rim. Inside the fault the mean channel error is 7.05 out of 255."
   ],
   "../tools/repair-pilot.py"
  ],
  [
   "fill",
   "Single-frame fill",
   "Watch the spot on the right where the two screws belong. I let LaMa guess what fills the hole.",
   [
    "I give the model a 512-pixel square so it can see the surrounding helmet as well as the ear cup. I clear the color channels inside a 48-pixel radius, two pixels beyond the warp. That gives me a clean margin while leaving the rim for reference. I scale the color values to the model’s 0–1 range and send the image and mask together.",
    "I process each frame separately and copy back only the pixels inside the hole. That keeps everything outside it intact. The model can continue a smooth surface over the gap, but it has no record of where the screws were a frame earlier.",
    "The mean channel error inside the original damage is 10.15 out of 255. The hard mask also gives this pass a sharper seam than the feathered donor repairs."
   ],
   "../tools/repair-pilot.py"
  ],
  [
   "flow",
   "In-between frames",
   "I slowed both views to half speed. Watch the extra step the screws take on the right while the left frame holds.",
   [
    "I estimate motion in both directions from the clean frames and store half the displacement on a 68 × 44 grid. I average the motion of each eight-by-eight block into one vector, cutting the count by a factor of 64. Sixteenths of a pixel preserve the tiny shifts of the screws.",
    "I interpolate the vectors at each pixel, sample the neighboring frames in opposite directions and average them at the halfway pose. For direct paste I use a separate local grid because the borrowed disc moves independently of the rim.",
    "One midpoint per interval takes the interactive scene from 16 to 32 updates per second. Here at half speed you see eight on the left and sixteen on the right. I score and inspect only the original frames."
   ],
   "field/motion.js"
  ]
 ],
 "meadow": [
  [
   "wind",
   "Wind across the slope",
   "I follow a gust across the slope. Even blades facing opposite ways lean together as it passes.",
   [
    "I sample the wind at each root in world space. I start with 1.52x + 0.64z to send the wave diagonally across the field, with crests about 3.8 units apart. That gives me several bands across the meadow. I subtract six turns over the 18-second loop to move a crest past each patch every three seconds. A slower bend across z breaks up the straight fronts.",
    "I give the gale a steady push of 1.7 so the 0.59 gust and 0.17 flutter can vary the lean without reversing it. The flutter runs 13 cycles per loop, just over twice the gust rate, so it keeps slipping out of step. I square the height fraction so the roots stay fixed and the midpoint gets a quarter of the tip’s sideways push. I turn that push back into each blade’s coordinates and bend its shadow to match."
   ],
   "lab/meadow.js"
  ],
  [
   "roots",
   "Building a clump",
   "I’ve isolated a small patch so you can see how the blades fan out from each clump.",
   [
    "I split a strip into five sections so I can bend it with just ten triangles. With y running from zero at the root to one at the tip, I bow it forward by 0.52y². Most of the bend comes near the top. I set the width to 1.02 − 0.68y − 0.32y² so the tip is just 2% as wide as the base.",
    "I turn each of seven blades by 2.4 radians from the last, close to the golden angle, to fill gaps around the clump. I scatter the roots within 0.055 units of the center, about one blade width.",
    "I reuse that strip for 8,000 clumps across a 15-unit square, about 36 clumps per square unit. I sink the roots 0.085 units below the height field so they still tuck into ground set 0.05 lower. A fixed seed keeps the variations in height, width and hue repeatable."
   ],
   "lab/meadow.js"
  ],
  [
   "ripples",
   "Circular gust",
   "I’ve raised the camera so you can follow the rings across the field. The tips rock back and forth as each ring passes.",
   [
    "I multiply horizontal distance from the center by 3.2 radians per unit. That puts crests just under two units apart, close enough to see several rings at once. I subtract 11 turns over the 18-second loop to send them outward. A crest passes about every 1.6 seconds, almost twice as often as the broad gust.",
    "I use 0.25 plus 1.32 times the sine of that phase. The small positive bias favors the prevailing wind while the larger swing lets the blades bend back against it. I square the height fraction to hold the roots still. I keep the bend axis the same across the whole slope so you see a ring travel through the grass without the blades spinning around the center."
   ],
   "lab/meadow.js"
  ],
  [
   "light",
   "Light through grass",
   "I’ve stopped the wind so you can see the yellow edges brighten as the camera passes the grass.",
   [
    "Hold a blade up to the sun and the thin edges glow. I aim the warm light from (−5, 4, −6) so it shines down from behind the clump as the camera skims past. I start my estimate of translucency at 0.33 and add up to 0.46 toward the tip and 0.2 toward either edge. That takes the outer tip nearly to one, three times the value at the base of the centerline.",
    "I scale the glow by the light reaching the back. I raise the viewing alignment to the fourth power so the strongest boost falls away quickly as I turn from the sun. I shade the crowded roots down to 11% brightness and lift the center rib by up to 14% so a subtle ridge shows on a flat strip."
   ],
   "lab/meadow.js"
  ],
  [
   "ground",
   "Ground cover",
   "I’ve lifted off the grass to show the patches of green and straw beneath it.",
   [
    "I divide the 120-unit ground into 340 steps each way. That gives me about ten steps across the shortest of the three waves I use for the nearby slopes, enough to round the crests. I plant the grass with the same height function. Between radii 6 and 20 I blend into longer hills so the change starts under the grass and finishes well beyond it.",
    "I repeat a 512-pixel grain texture 47 times, so each tile covers about 2.55 units and the little strokes stay fine. I mix in a rotated, warped copy at 52% so the two patterns have nearly equal weight and the repeats are harder to spot. I vary the color in broad patches with finer streaks and darken the foreground to suggest shade under the roots."
   ],
   "lab/meadow.js"
  ],
  [
   "haze",
   "Distant ridges",
   "I’ve left the sky and ridges in view so you can see the farther crest fade into the haze.",
   [
    "I wrap the field in inward-facing cylinders at radii 45 and 59, well beyond the grass. I lift the far crest by 2.5 units so it peeks over the nearer one. I shape each skyline with five broad rises and 13 smaller ones. I add 51 and 123 fine ripples for a ragged edge. With 512 steps around the ring I still get four steps per ripple at the finest scale.",
    "Distant hills lose contrast as more air lies between us and the hillside. I use exponential squared fog at density 0.026. At depths of 45 and 59 units that mixes in about 75% and 90% fog color, enough to separate the ridges. I fade the warm horizon into blue and raise the alignment with the sunlight to the eighth power to give the sky a broad glow around the light source."
   ],
   "lab/meadow.js"
  ]
 ],
 "fire": [
  [
   "flame",
   "Fire volume",
   "Look through the gaps near the tip. I wanted the flame to have depth from every angle.",
   [
    "I start at grate height, 0.89 units above the floor. My 3.5 × 3.55 × 3.5 box leaves room for the windblown tip. I divide each viewing ray inside the box into 84 steps, about 19 across the base on a straight pass. I stagger them from pixel to pixel to break up bands.",
    "I start with a radius of 0.398 inside the 0.52-unit burner radius to leave room for flicker. I subtract 0.236 per unit of rise, more than halving the width before I stretch the flame. I double the noise frequency three times, weighting the scales 0.46, 0.25, 0.17 and 0.12 so fine flickers trim larger folds.",
    "I color dense pockets yellow-white. An absorption multiplier of 51 fills the center quickly. I record depth at 3.5% opacity so the grate can cut into the faint edge, then stop at 99% when little light gets through."
   ],
   "lab/plume.js"
  ],
  [
   "jet",
   "Gas cone",
   "Watch the blue rim wrap the darker center. I took that shape from the inner cone of a gas flame.",
   [
    "In a premixed gas flame, the bright front wraps around the incoming fuel and air. I start my cone at a radius of 0.195 units, about half the open flame’s radius. I subtract 0.32 per unit of rise so the sides meet at about 0.61 before the flicker stretches them. I extend the shell 0.034 units on either side to keep it thin against the softer outer flame.",
    "I hold the cyan highlight steady. I keep it within 0.04 units of the resting cone and fade it between heights 0.45 and 0.7 to soften the point. I move the turbulence upward twice as fast as in the open fire to suggest a pressurized stream. In the full scene I turn both lights blue so the metal picks up the same color."
   ],
   "lab/plume.js"
  ],
  [
   "wind",
   "Wind shear",
   "The root stays on the grate while the tip swings sideways. I wanted you to feel the draft through the flame alone.",
   [
    "I took my cue from a flame in a crosswind. Hot gas rises and the moving air carries it sideways as it climbs. I shift the center 0.78 units sideways per unit of height. That puts the center nearly two base radii downwind after one unit of rise, while the displacement at the grate stays zero.",
    "I vary that slope by up to 0.12 so the tip can swing without reversing the draft. I fit nine swings into the 18-second loop for a gust every two seconds. I delay the sway by three radians per unit of rise before stretching it with the flicker. That puts the upper bend almost half a swing behind the lower one. I sample the turbulence around that moving center so the folds follow the bend."
   ],
   "lab/plume.js"
  ],
  [
   "smolder",
   "Smoke off the bed",
   "Watch the wisps peel apart above the coals. I raised the exposure to 2.6 to bring their faint edges into view.",
   [
    "Smoke spreads as it mixes with the air. I start the radius at 0.11 units to suggest a narrow source on the bed. I add 0.086 per unit of rise so the column nearly doubles in width as it fades. I bend it along two axes at nine and seven cycles per 18-second loop so the wisps keep changing direction.",
    "I weight fine noise at 0.49 and broad curl at 0.19 so small gaps can cut through the thin column. I shift brown toward gray over the first 0.38 units as the ember light falls away.",
    "I fade the smoke between heights of 0.34 and 1.28 units, scaling both with the flicker. That leaves a distinct root and a long, soft tip. I lower absorption from 51 to 12 so overlapping wisps stay translucent."
   ],
   "lab/plume.js"
  ],
  [
   "sparks",
   "Rising sparks",
   "I’ve turned up the spark size here. Watch the flecks drift apart and thin out in the crosswind.",
   [
    "I reuse 96 low-poly spheres to scatter sparks across the plume. I stagger their ages by 0.618034 of a cycle, a golden-ratio spacing that keeps neighbors from bunching into regular bursts. I give them seven to 13 trips through the 18-second loop. That mixes flights of about 1.4 to 2.6 seconds and brings each spark back to its starting age at the seam.",
    "I start around a radius of 0.265 units, halfway to the rim. I add 0.23 over each flight so the spread reaches roughly the rim. I carry each spark sideways by 0.78 times its rise to match the draft. I stretch its length from 2.2 to 5.2 times its width so the streak stays legible as the spark shrinks. I add their light where the flecks cross."
   ],
   "lab/plume.js"
  ],
  [
   "light",
   "Interactive firelight",
   "I’ve hidden the flame so you can watch the floor and metal catch the same uneven flicker.",
   [
    "I drive flame height and both lights with the same pulse. I fit 19 and 31 sine cycles into 18 seconds so a slow swell and quicker flutter drift in and out of step, then meet at the loop. I weight them at 0.13 and 0.082 so the swell leads and the combined swing stays within about a fifth of the base brightness.",
    "I put the main light above the rim, 1.47 units off the floor. An intensity of 24 and reach of 6 carry the light out to the barrels. I put a fill light at 0.47, halfway down the burner. Its intensity of 3.05 and reach of 2.75 lift the shadows close to the base.",
    "I use a 512-pixel shadow map per face to catch the burner silhouette. I refresh it when the source moves. Brightness alone leaves the shadow in place."
   ],
   "lab/plume.js"
  ],
  [
   "coals",
   "Ember bed",
   "I hid the point lights so you can see individual coals brighten under the rim.",
   [
    "I spread 110 small coals across the bed for a broken surface of glowing facets. I cycle through seven materials as I place them so each pulse reaches scattered patches. In Smolder I set the red-orange bed to 1.64 times the shared flicker, nearly five times its open-fire setting, to shine through the gaps.",
    "I start the dimmest group at 0.015 and add 0.04 per group so dull pieces sit beside hot ones. I give the groups four to ten pulses per 18-second loop and offset each by another radian so they start out of step.",
    "I vary each pulse between 20% and 100% to keep some heat between peaks. I boost the coals 3.4 times in Smolder to keep them visible against the brighter bed. I turn off their glow for the gas jet."
   ],
   "lab/plume.js"
  ]
 ],
 "flux": [
  [
   "threads",
   "Light filaments",
   "I hid the glass so you can follow the strands around all three bends of the knot.",
   [
    "I wind 320 fine ribbons around one closed path to build a luminous center. I drop to 190 when the shorter image dimension falls below 600 pixels. Each ribbon still spans about two pixels, so fewer strands keep the crossings from filling in.",
    "I start with a radius multiplier of 0.69, just outside the glass at 0.61. I add up to 0.73 times a random fraction cubed. That keeps half the additions below 0.092 and leaves a few strands free to wander well outside the bundle.",
    "I wrap the strands five times around the path to make them trade places between bends. I vary the twist three times, once per lobe, to bunch them up. I add their colors without writing depth so crossings brighten without one ribbon blocking another."
   ],
   "flux.js"
  ],
  [
   "core",
   "Glass core",
   "Follow the highlight around the bend. I shape the grooves so the reflection turns with the camera.",
   [
    "I combine a circle of radius 1 with a second circle of radius 2 turning twice as fast in the opposite direction. Their relative angle makes three full turns, giving the knot three lobes. I swing the depth 1.17 units either side of center three times around the loop to separate the crossings.",
    "I sweep a 48-sided ring along 320 steps, dropping to 192 on smaller images where the curves cover fewer pixels. I keep each ring perpendicular to the path. Three ridges around the ring get 16 sides each to round off the bevels.",
    "I tilt the surface normals with the slope of each ridge. Like polished glass seen at a glancing angle, the edges catch stronger reflections. That keeps the narrow bands of light visible with the glow off."
   ],
   "flux.js"
  ],
  [
   "trail",
   "Particle trails",
   "Trace a spark back along its curve. I wanted the tail to record the turn it just made.",
   [
    "I draw 8,300 particles to fill the space around the knot with fine streaks. I drop to 3,400 on smaller images to cut down on overlap. I keep eight positions per strip either way. That gives me seven short segments to follow a bend. I recalculate the moving knot at each earlier time so the tail follows the path the spark traveled.",
    "I set the trail control to 0.9 to exaggerate the arcs. I raise each spark’s random brightness value to the sixth power so only a few stand out. Above 0.965 I also stretch the time the tail covers, up to about 17 times its usual span. That reserves the longest sweeps for the brightest sparks. I narrow the tail to 18% of its original width as it fades to black, keeping the head easy to spot."
   ],
   "flux.js"
  ],
  [
   "pulse",
   "Travelling pulse",
   "I start two waves where you touch the glass. Watch them meet again on the far side.",
   [
    "On a tap I render a hidden image up to 128 pixels square. That keeps the data small enough to scan for the nearest visible patch of glass. Each pixel on the glass stores its place in one turn around the knot. Where two sections overlap, the closer one wins.",
    "I wrap that coordinate at the seam and send the fronts in opposite directions at 0.265 turns per second. Each covers half a turn in about 1.89 seconds, so they meet just before this clip ends.",
    "I multiply the distance in turns from each front by 56 before applying a bell curve. Just 1.8% of a turn away, the light has fallen to about a third of its peak. That gives me a narrow flash ahead of a softer colored wake."
   ],
   "flux.js"
  ],
  [
   "glow",
   "Light spill",
   "Look at the gap between two strands. I’ve isolated the light that spills into that space.",
   [
    "I fade the glow in as brightness rises from 0.009 to 0.17. That keeps dark gaps from lighting themselves while letting bright crossings spill into them. I halve each image dimension five times. One pixel on the last copy spans about 32 original pixels, so even a small blur reaches far beyond a filament.",
    "I weight the three tightest blurs at 0.49, 0.65 and 0.76 to keep the edges from drowning in glare. I give the two broadest layers 1.16 and 1.22 to bring up the faint wash as the light spreads.",
    "I use 1 − exp(−1.32 × color) to bring a channel at unit brightness to about 73%, leaving room for hot crossings to brighten gradually. I raise the result to the power of 0.81 to lift the faint fringe."
   ],
   "flux.js"
  ],
  [
   "shadow",
   "Contact shadows",
   "I’ve colored the contact shadows blue. Follow the edge where one loop of glass passes in front of another.",
   [
    "I compare each pixel’s depth with four diagonal samples 1.5 pixels away on each axis. Landing between pixels blends neighboring depths for a soft edge. I score how much nearer each sample is and start the wider search only when the average score passes 57%. Even two strong samples alone can’t trigger it.",
    "I check 12 directions, one every 30 degrees, to catch crossings at different angles. I stagger the near distances from 3 to 9 pixels and the far ones from 13 to 25 to soften the transition from tight creases to wider overlaps.",
    "In the finished shot I cut the surface color by up to 45% and the glow by up to 74%. The deeper cut keeps the blurred light from filling the gap that tells you which loop is in front."
   ],
   "flux.js"
  ]
 ],
 "eclipse": [
  [
   "shift",
   "Hot and cold light",
   "Watch the pale side stay bright as the gas turns.",
   [
    "I borrow two cues from fast-moving gas. Light from the approaching side shifts toward shorter wavelengths and can look brighter. At each disc crossing I compare the direction the gas travels with the direction back toward the eye. I exaggerate the Doppler shift with blue-white where the gas approaches and amber on the retreat.",
    "I scale the contrast by the inverse square root of radius to give the faster inner gas a stronger shift. I also boost the light on the blue side. As I tilt the view toward the pole, less of the motion points toward you and the contrast softens. I use the same rule on the arc over the top because it’s another view of the same gas."
   ],
   "eclipse.js"
  ],
  [
   "lens",
   "Bent starlight",
   "I took away the glowing disc so you can follow a star as it stretches around the shadow.",
   [
    "Gravity bends light. I imitate that by steering each ray inward using only the pull perpendicular to its path. I divide by distance squared to concentrate the bend near the center.",
    "I start the mass setting at 0.29 and add 0.57 times the lens control. That keeps some bending at minimum and nearly triples the pull at 0.86.",
    "I step by 0.177 times the current radius, roughly six direction updates per local radius of travel. Steps shrink near the hole. A ray aimed straight in from 10 units takes 13 steps to cross my shadow cutoff at 0.91. I allow 48 steps per pixel to accommodate longer curves while keeping the work bounded.",
    "Past 14 units I estimate the remaining weak bend in one go so the stars move smoothly across the cutoff."
   ],
   "eclipse.js"
  ],
  [
   "stars",
   "Star field",
   "I turned off the lens so you can see the stars before the light bends.",
   [
    "I divide viewing directions into four overlapping grids. I multiply the direction by 47 and 83 for the two coarser grids, lighting a few cell centers to make isolated landmarks. I roughly double the frequency twice more, to 183 and 394. I light more of those smaller cells but dim the stars so they don’t drown out the larger ones.",
    "I give each point a tight core and a faint halo. When a pixel covers a larger patch of sky, I widen the point and lower its peak so it stays visible without a jump in brightness. A mottled band behind the stars gives you a continuous shape to follow through the lens."
   ],
   "eclipse.js"
  ],
  [
   "disc",
   "Shearing gas",
   "I held the color shift steady so you can see the inner lanes outrun the outer ones.",
   [
    "I find where each ray step crosses the disc plane so I can catch even a paper-thin sheet. I start the gas at radius 1.85 to leave a dark gap and taper it out to 7.8 so the edge dissolves. I reduce the light getting through exponentially with the amount of gas, letting a second crossing show through thin spots.",
    "I divide the angular speed by radius to the power of 1.5. That gives the inner edge nearly nine times the outer rate, echoing how close orbits run faster. I add 1.93 times the natural log of radius to twist the lanes just under half a turn across the disc.",
    "I blend two clocks half a cycle apart so each can reset while invisible, before the winding squeezes the lanes into threads too thin to resolve."
   ],
   "eclipse.js"
  ],
  [
   "wake",
   "Orbiting wakes",
   "Follow the inner patch as it gains on the outer one.",
   [
    "I center the wakes at radii 2.64 and 3.96. That puts one near the bright inner lanes and leaves a clear band of gas between them. I spin them at 0.72 and 0.39 radians per second so the inner one gains about a fifth of a turn over this four-second clip.",
    "I measure radial and angular distance separately. I give the outer patch a wider falloff to match its larger orbit, then shift the angle with radius to bend each patch into a wake. I apply the same color shift and curved sightlines as I use for the whole disc. Watch for a second image of the same wake where the ray crosses the gas again."
   ],
   "eclipse.js"
  ],
  [
   "veil",
   "Edge-on haze",
   "I brightened the haze so you can see the gas hang above and below the disc.",
   [
    "I measure how far each ray segment’s midpoint sits from the gas plane. Inside a diffuse haze I draw a thin layer that comes into view as the camera approaches the plane. Its thickness scale starts at 0.025 units plus 0.005 times radius. That’s about 0.034 units at the inner edge, widening to nearly twice that at the outer edge.",
    "A steep ray can skip right over a thin layer. I widen the glow according to the segment’s vertical span and lower its peak to compensate. I weight the light by distance traveled, so a grazing ray picks up more glow as it runs along the layer. That keeps the edge visible when the flat disc nearly disappears."
   ],
   "eclipse.js"
  ],
  [
   "rim",
   "Light ring",
   "I turn up the lens strength to show how I move the bright rim outward.",
   [
    "Light can loop around a black hole and reach us in narrow rings. I suggest that edge with a drawn glow. I measure how close the original straight ray would come to the center. I start with my capture radius of 0.91 units and add 1.15 times the mass setting. That pushes the line roughly a unit outward per unit of mass to follow the growing shadow by eye.",
    "I fade the glow on both sides at exponential rates of 46 and 6 per scene unit. I tint the sharp line amber on one side and pale violet on the other to suggest the orbit. The fainter fringe reaches nearly eight times farther, keeping the ring visible when the line gets too fine to resolve."
   ],
   "eclipse.js"
  ],
  [
   "flare",
   "Inward flare",
   "I slowed down the flash from a tap so you can follow the ring as it tightens.",
   [
    "I start a luminous band at radius 3.57, far enough out to leave room for the collapse. I subtract 1.22 scene units per second so its center reaches the inner edge at 1.85 in about 1.4 seconds. I stretch that journey to almost three and a half seconds here so you can follow the secondary arc.",
    "I soften the band over roughly 0.17 units on either side so it reads as a thin streak even near the end. I ripple its brightness around the orbit and let the gas texture roughen the edge. Each bent ray samples the same flash at every disc crossing, so the extra arcs move with it."
   ],
   "eclipse.js"
  ]
 ],
 "bloom": [
  [
   "petals",
   "Unfurling petals",
   "I’ve taken the center out so you can see the outer petals spread while the inner ones stay cupped.",
   [
    "I turn each of the 56 petals by the golden angle, about 2.4 radians. Successive petals land far apart and later ones fill the gaps, building overlapping layers without straight seams. I taper the reach from about 1.94 to 0.64 units so the inner petals stay near the heart.",
    "I use 36 divisions along each petal, about six steps per ripple in the outline. The 20 divisions across the cup give me about five steps per ripple along the lip.",
    "I take the opening control from 0.22 toward 0.84. On its own that takes about 0.78 radians off the bend. I add up to 0.68 radians of curl toward the center, keeping the heart upright as the outer petals spread.",
    "In the interactive shot I delay the tap response by up to 0.14 seconds from center to rim and 0.09 more from base to tip. The motion rolls outward."
   ],
   "bloom.js"
  ],
  [
   "heart",
   "Stamens and seeds",
   "Watch the yellow tips overshoot and spring back when I tap the flower.",
   [
    "I pack 92 seed shapes with their centers spanning about eight seed widths, so they overlap into a dense center. I fan 143 stamens around it, varying their lengths to give the fringe a ragged edge. I square the distance fraction up each stalk so the midpoint gets only a quarter of the tip’s sideways push.",
    "I drive the kick with 0.095 × sin(13t) × exp(−3t), where t counts seconds after the tap in the scene. The 0.095 scale is just over half the usual outward lean of 0.17, enough for a visible spring. At 13 radians per second each swing takes about half a second. The decay leaves about a quarter of the amplitude each time. I stretch 2.5 seconds of motion over four seconds here so you can see the first rebound."
   ],
   "bloom.js"
  ],
  [
   "dew",
   "Dew drops",
   "I’ve darkened the petals so you can follow the pin of light across each bead.",
   [
    "I split the petal into 11 cells along its length. Across it I multiply the coordinate running from −1 to 1 by 3.2, giving me 6.4 cell widths over that shorter distance. I leave the first quarter of the petal bare to keep the crowded base clear. I take only random values above 0.81, roughly one cell in five, to leave dry patches.",
    "I shape each bead like a rounded cap in the petal’s own coordinates so it stays put as the blade bends. I set the refraction ratio to 0.75019 to model light passing from air into water. That bends the viewing ray toward the surface normal, shifting the veins you see through the drop. I raise the highlight to the 78th power to keep it tiny and add a second spot where light would gather on the far side."
   ],
   "bloom.js"
  ],
  [
   "light",
   "Light through petals",
   "I circle the light around the bloom. Watch the tips glow around the darker veins.",
   [
    "I wanted the look of a petal held up to the light. I start with a thickness of 0.91 and subtract up to 0.54 toward the tip. With exponential falloff that takes transmission from about 40% at the base to 69% at the tip before I add any detail.",
    "I add 0.31 times the vein pattern to put darker ribs through that glow. I keep the grain contribution down to 0.11 so it breaks up the surface without hiding the ribs. I multiply the green sepals’ thickness by 1.75 to keep them in deeper shade.",
    "For this view I double the warm transmitted light in all three color channels and remove the sky reflection so you can see the structure inside the petals."
   ],
   "bloom.js"
  ],
  [
   "shadow",
   "Overlapping shadows",
   "I’ve isolated the shadows so you can see the gaps between petals open and close as the light moves.",
   [
    "I draw the flower from the light’s point of view into a 1,024-pixel square depth map. Across a span of five scene units that gives me about three pixels across a stamen 0.015 units thick, enough to catch its thin shadow. I compare each surface point with the nearest depth the light sees.",
    "I average a three-by-three grid of comparisons spaced 0.0017 map widths apart. That’s about 1.7 pixels between samples, enough to soften stair steps while keeping narrow gaps visible.",
    "To keep a petal from shadowing itself, I nudge the point 0.004 units toward the light and 0.004 to 0.016 perpendicular to the petal. I use the larger offset at grazing angles where a small step across the map covers more depth. Too much would pull the shadow away from the edge."
   ],
   "bloom.js"
  ],
  [
   "burst",
   "Pollen release",
   "I’ve left the stamens visible so you can see the grains break away from the moving tips.",
   [
    "I release 164 grains across 143 tips, one from each tip and a second from 21 of them. I spread their starts over 0.15 seconds of scene time, about a third of the first swing. I calculate each tip’s position at the moment of release so the cloud won’t swing back with the flower.",
    "I vary the lifetime from 1.37 to 2.42 seconds so the cloud thins out in stages. I slow the outward push exponentially, using a decay rate of 3.6 per lifetime. That puts about 86% of the radial travel in the first half of each grain’s life, leaving the slower drift easy to see. I multiply the grains’ light by five here to bring out the faintest specks against black."
   ],
   "bloom.js"
  ],
  [
   "pollen",
   "Floating pollen",
   "I’ve taken the flower away and enlarged the pollen so you can follow a sharp speck as it drifts out of focus.",
   [
    "I reserve 164 of the 660 particle slots for the burst, leaving 496 for the slow drift. At lower resolutions I cut the pool to 350, leaving just 186 drifting grains to draw over one another. I stagger the grains across cycles of six to thirteen seconds so they drift at different speeds and fade away before they restart.",
    "At an image height of 800 pixels I enlarge the sharp grains from 3–6 pixels to 6–11 for this view. I ease in the blur between 0.18 and 2.3 scene units from the focus plane. That leaves a narrow band of crisp specks and gives distant ones up to 28 extra pixels of width. I fade their brightness by up to 84% so the broad discs stay faint."
   ],
   "bloom.js"
  ],
  [
   "garden",
   "Out-of-focus garden",
   "I wanted the little pools of light you see when you focus on a flower with sunlit leaves behind it.",
   [
    "I scatter discs on three grids with 3, 8 and 13 cells per frame height in this wide view. The coarse grid gives me broad patches and the finer grids tuck smaller glints between them. I turn each grid another 1.37 radians, just shy of a quarter turn, to keep the rows from lining up. I vary each disc’s size and position too.",
    "I soften each disc from a radius of 0.07 to 0.26 in scaled cell coordinates. I put a bright ring at 0.18, just over halfway through that fade, to suggest the rim of an out-of-focus highlight. I keep most glints blue-green and let only the highest random values warm to gold as the light sweeps across the garden."
   ],
   "bloom.js"
  ]
 ],
 "monolith": [
  [
   "charge",
   "Charging the gate",
   "I send the light around the ring against the slow turn of the stone.",
   [
    "I fit 33 blocks around a radius of 1.583 units. Each gets about 0.30 units of arc, just shy of its 0.32-unit width before I roughen the edges. That lets the stones interlock. I cancel their rotation when I draw the inlay so each diamond stays put.",
    "I turn the stone at 0.022 radians per second, barely a degree a second. For the light I start at 0.46 radians per second and add 0.72 times the strength setting. That takes the three bright crests from a steady sweep to more than twice the pace. Here a crest travels about five blocks in a second.",
    "I fade a tap exponentially at 2.6 per second. Less than a tenth of the flash remains a second later, so you can pick out the moving bands again."
   ],
   "monolith.js"
  ],
  [
   "aperture",
   "Through the portal",
   "I slide the camera sideways to show the falls shifting against the hills.",
   [
    "I trace each sightline to the tilted gate and keep hits within 1.519 units of its center. That reaches under the stone rim so the valley fills the gaps. In the full scene I compare that distance with the distance to the lake. Whichever surface I reach first gets the pixel.",
    "I start the new ray at that crossing, lifted 2.48 units. That puts the center 1.44 units above the river, high enough to see the water below the falls. I get the same parallax you see through a window. As I move sideways, nearby trees shift faster than the hills behind them.",
    "I allow 76 steps, shortening them near the ground to catch trees along the banks. If a ray skims a crest and uses up those steps, I give it up to 24 wider terrain checks to catch the hills beyond."
   ],
   "monolith.js"
  ],
  [
   "arcs",
   "Orbiting arcs",
   "I stripped away the stones so you can see both ends of each arc taper to a point.",
   [
    "I start 25 strips at intervals of 2.39996 radians. That’s the golden angle, a little over a third of a turn. It spreads the starts around the circle without stacking them on a few spokes. I leave enough space to pick out tails and match their pace to the charge.",
    "I vary the trails from 0.18 to 0.99 radians. The shortest read as sparks while the longest span nearly a sixth of the circle. I add four shallow waves per orbit to loosen the curves and shape the width with a half sine so both ends taper.",
    "I alternate the strips between 0.34 units in front of and behind the gate plane. A depth swing of 0.17 units lets them skim the stone faces. I let the stones interrupt the back strokes in the full shot so the light wraps around solid material."
   ],
   "monolith.js"
  ],
  [
   "orbit",
   "Floating stones",
   "I brightened the shadowed faces here so you can follow each stone as it turns.",
   [
    "I scatter 82 blocks around the gate for a broken halo with gaps of sky. I start the horizontal radius at 1.87 units, near the outer edge, and add up to 0.83 units. I square the random fraction before I multiply so half the stones tend to fall in the first quarter of that spread.",
    "I compress the vertical radius to 86.4% so the swarm stretches sideways around the circular gate. I swing each block up to 0.49 units in front of or behind the gate twice per circuit. That carries it across the depth of the rim and back as it tumbles.",
    "I let the radius drift by 0.14 units either way. A tap adds up to 0.21 units, a bigger outward kick that leaves every stone at the same angle."
   ],
   "monolith.js"
  ],
  [
   "leaves",
   "Leaf vortex",
   "I use the leaves to show the pull of the gate. Watch how quickly they turn edge-on.",
   [
    "I use 361 curved leaves to trace the spiral even when some turn away from the light. I drop to 192 on the lighter setting to nearly halve the geometry. I stagger the start times so leaves still fill the spiral.",
    "I shrink the spiral’s horizontal radius from 6.15 units to 0.31, carrying the leaves from well outside the ring to near its center. I squeeze the height to 64% so the stream sweeps in from the sides. I give each leaf 1.52 turns to circle the gate once and cross to the opposite side as it approaches the opening.",
    "I spin each leaf at 6.4 radians per second, about one turn a second. A second rotation at 3.7 radians per second plus the spiral’s own turn keeps changing its silhouette. I scale the leaf with a half sine to hide the jump back to the start."
   ],
   "monolith.js"
  ],
  [
   "wind",
   "Wind in the cloak",
   "I pinned the cloak at the neck and let the scarf carry the gust farther.",
   [
    "I wrap eleven folds around the cloak so several narrow ridges catch the light across the back. I square the distance down the cloth before applying the wind. That leaves the neck fixed and gives the midpoint just a quarter of the hem’s movement.",
    "I scale the billow by 0.21 per unit of wind. In a gust that lets the hem swing a good fraction of the cloak’s width. I use the same gust to stretch the scarf behind the traveler.",
    "I send a broad wave along the scarf at 3.7 radians per second and a smaller flutter at 5. That’s one rise every 1.7 seconds with a quicker ripple every 1.3 seconds. I fit more of the fine ripples along the cloth and cup the wide end to catch the light."
   ],
   "monolith.js"
  ],
  [
   "rain",
   "Driving rain",
   "I brightened the streaks here so you can see the rain lean as the wind picks up.",
   [
    "I place one drop in each cell of a 41 by 41 grid. At 1.92 cells per unit I cover just over 21 units across the lake with about half a unit between drops. I jitter the landing points and stagger their clocks to hide the rows.",
    "I cycle each drop 0.72 times per second through a height of 7.2 units. That gives me about 5.2 units of fall per second, enough to see the streaks sweep past the gate while still tracking a drop to the surface.",
    "I work backward from the impact point. At a wind strength of one I shift each drop 0.23 units upwind per unit of height. That tips the streak about 13 degrees from vertical. I scale that offset with each gust, keeping the landing point and clock in sync with the ripple below."
   ],
   "monolith.js"
  ],
  [
   "rings",
   "Ripples on the lake",
   "I slowed the ripples down and used brighter blue to show where each wave is strongest.",
   [
    "I spread each splash to a radius of 0.344 cell widths over one drop cycle. That keeps the disturbance close to the impact. The fine crests run a little faster, at 0.38 cell widths per cycle, so you can see them pass through the fading ring.",
    "I give the traveler’s ripples 44 radians of phase per unit of distance and subtract 3.3 radians per second. That packs in about seven waves per unit, creeping outward at 0.075 units per second. I damp them exponentially at 1.47 per unit so most of the movement stays near the feet.",
    "I send a tap outward at 3.8 units per second. At full speed it clears the opening’s radius in 0.4 seconds. In the full shot I add all three slopes to bend the same reflection."
   ],
   "monolith.js"
  ],
  [
   "mirror",
   "Lake reflection",
   "I wanted the reflected opening to show the valley through the gate, right down to the gaps between stones.",
   [
    "I mirror the camera across the lake and render the scene again with depth, so I can see which stones cover the opening from below. I halve both image dimensions to shade a quarter as many pixels before the ripples break up the detail.",
    "I divide each channel by one plus its value to fit bright gold into eight bits. I store the square root to give dark rocks more shades. I square the sample and divide by one minus that square to recover the light before applying the film curve once.",
    "I shift the reflected image with the ripples. I start at 2.04% reflection, about what you get looking straight down through air at still water. As the view skims the surface I increase that share, just as a lake reflects more sky when you lower your head."
   ],
   "monolith.js"
  ],
  [
   "wet",
   "Wet basalt",
   "I isolated the basalt so you can see the wet band where the lake meets the stone.",
   [
    "I scatter 172 pieces along the shore so low rocks fill the gaps between tall columns. I measure height above the lake at each point, keeping the wet line level even on sloping faces.",
    "I keep the base wet to about 0.025 units and blend to dry by 0.31. That puts the shortest rocks inside the splash zone while the tops of the columns stay dry. I vary the boundary across a 0.09-unit range with surface grain, enough to roughen the edge without losing the band.",
    "I darken the base color by up to 43% to make the damp rock stand out against the dry top. I raise the highlight exponent from 13 to 75 to concentrate the broad sheen into a sharp glint, like a thin film of water smoothing over rough stone."
   ],
   "monolith.js"
  ],
  [
   "storm",
   "Storm front",
   "I let the cloud cover slide past the jagged skyline while the ridges hold their shape.",
   [
    "I build five ridges on cylinders with radii from 49 down to 13 units, stepping inward by 9. Equal gaps in depth make the nearer silhouettes shift farther apart when I move the camera. I draw the farthest first and let each nearer ridge cover it wherever the rock rises above my sightline.",
    "I scale the peak heights with distance so the far ridges can still reach above the nearer ones. I mix more blue haze into distant rock to soften its contrast, like successive hills fading into mist.",
    "I sample broad patches of cloud in the direction I’m looking and bend them with finer noise to break up their edges. I drift that pattern sideways and upward and use the bolt’s flash to light the cloud texture and the mist below it together."
   ],
   "monolith.js"
  ],
  [
   "lightning",
   "Forked lightning",
   "I slowed the strike down so you can see the same forks light up twice.",
   [
    "I draw the bolts on a cylinder of radius 52, just beyond the outer ridge at 49 units. That puts the channels behind the cliffs in the full shot. I bend each path sideways with broad turns and fine jitter, then attach three forks at different heights so the split reads along the length of the strike.",
    "I use an 11.8-second cycle so the sky stays dark between strikes. I start two seconds into that cycle to open on quiet clouds in the full shot. I peak at 0.39 and 0.74 seconds on the storm clock. That leaves a clear dip before the shorter, weaker return.",
    "Lightning can flicker along the same path. I reuse the forks for both pulses and change them on the next cycle. Here I stretch 0.68 seconds over three seconds so you can follow the second flash along the same channels."
   ],
   "monolith.js"
  ]
 ],
 "orrery": [
  [
   "transit",
   "Lunar transit",
   "I timed the closest view to the moment the moon crosses the middle of the sun.",
   [
    "I use a 15-second orbit so the camera has time to approach and pull back in one loop. I subtract up to 0.8 radians from the orbital angle using the squared sine of half the cycle angle. That shifts the midpoint by about an eighth of a turn, slowing the approach and speeding the return, with the offset fading smoothly to zero at the seam.",
    "At 7.5 seconds the camera comes closest and I aim along the moon’s adjusted position. I give the moon a radius of 0.07 units, about a quarter of the sun’s 0.285. Because it’s closer, the moon covers about 38% of the sun’s diameter at the crossing. That gives me a bold silhouette with hot surface still visible on every side.",
    "I curved eight pairs of gold leaves over the blue globe. I turn the little compass face away from the sun so it faces the camera at alignment. The curved leaves echo the rose in the stained glass."
   ],
   "orrery-optics.js"
  ],
  [
   "sun",
   "Solar surface",
   "Watch the small bright flecks move across the larger orange patches as the globe turns.",
   [
    "I turn the surface with the roots of the bright arches. I vary the rotation with latitude so patches near the poles stretch and relax as the globe turns. I bend two layers of noise with the same broad pattern, then mix them at 66% and 34% to keep the large cells readable.",
    "I pick out bright threads where the finer layer passes through 0.49 in a hot patch. The face darkens as it turns away from the camera. I add a narrow band of emission at the edge so the rim still glows. I fade the finest granules as the globe recedes to keep those flecks from flickering."
   ],
   "orrery-instrument.js"
  ],
  [
   "loops",
   "Solar prominences",
   "I took the sun away so you can see where the little arches rise and curl back.",
   [
    "I anchor both ends of each arch on the rotating globe. A sine curve brings the height back to zero at each end. I vary the lift twice per turn and let the strands twist around the arch as it rises.",
    "I space fourteen groups around the sphere, turning about 137.5 degrees between groups to spread them out. Seven strands share each arch. I use 64 segments along each strand to follow the smaller bends near the crest.",
    "I shift the bright thread across each ribbon with moving noise. I scale the distance from that thread by 10 for the core and 2.8 for the glow. That makes the glow about three and a half times wider, so nearby threads light up the gaps between them."
   ],
   "orrery-observatory.js"
  ],
  [
   "halo",
   "Corona",
   "Look for the fine rays around the rim and the softer orange light beyond them.",
   [
    "I measure how close each sightline comes to the center of the globe. I start the glow at the sun’s radius of 0.285 units. I leave the middle dark here so you can see the edge of the corona.",
    "I use the same rotating coordinates as the surface to break up the light into rays. I fade the finest detail at a rate of 151 per unit and the widest glow at 4 per unit. That lets the soft light reach nearly 38 times farther than the sharpest streaks.",
    "I swell the glow at the 7.5-second alignment to frame the dark moon. With a width of 0.69 seconds, that extra light drops to just over a third within that interval on either side. A tap can trigger a separate swell."
   ],
   "orrery-observatory.js"
  ],
  [
   "sparks",
   "Solar sparks",
   "Watch the sparks shoot out, slow down and curl toward the floor.",
   [
    "I stagger 144 sparks with three-second lives. That gives me about 48 launches a second and five lives per spark in the 15-second loop. I keep each spark’s birth direction as the emitter turns. I vary launch speed from 0.36 to 0.92 units per second so some tips travel more than twice as far outward as others.",
    "I borrow the way embers slow and fall. Drag at 1.35 per second cuts the outward speed from launch to about a quarter in the first second. That lets a downward acceleration of 0.12 units per second squared bend the tips without overwhelming the initial spray.",
    "I stretch the enlarged strokes along their screen motion and fade them through the second half of each life so the reset stays hidden."
   ],
   "orrery-observatory.js"
  ],
  [
   "gimbals",
   "Nested gimbals",
   "Watch the inner ring turn as the outer one tilts. Both sets of pivots stay seated.",
   [
    "I usually revolve each closed metal profile in 192 steps, just under two degrees per step. That keeps the bevel highlights smooth in close-up. I place the outer pivots 34 degrees from vertical so the diagonal breaks up the symmetry of the dial.",
    "I sweep a narrow metal section along curved paths to build the openwork. Each pair of leaves meets at a point. As I turn the camera, you can see through the gap between them and catch a different reflection on each edge.",
    "I rotate the inner ring around its own pivots inside the outer ring’s moving frame. At 65% travel I give the rings similar swings of 0.52 and 0.46 radians so they rock together. At midcycle I add 0.34 radians of outer tilt and 0.96 of inner tilt. That lets the inner ring turn much farther while the outer ring frames it.",
    "I sweep the travel control here so you can see both rings go from rest to a wide swing."
   ],
   "orrery-instrument.js"
  ],
  [
   "windows",
   "Window light",
   "Look for the sunburst in the glass, then follow the blue and amber light down the steps and across the oak.",
   [
    "I drew the leadwork once at 512 by 1,024 pixels. Twelve petals surround a sixteen-point sun. Repeating the rose at four sizes gives the long panes a rhythm that echoes the points on the dial.",
    "I trace a line from each patch of floor back toward the window. Where that line crosses blue glass, the oak picks up blue light. The same drawing supplies the reflections on polished surfaces. I use a softer copy for the floor because the grain scatters the reflection.",
    "I hid the instrument and the haze for this view. Watch the reflection slide as the camera moves while the colored light stays on the wood."
   ],
   "orrery-glass.js"
  ],
  [
   "mist",
   "Window shafts",
   "Watch the dark gaps between the shafts as I swing the window light across the room.",
   [
    "I only sample the part of each sightline that crosses the beam. I split that distance into 24 steps and shift the first sample slightly from pixel to pixel. That breaks up the bands that evenly spaced slices can leave in mist.",
    "I look back through the glass at each step. I soften the leadwork as the light travels farther from the window. The stone opening clips the beam and the moving brass casts shadows into it, even with the instrument hidden from the camera.",
    "I vary the dust density in the beam and weight each sample by the distance between steps. I also let the light weaken on its way from the window and again on its way to the camera. I multiplied the shaft light by 2.4 here to show the faint edges."
   ],
   "orrery-observatory.js"
  ],
  [
   "dust",
   "Dust in the light",
   "I brightened the dust to show how the specks wink in and out of the light.",
   [
    "I scatter 1,100 grains through the room so a few stay in view even when the camera closes in. I offset their phases and move them on small closed paths. The 0.13-unit swing keeps each grain near its starting patch and brings it back with the instrument.",
    "A grain stands out when it crosses a shaft against a dark surface. I project each grain back toward the same window and brighten it near the rose. I also pulse its brightness twice per loop to suggest a turning flake. I enlarged the particles and multiplied their brightness by five for this view."
   ],
   "orrery-observatory.js"
  ],
  [
   "glare",
   "Lens glow",
   "I isolated the light that spreads from the bright patches and multiplied it by seven.",
   [
    "For this clip I sample four positions within each pixel over 0.42 of a frame at 24 frames per second. That gives me a 17.5-millisecond exposure. I check depth at each instant so the moon can cover a different patch of sun in the full shot.",
    "I use the brightest channel to decide how much light spreads. I ease the contribution in from about 0.22 to 0.88 in linear light so a bright red patch can glow without losing its color. I average three-by-three neighborhoods at half, quarter and eighth resolution.",
    "I add 4.5% of the quarter-size image and 5.5% of the eighth-size image to the shot. I tint the broader glow warm and compress the highlights after the mix to keep the shape of the hottest patches."
   ],
   "orrery.js"
  ]
 ],
 "redline": [
  [
   "trail",
   "Tail light trails",
   "Follow the outside corner of the car. I wanted the light to draw the turn the car just finished.",
   [
    "I borrowed the look of a long exposure. I trace both ends of each tail light and the center brake strip through earlier suspension poses. I project those paths through the current camera so the curve stays in the street when the view moves.",
    "I start with 0.62 seconds of history. I stretch that to 0.94 seconds as the car crosses the view and about 1.1 seconds on the return, so you can still see the bend as the car slows. I join 65 positions into 64 segments per ribbon. Even at the longest stretch that’s only 17 milliseconds between positions, keeping the turn smooth.",
    "I let speed and braking drive the brightness. I brightened the trails here to show the softer red spill through the spray."
   ],
   "redline-fx.js"
  ],
  [
   "smoke",
   "Burnout smoke",
   "Watch the rear wheels. I make the smoke denser on the side where more power goes into tire slip.",
   [
    "A sliding tire heats up as it rubs against the road. I estimate the power going into that friction by multiplying force by sliding speed. I divide the difference by the combined losses plus 2 kW. That extra weight keeps tiny differences near free rolling from making the smoke jump sides.",
    "I smooth the heat with a time constant of 44 milliseconds, about one frame of the film. That takes the edge off spikes while keeping the smoke quick to respond. I release 12 puffs per second per wheel, one every other frame. The growing ovals overlap into a rolling column. I leave room for 3.9 seconds of history so even the longest fade can finish.",
    "I trace each sightline through moving noise inside the oval and stop at the body or pavement. I boosted density here to reveal the edges."
   ],
   "redline-fx.js"
  ],
  [
   "sheet",
   "Low water sheet",
   "I kept the water close to the pavement so you can see daylight between the sheet and the wing.",
   [
    "I start a patch at each rear wheel 21 times per second. At that rate the next patch arrives in 48 milliseconds, while its neighbor is still spreading. I kick the water backward and give it 39% of the wheel’s forward and sideways motion so the car pulls the sheet partway into the turn. Drag quickly softens that kick.",
    "I give the sheet 41% of the smoke’s wind displacement so it stays tucked under the rising cloud. I start fading it after 0.31 seconds, once several patches overlap. I let it thin out until 1.27 seconds so the far edge stays soft. By the time I clear it at 1.4 seconds it’s invisible. I raised the density here to make that thinning edge easier to follow."
   ],
   "redline-fx.js"
  ],
  [
   "tread",
   "Water off the tread",
   "I wanted you to see the water ride up the tire shoulder before it lets go.",
   [
    "I start 42 patches per second per rear wheel, twice the rate of the low sheet. That gives me a new patch every 24 milliseconds to follow the tight curve. I divide tread travel by the tire’s 0.4-meter radius to get the angle. I let go at 1.48 radians, just shy of a quarter turn, so the water leaves below the hub.",
    "I give the loose water a little lift and let gravity bend its path back down. I start fading at 0.167 seconds and finish at 0.38 so the arc stays short. I clear each patch at 0.46 seconds, safely past that fade.",
    "I check the heat from 0.22 seconds earlier. That gives the first wet film a few frames to show before the hot tread dries out."
   ],
   "redline-fx.js"
  ],
  [
   "fan",
   "Front wheel spray",
   "I filled the gaps between the bright drops with a fine fan behind each front tire.",
   [
    "I aim the fan with the car’s heading and the wheel’s steering angle at release. During this turn I kick the water outward at 1.84 meters per second and back at 3.8 meters per second. That gives the jet about twice as much reach behind the tire as to the side. I add 37% of the contact patch velocity so it follows some of the slide.",
    "I release 36 patches per second per wheel. That gives me about 15 overlapping patches during the 0.42-second fade, enough to keep the fan connected all the way to its soft edge. I clear the spent patches at 0.45 seconds. I raised the density to show the changes in steering."
   ],
   "redline-fx.js"
  ],
  [
   "curl",
   "Diffuser curl",
   "I wanted a pocket of spray to roll up behind the axle as the car swings around.",
   [
    "I start a patch behind each rear wheel 18 times per second. That puts a fresh patch into the bend every 56 milliseconds. I drive the outward sweep with 1 − exp(−15t), where t is age in seconds. The pocket covers about 78% of that sweep in a tenth of a second, then hangs behind the car.",
    "I start with 41% of the wheel’s travel velocity and ease that toward 24% as the tail swings out. The car pulls ahead while the curl rolls up out of the low sheet. I let the pocket fill for 0.46 seconds and fade it by 1.33 seconds to soften the trailing edge. I clear it at 1.44 seconds, after it disappears."
   ],
   "redline-fx.js"
  ],
  [
   "bank",
   "Drifting bank",
   "I let the wheels escape their own wake. Watch the older cloud keep going as the car turns away.",
   [
    "I release seven large patches per second per rear wheel. By half a second each can span well over a meter, enough for neighbors to merge. I fade the main wall from 1.37 to 4.25 seconds so it still hangs over the road after the turn.",
    "I share the smoke’s budget of 48 slots per side. At seven patches a second I need only 33 of those to cover 4.7 seconds, comfortably past the end of the fade. I look up each wheel’s position, heading and work at release so I can jump straight to any frame.",
    "I damp the initial shove and let the crosswind carry the bank across the apron. I move the turbulence with it so the billows coast together."
   ],
   "redline-fx.js"
  ],
  [
   "spray",
   "Ballistic spray",
   "I enlarged the drops so you can follow the bright streaks out from the tires.",
   [
    "I split 5,600 possible streaks evenly across the four contact patches. That gives each wheel a dense burst even after I cull drops that hit the road. I pick the source at release so some rear drops can leave the underfloor lip without sliding across the gap from the tire.",
    "I pull both streams down at 9.81 meters per second squared to give them a familiar falling arc. I damp horizontal speed exponentially at rates of 2.3 per second for tire drops and 7.15 for finer underfloor spray. After a tenth of a second the tire drops keep about 79% of their horizontal speed while the mist has lost half.",
    "I stretch each drop along its flight and use water’s refractive index of 1.333 to set the reflection strength. The curved surface catches a thin line of sky."
   ],
   "redline-fx.js"
  ],
  [
   "exhaust",
   "Exhaust and steam",
   "I wanted the jets to hang in the air as the outlets moved away.",
   [
    "I use 72 slots in twelve groups of six. Each group covers both sides of the exhaust, steam vents and underfloor slots. I start a group 30 times per second. The jets fade by 0.386 seconds, just before I reuse the oldest group at 0.4 seconds.",
    "I start each patch at the outlet’s suspension pose at release. I give the exhaust a faster throw than the steam, then slow both as they mix with surrounding air. I make the steam denser so its shorter plume stands out.",
    "For the underfloor slots I divide the airflow by 0.036 square meters to estimate exit speed. That’s the area I give the two openings together. Pushing the same flow through a narrow gap gives the mist a sharp sideways kick. I raised the density for this view."
   ],
   "redline-fx.js"
  ],
  [
   "wing",
   "Wing mist",
   "I used the red mist under the wing to show which way the air crosses the car.",
   [
    "I place four patches around the rear lights so each side can show a low curl and a thin layer under the wing. I measure how far each lamp moves over 25 milliseconds, centered 24 milliseconds back. That gives me two past positions less than a frame apart so I can follow a quick reversal.",
    "I ease the low spray in as sideways speed rises from 3.1 to 6 meters per second in one direction. In the other direction I spread the upper layer more gradually, from 3.1 to 7 meters per second. That shared threshold leaves a quiet gap as the tail straightens. I lower the curl as the car turns faster and vary its brightness with the viewing angle."
   ],
   "redline-fx.js"
  ],
  [
   "tails",
   "Backlit spray",
   "I left the red pools behind the tail lights so you can see how the casing shades the spray.",
   [
    "I center each patch 8 centimeters below the middle of the lamp and 16 centimeters behind it. That puts the thickest water outside the casing while the upper edge still overlaps the light.",
    "I measure how closely the camera lines up with the lamp axis. I ease the backlight up from 0.80 to 0.966 alignment, about 37 to 15 degrees off axis. That lets the glow emerge gradually as the casing clears the view.",
    "I thin the spray as sideways speed rises from 7.1 to 9 meters per second. That saves the breakup for a hard sweep of air across the lamp, when I want the bright pool to fall away."
   ],
   "redline-fx.js"
  ],
  [
   "mist",
   "Settling mist",
   "I took the car away so you can see the water already hanging over the apron.",
   [
    "I anchor 18 overlapping patches behind the starting position and stagger their motion so the cloud rolls in place. I move each center up to 15 centimeters sideways and 11 vertically. Both shifts are less than half the smallest radius in that direction, so the cloud holds together.",
    "I give each patch one cycle per 15 seconds so it returns to the same spot at the loop. I fade the pocket from 1.37 to 3.3 seconds as the fresh wake takes over. I restore it from 13.4 to 14.6 seconds to leave a short hold before the cut. I kept the two small patches by the tail lights in this view and lifted the density."
   ],
   "redline-fx.js"
  ],
  [
   "beams",
   "Headlight beams",
   "I dimmed the body so you can see the rain catch the headlights along the hood.",
   [
    "I build each beam from eight overlapping patches. I start 17 centimeters ahead of the lamp and space the centers 33 centimeters apart. That puts the last center about 2.5 meters out. I give each patch a depth radius of 45 centimeters so the first reaches back to the lamp and the rest overlap enough to hide the joins.",
    "I widen the patches with distance and let the light fall away so the far end dissolves into the rain. I measure the distance to the car first and stop each sightline there. That lets the hood cut a clean edge through the mist. I boosted the density for this close view."
   ],
   "redline-fx.js"
  ],
  [
   "glare",
   "Lamp glare",
   "I wanted the glare to follow the bend in the headlight all the way around the nose.",
   [
    "I draw five light shapes facing the camera so the glow stays visible as the body turns. I give each front lamp and tail light its own shape and keep the center brake strip separate so it can brighten with the brakes.",
    "I project four points between each headlight’s ends. The five short segments follow the bends closely enough to keep the core off the painted lip. I measure the nearest distance to that path for every pixel.",
    "I let the core fall to about 37% of its peak just 17 millimeters from the line. That keeps the guide sharp inside the wider fringe. I vary the spill with lamp power and viewing angle and brighten it here for the close-up."
   ],
   "redline-fx.js"
  ],
  [
   "rain",
   "Falling rain",
   "I wanted the rain to read as fine lines behind the car and broad streaks near the lens.",
   [
    "I put one strike in each 22 cm square of a 128 by 128 grid. That covers about 28 meters across the apron. I vary the timing and shift the landing point up to 4.3 cm along each axis. That breaks up the rows while leaving enough room for the ring of water to spread inside its square.",
    "I work backward from each strike so the falling drop meets its splash at the same spot. At 8 to 10 meters per second the drop falls 15 to 19 cm during my exposure of 19 milliseconds. That draws a streak even against the dark bodywork. I tripled the tint and widened the strips by a quarter here to bring out the distant rain."
   ],
   "redline-fx.js"
  ],
  [
   "splash",
   "Pavement splashes",
   "I lowered the camera to catch the little kicks of water just above the asphalt.",
   [
    "I reuse the falling drop’s landing point and clock. In this close view I give the splash a sideways kick of 0.24 to 0.71 meters per second so the glints spread apart. I start with 0.4 to 1.05 meters per second of lift, then reduce it for a glancing hit. With gravity pulling down at 9.81 meters per second squared, even the highest arc stays under 6 cm.",
    "I turn the streak as the water falls back. I cap the exposure at 9 milliseconds, about half what I use for the falling rain, so the little kicks stay distinct. I shorten it again for a brand new splash so the streak starts at the road. I boosted the tint 32 times here to pick out the tiny glints."
   ],
   "redline-fx.js"
  ],
  [
   "impact",
   "Panel impacts",
   "I held the car still here so you can see each little crown open along the roof.",
   [
    "I spread 512 possible strikes across the exposed panels to keep rain on the roof even between bursts. Each spot gets about one strike a second and fades in under a fifth of a second, so only a fraction light up together. I launch four arms a quarter turn apart around the surface normal, the direction straight out of the panel. That makes a balanced crown even on a slope. I give a glancing hit less lift.",
    "In the moving shot I add the panel’s velocity at release. The water carries that motion while gravity bends its path down. I cut each arm when it crosses back through the launch plane. I use a single arm per strike in motion to keep the passing highlights sparse."
   ],
   "redline-fx.js"
  ],
  [
   "beads",
   "Beads and runoff",
   "I colored the water blue so you can follow the moving threads between the pinned drops.",
   [
    "I warp a grid of 79 cells per meter. The roughly 13 mm spacing leaves room between the tiny beads for the paint to show through. As a bead shrinks on screen I widen its soft profile and lower its peak so it keeps a little coverage without flickering.",
    "I give pinned beads a weight of 1.48 and the heads of moving drops 1.53 so they stand out about equally. I give the trails just 0.87 so they read as thin threads behind the drops. In close views I add another set of moving drops half a cycle later to fill the gaps as the first set fades.",
    "I reduce the water on sheltered panels and use its changing thickness to bend the reflection over the fixed paint."
   ],
   "redline-car.js"
  ],
  [
   "paint",
   "Paint and clearcoat",
   "I wanted the white reflection to run straight across the lettering.",
   [
    "I pack ivory, graphite and gold coverage into the red, green and blue channels of one texture, 1,024 pixels on a side. That gives the number and badge 512 pixels across apiece. Even the thin gold ring around the number gets nine pixels of width. I filter the coverage as the car recedes so those fine borders soften together.",
    "I give the printed ink a broader highlight than the polished badges. The gold on a badge colors the reflected light itself. I keep those finishes and the fine metallic flakes under a shared clearcoat so the overhead rails can sweep across a change of pigment without a break."
   ],
   "redline-car.js"
  ],
  [
   "axles",
   "Steering and wheel slip",
   "I hid the body so you can compare the steering angle with the spin of the rear wheels.",
   [
    "I use the steering rack angle to turn the inside front wheel farther because it follows the tighter circle. I track each wheel’s spin separately so the driven tires can turn faster than the distance they cover would suggest.",
    "I use 1,120 kg for this light car. That puts about 11,000 newtons on the tires before the fan adds downforce. I set the grip coefficient to 0.90 so each rear tire can push with up to about 90% of its load. The harder I ask them to drive, the less grip is left to hold the turn.",
    "I set the center of gravity 0.39 m up, just below the hubs, to keep weight transfer modest. I step at 240 Hz so each frame at 24 fps gets ten updates. I interpolate between saved poses to keep the spray lined up with the wheels."
   ],
   "redline-motion.js"
  ],
  [
   "brakes",
   "Brake heat",
   "I isolated the brake hardware so you can see the rotor stay orange after the yellow clamp glow drops.",
   [
    "I multiply opposing torque by the wheel’s angular speed to get braking power. A held wheel can still take pressure but adds no heat at zero speed. I update wheel spin ten times per film frame. I multiply power by that same 1/240 second so even a brief lockup cuts the heat input on time.",
    "I divide the braking work in joules by 6,200 to get the glow I add to each disc. That lets a sharp stop light the rotor quickly while a light touch adds only a fraction. I cap the glow at one so repeated braking can’t keep pushing it brighter.",
    "I cool the disc exponentially, faster as the tread speeds up. I use the remaining heat to dry the rotor. I boosted the orange disc glow ninefold and the yellow clamp glow fourfold here so the lingering heat is easy to compare with the pressure."
   ],
   "redline-motion.js"
  ],
  [
   "tracks",
   "Tire tracks",
   "I made the rubber pale so you can follow each wheel through the crossing paths.",
   [
    "I draw a strip behind each wheel with a new pair of edges every 1/24 second. That gives me a bend at each frame of the turn, with the strip running straight between poses. I use widths of about 30 cm up front and 33 cm at the rear to follow the wider driven tires.",
    "I soften the edges and vary the deposit across the strip to break up the solid band. I give the rear marks about twice the opacity of the fronts to emphasize the driven pair. I blend the strips where they cross and triple the opacity here to bring out those crossings.",
    "I hold the newest marks for 1.4 seconds and fade them away by 6.1 seconds. That leaves the last turn visible without filling the apron with every earlier pass."
   ],
   "redline.js"
  ],
  [
   "silt",
   "Raised road silt",
   "I brightened the ridges so you can see their raised edges interrupt the wet sheen.",
   [
    "I follow the same two runoff channels for the stain and the raised clay. Water carries loose grit along those paths, so I align the ridges with the bends and leave thinner deposits in the old wheel grooves.",
    "I cap the base height at 7 mm and vary the crest, keeping even the highest points under 9 mm. That’s enough to catch grazing light without turning the clay into stones. I use seven cross sections per ridge so I can taper both ends and shift the crest between them.",
    "I lower the clay where the tires pass and let the same rain strikes disturb the water on the ridges and road. I boosted the ridge color 25 times here to bring out the faint glints."
   ],
   "redline-mud.js"
  ],
  [
   "mirror",
   "Wet reflections",
   "I darkened the direct view to show how the rear lights stretch across the road.",
   [
    "I render a mirrored view and undo its display curve before lighting the water. A narrow lamp can fall between pixels in the half-size mirror. I sample each rear light in six sections, about 7 cm apart along the strip. That’s close enough for the glints to overlap and fill any gaps in the image.",
    "I shift the lookup with the road texture so neighboring patches reflect different parts of the lamp. I start at 2.037% reflection looking straight down, close to the response of water. I raise one minus the cosine of the angle from vertical to the fifth power. That holds the reflection near 5% even at 60 degrees, then brings it up sharply toward the horizon."
   ],
   "redline.js"
  ],
  [
   "ripple",
   "Puddle texture",
   "I tinted the broad pattern blue so you can see the breaks in the water against the car.",
   [
    "I scale the noise coordinates by 14 along X and 33 along Z. That gives the patches more than twice as much room to stretch along X. I center the noise on zero so the surface can tip either way. Here I show its absolute value to make both sides visible.",
    "In the full shot I layer in finer noise at 89 by 121 to break up the broad patches. I finish at 147 by 153 for a nearly even grain that scatters tiny glints in both directions. I also add long bands across the lane. I use that same roughness to vary the light and shift the mirror so the glints follow the breaks in the reflection."
   ],
   "redline.js"
  ],
  [
   "street",
   "Service lights",
   "I took the car out so you can trace the red rail down to its reflection on the apron.",
   [
    "I follow each viewing ray to the wall and the ground and shade whichever comes first. I space the main rail sections 2.16 meters apart with 1.58 meters of light in each. That leaves a gap of 58 cm, enough to separate each bar while keeping most of the run bright. I vary the spacing near the service bay to break the rhythm.",
    "I soften the spill around each fixture and let the rough water stretch its reflection. I use the same positions for the highlights on the body so the light sweeps over the car as it passes each bar."
   ],
   "redline.js"
  ],
  [
   "traffic",
   "Passing traffic",
   "I enlarged the view so you can pick out the roofline and the small lights on a passing car.",
   [
    "I stagger three vehicles along a 210 meter stretch that repeats every 15 seconds. That gives me a car about every five seconds, moving at 14 meters per second. The lights have time to clear the view between passes.",
    "I draw the near side of each car over a length of 4.45 meters to leave room for the hood and tail around the cabin. I raise the roof 65 cm above the 79 cm beltline so the windows stand out above the wheels. I taper the cabin at both ends and put the brightest patches near the bumpers.",
    "In the full shot I use the same position for the wet road so the glint follows its lamp even when the lamp is smaller than a pixel."
   ],
   "redline.js"
  ],
  [
   "shutter",
   "Shutter blur",
   "I switched off the lens effects so you can see the wing and wheels soften as the car passes.",
   [
    "I divide the exposure into intervals and render near the middle of each one. I project visible points between the ends of each interval and weight the samples by their share of the exposure. That lets the rim sweep farther than the hub as the wheel turns.",
    "With multiple draws I use up to 1/76 second here, about a third of a frame at 24 fps. That keeps the outline crisp. I taper the blur to zero over nine frames so the edges sharpen gradually as the car leaves this pass.",
    "Later in the film I open up to 1/48 second on the close pass, half a frame, to blend fast detail across a longer arc. With a single draw I limit the sweep to 1/112 second to reduce gaps where an edge uncovers a hidden surface."
   ],
   "redline-post.js"
  ],
  [
   "optics",
   "Lens scatter",
   "I quadrupled the light spreading from the headlights so you can see the diagonal streaks.",
   [
    "I sample the bright parts of this exposure at three levels of blur. Each whole step doubles the width covered by a sample. At level 1.45 I use a weight of 0.133 for a tight glow around the lamp. I give level 2.65 a little more weight at 0.142 to carry the glow into the mist. At 4.15 I cut the weight to 0.065, less than half the middle layer, so the broad wash leaves the shadows dark.",
    "I add directional streaks and ease back the glow where the image is already out of focus. I multiply the extra light by the room left before each color channel reaches white. That gives the streaks space to show against the dark road while protecting detail in the lamp."
   ],
   "redline-post.js"
  ]
 ],
 "walker": [
  [
   "gait",
   "Picking a foothold",
   "I hid the body so you can see each foot swing toward its gold landing ring.",
   [
    "I stagger two sets of three legs by half a cycle. Each tripod stays planted for 59% of the cycle. At each of the two handoffs, I have 9% of a cycle to transfer weight before the old tripod lifts.",
    "I rank nearby patches by distance, slope and roughness. A smooth incline can support a shoe where a sharp crest would leave it rocking. I penalize reach beyond 2.46 m to keep some bend in the 2.62 m leg, and horizontal hip-to-ankle distances below 1.55 m to avoid folding the cylinder too tightly.",
    "I fix the target in route coordinates at lift-off so a turn can’t drag it sideways. A squared sine eases the lift at both ends. The 27 dots under the tilted shoe sample each of its three pads in a three-by-three grid, catching bumps the center misses."
   ],
   "lab/surveyor-support.js"
  ],
  [
   "drive",
   "Hydraulic drive",
   "Watch the silver rod slip into the sleeve as the knee folds. Both ends stay pinned.",
   [
    "I use the hip-to-ankle distance and the two fixed leg lengths to find the knee angle by the cosine rule. The cylinder pins sit 0.72 m up one link and 0.82 m down the other, far enough from the hinge to turn a small bend into visible travel. I use the same angle and those two distances to find the spacing between pins.",
    "I aim the barrel along the line between the pins. I split the change in spacing equally between the 0.508 m sleeve and the 0.535 m rod. At 2.46 m of leg reach, that still leaves about 13 cm of sleeve inside the barrel and 10 cm of rod inside the sleeve. The collars slide with the metal and keep their shape."
   ],
   "lab/surveyor-drive.js"
  ],
  [
   "load",
   "Weight and grip",
   "I marked the center of mass with a white ball. Taller bars mean more weight on that foot. Red means it’s slipping.",
   [
    "I gave the walker a mass of 1,500 kg. At lunar gravity of 1.62 m/s² that’s 2,430 newtons of weight. I scale the bars at 850 newtons per meter so an even share across three feet stands just under a meter tall.",
    "I shift the center of mass 31 cm across the chassis to favor the nearer feet. I distribute the weight so the feet balance the turning effect of that offset, then blend between tripods during each handoff.",
    "I set the friction coefficient to 0.07 so a rise of just 7 cm per meter reaches the grip limit. On steeper patches I calculate downhill acceleration from touchdown and cap the slide at 14 cm to keep the ankle within reach. The red bar shows how much support I’m still asking for."
   ],
   "lab/surveyor-support.js"
  ],
  [
   "suspension",
   "Chassis stability",
   "Watch the dome as the feet cross the rocks. I let the deck follow the hill and leave the sharp bumps to the legs.",
   [
    "I average five ground samples 0.52 m apart across the route. That spans just over two meters, so a rock under one sample contributes only a fifth of the row. I blend four rows a meter apart with a cubic spline, a smooth curve that lets the deck rise before a crest and settle gradually beyond it.",
    "I model three supports as springs, each rated at 6,900 newtons per meter. At 1,650 kg the walker compresses them about 13 cm under lunar gravity, nearly twice the sag at the usual 840 kg.",
    "I offset the center of mass 36 cm to load one side and shift the chassis about 3 cm the other way. I keep the projected center of mass inside each supporting triangle. Otherwise a foot would have to pull on the ground to balance the machine."
   ],
   "lab/surveyor-support.js"
  ],
  [
   "route",
   "Choosing a route",
   "Follow the dotted line. I let the legs climb low shelves and steer the whole machine around tall blocks.",
   [
    "I use a seed to place a block near the middle of each 24 m stretch. That leaves room for an 18 m detour with straight track between turns. I set the steering threshold at 0.72 m, above the roughly half-meter shelves and well below the big blocks here.",
    "I add 3.34 m to the block radius to clear the legs and pads as they swing out past the chassis. I pick the nearer clear side and ease out over nine meters, then back over the next nine. I follow the tangent of a cosine curve so the walker faces straight ahead at the widest point and at both ends, with no snap in the steering."
   ],
   "lab/surveyor-ground.js"
  ],
  [
   "terrain",
   "Lunar terrain",
   "I took the walker out so you can see the shelves, crater rims and little stones passing underneath it.",
   [
    "I drew on Apollo 11 surface observations for the shallow bowls, raised rims and partly buried fragments. I use smooth seeded noise for broad slopes and scatter craters in 3.6 m cells so the larger rims span several shoes. Smaller 1.45 m cells put more stones within stepping distance. The same seed brings them back in the same places.",
    "I break up the big blocks with two layers of noise. I fit three broad variations across each rock radius to break up the faces and seven finer ones to chip the edges.",
    "I space vertices 12.5 cm apart in the walking lane to get several samples under each shoe. I calculate foot contact and stone bounces on the visible triangles. At a sharp lip the smooth terrain underneath can otherwise leave a foot floating above the mesh."
   ],
   "lab/surveyor-ground.js"
  ],
  [
   "chips",
   "Kicked stones",
   "I hid the floor but kept its collision surface. Watch the chips skip at different heights and roll downhill.",
   [
    "I scatter ten stones per footfall from a ring 21 cm out, about midway along the tread. That leaves gaps to follow individual skips. I favor small radii between 7 and 31 mm so a few large pieces stand out among the grit.",
    "I launch them upward at 0.17 to 0.63 m/s. Under lunar gravity of 1.62 m/s² that gives an ideal rise of about 1 to 12 cm. At 30 updates per second I get roughly 23 steps through a high hop on level ground.",
    "I sample slope across 10 cm for the bounce direction. On hard hits I reverse 29% of the speed perpendicular to the ground for smaller hops and trim horizontal speed by 6% per contact to slow the roll. I turn each stone by distance over radius and cache 2.3 seconds of motion through the final fade."
   ],
   "lab/surveyor-dust.js"
  ],
  [
   "dust",
   "Footfall dust",
   "Watch the dust curl toward the lifting ankle. I kept the leg in view so you can trace the puff back to the strike.",
   [
    "I start sixteen soft puffs on a ring 18 cm from the center of the foot, close to the tread. They overlap enough to form a ragged edge. Each puff follows the ground. I vary the spread around the ring and use a square root for the expansion. That gives me half the spread in the first quarter of the puff’s life, then a slower drift.",
    "I let each puff fade over 1.73 seconds, long enough to linger through the next lift. I pull nearby dust up and along with the ankle, weakening that pull exponentially with distance squared so the trailing edge stays behind.",
    "I added the curl for clarity. On the Moon there’s no air current to carry the dust along. The grains would follow their own arcs."
   ],
   "lab/surveyor-dust.js"
  ]
 ],
 "smoke": [
  [
   "blast",
   "Boiler rupture",
   "I slowed the first second of the rupture so you can see the flash fade inside the rolling gas.",
   [
    "I set the break at 13.9 seconds. At 24 frames per second that leaves the shell intact on frame 333 and puts the flash on 334, just ahead of the bass hit. I build up light and absorption along each viewing ray, stopping at solid surfaces in the full shot.",
    "I use 1 − exp(−kt) for the expansion, with t in seconds since release. I set k to 4.3012 for the initial kick and 2.0976 for the main roll. After half a second the kick has reached 88% of its travel and the roll only 65%, so the outer mass keeps growing.",
    "I fade the flash with exp(−4.5t). Its strength falls to about 11% in that same half second, before I factor in the bass. That lets the darker folds show through."
   ],
   "lab/boiler-fx.js"
  ],
  [
   "tear",
   "Splitting the shell",
   "I took the fire away so you can see the bright seam just before the barrel jumps.",
   [
    "I start the seam 1.276 m above the floor on a shell with a 1.323 m radius. That puts the tear about a quarter of a radius below the centerline, clear of the lower fittings. I let the cut edges curl while the riveted ribs hold the plates like hinges.",
    "I key short recoils at frames 322 and 327, then pull hard at 332. At 24 frames per second, each five-frame gap gives the metal about a fifth of a second to spring back before the next tug.",
    "I stretch the lift over a 1.125-second parabola. The barrel rises 1.025 m, most of its radius, and hangs near the top while the plates peel back. I let the rocking die away as it drops back toward the saddle."
   ],
   "lab/boiler-vessel.js"
  ],
  [
   "embers",
   "Steel spark shower",
   "I boosted the spark light sixfold so you can follow the low spray across the deck.",
   [
    "I put 12,288 sparks in the high fan and 4,096 in the low spray. That gives me a dense burst overhead and space to see the brighter streaks bounce below.",
    "I start the flights 0.063 seconds after the split, staggering the high sparks over 0.322 seconds and the low ones over 0.411 to keep the deck lit longer. I bring their light up from 0.12 to 0.36 seconds after the split so they emerge from the flash already moving.",
    "I use gravity at 9.81 m/s² to time each bounce and brighten the spark at impact. Before contact I multiply horizontal speed by exp(−3.55t), with t in seconds of flight. Speed halves in about a fifth of a second, so the last 0.019 seconds of travel draw a long streak at launch and a short dash near the bounce."
   ],
   "lab/boiler-cinders.js"
  ],
  [
   "shards",
   "Flying fragments",
   "I hid the room so you can follow the heavier pieces through the air.",
   [
    "I scatter the smaller chips over the first 0.23 seconds, while the barrel is still climbing. I take each launch point from the moving seam or front plate at the instant the chip breaks free. I solve the arc under gravity so I can scrub straight to any point in the flight.",
    "I let a bouncing fragment keep 31% of its vertical impact speed and then 26% of that on the next hop. Since bounce height scales with speed squared, the second hop reaches only about 7% of the first. I give the thin low shard a separate skid so it lands flat.",
    "At a wall I send the fragment back by 32% of the distance it would have traveled through the wall. That keeps the return short. At the floor I check the rotated shape so a tumbling corner can lift the piece clear of the deck."
   ],
   "lab/boiler-motion.js"
  ],
  [
   "bounce",
   "Light on the room",
   "I hid the fireball to show where the flash lands on the room.",
   [
    "I bring in 14% of the pulse over the first 0.023 seconds, fast enough for a glint on frame 334. I start the remaining 86% at 0.019 seconds so the rises overlap. I let it build until a quarter second after release and vary it with the bass, bringing the room up to full brightness around frame 340.",
    "I multiply the pulse by 250 for the main lamp and 75.3 for the near post. That gives the post about a third of the main lamp’s strength. I ease it in from 0.009 to 0.076 seconds so it catches up just after the glint.",
    "I fade the pulse at 2.72 per second after the peak. That halves the underlying light in about a quarter second, letting the floor detail return while the gas still glows."
   ],
   "lab/boiler.js"
  ],
  [
   "steam",
   "Front steam jet",
   "I stripped away the casing to show where the narrow jet starts to fray.",
   [
    "I anchor the outlet at (0.03, 2.36, 2.58) meters in the vessel’s coordinates. That puts the jet just off center at the front fitting. I open it at 1.53 seconds so the steam starts during the gauge shot.",
    "I delay the flow by z × (0.042 + 0.02z) seconds at distance z in meters. The first meter takes 0.062 seconds and the next takes 0.102. I wanted the leading edge to slow as the jet draws in surrounding air.",
    "I shorten the reach from about 2.43 to 2.13 m as the opening rush subsides. I increase the turbulence toward the tip so the flow breaks into wisps while the outlet still reads as a tight stream. In the full shot I start shutting it off at 7.244 seconds, just before the overhead jets close."
   ],
   "lab/boiler-fx.js"
  ],
  [
   "valve",
   "Twin relief jets",
   "I kept a gap between the jets at the valve so you can see them merge overhead.",
   [
    "I center the pair at (−0.455, 3.49, 1.05) meters on the relief fitting. I start both jets at 4.04 seconds alongside the first furnace puff. I begin closing the higher outlet at 7.465 seconds, just before the next puff. I give the lower one a 0.123-second head start so the trails thin out separately.",
    "I give the jets 2.75 m of reach to bring them up to the ceiling. At height h in meters above each outlet I set the radius to 0.021 + 0.09h + 0.022h². The mouths are 0.22 m apart, leaving a clear gap. A meter up, each radius is about 0.13 m, enough for the edges to overlap. I use the same moving turbulence in both streams to tie them together."
   ],
   "lab/boiler-fx.js"
  ],
  [
   "stack",
   "Smoke under the roof",
   "I tinted the smoke blue to show how the dark flue stream spreads under the roof.",
   [
    "I put the flue at (−0.38, 5.19, −0.49) meters to match the stack. With the roof at 6.25 m, the smoke has barely a meter to rise before it hits the ceiling. I switch from height to distance out from the flue to carry that motion sideways.",
    "I widen the bank from 1.71 to 3.73 m between 7.65 and 12.21 seconds. That more than doubles the reach of the smoke as the camera pulls back in the full shot. I let the top run ahead of the underside so the edge curls back under itself.",
    "I take up to 38 samples per viewing ray to catch the narrow throat and broad folds above it. I stop at 99.4% opacity, when less than 1% of the light behind the smoke can get through."
   ],
   "lab/boiler-fx.js"
  ],
  [
   "cloud",
   "Condensation",
   "I isolated the pale steam and the warmer exhaust climbing past it.",
   [
    "I trace three regions around the seam, door and crown. I keep the side vents attached to the barrel and let the mist follow its curve. I thin the heavy skirt of droplets from 8.14 to 10.92 seconds to suggest less steam condensing as the steel warms.",
    "I shape the rising exhaust in room coordinates so the folds can drift away from the door. I start its radius at 0.346 m and add 0.082 m per meter of rise. That nearly doubles its width over a four-meter climb, suggesting the hot flow mixing with the air.",
    "I skip viewing rays that miss all three regions. I take up to 48 samples along the rest to resolve the separate veils. I keep at least 0.079 m between samples so even a short path through the mist costs only a handful of steps."
   ],
   "lab/boiler-fx.js"
  ],
  [
   "floor",
   "Settling exhaust",
   "I tinted the haze blue so you can see the low pocket filling under the door.",
   [
    "I center that pocket at (−0.137, 0.543, 2.581) meters to tuck it just forward of the grate. I give it horizontal radii of about 1.09 m and a vertical radius of 0.64 m. That spreads it across the deck with its lower edge just below the floor.",
    "I fade it in from 3.23 to 4.32 seconds so the haze has time to gather around the first furnace puff. I warm its light from 8.61 to 12.75 seconds to carry the firelight into the pressure buildup.",
    "I find where the viewing ray enters and leaves each oval and sample the density halfway along that path. A ray through the middle travels farther through the haze than one grazing the edge. That gives me a dense center and a soft outline with one sample per pocket."
   ],
   "lab/boiler-fx.js"
  ],
  [
   "furnace",
   "Furnace blowback",
   "I isolated the first furnace puff so you can see the plume turn upward as the push fades.",
   [
    "I bring the first push up from 3.841 to 4.022 seconds at the grate. That gives the bright front a head start on the draft pushing the cinders. I ease the push down from 6.65 to 7.04 seconds, taking about twice as long to let the hot tail curl upward.",
    "I delay the push more with each meter of travel. On the first surge the front covers the first meter in about 0.07 seconds and the next in 0.21. That gives me a jet that slows as it mixes with cooler air and keeps moving after the flow at the grate weakens.",
    "In the full shot I bring in a second puff from 7.648 to 7.984 seconds. The slower rise and a quicker falloff in orange light make this one look weaker and sootier."
   ],
   "lab/boiler-fx.js"
  ],
  [
   "cinders",
   "Furnace cinders",
   "I widened the cinder trails so you can see them flatten as the grate breathes out.",
   [
    "I spread 68 strokes across the grate around (0, 1.03, 2.22) meters. I stagger their ages so several bright coals can cross the opening at once without filling it with a sheet of light.",
    "I run each stroke at 0.97 cycles per second, giving it about a second to rise and fade. I square its fraction of the cycle for the lift, so halfway through it has climbed only a quarter of the way. At full draft I cut the lift by 55% and push the coals forward to flatten their arcs.",
    "I draw back 0.018 of a cycle, about 19 milliseconds. That shows the direction of the fast coals while the slower ones still look like points. I fade the light as the coals climb."
   ],
   "lab/boiler-cinders.js"
  ],
  [
   "heat",
   "Heat shimmer",
   "I exaggerated the shimmer so you can see where the hot air bends the view.",
   [
    "I center the distortion 0.46 m above and 0.16 m ahead of the hearth light. That puts the strongest bend just outside the door where the rising air crosses the metalwork. I taper it toward the edges.",
    "Light bends as it crosses uneven layers of hot and cool air. I mimic that with nested waves that shift the image by different amounts across the column. I set the main wave to 14 radians per second, about one ripple every 0.45 seconds, so the metal edges keep wavering.",
    "I start with offsets of 0.0021 of the frame width and 0.0027 of its height to keep the shimmer subtle. Here I use 0.011 and 0.014, about five times stronger. I reduce the bend with distance and check depth at the displaced pixel to protect foreground metal."
   ],
   "lab/boiler-post.js"
  ],
  [
   "dials",
   "Pressure needles",
   "I staggered the three hands so you can pick out the first rebound.",
   [
    "I set the near needle’s angle at 24 frames per second so I can shape the fast reversal frame by frame. Between frames 55 and 62 I blend into a longer track with ten readings per second. The needle is easing back by then, so I can space the readings farther apart.",
    "I advance the two smaller hands by 0.79 and 0.58 of a frame during the rebound. Both turn a little ahead of the large hand, close enough to feel like one jolt passing through the bank.",
    "I give the smaller hands a quick opening twitch with a 3.2-degree amplitude at 59 radians per second. I fade it with exp(−13t), with t in seconds, so after two cycles only about 6% remains. The hiss and bass drive the later rattle."
   ],
   "lab/boiler-dials.js"
  ],
  [
   "focus",
   "Pulling focus",
   "I removed the gas so you can follow the focus from the gauge markings to the steam valve.",
   [
    "I project the focus mark onto the camera’s forward axis to get distance S. That keeps a whole plane sharp. I derive focal length f from the field of view and a 65 mm horizontal gate. A wider gate needs a longer lens for the same framing, increasing blur away from the mark.",
    "I use the thin-lens blur diameter f² × |1 − S/z| divided by N × (S − f), where z is object depth and N is the f-number. The blur grows on either side of the focus mark.",
    "I open from f/2.25 to f/0.86 between 1.5 and 3.58 seconds as the camera leaves the gauges. That change alone multiplies the blur diameter by about 2.6, helping the valve stand out. I check depth when gathering colors so the background stays off the sharp needle."
   ],
   "lab/boiler-post.js"
  ]
 ],
 "water": [
  [
   "entry",
   "Stone impact",
   "I’ve hidden the surface and slowed the impact so you can see the stone drop through its crown of spray.",
   [
    "I start the close-up at 5.51 seconds, just a fifth of a second before the strike at 5.72. I sample wave height at impact to anchor the splash to the moving surface. The stone’s 11 cm reference radius sets the size of the crown around it.",
    "I let gravity accelerate the stone until it hits. Underwater, I give its sideways speed and spin a 0.13-second decay time. Both drop to about a third in that time, giving the stone a little follow-through as the water slows it down.",
    "I let the crown spread for up to 0.39 seconds so the sheets give way to spray. I stretch each drop along its path out of the fan and remove it on return to entry height. I scale upward speed by the square root of intensity so doubling intensity doubles the rise under gravity."
   ],
   "lab/entry.js"
  ],
  [
   "swell",
   "Moving surface",
   "I’ve lit the waves from the side in blue so you can see the little ridges crossing the swell.",
   [
    "I start with a 10-meter square and divide each side into 244 steps. That puts vertices about 4 cm apart around the pool. On mobile I use 174 steps, about 6 cm apart, to halve the triangle count. Past 4 meters from the center along either axis I stretch the grid to cover distant water.",
    "I sample the 18-second loop of wave heights at the same time as the spray so both move together. I read heights 4.5 cm on either side of each point for the tilt across two desktop cells.",
    "I bend ten short wave trains around the swell, each traveling at its own speed. I add moving noise at 9 and 12 cells per meter for chop about a hand’s width across. At 39 and 43 cells per meter the flecks are only about 2.5 cm across, smaller than the grid spacing. I tilt each pixel’s surface direction to catch them in the light."
   ],
   "lab/water.js"
  ],
  [
   "lip",
   "Breaking crests",
   "I’ve isolated the curling sheets so you can see the lip swing out over the water.",
   [
    "I give each breaker its own sheet because an overhang puts two heights above the same spot. On desktop I use 32 steps across the crest, about four for each of the tightest ripples along its edge. The 18 steps around the curl turn about 15 degrees apiece at full reach, keeping the profile smooth.",
    "I ease the sheet up over 0.22 seconds so you can see it gather. By 0.41 seconds the lip has curled out and I start pulling it down. I square the distance fraction along the fold so the midpoint gets just a quarter of the pull at the tip.",
    "I stagger the collapse along the crest so it travels sideways. I reserve space for ten sheets in one mesh to cover overlapping breaks."
   ],
   "lab/surf.js"
  ],
  [
   "foam",
   "Surface foam",
   "I’ve left the pale wash visible so you can follow the foam as the water pulls away from the rocks.",
   [
    "I add foam where waves trap air and a fringe where water meets stone. I track the high-water mark over six quarter-second intervals, enough to follow 1.5 seconds of retreat. I lower older marks so the fringe can drain.",
    "I start adding foam when the surface falls 8 mm below that mark to ignore small fluctuations. At a 13 cm drop I give the retreat its full weight, leaving a clear trail where the water pulled back.",
    "I move two copies of the foam texture with the current on a 1.5-second cycle. They take turns fading out so each can reset before it stretches too far. I ease the red channel from 0.46 to 0.86 to pick out bright threads with soft edges and gaps between them."
   ],
   "lab/water.js"
  ],
  [
   "spray",
   "Crest spray",
   "I’ve enlarged the spray so you can see the drops peel away along the falling lip.",
   [
    "I place the release line 18 cm ahead of the breaker’s origin, then add 81% of its height scale to follow the reach of the curling sheet. I stagger launches around 0.42 seconds, just as the lip starts folding down, so the edge breaks up in stages.",
    "I set upward speed in proportion to the square root of the breaker’s height scale. Doubling launch speed would quadruple the rise under gravity, so the square root keeps the rise proportional to the wave. Gravity takes 9.81 m/s off the upward speed each second. For height in meters, I subtract 4.905 times the elapsed seconds squared because the speed changes steadily over that interval.",
    "I give each drop 0.53 m/s forward speed, enough to travel about 11 cm in a fifth of a second. I scatter the drops sideways and fade them near the surface."
   ],
   "lab/surf.js"
  ],
  [
   "drops",
   "Whitewater drops",
   "I’ve widened these larger drops so you can see them stretch on the way up and round off at the top.",
   [
    "I read bursts from a schedule with twelve ticks per second. I spread the launches over as much as 0.102 seconds, just over one tick, so the drops separate in flight. I cap each burst at fourteen to keep gaps between the beads.",
    "I cap vertical speed at 3.3 m/s. Under gravity the fastest drop could rise 56 cm and return in 0.67 seconds. I keep each burst for 0.68 seconds from its start, so late launches can cut off sooner.",
    "I reuse a sphere with five segments around it for these tiny silhouettes. I vary the radii from 3 to 12 mm for a mix of flecks and beads. I exaggerate motion by adding 56% to the height per meter per second of vertical speed. That nearly triples the height at full speed and vanishes at the apex."
   ],
   "lab/water.js"
  ],
  [
   "under",
   "Submerged particles",
   "I’ve taken the surface away so you can see bubbles loop down and back up while grains drift near the bed.",
   [
    "I give bubbles under the breakers 0.64 to 1.85 seconds, enough for a quick escape or a slow drift. A breaking wave drives air down before buoyancy carries it back up. I mimic that with half a sine wave, taking the square root of the elapsed fraction of each bubble’s life first. The bubbles reach their deepest point a quarter of the way through.",
    "I move grains with the current and keep them within about 25 cm of the bed. In the stone sequence I wait at least 0.14 seconds after entry for the stone to sink, then give the grains 2.1 seconds to settle from a stronger lift of up to 32 cm.",
    "I enlarge the points here. In the finished shot I draw them with the gravel so the waves bend both together."
   ],
   "lab/surf.js"
  ],
  [
   "bubbles",
   "Air in the water",
   "I’ve isolated the pale bands of air that a collapsing wave mixes into the water.",
   [
    "I read trapped air from the blue channel of the current map. For each pixel I sample 23% of the way from the surface toward the bottom hit. That keeps the haze near the breaking crest even when the bottom appears far behind it.",
    "I multiply the signal by 1.42 to lift faint trails and cap it at 0.56 so even a dense patch leaves some of the bottom visible. I fade it in over 2 to 38 cm of underwater travel. A sliver of water stays clear while a longer path catches more bubbles.",
    "In the finished shot I break up those bands with a drifting texture. Bubbles scatter light in many directions, so I give the foam below the surface a milky turquoise tint."
   ],
   "lab/water.js"
  ],
  [
   "sand",
   "Suspended sand",
   "I’ve isolated the brown cloud so you can see the sand billow out after each stone lands.",
   [
    "I read sediment from the fourth channel of the current map. I multiply it by 1.9 to bring out faint trails and cap that base at 0.38 so the drifting foam texture can still pick out lighter and darker patches.",
    "I start an extra cloud 0.12 seconds after each impact to let the stone sink first. I move it with the current and give it a 2.58-second cycle so it outlasts the splash. Half a sine wave brings the sand into view, then fades it as it spreads. Each new impact takes over that layer.",
    "In the finished shot I fade in that tint where the bottom lies 37 to 77 cm below the mean waterline. That keeps shallow rock clear and puts the strongest color near the sand bed at 80 cm."
   ],
   "lab/water.js"
  ],
  [
   "refract",
   "Bending the seabed",
   "I’ve kept the gravel and rocks in view so you can see their outlines shift under the waves.",
   [
    "I render color and depth without water. I use Snell’s law with 0.7502, the approximate ratio of the refractive indices of air and water. That bends the viewing ray toward a line perpendicular to the wave. As the wave tilts, the gravel seems to slide.",
    "I probe 57% of the original distance to the bottom along the bent ray, capped at 1.5 m to limit sideways jumps. I shift the image 57% toward that point on screen to soften the wobble. I keep the original pixel if the new one falls off screen or hits foreground rock.",
    "Water absorbs red light more readily than blue. I exaggerate that over this shallow bed with exponential fades of 1.27, 0.56 and 0.48 per meter for red, green and blue. After a meter about 28% of the red and 62% of the blue get through."
   ],
   "lab/water.js"
  ],
  [
   "light",
   "Sunlight on the sand",
   "I’ve isolated the bright threads where neighboring slopes bend sunlight onto the same patch of sand.",
   [
    "I bend five short ripples along the same curves as the surface so the light breaks into uneven strands. I project sunlight through the waves onto a plane 72 cm below the mean waterline, just above the sand among the pebbles. I divide the 10-meter surface into 240 steps per side to follow changes in tilt about every 4 cm.",
    "I draw the projected triangles into a square map 576 pixels across. That gives me a little over two pixels per step before the light bends. On mobile I use 128 steps and 288 pixels for similar coverage with fewer triangles.",
    "The same light landing on half the area shines twice as brightly. I add overlapping patches and give an unchanged patch a value of 0.22 to leave room for bright folds. I divide by that reference, then keep the multiplier between 0.28 and 3.7 to preserve shadow detail and tame flashes."
   ],
   "lab/sunlight.js"
  ],
  [
   "mirror",
   "Water reflection",
   "I’ve brightened the reflection so you can follow the rock shapes breaking up across the waves.",
   [
    "I flip the camera and its up direction across the mean waterline. I clip 3.5 cm below it to keep a sliver of rock as the surface dips. I omit the bed and underwater particles. Half the screen width and height on desktop and 36% on mobile save work on an image the waves will break up anyway.",
    "I shift the reflected image with the wave slope, easing off near contact so the reflection stays attached to the rock.",
    "In the full shot I start at 2.04% reflection, close to water’s straight-on reflectance. I take one minus the cosine of the angle from perpendicular and raise it to the fifth power. That keeps the bottom visible looking down and makes the surface mirror the sky near the horizon."
   ],
   "lab/water.js"
  ],
  [
   "specular",
   "Sun glints",
   "I’ve stripped away the scenery to show the little sun flashes joining up toward the horizon.",
   [
    "I compare the direction perpendicular to the water with the direction halfway between you and the sun. When they line up, sunlight bounces straight toward you. I start squared roughness at 0.00039, about 0.02 before squaring, for a pinpoint reflection.",
    "I measure how much the surface direction changes between pixels. Where the slopes vary sharply I add up to 0.012 to that squared roughness. That takes roughness to about 0.11, spreading the light across more pixels so tiny flashes flicker less as the water moves.",
    "I strengthen the reflection at grazing angles, where water acts more like a mirror, and use the rock shadows to cut off direct sunlight."
   ],
   "lab/water.js"
  ],
  [
   "rain",
   "Rain streaks",
   "I’ve brightened the streaks against a dark background so you can see them shorten toward contact.",
   [
    "I seed 28,600 possible strikes across a 10-meter square over the 18-second wave loop. That gives me about sixteen candidates per square meter each second, enough to thin them in moving bands and still see rain between the heavier patches. I divide the loop into 90 bins. Each covers a fifth of a second, so I can skip drops far from landing.",
    "I count backward from each landing at about 5.5 to 8 m/s so heavier drops cross the view faster. I shift the path 12 cm sideways and 3.5 cm in depth per meter of fall for a slight wind slant. I cap the streak at 14 cm to keep drops distinct and shrink it over the last 8 cm so it ends where the ripple starts."
   ],
   "lab/shower.js"
  ],
  [
   "ripples",
   "Rain ripples",
   "I’ve picked out the tilt from each raindrop in blue, leaving a faint trace of the waves underneath.",
   [
    "I give the ring the same time, position and weight as the falling drop. I start with 0.21 m/s and add 0.107 m/s times the weight. That’s an artistic cue for impact strength. The heaviest hits spread faster and last longer, reaching about 22 cm in radius as they fade out.",
    "I vary the spacing between crests from about 3.3 to 4.4 cm with drop size. I use a bell curve to keep the fine ripples close to each ring and let the heavier drops spread a little wider.",
    "I store positive and negative slopes in separate channel pairs so opposing tilts cancel when I subtract them. Across 10 meters the 1,280-pixel map gives nearly five samples per wave. On mobile I use 768 pixels for nearly three at lower cost."
   ],
   "lab/shower.js"
  ],
  [
   "film",
   "Water film on rock",
   "I’ve marked the glossy film in blue so you can see it drain off steep faces while a shelf stays wet.",
   [
    "I record wash height twelve times a second to catch brief contacts as the crests pass. I pack four moments into each texture layer so one lookup checks a third of a second. I soften contact over 12 mm on either side of each point, about one height step each way, to hide abrupt jumps in the stored waterline.",
    "I let the film linger for up to 2.4 seconds on shelves and 1.3 on steep faces. Gravity pulls more strongly along a steep slope, so the shine drains away nearly twice as fast. I shorten both times where fewer pores hold water.",
    "I let the strongest surviving contact drive the glossy coat. That way a fresh splash immediately restores the shine even where the last wash has nearly dried."
   ],
   "lab/wetness.js"
  ],
  [
   "pores",
   "Damp stone",
   "I’ve colored the damp stone blue so you can follow the stain after the glossy film drains away.",
   [
    "I use the same wash history for the film and the moisture in the stone. I blend the drying time from 5.8 seconds to 10 seconds as the pore texture gets stronger. That lets the high-water mark survive several waves. I keep the strongest remaining contact and give porous patches an extra boost midway through drying.",
    "With water between mineral grains, light can travel farther into the stone and more gets absorbed. I mimic that darkening by tinting wet stone toward roughly 35% of its dry color, darker still in the pores. I lower roughness by up to 0.115 for a subtle sheen that leaves the sharpest reflection to the surface film."
   ],
   "lab/stone.js"
  ],
  [
   "lace",
   "Foam on the rocks",
   "I’ve brightened the blue fringe so you can see the foam clumps sliding down the stone.",
   [
    "I fade the seam out over 5.2 cm from the waterline to keep a thin rim at contact. I track three drainage rates for the same wash. I blend from slow through medium to fast as the slope steepens, so clumps hang on longer above the water on ledges.",
    "I slide the pattern downhill along the rock, farther on steep faces where gravity pulls harder along the surface. I crossfade two copies on 1.5-second cycles, half a cycle apart. That gives each clump time to travel while the other copy hides the reset.",
    "I bend the wash around the grain of the stone and cut holes with a finer texture projected at a different angle. In the finished shot I tint the clumps pale and bring roughness toward 0.54 for a soft highlight. I reduce the glossy coat underneath because the bubbles scatter the light."
   ],
   "lab/stone.js"
  ]
 ],
 "undertow": [
  [
   "caustics",
   "Light on the creature",
   "I wanted the light to slide across the fins as the animal turns.",
   [
    "I’m borrowing the bright net you see on a pool floor. Ripples bend sunlight into bands that shift as the surface moves. I project a 512-pixel map along the sun’s direction over 32 meters. That gives me a sample every 6.25 centimeters before I distort the pattern with short waves and variations in water density.",
    "I blend two stored patterns between 18 and 31 meters below the surface so the focus changes gradually with depth. For the finest glints I turn the pattern and multiply the new coordinates by 2.87. That tucks several fine lines between the broad bands and breaks up their alignment.",
    "I keep only the share of direct light above a wave strength of 0.86 and double it for this clip. That cuts away the dim wash and leaves bright lines on the sunlit folds."
   ],
   "undertow/reflection.js"
  ],
  [
   "spray",
   "Pressure surge",
   "I left a gap between the two banks of white water so you can read the shape of the opening.",
   [
    "I hide the creature but keep the jets tied to the moving lip. On each side I split the push four ways so an upper curl and a low return frame two outward tongues. Starting around frame 42 as the mouth opens, I schedule 38 bursts per direction roughly a frame apart. They overlap into a rolling front. I delay the right side by 1.7 frames so the two banks break unevenly.",
    "I keep the sideways push small for the first half frame and ease it in over the next five and a half frames so the water clears the curved lip before it spreads. I give the fast rolls 22 to 37 frames of life, about a second to a second and a half at 24 frames per second. As the oldest rolls thin out, gaps open along the front."
   ],
   "undertow/fx-surge.js"
  ],
  [
   "eddy",
   "Returning eddies",
   "I let the low curl linger after the first rush of white water.",
   [
    "I want the water to roll back around the lip as the push subsides. I send every third burst into a slower path. Along the lower lip I include the even-numbered bursts too, roughly doubling the share that feeds the wake there.",
    "I give those rolls 55 to 69 frames to unravel, about twice the life of the fast front. I ease the near corner down and outward from 20 to 44 frames after each release. That gives the water a full second to turn under the fading surge.",
    "I start another 18 rolls at frame 86, alternating between the gill edges every 1.16 frames. That spreads the last disturbance over roughly 20 frames and leaves a few loose curls as the mouth closes."
   ],
   "undertow/fx-surge.js"
  ],
  [
   "foam",
   "Entrained bubbles",
   "I stripped away the cloud so you can follow the bright beads inside each roll.",
   [
    "I give each of the 304 main bursts ten bubbles. That gives me 3,040 possible glints in loose clusters that travel with the rolling water. I draw them in one batch using copies of a single shape. For the shorter curls near the lip I use just five bubbles apiece to keep those tight turns clear.",
    "I scatter the main clusters in three dimensions. For each bubble I raise a random fraction to the power of 1.7 and use it to pick a starting radius between 17 and 82 millimeters. That favors small beads with a few larger ones to catch the eye.",
    "I ease in the spread over the first ten frames so the cluster leaves the lip together before it fans out. I add a little upward drift to suggest the air rising through the moving water."
   ],
   "undertow/fx-surge.js"
  ],
  [
   "debris",
   "Spinning fragments",
   "I wanted a few large shapes you could follow through the stream of chips.",
   [
    "I scatter 1,260 fragments through the surge and time five large ones by hand. Three leave on frames 47 and 48 to give the blast a clear silhouette. The others follow on frames 54 and 57 to keep the eye moving through the gaps.",
    "I set their paths at launch so the head can turn away while the pieces keep going. For the lead fragment I pick positions at frames 69 and 86. The first sets how far it travels on the initial kick. The second helps me tune the slower drift.",
    "A flat sliver meets more resistance broadside than edge-on. For the other tumbling slivers I vary the drag with the squared cosine of the spin angle, so either face can catch the water. I give the smallest chips steady drag."
   ],
   "undertow/fx-surge.js"
  ],
  [
   "drift",
   "Suspended debris",
   "I wanted the water to stay cloudy long after the fast pieces have gone.",
   [
    "I seed 4,800 grains so the plume still looks dense as it spreads across the frame. I start at frame 43 and stagger births over 46 frames, nearly two seconds. I weight them toward the first blast so only a trickle follows as the pressure drops.",
    "I aim the grains at depths from 3.15 to 26.15 meters to give the plume a near edge and a distant haze. I scale their radii with depth so the far grains still register against the dark water.",
    "I ease the initial push into a slow current with little swirls. In the full shot I give the grains 117 to 266 frames of life, roughly five to eleven seconds, so the water stays cloudy long after the mouth closes. I triple their size here to show how the plume opens up."
   ],
   "undertow/fx-surge.js"
  ],
  [
   "shear",
   "Fin vortices",
   "I left the diver and creature faintly visible so you can trace each curl back to a stroke.",
   [
    "I track the diver’s fins and the creature’s wings and gills through the full 360-frame loop so the wake carries across the cut. I measure the kicks relative to the hips and the larger strokes relative to the moving jaw. That separates the flex of each edge from the swimmer’s travel.",
    "I place grains every second frame along the small fins to follow quick reversals. I can space them three frames apart on the larger surfaces because the broader curls overlap. I turn the grains in opposite directions on either side of each tip and triple their size here to show the paired spirals.",
    "In the full scene I also bend nearby particles using the fin positions 2, 7 and 13 frames earlier. For the larger strokes I look back 3, 12 and 22 frames so their influence spreads and fades over nearly a second."
   ],
   "undertow/fx-main.js"
  ],
  [
   "silt",
   "Silt at the shoulder",
   "I put a few grains ahead of the shoulder so you can see the water catch them one after another.",
   [
    "I place twelve grains by hand near the shoulder to mark the impact. I scatter thirteen more around them, turning 2.39996 radians each time. That’s close to the golden angle. It helps me fill the gaps without lining the grains up in spokes.",
    "I use a 4.7-meter depth range for the scatter and shift the response by 0.64 frames per meter. That staggers the kick by about three frames across the group, just enough to suggest a push traveling through the water.",
    "I give the outer grains 75% to 117% of the base flow so some lag and others pull ahead. I stretch each grain along its path as it accelerates and triple its size here to show that change."
   ],
   "undertow/fx-main.js"
  ],
  [
   "snow",
   "Marine snow",
   "I use the slow specks to give you a sense of how far the camera travels.",
   [
    "I’m borrowing the look of marine snow, tiny bits of organic matter drifting through the ocean. I scatter 770 grains along the 64 meters the camera covers in one loop, enough to keep a few specks in view even in clear water. I place them 2.8 to 46.8 meters deep and favor the near end so you can see close flecks sweep past distant ones.",
    "I subtract camera travel and add the current. I give each grain one to four gentle oscillations over the full shot so the drift varies and every grain returns to its starting phase at the loop.",
    "I fade the grains from 27 to 32 meters off center. That gives them five meters to disappear before they wrap to the opposite side. I triple their size here to bring out the faintest motion."
   ],
   "undertow/fx-main.js"
  ],
  [
   "breath",
   "Regulator bubbles",
   "I kept the mask and tank faintly visible so you can see the bubbles slip around them.",
   [
    "I frame the head with a 14-degree field of view so you can follow the air from the exhaust fork. I reconstruct the outlet from the head pose because the attachment sits 13.75 millimeters inside the fork. That puts the first glint at the opening.",
    "I give the release at frame 52 an oversized bubble to mark the surge in the diver’s breath. Later in the full shot I accent frame 166 with a smaller one as the next exhale tapers off.",
    "I save the jet direction and the diver’s speed at release so a turn of the head leaves the older bubbles behind. I use the full 360-frame pose history to carry them across the loop. As they rise, I steer them sideways around the hood, hose and tank to suggest buoyancy carrying them past the gear."
   ],
   "undertow/fx-air.js"
  ],
  [
   "torch",
   "Torch beam",
   "I’ve dimmed the diver so you can see the bright thread running through the torch beam.",
   [
    "I can see a beam underwater because suspended particles scatter light toward me. I take 18 samples along the part of each sightline inside the beam and its halo. That lets me pick up both the narrow core and the haze. When I look along the beam I bunch samples near the lamp, where the brightness drops fastest.",
    "I start the beam radius at 17.2 millimeters, just inside the glass, and add 128 millimeters per meter to match the widening spot on the skin.",
    "I blend two bell curves, 56% broad and 44% tight, so the center stands out without losing the soft cone. I use decay rates of 2.05 and 10 on the squared fraction of the radius. Halfway out, the broad curve keeps 60% of its peak while the tight one keeps just 8%."
   ],
   "undertow/fx-light.js"
  ],
  [
   "lamp",
   "Torch contact",
   "I’ve stretched about a second of the sweep over four seconds so you can see a fold cut into the spot.",
   [
    "I measure how far each point lies along the lamp axis and how far it misses that axis sideways. I divide the miss by a radius that starts at 16 millimeters, just inside the lens, and grows by 128 millimeters per meter to match the beam in the water.",
    "I give the tight center about 78% of the peak brightness. Halfway out to that radius the tight part has lost over 99% of its strength, leaving a softer fringe to pick out nearby ridges.",
    "I check for folds that block the lamp and use the surface angle, roughness and thickness to vary the light that comes back. I multiply this layer by 12 here so you can follow the fringe across the skin."
   ],
   "undertow/lights.js"
  ],
  [
   "skin",
   "Light through skin",
   "I’ve lifted the green light in the skin so you can see it spread across the fins.",
   [
    "Light has less tissue to cross at a thin edge. I use a map of thinness to suggest that soft wash across the membrane and a finer pattern to pick out streaks. I fade the streaks in as the pattern rises from 0.32 to 0.63 on a scale of zero to one. That leaves the darkest patches clear and softens the borders of the bright strands.",
    "I use the local flow pattern to guide the strands and add 26% of the thinness value to keep a little light in the gaps. I tint that layer with linear red, green and blue values of 0.033, 0.094 and 0.077. Keeping red low gives me a muted sea green beneath the reflections. I darken recessed areas and boost the tissue light twelvefold here so you can see the detail."
   ],
   "undertow/reflection.js"
  ],
  [
   "light",
   "Bioluminescence",
   "I’ve isolated the blue markings so you can follow the flash from the head to the wings.",
   [
    "I gave the creature photophores, organs that produce their own light. I anchor the pattern to the skin and let the flash travel across it. I delay the branches by 4.5 frames, just under a fifth of a second, so you see the bright points fire before the glow spreads.",
    "I multiply the glow by 1.92 to help the branches stand out against the wet reflections. On the fin membranes I first reduce it to 52%, so the two adjustments nearly cancel there. I double the isolated glow for this clip.",
    "In the full scene I add another 0.48 to 1.20 times the glow as the membrane gets thinner. That keeps a little spill at the root and lets the edges shine. Water still dims the marks with distance."
   ],
   "undertow/reflection.js"
  ],
  [
   "rim",
   "Translucent rim",
   "I’ve isolated the green rim that slides across the folds as the animal turns.",
   [
    "I use the angle to the camera to pick out a fin seen edge-on. I measure how directly the skin faces you, subtract that value from one and square the result. At 60 degrees from a head-on view, the facing value is half. Squaring leaves just a quarter of the rim strength, so most of the light sits close to the silhouette.",
    "I multiply by thinness to keep that outline faint on the heavy body. I use red, green and blue weights of 0.22, 0.46 and 0.41 to echo the green tissue light with a brighter edge. I let even a surface facing straight down keep 40% of the rim so it can turn under a fold, then darken sheltered creases."
   ],
   "undertow/reflection.js"
  ],
  [
   "shafts",
   "Shafts of daylight",
   "I’ve left the creatures in silhouette so you can see where the daylight stops.",
   [
    "A small tilt in the water’s surface bends sunlight in a different direction. I use the wave slopes to break the light into lanes and the short ripples to pinch some of them into streaks. I anchor the fan in the water so it holds its direction when the camera swings.",
    "I nudge those lanes with a density grid 48 cells on a side. Across 64 meters of water that puts the variations about 1.3 meters apart, wide enough to shift neighboring streaks together.",
    "I sample four 17-meter sections along each sightline, enough to cover 68 meters near the bright opening. One sample per section suits the broad, soft shafts. I count only the length in front of the first surface and sample halfway along that length. A passing fin can then cut the light off gradually. I double the scattered light here to show the cutoff."
   ],
   "undertow/water-light.js"
  ],
  [
   "surface",
   "Surface from below",
   "I wanted the bright patch overhead to splinter into moving fragments at its edges.",
   [
    "From below, a small change in a wave’s tilt can shift the view from sky to reflected water. I use the same tilt for both. I weight the broad slope at 0.76 to carry the main motion, the fine ripples at 0.37 to break up highlights and a crossing wave at 0.18 to interrupt long parallel streaks.",
    "I use that tilt to shift the bright patch. I let the brightness fall off over 7.2 meters across it and 17.4 meters along it, so the opening stretches more than twice as far in one direction. I blend that moving patch equally with a steadier one and keep a broad halo overhead. That holds the light in place while individual fragments drift."
   ],
   "undertow/water-light.js"
  ],
  [
   "pulse",
   "Touch pulse",
   "I triggered a pulse in open water. Watch the leading edge lose its perfect circle.",
   [
    "I correct for the frame’s aspect ratio so a tap starts with a round wave on any screen. I move the crest at 0.65 frame heights per second so it reaches half a frame height in under a second. I start the soft band at 0.057 frame heights to give the flash a distinct edge.",
    "I widen the band by 0.25 frame heights per second so it dissolves into a broad wash. I multiply the local density’s deviation from its midpoint by 0.14 to shift the crest up to 0.07 frame heights either way. That’s enough to buckle the narrow ring early on.",
    "I brighten the wave where patches of focused sunlight cross it. I triple the pulse here so you can see those moving lines as it fades."
   ],
   "undertow/optics.js"
  ],
  [
   "bloom",
   "Underwater glow",
   "I’ve isolated the halo around the bright markings so you can see how far the cyan light spreads.",
   [
    "I blur the bright parts of the image separately. I start the blur contribution at 0.116 to keep a faint glow around daylight and add up to 0.64 when green and blue both dominate red. At full strength that gives the cyan glow about six and a half times the weight of the neutral blur. I quadruple the halo here to reveal its faint outer edge.",
    "I leave each linear color channel alone up to 0.31 to preserve the dark water. Above that I squeeze the highlights into the remaining 0.69 of the range so even the bright cores keep some detail. I nudge the brightest colors toward white while the weaker glow around them stays saturated."
   ],
   "undertow/optics.js"
  ]
 ],
 "ashfall": [
  [
   "meteor",
   "Incoming rock",
   "I track the hot seams as the rock spins toward the glass.",
   [
    "I use one flight path for the rock, its light and the wake. I launch at frame 111 and hit the glass at 181. At 24 frames per second, that gives you just under three seconds to track the rock. I make drag proportional to speed squared, so doubling the speed gives four times the resistance. I draw the cracks on the rock before rotating it so the heat stays in the seams.",
    "I ease the distant mountain scale down to the local set by frame 159 so the last stretch lines up with the pane. From frame 160 I blend eleven poses per exposure. Five on either side of the center pose smooth the streak across the exposure.",
    "Over frames 170–178 I narrow the shutter from 90 to 60 degrees. That cuts the exposure from a quarter frame to a sixth as the rim fills the view. At contact I use one sharp pose."
   ],
   "ashfall/meteor.js"
  ],
  [
   "fracture",
   "Glass fracture",
   "I’ve cleared the debris so you can see the thickness of the torn pane.",
   [
    "I cut the opening into the mesh so you can see its inner wall from an angle. I store the distance to the nearest cut edge in a 128 by 256 texture. That tall rectangle covers the tear and its chipped shoulder at one sample per pane coordinate unit.",
    "I switch to the broken glass at frame 181, the instant the rock arrives. Tiny broken faces scatter light in many directions, so I give the crushed glass a soft white glow. I keep the frost strongest within about four units of the cut and fade it out by 23, just inside the map’s 24-unit range. That leaves the thin bright cracks legible farther out. I let a little warm light spill onto the clamp."
   ],
   "ashfall/hatch.js"
  ],
  [
   "glass",
   "Glass spray",
   "I’ve isolated the spray. Watch the first wave fly toward you as a narrow curtain drops below it.",
   [
    "I start with 3,700 spinning chips. I reserve the first 146 for larger pieces so you can pick out individual splinters against thousands of powder streaks. Four triangular faces give each chip a few distinct flashes as it turns. I seed the motion by chip ID and calculate position from age so the same face flashes when I scrub back.",
    "I steer roughly a quarter of the chips into a forward cone. That gives me a dense first wave while leaving most of the spray near the pane. I give the powder more drag than the larger pieces so it loses speed sooner. The full spray lasts up to 39 frames, enough for the curtain below the sill to keep falling after the first wave fades."
   ],
   "ashfall/hatch.js"
  ],
  [
   "spall",
   "Rock fragments",
   "I’ve isolated the flecks coming off the rock. Watch for a second burst at the pane.",
   [
    "I stagger 540 quick droplets and up to 1,050 backlit flecks along the flight. That gives me roughly eight short streaks and fifteen longer-lived sparks per frame, enough to keep the wake peppered as the rock moves on. I let each piece drift from its own launch point.",
    "At contact I scatter 62 chips around a ring matching the rock’s 0.163 m radius. That’s about one chip per six degrees, close enough to trace the rim. I give them outward speeds of 0.006 to 0.044 m per frame. In four frames the slowest gain only 24 mm of radius while the fastest cover more than a radius.",
    "I vary lifetimes from five to 26 frames so the ring thins gradually. I add 27 larger flakes so you can still follow individual darkening faces through the spray."
   ],
   "ashfall/meteor.js"
  ],
  [
   "melt",
   "Molten fragments",
   "I slowed the breakup so you can see the larger drop pull free first.",
   [
    "I start the breakup at frame 181, when the rock strikes. I leave two drops on the window frame with radii of 73 and 39 mm. At the same density, the larger one weighs over six times as much but has less than twice the rim length holding it back. That lets it pull free while the smaller drop clings to the metal.",
    "I start swelling each drop 2.5 frames before it slides and finish 1.4 frames after. That gives the coating time to build before it starts to stretch. I use 24 segments around each section, giving the eight finest ripples three samples each.",
    "I divide the radius by the square root of the stretch. Doubling the length then halves the cross-sectional area, keeping the basic volume steady. Later in the full shot I squash each drop over 3.7 frames for a quick landing before it spreads."
   ],
   "ashfall/melt.js"
  ],
  [
   "vapor",
   "Hot gas at the rim",
   "I’ve hidden the rock so you can follow the hot gas as it tightens on approach.",
   [
    "I subtract the rock’s current position from its position one frame earlier and divide by its radius. That gives me the last step in rock radii. A faster rock pulls the gas farther behind it. I steer that trail a little through launch and descent to keep a bright edge around the silhouette.",
    "I place a dense hot pocket and a dimmer haze at different points along that trail. Around frame 163 I push the pocket back by up to 46% of that adjusted step. That opens up the exhaust without breaking contact with the rim. I bring it forward through the turn and tighten the gap over the last three frames, just long enough for the flare to wrap the rock before the strike."
   ],
   "ashfall/meteor.js"
  ],
  [
   "column",
   "Smoke trail",
   "I’ve isolated the smoke so you can follow a fold as the rock leaves it behind.",
   [
    "I build a tube along the flight path, placing a ring every half frame so the wake follows the turn between exposures. Each ring carries its direction, radius and age. I smooth tight bends to keep neighboring rings from crossing. At impact I stop feeding the flight trail and let the fragments give off their own smoke.",
    "I take twelve samples along each viewing ray to catch the darker folds inside the softer edge. On devices with a coarse pointer I use seven to cut the work per pixel while retaining the broad rolls. I move fine wisps faster than those rolls.",
    "As the gas spreads, I divide soot density by the square of the expansion factor. Doubling the radius gives the same soot four times the area to fill."
   ],
   "ashfall/column.js"
  ],
  [
   "jet",
   "Eruption core",
   "I moved in close to show how the first bright pocket breaks into tongues above the crater.",
   [
    "I trigger the eruption at frame 111 as the rock leaves the vent. I hold the second pulse until frame 331 to give the shot time to follow the impact. I overlap two hot volumes to keep a bright center. As pressure rises I grow their base radius from 23 toward 51 summit units, more than doubling the width. I scatter ten smaller lobes around them to break up the outline.",
    "To suggest a fountain of molten rock breaking apart, I feed the first eruption with 61 groups, spaced about 1.13 frames apart. That sustains the jet for nearly three seconds with fresh material arriving almost every frame. Five large parcels per group overlap into thick tongues. I dim them with the square of their age fraction so they stay bright on the climb and cool faster on descent."
   ],
   "ashfall/vent.js"
  ],
  [
   "surge",
   "Pressure cloud",
   "I’ve isolated the rolling ash so you can see the light underneath it.",
   [
    "I spread 21 lobes around the vent and put one in the middle. The outer volumes overlap into a continuous front while the center fills the gap as they spread. I vary their heights and sizes, roughen the edges with noise and light the underside from the vent.",
    "I start the outer reach at 18 summit units, inside the flash’s initial base radius of 23. I add up to 92 more as pressure rises so the front can reach more than twice the expanded base radius of 51.",
    "I thread 214 thin streaks through that broad shape, roughly ten per outer lobe, to break up its outline. I use a drag time of 26 frames so their outward speed drops to about a third in just over a second. The long fingers slow down as the cloud spreads."
   ],
   "ashfall/vent.js"
  ],
  [
   "spatter",
   "Lava spray",
   "I’ve picked out the fine drops that fan beyond the thick jets.",
   [
    "I launch 32 parcels per group. Five build the thick fountain and the other 27 give me a fringe of drops on the same beat. I widen the random sideways speed range from 1.8 to 6.1 summit units per frame. That more than triples the spread, and up to 2.55 extra units per frame upward lets some drops clear the crest.",
    "I tune the downward acceleration to 0.88 summit units per frame squared. A drop rising at 8.8 units per frame would take ten frames to peak and another ten to return, a quick arc under a second long. I stretch it along its motion, shorten it at the peak and cool its color on descent.",
    "I start a lower spray 13 frames into the burst, just after the first pour reaches the ledge."
   ],
   "ashfall/vent.js"
  ],
  [
   "bombs",
   "Volcanic bombs",
   "I’ve cropped in on the first volley. Watch the threads of ash hanging behind the tumbling blocks.",
   [
    "I launch 32 blocks in this burst and 24 in the later one to give the opening blast more weight. I give ten large blocks a seven-frame launch window so they leave in a tight volley. I spread the smaller ones over nineteen frames to keep the gaps active.",
    "I vary the spin and launch speed, then give the blocks a gentler downward acceleration than the spray. At 0.235 summit units per frame squared, even a block rising at the low end of 4.7 units per frame takes twenty frames to crest. That long arc gives the throw a sense of weight.",
    "For the ten large blocks I sample nineteen earlier positions at intervals of 0.34 frames. The puffs overlap into a thread almost six and a half frames long. I widen the older puffs and let them drift away."
   ],
   "ashfall/vent.js"
  ],
  [
   "caldera",
   "Crater spillway",
   "I cleared the air so you can follow the first pour around a rib of rock.",
   [
    "I use the same distance and angle from the crater center to shape the rock and place the glowing spill. That lets me leave a raised island in the middle of the stream. As the supply swells, I shrink the exposed patch so the two tongues meet over its lower end.",
    "I start the pour at frame 111 to match the eruption. I allow 6.6 frames per unit of distance on the crater mesh for the steep drop. That puts the front at the ledge 1.68 units out in about eleven frames, just under half a second. On the flatter apron I add 5.1 frames per unit. The same distance now takes almost twice as long, giving the flow time to spread into old drainage channels.",
    "In the full shot I send the second pulse over the crust left by the first."
   ],
   "ashfall/caldera.js"
  ],
  [
   "lava",
   "River of lava",
   "I darkened the banks so you can follow a glowing seam around the bend.",
   [
    "As lava cools, a dark crust can hide a still glowing interior. I let the same moving pattern draw the plates and expose the heat where they split. I measure sideways in half-widths of the nearest branch so the pattern narrows with the channel.",
    "I multiply that distance by 3.2 for broad slabs, 8.7 for tighter folds and 21 for fine breakup. Each step packs more than twice as much detail across the same channel. I mix 68% slabs with 32% folds so the larger plates hold together when I ripple the edges.",
    "I open bright seams wherever the blend comes close to 0.48. That’s near the middle of the pattern, where I can trace long boundaries between high and low patches. Near the peaks I’d get isolated spots."
   ],
   "ashfall/ground.js"
  ],
  [
   "plume",
   "Caldera plumes",
   "I isolated the gas columns so you can see the summit plume roll outward.",
   [
    "I bring in the summit gas after frame 123, half a second after launch. That gives the first flash a head start before the ash rises over the rim. I turn the rising core outward and curl the sides down to suggest the way a buoyant plume draws air into its edges.",
    "I enclose each column in a box and sample the gas along each sightline. I use 42 steps on desktop to resolve folds and 24 on touch devices to cut the work per ray. The shorter summit box concentrates those steps around the crown. I offset the first sample slightly from pixel to pixel to break up bands and keep that offset fixed to prevent shimmer.",
    "I give the small west wall vent its own tight box. With so little distance to cover, I can use just 16 steps on desktop or nine on touch."
   ],
   "ashfall/plumes.js"
  ],
  [
   "lightning",
   "Volcanic lightning",
   "I slowed the second flash so you can see the fork light up behind the main strike.",
   [
    "Colliding ash particles can build up charge in an eruption. That’s why I put the strikes inside the plume, timed to the cloud flashes at frames 65 and 294. I draw two connected sections six frames apart so the light travels across the bend.",
    "I split each section in half five times for 32 short segments, moving each midpoint by a fraction of the segment length. That keeps fine zigzags inside the big turns. At the third split I let some forks branch off at 52% strength so they catch the eye without overpowering the main stroke.",
    "I draw each strip facing the camera with a narrow core and a soft blue fringe. I give it two frames to flare, then fade it exponentially at 0.57 per frame. Two frames later about a third of its light remains."
   ],
   "ashfall/air.js"
  ],
  [
   "haze",
   "Light through ash",
   "I slowed this gust and doubled the scattered light. Watch the ash split around the astronaut, then roll up the hatch.",
   [
    "I trace from the camera toward the first solid surface. Ash scatters light toward you, but it also blocks some of the light coming from farther back. At each step I add the glow that gets through the ash in front of it.",
    "I use up to 58 steps on desktop and 32 on touch devices. Neighboring rays sample different depths within each step to soften the bands that form when a thin cloud crosses several rays at once. I keep them close together near the suit to catch narrow curls and spread them out across the distant valley. I calculate the glow from compact sources separately because a bright spot could slip between steps and flicker.",
    "I lift narrow sheets from the ash bed throughout the shot. The same moving ridges guide the finer dust and the larger grains. I steer the flow around the moving chest. At the window frame I turn the flow up and down the metal and let the heavier fragments bounce away. Here you see just the light scattered by the powder.",
    "I store light loss, warm scatter, depth and cool scatter in a smaller image. When I enlarge it, I favor nearby samples at similar depths so bright sky haze stays out of the helmet silhouette."
   ],
   "ashfall/air.js"
  ],
  [
   "fines",
   "Fine airborne dust",
   "I brightened the finest dust so you can follow the air around the suit.",
   [
    "I seed 202,000 grains across the valley to keep a broad stream moving past the set. I add 87,000 tracers near the suit and hatch to show where the wind turns. On touch devices I reduce those counts to 22,400 and 14,800 to limit the work per frame. I keep a larger share of tracers because tight curls need more coverage.",
    "I store screen motion in two channels and brightness and coverage in the other two. I soften the motion field so neighboring grains share a streak direction.",
    "I project half a frame of travel and encode it on a 48-pixel scale. A 25-pixel multiplier gives me about half that motion back, so the blur covers roughly a quarter frame. I average nine samples, one at the center and four on either side, so the streak stays centered as the wind reverses."
   ],
   "ashfall.js"
  ],
  [
   "flakes",
   "Windborne flakes",
   "I lifted the sharper flecks out of the haze so you can see little groups pull apart.",
   [
    "On desktop I scatter 52,000 individual flakes for a loose background and add 13,500 in groups of 36. That gives me 375 separate strands with enough neighbors in each to follow a turn across several wind cells. I vary drag and settling speed within each group. The lightest grains follow a turn more quickly while heavier ones carry on and sink faster.",
    "I keep the individual flakes on a sharper layer. I cap their diameter at 18 pixels on desktop and five on touch devices. The longer marks come from loose grit skimming off the ground. I follow each grain along a short stretch of its path to show its speed and direction."
   ],
   "ashfall/air.js"
  ],
  [
   "coals",
   "Glowing cinders",
   "I isolated the cinders so you can see the spray open up around the pane.",
   [
    "I hid the steady windblown grit here. Of the grains assigned to the broad waves and the impact, I reserve about 26.5% for the impact. That leaves just over a third of the total for each of two windblown waves. I start at frame 181 when the rock hits and stagger releases over 0.183 seconds, just over four frames, to break up the leading edge.",
    "I turn inward launches back out of the pane. With speeds from 1.28 to 4.48 m/s, the fastest grains start out three and a half times as fast as the slowest. That opens up the spray while some grit lingers near the hole.",
    "I hold off on fading each grain for 0.44 seconds, then ease it out by 1.33 seconds. Just under half start hot. I let their glow fall exponentially at 1.74 per second so it halves in about 0.4 seconds. You can still follow the dark grit after the orange fades."
   ],
   "ashfall/cinders.js"
  ],
  [
   "deposit",
   "Ash settling",
   "I darkened the rock and brightened the powder so you can see where the wind leaves it.",
   [
    "Watch the ground between the black rocks. I build shallow drifts into the terrain and bank extra powder against the foundation. I leave the hot channels and the ground directly under each boot clear. I use that same surface for the grains that skip along it.",
    "I hold the deep bed in place as the wind changes. The lee of a ridge catches more powder, and a windward face sheds it. I measure the slope over nine centimeters so a soft layer can round off small facets in the rock.",
    "At the default wind speed I move loose powder at 1.72 meters per second. A faster current strips it off the crest at 2.35 meters per second. I use both speeds in the airborne ash so you can follow a gust from the ground up. I kept the boots in view and dimmed the suit to help you see where the powder stops."
   ],
   "ashfall/ground.js"
  ],
  [
   "heat",
   "Heat distortion",
   "I strengthened the shimmer so you can watch the distant ridges bend above the river.",
   [
    "Light changes direction as it crosses layers of air at different temperatures. I use the excess of red over blue in bright areas to locate the heat. I look nine pixels below each point at the reference scale so the short ripple starts just above the glow. I move two patterns of noise upward and scale the finer one by 2.6. That puts several quick tremors across each broad roll.",
    "I give the rising column a larger displacement than the immediate heat ripple. I check both ends of that larger shift against a camera depth of 4.5 m. That puts the suit and hatch on the near side of the cutoff and keeps the distant river from dragging their edges across the image."
   ],
   "ashfall.js"
  ],
  [
   "scour",
   "A gust through ash",
   "I triggered a gust beside the astronaut. Watch the ash thin out and curl along the downwind edge.",
   [
    "I read one pixel from the last air calculation to find the front and back of the first dense layer of ash under your tap. I place the gust halfway between them so it opens inside the cloud. For a thin wisp I use the strongest sample along that line of sight.",
    "I set the base radius to 0.169 times the distance. A meter away that’s about a handspan, and a farther tap opens a similar patch on screen. I clamp the base between 0.114 and 1.04 m to keep nearby taps visible and distant ones local.",
    "I expand the pocket and push ash into a broken rim. Its falloff spans about a third of the radius, leaving a clear center. I strengthen the curl downwind and use the same swirl to move cinders. A second tap can overlap the first."
   ],
   "ashfall/scour.js"
  ],
  [
   "contact",
   "Glove contact",
   "I cleared the air around the hatch so you can see the reflections soften as the gloves lift.",
   [
    "I track eleven points per hand. I follow the palm, then a pad and a joint on each finger so the shadow bends with the glove. I skip hatch surfaces more than 0.46 m from the palm, leaving room for the whole glove while avoiding distant tests.",
    "I use a 32 mm falloff for the soft finger shadow, almost twice the 17 mm radius I give the reflected finger. That lets the shadow spread around a sharper outline. Rough glass scatters the reflected light over a range of angles, so I widen the blur as the hand moves away.",
    "I apply both effects after the highlights so the glove interrupts the shine. I fade them from frame 64 to 70, giving the last traces a quarter second to disappear. This clip ends just as that fade begins."
   ],
   "ashfall/hatch.js"
  ]
 ]
}
