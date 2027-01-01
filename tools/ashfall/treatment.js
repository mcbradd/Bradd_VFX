function treatment(s){
  const f=s.frame
  // Cut on the approaching shard. Keep visor and cuff in profile.
  if(f>=191 && f<225){
    s.anchor=[.30,1.43,2.70]
    s.focus=[0,0,2.70]
    s.distance=1.79
    s.yaw=.44
    s.pitch=.025
  }
  // Give the second eruption the same frame as the defeated bow.
  if(f>=277){
    s.anchor=[.30,1.06,3.91]
    s.focus=[0,0,3.91]
    s.distance=4.42
    s.yaw=0
    s.pitch=-.032
  }
}
