"""Small, independent checks for the VFX craft guide. Python 3.12+, numpy, scipy, opencv-python, requests.
Optional --catalogue fetches one OpenGame example in memory. No external code or model runs.
"""
import argparse
import json
from scipy.linalg import solve_banded
import struct
import requests

import cv2 as cv
import numpy as np


def pulse(glsl):
    # Reconstruct an expanding ring from five timed keys and compare against the
    # analytic motion between keys. All distances are normalized to the shot.
    keys = np.linspace(0, 1, 5)
    frames = np.linspace(0, 1, 49)
    radius = lambda t: 0.12 + 0.65 * (1 - np.exp(-3 * t))
    reference = radius(frames)
    fitted = np.interp(frames, keys, radius(keys))
    uniform = np.interp(frames, [0, 1], radius(keys[[0, -1]]))
    assert np.allclose(fitted[::12], radius(keys))
    print("10  49 samples, radius error in a 512 px shot",
          *(round(np.max(np.abs(candidate - reference)) * 256, 3)
            for candidate in (uniform, fitted)))


    if glsl:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel="chrome")
            page = browser.new_page()
            result = page.evaluate("""({radii}) => {
                const canvas = document.createElement('canvas')
                canvas.width = canvas.height = 512
                const gl = canvas.getContext('webgl2', {antialias:false})
                if (!gl) throw Error('WebGL2 unavailable')
                const program = gl.createProgram()
                function attach(type, source) {
                    const shader = gl.createShader(type)
                    gl.shaderSource(shader, source)
                    gl.compileShader(shader)
                    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
                        throw Error(gl.getShaderInfoLog(shader))
                    gl.attachShader(program, shader)
                }
                attach(gl.VERTEX_SHADER, `#version 300 es
                    void main(){
                        vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
                        gl_Position = vec4(p*2.0-1.0,0.0,1.0);
                    }`)
                attach(gl.FRAGMENT_SHADER, `#version 300 es
                    precision highp float;
                    uniform float radius;
                    out vec4 color;
                    void main(){
                        float distance = length(gl_FragCoord.xy-vec2(256.0));
                        float value = 1.0 - smoothstep(0.0,1.0,abs(distance-radius)-1.0);
                        color = vec4(value,value,value,1.0);
                    }`)
                gl.linkProgram(program)
                if (!gl.getProgramParameter(program, gl.LINK_STATUS))
                    throw Error(gl.getProgramInfoLog(program))
                gl.useProgram(program)
                const scan = new Uint8Array(256*4)
                return radii.map(radius => {
                    gl.uniform1f(gl.getUniformLocation(program,'radius'), radius)
                    gl.drawArrays(gl.TRIANGLES, 0, 3)
                    gl.readPixels(256, 256, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, scan)
                    let sum=0, total=0
                    for (let i=0;i<256;i++) {
                        const value=scan[i*4]
                        sum += (i+.5)*value
                        total += value
                    }
                    return sum/total
                })
            }""", {"radii": (256*fitted).tolist()})
            browser.close()
        raster_error = np.max(np.abs(result - 256*fitted))
        assert raster_error < .5
        print("10  WebGL2 49 radial scans, max rasterization error px", round(raster_error, 3))


def joint():
    # A pair of bones rotate about the y axis. A ring halfway between them has
    # equal weights. Compare its transverse extent against a rotation at half angle.
    for degrees in (60, 90, 120):
        angle = np.deg2rad(degrees)
        point = np.array([1., 0.])
        rotate = lambda a: np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]])
        blended = (point + rotate(angle) @ point) / 2
        corrected = rotate(angle / 2) @ point
        print("18  axis twist", degrees, "radius fractions",
              round(np.linalg.norm(blended), 4), round(np.linalg.norm(corrected), 4))
        assert np.isclose(np.linalg.norm(blended), np.cos(angle / 2))


