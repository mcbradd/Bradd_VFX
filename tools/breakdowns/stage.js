async config=>{
 const {index,name,clip,mode=0,gain=.65}=config
 const canvas=document.querySelector('canvas')
 const {createStage}=await import('./stage.js')
 const stage=createStage(canvas)
 await stage.select(index)
 const tap={time:config.start||0,x:.54,y:.58}
 /*PRE*/
 window.takeFrame=async (t,p)=>{
   const options={yaw:0,pitch:0,shot:-1,amount:.65,steering:.5,split:.5,quality:{width:1440,height:810},upgrade:true}
   /*FRAME*/
   await stage.preparePose(t)
   stage.draw(t,0,0,mode,gain,options)
   return canvas.toDataURL('image/jpeg',.97)
 }
}
