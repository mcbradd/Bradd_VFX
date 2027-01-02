import {carveLandscape} from './landscape.js?v=215478563762754'

self.onmessage=({data:{branches,sedges,roof}})=>{
  const batches=carveLandscape(branches,sedges,roof)
  const transfer=batches.flatMap(batch=>Object.values(batch).map(view=>view.buffer))
  self.postMessage({format:1,batches},transfer)
}