def effects():
    # Periodic 2D finite differences pair a backward divergence with a forward
    # gradient. The zero mode has no pressure gradient.
    rng = np.random.default_rng(23)
    n = 64
    field = rng.normal(size=(2, n, n))
    def divergence(v):
        return sum(component - np.roll(component, 1, axis)
                   for axis, component in enumerate(v))
    div = divergence(field)
    freq = np.arange(n) * 2 * np.pi / n
    laplacian = 2 * np.cos(freq[:, None]) + 2 * np.cos(freq[None, :]) - 4
    laplacian[0, 0] = 1
    pressure = np.fft.ifft2(np.fft.fft2(div) / laplacian).real
    projected = field - np.array([np.roll(pressure, -1, axis) - pressure
                                  for axis in (0, 1)])
    print("23  divergence RMS before/after",
          *(float(np.sqrt(np.mean(d**2))) for d in (div, divergence(projected))))
    assert np.max(np.abs(divergence(projected))) < 1e-10

    # An analytic burst can be played in reverse without integrating backward.
    velocities = rng.normal(size=(512, 3))
    gravity = np.array([0, -9.81, 0])
    def position(t):
        return velocities * t + gravity * (t * t / 2)
    samples = [position(k/60) for k in range(61)]
    assert all(np.array_equal(samples[k], position(k / 60)) for k in range(60, -1, -1))
    print("23  512 ballistic particles, 61 matching reverse samples")


def catalogue():
    url = "https://characters.opengame.io/v1/characters/istra-flint-of-observatory"
    response = requests.get(url, timeout=30)
    response.raise_for_status()
    info = response.json()
    for key in ("model", "model_with_animations"):
        response = requests.get(info[key]["glb"], timeout=60)
        response.raise_for_status()
        raw = response.content
        magic, version, size, length, kind = struct.unpack_from("<4s4I", raw)
        assert (magic, version, size, kind) == (b"glTF", 2, len(raw), 0x4e4f534a)
        doc = json.loads(raw[20:20+length])
        binary_length, binary_type = struct.unpack_from("<2I", raw, 20+length)
        assert binary_type == 0x004e4942 and binary_length == len(raw)-28-length
        primitive, = doc["meshes"][0]["primitives"]
        attr = primitive["attributes"]
        accessors = doc["accessors"]
        def read_attribute(name, dtype, component_type):
            accessor = accessors[attr[name]]
            assert accessor["componentType"] == component_type and accessor["type"] == "VEC4"
            view = doc["bufferViews"][accessor["bufferView"]]
            offset = 28+length+view.get("byteOffset", 0)+accessor.get("byteOffset", 0)
            return np.ndarray((accessor["count"], 4), dtype=dtype, buffer=raw,
                              offset=offset, strides=(view["byteStride"], np.dtype(dtype).itemsize))
        weights = read_attribute("WEIGHTS_0", "<u2", 5123)
        assert accessors[attr["WEIGHTS_0"]]["normalized"]
        joints = read_attribute("JOINTS_0", "u1", 5121)
        limit = len(doc["skins"][0]["joints"])
        assert joints.max() < limit
        triangles = accessors[primitive["indices"]]["count"] // 3
        errors = np.abs(weights.sum(axis=1).astype(float) / 65535 - 1)
        print("24 ", key, len(raw), "bytes", triangles, "triangles", limit, "joints",
              len(doc.get("animations", [])), "clips", "weight sum max error", errors.max(),
              "zero weights", np.count_nonzero(weights.sum(axis=1) == 0))
        if key == "model_with_animations":
            run = next(clip for clip in doc["animations"] if clip["name"] == "standard_run")
            print("24  standard_run channels", len(run["channels"]), "duration",
                  max(accessors[s["input"]]["max"][0] for s in run["samplers"]))


