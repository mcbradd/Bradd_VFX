# Publishing changes to study controls

Use an isolated worktree based on the latest origin/main when the shared checkout
contains other work. Inspect the full outgoing diff before pushing. Preserve
concurrent changes to the lab HTML, stylesheet and module versions. Refresh the
stylesheet URL whenever changing the lab CSS.

Keep the camera silhouette, readable Reset camera text, solid button faces and
SVG playback controls. Reset remains visible but disabled until the renderer
takes over. Pressure includes a third button for sound. Wrap controls instead
of clipping the label. Check the real renderer separately with
`python tools/check-lab.py <served-portfolio-root>`.

Run these commands at the Pages repository root to enable the local guard in a
fresh clone with no existing pre-push hook. If a hook exists, integrate the
check with it and preserve its input. Linked worktrees share Git's hooks.

```sh
python -m pip install playwright
python -m playwright install chromium
python tools/check-camera-controls.py
cp .githooks/pre-push "$(git rev-parse --git-common-dir)/hooks/pre-push"
chmod +x "$(git rev-parse --git-common-dir)/hooks/pre-push"
```

The hook tests the proposed main commit, independent of the active checkout.
It blocks changes to the player that fail the browser check. GitHub Actions
repeats the check on pushes to main and pull requests. Pages publishes from
main independently, so a remote check failure needs an immediate correction.
The fast check uses the real preview fallback and simulates enabled layout.
It does not render the scene. Review any intentional SVG redesign against
the camera and playback checks before updating them.
