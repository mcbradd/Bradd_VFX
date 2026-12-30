// Seconds on the 361-frame mix. Frame 333 still holds the shell, 334 catches the flash.
export const failure=13.9
function fade(a,b,t){
 const x=Math.max(0,Math.min((t-a)/(b-a),1))
 return x*x*(3-2*x)
}

export async function score(){
 const res=await fetch(new URL('./assets/boiler-drive.json?v=8',import.meta.url))
 if(!res.ok)throw new Error('Missing Pressure cue data')
 const {thump,hiss}=await res.json()
 if(thump.length!==361||hiss.length!==361)throw new Error('Incomplete Pressure cue data')
 function sample(band,t){
  const x=Math.min(360,t*24),i=Math.floor(x)
  return (band[i]+(band[Math.ceil(x)]-band[i])*(x-i))/255
 }
 return function cue(t,gain,variant){
  const low=sample(thump,t),air=sample(hiss,t)
  const blast=variant===0||variant===3?t-failure:-1
  // The release begins before the bass transient. Keep increasing the
  // room bounce through the attack, which crests around frame 340.
  const pulse=(.14*fade(0,.023,blast)+.86*fade(.019,.25,blast))*
   (.8+.2*low)*Math.exp(-2.72*Math.max(0,blast-.25))
  const puff=fade(3.94,4.1,t)*(1-fade(6.54,6.91,t))
            +fade(7.49,7.75,t)*(1-fade(9.12,9.51,t))
  const crack=fade(9.75,13.54,t)
  const strain=fade(13.57,13.91,t)*air
  const heat=variant===1?0:gain*(.34+.66*fade(1.34,3.19,t))*
   (.77+.26*low+.12*puff+.065*Math.sin(t*33)+.046*Math.cos(t*23))
  return {t,gain,variant,low,air,blast,pulse,puff,crack,strain,heat}
 }
}