def projections(board_path):
    # Analytic ellipsoid silhouettes, orthographic camera, two arms lowered in
    # an A pose. Vary only the depth of the head and torso.
    def mask(degrees, depth):
        angle = np.deg2rad(degrees)
        image = np.zeros((300, 300), np.uint8)
        body = [(0, 96, 27, 40, 22), (0, 149, 42, 55, 24), (0, 43, 24, 29, 26)]
        for sign in (-1, 1):
            body.extend([(sign*18, 221, 16, 59, 16), (sign*20, 269, 16, 16, 19)])
            for step in range(7):
                body.append((sign*(39+8*step), 108+10*step, 11, 17, 11))
        for x, y, width, height, radius in body:
            z = radius * depth if x == 0 else radius
            center = (round(150 + x*np.cos(angle)), y)
            extent = round(np.hypot(width*np.cos(angle), z*np.sin(angle)))
            cv.ellipse(image, center, (extent, height), 0, 0, 360, 255, -1)
        return image
    board = []
    for angles in ((0, 45, 90, 135, 180, 225, 270, 315), (22, 112, 247)):
        for depth in (.65, .95):
            scores, regions = [], []
            for angle in angles:
                ref, candidate = mask(angle, 1), mask(angle, depth)
                both = cv.countNonZero(cv.bitwise_and(ref, candidate))
                either = cv.countNonZero(cv.bitwise_or(ref, candidate))
                scores.append(both / either)
                difference = cv.absdiff(ref, candidate)
                if board_path and len(angles) == 8:
                    shared = cv.bitwise_and(ref, candidate)
                    # Green is shared. Amber marks missing area. Magenta marks excess.
                    color = np.zeros((*ref.shape, 3), np.uint8)
                    color[shared > 0] = (90, 170, 100)
                    color[(ref > 0) & (candidate == 0)] = (40, 165, 255)
                    color[(ref == 0) & (candidate > 0)] = (210, 60, 230)
                    cv.putText(color, f"{angle} deg  IoU {scores[-1]:.3f}", (8, 294),
                               cv.FONT_HERSHEY_SIMPLEX, .45, (255, 255, 255), 1)
                    board.append(color)
                if cv.countNonZero(difference):
                    x, y, w, h = cv.boundingRect(difference)
                    regions.append((w*h, (x, y, w, h)))
            print("26/28  angles", angles, "depth", depth, "front or first", round(scores[0], 4),
                  "mean", round(np.mean(scores), 4), "worst", round(min(scores), 4),
                  "largest crop", max(regions)[1])


    if board_path:
        sheet = np.vstack([np.hstack(board[i:i+4]) for i in range(0, len(board), 4)])
        assert cv.imwrite(board_path, sheet)


