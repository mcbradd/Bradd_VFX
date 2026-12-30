import {interpolate} from './base/stage.js?v=2'

// Rigid landmarks on the brow flange, regulator and ear cover.
// Frame, tracking displacement (px), magnification, optical roll (rad).
const keys=[
  [66,12.609,-5.823,0.993618,-0.029847],
  [67,12.609,-5.823,0.993618,-0.029847],
  [68,11.876,-6.316,0.997541,-0.031499],
  [69,11.499,-4.713,0.997437,-0.032357],
  [70,11.488,-4.689,0.997422,-0.032477],
  [71,10.698,-2.864,0.995146,-0.029034],
  [72,8.832,-5.292,0.996941,-0.025487],
  [73,8.828,-5.291,0.99693,-0.025502],
  [74,8.535,-6.993,0.998222,-0.024619],
  [75,8.698,-6.06,0.997499,-0.023818],
  [76,8.693,-6.056,0.997503,-0.023851],
  [77,8.779,-3.518,0.99806,-0.025097],
  [78,8.53,-4.865,0.994784,-0.028886],
  [79,8.53,-4.865,0.994784,-0.028887],
  [80,8.286,-4.482,0.994907,-0.027531],
  [81,5.911,-3.355,0.997282,-0.021921],
  [82,5.909,-3.361,0.997251,-0.021913],
  [83,5.763,-3.951,0.998231,-0.017764],
  [84,7.313,-4.213,0.998239,-0.015613],
  [85,7.318,-4.213,0.998254,-0.015595],
  [86,8.581,-2.22,0.999308,-0.01857],
  [87,10.519,-3.862,0.998718,-0.030303],
  [88,10.511,-3.876,0.998648,-0.03032],
  [89,10.63,-4.389,0.998197,-0.031777],
  [90,11.377,-4.046,0.999928,-0.027953],
  [91,11.378,-4.046,0.999929,-0.027951],
  [92,10.534,-2.054,1.001411,-0.023232],
  [93,7.818,-1.572,1.00211,-0.017279],
  [94,7.818,-1.572,1.00211,-0.017281],
  [95,5.588,-2.372,1.002282,-0.011819],
  [96,2.435,-3.036,1.002281,-0.005811],
  [97,2.444,-3.032,1.002328,-0.005795],
  [98,1.615,-2.937,1.00158,-0.003239],
  [99,0.0,0.001,1.0,-5e-06],
  [100,0.0,0.0,1.0,-0.0],
  [101,-0.014,-0.938,0.999276,-0.000929],
  [102,1.288,-4.333,0.998913,-0.003084],
  [103,1.288,-4.333,0.998912,-0.003086],
  [104,3.291,-2.077,0.997493,-0.005701],
  [105,6.435,-0.981,0.99911,-0.010544],
  [106,6.429,-0.98,0.99906,-0.010466],
  [107,9.118,-3.081,0.997983,-0.014727],
  [108,11.046,-3.431,0.998201,-0.01611],
  [109,11.046,-3.431,0.998207,-0.016118],
  [110,11.563,-0.796,0.99833,-0.016632],
  [111,8.751,-2.077,0.999759,-0.015604],
  [112,8.758,-2.076,0.999776,-0.015587],
  [113,7.81,-1.732,1.001551,-0.012506],
  [114,7.052,0.749,1.003018,-0.011677],
  [115,7.052,0.749,1.003018,-0.011677],
  [116,7.069,-3.22,1.002198,-0.013959],
  [117,7.753,-4.245,1.001461,-0.01583],
  [118,7.751,-4.246,1.001476,-0.015815],
  [119,10.458,-1.434,0.998981,-0.020144],
  [120,11.288,-1.217,0.997279,-0.02136],
  [121,11.288,-1.218,0.997279,-0.02136],
  [122,11.309,-2.8,0.999238,-0.021996],
  [123,9.568,-3.273,1.001008,-0.021115],
  [124,9.54,-3.265,1.000948,-0.021234],
  [125,5.898,-3.106,1.001116,-0.016646],
  [126,5.753,-1.697,1.000914,-0.012261],
  [127,5.489,-1.544,1.000769,-0.013263],
  [128,6.519,-1.669,0.999253,-0.010086],
  [129,8.197,-3.356,0.999322,-0.012817],
  [130,8.199,-3.358,0.999324,-0.012815],
  [131,12.796,-3.091,1.000342,-0.021295],
  [132,15.241,-0.559,0.999081,-0.024418],
  [133,15.241,-0.559,0.99908,-0.024419],
  [134,16.514,-2.951,1.001426,-0.032265],
  [135,16.512,-2.906,1.001307,-0.032718],
  [136,16.524,-2.91,1.001387,-0.032681],
  [137,13.597,-0.47,1.002299,-0.02917]
]

