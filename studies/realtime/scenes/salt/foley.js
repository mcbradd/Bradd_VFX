/** Orbit only. Add the lateral component of the original wind, servo and engine
 * to the stereo print. Equal and opposite gains keep the mono mix unchanged. */
export function motionSound() {
  let bed, pending, active, waiting
  function stop() {
    waiting = undefined
    if (!active) return
    active.node.stop()
    for (const n of active.graph) n.disconnect()
    active = undefined
  }
  function aim({yaw, pitch}, initial=false) {
    if (waiting) waiting.pose = {yaw,pitch}
    if (!active) return
    const amount = .32 * Math.sin(yaw) * Math.cos(pitch)
    if (amount === active.amount) return
    active.amount = amount
    const now = active.node.context.currentTime
    active.sides.forEach(({gain}, i) => {
      const value = i ? amount : -amount
      if (initial) gain.value = value
      else {
        gain.cancelScheduledValues(now)
        gain.setTargetAtTime(value, now, .018)
      }
    })
  }
  function start(audio, when, offset, rate, pose) {
    stop()
    if (!bed) {
      waiting = {when,offset,rate,pose}
      return
    }
    const node = audio.createBufferSource(), merger = audio.createChannelMerger(2)
    node.buffer = bed
    node.loop = true
    node.playbackRate.value = rate
    const sides = [audio.createGain(), audio.createGain()]
    sides.forEach((side,i) => {node.connect(side); side.connect(merger,0,i)})
    merger.connect(audio.destination)
    active = {node,sides,graph:[node,...sides,merger]}
    aim(pose,true)
    node.start(when,offset)
  }
  async function prepare(audio, url, signal) {
    if (pending || bed) return
    pending = true
    try {
      const response = await fetch(url('audio/salt-motion.pcm'), {signal})
      if (!response.ok) return
      const samples = new Int16Array(await response.arrayBuffer())
      if (signal.aborted || samples.length !== 447*2000) return
      bed = audio.createBuffer(1,samples.length,48000)
      const channel = bed.getChannelData(0)
      for(let i=0;i<samples.length;i++) channel[i]=samples[i]/32767
      // Never delay the print for optional spatial sound. A slow download
      // joins the current epoch, including any intervening seek or rate edit.
      if (waiting) {
        const {when,offset,rate,pose} = waiting
        const join = Math.max(when, audio.currentTime + 1280/48000)
        start(audio,join,(offset + (join-when)*rate)%bed.duration,rate,pose)
      }
    } catch {
      // The independent stereo master remains playable on a failed stem request.
    } finally {
      pending = false
    }
  }
  return {prepare,start,aim,stop}
}
