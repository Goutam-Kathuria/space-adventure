require('./run-scenes.cjs')(async (run,shot,p)=>{
 await run(()=>{
  const l=lab,s=l.s
  ck(s.up.drive===0,'fresh drive tier')
  l.throttle(20);ck(s.gear===3,'starter ranges')
  l.act('scan');l.run(1);ck(s.chapter===1,'fresh first orbital scan')
 })
 await run(()=>{
  visit('Earth');const l=lab,s=l.s,g=l.ground
  s.chapter=2;l.render()
  const npc=g.contact('Reyes');ck(!!npc,'Reyes exists')
  l.pos.copy(npc);l.pos.y=g.height(npc.x,npc.z)+1.77;l.ship.copy(l.pos);l.ship.z+=5
  l.run(2);l.render();l.act('use')
  ck(document.querySelector('#panel').textContent.includes('Accept survey assignment'),'NPC dialogue opens close to ship')
  ck(!document.querySelector('#tutorialFocus').hidden,'NPC assignment actual button spotlight')
 })
 await p.locator('#panel [data-act="talkAccept"]').click()
 await run(()=>{
  const l=lab,s=l.s,g=l.ground
  ck(s.training.reyes,'accepted real dialogue')
  l.ship.set(0,0,0)
  l.pos.copy(g.site);l.pos.y=g.height(l.pos.x,l.pos.z)+1.77;l.run(2);l.act('use');l.run(2)
  ck(s.chapter===3,'Vault progresses story')
  s.samples['test-earth']={body:'Earth'};s.training.mined=true;s.cargo.credits=100
  l.act('trade');ck(!document.querySelector('#panel [data-act="buy"]'),'remote market read-only')
  const cash=s.cargo.credits;l.act('buy');ck(s.cargo.credits===cash,'remote purchase denied')
  l.act('close')
  const loc=g.contact('Quartermaster');ck(!!loc,'physical supply depot')
  l.pos.copy(loc);l.pos.y=g.height(loc.x,loc.z)+1.77;l.run(2);l.render()
  ck(g.resident(l.pos)==='Quartermaster','merchant reachable')
  l.act('use');ck(document.querySelector('#panel').textContent.includes('Browse commodities'),'merchant dialogue')
  ck(!document.querySelector('#tutorialFocus').hidden,'merchant focus')
 })
 await p.locator('#panel [data-act="trade"]').last().click()
 await run(()=>{
  ck(!!document.querySelector('#panel [data-act="buy"]'),'actual stock listing')
  ck(!document.querySelector('#tutorialFocus').hidden,'buy button spotlight')
 })
 await p.locator('#panel [data-act="buy"]').click()
 await run(()=>{ck(lab.s.training.purchased&&lab.s.cargo.credits===93,'real market purchase at 7 CR');ck(!document.querySelector('#tutorialFocus').hidden,'next workshop focused')})
 await p.locator('#panel [data-act="cargo"]').last().click()
 await run(()=>{ck(!document.querySelector('#tutorialFocus').hidden,'lamp selection focused');ck(!!document.querySelector('[data-unit="9"]'),'lamp catalog')})
 await p.locator('[data-unit="9"]').click()
 await run(()=>{ck(document.querySelector('[data-act="fit:light"]').textContent.includes('Install'),'module action');ck(!document.querySelector('#tutorialFocus').hidden,'install button focused')})
 await p.locator('[data-act="fit:light"]').click()
 await run(()=>{
  ck(lab.s.diveLight&&lab.s.cargo.credits===49,'lamp costs 44 CR')
  ck(lab.s.chapter===3,'mission not skipped')
  lab.act('close');const l=lab,g=l.ground
  l.pos.copy(g.post.focus);l.pos.y+=1;l.run(2);ck(l.air.depth>0,'underwater remains functional')
 })
 await shot('V11Ocean')
}).catch(e=>{console.error(e.stack);process.exitCode=1})
