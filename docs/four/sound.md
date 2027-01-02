# Audio, dialogue and gameplay references

These entries follow the [Nagi article](https://x.com/i/article/2134576069676064768). The linked revisions pin the reviewed documentation. The author tested CurioMesh separately. The following decisions use the published capabilities and the portfolio’s existing implementations.

For the article’s 2D workflow, export the sound separately from the sprite sheet and map. The game connects those assets at the event that triggers playback. For dialogue, choose the host first. Dialogic runs inside Godot and Ren’Py provides its own narrative runtime.

## N22 · jsfxr

The HTML5 sfxr port accepts saved parameters and can return samples at 44.1 kHz or a WAV data URI. The repository uses the Unlicense. The Pro product adds pack management. [README at b7b6aa27d6](https://github.com/chr15m/jsfxr/blob/b7b6aa27d62f8f356db267276bf54b451555c49d/README.md) · [License](https://github.com/chr15m/jsfxr/blob/b7b6aa27d62f8f356db267276bf54b451555c49d/UNLICENSE)

**Trial.** Give the impact row of the [timing guide](../../studies/lab/guide.html#post-33) a short optional demonstration of a transient. Render an original noise burst from fixed parameters offline. Compare a sharp attack against a softened attack at equal peak level. Use native audio controls and the shared mute preference. Check that the two sounds differ in onset, start only after user input and remain silent on initial load. Keep the table usable without sound. Reject if the example obscures the distinction between the attack and the longer body of an impact.

## N23 · Furnace

The tracker models chip voices and can build a headless player. Most code uses GPLv2 or later. ASIO builds use GPLv3, and emulation cores carry separate terms. [README at b6c54c82d3](https://github.com/tildearrow/furnace/blob/b6c54c82d35d2f81519788b0511ff9a76d2a008f/README.md) · [License](https://github.com/tildearrow/furnace/blob/b6c54c82d35d2f81519788b0511ff9a76d2a008f/LICENSE)

**Reject.** A chip percussion patch could illustrate a retro attack in the timing guide. The lesson needs a single onset comparison. Tracker sequencing and hardware emulation would add a second production workflow for a sample that N22 can generate directly. The layered wind, servo and ignition recordings in [Salt Circuit](../salt-circuit.md) serve a different acoustic goal.

## N24 · Audacity

The project is moving to Audacity 4. The repository describes a separate 3.x maintenance branch. The application uses GPLv3 with file-level exceptions. Documentation uses CC BY 3.0. [README at 22b01d1d1c](https://github.com/audacity/audacity/blob/22b01d1d1caefa612066fc2e6b281cf2c4a564f7/README.md) · [License](https://github.com/audacity/audacity/blob/22b01d1d1caefa612066fc2e6b281cf2c4a564f7/LICENSE.txt)

**Reject.** A waveform pass could inspect the nine saturated channel samples documented in [Ashfall](../ashfall-audio.md). Normalizing the track would change the deliberate gain match. The existing check already quantifies peak error, RMS difference and timing. An editor still suits manual trimming of future source recordings.

## N25 · Dialogic

Dialogic 2 uses Godot 4.5 or newer for character and dialogue timelines. The plugin uses MIT. [README at d0f40633f2](https://github.com/dialogic-godot/dialogic/blob/d0f40633f25481b3dcd1871a76de850b26c10a1b/README.md) · [License](https://github.com/dialogic-godot/dialogic/blob/d0f40633f25481b3dcd1871a76de850b26c10a1b/LICENSE)

**Reject.** A conversation timeline could trigger replies at the Call and Counter cuts in [Last Orders](../../studies/last-orders/index.html). Those controls seek a directed film and expose its render passes. Branching dialogue would require a parallel timeline and a Godot host for a scene with fixed editorial timing.

## N26 · Ren’Py

The visual novel engine provides labels, choices, rollback and screen state. Most of the engine uses MIT. Its distribution guide identifies LGPL components and a narrow CC0 dedication for generated starter files. [License details](https://www.renpy.org/doc/html/license.html) [README at 12d75f1cce](https://github.com/renpy/renpy/blob/12d75f1cce193bc0a529525905851b6d714c1dca/README.rst)

**Reject.** An interactive case study could ask readers to choose between two art directions. The [Overlords & Outlaws case study](../../portfolio/projects/overlords-and-outlaws/index.html) explains why the physical board returned. A narrative engine would add save state and a separate navigation model to an authored explanation that already links to the playable prototype.

## N27 · UniTask

The MIT library runs C# awaitables on Unity’s PlayerLoop, including in Unity WebGL builds. It exposes explicit update phases and cancellation. [README at bb18bb4a2c](https://github.com/Cysharp/UniTask/blob/bb18bb4a2cf4ecd48514823b6a9b29a1574e9b72/README.md) · [License](https://github.com/Cysharp/UniTask/blob/bb18bb4a2cf4ecd48514823b6a9b29a1574e9b72/LICENSE)

**Reject.** A cancellable task could manage audio readiness across scene changes in Unity. The [gallery](../../studies/site.js) handles browser audio permission at handoff and [the film player](../../studies/realtime/player.js) creates an AudioContext directly. A Unity runtime would introduce a second clock and lifecycle for existing browser events.

## N28 · LimboAI

The MIT Godot extension combines behavior trees and hierarchical state machines. Its version table pairs 1.9.x with Godot 4.8 or newer. [README at fb3ff803e9](https://github.com/limbonaut/limboai/blob/fb3ff803e97c0f0fd49f57c9b7ffb1f949f2c048/README.md) · [License](https://github.com/limbonaut/limboai/blob/fb3ff803e97c0f0fd49f57c9b7ffb1f949f2c048/LICENSE.md)

**Reject.** A behavior tree could select a competing player’s next move in [Overlords & Outlaws](../../game/). The current presentation emphasizes physical card handling. A Godot extension would require a separate decision runtime and a defined opponent strategy. Camera and playback states in the film viewer have explicit controls and predictable transitions.

## N29 · Godot demo projects

Each project.godot directory contains an independent example. The MIT collection tracks engine branches, with master targeting the development version. [README at 64e8cd6dd1](https://github.com/godotengine/godot-demo-projects/blob/64e8cd6dd1495acf1dfa1461d632b9b18abeab0e/README.md) · [License](https://github.com/godotengine/godot-demo-projects/blob/64e8cd6dd1495acf1dfa1461d632b9b18abeab0e/LICENSE.md)

**Reject.** A matching stable branch could supply a reference implementation for studying input and fixed updates. The [field guide](../../studies/lab/guide.html#post-33) already measures tick boundaries and input consumption. Adding a Godot project would introduce host-specific behavior into a browser timing lesson.

## N30 · Godot Open RPG

The MIT work in progress demonstrates turn-based 2D RPG structure in Godot 4.7.2 or later. Its authors describe it as a learning project. [README at d59f2f71bc](https://github.com/gdquest-demos/godot-open-rpg/blob/d59f2f71bc046ac53239a4e590861269e7100a36/README.md) · [License](https://github.com/gdquest-demos/godot-open-rpg/blob/d59f2f71bc046ac53239a4e590861269e7100a36/LICENSE)

**Reject.** A turn sequence could illustrate rule transitions in the [card prototype](../../game/). The specific art direction relies on printed faces, thickness and a spatial table. Porting an RPG’s battle flow would change the rule model without improving those interactions.

## N31 · Godot Visual Effects

Self-contained 2D examples cover explosions, laser beams, afterimages, starfields and trails. Code and Godot resources use MIT. The art license is CC BY-NC-SA 4.0. [README at 647a8f1bce](https://github.com/gdquest-demos/godot-visual-effects/blob/647a8f1bcecd0b8634f2abe045abb8433b3b3149/README.md) · [License](https://github.com/gdquest-demos/godot-visual-effects/blob/647a8f1bcecd0b8634f2abe045abb8433b3b3149/LICENSE)

**Reject.** A fading trail is a useful reference for [the boiler cinders](../../studies/lab/boiler-cinders.js). The current shader discards fragments behind the surface and scales emission by age and heat. A screen-space afterimage would risk showing sparks through metal when the camera moves. Keep the depth-aware treatment and original art.

## N32 · Celeste

The repository includes selected player classes and issue tracking. MIT covers the released code. The commercial game and assets are excluded. [README at 1b0ce45c75](https://github.com/NoelFB/Celeste/blob/1b0ce45c75e05649ae91b44a8bb6b196684e4352/README.md) · [License](https://github.com/NoelFB/Celeste/blob/1b0ce45c75e05649ae91b44a8bb6b196684e4352/LICENSE) · [Grace timer](https://github.com/NoelFB/Celeste/blob/1b0ce45c75e05649ae91b44a8bb6b196684e4352/Source/Player/Player.cs#L714-L720) · [Jump consumption](https://github.com/NoelFB/Celeste/blob/1b0ce45c75e05649ae91b44a8bb6b196684e4352/Source/Player/Player.cs#L1660-L1664)

**Trial.** Add a source annotation to [the timing guide](../../studies/lab/guide.html#post-33). Explain that ground contact refreshes a 0.1-second grace timer, airborne updates count it down, and a jump consumes the buffered press and clears grace. Link the source beside the existing timing fixture. Check the three statements against the published class and open the guide at post 33 to verify the link and the distinction between the game code and the local fixture.
