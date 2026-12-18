import test from 'node:test';
import assert from 'node:assert/strict';
import { useGameStore as store } from '../src/hooks/useGameStore.js';
import { chooseShot } from '../src/physics/opponent.js';
import { updatePhysics } from '../src/physics/engine.js';

const get=store.getState;
function start(mode='solo'){
  get().startMatch(mode,'expert','easy');
  get().confirmPlacement();
}
test('computer plans and pots a straight red through the live physics engine',()=>{
  start();
  const balls=get().balls.filter(b=>['cue','red_1'].includes(b.id))
    .map(b=>({...b,x:0,z:b.id==='cue'?-0.4:0.32}));
  const plan=chooseShot({...get(),balls},()=>0.5);
  balls[0].vx=4.5*plan.power*Math.cos(plan.angle);
  balls[0].vz=4.5*plan.power*Math.sin(plan.angle);
  let result=balls;
  for(let i=0;i<180 && result[1].active;i++) result=updatePhysics(result,1/60);
  assert.equal(result[1].active,false);
  assert.equal(result[0].active,true);
});
test('solo opponent can nominate a colour and continue a break',()=>{
  start();
  store.setState({turn:2,firstBallHit:{type:'red'},pottedThisShot:[{type:'red'}]});
  get().evaluateShot();
  assert.equal(get().gameState,'nominating');
  const shot=chooseShot(get(),()=>0.5);
  get().nominateColour(shot.type);
  assert.equal(get().turn,2);
  assert.equal(get().breaks[2],1);
  assert.ok(!['cue','red'].includes(shot.type));
});
test('local foul awards highest penalty and allows the offender back in',()=>{
  start('local');
  store.setState({firstBallHit:{type:'blue'},pottedThisShot:[{type:'black'}],
    balls:get().balls.map(b=>b.type==='black'?{...b,active:false}:b)});
  get().evaluateShot();
  assert.equal(get().scores[2],7);
  assert.equal(get().gameState,'foul');
  get().decideFoul(true);
  assert.equal(get().turn,1);
  assert.equal(get().gameState,'aiming');
});
test('level final black is re-spotted, then the first foul ends the frame',()=>{
  start();
  store.setState({scores:{1:0,2:7},targetBallType:'black',firstBallHit:{type:'black'},
    balls:get().balls.map(b=>({...b,active:b.id==='cue'})),pottedThisShot:[{type:'black'}]});
  get().evaluateShot();
  assert.equal(get().gameState,'placing');
  assert.ok(get().balls.find(b=>b.id==='black').active);
  const offender=get().turn;
  store.setState({firstBallHit:null,pottedThisShot:[]});
  get().evaluateShot();
  assert.equal(get().gameState,'gameover');
  assert.equal(get().winner,3-offender);
  get().resetGame();
  assert.equal(get().mode,'solo');
  assert.equal(get().scores[2],0);
});

test('practice keeps the table after a miss and leaves potted colours down',()=>{
  start('practice');
  store.setState({firstBallHit:null,pottedThisShot:[{id:'blue',type:'blue'}],
    balls:get().balls.map(b=>b.id==='blue'?{...b,active:false}:b)});
  get().evaluateShot();
  assert.equal(get().gameState,'aiming');
  assert.equal(get().turn,1);
  assert.equal(get().scores[2],0);
  assert.equal(get().balls.find(b=>b.id==='blue').active,false);
});
test('practice returns a potted white to the D without handing off the table',()=>{
  start('practice');
  store.setState({balls:get().balls.map(b=>b.id==='cue'?{...b,active:false}:b),
    pottedThisShot:[{id:'cue',type:'cue'}]});
  get().evaluateShot();
  assert.equal(get().gameState,'placing');
  assert.equal(get().turn,1);
  assert.equal(get().balls.find(b=>b.id==='cue').active,true);
  get().confirmPlacement();
  assert.equal(get().gameState,'aiming');
});
test('practice ends when all object balls are cleared',()=>{
  start('practice');
  store.setState({balls:get().balls.map(b=>b.id==='cue'?b:{...b,active:false})});
  get().evaluateShot();
  assert.equal(get().gameState,'gameover');
  assert.equal(get().winner,null);
});
