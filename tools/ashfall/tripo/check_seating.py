"""Compare the browser's actual pane vertex shader to the IK contact frame."""
from pathlib import Path

import numpy as np
from playwright.sync_api import sync_playwright
from performance import N, Y, U, window_pose
from installation import handle


def check():
    fittings = Path(__file__).resolve().parents[3] / 'studies/ashfall/fittings.js'
    source = fittings.read_text(encoding='utf8').split('export const seating=`')[1].split('`')[0]
    # Four extreme points in the plane perpendicular to the hinge axis.
    # Probe quarter frames too, so a wrong tangent fails between marks.
    points = [[0, 1.597 + h, d] for h in (-.62, .62) for d in (-.1, .16)]
    points.extend([[-.441,1.432,.051],[-.353,1.284,.051],[-.289,1.699,.03832],[-.229,1.35,.0095]])
    frames = np.arange(0, 41, .25)
    inputs = [[*point, frame] for frame in frames for point in points]
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        actual = browser.new_page().evaluate(r"""([source, rows]) => {
          const gl = document.createElement('canvas').getContext('webgl2')
          const program = gl.createProgram()
          function attach(type, code) {
            const s = gl.createShader(type)
            gl.shaderSource(s, '#version 300 es\nprecision highp float;\n' + code)
            gl.compileShader(s)
            if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
            gl.attachShader(program, s)
          }
          attach(gl.VERTEX_SHADER, 'layout(location=0) in vec4 p; out vec3 result; float frame;\n'
            + source + '\nvoid main(){frame=p.w; result=paneSeat(p.x<0.?gripSeat(p.xyz):p.xyz); gl_Position=vec4(0.,0.,0.,1.);}')
          attach(gl.FRAGMENT_SHADER, 'out vec4 c; void main(){c=vec4(0.);}')
          gl.transformFeedbackVaryings(program, ['result'], gl.INTERLEAVED_ATTRIBS)
          gl.linkProgram(program)
          if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
          gl.useProgram(program)
          gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(rows.flat()), gl.STATIC_DRAW)
          gl.enableVertexAttribArray(0)
          gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0)
          const out = new Float32Array(rows.length*3)
          const target = gl.TRANSFORM_FEEDBACK_BUFFER
          gl.bindBufferBase(target, 0, gl.createBuffer())
          gl.bufferData(target, out.byteLength, gl.STREAM_READ)
          gl.enable(gl.RASTERIZER_DISCARD)
          gl.beginTransformFeedback(gl.POINTS)
          gl.drawArrays(gl.POINTS, 0, rows.length)
          gl.endTransformFeedback()
          gl.getBufferSubData(target, 0, out)
          if (gl.getError() !== gl.NO_ERROR) throw Error('Pane transform feedback failed')
          return Array.from(out)
        }""", [source, inputs])
        browser.close()
    expected = []
    tilt,hinge=handle()
    for x, y, z, frame in inputs:
        panel, offset = window_pose(frame)
        mount = U*x + Y*(y-1.597) + N*z
        if x<0:mount=tilt@(mount-hinge/1000)+hinge/1000
        pos = panel @ mount + offset/1000
        expected.append([U @ pos, 1.597 + Y @ pos, N @ pos])
    error = np.linalg.norm(np.reshape(actual, (-1, 3)) - expected, axis=1)*1000
    print(f'{len(inputs)} samples, max shader to IK error {error.max():.6f} mm')
    assert error.max() < .01, inputs[error.argmax()]


if __name__ == '__main__':
    check()
