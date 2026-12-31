const {buildSync}=require('esbuild'), assert=require('node:assert/strict')
const result=buildSync({stdin:{contents:"export {landscape} from './src/terrain.js'",resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',write:false})
const m={exports:{}}
new Function('module','exports',result.outputFiles[0].text)(m,m.exports)
let max=0
for(const normal of [[0,0,1],[1,0,0],[0,1,0],[0,0,-1],[.6,0,.8]]){
 const a=m.exports.landscape({seed:'earth-v10-test',type:0,radius:6371,normal,earth:true,continent:.3})
 for(let x=-1200;x<1200;x+=10)for(let z=-1200;z<1200;z+=10){
  const h=a.bed(x,z), hx=a.bed(x+5,z),hz=a.bed(x,z+5)
  assert(Number.isFinite(h))
  max=Math.max(max,Math.abs(hx-h),Math.abs(hz-h))
 }
}
assert(max<50,'coastal terrain discontinuity: '+max)
console.log('Earth terrain: 288,000 sample points; maximum 5 m height difference '+max.toFixed(2)+' m')
