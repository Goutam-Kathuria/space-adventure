// Each physical merchant has limited inventory and local purchasing demand.
// No currency faucet from infinitely regenerated terrain; stock never renews via relanding.
export const MATERIALS={
 stone:['Common','Surface rocks','Sell in lots of 10; sift 12 at a workshop for 1 crystal.'],
 timber:['Common','Trees on living planets','Habitat solar supports; sell in lots of 10.'],
 iron:['Uncommon','Iron-rich surface deposits','Smelt at a workshop: 3 iron → 1 metal.'],
 metal:['Uncommon','Mineral veins or registered vendors','Frame, drive and habitat recipes.'],
 crystal:['Uncommon','Mineral veins, ice worlds','Electronics, tools and research equipment.'],
 data:['Research','Unique surveys and research missions','Blueprints and research lab. Not sold by traders.'],
 pearl:['Rare','Deep seabeds below 60 m','Final exosuit tier and high-value exports.'],
 alloy:['Rare','Mars seams, airless moons, meteorites','Relay repairs, final drive and extractor tier.']
}
export const merchantName=b=>b.earth?'Coastal Supply Depot':b.name==='Mars'?'Argyre Industrial Exchange':b.kind==='station'?b.name+' Freight Office':'Field Logistics Depot'
export function market(s,b){
 const id=b.seed, all=s.marketLedger||(s.marketLedger={})
 const entry=all[id]||(all[id]={buy:{},sell:{}})
 const earth=b.earth, mars=b.name==='Mars'
 const offers=[
 ['buy','metal',1,earth?7:10,earth?4:6],
 ['buyC','crystal',1,mars?12:16,3],
 ...(earth?[['buyTimber','timber',5,5,2],['buyStone','stone',10,4,2]]:[]),
 ...(mars||b.kind==='station'?[['buyIron','iron',3,6,3]]:[]),
 ...(mars||b.kind==='station'?[['buyAlloy','alloy',1,96,1]]:[]),
 ...(!earth&&!mars&&b.type===3?[['buyPearl','pearl',1,140,1]]:[]),
 ['sellStone','stone',10,1,3],
 ['sellTimber','timber',10,1,3],
 ['sellIron','iron',3,2,3],
 ['sell','metal',1,mars?5:3,3],
 ['sellC','crystal',1,mars?7:5,2],
 ...(mars?[['sellPearl','pearl',1,36,2]]:earth?[['sellAlloy','alloy',1,28,2]]:[['sellPearl','pearl',1,24,2],['sellAlloy','alloy',1,24,2]])
 ]
 return offers.map(([cmd,item,qty,price,stock])=>{
  const buy=cmd.startsWith('buy')
  const used=(buy?entry.buy:entry.sell)[cmd]||0
  return {cmd,item,qty,price,remaining:Math.max(0,stock-used),buy}
 })
}
export function transact(s,b,cmd){
 const q=market(s,b).find(x=>x.cmd===cmd)
 if(!q)return 'This vendor does not trade that material'
 if(!q.remaining)return 'This merchant has filled its quota'
 const a=s.cargo
 if(q.buy&&a.credits<q.price)return 'Insufficient credits'
 if(!q.buy&&a[q.item]<q.qty)return 'Insufficient '+q.item
 a[q.item]+=(q.buy?1:-1)*q.qty
 a.credits+=(q.buy?-1:1)*q.price
 const ledger=s.marketLedger[b.seed][q.buy?'buy':'sell']
 ledger[cmd]=(ledger[cmd]||0)+1
 return ''
}
export function rarePart(s,key){
 return s.up[key]===2?(key==='suit'?'pearl':'alloy'):null
}
export function recipe(s,key){
 return {...{drive:{metal:4,data:2},laser:{metal:3,crystal:2},suit:{crystal:2,data:1}}[key],credits:{drive:[45,90,150],laser:[75,140,240],suit:[85,155,260]}[key][s.up[key]]||0,...(rarePart(s,key)?{[rarePart(s,key)]:1}:{})}
}

export const FIT_COST={bulkhead:110,radiators:140,light:44,visor:90,stabilizer:120,surveyBoost:65,stabilizerMesh:90}
