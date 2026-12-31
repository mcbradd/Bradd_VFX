"""Compare cross-sections of the fitted male hand and unposed glove in millimetres.

Run with the locked build interpreter. These are transverse spans, not minimum
cloth thickness. Check clearances and web strain on the moving rig separately.
"""
import numpy as np
import glove


def measure():
    body, liner, faces, weights = glove.fit()
    # Each interior edge occurs twice. Keep the crossing in only one direction.
    edges = np.asarray([(a, b) for face in faces for a, b in zip(face, face[1:]+face[:1])])

    def sample(key, start, end, across):
        ray = np.array([sum(w.get(key+str(i), 0.) for i in (1, 2, 3)) > .5 for w in weights])
        links = edges[ray[edges].all(axis=1)]
        axis = glove.unit(end-start)
        across = glove.unit(across - axis*(axis @ across))
        center = glove.WRIST + .5*(start+end)

        def span(surface):
            points = surface[links] - center
            d = points @ axis
            hit = (d[:, 0] < 0) & (d[:, 1] >= 0)
            a, b = (points[hit] @ across).T
            near, far = d[hit].T
            if len(near) < 3:
                raise ValueError(f"Insufficient section crossings for {key}")
            return float(np.ptp(a+(b-a)*near/(near-far)))

        return [span(body), span(liner)]

    rows = {}
    for key, x, t, z, _, lengths, _ in glove.DIGITS:
        centers = np.array([[x, -t-d, z] for d in np.cumsum((0, *lengths))])
        rows[key] = [sample(key, a, b, glove.X) for a, b in zip(centers, centers[1:])]
    # Exclude the metacarpal embedded in the palm. The thumb flexion axis
    # gives a transverse direction in both exposed phalanges.
    rows["thumb"] = [sample("thumb", a, b, glove.THUMB_HINGE)
                     for a, b in zip(glove.THUMB[1:], glove.THUMB[2:])]
    return rows


def initial_grip():
    """Check the closed grip against the arm study cylinder before baking."""
    import model

    model.build()
    pose = model.palette(model.pose(model.control(0)))
    hand = pose[list(model.joints).index("hand")]
    # The fixed fixture is aligned to the wrist at the start of the study.
    center = hand[:3, :3] @ glove.JAMB + hand[:3, 3]
    axis = hand[:3, 0]
    gaps = {}
    for part in model.parts:
        if not part["name"].startswith("Glove_"):
            continue
        rel = model.skin(part, pose) - center
        along = rel @ axis
        radius = np.linalg.norm(rel-along[:, None]*axis, axis=1)
        distance = np.column_stack((radius-glove.JAMB_RADIUS, np.abs(along-15)-64))
        gap = np.linalg.norm(np.maximum(distance, 0), axis=1) + np.minimum(distance.max(1), 0)
        gaps[part["name"]] = float(gap.min())
    return min(gaps.items(), key=lambda pair: pair[1])


if __name__ == "__main__":
    for digit, sections in measure().items():
        print(digit, " | ".join(f"{a:.2f} to {b:.2f}" for a, b in sections))
        if any(not 0 < a < b for a, b in sections):
            raise ValueError(f"Insufficient transverse span on {digit}")
    name, gap = initial_grip()
    print(f"Closest glove part to the cylinder at frame 0 is {name} at {gap:.3f} mm")
    if gap < -.05:
        raise ValueError("Glove intersects the arm study cylinder")