def cloth():
    # A cross-section of a garment. Fixed ends track a moving circular obstacle.
    # Distance constraints preserve arc length. The contact check uses signed
    # circle distance, so the reported gap is radial and in metres.
    n = 75
    theta = np.linspace(-.6, .6, n)
    radius = .18
    thickness = .002
    normal = np.column_stack([np.sin(theta), -np.cos(theta)])
    initial = normal * (radius + thickness + .014*np.cos(theta*np.pi/1.2)[:, None]**2)
    rest = np.linalg.norm(np.diff(initial, axis=0), axis=1)
    for iterations in (6, 16):
        pos, prev = initial.copy(), initial.copy()
        readings, strain = [], []
        for frame in range(240):
            clock = frame / 120
            center = np.array([.015*np.sin(2*np.pi*clock), .01*np.sin(3*np.pi*clock)])
            velocity = .92 * (pos - prev)
            prev = pos.copy()
            pos += velocity + np.array([0., -9.81/120**2])
            pos[[0, -1]] = initial[[0, -1]] + center
            for _ in range(iterations):
                d = np.diff(pos, axis=0)
                length = np.linalg.norm(d, axis=1)
                unit = d / length[:, None]
                bands = np.zeros((3, n-1))
                bands[1] = 2
                bands[1, [0, -1]] = 1
                bands[0, 1:] = bands[2, :-1] = -np.sum(unit[:-1] * unit[1:], axis=1)
                impulses = solve_banded((1, 1), bands, length-rest)
                correction = unit * impulses[:, None]
                pos[1:-1] += correction[1:] - correction[:-1]
                relative = pos - center
                distance = np.linalg.norm(relative, axis=1)
                contact = distance < radius + thickness
                pos[contact] = center + relative[contact] * (
                    (radius + thickness) / distance[contact])[:, None]
            readings.append((np.linalg.norm(pos-center, axis=1) - radius) * 1000)
            strain.append(np.max(np.abs(np.linalg.norm(np.diff(pos, axis=0), axis=1)/rest - 1)))
        gaps = np.array(readings)
        print("27/37  iterations", iterations, "peak strain", round(max(strain), 5),
              "min gap mm", round(gaps.min(), 4), "side and center medians mm",
              np.round(np.median(gaps[:, [0, n//2, -1]], axis=0), 4),
              "center span mm", round(np.ptp(gaps[:, n//2]), 4))
        assert gaps.min() > 1.999
        if iterations == 16:
            assert max(strain) < 0.02


def body():
    # Reconcile the component and LOD counts in turntable-person/EXAMPLES.md.
    budget_rows = [
        ([12599, 5886, 2984, 13974, 943, 10903], 7169, 54458),
        ([25573, 782, 15314, 11608], 8657, 61934),
        ([25837, 2969, 15043, 10840], 8708, 63397),
    ]
    for parts, far, total in budget_rows:
        near = sum(parts)
        assert near + far == total
        print("29  near, far, combined triangles", near, far, total,
              "near range", 48000 <= near <= 55000, "far ceiling", far <= 8700)
    # Changes in independent shape and pose parameters should preserve topology.
    # A miniature limb uses a fixed ring grid and a local bend around the elbow.
    t = np.linspace(0, 1, 33)
    angle = np.arange(16) * 2*np.pi/16
    def limb(girth, bend):
        r = .045 + girth * np.sin(np.pi * t)**2
        x = t-.5
        y, z = r[:, None]*np.cos(angle), r[:, None]*np.sin(angle)
        theta = np.clip(x*8, 0, 1) * bend
        px = x[:, None]*np.cos(theta[:, None]) - y*np.sin(theta[:, None])
        py = x[:, None]*np.sin(theta[:, None]) + y*np.cos(theta[:, None])
        return np.stack([px, py, z], axis=2)
    neutral = limb(.01, 0)
    shaped = limb(.02, 0)
    bent = limb(.02, np.pi/2)
    assert neutral.shape == shaped.shape == bent.shape
    assert np.allclose(neutral[[0,-1]], shaped[[0,-1]])
    print("29  fixed topology", neutral.size // 3, "vertices",
          "shape change at elbow mm", round(np.linalg.norm(shaped[16,0] - neutral[16,0])*1000),
          "end displacement after bend mm", round(np.linalg.norm(bent[-1].mean(0) - shaped[-1].mean(0))*1000))

    # Check fit as each layer is added. An undersized garment turns a positive
    # neutral clearance into a local collision when the muscle volume changes.
    muscle = .03 + .02*np.sin(np.pi*t)**2
    skin = muscle + .007
    suit = skin + .004
    flexed = skin + .009*np.exp(-((t-.5)/.1)**2)
    adjusted = flexed + .004
    print("31  min clearance mm, neutral / flexed / adjusted",
          *(round(1000 * min(g), 3) for g in (suit-skin, suit-flexed, adjusted-flexed)))


    # Temporal offsets preserve the same endpoint while staging the transfer.
    frame = np.arange(25)
    motion = np.clip((frame[:, None] - np.array([0, 2, 4, 6])) / 12, 0, 1)
    movement = motion**2 * (3-2*motion)
    onset = np.argmax(movement > 0, axis=0)
    assert np.array_equal(onset, [1, 3, 5, 7])
    print("31  staggered hip/chest/head/hand first moving frames", onset)


def input_windows():
    # The simulation clock is independent of rendering cadence.
    # Sample integer delays on either side of a landing or a ledge departure.
    for rate in (30, 60, 120):
        window = round(rate*.1)
        hitstop = round(rate*.05)
        delays = np.arange(-window-1, window+2)
        coyote = (delays >= 0) & (delays <= window)
        buffer = (delays < 0) & (delays >= -window)
        assert not np.any(coyote & buffer)
        assert not coyote[-1] and not buffer[0]
        print("33  Hz", rate, "window ticks", window, "early/late ticks",
              int(buffer.sum()), int(coyote.sum()-1), "stop milliseconds", round(hitstop*1000/rate, 2))
    # An edge-triggered command is consumed on first use. A held input cannot
    # trigger a second jump after landing without a new press.
    pending = True
    jumps = []
    for tick in range(12):
        if tick in (3, 9) and pending:
            pending = False
            jumps.append(tick)
    assert jumps == [3]


def foam():
    # Test the low-pass filter separately from visual bubble placement.
    rng = np.random.default_rng(35)
    counts = rng.poisson(8, (96, 96)).astype(np.float64)
    weights = np.array([1., 4., 6., 4., 1.])/16
    blurred = cv.sepFilter2D(counts, -1, weights, weights, borderType=cv.BORDER_REPLICATE)
    assert np.isclose(cv.sepFilter2D(np.ones_like(counts), -1, weights, weights)[40,40], 1)
    print("35  uniform foam count std dev before/after", round(counts.std(), 3), round(blurred.std(), 3))
    # Small bubbles near large bubbles. Measure occupancy, not just density.
    large = rng.random((20, 2)) * .8 + .1
    angles = rng.random(200)*2*np.pi
    nearby = large[np.arange(200)%len(large)] + .045*np.column_stack([np.cos(angles), np.sin(angles)])
    uniform = rng.random((200, 2))
    def near_fraction(p):
        distance = np.linalg.norm(p[:, None]-large[None, :], axis=2)
        return np.mean(distance.min(axis=1) < .055)
    print("35  small bubbles within .055 of a large center", near_fraction(uniform), near_fraction(nearby))
    # Normalized radial edge profile for a patch on a flat surface.
    distance = np.linspace(0, 1, 101)
    blend = np.clip((distance - .65) / .35, 0, 1)
    opacity = 1 - blend**2 * (3 - 2*blend)
    assert np.all(np.diff(opacity) <= 0) and opacity[0] == 1 and opacity[-1] == 0
    print("35  opacity at normalized radii 0, .65, .85, 1", np.round(opacity[[0,65,85,100]], 3))
    # Approximate an orthographic refraction footprint under a sinusoidal surface.
    # Slope focuses rays where the map compresses. Accumulate energy in bins.
    x = np.arange(4096)/4096
    slope = .22*np.sin(8*np.pi*x)
    for depth in (0., .25):
        floor = (x + depth*(1 - 1/1.33)*slope) % 1
        bins = np.histogram(floor, bins=128, range=(0, 1))[0]
        assert bins.sum() == len(x)
        print("35  receiver depth", depth, "relative intensity range",
              np.round([bins.min()/bins.mean(), bins.max()/bins.mean()], 3))


def topology():
    # An arc at a joint provides a known reference. Use equal-angle segments to
    # isolate the effect of loop allocation on chord error.
    for segments in (2, 4, 8, 16):
        radius = .06
        theta = np.linspace(0, np.pi/2, segments+1)
        samples = np.column_stack([np.cos(theta), np.sin(theta)]) * radius
        midpoints = (samples[:-1] + samples[1:])/2
        error = radius - np.linalg.norm(midpoints, axis=1)
        print("38  90 degree bend", segments, "segments, maximum deviation mm",
              round(error.max()*1000, 3))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--catalogue", action="store_true")
    parser.add_argument("--glsl", action="store_true", help="Check the ring in Chrome through Playwright")
    parser.add_argument("--board", help="Optional PNG destination for the silhouette comparison")
    args = parser.parse_args()
    pulse(args.glsl)
    joint()
    effects()
    if args.catalogue:
        catalogue()
    projections(args.board)
    cloth()
    body()
    input_windows()
    foam()
    topology()
