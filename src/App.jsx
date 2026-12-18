import { useEffect, useState } from 'react';
import GameCanvas from './components/GameCanvas';
import HUD from './components/HUD';
import RulesModal from './components/RulesModal';
import { useGameStore } from './hooks/useGameStore';
import { chooseShot } from './physics/opponent';

function ComputerTurn() {
  const phase = useGameStore(s => s.mode==='solo' && s.turn===2 ? s.gameState : null);
  useEffect(() => {
    if (!['placing','nominating','aiming','foul'].includes(phase)) return;
    const state=useGameStore.getState();
    const plan=chooseShot(state);
    if (!plan) return;
    if (phase==='aiming') {
      state.updateCueAngle(plan.angle);
      state.setPower(plan.power);
    }
    const timer=setTimeout(()=>{
      const current=useGameStore.getState();
      if(current.turn!==2 || current.mode!=='solo' || current.gameState!==phase) return;
      if(phase==='foul') current.decideFoul(!current.cueBallInHand && plan.score<0);
      if(phase==='placing') current.confirmPlacement();
      if(phase==='nominating') current.nominateColour(plan.type);
      if(phase==='aiming') current.shoot();
    },phase==='aiming'?1450:850);
    return ()=>clearTimeout(timer);
  },[phase]);
  return null;
}

function Setup({onStart,onCancel}) {
  const [mode,setMode]=useState('solo');

  const [skill,setSkill]=useState('club');
  const [guides,setGuides]=useState(true);
  return <div className="match-screen">
    <section className="match-setup">
      <small>ONE FRAME</small>
      <h1>Snooker</h1>
      <div className="options">{['practice','solo','local'].map(m=>
        <button key={m} aria-pressed={mode===m} onClick={()=>setMode(m)}>{m==='practice'?'Solo practice':m==='solo'?'Vs computer':'Local multiplayer'}</button>)}</div>
      <p>{mode==='practice'?'Play the table at your own pace. No opponent, turns, or foul penalties.':mode==='solo'?'Play against the computer.':'Two players take turns on this device.'}</p>
      {mode==='solo' && <label>Opponent<select value={skill} onChange={e=>setSkill(e.target.value)}>
        <option value="club">Club</option><option value="expert">Expert</option></select></label>}
      <label>Aiming guides<input type="checkbox" checked={guides} onChange={()=>setGuides(!guides)} /></label>
      <button className="confirm-btn" onClick={()=>onStart(mode,skill,guides?'easy':'hard')}>{mode==='practice'?'Start practice':'Start match'}</button>
      {onCancel && <button className="ctrl-btn" onClick={onCancel}>Resume</button>}
    </section>
  </div>;
}

export default function App() {
  const [rules,setRules]=useState(false);
  const [menu,setMenu]=useState(true);
  const [started,setStarted]=useState(false);
  const startMatch=useGameStore(s=>s.startMatch);
  return <div className="app-container">
    <div className="canvas-wrapper"><GameCanvas /></div>
    {menu ? <Setup onCancel={started && useGameStore.getState().gameState!=='gameover'?()=>setMenu(false):null} onStart={(...args)=>{
      startMatch(...args); setStarted(true); setMenu(false);
    }}/> : <>
      <HUD onOpenRules={()=>setRules(true)} onMenu={()=>setMenu(true)} />
      {!rules && <ComputerTurn />}
      <RulesModal isOpen={rules} onClose={()=>setRules(false)} />
    </>}
  </div>;
}
