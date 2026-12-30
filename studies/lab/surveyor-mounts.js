// The front bearings stand proud of the hull and straddle the objective.
export const hipAngle=i=>(i===0?45:i===5?-45:30+60*i)*Math.PI/180
export const hipRadius=i=>(i===0||i===5) ? .9 : .772
export const manifold={x:.425,y:-.369,z:.536,spacing:.039,depth:.07,nozzle:.054}
