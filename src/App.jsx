import { useState } from 'react';
import GameCanvas from './components/GameCanvas';
import HUD from './components/HUD';
import RulesModal from './components/RulesModal';

export default function App() {
  const [rulesOpen, setRulesOpen] = useState(false);

  return (
    <div className="app-container">
      <div className="canvas-wrapper">
        <GameCanvas />
      </div>
      <HUD onOpenRules={() => setRulesOpen(true)} />
      <RulesModal isOpen={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
