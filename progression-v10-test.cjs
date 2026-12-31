const {buildSync}=require('esbuild'), assert=require('node:assert/strict')
const result=buildSync({stdin:{contents:"export {initial,society} from './src/universe.js';export {SOL} from './src/atlas.js';export {task,progress,driveEligible,maxGear} from './src/dispatch.js'",resolveDir:process.cwd()},bundle:true,platform:'node',target:'es2020',format:'cjs',write:false,loader:{'.mp3':'dataurl','.bin':'binary','.webp':'dataurl'}})
const m={exports:{}}
new Function('module','exports',result.outputFiles[0].text)(m,m.exports)
const {initial,society,SOL,task,progress,driveEligible,maxGear}=m.exports,s=initial()
const p=progress(s,{play(){}},()=>{},{tone(){}},()=>{})
s.chapter=6;s.up.drive=1;s.training.sato=true;s.samples['test']={body:'Mars'};s.contracts.strata=true;s.contracts.Marspost=true
assert.equal(task(s)[2],'Build a field habitat')
assert.equal(society({name:'Mars',seed:SOL+'.3',spin:0,phase:0},s).name,'Argyre Survey Exchange')
s.build.push({key:SOL+'.3',born:0})
assert.equal(task(s)[2],'Connect solar power')
s.build[0].power=true
assert.equal(task(s)[2],'Install the research lab')
s.build[0].lab=true
assert.equal(task(s)[2],'Analyse the two clocks')
p.tick();assert.equal(s.chapter,6)
s.training.marsAnalysis=true
assert.equal(task(s)[2],'Upgrade the interstellar drive')
p.tick();assert.equal(s.chapter,6)
s.up.drive=2;p.tick();assert.equal(s.chapter,7);assert.equal(maxGear(s),9)
s.chapter=10;s.records.test={sys:'1,0,0/0,0,0',stellar:true}
p.tick();assert.equal(s.chapter,10)
s.samples['1,0,0/0,0,0.2:0']={body:'world',site:'landing'}
p.tick();assert.equal(s.chapter,11)
console.log('Mars construction, solar, lab, analysis, manual drive and extra-galactic sample progression gates passed')
