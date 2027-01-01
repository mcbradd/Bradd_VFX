// Per scene: clip, title, observation, build notes and implementation.
export const notes = {
 "arc": [
  [
   "leader",
   "First strike",
   "Watch the ends stay put while the middle snaps into a new shape. I wanted you to see the gap the electricity has to cross.",
   [
    "I start at x = ±0.77, both tips 2.05 units off the floor. I split the line in half five times, nudging each midpoint vertically and in depth. I start with 0.25 units of play and multiply that by 0.56 at each split. That gives me 32 connected segments.",
    "I draw each segment as a strip facing the lens. Distance to the line gives me a thin white core and two softer violet falloffs. I add their light and leave depth writes off so the joints overlap. I’ve slowed the five strikes per second to one here."
   ],
   "lab/arc.js"
  ],
  [
   "forks",
   "Branch growth",
   "Look for the little hairs peeling off the main channel. I let those tips die out before they can look like another complete bridge.",
   [
    "I pick four points along the seeded leader and alternate up and down. I split each branch three times, then start a four-segment twig three eighths of the way out. I use that fraction as a delay so a twig can’t outrun its parent.",
    "I advance a fractional segment at the growing tip, taper power linearly and scale width by the square root of what’s left. I start forks at 58% of leader power and twigs at 37%. Pause just after a new strike to see the growth."
   ],
   "lab/arc.js"
  ],
  [
   "cascade",
   "Parallel arcs",
   "I wanted a sheet of electricity with air between the threads. Watch how the paths separate in depth and meet again at the same tips.",
   [
    "I lay two extra paths through offset midpoints, then introduce five more for Cascade. Each half gets four rounds of subdivision. I keep the first pair at 54% power and the extra five at 31% so you can still follow the leader.",
    "I pack the ends, spans and widths into one reusable buffer sized for 304 segments including forks. I’ve hidden the forks here and stretched 1.4 seconds across four so you can follow the pulse of brightness moving down each path."
   ],
   "lab/arc.js"
  ],
  [
   "contact",
   "Hot contacts",
   "Here I’ve taken away the bolt and its lights. Look for the two small flares where the air meets the metal.",
   [
    "I place a camera-facing square at each contact, 0.765 units either side of center. On a 64-pixel texture I write an exponential fade, exp(−5 × radius) minus 0.007, into the green channel the opacity map reads.",
    "I add those squares over the scene without writing depth. Their size is 0.68 times the square root of gain. I drive opacity with the same fast decay as the arc so the bright spot never lingers after the flash."
   ],
   "lab/arc.js"
  ],
  [
   "spill",
   "Light on copper",
   "The wire disappears here. I kept the windings so you can see the flash travel across the metal and pick up the glaze below.",
   [
    "I use three point lights with four units of reach. The outer two sit near x = ±0.63. I put the center light 0.2 units in front of the leader’s midpoint and move it with each new path.",
    "I start the middle at 19 and the sides at 10.5, then multiply by gain and 0.42 + 0.58 × exp(−5 × strike phase). The low fill keeps the shape of the insulators visible between flashes."
   ],
   "lab/arc.js"
  ],
  [
   "hot",
   "Hot wire",
   "I swapped violet for orange here. Notice how the center still burns white even when the edges turn red.",
   [
    "I use the same seeded endpoints, 32-piece leader and two secondary paths, with a fresh seed at each strike. I tint just the halo #ff5011 and leave the narrow core neutral. I apply that hue to the contacts and spill lights in the full scene.",
    "I boost the segment nearest the moving pulse by up to 55%, using exp(−90 × distance²) along the path. Keeping the white center separate lets me change color without losing the brightest part."
   ],
   "lab/arc.js"
  ]
 ],
 "engine": [
  [
   "vanes",
   "Blade twist",
   "Follow one reflection from the root of a blade out to its tip. I built the twist into the section so the light bends as the fan turns.",
   [
    "I sample 22 intervals from radius 0.37 to 1.38 and wrap 36 steps around each cross-section. From root to tip I reduce twist from 0.92 to 0.39 radians, sweep the center by 0.14v − 0.31v³ and lift the tip by 0.11v², where v runs from zero to one.",
    "I close the tips and give the front edges a second material. I repeat the finished blade 22 times around the front hub. One shared shape keeps the reflection consistent from blade to blade."
   ],
   "lab/engine.js"
  ],
  [
   "drive",
   "Counter-rotation",
   "Watch the second row through the gaps in the first. I drive neighboring stages in opposite directions so you can pick them apart at speed.",
   [
    "I stack 22, 28, 32 and 26 blades on a common axis. I mirror the odd rows, narrow inner chords to 83% and alternate the sign of each row’s rotation. This is an assembly study, so I chose legible motion over modeling air pressure.",
    "At full gain I use 16 turns in 18 seconds for throttle. I subtract 12 times the sine of the loop angle from 16 times that angle. That eases into speed and brings the rotor back to a whole turn at the cut. Here you’re seeing the acceleration."
   ],
   "lab/engine.js"
  ],
  [
   "travel",
   "Exploded stages",
   "I pulled the rows apart to show what’s hidden behind the nose. Follow the central shaft as the camera moves around it.",
   [
    "I put row i at 0.64 − 0.48i along the axis, counting from zero. To open the assembly I add 0.64 × (1.5 − i) to that position. Equal and opposite offsets keep the center of the stack in place.",
    "I stretch the shaft by a factor of 1.96 and move the intake and rear supports 0.96 units in opposite directions in the assembled view. I keep each hub, root and blade under one transform so nothing trails behind its row."
   ],
   "lab/engine.js"
  ],
  [
   "shell",
   "Cutaway reveal",
   "I’ve taken the fan out so you can see how I open the casing. The rim stays circular as the shell turns away.",
   [
    "I build the casing in two half turns around the same axis as the fan. I parent the flanges, bolts and ports to their own half. Inspect hides the first half and leaves the other one attached to the frame.",
    "Over an 18-second cycle I use half of one minus cosine for the opening. I turn both parent groups by 0.35 × sine of the phase minus 0.94 × opening in radians. I’ve compressed the opening half here so you can see the reveal in one pass."
   ],
   "lab/engine.js"
  ]
 ],
 "clock": [
  [
   "ratio",
   "Meshing teeth",
   "Follow the tiny jewel on each wheel. I get two turns on the silver wheel for every turn of the brass one.",
   [
    "I draw involute teeth at a 20° pressure angle with a module of 0.03. The pitch radius is half the tooth count times that module. My 48 and 24 tooth wheels sit 1.08 units apart, the sum of their pitch radii.",
    "I rotate the smaller wheel by minus twice the driver angle plus π/24 so tooth centers face gaps. I leave a little clearance by using 0.24 of a tooth pitch for each half-width at the pitch circle. I’ve lifted the bridges out of this view."
   ],
   "lab/clock.js"
  ],
  [
   "tick",
   "Stepped drive",
   "Watch all five wheels stop together. I wanted a hard tick with no drift between the large and small wheels.",
   [
    "I round elapsed seconds down to the nearest fifth before computing any angles. At unit gain I multiply that time by one full turn divided by 18 seconds. Each tooth count gets its own ratio and fixed starting offset.",
    "I use the same stepped time on every frame. If a frame takes longer to draw, the next one still lands on the right tooth. This is a timing illustration, so I don’t need a simulated escapement to hold the gears in sync."
   ],
   "lab/clock.js"
  ],
  [
   "reverse",
   "Reverse sweep",
   "I run the train backward here. Look at the two wheels above and below the small silver gear and follow the change in direction at each mesh.",
   [
    "I negate the shared driver angle before passing it to the five wheels. In build order I use ratios of 1, −2, 48/18, 2 and −2. I add the original tooth offsets after multiplying.",
    "I keep continuous time for this sweep. Negating the offsets along with time would change how the teeth meet, so I reverse only the travel."
   ],
   "lab/clock.js"
  ],
  [
   "bridge",
   "Bearing separation",
   "I wanted you to see which pieces rotate and which ones hold the axle. I’ve separated the bearings and moved the camera across the stack.",
   [
    "I give each wheel an assembly with a rotating child for the gear and jewel. I build the axle and blue bridge as siblings, aiming the bridge at its anchor with the angle from the hub to the anchor.",
    "In Explode I bring each assembly forward by 0.34 plus 0.16 per wheel and move the bridge from 0.164 to 0.52 locally. The train keeps its timing even with the teeth out of contact."
   ],
   "lab/clock.js"
  ]
 ],
 "silk": [
  [
   "contact",
   "Cloth contact",
   "Watch the gold ball through the threads. I’ve opened up the wire grid here so you can see where the fabric leaves the support.",
   [
    "I span a 3.72-unit square with 256 radial columns and 84 rows in the scene. I divide 1.86 by the larger of the absolute sine and cosine of each angle to find the square edge. This view uses 80 columns and 28 rows for clarity.",
    "I wrap the inner lengths around a sphere of radius 0.79 over the 0.78 ball. I vary the release angle around 1.14 radians with three and five waves around the crown. I push any point inside the sphere back to the surface. I get repeatable contact while scrubbing, with no cloth self-collision."
   ],
   "lab/silk.js"
  ],
  [
   "folds",
   "Gust and loose hem",
   "Watch the purple corners lag behind the crown. I wanted the cloth to look anchored even at the strongest gust.",
   [
    "I measure distance d beyond the release line and fade the bend in with d / (0.35 + d). I make 13 main folds around the sheet, mix in a weaker double frequency and a 17-wave detail, then shift their phase as they descend.",
    "I multiply wind by 1.65 for the gust. Side travel grows with d times that fade, and two height waves lift the loose edge. I recalculate normals from the moved surface so the light rides the folds."
   ],
   "lab/silk.js"
  ],
  [
   "satin",
   "Satin highlights",
   "Turn with the camera and watch the long reflection slide over the red folds. I kept the stitching fixed to the sheet.",
   [
    "I lay out the texture on the flat square before draping it. I draw a 1024-pixel weave with threads every four pixels, alternate the bright crossings and add a dashed inset seam. I use the same map for color and shallow relief at 0.007.",
    "I use a double-sided physical material with roughness 0.37, sheen 0.8 and directional stretch of 0.54. The back light picks out the shoulder, where the curvature changes fastest."
   ],
   "lab/silk.js"
  ],
  [
   "silk",
   "Silk sheen",
   "Look at the softer blue band crossing the crown. I turned the grain through a quarter turn to change the way it catches the light.",
   [
    "I keep the same four-pixel weave in the original square coordinates. I use deep blue for the base, lighter blue for the grazing reflection and a bump scale of 0.007 so the threads hold up as the mesh bends.",
    "I raise directional stretch to 0.68, rotate it by π/2 and set roughness to 0.49. I set sheen to 0.92 with sheen roughness 0.42. That combination lets a narrow direction of reflection show through a softer base."
   ],
   "lab/silk.js"
  ],
  [
   "linen",
   "Linen weave",
   "Watch how the light spreads out on the pale cloth. I wanted you to read the individual threads even when the surface turns away.",
   [
    "I space the crossing threads every six pixels on the same 1024-pixel map and raise the bump scale to 0.015. I hold the original texture coordinates through the deformation to stop the weave swimming over the folds.",
    "I lower the directional stretch to 0.08 and the sheen to 0.27, then raise surface roughness to 0.88. I also cut the wind to 56% for linen so the corners feel heavier."
   ],
   "lab/silk.js"
  ]
 ],
 "pilot": [
  [
   "match",
   "Aligned donor",
   "Look at the pair of screws on the right. I borrowed them from five frames earlier and used the rim to put them back in place.",
   [
    "I take a 544 × 352 crop and mask a ring 51 to 107 pixels from the center of the ear cup. I leave the damaged area out. On grayscale images I fit translation and rotation with OpenCV’s correlation matcher, findTransformECC, starting at identity with a 60-iteration cap and tolerance of 0.000001.",
    "I sample the donor through the inverse transform with bilinear filtering and blend through a 53-pixel radius disc blurred with a three-pixel Gaussian sigma. The mean channel error inside the damage drops to 2.00 out of 255 across 32 frames. A moving highlight can still give the repair away."
   ],
   "../tools/repair-pilot.py"
  ],
  [
   "fault",
   "Making the fault",
   "I kept a clean version of every frame on the right. That gave me a way to measure what each repair actually recovered.",
   [
    "I take frames 12 through 43 of the pilot shot at 16 frames per second. Inside a radius of 46 pixels around (392, 155), I sample up to 46 pixels right and 92 pixels up. The offset falls linearly to zero at the rim.",
    "I measure absolute channel differences against the clean crop inside that disc and average across frames. The injected fault scores 14.52 out of 255. Saving the clean frames lets me tell a plausible fill from a faithful repair."
   ],
   "../tools/repair-pilot.py"
  ],
  [
   "paste",
   "Direct paste",
   "Look for a small jump between the metal disc and the surrounding helmet. I deliberately skipped alignment here to show what goes wrong.",
   [
    "I take the same coordinates from five frames back, about 0.31 seconds at this cadence. I make a circular mask seven pixels wider than the damage and soften it with a Gaussian blur with a three-pixel sigma.",
    "For each channel I multiply the donor by that mask and the damaged frame by one minus the mask, then add them. Soft edges hide the cut but can’t correct motion. That leaves a mean error of 7.05 out of 255."
   ],
   "../tools/repair-pilot.py"
  ],
  [
   "fill",
   "Single-frame fill",
   "Watch what happens to the hardware on the right when I let an image model fill the hole. It has to guess what belongs there from the surrounding pixels.",
   [
    "I set a 48-pixel radius mask inside a 512-pixel square, clear the covered RGB values and pass the normalized image and mask to LaMa. I run each frame independently and copy back only pixels inside the hole.",
    "I keep the old rim as a reference and compare the fill with the untouched original. I measured 10.15 out of 255 mean channel error. The surface can look continuous in one frame while the screws change from frame to frame."
   ],
   "../tools/repair-pilot.py"
  ],
  [
   "flow",
   "In-between frames",
   "I’ve slowed both crops down by half. Watch the motion on the right between consecutive source frames. Those extra instants are estimates.",
   [
    "I store half the motion between frames on a 68 × 44 grid in sixteenths of a pixel. For a direct paste I substitute a smaller grid over the insert because it moves differently from the rim.",
    "I interpolate the vectors at every pixel, sample the two neighboring images in opposite directions and average them. I use the extra frames for playback at 32 fps in the scene. I keep scoring and manual inspection on the original 16 fps frames."
   ],
   "field/motion.js"
  ]
 ],
 "meadow": [
  [
   "wind",
   "Wind across the slope",
   "Pick one patch of grass and follow the gust into the next one. I needed every blade to feel the same wind even though they face different directions.",
   [
    "I sample the root position in world space. I use 1.52x + 0.64z for the broad wave, subtract six times the 18-second loop angle and add a slower bend across z. I layer a 13-cycle flutter over the top. Gale uses 1.7 plus 0.59 times the gust plus flutter.",
    "I multiply by the square of blade height along the mesh so the roots stay fixed. I turn the displacement back into each blade’s coordinates and apply it to the shadow pass too. Otherwise the tips would leave their shadows behind."
   ],
   "lab/meadow.js"
  ],
  [
   "roots",
   "Building a clump",
   "I’ve kept just a small patch here. Look at how the blades share a root but turn away from each other near the tips.",
   [
    "I divide a thin plane into five vertical sections, shrink its width by 0.68y + 0.32y² and curve it forward by 0.52y², with y running from zero to one. I repeat it seven times per clump at 2.4-radian intervals within 0.055 units of the root.",
    "I place 8,000 clumps across a 15-unit square, sink the roots 0.085 units into the slope and vary height, width and hue with a fixed random seed. Reusing one mesh lets me draw all 56,000 blades together."
   ],
   "lab/meadow.js"
  ],
  [
   "ripples",
   "Circular gust",
   "I’ve moved the camera overhead so you can see the rings run out from the center. Watch the pattern cross the slope without sliding the roots.",
   [
    "I replace the directional phase with 3.2 times horizontal distance from the origin minus 11 times the loop angle. I use 0.25 plus 1.32 times its sine as wind strength. Every blade at the same radius feels the wave together.",
    "I keep the existing bend direction and squared tip weighting. The gust travels in circles while the blades keep leaning along the prevailing wind. That distinction keeps it from looking like a spinning vortex."
   ],
   "lab/meadow.js"
  ],
  [
   "light",
   "Light through grass",
   "I’ve stopped the wind and moved the camera past the patch. Look at the fine yellow edges and the darker center of each clump.",
   [
    "I place a warm key along (−5, 4, −6). I estimate thinness as 0.33 plus 0.46 times height plus 0.4 times distance from the centerline. I multiply by light hitting the back and a fourth-power highlight when the view lines up with the light.",
    "I darken the root toward 11% brightness and lift the center rib by up to 14%. That gives me a readable cross-section on a two-sided strip without building a solid blade."
   ],
   "lab/meadow.js"
  ],
  [
   "ground",
   "Ground cover",
   "I’ve lifted off the grass so you can see the color that carries the field into the distance.",
   [
    "I subdivide a 120-unit plane 340 times each way, set height from three low sine and cosine waves near the viewer, then blend into larger hills between radii 6 and 20. I use the same height function to plant the grass.",
    "I repeat a 512-pixel grain texture 47 times, then mix in a rotated, warped copy at 52%. Two scales of color variation shift green toward straw. I keep the ground darker near the camera so gaps between the roots feel deep."
   ],
   "lab/meadow.js"
  ],
  [
   "haze",
   "Distant ridges",
   "I wanted depth beyond the last blade. I’ve left just the sky and the two ridges so you can see the gap between them.",
   [
    "I wrap two inward-facing cylinders around the field at radii 45 and 59. I vary the crest with five, 13, 51 and 123 cycles around each ring. I put the second crest higher to keep it visible behind the first.",
    "I use exponential squared fog at density 0.026 and blend the sky from warm near the horizon to blue above it. A broad eighth-power glow follows the same direction as the light on the blades."
   ],
   "lab/meadow.js"
  ]
 ],
 "fire": [
  [
   "flame",
   "Fire volume",
   "Look through the dark gaps near the tip. I wanted the flame to have depth from any angle, even when you move around the burner.",
   [
    "I trace each viewing ray through a 3.5 × 3.55 × 3.5 box starting 0.89 units above the floor. I take 84 evenly spaced samples with a small pixel-dependent offset. The base radius starts at 0.398 and narrows by 0.236 per unit of normalized height. I distort it with four noise scales weighted 0.46, 0.25, 0.17 and 0.12.",
    "I map dense regions from red to yellow-white. Each step adds opacity of one minus exp(−51 × density × step length), softened at the box edges. I stop at 99% opacity and use the first 3.5% for depth so the grate can cut into the flame."
   ],
   "lab/plume.js"
  ],
  [
   "jet",
   "Gas cone",
   "Watch the thin blue rim lift away from the darker center. I wanted the brightest region to wrap the fuel.",
   [
    "I shape a cone with radius 0.195 − 0.32y and a shell 0.034 units thick on either side. I let a softer turbulent layer extend outside it. I move noise upward at twice the open flame’s rate.",
    "I shift the heat colors to blue and cyan and concentrate the brightest line within 0.04 units of the shell. I fade the line between heights 0.45 and 0.7. In the scene I switch the two burner lights to blue on the same frame."
   ],
   "lab/plume.js"
  ],
  [
   "wind",
   "Wind shear",
   "The root stays on the grate while the top blows sideways. I wanted you to feel the draft without moving the burner.",
   [
    "For every sample I shift the flame’s center by height times 0.78 plus a sway of 0.12 inside that multiplier. I vary the sway with nine cycles per 18 seconds and subtract three times normalized height from its phase.",
    "I measure radius and sample turbulence in that shifted space. I leave a smaller oscillation across the draft. Applying the offset before shaping the fire lets the tongues roll around the bent column."
   ],
   "lab/plume.js"
  ],
  [
   "smolder",
   "Smoke off the bed",
   "Watch the wisps peel apart just above the coals. I raised the exposure here to make that faint movement easier to follow.",
   [
    "I start with a radius of 0.11 and add 0.086 per unit of height. I bend the center in two directions at nine and seven cycles per loop, then erode the edge with 0.49 times the fine noise and 0.19 times the curl.",
    "I fade the column between heights 0.34 and 1.28 and change from warm brown to gray in the first 0.38 units. I reduce the absorption multiplier from 51 to 12 so a single wisp stays translucent."
   ],
   "lab/plume.js"
  ],
  [
   "sparks",
   "Rising sparks",
   "I’ve left the sparks in the crosswind. Watch them spread out and stretch as they climb.",
   [
    "I reuse 96 low-poly spheres. I stagger their ages by 0.618034 of a cycle and assign each seven to 13 trips through the 18-second loop. The starting ring varies around 0.265 units and expands by 0.23 over a lifetime.",
    "I shift each spark sideways by 0.78 times its height in wind, stretch its vertical scale from 2.2 to 5.2 times its width, and shrink it to zero as it rises. I add the light without writing depth so the flecks can cross."
   ],
   "lab/plume.js"
  ],
  [
   "light",
   "Interactive firelight",
   "I’ve hidden the flame so you can watch the floor and the metal. Both catch the same uneven flicker.",
   [
    "I build a pulse from 1 + 0.13 sin(19θ) + 0.082 sin(31θ), with θ making one turn in 18 seconds. I use that value for flame height, a point light at 1.47 units and a softer bounce at 0.47.",
    "I give the upper light power 24 and reach 6, and the lower one power 3.05 and reach 2.75. The upper light uses a 512-pixel shadow map. I refresh it when the light changes position, since changing brightness alone doesn’t move the shadow."
   ],
   "lab/plume.js"
  ],
  [
   "coals",
   "Ember bed",
   "Look past the bright rim and watch the individual coals brighten at different times. I wanted heat left in the brazier after the flame drops.",
   [
    "I give the bed a red-orange emissive material and raise its strength to 1.64 times the shared flicker in Smolder. For coal group i I start with 0.015 + 0.04i and multiply by 0.6 + 0.4 sin((i + 4)θ + i).",
    "I multiply the coal response by 3.4 in this low-fire state and turn it off for the gas jet. I’ve removed the point lights here so the material’s own glow reads separately."
   ],
   "lab/plume.js"
  ]
 ],
 "flux": [
  [
   "threads",
   "Light filaments",
   "Watch the strands pass behind the knot. I wanted a loose bundle you could still follow through all three bends.",
   [
    "I start with one closed path and wind 320 fine ribbons around it, or 190 on smaller devices. Each gets a radius of 0.69 plus 0.73 times a random fraction cubed. That crowds the strands toward the core and leaves a few outliers to catch your eye.",
    "I turn the bundle five times along the path and add a slower three-cycle wobble. I draw each ribbon as a strip with additive color and depth writes off, so overlapping threads build light without cutting holes in one another."
   ],
   "flux.js"
  ],
  [
   "core",
   "Glass core",
   "Follow the highlight around the bend. I put the grooves on the tube itself so the reflection keeps turning as the camera moves.",
   [
    "I sweep a ring with 48 sides through 320 stations, or 192 on mobile. For one turn of u, my starting knot is x = sin u + 2 sin 2u, y = cos u − 2 cos 2u and z = −1.17 sin 3u.",
    "I take the path derivative to find forward and build two perpendicular axes for the ring. I vary the surface direction around it to create flutes. Narrow reflected highlights pick out the ridges even when I turn the glow off."
   ],
   "flux.js"
  ],
  [
   "trail",
   "Particle trails",
   "You can trace each spark back along a curve. I wanted the tail to record the turn it just made.",
   [
    "I assign each of 8,300 particles a seed and a speed. For each strip I evaluate its path at eight successively earlier times, including the motion of the knot. I join those points in pairs across the width of the trail.",
    "I taper the tail and reserve the longest strokes for the brightest sparks. On smaller devices I drop to 3,400 particles and keep the eight samples, because a corner in a long streak is very easy to spot."
   ],
   "flux.js"
  ],
  [
   "pulse",
   "Travelling pulse",
   "I start two waves where you touch the glass. Watch them come together again on the far side.",
   [
    "I render a hidden 128 × 128 image where each visible point records its distance around the loop. Reading one pixel gives me a starting coordinate even when three sections overlap on screen.",
    "I wrap the distance at the seam and send the fronts in opposite directions at 0.265 turns per second. I multiply the distance error by 56 before applying a bell curve for the bright crest. A broader, weaker wake stretches the color behind it."
   ],
   "flux.js"
  ],
  [
   "glow",
   "Light spill",
   "Look at the gap between two strands. I let the brightest ones light up that empty space.",
   [
    "I extract the highlights and shrink the image in five stages. A small blur on the smallest copy covers a wide part of the original, which gives me a broad wash at low cost.",
    "I add the scales back with weights of 0.49, 0.65, 0.76, 1.16 and 1.22. I compress the result with 1 − exp(−1.32 × color), then apply a power of 0.81 so I can keep color in the hottest crossings."
   ],
   "flux.js"
  ],
  [
   "shadow",
   "Contact shadows",
   "I’ve highlighted the contact mask in blue. This is what tells your eye which strand passes in front.",
   [
    "I compare the depth of the nearest surface with the depths around it. I start with four coarse checks and sample twelve more directions at short and long distances to catch both tight creases and wider overlaps.",
    "I use the result twice. At full strength I take 45% out of the surface color and 74% out of the glow. That extra cut keeps the blur from filling the very gap I’m trying to show you."
   ],
   "flux.js"
  ]
 ],
 "eclipse": [
  [
   "shift",
   "Hot and cold light",
   "Watch the pale side stay bright as the gas turns. I tied the color to which way the gas is moving past you.",
   [
    "At each crossing of the disc I build a tangent to the orbit and compare it with the direction of the viewing ray. I combine that signed speed with the hotter inner radius to shift the approaching side toward blue-white and the receding side toward amber.",
    "I calculate this for every crossing, including the strip you see over the top. That way the color stays attached to the orbit as I tilt the view. It’s an artistic approximation of Doppler shift."
   ],
   "eclipse.js"
  ],
  [
   "lens",
   "Bent starlight",
   "I took away the glowing disc so you can follow a star as it gets stretched around the center.",
   [
    "I march each viewing ray up to 48 times. The step is 0.177 times the current radius, so the closer I get, the more often I turn. I bend the ray inward using the part of the pull perpendicular to its direction and an inverse-square falloff.",
    "My mass control goes from 0.29 to 0.86. I stop a ray inside 0.91 or let it escape past 14 and sample the sky in its new direction. I chose that shortcut to make the bending interactive. It’s a stylized lens."
   ],
   "eclipse.js"
  ],
  [
   "stars",
   "Star field",
   "I need individual points of light and a broader band of dust behind them. The points give you a way to measure the distortion.",
   [
    "I divide the viewing directions into four overlapping grids at frequencies of 47, 83, 183 and 394. I scatter a star within selected cells and give it a tight center with a softer halo.",
    "I widen a tiny star according to the patch of sky covered by one pixel. That keeps distant points from blinking as I pan. I layer a colored cloud band behind them to make even the quieter stretches of sky readable."
   ],
   "eclipse.js"
  ],
  [
   "disc",
   "Shearing gas",
   "Look at how much faster the inner lanes slip around the hole. Here I’ve held the color shift steady so you can see the motion.",
   [
    "I test each step for a crossing of the horizontal plane, interpolate back to that point and shade radii from 1.85 to 7.8. I accumulate opacity exponentially so a second crossing can show through a thin patch of gas.",
    "I divide the angular motion by radius to the power of 1.5 and add 1.93 times the log of radius for the spiral. I blend two clocks half a cycle apart so I can reset the twist before it smears into a solid ring."
   ],
   "eclipse.js"
  ],
  [
   "wake",
   "Orbiting wakes",
   "I pulled out the two bright patches that travel around the disc. Follow the smaller orbit and you’ll see it gain on the larger one.",
   [
    "I place two local plumes at radii 2.64 and 3.96. Their angles advance at 0.72 and 0.39 radians per second. At each disc hit I measure the distance to the moving center in the plane of the gas.",
    "I soften each patch outward and run it through the same bent viewing rays and color shift as the disc. That’s how a single patch can appear in more than one place at once."
   ],
   "eclipse.js"
  ],
  [
   "veil",
   "Edge-on haze",
   "As I lower the camera, the thin disc becomes a cloud. I’ve lifted that faint light here so you can see its depth.",
   [
    "I give the gas a thickness of 0.025 plus 0.005 times the distance from the center. At each step along the curved ray I measure how far it sits above or below that band.",
    "I add a little light along the path, weighted by the distance travelled inside the layer. A grazing ray spends longer in the gas. This keeps a continuous glow when the flat disc would occupy less than a pixel."
   ],
   "eclipse.js"
  ],
  [
   "rim",
   "Light ring",
   "I’m changing the strength of the lens here. The fine bright line moves with the apparent edge of the shadow.",
   [
    "I measure how closely the original ray would pass the center. I put the ring at an offset of 0.91 plus 1.15 times my mass setting, then fall away from that distance on both sides.",
    "I layer two exponential profiles with rates of 46 and 6. The first gives me a crisp edge and the second a soft fringe that survives at smaller sizes. I tint the two sides differently to carry the direction of the orbit into the rim."
   ],
   "eclipse.js"
  ],
  [
   "flare",
   "Inward flare",
   "I trigger a blue flash when you touch the scene. Watch the light tighten into a ring and disappear.",
   [
    "I save the time of the touch. At each intersection with the disc I measure the distance to a moving band whose radius starts at 3.57 and falls by 1.22 units per second.",
    "I apply a narrow falloff around that radius and add the cool light before mapping brightness to the screen. Sending it through the same lens gives you the thin secondary arc just inside the main flash."
   ],
   "eclipse.js"
  ]
 ],
 "bloom": [
  [
   "petals",
   "Unfurling petals",
   "I’ve taken the middle out of the flower so you can see how the petals open in layers.",
   [
    "I build 56 petals on grids of 36 by 20 divisions, with 11 green sepals behind them. I rotate each new petal by about 2.4 radians, the golden angle. This fills the gaps without lining up the seams.",
    "I curl the grid along its length and cup it across its width. I delay the opening by 0.14 per tier and by up to another 0.09 along the blade. The tip catches up to the base, which gives the edge that little rolling motion."
   ],
   "bloom.js"
  ],
  [
   "heart",
   "Stamens and seeds",
   "Watch the yellow tips spring back together after I tap the flower. I wanted the movement to reach all the way into its center.",
   [
    "I distribute 143 stamens with small heads and 92 seed forms around the center. I position each head at the end of its own curved stalk so I can bend the stalk and carry the tip along with it.",
    "I add a kick of 0.095 × sin(13t) × exp(−3t), where t is seconds after the tap. The sine lets the stalk overshoot and the exponential damps each swing. The same tip positions give me a starting point for pollen."
   ],
   "bloom.js"
  ],
  [
   "dew",
   "Dew drops",
   "I’ve darkened the petal under the droplets. Follow the little pin of light as it moves from one side of a bead to the other.",
   [
    "I split the petal coordinates into cells at scales of 11 and 3.2. Beyond the first quarter of the blade I keep cells with a random value above 0.81. The cells bend with the petal, so the beads stay put.",
    "Inside each bead I reconstruct the surface direction of a rounded cap. I refract the view using a ratio of 0.75019, raise the highlight to a power of 78 and brighten the opposite edge where light gathers. I get a lens on each petal without adding hundreds of spheres."
   ],
   "bloom.js"
  ],
  [
   "light",
   "Light through petals",
   "I’m moving the light behind the bloom. Look for the thin edges warming up and the veins staying dark.",
   [
    "I make a thickness map on each petal. I start at 0.91, subtract 0.54 times the distance toward the tip and add 0.31 of the vein pattern and 0.11 of the grain. I give the green sepals 1.75 times the thickness.",
    "I attenuate the backlight through that thickness and tint it with the petal color. In the full shot I add a separate waxy reflection, starting at about 3.2% head-on. Here I’ve kept the transmitted light so you can see the structure inside."
   ],
   "bloom.js"
  ],
  [
   "shadow",
   "Overlapping shadows",
   "Every dark sliver here comes from another part of the flower blocking the light. Watch the gaps change as I move it.",
   [
    "I draw the posed flower from the light’s point of view into a 1,024-pixel square depth map. During shading I project each point back into that image and compare its distance with the nearest surface.",
    "I average a three-by-three neighborhood and start the depth offset at 0.0017, allowing for the surface tilt. Too little offset makes a petal shadow itself. Too much makes a shadow detach from the edge that casts it."
   ],
   "bloom.js"
  ],
  [
   "burst",
   "Pollen release",
   "I’ve left the tips in place so you can see where each grain comes from. Notice the slight delay between the first and last grains.",
   [
    "I reserve 164 particles for a tap. Each has a delay of up to 0.15 seconds and a lifetime between 1.37 and 2.42 seconds. I look up its stamen at the moment of release, including the spring motion.",
    "I move the grain from that saved position and let it drift independently. If I used the current tip position every frame, you’d see the whole cloud swing back with the flower. I’ve brightened the grains for this view."
   ],
   "bloom.js"
  ],
  [
   "pollen",
   "Floating pollen",
   "These grains keep moving while the flower is still. I’ve made them larger so you can see the difference between a sharp speck and a soft one.",
   [
    "I use the remaining slots in a pool of 660 particles on desktop, or 350 on the smaller setting. I stagger their ages over cycles of six to thirteen seconds and fade them near each end.",
    "I expand each speck as it moves away from the focus plane, easing the blur across distances from 0.18 to 2.3. I spread the light over that wider area so the soft shapes can drift across the subject quietly."
   ],
   "bloom.js"
  ],
  [
   "garden",
   "Out-of-focus garden",
   "I wanted you to feel the light coming through foliage behind the flower, even when the leaves are completely out of focus.",
   [
    "I scatter circles over three grids at frequencies of 3, 8 and 13. Each layer gets a different rotation in steps of 1.37 radians, with a seeded offset, radius and brightness in each cell.",
    "I soften the rims and mix cool shade with warmer patches along the light direction. Moving the light shifts the bands through those layers. I can suggest several depths of foliage with one background pass."
   ],
   "bloom.js"
  ]
 ],
 "monolith": [
  [
   "charge",
   "Charging the gate",
   "Follow the band of light around the stone. I wanted the energy to race ahead while the heavy ring barely turns.",
   [
    "I divide the ring into 33 segments and rotate the stone by 0.022 radians per second. I keep the gold pattern in each piece’s own coordinates so the inlay stays engraved as the pieces move.",
    "I run three waves of light around that pattern at 0.46 plus 0.72 times the strength setting. A tap adds a flash that fades as exp(−2.6t). Separating those speeds lets the stone feel heavy even when you hit the gate twice in a row."
   ],
   "monolith.js"
  ],
  [
   "aperture",
   "Through the portal",
   "I’ve left just the view through the opening. Watch how the waterfall shifts against the far hills as you move sideways.",
   [
    "I intersect the viewing ray with the gate plane and check a radius of 1.519. I compare that distance with the water hit so the near water can cover the opening. I move the intersection up 2.48 units into the second valley and redirect the ray into it.",
    "I take up to 76 steps toward the hills and test for trees close to the slopes. I shade the river and falls in that same space. Starting from the moving intersection gives you parallax right up to the edge of the hole."
   ],
   "monolith.js"
  ],
  [
   "arcs",
   "Orbiting arcs",
   "I’ve removed the ring so you can see where the lines narrow to a point. Each stroke actually travels through the gate.",
   [
    "I give 25 strips different starting angles, spaced by 2.39996 radians. Their speed matches the charge. Each trails by 0.18 to 0.99 radians, with a little four-cycle wobble in the radius.",
    "I multiply the width by a half sine so both ends close cleanly. I move the strips in depth and let the stones block them in the full shot. That short interruption as a line goes behind a stone helps put the light in the scene."
   ],
   "monolith.js"
  ],
  [
   "orbit",
   "Floating stones",
   "Look for the pieces drifting toward you as they travel around the gate. I’ve raised the exposure to show their unlit faces.",
   [
    "I scatter 82 blocks at radii of 1.87 plus 0.83 times a squared random value. I squash the vertical orbit to 86.4% and move each block in depth by up to 0.49 units twice per turn.",
    "I spin the pieces about their own axes and add up to 0.21 to the orbit radius on a pulse. Keeping the kick radial means the pieces keep their place in the procession when you activate the gate."
   ],
   "monolith.js"
  ],
  [
   "leaves",
   "Leaf vortex",
   "I let the leaves tell you which way the portal is pulling. Watch them tumble faster than they travel around it.",
   [
    "I scatter 361 curved leaf meshes, or 192 on the lighter setting. Over one lifetime I shrink the radius from 6.15 to 0.31, spiral through 1.52 turns and bring the leaf toward the plane of the gate.",
    "I rotate the leaf on two axes at 6.4 and 3.7 radians per second. A half sine scales it in and out at the ends of its life. I can recycle it on the outer orbit without a visible jump."
   ],
   "monolith.js"
  ],
  [
   "wind",
   "Wind in the cloak",
   "The shoulder stays still while the hem swings out. I used the scarf to show the same gust travelling a little farther.",
   [
    "I form the cloak around eleven folds. I multiply the billow by 0.21 times wind strength and the square of the distance down the cloth. That locks the neck in place and gives the hem room to move.",
    "For the scarf I combine two waves running along its length at 3.7 and 5 radians per second. I widen and cup the free end. Both garments read the same wind value so you can see them react to the gate together."
   ],
   "monolith.js"
  ],
  [
   "rain",
   "Driving rain",
   "Watch the angle of the streaks change as I turn up the wind. I’ve brightened them here so you can follow individual drops.",
   [
    "I spread a 41 by 41 grid across the water at 1.92 cells per unit. Each cell gets a different random time offset. I wrap that offset plus 0.72 times the clock to give the drop a repeating age.",
    "I work backward from the landing point through a height of 7.2 units and offset the top in the wind direction. The water reads the same clock and cell, so I know exactly when and where to start a ripple."
   ],
   "monolith.js"
  ],
  [
   "rings",
   "Ripples on the lake",
   "I’ve colored the surface slopes blue. Look for the small rain rings, the steady disturbance near the traveller and the much larger wave from a tap.",
   [
    "I expand a ring around each rain cell’s landing point by 0.344 times its age. Around the feet I use sin(44r − 3.3t) and damp it by exp(−1.47r), where r is the distance from the traveller.",
    "A tap sends a separate front across the lake at 3.8 units per second. I add the slopes together before sampling the reflection. All three sets of waves can disturb the same patch of sky."
   ],
   "monolith.js"
  ],
  [
   "mirror",
   "Lake reflection",
   "Look at the bright rim in the water. I need the reflection to show you the other side of the gate as well.",
   [
    "I render a second view with the camera mirrored across the water plane. I keep depth in that view so the stones hide the right parts of the opening. I store the bright result in a compressed color range.",
    "I square the stored value and divide it by one minus that square to recover the light. Then I offset the lookup with the water slope and vary reflectivity by viewing angle, starting at 2.04% looking straight down."
   ],
   "monolith.js"
  ],
  [
   "wet",
   "Wet basalt",
   "I’ve lifted the rocks out of the lake so you can follow the dark band along their bases.",
   [
    "I scatter 172 basalt pieces and calculate wetness from each surface point’s height. I blend from wet to dry between 0.025 and 0.31 units, perturbing the boundary with 0.09 units of surface grain.",
    "I darken the wet material by up to 43% and tighten the highlight by raising its exponent from 13 to 75. The same stone can have a dull top and a sharp reflection near the waterline."
   ],
   "monolith.js"
  ],
  [
   "storm",
   "Storm front",
   "The jagged ridge stays solid while the cloud cover moves across it. I used that difference in speed to give the valley depth.",
   [
    "I intersect the viewing ray with a series of cylinders around the scene. At each distance I evaluate an uneven ridge height from the angle around the cylinder. The nearest ridge above the ray hides the ones behind it.",
    "I sample cloud noise in the sky direction, vary its brightness with the storm and add a cool flash on the same clock as the bolts. Keeping the mountain outlines separate lets me push the sky brighter without losing the skyline."
   ],
   "monolith.js"
  ],
  [
   "lightning",
   "Forked lightning",
   "I slowed down one strike so you can see the forks. Watch the light come back through the same channel.",
   [
    "I project the ray onto a cylinder of radius 52 and offset the bolt sideways as a function of height. I add three branching paths and soften the light according to distance from each narrow core.",
    "I repeat the storm every 11.8 seconds with a two-second offset. Two peaks near 0.39 and 0.74 seconds light the paths and the cloud layer. Reusing the path makes the second pulse feel like part of the same strike."
   ],
   "monolith.js"
  ]
 ],
 "orrery": [
  [
   "transit",
   "Lunar transit",
   "Watch the blue moon cross the hot face of the sun. I timed the closest view to the middle of that crossing.",
   [
    "I use a 15-second cycle. I turn time into an angle, then subtract 0.8 times the square of the sine of half that angle. That changes the moon’s speed while bringing it back to the exact starting point.",
    "I place a moon of radius 0.07 in front of a sun of radius 0.285. I aim the camera down the eclipse direction as the push reaches its peak at 7.5 seconds. The meshes overlap in depth, so the curved edge holds up in close-up."
   ],
   "orrery-optics.js"
  ],
  [
   "sun",
   "Solar surface",
   "I wanted you to see the hot patches boil while the whole globe turns. Follow a bright seam and you can pick out both motions.",
   [
    "I sample three scales of noise on the surface of the sphere and weight them by 0.56, 0.29 and 0.15. I let the broad shapes set the temperature and use the finer ones to break up the edges of the cells.",
    "I pick out hot veins around a noise value of 0.515 and move from deep orange toward white as the heat rises. I vary the response toward the rim so the noisy surface still reads as a sphere."
   ],
   "orrery-instrument.js"
  ],
  [
   "loops",
   "Solar prominences",
   "I took the sun away so you can see the paths of the little loops that lift off its surface.",
   [
    "I distribute fourteen groups around the sun and give each group seven strands. I split each arch into 64 segments and offset its neighbors slightly in position and phase. The ends stay near the same patch of surface.",
    "I vary the emission along each loop and give the thread a narrow core and a wider skirt, using falloffs of 9 and 2.4. I add their light together so the crowded parts flare where the strands cross."
   ],
   "orrery-observatory.js"
  ],
  [
   "halo",
   "Corona",
   "This soft ring is the light just outside the globe. I keep it separate so I can change its reach without washing out the solar texture.",
   [
    "I measure the distance from the viewing line to the sun and subtract its radius of 0.285. I shape the light around that boundary with exponential falloffs at rates of 14 and 4, scaling the broader term by 0.49.",
    "I give the transit a short swell centered at 7.5 seconds with a width of about 0.69 seconds. That puts the strongest edge light where the dark moon gives you the most contrast."
   ],
   "orrery-observatory.js"
  ],
  [
   "sparks",
   "Solar sparks",
   "Notice how the sparks leave in different directions and then curl downward. I’ve enlarged them to show the short trails.",
   [
    "I stagger 144 particles across three-second lives. At birth I sample the orientation of the emitter and give each particle a launch speed between 0.36 and 0.92. I keep that starting direction as the mechanism turns.",
    "I damp the outward speed with a drag rate of 1.35 and add a downward acceleration of 0.12. I project the stroke along the motion and fade it before the next launch so the glow doesn’t trace a hard circle."
   ],
   "orrery-observatory.js"
  ],
  [
   "gimbals",
   "Nested gimbals",
   "Watch the inner ring turn as the outer one tilts. I wanted the two pivots to stay seated even in close-up.",
   [
    "I turn closed brass and bronze profiles around their axes, typically in 192 steps. I model the bevels in the profile so they catch thin highlights. The first set of pivots sits 34 degrees from vertical.",
    "I build a rotation frame for the meridian, then apply the second ring’s local rotation inside that frame. The outer swing uses 0.52 times the cycle sine and 0.34 of the push-in. The inner swing uses 0.46 and 0.96. That gives me a different rhythm with shared bearings."
   ],
   "orrery-instrument.js"
  ],
  [
   "windows",
   "Window light",
   "I removed the moving instrument to show how I built the light around it. The cool window shapes are what make the brass edges stand out.",
   [
    "I lay out the arch in wall coordinates with a radius of 0.68. I measure the distance to vertical bars at the center and 0.386 units to either side, then repeat horizontal bars at intervals of 0.46.",
    "Above the spring of the arch I blend into radial bars. I soften each line over its width on screen so the window keeps its detail as the camera moves. I carry those cool colors into the room around the warm instrument."
   ],
   "orrery-observatory.js"
  ],
  [
   "mist",
   "Window shafts",
   "I’ve turned up the blue light in the air. Look for the dim spaces between the shafts where the window bars block the light.",
   [
    "I sample eight points along each viewing ray over a distance of up to nine units. I stop at the nearest wall. At each point I slope the shaft in two directions, using x + 0.58y and z + 0.46y to define its cross section.",
    "I stripe the density with a squared sine at frequency 5 and move noise through it on a circular path. Multiplying each sample by the step length keeps the fog from getting brighter just because I take more samples."
   ],
   "orrery-observatory.js"
  ],
  [
   "dust",
   "Dust in the light",
   "I’ve raised the exposure on the dust. Watch for specks that appear as they drift into a beam and then slip back into shadow.",
   [
    "I reserve 280 particles for room dust and offset their positions and phases with a seed. I send them around small closed paths over the same cycle as the instrument. That lets me return to the first frame without resetting a cloud.",
    "I evaluate the light at each particle’s position and fade its soft screen-facing shape with that illumination. The shafts give the grains a place to appear, so I can leave most of the room dark."
   ],
   "orrery-observatory.js"
  ],
  [
   "glare",
   "Lens glow",
   "Here I’m showing you the soft image I add around the hottest areas. The edges spread well beyond the sharp outline of the sun.",
   [
    "I sample the scene four times across a shutter interval of 0.42 of a 24 fps frame. Each sample has its own depth. I extract values above 0.55 and blur with a three-by-three filter as I step through half, quarter and eighth resolution.",
    "I bring the near and far layers back at 0.06 and 0.12 with a warm tint. I scale the glow by the room left below white in each channel. That keeps detail in the hot core while light spreads into the shadows."
   ],
   "orrery.js"
  ]
 ],
 "redline": [
  [
   "trail",
   "Tail light trails",
   "Follow the outside corner of the car. I took the street away and lifted the exposure so you can see exactly where each red line starts.",
   [
    "I sample the ends of the rear light guides and the center brake light at 65 points in time, then join each pair of edges into a 64-segment ribbon. I reach back at least 0.62 seconds, extending the exposure through the two big sweeps.",
    "I project all those earlier suspension poses through the current camera. That keeps the trail in the street as you turn the view. I scale the light with speed and braking, and spread a softer return through the suspended water."
   ],
   "redline-fx.js"
  ],
  [
   "smoke",
   "Burnout smoke",
   "Watch the rear wheels. One side of the cloud can get ahead of the other even though both tires are spinning.",
   [
    "I estimate how much power each tire loses as it slips. I divide the heat between the wheels using those losses, adding a 2 kW floor so small changes near free rolling don’t flip the balance. I let the source build over 0.044 seconds.",
    "I release 12 soft volumes per second per side and keep up to 3.9 seconds of history. For each pixel I trace the path through an oval volume, disturb the density with moving noise and stop at the car’s depth. I’ve raised the density for this dark view."
   ],
   "redline-fx.js"
  ],
  [
   "sheet",
   "Low water sheet",
   "This is the layer that skims along the road under the smoke. Look at the gap between its top edge and the wing.",
   [
    "I take the rear wheel position at each birth time, 21 times per second. I carry some of the tread speed into the wake, damp it with drag and give this layer 41% of the wind displacement I give the hotter cloud.",
    "I ease the density down between 0.31 and 1.27 seconds and retire each volume at 1.4 seconds. I’ve made that thin layer denser here so you can see how quickly it settles against the pavement."
   ],
   "redline-fx.js"
  ],
  [
   "tread",
   "Water off the tread",
   "I wanted the first spray to hug the shoulder of the tire. I’ve isolated that short throw from the cloud it feeds.",
   [
    "I sample each rear wheel at 42 births per second and follow the outside shoulder toward the lip of the wheel well. I look 0.22 seconds farther back in the heat history to estimate how much of the original water remains.",
    "I cut these volumes off at 0.46 seconds. The high birth rate keeps the water connected to the wheel. As the tread heats up I reduce the film so the same tire can transition into smoke."
   ],
   "redline-fx.js"
  ],
  [
   "fan",
   "Front wheel spray",
   "Look just behind the front wheels. The spray spreads sideways during the turn and narrows as the car straightens.",
   [
    "I branch from the front hub positions and use 36 samples per second per wheel. I rotate the initial flow by the car’s heading at release and use the steering and sideways motion to spread the fine droplets.",
    "I give the fan a 0.45-second life and soften its edges with moving density. I’ve boosted it here because in the full shot it fills the gaps between individual bright drops."
   ],
   "redline-fx.js"
  ],
  [
   "curl",
   "Diffuser curl",
   "Look for the small roll of air just behind the axle. I wanted a pocket of spray to turn back on itself as the car swings around.",
   [
    "I emit 18 volumes per second per side from the rear contact history. The initial displacement grows as 1 − exp(−15t), with t in seconds, so the tightest bend happens just after release.",
    "I mix in 41% of the car’s velocity, damp it and let the return flow lift the pocket away from the lower sheet. I stop at 1.44 seconds and gate emission around the turns so the curl relaxes on the straight."
   ],
   "redline-fx.js"
  ],
  [
   "bank",
   "Drifting bank",
   "Watch the older cloud keep travelling across the road after the car changes direction. I let the wheels escape their own wake.",
   [
    "I start just seven large volumes per second per rear wheel and use the last 48 birth slots on each side. A volume can live 4.7 seconds. I sample position, heading and wheel work at its birth time so I can jump straight to any frame.",
    "I integrate the initial sideways speed with drag, then ease the older bank into the crosswind. I run the turbulence back through the same motion so surface detail coasts with the cloud when the car turns away."
   ],
   "redline-fx.js"
  ],
  [
   "spray",
   "Ballistic spray",
   "I’ve brightened and enlarged the individual drops. Watch how the larger ones travel well beyond the soft mist.",
   [
    "I distribute 5,600 possible streaks across the four moving contact patches. I look up the tire at the instant of release. For some rear drops I use an underfloor outlet, keeping the two sources distinct.",
    "I give fine droplets more horizontal drag and let gravity pull both sizes down. I stretch each particle between two positions along its flight and shade the curved water surface with a refractive index of 1.333. That produces a thin highlight that follows the path."
   ],
   "redline-fx.js"
  ],
  [
   "exhaust",
   "Exhaust and steam",
   "The two jets start at the back of the moving body. Look at how the oldest part hangs in the air as the outlets move away.",
   [
    "I use 72 volume slots in twelve groups of six at 30 births per second. I alternate sides and reserve every third pair for condensation. I transform each socket by the suspension pose at birth.",
    "I divide the flow by the combined outlet area to get an exit speed, then mix outside air into the widening jet. I’ve increased the density so you can see the hotter stream separate from the steam."
   ],
   "redline-fx.js"
  ],
  [
   "wing",
   "Wing mist",
   "Look under the wing for a thin red layer drifting sideways. I used that movement to make the crosswind visible.",
   [
    "I place four small volumes near the rear guides and sample the velocity of each guide over 0.024 seconds. I use the sideways component to peel water off the exposed side, easing in between 3.1 and 6 units per second.",
    "I spread a second layer under the wing and let the droplets settle as the yaw increases. I change the light with your viewpoint while keeping the water anchored to the actual airflow."
   ],
   "redline-fx.js"
  ],
  [
   "tails",
   "Backlit spray",
   "I’ve left just the two red pools hanging behind the tail lights. Their brightness changes as you look down the lamp axis.",
   [
    "I position a small volume at the midpoint of each rear guide, 0.08 units lower and 0.16 behind. I transform the camera into the car’s frame and measure how closely it lines up with the direction of the lamp.",
    "I ease the backlighting up as that alignment goes from 0.80 to 0.966. I also thin the water where crossflow strips the lens. The casing can hide a light from the side while its glow is still visible in the wake."
   ],
   "redline-fx.js"
  ],
  [
   "mist",
   "Settling mist",
   "Here’s the pocket of water left on the apron. I removed the car so you can see it drift even before the tires start feeding the wake.",
   [
    "I seed twenty overlapping volumes in a fixed patch behind the starting position. I stagger their sizes and phases, moving their centers by up to 0.15 units sideways and 0.11 vertically over the 15-second loop.",
    "I fade the density down from 1.37 to 3.3 seconds and bring it back from 13.4 to 14.6. Keeping this layer in street coordinates helps the beginning and end meet without dragging the mist along with the car."
   ],
   "redline-fx.js"
  ],
  [
   "beams",
   "Headlight beams",
   "I’ve dimmed the body so you can see where the rain catches the headlight beams. Look at how the hood cuts into the light.",
   [
    "In the orbit view I build the beam from sixteen overlapping patches of illuminated mist. I spread them out from the front light guides and widen their cross sections as they travel away from the source.",
    "I render the car’s depth first and shorten the light path wherever a panel is closer. I vary the scatter with the view direction and boost the mist for this close-up. That lets you look almost straight into the beam without lighting through the hood."
   ],
   "redline-fx.js"
  ],
  [
   "glare",
   "Lamp glare",
   "The thin line follows the bend in the headlight. I wanted the glare to keep that shape when you move around the nose.",
   [
    "I draw five screen-facing light shapes for the front and rear guides. For each front lamp I project four intermediate points between its ends and measure a pixel’s nearest distance to those five short segments.",
    "I give the bright center and the soft fringe different falloffs, then weight them by the lamp cue and viewing angle. Following the projected curve keeps the glow off the painted lip above the intake."
   ],
   "redline-fx.js"
  ],
  [
   "rain",
   "Falling rain",
   "Look at the change from a thin distant line to a broad streak near the lens. I’ve increased the contrast against the dark car.",
   [
    "I seed a 128 by 128 set of ground strikes. I work backward from each hit, using a fall speed of about 8 to 10 units per second. A negative age gives the airborne part of the drop.",
    "I project about 0.017 seconds of travel into a strip, soften its edges and use the same water shading as the tire spray. Working from the landing point lets me cut to a splash on the right frame."
   ],
   "redline-fx.js"
  ],
  [
   "splash",
   "Pavement splashes",
   "I moved the camera down to the road. Watch the small bright points kick back up after the rain lands.",
   [
    "I reuse the position and clock of each falling drop. When its age turns positive I switch to a short upward trajectory with a sideways component and pull it down with 9.81 units per second squared.",
    "I shade the streak along its changing direction and fade the return near the ground. I’ve increased the highlights in this view because the second flight occupies only a few pixels in the wide shot."
   ],
   "redline-fx.js"
  ],
  [
   "impact",
   "Panel impacts",
   "Look along the roofline. I wanted each little crown to leave the moving panel with some of the car’s momentum.",
   [
    "I sample 512 contact points on the body triangles. At each strike I recover the panel position, surface direction and velocity at the time it was hit. I launch up to four arms around the plane tangent to the panel.",
    "I add the panel velocity once at release, then advance each arm through the world under gravity. I retire it when it returns to the surface. The close view uses all four arms. I can reduce that count for the wider shot."
   ],
   "redline-fx.js"
  ],
  [
   "beads",
   "Beads and runoff",
   "I’ve colored the water blue so you can follow the stationary beads and the moving rivulets independently of the red paint.",
   [
    "I scatter pinned beads in a slightly warped grid at 79 cells per material unit. I widen each tiny bell-shaped bead as its footprint gets smaller on screen. Then I layer in two runoff clocks half a cycle apart for close views.",
    "I weight the pinned drops by 1.48 and the two moving contributions by 1.53 and 0.87. I reduce the result on sheltered and downward-facing surfaces. The water changes the reflection direction while the paint stays fixed beneath it."
   ],
   "redline-car.js"
  ],
  [
   "paint",
   "Paint and clearcoat",
   "Watch the white reflection cross the printed graphics. I wanted the paint, ink and metal to catch light differently under one polished surface.",
   [
    "I pack ivory, graphite and gold coverage into the red, green and blue channels of a 1,024-pixel square texture. I filter the mask as it gets smaller and shade each finish with its own roughness and color.",
    "I put the fine metallic surface directions underneath the clearcoat and water layers. I sample the night environment along the reflected view and add the nearby lamps separately so their highlights can travel continuously across the livery."
   ],
   "redline-car.js"
  ],
  [
   "axles",
   "Steering and wheel slip",
   "With the body removed, compare the angle of the front pair with the speed of the rear pair. I use these same moving parts to drive the spray.",
   [
    "I step the 1,120 kg car at 240 Hz with a tire friction coefficient of 0.90 and a center of gravity 0.39 m above the road. I keep a separate spin for each wheel and solve the two steering angles from the rack.",
    "I integrate damped springs for the body’s pitch, roll and lift. I save those poses with the wheel state, then interpolate them at render time. That keeps the brake hardware seated and gives every particle an exact launch position."
   ],
   "redline-motion.js"
  ],
  [
   "brakes",
   "Brake heat",
   "I stripped away the tires and turned up the heat colors. Watch how long the disc holds its glow after the pressure drops.",
   [
    "I keep a separate clamp force and heat value for each wheel. Every 1/240 second I multiply opposing torque by absolute wheel speed, multiply by the time step and divide by 6,200. I add that to the cooled disc value and cap the result at one.",
    "I let the old heat decay exponentially. That gives me a way to clamp a stopped wheel without adding heat. I map the disc to orange and the loaded hardware to yellow, then use the temperature again to dry the water on the rotor."
   ],
   "redline-motion.js"
  ],
  [
   "tracks",
   "Tire tracks",
   "I’ve made the rubber pale so you can see all four paths. Notice what happens where a wheel crosses an older mark.",
   [
    "I project the swept contact patches into a texture fixed to the pavement. For every new time step I draw four footprints and keep the largest value in each pixel. Repeated passes deepen a weak mark without accumulating unlimited brightness.",
    "I cache the last step I drew. If you wind back, I clear the map and rebuild up to that instant. That keeps marks from the end of the turn out of the beginning of the shot."
   ],
   "redline-mud.js"
  ],
  [
   "silt",
   "Raised road silt",
   "I’ve caught the raised edges in a grazing light. These are the little ridges that break the smooth outline of a reflected lamp.",
   [
    "I use the same two runoff channels and old wheel grooves for the stain and the raised geometry. I taper the ends of each shallow ridge and offset its crest unevenly along the channel.",
    "I keep the compressed earth fixed and let rain disturb the thin water at its edge. I use the same impact position and clock on the ridge and the road, then lift the exposure here so the small highlights stand out."
   ],
   "redline-mud.js"
  ],
  [
   "mirror",
   "Wet reflections",
   "Watch the red bars break into long streaks under the car. I’ve darkened the direct view to leave the reflection on the road.",
   [
    "I draw the car and lights into a mirrored view and undo the display curve before lighting the wet pavement. I sample short sections of each rear guide separately to recover lights that can fall between pixels in a half-size reflection.",
    "I offset the lookup with the road texture and use a reflectivity of 0.02037 straight down. I raise one minus the grazing-angle cosine to the fifth power to bring the reflection up toward the horizon."
   ],
   "redline.js"
  ],
  [
   "ripple",
   "Puddle texture",
   "I’ve turned the broad ripple pattern blue. The dark silhouette gives you a scale for the little breaks in the water.",
   [
    "I stretch noise across the pavement at 14 cycles in one direction and 33 in the other and center it on zero. In the final surface I add finer grain at scales of 89 by 121 and 147 by 153.",
    "I mix those signals with longer bands running along the lane. I use the same field to break up illumination and distort the mirror so the light catches the same ridges that bend the reflection."
   ],
   "redline.js"
  ],
  [
   "street",
   "Service lights",
   "I removed the car to show the light it drives through. Follow a red bar down to its broken reflection on the apron.",
   [
    "I intersect the camera ray with the wall and the ground and shade the nearer surface. I repeat the glowing rail along the bays and soften the light around each fixture. I keep their positions in the same street coordinates as the car.",
    "I evaluate their spill on the pavement and sample the reflected bars through the rough water. Reusing the fixture positions for the body highlights and the road is what makes the car look like it’s passing real lights."
   ],
   "redline.js"
  ],
  [
   "traffic",
   "Passing traffic",
   "Here’s one of the distant cars enlarged. I put the detail into the roofline, wheels and lamps because that’s what you see in the passing reflection.",
   [
    "I move three vehicles along a lane and intersect the view with each visible flank. Within a 4.45 by 1.53 unit outline I raise the cabin from a base height of 0.79 and taper it down toward the rear.",
    "I draw the windows, wheels and small light patches in those local coordinates. I reuse the same station along the lane for the wet-road response. That keeps a distant tail light and its glint moving together at very low screen coverage."
   ],
   "redline.js"
  ],
  [
   "shutter",
   "Shutter blur",
   "Watch the wheels and the edges of the wing as the car passes the camera. I’ve turned off the lens glow so you can study just the exposure.",
   [
    "I divide the open shutter into time intervals and sample a fresh pose near the middle of each one. I project visible points between the ends of each interval and weight their contribution by the share of time they cover.",
    "I vary the full interval from about 1/76 to 1/48 second in the multi-sample view and use 1/112 for the single draw. A shorter exposure near the cut helps the body hold its silhouette while the faster wheel detail softens."
   ],
   "redline-post.js"
  ],
  [
   "optics",
   "Lens scatter",
   "Look at the ghost of the headlights spreading across the frame. I’ve isolated and brightened what the lens adds after the shutter closes.",
   [
    "I sample the bright image at blur scales of 1.45, 2.65 and 4.15 with weights of 0.133, 0.142 and 0.065. I combine those scales with a directional flare and reduce their contribution where the image is already out of focus.",
    "I multiply the added light by the remaining distance to white in each channel. That gives me strong streaks beside a lamp while preserving color and detail inside it."
   ],
   "redline-post.js"
  ]
 ],
 "walker": [
  [
   "gait",
   "Picking a foothold",
   "I pulled the body away to show you the next landing spots. Watch a foot reach for the ground while the other three carry the load.",
   [
    "I alternate two sets of three legs, half a cycle apart. I test nearby patches under each proposed step and score distance, slope and unevenness. I add a steep penalty for exceeding 2.46 m of reach or folding inside 1.55 m horizontally.",
    "I save the chosen patch in route coordinates at lift-off. I ease into the next step with a squared sine for the lift and check 27 points under the tilted sole. Changing speed mid-step can’t move a planted foot."
   ],
   "lab/surveyor-support.js"
  ],
  [
   "drive",
   "Hydraulic drive",
   "Watch the silver rod disappear into the cylinder as the knee bends. I wanted both ends to stay pinned through the entire stroke.",
   [
    "I measure the distance between hip and foot. With the two leg lengths I use the cosine rule to find the knee angle. I use that angle again with crank lengths of 0.72 and 0.82 m to get the distance between the cylinder pins.",
    "I aim the barrel down the line between the pins and slide the rod along that line. I use a 0.508 m tube and a 0.535 m rod. Constraining the leg pose by the available travel keeps the piston from pulling free."
   ],
   "lab/surveyor-drive.js"
  ],
  [
   "load",
   "Weight and grip",
   "I made the machine heavy and the ground slippery for this pass. The taller bars carry more weight. Red means a foot is sliding.",
   [
    "I multiply the mass by lunar gravity, 1.62 m/s², then balance vertical force and the two tipping moments across each supporting triangle. During the handover I blend the load between the two triangles. One unit of bar height represents 850 newtons.",
    "I compare the slope with the grip setting, here 0.07. I integrate the excess downhill acceleration from touchdown and limit the slide to 14 cm of ankle travel. I used 1,500 kg and shifted the payload to make that limit easy to see."
   ],
   "lab/surveyor-support.js"
  ],
  [
   "suspension",
   "Chassis stability",
   "Look at the top of the dome as the feet cross the rocks. I let the deck respond to the hill and leave the sharp bumps to the legs.",
   [
    "I sample the ground at five points across the route, 0.52 m apart, at four successive one-metre stations. A cubic spline blends those rows into a smooth reference height for the deck.",
    "I move the projected center of mass back inside the loaded triangle if any foot would have to pull down on the ground. Here I’ve set a mass of 1,650 kg and a bias of −0.36 to show how the stance compensates."
   ],
   "lab/surveyor-support.js"
  ],
  [
   "route",
   "Choosing a route",
   "Follow the dotted line under the chassis. I gave the machine two ways to deal with an obstacle, depending on its size.",
   [
    "I divide the route into 24 m stretches and use a seed to place a major rock in each. For a block over 0.72 m high I expand its radius by 3.34 m to allow for the entire sweep of the legs, then choose the nearer clear side.",
    "I ease sideways with a half cosine over nine metres on either side of the rock. The slope of that curve sets the steering angle. I leave the smaller stones for the individual feet to negotiate."
   ],
   "lab/surveyor-ground.js"
  ],
  [
   "terrain",
   "Lunar terrain",
   "I removed the walker so you can see the surface its feet are testing. Watch the fine chips move past the larger shelves and craters.",
   [
    "I build the broad grades with smooth seeded noise, then place crater bowls, rims and boulders in smaller cells. I fracture the large blocks with two more noise layers at scales of three and seven. The same seed gives me the same route on replay.",
    "I sample the heights of the visible triangles when I solve a foot or bounce a stone. That matters on a sharp lip where the smooth function I used to generate the mesh can sit above the actual face."
   ],
   "lab/surveyor-ground.js"
  ],
  [
   "chips",
   "Kicked stones",
   "I’ve hidden the floor but kept its collision surface. Watch the chips skip at different heights and then roll downhill.",
   [
    "I throw ten stones per footfall from a ring 0.21 m out from the foot. I vary the radii from 7 to 31 mm and the upward speed from 0.17 to 0.63 m/s. I step their flight at 30 Hz with gravity set to 1.62 m/s².",
    "At contact I sample the local slope over 10 cm, reverse 29% of a strong normal impact and damp horizontal movement by 6%. I advance spin by distance divided by radius and cache 2.3 seconds per throw for replay."
   ],
   "lab/surveyor-dust.js"
  ],
  [
   "dust",
   "Footfall dust",
   "Look at the dust curling back toward the lifting ankle. I kept the leg in the frame so you can connect each puff to a step.",
   [
    "I place sixteen soft puffs around each landing and give them 1.73 seconds. I start the ring at 0.18 m and expand it by the square root of its age fraction, varying the radius around the circle.",
    "I measure the ankle’s lift and horizontal distance from the strike. I pull the nearby dust along with it and reduce that influence exponentially with distance squared. Each puff samples the terrain beneath it so the ring follows a slope."
   ],
   "lab/surveyor-dust.js"
  ]
 ],
 "smoke": [
  [
   "blast",
   "Boiler rupture",
   "I slowed down the first second of the release. Look for the tight flash inside the much slower roll of hot gas.",
   [
    "I start the rupture at 13.9 seconds. Frame 333 still holds the shell and 334 catches the flash. I trace each viewing ray through a box around the boiler and accumulate emitted light and absorption from front to back. In the room I stop at the first solid surface.",
    "I expand the main mass with 1 − exp(−2.0976t) and the faster kick with 1 − exp(−4.3012t). The initial flash falls as exp(−4.5t). That difference gives me a white center that cools while the edge is still expanding."
   ],
   "lab/boiler-fx.js"
  ],
  [
   "tear",
   "Splitting the shell",
   "I pulled the fire out of this view so you can see the metal give way. Look along the bright seam before the barrel lifts.",
   [
    "I model both sides of the split on a shell of radius 1.323 m, starting the seam near 1.276 m off the floor. I carry the opening back from the front flange, narrowing the cut as it approaches its hinge.",
    "I key the last recoil through frames 322, 327 and 332. After release I lift the barrel along a 1.125-second parabola peaking at 1.025 m and add a damped rocking motion. The light and steam outlets use the same moving frame."
   ],
   "lab/boiler-vessel.js"
  ],
  [
   "embers",
   "Steel spark shower",
   "Watch the lower sheet of sparks skate across the deck. I’ve turned up their light so you can pick out the moment they bounce.",
   [
    "I split 16,384 strokes into 12,288 higher sparks and 4,096 lower ones. I stagger release from 0.063 seconds after the split, damp horizontal speed at a rate of 3.55 and solve the floor hit under gravity of 9.81 m/s².",
    "I project the last 0.019 seconds of flight into each streak. A short brightness kick marks the impact and I keep a little vertical speed for a rebound. I test against the room depth before adding the strokes to the gas pass."
   ],
   "lab/boiler-cinders.js"
  ],
  [
   "shards",
   "Flying fragments",
   "I’ve hidden the walls and floor so you can follow the heavier pieces. Look for them changing direction when they reach the room boundaries.",
   [
    "I sample the moving seam at the exact release time of each piece. I transform its starting point into the room, then solve a gravity arc down to the clearance height of its rotated shape.",
    "I keep 31% of impact speed for the first rebound and 26% of that for the second. I reflect wall overshoot by 0.32 and damp the remaining horizontal travel exponentially. The closed flight equations let me jump to the end and get the same scatter."
   ],
   "lab/boiler-motion.js"
  ],
  [
   "bounce",
   "Light on the room",
   "I switched off the visible fireball. Watch the light travel from the split to the post and the floor in front of it.",
   [
    "I shape a short pulse from two rises, the first over 0.023 seconds and the second building to 0.25. I modulate it with the low-frequency cue and fade it exponentially at a rate of 2.72 after the peak.",
    "I drive the main flash up to 250 times that pulse. A second lamp at the near post comes in over 0.009 to 0.076 seconds at a scale of 75.3. I wanted the room to answer the flash a beat later."
   ],
   "lab/boiler.js"
  ],
  [
   "steam",
   "Front steam jet",
   "Watch the jet start narrow at the right and fray at its far end. I’ve raised the exposure on the steam and removed the casing.",
   [
    "I anchor the outlet at (0.03, 2.36, 2.58) in the vessel frame. I open the flow at 1.53 seconds and shut it down around 7.244. I let the jet travel a little over two metres and widen it with distance.",
    "At distance z I delay the front by z × (0.042 + 0.02z) seconds. I sample moving density through the cone and soften the edge with turbulence. That delay lets you see the release travel down the pipe axis."
   ],
   "lab/boiler-fx.js"
  ],
  [
   "valve",
   "Twin relief jets",
   "Look closely at the base. Two thin jets leave the valve separately before they spread into one plume.",
   [
    "I center the upper source at (−0.455, 3.49, 1.05) and aim the pair upward. I start at 4.04 seconds and taper off after 7.465. I give the flow 2.75 m of reach and carry the release time up the jet.",
    "I widen the envelope from 0.021 by adding 0.09h + 0.022h² at height h. Both streams feed the same moving noise farther up. I also use this delayed flow to drive the condensation overhead."
   ],
   "lab/boiler-fx.js"
  ],
  [
   "stack",
   "Smoke under the roof",
   "I’ve colored the density blue. Look at the dark space where the flue feeds a cloud that flattens against the ceiling.",
   [
    "I start the flue at (−0.38, 5.19, −0.49) and put the roof at 6.25 m. I sample up to 38 points through the volume. As the rising flow reaches the roof I switch to radial distance from the flue to carry the wave outward.",
    "I let the upper surface run ahead of the underside, then curl the edge back beneath it. I expand the spread from 1.71 to 3.73 m between 7.65 and 12.21 seconds. The low ceiling is what gives the smoke its flattened profile."
   ],
   "lab/boiler-fx.js"
  ],
  [
   "cloud",
   "Condensation",
   "I separated the wet steam from the dark smoke. Look at the warmer exhaust breaking up as it climbs past the cooler columns.",
   [
    "I trace three sources near the seam, door and crown. The seam travels with the barrel, so I transform the viewing ray back into its local coordinates. The broader cloud can keep moving through the room after it leaves the metal.",
    "I reject rays that miss all three regions, then take up to 48 samples with at least 0.079 m between them. I let the hot flow slow and widen and briefly light the wet steam as the first pressure front reaches it."
   ],
   "lab/boiler-fx.js"
  ],
  [
   "floor",
   "Settling exhaust",
   "I’ve highlighted the hanging pockets of haze. Watch the low one gather below the furnace door and warm as the pressure climbs.",
   [
    "I place an oval volume at (−0.137, 0.543, 2.581) with radii of about 1.09, 0.64 and 1.09 m. I bring it in from 3.23 to 4.32 seconds and change the light between 8.61 and 12.75.",
    "I find where the viewing ray enters and leaves each oval. I weight the distance inside by the density at the middle and a soft edge. I can fill these quiet areas with one sample per pocket and spend more on the rolling jets."
   ],
   "lab/boiler-fx.js"
  ],
  [
   "furnace",
   "Furnace blowback",
   "Watch the bright throat on the right. The leading edge curls back toward it as the first push loses force.",
   [
    "I send two pulses out of the grate. I bring the first up between 3.94 and 4.1 seconds and down from 6.54 to 6.91. The second rises from 7.49 to 7.75 and fades from 9.12 to 9.51.",
    "I move the noise through the accelerating front and roll it back along the shear layer. I put the strongest emission at the throat and mix cooler soot into the second pulse. This keeps the two releases from looking like the same loop."
   ],
   "lab/boiler-fx.js"
  ],
  [
   "cinders",
   "Furnace cinders",
   "These are the slow coals that lift out of the grate before the rupture. Watch their paths flatten when the furnace breathes out.",
   [
    "I start 68 strokes at (0, 1.03, 2.22) and stagger their ages over a cycle running at 0.97 turns per second. I raise them with age squared, reduce that lift by up to 55% during a puff and increase their forward speed.",
    "I connect the head to its position 0.018 seconds earlier. I fade light by one minus age squared and add it to the room image before the gas. I widened the strokes here so you can see their direction."
   ],
   "lab/boiler-cinders.js"
  ],
  [
   "heat",
   "Heat shimmer",
   "Watch the metal just above the fire door. I’ve exaggerated the bend so you can see where the hot air ends.",
   [
    "I put a tapered region 0.46 m above and 0.16 m ahead of the hearth light. I find the closest point on the viewing ray and run two nested waves through that region at a base phase speed of 14 radians per second.",
    "I offset the image by up to 0.0021 horizontally and 0.0027 vertically in normalized screen coordinates before scaling by heat and distance. I check depth again at the new pixel to keep foreground metal from bending with the background."
   ],
   "lab/boiler-post.js"
  ],
  [
   "dials",
   "Pressure needles",
   "Follow the three hands through the first rebound. I offset the smaller gauges just enough that you can see the shock move across the bank.",
   [
    "I interpolate the close needle’s readings at 24 frames per second and blend into the longer ten-sample-per-second curve between frames 55 and 62. During the rebound I advance the two smaller movements by 0.79 and 0.58 of a frame.",
    "I add a tap of 3.2 degrees that rings at 59 radians per second and dies with exp(−13t). I use the hiss and bass levels from the shot to vary the later rattle. The readings stay in sync when you scrub."
   ],
   "lab/boiler-dials.js"
  ],
  [
   "focus",
   "Pulling focus",
   "Watch the gauge markings soften as the camera leaves them. I removed the gas so you can follow the change in focus across the room.",
   [
    "I project the current focus mark onto the camera’s forward axis to get distance S. With a 65 mm gate I derive focal length f from the field of view. At depth z I compute the blur diameter as f² × ",
    "1 − S/z",
    " divided by N × (S − f), where N is the f-number.",
    "I open the lens from f/2.25 toward f/0.86 between 1.5 and 3.58 seconds, then stop down for the wide shot. I take depth into account when gathering nearby colors so a sharp needle stays clean against a soft background."
   ],
   "lab/boiler-post.js"
  ]
 ],
 "water": [
  [
   "entry",
   "Stone impact",
   "I’ve hidden the surface and slowed the impact down so you can see the stone pass through the crown of water it throws up.",
   [
    "I sample the moving water at the stone’s exact entry time. For this throw I use the strike at 5.72 seconds and a radius of 0.11 m. I spin the rock into the water under gravity, then damp its sideways travel and rotation over 0.13 seconds.",
    "I raise a folded sheet for the first 0.39 seconds. Each fan shares a direction with a group of droplets. I scale the upward speed by the square root of the intensity and stretch the drops along their velocity. They disappear when they fall back through the surface."
   ],
   "lab/entry.js"
  ],
  [
   "swell",
   "Moving surface",
   "I’ve replaced the reflections with a blue side light. You can see the shape of the waves before I add any foam or spray.",
   [
    "I displace a ten-metre grid with 244 divisions per side, or 174 on mobile. I stretch the outer rows beyond four metres to cover the distance while keeping the dense mesh around the pool. I sample wave height at the current time in the 18-second cycle.",
    "I read the height 4.5 cm to either side of each point to get the local tilt. I add moving noise at two pairs of scales, 9 and 12 for the chop and 39 and 43 for fine texture. I can light a ripple smaller than one triangle this way."
   ],
   "lab/water.js"
  ],
  [
   "lip",
   "Breaking crests",
   "Watch the edge of the wave tip forward and fold under itself. I’ve removed the flat water around it to show the overhang.",
   [
    "I give each breaker a separate mesh, 32 divisions across by 18 along on desktop. I anchor the uphill edge to the current wave height and move the crest and falling lip independently. That lets two parts of the same wave sit above one spot.",
    "I ease the height up over 0.22 seconds, break the edge up with several waves along its width and pull the tip down hardest at the far side of the mesh. I recycle up to ten patches after they collapse."
   ],
   "lab/surf.js"
  ],
  [
   "foam",
   "Surface foam",
   "Look for the white patches left behind when the water pulls back. I wanted the foam to tell you where the last wave had been.",
   [
    "I combine the breaking energy with distance to the nearest rock. I compare the previous wash height with the current surface and add foam on the retreat between 8 mm and 13 cm of difference.",
    "I sample the foam pattern twice with different offsets from the current map. I crossfade the pair over 1.5 seconds and cut threads from the red channel between 0.46 and 0.86. That lets the foam travel without stretching the pattern indefinitely."
   ],
   "lab/water.js"
  ],
  [
   "spray",
   "Crest spray",
   "These tiny drops come off the falling lip. I’ve enlarged them so you can see several launches along the same crest.",
   [
    "I place the release line 0.18 plus 0.81 times the breaker strength ahead of its origin. I scatter points across the width, staggering their release around the 0.42-second collapse. I give each an upward speed proportional to the square root of the crest height.",
    "I evaluate height as t × (upward speed − 4.905t) and give the drops a forward speed of 0.53 m/s plus lateral scatter. I fade them near the surface to keep the last frame from popping away."
   ],
   "lab/surf.js"
  ],
  [
   "drops",
   "Whitewater drops",
   "Look for the larger drops stretching on the way up and rounding off at the top. I use actual little meshes for this layer.",
   [
    "I read the splash locations from a 12 Hz burst schedule. I cap launch speed at 3.3 m/s, stagger the starts by up to 0.102 seconds and send out as many as fourteen drops per burst.",
    "I instance small five-sided sphere meshes with radii between 3 and 12 mm. I multiply their height by one plus 0.56 times absolute vertical speed. I’ve widened them in this view so the silhouettes survive at thumbnail size."
   ],
   "lab/water.js"
  ],
  [
   "under",
   "Submerged particles",
   "I lifted the surface out of the way to show the particles below it. Watch how the bubbles dive and rise while the mineral grains stay low.",
   [
    "I give each bubble a life of 0.64 to 1.85 seconds. I drive depth with the sine of the square root of its age fraction. That puts the deepest part early and leaves more time for the return to the surface.",
    "I delay the grains kicked up by a stone and give them a 2.1-second cycle just above the bed, rising by up to 0.32 m. I draw both into the underwater image before bending it through the waves. I’ve enlarged the points for this pass."
   ],
   "lab/surf.js"
  ],
  [
   "bubbles",
   "Air in the water",
   "The pale bands show you where air is mixed into the water. I use this softer layer behind the individual bubbles.",
   [
    "I read the amount of trapped air from the blue channel of the water volume map. I sample 23% of the way from the surface toward the bottom hit and multiply the value by 1.42, capped at 0.56.",
    "I fade the effect in over water depths of 2 to 38 cm and break it up with a texture sliding along the current. In the finished shot that air turns the clear water a milky turquoise wherever a wave collapses."
   ],
   "lab/water.js"
  ],
  [
   "sand",
   "Suspended sand",
   "I’ve pulled out the brown cloud under the water. Watch for the local bloom that follows the stone hitting the bed.",
   [
    "I store the sediment load in the fourth channel of the current map. I multiply it by 1.9, cap it at 0.38 and break it up with the drifting foam texture. I fade it into the final color between depths of 0.37 and 0.77 m.",
    "I start an extra cloud 0.12 seconds after the strike and expand it over 2.58 seconds. I move its center with the local current and raise and lower its strength with half a sine wave. It disperses as it travels."
   ],
   "lab/water.js"
  ],
  [
   "refract",
   "Bending the seabed",
   "Look at the gravel through the moving surface. I kept the bottom and rocks in this pass so you can see their outlines shift.",
   [
    "I render the scene without water into a color image and a depth map. I bend the viewing ray through the water using a ratio of 0.7502. I probe up to 1.5 m along it, then blend 57% toward the new screen position.",
    "I reject a sample that goes off screen or lands in front of the water. I dim the red, green and blue channels exponentially at rates of 1.27, 0.56 and 0.48 per metre. Red disappears first as the path gets longer."
   ],
   "lab/water.js"
  ],
  [
   "light",
   "Sunlight on the sand",
   "I’ve kept just the moving net of light on the bottom. The bright threads form where neighboring waves aim light at the same patch of sand.",
   [
    "I divide the surface into 240 steps across, or 128 on mobile. I use the wave slopes to bend sunlight toward a plane 0.72 m below zero. I draw those projected triangles into a 576-pixel square light map, reduced to 288 on mobile.",
    "I add overlapping patches and account for the change in triangle area. I divide by a reference level of 0.22 and clamp the multiplier between 0.28 and 3.7. That tames the flashes where a projected triangle becomes very thin."
   ],
   "lab/sunlight.js"
  ],
  [
   "mirror",
   "Water reflection",
   "Watch the rock shapes break apart as the surface tips toward you. I’ve raised the strength of the reflected image to make the distortion clear.",
   [
    "I flip the camera across the waterline, turn its up vector over and clip the view just below the surface. I leave the gravel and submerged particles out of that pass. I render at half resolution on desktop and 36% on mobile.",
    "I offset the reflection lookup with the wave slope, reducing the offset near contact. I start at 2.04% reflection when you look straight down and raise the response toward the horizon using a fifth power."
   ],
   "lab/water.js"
  ],
  [
   "specular",
   "Sun glints",
   "I’ve switched off the scenery and left the hard flashes of sun. Look at how the little lights join up near the horizon.",
   [
    "I compare each surface direction with the halfway direction between you and the sun. I start the squared roughness at 0.00039, then add up to 0.012 according to how quickly the normal changes across neighboring pixels.",
    "I combine that highlight shape with a grazing-angle reflection term and the shadow at that point. Widening a highlight when it falls below pixel size keeps the distant water from turning into flashing noise."
   ],
   "lab/water.js"
  ],
  [
   "rain",
   "Rain streaks",
   "I’ve put the rain against a dark background. Each drop already has a landing point on the moving water before you see it fall.",
   [
    "I seed 28,600 candidate strikes across a ten-metre square and an 18-second loop. I let the arrival rate move across the patch in bands, sort by time and group the events into 90 bins.",
    "I count backward from each strike at 5 to 8 m/s. I lean the path sideways by 0.12 times its height and cap the visible streak at 14 cm. I fade it close to contact so the ripple can take over at the same spot."
   ],
   "lab/shower.js"
  ],
  [
   "ripples",
   "Rain ripples",
   "Look for the expanding little circles crossing the larger waves. I’ve colored the combined surface tilt so you can see the rings overlap.",
   [
    "I use the same event time and weight as the streak. I move the ring out at 0.21 plus 0.107 times that weight in metres per second. I multiply a cosine at frequency 171 by a bell curve with coefficient 1,900 to confine it to a narrow band.",
    "I add positive and negative slopes into separate pairs of channels on a 1,280-pixel map, or 768 on mobile. I subtract those pairs when shading the water. Opposing ripples can cancel as well as reinforce each other."
   ],
   "lab/shower.js"
  ],
  [
   "film",
   "Water film on rock",
   "Blue marks the glossy film left by a wave. Look at how quickly it slips off steep faces while a shelf stays wet.",
   [
    "I record the wash height twelve times a second and pack four samples into each layer of a rolling texture. I test whether each sample reached the surface point, softening the contact across 12 mm on either side.",
    "I vary the film lifetime from 2.4 seconds on flatter areas to 1.3 on steep ones, then adjust for pores. I use the strongest surviving contact to drive the clearcoat. That way a second splash refreshes the gloss immediately."
   ],
   "lab/wetness.js"
  ],
  [
   "pores",
   "Damp stone",
   "I’ve marked the absorbed water in blue. Compare the wide stain with the narrow glossy film that drains away first.",
   [
    "I use the same contact history twice. For moisture inside the stone I blend the drying time from 5.8 to 10 seconds according to the pore texture. I keep the strongest remaining sample and let rougher patches hold a little extra.",
    "I darken wet stone toward roughly 35% of its dry color and reduce roughness by up to 0.115. Keeping the stain on a slower clock lets you read the last high-water mark even after the sharp reflection disappears."
   ],
   "lab/stone.js"
  ],
  [
   "lace",
   "Foam on the rocks",
   "Look for the fine blue fringe around the rocks. I’ve amplified it so you can follow the clumps draining down the stone.",
   [
    "I start with a seam about 5.2 cm wide around the waterline and compare it with three recent wash heights. I project the downhill direction onto the face and slide the foam pattern over it on two 1.5-second cycles, half a cycle apart.",
    "I use a second, finer texture to cut holes in the clumps. I mix the remaining patches toward pale foam and a roughness of 0.54, reducing clearcoat under them. This keeps foam from looking like a shiny painted stripe."
   ],
   "lab/stone.js"
  ]
 ],
 "undertow": [
  [
   "caustics",
   "Light on the creature",
   "Watch the bright net slide over the head and fins. I’ve removed the skin color so you can see where the surface focuses sunlight.",
   [
    "I sample a 512-pixel water map in world space, warp it with a three-dimensional density field and blend two scales as the light travels deeper. I layer finer tracery over the broad pattern, including a second lookup at 2.87 times the scale.",
    "I multiply by the light reaching the surface and the direction each patch faces. For this pass I extract the part of direct light above a wave value of 0.86. That keeps the moving light separate from the markings that turn with the animal."
   ],
   "undertow/reflection.js"
  ],
  [
   "spray",
   "Pressure surge",
   "Look at the gap between the two banks of white water. I launched them from the moving edges of the mouth and then hid the creature.",
   [
    "I sample four regions on each side of the opening, including the upper curl and a low return. I stagger 38 launches in each region starting around frame 42. I move the right side 1.7 frames later so the two fronts break unevenly.",
    "I give the fast cells 22 to 37 frames of life. I constrain their first motion to the curved lip and let the outward impulse take over as they clear it. Breaking up the density near the end leaves gaps between the leading rolls."
   ],
   "undertow/fx-surge.js"
  ],
  [
   "eddy",
   "Returning eddies",
   "The loose rolls of water turn back under the main surge. Watch the low one continue after the initial push has passed.",
   [
    "I divert roughly every third pressure cell into a slower path, with more on the lower edge. I let those cells live for 55 to 69 frames and orient the circulation around the moving cheek and upper arch.",
    "I introduce another eighteen returns from frame 86 at intervals of 1.16 frames. I keep this motion separate from the short front so I can hold a receding cloud in the shot long after the strong outward motion has ended."
   ],
   "undertow/fx-surge.js"
  ],
  [
   "foam",
   "Entrained bubbles",
   "I’ve stripped out the cloudy part of the surge. The little bright beads reveal how the air is carried inside each roll.",
   [
    "I give every pressure cell ten small bubbles. I scatter each one around its parent in three dimensions, with a radius of 0.017 plus 0.065 times a random number raised to 1.7. That favors the smaller beads.",
    "I carry their starting offsets through the moving cell and let the breakup spread them apart. I draw them as a batch of repeated geometry so I can keep thousands of individual glints moving with the larger flow."
   ],
   "undertow/fx-surge.js"
  ],
  [
   "debris",
   "Spinning fragments",
   "Some pieces tumble across your view while the smaller chips shoot past. I wanted a few shapes you could follow all the way through the surge.",
   [
    "I generate 1,260 fragments and give five large pieces specific launch frames of 48, 54, 57, 47 and 48. I set their initial velocity in the corridor’s coordinates at the mouth so a later turn of the head can’t steer them.",
    "I vary drag with the square of the alignment between the fragment’s face and the current. A flat piece loses more speed broadside than edge-on. I give the charcoal, pale and amber slivers distinct silhouettes so their rotation stays legible."
   ],
   "undertow/fx-surge.js"
  ],
  [
   "drift",
   "Suspended debris",
   "This is the long tail of the surge. Look for the grains that hang in the water after the fast pieces have left.",
   [
    "I seed 4,800 grains over a depth range starting at 3.15 m and extending another 23 m. I stagger their starts from frame 43 over a 46-frame window and let them live between 117 and 266 frames.",
    "I apply the initial pressure impulse and let it decay toward a slower current with local swirls. I vary the grain size with depth and enlarge it for this view. The long lifetimes keep the water disturbed after the source has closed."
   ],
   "undertow/fx-surge.js"
  ],
  [
   "shear",
   "Fin vortices",
   "Look for the fine particles bending around the trailing edges. I’ve left a dim silhouette so you can see which stroke moves the water.",
   [
    "I track six paths through the 360-frame cycle, the two diver fins, two wings and two gills. I sample every second frame on the fins and every third on the larger surfaces. I subtract the motion of the hips or nose to find the stroke itself.",
    "I place paired spirals on either side of a moving tip. I sample their influence at delays of 2, 7 and 13 frames for the fins and 3, 12 and 22 for the larger strokes. The enlarged grains keep coasting as each edge reverses."
   ],
   "undertow/fx-main.js"
  ],
  [
   "silt",
   "Silt at the shoulder",
   "I put this thin group of particles in the water ahead of the impact. Watch the current catch them at different depths.",
   [
    "I place twelve grains by hand around the shoulder pass, then distribute thirteen more in a spiral using a 2.39996-radian step. I vary their distance along the view by several metres so they don’t all cross the lens together.",
    "I give each station its own fraction of the current and a small spin. The outer group takes 75% to 117% of the base flow. I’ve magnified the grains here to show how a seemingly empty patch of water starts moving."
   ],
   "undertow/fx-main.js"
  ],
  [
   "snow",
   "Marine snow",
   "These are the slow specks you see before the surge. I use them to show how far the camera travels through the water.",
   [
    "I distribute 770 grains across a 64 m repeating stretch. I put their depth between 2.8 and 46.8 m and stagger one to four slow oscillations over the shot. The closest specks travel farther across the screen as the camera moves.",
    "I subtract camera travel and add the current in world coordinates. I hide the wrap by fading each grain between 27 and 32 m off center. I’ve enlarged the specks for this view so you can see the drift in the darker water."
   ],
   "undertow/fx-main.js"
  ],
  [
   "breath",
   "Regulator bubbles",
   "Watch the larger bubbles slide around the diver’s gear. I kept the mask and tank faintly visible to show what redirects them.",
   [
    "I reconstruct the exhaust fork from the head pose, extending the attachment by 13.75 mm to reach the outlet. I place stronger releases at frames 52 and 166. I keep the direction and the diver’s sideways speed from the instant each bubble leaves.",
    "I sample the 360-frame pose history and check the hood, hose segments and tank as the bubbles rise. I redirect horizontal travel near the gear while preserving the upward motion. Once clear, they drift with the current independently of the diver."
   ],
   "undertow/fx-air.js"
  ],
  [
   "torch",
   "Torch beam",
   "I’ve darkened the diver so you can follow the beam from the lens. Notice the bright center inside the much softer cone.",
   [
    "I intersect the viewing line with a widening cone attached to the moving lamp. At distance z in metres I give it a radius of 0.0172 + 0.128z. I sample only the length of the ray inside that shape.",
    "I blend two bell curves across the beam, 56% broad and 44% tight, with falloff rates of 2.05 and 10 on the squared relative radius. I add a faint outer haze and absorb the light with distance through the water."
   ],
   "undertow/fx-light.js"
  ],
  [
   "lamp",
   "Torch contact",
   "Here’s the instant the beam finds the creature. I’ve slowed the sweep and kept only the light that actually reaches a surface.",
   [
    "I project the distance from the lamp onto its forward axis. I divide the sideways miss by 0.016 plus 0.128 times the distance along the beam. This gives me a spot that widens at the same rate as the visible column of light.",
    "I shade each hit with its local surface direction, roughness and thickness. I’ve boosted that return in isolation. The moving folds break up the patch even when the lamp moves smoothly."
   ],
   "undertow/lights.js"
  ],
  [
   "skin",
   "Light through skin",
   "Look at the thinner fins and folds. I’ve raised the exposure on the soft green light passing through the tissue.",
   [
    "I combine a thinness map with a finer pattern in the skin. I soften the pattern between 0.32 and 0.63, weight it by the local flow mask and add 0.26 of the thinness signal.",
    "I tint the result with linear red, green and blue values of 0.033, 0.094 and 0.077. I reduce it in recessed areas using the surface occlusion. The soft transmitted light can then sit under the sharper reflective layer."
   ],
   "undertow/reflection.js"
  ],
  [
   "light",
   "Bioluminescence",
   "Watch the blue markings stay with the wing tips as the body turns. These are the animal’s own light-producing organs, called photophores.",
   [
    "I keep a separate emission value for the markings on the moving skin. I use a gain of 1.92 on the creature’s glow in the detailed shading path and control it separately from the broader light through the tissue.",
    "I vary the contribution through the skin with 0.48 plus 0.72 times its thinness. I apply water absorption after that. The marks can shine on the shadow side of a fin and still fade when the animal recedes."
   ],
   "undertow/reflection.js"
  ],
  [
   "rim",
   "Translucent rim",
   "I’ve saved just the thin green edge. It travels across the folds as the angle between you and the surface changes.",
   [
    "I measure how directly each surface faces the camera, subtract that from one and square it. I multiply by local thinness and use a green-blue tint with channel weights of 0.22, 0.46 and 0.41.",
    "I vary the result with elevation and darken it where neighboring folds block light. Weighting it by thickness keeps the heavy middle of the animal from getting the same bright outline as a delicate fin."
   ],
   "undertow/reflection.js"
  ],
  [
   "shafts",
   "Shafts of daylight",
   "I’ve removed the surface colors and kept the creatures as silhouettes. Watch the daylight stop at the first thing it hits.",
   [
    "I approximate each soft column of light using four depth planes. I use the slope of the water overhead and a 48-cell cubic noise field to shift the lanes. I vary their widths with a second sample of the short waves.",
    "I integrate the light only as far as the scene depth along each ray. I keep the tilt of the fan in the water’s coordinates so the shafts stay overhead as the lens swings beneath them."
   ],
   "undertow/water-light.js"
  ],
  [
   "surface",
   "Surface from below",
   "Look up through the water. I wanted the bright opening overhead to break into little moving fragments around its edges.",
   [
    "I combine the wide wave slope, fine ripples and a crossing wave with weights of 0.76, 0.37 and 0.18. I add those horizontal offsets to the surface direction and normalize it before calculating the viewing angle.",
    "I use that same disturbance to shift a bright opening with half-widths of 7.2 and 17.4 and a much wider halo. The reflection and the refracted sky move together, so you can still read a single surface."
   ],
   "undertow/water-light.js"
  ],
  [
   "pulse",
   "Touch pulse",
   "I triggered a pulse in open water. Follow the uneven leading edge as it spreads from the point you touch.",
   [
    "I correct the screen distance for the frame’s aspect ratio and move the crest outward by 0.65 frame heights per second. I start its width at 0.057 and add 0.25 per second.",
    "I offset the radius with 0.14 times the local water-density variation. I use a bell curve across that band and brighten it where the moving caustics fall. The ring broadens and breaks up as it travels through the water."
   ],
   "undertow/optics.js"
  ],
  [
   "bloom",
   "Underwater glow",
   "Here I’m showing only the light that spreads beyond the bright markings. I let the cyan points spill farther into the water than the daylight.",
   [
    "I blur the bright image separately, then weight its contribution by 0.116 plus 0.64 times the blue-green response. I’ve increased that contribution fourfold in this view to reveal the edges of the halo.",
    "I compress highlights above 0.31 with a smooth shoulder that leaves another 0.69 of range. I ease the very brightest colors toward white. That lets an intense speck keep a colored halo without lifting all the dark water around it."
   ],
   "undertow/optics.js"
  ]
 ],
 "ashfall": [
  [
   "meteor",
   "Incoming rock",
   "I tracked the rock all the way to the window. Watch how the bright seams turn with the crust as the rock comes toward you.",
   [
    "I use one flight path for the solid shell, its light and every piece of the wake. I transition from the distant mountain scale to the local set between frames 111 and 159. I sample the surface in the rock’s rotating coordinates so the hot seams stay attached.",
    "From frame 160 I take eleven positions and rotations across the shutter. I narrow the angle from 90 to 60 degrees over frames 170 to 178. I stop the blur at frame 181 because I wanted a single, sharp moment of contact."
   ],
   "ashfall/meteor.js"
  ],
  [
   "fracture",
   "Glass fracture",
   "I’ve taken the rock and flying debris out of the way. Look at the edge of the opening as the pane breaks.",
   [
    "I cut the hole into the pane geometry and read the edges of the new cut faces. I bake their nearest distances into a 128 by 256 texture. That gives me a precise way to shade the thin region next to the tear.",
    "I use frame 181 as zero for the fracture. I frost the shoulder, keep bright lines on the surviving laminate and return a little warm light into the clamp. I can move the camera along the glass and still see the thickness of the break."
   ],
   "ashfall/hatch.js"
  ],
  [
   "glass",
   "Glass spray",
   "Watch the first ring of splinters come toward you. The narrow curtain below it is moving in a different direction.",
   [
    "I emit 3,700 spinning four-sided chips from the torn circumference. I use a fixed random seed and evaluate each chip from its age over a 39-frame window. Every time you scrub back to the impact, the pieces follow the same paths.",
    "I give the front cone the highest speed, pull slower powder down the pane and peel a thin sheet off the sill. I rotate the big splinters more slowly so you can catch the bright horizon reflected in individual faces."
   ],
   "ashfall/hatch.js"
  ],
  [
   "spall",
   "Rock fragments",
   "I’ve isolated the hot flecks that come off the rock itself. Look for a second burst as the crust hits the pane.",
   [
    "Before impact I shed 540 quick droplets and up to 1,050 pieces of backlit spatter along the path. I keep the earlier launch positions, then let each piece move away with its own velocity.",
    "At impact I send 62 fragments out around a starting radius of 0.163 m with speeds of 0.006 to 0.044 m per frame. I vary life from five to 26 frames and add 27 larger flakes whose faces darken while they’re still tumbling."
   ],
   "ashfall/meteor.js"
  ],
  [
   "melt",
   "Molten fragments",
   "Look for the bright coating stretching away from the darker fragment. I slowed this part down to show the change from solid rock to dripping melt.",
   [
    "I start the breakup at frame 181. I give each deposit a track, a birth, a detachment and an impact. I build the rounded sections with 24 segments and ease the material in from 2.5 frames before its birth to 1.4 frames after.",
    "I let the melt sag before it breaks free. I reduce the radius in proportion to the square root of the stretch, then squash the shape over 3.7 frames at contact. The thin coating cools faster than the exposed interior."
   ],
   "ashfall/melt.js"
  ],
  [
   "vapor",
   "Hot gas at the rim",
   "I’ve taken the hard shell out so you can see where the white-hot gas pulls away from it. Watch the bright patch tighten on approach.",
   [
    "I subtract the current rock position from the previous one and divide by its radius. That gives me a trailing direction that responds to speed. I adjust the direction for launch, the turn and the final three frames before contact.",
    "I put a dense hot pocket and a dimmer haze at different distances along that axis. I pulse the hot pocket around frame 163 and bring it back toward the rim as the rock turns. The two layers cool and spread independently of the solid fragments."
   ],
   "ashfall/meteor.js"
  ],
  [
   "column",
   "Smoke trail",
   "I’m showing the continuous trail behind the projectile. Follow a fold as the hot center leaves it behind.",
   [
    "I sweep rings along the earlier gas positions, carrying the local direction, radius and age at each station. I smooth tight bends before building the tube so its outside edge can’t fold back through itself.",
    "I take twelve samples through the tube per viewing ray, or seven on touch devices. I shear the fine noise faster than the broad rolls and dilute the soot as the cross section expands. Once the rock hits, I let the old trail disperse without feeding it new gas."
   ],
   "ashfall/column.js"
  ],
  [
   "jet",
   "Eruption core",
   "I’ve moved close to the crater and hidden the mountain. Look at how quickly the first bright pocket breaks into smaller tongues.",
   [
    "I trigger the first release at frame 111 and a second at 331. I start with two overlapping hot volumes and scatter ten smaller lobes around their edge. I grow the main radius from 23 to 51 in the distant set’s coordinates as pressure builds.",
    "I group the rising lava into 61 bursts for the first launch. Five larger parcels in each group feed the flame shapes. I stretch them along their velocity and dim them with the square of their age fraction as they fall."
   ],
   "ashfall/vent.js"
  ],
  [
   "surge",
   "Pressure cloud",
   "This is the dark rolling shell around the eruption. The hot underside stays visible for a moment as the upper edge turns away.",
   [
    "I arrange 21 large lobes around the vent and one at its center. I scale the outer distance by 18 plus 92 times the pressure rise. I vary each lobe’s height and radius, keeping the same expansion clock for the first push.",
    "I distort their density with three-dimensional noise and light them from below. I add 214 thin radial fingers whose outward travel slows with a 26-frame drag time. Those narrow breaks keep the leading edge from forming a perfect circle."
   ],
   "ashfall/vent.js"
  ],
  [
   "spatter",
   "Lava spray",
   "Look at the small drops that get ahead of each burst. I gave them the same launch rhythm as the thick lava underneath.",
   [
    "I release 32 parcels per group, reserving the last 27 for fine spray. I widen the sideways variation from 1.8 to 6.1 and add up to 2.55 to the upward speed in the summit’s frame-based units.",
    "I calculate flight time as twice the initial upward speed divided by 0.88. I turn the long axis toward the velocity and shorten it at the peak. The warm color cools on the descent so the drops separate from the glowing vent behind them."
   ],
   "ashfall/vent.js"
  ],
  [
   "bombs",
   "Volcanic bombs",
   "I’ve cropped in on the first heavy blocks leaving the crater. Watch the little threads of ash hanging behind them.",
   [
    "I launch 32 blocks in the first burst and 24 in the later one. I stagger the ten largest across seven frames and the rest across nineteen. Each gets its own sideways speed, spin and upward speed, with a downward acceleration of 0.235 summit units per frame squared.",
    "I sample nineteen earlier points along each arc at intervals of 0.34 frames. I leave smoke at those points and let it drift. The blocks keep tumbling while the ash stretches away from their paths."
   ],
   "ashfall/vent.js"
  ],
  [
   "caldera",
   "Crater spillway",
   "I removed the ash so you can see the bright material crossing the rim. Look for the ridge that divides the first pour.",
   [
    "I build the cone as a radial mesh so its fluted outline holds up from the side. I use the same spillway coordinates for the height of the rock and the glowing material above it. Three overlapping ridges carry that shape into the valley.",
    "I delay the flow by 6.6 frames per unit of travel and add 5.1 more per unit past 1.68. That gives me a quick drop over the ledge and a slow spreading apron. I restart the supply on the second burst while keeping the old crust in place."
   ],
   "ashfall/caldera.js"
  ],
  [
   "lava",
   "River of lava",
   "I’ve darkened everything except the channel. Follow a patch of cooling crust as the river bends and divides.",
   [
    "I measure each point across the nearest branch as a fraction of the channel’s half-width. I use that coordinate and the distance downstream to move broad slabs, folds and fine breakup at cross-stream scales of 3.2, 8.7 and 21.",
    "I combine 68% of the broad slab pattern with 32% of the folds, then disturb it with the smaller features. I expose the brightest seams where that field crosses 0.48. Using the same flow for the crust and the heat keeps the cracks travelling with the rock."
   ],
   "ashfall/ground.js"
  ],
  [
   "plume",
   "Caldera plumes",
   "Here are the columns that keep rising between eruptions. Look for the thin overhang where the gas first rolls over the summit.",
   [
    "I put a box around each active vent and step through the gas from the entry face. I use 42 samples on desktop and 24 on touch devices. I make the summit box shorter so I get finer detail there with the same number of samples.",
    "I integrate the small pockets along the west wall separately in sixteen or nine steps. I vary the start within a sample interval to soften slice edges and move the lower lobes faster when fresh gas arrives."
   ],
   "ashfall/plumes.js"
  ],
  [
   "lightning",
   "Volcanic lightning",
   "I’ve slowed the second flash and removed its surrounding cloud. Watch the fine branch start just behind the main line.",
   [
    "I plot two connected paths in three dimensions for each strike, at frames 65 and 294. I split each section five times, moving the midpoint by a fraction of the remaining length. At the third level I let a shorter fork branch away at 52% strength.",
    "I draw each segment as a camera-facing strip. I bring up its light over two frames and decay it as exp(−0.57t) with t in frames. Two falloffs across the strip give me a narrow white center and a faint blue fringe."
   ],
   "ashfall/air.js"
  ],
  [
   "haze",
   "Light through ash",
   "I’ve kept the astronaut and hatch as silhouettes. Their edges show you exactly where I stop adding light along each line of sight.",
   [
    "I trace backward from each pixel through the airborne ash until I reach the first solid surface. I store extinction, warm light, a depth guide and cool scattering in four separate channels of a smaller image.",
    "I use the depth guide when enlarging the result. I multiply the scene color by the fraction of light that gets through and add the scattered light. I handle bright local sources separately so the glowing rock doesn’t blink between samples."
   ],
   "ashfall/air.js"
  ],
  [
   "fines",
   "Fine airborne dust",
   "These are the smallest grains. I’ve boosted their brightness so you can follow the wind as it curls around the figure.",
   [
    "I draw 210,000 valley particles and 87,000 tracers on desktop. On touch devices I reduce those counts to 24,900 and 14,800. I store projected movement in two color channels and the light and coverage in the other two.",
    "I read a softened version of the motion to get the direction of each streak. I average nine samples along it, scaled to a 25-pixel path at the reference resolution. That keeps the blur aligned even when the air reverses behind the suit."
   ],
   "ashfall.js"
  ],
  [
   "flakes",
   "Windborne flakes",
   "Compare these sharper flecks with the fine dust. Look for small groups that start out together and separate as they cross the wind.",
   [
    "On desktop I mix 52,000 ordinary flakes with 13,500 more that share their launch conditions in groups of 36. I vary drag within each group so the lighter particles peel away from the heavier ones.",
    "I sample the moving wind and collision fields and keep these grains on a sharper image layer. I cap a flake’s footprint at 18 pixels on desktop and five on touch devices. That preserves individual silhouettes against the softer streaks behind them."
   ],
   "ashfall/air.js"
  ],
  [
   "coals",
   "Glowing cinders",
   "I’ve isolated the hot spray that comes off the pane. Watch the center of the burst clear before the last particles cool.",
   [
    "I assign about 26.5% of the cinder stream to impact. I stagger that release by up to 0.183 seconds after frame 181 and turn any inward velocity back through the outward half of the sphere. I launch at 1.28 to 4.48 m/s.",
    "I fade the force between 0.44 and 1.33 seconds and let the heat fall with exp(−1.74t). Only some grains start hot. The mixture lets you see dark material moving alongside the incandescent fragments."
   ],
   "ashfall/cinders.js"
  ],
  [
   "deposit",
   "Ash settling",
   "I darkened the bare rock and lifted the pale deposits. Look for the strips of powder gathering on the sheltered side of each ridge.",
   [
    "I project terrain positions along and across the prevailing wind. I start two fronts 9.84 seconds apart and move them at a base speed of 2.04 m/s, adjusted by the wind control. I offset their paths using the terrain flow map.",
    "I add 0.42 of the sheltered slope to the collection pattern and subtract 0.11 of the exposed slope. I limit coverage on steep faces and hot embers. A temporary moving streak passes first and the accumulated stain remains in place."
   ],
   "ashfall/ground.js"
  ],
  [
   "heat",
   "Heat distortion",
   "I left the river and distant ridges visible so you can see the air bend them. I’ve increased the mix of the distorted image for this view.",
   [
    "I look nine reference pixels below the current sample for bright red-orange light. I use the red minus blue difference to locate heat, then move two scales of three-dimensional noise across it. The fine pattern runs at 2.6 times the broader one.",
    "I offset the image with those two currents. Before accepting a displaced river sample I check that its depth is beyond 4.5 units. This keeps a distant rising plume from bending the edge of the suit or the hatch."
   ],
   "ashfall.js"
  ],
  [
   "scour",
   "A gust through ash",
   "I triggered a gust in the ash beside the astronaut. Look for a pocket opening up and a denser curl forming on its downwind side.",
   [
    "When you touch the image I copy one pixel from the last air calculation. Its depth range places the gust in the cloud. I start with a radius of 0.169 times range, limited to 0.114 through 1.04 m, then expand it over time.",
    "I subtract density inside the pocket and push some of it toward a broken ring about a third of a radius wide. I apply the same swirling displacement to airborne particles. I keep the preceding gust alive so a second touch can overlap the first."
   ],
   "ashfall/scour.js"
  ],
  [
   "contact",
   "Glove contact",
   "I’ve cleared the air around the hatch. Follow the little shadows and reflections under the fingers as the gloves leave the glass.",
   [
    "For the first 70 frames I use eleven moving points on each hand, one palm and five pad-and-joint pairs. I skip points on the hatch farther than 0.46 m from the palm and test each nearby surface against the finger segments.",
    "I use a radius of 32 mm for the soft contact and 17 mm for the reflected finger. I apply them after the pane highlights so they interrupt the reflection at contact. Both follow the skinned hand pose when you scrub backward."
   ],
   "ashfall/hatch.js"
  ]
 ]
}
