const fs=require('fs'),assert=require('node:assert/strict')
;(async()=>{
 const e=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync('src/economy.js')).toString('base64'))
 const b={seed:'earth',earth:true};const s={cargo:{credits:500,metal:0,stone:100,alloy:1,pearl:1,timber:100,iron:100,crystal:0},up:{drive:2,suit:2,laser:2}}
 for(let i=0;i<4;i++)assert.equal(e.transact(s,b,'buy'),'')
 assert.equal(s.cargo.metal,4);assert.equal(s.cargo.credits,472);assert(e.transact(s,b,'buy'))
 for(let i=0;i<3;i++)assert.equal(e.transact(s,b,'sellStone'),'')
 assert.equal(s.cargo.credits,475);assert(e.transact(s,b,'sellStone'))
 assert.equal(e.recipe(s,'drive').alloy,1);assert.equal(e.recipe(s,'suit').pearl,1)
 assert(e.transact(s,b,'buyAlloy'));assert.equal(e.transact(s,{seed:'mars',name:'Mars'},'buyAlloy'),'')
 console.log('Price, quotas, local stock, and distinct rare requirements passed')
})().catch(e=>{console.error(e);process.exitCode=1})