// Rigid mounts in portrait-local coordinates, shared with the clearance test.
export function fitEquipment(T,skull,gear){
  const rest=new T.Matrix4().fromArray([0.2950135,0.00319331,0.95548779,0,-0.09194232,0.99544892,0.02506098,0,-0.95105926,-0.09524309,0.29396447,0,0.23603145,0.08184899,-1.02746698,1])
  const toLocal=rest.clone().invert()
  const mount=(part,model)=>{
    const pose=toLocal.clone().multiply(model)
    pose.decompose(part.position,part.quaternion,part.scale)
  }
  const hard=new T.Matrix4().set(
    .22606,-.06039,-.91793,.31286,
    -.03987,.87648,-.07735,-.03076,
    .89636,.05421,.22806,-.92335,
    0,0,0,1)
  hard.multiply(new T.Matrix4().makeRotationY(.050))
  for(const part of [gear.shell,gear.visor])mount(part,hard)
  const visage=new T.Matrix4().fromArray([0.58150359,0.01317772,0.94578683,0,-0.06132544,1.10841162,0.02226149,0,-0.94388854,-0.06389625,0.58122672,0,0.31201156,-0.06577239,-1.1176835,1])
  visage.elements[12]+=.012
  visage.elements[13]+=.0005
  for(let i=0;i<16;i++)if(i%4!==3)visage.elements[i]*=.865
  mount(skull,visage)
  return rest
}

export function bindPortrait(stage,skull,gear){
  const {T,camera,groups}=stage
  const rest=fitEquipment(T,skull,gear)
  // Rebase the garment at the neck, away from the moving face.
  const costume=new T.Group()
  for(const p of [...groups.head.children]){
    if(p!==skull&&p!==gear.shell&&p!==gear.visor)costume.add(p)
  }
  groups.head.add(costume)
  costume.position.set(.049,-.018,-.004).applyQuaternion(groups.head.quaternion.clone().invert())
  // Match the centres of the garment and helmet couplings in depth.
  // Scaling about the optical centre keeps the directed shot in register.
  const fit=.872
  const lens=new T.Vector3().applyMatrix4(rest.clone().invert())
  costume.scale.setScalar(fit)
  costume.position.sub(lens).multiplyScalar(fit).add(lens)
  const anchor=new T.Vector3(.25,.075,-.9)
  const follow=new T.Matrix4(),move=new T.Matrix4(),roll=new T.Matrix4()
  return frame=>{
    const [,dx,dy,zoom,angle]=interpolate(keys,frame)
    camera.updateMatrixWorld(true)
    move.makeTranslation(-anchor.x,-anchor.y,-anchor.z)
    roll.makeRotationZ(angle)
    follow.makeTranslation((anchor.x+dx/1200)/zoom,(anchor.y-dy/1200)/zoom,anchor.z/zoom)
    follow.multiply(roll).multiply(move).multiply(rest).premultiply(camera.matrixWorld)
    follow.decompose(groups.head.position,groups.head.quaternion,groups.head.scale)
  }
}
