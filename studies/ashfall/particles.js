// Check whole releases, including seeds outside the camera and behind
// solids. A survivor draws one test sample with colour and depth writes
// disabled. Only an empty query proves we can retire the release. Poll
// asynchronously and keep rendering it while the GPU is busy.
export function releaseVisibility(gl,number){
 const target=gl.ANY_SAMPLES_PASSED_CONSERVATIVE
 const slots=Array.from({length:number},()=>({
   query:gl.createQuery(),pending:false,end:Infinity
 }))
 let lastProbe=-1
 return function spent(id,s,lastBirth,capacity,location){
   const slot=slots[id]
   if(!slot.query)return false
   if(slot.wind!==s.wind){
     slot.wind=s.wind
     slot.end=Infinity
     slot.next=lastBirth+84
   }
   if(slot.pending&&gl.getQueryParameter(slot.query,gl.QUERY_RESULT_AVAILABLE)){
     if(slot.probeWind===s.wind&&!gl.getQueryParameter(slot.query,gl.QUERY_RESULT))
       slot.end=slot.probeFrame
     slot.pending=false
   }
   if(s.frame>=slot.end)return true
   // Probe a fixed time after the last birth even when entering late.
   // A positive result schedules another test one second later. The test
   // covers every seed reachable at maximum intensity for this wind.
   if(slot.pending||slot.end!==Infinity||s.frame<slot.next||lastProbe===s.frame)
     return false
   lastProbe=s.frame
   slot.probeFrame=slot.next
   slot.probeWind=s.wind
   slot.next+=24
   slot.pending=true
   gl.uniform1f(location,slot.probeFrame)
   gl.disable(gl.DEPTH_TEST)
   gl.colorMask(false,false,false,false)
   gl.beginQuery(target,slot.query)
   gl.drawArrays(gl.POINTS,0,capacity)
   gl.endQuery(target)
   gl.colorMask(true,true,true,true)
   gl.enable(gl.DEPTH_TEST)
   gl.uniform1f(location,0)
   return false
 }
}
