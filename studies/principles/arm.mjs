// The bench cylinder is fixed in the initial palm frame. All lengths are metres.
export const cylinder = {radius: .0217, halfLength: .064, center: [.015, -.067, -.054]}
const smooth = (a, b, value) => {
  const t = Math.min(1, Math.max(0, (value - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function placeGrip(palm, center, axis) {
  center.fromArray(cylinder.center)
  palm.localToWorld(center)
  axis.set(1, 0, 0).transformDirection(palm.matrixWorld)
}

// Distance to the closed finite cylinder, including both end faces.
export function gripGap(x, y, z, axis) {
  const axial = x * axis.x + y * axis.y + z * axis.z
  const radial = Math.sqrt(Math.max(0, x*x + y*y + z*z - axial*axial)) - cylinder.radius
  const end = Math.abs(axial) - cylinder.halfLength
  return Math.hypot(Math.max(0, radial), Math.max(0, end)) + Math.min(0, Math.max(radial, end))
}

export function padRanges(parts) {
  return parts.filter(([name]) => /^Glove_(Index|Middle|Ring|Little|Thumb)Pad$/.test(name))
    .map(([, , , , start, count]) => [start, start + count])
}

export function padGaps(mesh, geometry, ranges, center, axis, point) {
  return ranges.map(([start, end]) => {
    let gap = Infinity
    for (let index = start; index < end; index++) {
      point.fromBufferAttribute(geometry.attributes.position, index)
      mesh.applyBoneTransform(index, point)
      point.applyMatrix4(mesh.matrixWorld).sub(center)
      gap = Math.min(gap, gripGap(point.x, point.y, point.z, axis))
    }
    return gap
  })
}

export function armFinish(gaps, radians) {
  const load = gaps.reduce((sum, gap) => sum + 1 - smooth(.002, .014, gap), 0) / Math.max(1, gaps.length)
  const compression = smooth(Math.PI / 6, 2 * Math.PI / 3, radians)
  return {
    load, compression, bounce: .22 * load, polish: .17 * load,
    crease: .23 * compression, weave: .16 * compression
  }
}

const bandStart = .002, bandEnd = .026
export function armBand(gap) {
  return 1 - smooth(bandStart, bandEnd, gap)
}

const grain = [90.2, 220, 35.2]
export function grainPhase(x, y, z) {
  return grain[0] * x + grain[1] * y + grain[2] * z
}

export function armMaterial(shader, uniforms) {
  Object.assign(shader.uniforms, uniforms)
  shader.vertexShader = 'varying vec3 benchPoint, benchRest;\n' + shader.vertexShader.replace(
    '#include <project_vertex>',
    '#include <project_vertex>\n benchPoint=(modelMatrix*vec4(transformed,1.)).xyz; benchRest=position;'
  )
  shader.fragmentShader = `
    varying vec3 benchPoint, benchRest;
    uniform vec3 gripCenter, gripAxis, elbowCenter, elbowInside;
    uniform vec4 finishResponse;
    uniform vec3 gripKey;
  ` + shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
    #include <roughnessmap_fragment>
    vec3 lever = benchPoint - gripCenter;
    float span = dot(lever,gripAxis);
    float radial = length(lever-span*gripAxis)-${cylinder.radius};
    vec2 edge=vec2(radial,abs(span)-${cylinder.halfLength});
    float gap=length(max(edge,0.))+min(0.,max(edge.x,edge.y));
    float band=1.-smoothstep(${bandStart},${bandEnd},gap);
    float rubber=1.-smoothstep(.06,.28,dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)));
    float polish=finishResponse.y*band*rubber;
    roughnessFactor=max(.22,roughnessFactor-polish);
    vec3 fold=benchPoint-elbowCenter;
    float inside=smoothstep(-.03,.055,dot(fold,elbowInside));
    float crease=inside*(1.-smoothstep(.065,.145,length(fold)))*rubber;
    float phase=dot(benchRest,vec3(${grain.join(',')}));
    float weave=sin(phase)*max(0.,1.-fwidth(phase)*.4);
    diffuseColor.rgb*=1.+crease*(finishResponse.w*weave-finishResponse.z);
  `).replace('#include <opaque_fragment>', `
    vec3 normalWorld=inverseTransformDirection(normal,viewMatrix);
    vec3 radialDirection=-lever+span*gripAxis;
    vec3 inward=radialDirection/max(length(radialDirection),.00001);
    float facing=max(0.,dot(normalWorld,inward));
    float incident=.25+.75*max(0.,dot(gripKey,-inward));
    outgoingLight+=vec3(1.,.43,.17)*finishResponse.x*band*incident*(.15+.85*facing)*rubber;
    #include <opaque_fragment>
  `)
}
