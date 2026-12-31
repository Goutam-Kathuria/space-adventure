set -eu
cp src/main.js src/qa.js
trap 'rm -f src/qa.js qa-build.cjs QA.html' EXIT
cat >> src/qa.js <<'JS'
window.lab={deathFrame(ms){opening=false;cinema=0;last=ms-180;frame(ms)},get deathAge(){return fallAge},get comms(){return comms},get passage(){return passage},revive,checkpoint,throttle,save,soundfx,get pilot(){return pilot},get phase(){return routeStatus},get limited(){return limiter}, hatch,leaveCabin,environmentStep,renderer,signals,get timeScale(){return wellScale},events,survey,get recall(){return recall},get cam(){return cam},s,ship,shipVel,tick,trace,source,integrate,reticle,SOL,snapshot,restore,render,pos,vel,q,act,keys,refresh,align,findOre,changeFrame,ringPoint,enterTerrain,exitTerrain,frameFor,orbit,V,profile,contacts,offset,damage,HOME,LY,gears,environment,collide,sweep,
get crossed(){return lastCross},get b(){return target()},get world(){return sys},get ground(){return ground},get loss(){return loss},get nav(){return nav},get sel(){return selected},get near(){return nearby},get air(){return air},get extracting(){return extract},
run(n=1){for(let i=0;i<n&&!loss;i++)tick(.025)},look(d){q.copy(look(d.normalize()))},setQuality(n){s.settings.quality=n;size()}}
JS
sed 's@src/main.js@src/qa.js@;s/Echoes-V11.html/QA.html/' build.cjs > qa-build.cjs
node qa-build.cjs
mkdir -p shots
node ${QA_TEST:-field-test.cjs}
