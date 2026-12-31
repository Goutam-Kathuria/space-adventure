import {task} from './dispatch'
let current=null, frame=null
const by=(p,cmd)=>p.querySelector('[data-act="'+cmd+'"]')
const unit=(p,i)=>p.querySelector('[data-unit="'+i+'"]')
function visible(el){return el&&!el.hidden&&el.getClientRects().length}
export function clearGuide(){
 current=null
 if(frame)cancelAnimationFrame(frame)
 frame=null
 const ring=document.querySelector('#tutorialFocus'),tip=document.querySelector('#tutorialTip')
 if(ring)ring.hidden=true
 if(tip)tip.hidden=true
}
function spotlight(target,message){
 if(!visible(target))return clearGuide()
 if(current===target)return
 clearGuide();current=target
 const ring=document.querySelector('#tutorialFocus'),tip=document.querySelector('#tutorialTip')
 if(!ring||!tip)return
 target.scrollIntoView({block:'nearest',inline:'nearest'})
 tip.textContent=message
 ring.hidden=tip.hidden=false
 function layout(){
  if(current!==target||!visible(target)){clearGuide();return}
  const r=target.getBoundingClientRect()
  ring.style.left=(r.left-5)+'px';ring.style.top=(r.top-5)+'px';ring.style.width=(r.width+10)+'px';ring.style.height=(r.height+10)+'px'
  const w=Math.min(320,innerWidth-24)
  tip.style.width=w+'px';tip.style.left=Math.max(12,Math.min(innerWidth-w-12,r.left+r.width/2-w/2))+'px'
  const below=r.bottom+17+tip.offsetHeight<innerHeight
  tip.classList.toggle('above',!below)
  tip.style.top=(below?r.bottom+17:Math.max(8,r.top-tip.offsetHeight-17))+'px'
  frame=requestAnimationFrame(layout)
 }
 layout()
}
export function menuGuide(p,s,tab,section){
 clearGuide()
 if(!s.briefing)return
 const t=task(s);if(!t)return
 const name=t[2];let target=null, message=''
 const choose=(cmd,msg)=>{target=by(p,cmd);message=msg}
 if(tab==='dialogue'){
  if(name==='Trade for missing supplies'&&s.runtime.resident==='Quartermaster')choose('trade','STEP 1 · Open the commodity inventory.')
  else if(name==='Meet Reyes'||name.includes('Meet engineer Sato'))choose('talkAccept','Accept the assignment to continue the story.')
  else if(name==='Return the recording to Reyes')choose('answer:bell','Deliver the recorder and receive your reward.')
 }
 if(tab==='trade'){
  if(name==='Trade for missing supplies'){
   if(s.runtime.market)choose('buy','STEP 1 · Click Buy metal. It costs 7 CR and adds 1 metal to your cargo.')
   else choose('vendorTrack','STEP 1 · Track the depot, walk to the Quartermaster and press F.')
  }else if(t[1]==='I')choose('cargo','Next step · Open Workshop to install the required equipment.')
  else if(name==='Return the recording to Reyes'&&s.runtime.resident==='Reyes')choose('answer:bell','Deliver the recovered recording to finish the investigation.')
 }
 if(tab==='cargo'){
  const equipment=name.includes('lamp')?[9,'fit:light']:name.includes('pressure hull')?[5,'fit:bulkhead']:name.includes('radiator')?[6,'fit:radiators']:/engine|drive/i.test(name)?[0,'craft:drive']:null
  if(equipment){
   if(!s.runtime.workshop)choose('close','Return to Skylark, a depot or a powered habitat. Then open Workshop again.')
   else if(!unit(p,equipment[0])?.classList.contains('chosen')){target=unit(p,equipment[0]);message='STEP 1 · Select '+target?.textContent.trim().split('TIER')[0]+'.'}
   else {
    target=by(p,equipment[1]);message=target?.disabled?'Check the red material requirements. Go to a depot or mine the missing resources.':'STEP 2 · Click the highlighted installation button to fit this upgrade.'
    if(target?.disabled)target=p.querySelector('.specs .requirement.missing')||target
   }
  }else if(name==='Build a field habitat')choose('preview','Click Build to deploy the habitat preview. Find flat ground and press F to construct.')
  else if(name==='Connect solar power')choose('module:power','Install the solar array. It powers your habitat.')
  else if(name==='Install the research lab')choose('module:lab','Install the lab using the shown resources.')
  else if(name==='Analyse the two clocks')choose('module:process','Process two data to decode the relay and unlock the next mission.')
 }
 if(tab==='map'){
  const dest=t[4]
  if(dest&&p.querySelector('.routeMission')){
   if(section!==0)choose('section:0','Open Local destinations.')
   else {target=p.querySelector('.routeMission button');message='Select '+dest+' to plot a course. Then press U to travel.'}
  }else if(s.chapter===7||s.chapter===11){
   if(section!==5&&s.chapter===7)choose('section:5','Open the Rare signals tab, then select Aurelia.')
   else {target=[...p.querySelectorAll('button[data-act^="signal:"]')].find(x=>/Aurelia|Cygnus/i.test(x.textContent));message='Select the mission signal to plot the expedition route.'}
  }else if(s.chapter===9&&section!==2)choose('section:2','Select Galaxies, then choose a destination across the boundary.')
  else if(s.chapter===10&&section!==1)choose('section:1','Open Stars to choose a nearby system.')
 }
 if(target&&visible(target))spotlight(target,message)
}
