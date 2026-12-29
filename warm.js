// Keep the driver alive until the page creates its own WebGL context.
const context=new OffscreenCanvas(1,1).getContext('webgl2',{
 antialias:false,alpha:false,powerPreference:'high-performance'
})
postMessage(!!context)
