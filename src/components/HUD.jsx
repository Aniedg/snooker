import React from 'react';
import { useGameStore } from '../hooks/useGameStore';

const COLOUR_BUTTONS = [
  { type: 'yellow', label: 'Yellow', bg: '#e8c000', text: '#000', pts: 2 },
  { type: 'green',  label: 'Green',  bg: '#1a7a1a', text: '#fff', pts: 3 },
  { type: 'brown',  label: 'Brown',  bg: '#7b4020', text: '#fff', pts: 4 },
  { type: 'blue',   label: 'Blue',   bg: '#1a3a9a', text: '#fff', pts: 5 },
  { type: 'pink',   label: 'Pink',   bg: '#e8729a', text: '#fff', pts: 6 },
  { type: 'black',  label: 'Black',  bg: '#181818', text: '#fff', pts: 7 },
];

const SUPPORT_URL = import.meta.env.VITE_BUYMEACOFFEE_URL || 'https://buymeacoffee.com/ani.dg';

const TARGET_COLOR_MAP = {
  red:    { bg: '#c0102a', text: '#fff', label: 'Red' },
  nominate: { bg: '#ff9f0a', text: '#000', label: 'Choose a colour' },
  yellow: { bg: '#e8c000', text: '#000', label: 'Yellow (2)' },
  green:  { bg: '#1a7a1a', text: '#fff', label: 'Green (3)' },
  brown:  { bg: '#7b4020', text: '#fff', label: 'Brown (4)' },
  blue:   { bg: '#1a3a9a', text: '#fff', label: 'Blue (5)' },
  pink:   { bg: '#e8729a', text: '#fff', label: 'Pink (6)' },
  black:  { bg: '#181818', text: '#fff', label: 'Black (7)' },
};

export default function HUD({ onOpenRules, onMenu }) {
  const turn          = useGameStore(s => s.turn);
  const scores        = useGameStore(s => s.scores);
  const breaks        = useGameStore(s => s.breaks);
  const targetBallType = useGameStore(s => s.targetBallType);
  const gameState     = useGameStore(s => s.gameState);
  const cameraMode     = useGameStore(s => s.cameraMode);
  const setCameraMode  = useGameStore(s => s.setCameraMode);
  const cuePower      = useGameStore(s => s.cuePower);
  const setPower      = useGameStore(s => s.setPower);
  const cueBallInHand = useGameStore(s => s.cueBallInHand);
  const balls         = useGameStore(s => s.balls);
  const shotLog       = useGameStore(s => s.shotLog);
  const nominateColour = useGameStore(s => s.nominateColour);
  const confirmPlacement = useGameStore(s => s.confirmPlacement);
  const resetGame     = useGameStore(s => s.resetGame);
  const shoot         = useGameStore(s => s.shoot);
  const cueSpin       = useGameStore(s => s.cueSpin);
  const setCueSpin    = useGameStore(s => s.setCueSpin);
  const difficulty     = useGameStore(s => s.difficulty);
  const setDifficulty  = useGameStore(s => s.setDifficulty);

  const [isDraggingPower, setIsDraggingPower] = React.useState(false);
  const [isDraggingSpin, setIsDraggingSpin] = React.useState(false);

  const onPowerMouseDown = (e) => {
    e.preventDefault();
    setIsDraggingPower(true);
    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const pct = Math.max(0, Math.min(1, 1 - y / rect.height));
    setPower(pct);
  };

  React.useEffect(() => {
    if (!isDraggingPower) return;
    const handleMouseMove = (e) => {
      const bar = document.querySelector('.power-bar-vert');
      if (!bar) return;
      const rect = bar.getBoundingClientRect();
      const y = e.clientY - rect.top;
      const pct = Math.max(0, Math.min(1, 1 - y / rect.height));
      setPower(pct);
    };
    const handleMouseUp = () => {
      setIsDraggingPower(false);
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDraggingPower, setPower]);

  const onSpinMouseDown = (e) => {
    e.preventDefault();
    setIsDraggingSpin(true);
    const circle = e.currentTarget.closest('.spin-ball-circle');
    if (!circle) return;
    const rect = circle.getBoundingClientRect();
    const rx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const ry = -(e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    const dist = Math.hypot(rx, ry);
    if (dist <= 1) setCueSpin(rx, ry);
    else setCueSpin(rx / dist, ry / dist);
  };

  React.useEffect(() => {
    if (!isDraggingSpin) return;
    const handleMouseMove = (e) => {
      const circle = document.querySelector('.spin-ball-circle');
      if (!circle) return;
      const rect = circle.getBoundingClientRect();
      const rx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const ry = -(e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
      const dist = Math.hypot(rx, ry);
      if (dist <= 1) setCueSpin(rx, ry);
      else setCueSpin(rx / dist, ry / dist);
    };
    const handleMouseUp = () => {
      setIsDraggingSpin(false);
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDraggingSpin, setCueSpin]);

  const redsLeft = balls.filter(b => b.type === 'red' && b.active).length;
  const targetInfo = TARGET_COLOR_MAP[targetBallType] || TARGET_COLOR_MAP.red;
  const solo=useGameStore(s=>s.mode==='solo');
  const practice=useGameStore(s=>s.mode==='practice');
  const high=useGameStore(s=>s.high);
  const winner=useGameStore(s=>s.winner);
  const foulValue=useGameStore(s=>s.foulValue);
  const decideFoul=useGameStore(s=>s.decideFoul);
  const finishFrame=useGameStore(s=>s.finishFrame);
  const [concede,setConcede]=React.useState(false);
  const computer=solo && turn===2;
  const name=n=>solo?(n===1?'You':'Computer'):'Player '+n;
  const objectsLeft=balls.filter(b=>b.id!=='cue' && b.active).length;
  const isNominating = !computer && gameState==='nominating';
  const isPlacing = !computer && gameState==='placing';
  const isGameover   = gameState === 'gameover';

  const maxScore   = Math.max(scores[1], scores[2], 1);


  return (
    <div className="hud-root">

      {/* ── TOP SCOREBOARD ──────────────────────────────────────────────── */}
      <div className={`scoreboard ${practice?'practice-scoreboard':''}`}>
        {practice ? <div className="center-info">
          <div className="reds-counter">Practice <span>· {objectsLeft} balls left</span></div>
          <div className="turn-text">Open table · no opponent</div>
        </div> : <>

        {/* Player 1 */}
        <div className={`player-panel ${turn === 1 ? 'active' : ''}`}>
          <div className="player-label">{name(1)}</div>
          <div className="player-score">{scores[1]}</div>
          {breaks[1] > 0 && (
            <div className="break-counter">Break: {breaks[1]}</div>
          )}
          <div className="score-bar-track">
            <div className="score-bar-fill" style={{ width: `${(scores[1] / maxScore) * 100}%` }} />
          </div>
          {turn === 1 && <div className="active-indicator" />}
        </div>

        {/* Center info */}
        <div className="center-info">
          <div className="reds-counter">
            {redsLeft} <span>reds left</span>
          </div>
          <div className="target-badge" style={{ '--ball-color': targetInfo.bg }}>
            {targetInfo.label}
          </div>
          <div className="turn-text">{computer?'Computer':solo?'Your turn':name(turn)}</div>
        </div>

        {/* Player 2 */}
        <div className={`player-panel ${turn === 2 ? 'active' : ''}`}>
          <div className="player-label">{name(2)}</div>
          <div className="player-score">{scores[2]}</div>
          {breaks[2] > 0 && (
            <div className="break-counter">Break: {breaks[2]}</div>
          )}
          <div className="score-bar-track">
            <div className="score-bar-fill" style={{ width: `${(scores[2] / maxScore) * 100}%` }} />
          </div>
          {turn === 2 && <div className="active-indicator" />}
        </div>
        </>}
      </div>

      {/* ── COLOUR NOMINATION PANEL (right side overlay) ─────────────────── */}
      {isNominating && (
        <div
          className="nomination-panel"
          style={{
            position: 'absolute',
            right: '18px',
            top: '50%',
            transform: 'translateY(-50%)',
            background: 'var(--panel)',
            backdropFilter: 'blur(12px)',
            webkitBackdropFilter: 'blur(12px)',
            border: '1.5px solid var(--gold)',
            borderRadius: '16px',
            padding: '16px',
            width: '180px',
            boxShadow: '0 12px 40px rgba(0,0,0,0.6)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            pointerEvents: 'auto',
          }}
        >
          <div
            style={{
              fontSize: '0.75rem',
              fontWeight: '800',
              letterSpacing: '0.08em',
              color: 'var(--gold)',
              textAlign: 'center',
              textTransform: 'uppercase',
            }}
          >
            Nominate Colour
          </div>
          <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textAlign: 'center', lineHeight: '1.3' }}>
            Pot a colour next. Look around the table, then select:
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {COLOUR_BUTTONS.map(({ type, label, bg, text, pts }) => (
              <button
                key={type}
                className="colour-select-btn"
                style={{
                  background: bg,
                  color: text,
                  border: 'none',
                  borderRadius: '8px',
                  padding: '8px 10px',
                  fontFamily: 'var(--font)',
                  fontWeight: '700',
                  fontSize: '0.72rem',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
                  transition: 'transform 0.1s ease',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.03)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1.0)'; }}
                onClick={() => nominateColour(type)}
              >
                <span>{label}</span>
                <span style={{ fontSize: '0.6rem', opacity: '0.85' }}>+{pts}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── CUE BALL PLACEMENT PROMPT ────────────────────────────────────── */}
      {isPlacing && (
        <div className="placement-banner">
          <div className="placement-text">
            <strong>Ball in hand</strong> — Place the white in the D, then confirm.
          </div>
          <button className="confirm-btn" onClick={confirmPlacement}>
            Confirm position
          </button>
        </div>
      )}

      {/* ── GAME OVER SCREEN ─────────────────────────────────────────────── */}
      {isGameover && (
        <div className="gameover-overlay">
          <div className="gameover-card">
            <div className="gameover-title">{practice?'Table cleared':`${name(winner)} ${solo && winner===1?'win':'wins'} the frame`}</div>
            {!practice && <><p>Highest breaks {high[1]} – {high[2]}</p>
            <div className="final-scores">
              <div className={`final-player ${winner === 1 ? 'winner' : ''}`}>
                <div>{name(1)}</div>
                <div className="final-score-num">{scores[1]}</div>
                {winner === 1 && <div className="winner-tag">WINNER</div>}
              </div>
              <div className="final-dash">—</div>
              <div className={`final-player ${winner === 2 ? 'winner' : ''}`}>
                <div>{name(2)}</div>
                <div className="final-score-num">{scores[2]}</div>
                {winner === 2 && <div className="winner-tag">WINNER</div>}
              </div>
            </div>
            {winner === 0 && <div className="tie-text">It's a tie!</div>}</>}
            <button className="confirm-btn restart-btn" onClick={resetGame}>
              {practice?'Rack again':'Play again'}
            </button>
            <button className="ctrl-btn" onClick={onMenu}>Change mode</button>
          </div>
        </div>
      )}

      {/* ── POWER & SPIN CONTROL PANEL (right side) ────────────────────── */}
      {!computer && gameState === 'aiming' && (
        <div className="power-panel">
          {/* Spin Selector */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div className="power-title" style={{ writingMode: 'horizontal-tb', transform: 'none', marginBottom: '6px' }}>Spin</div>
            <div
              className="spin-ball-circle"
              onMouseDown={onSpinMouseDown}
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                position: 'relative',
                cursor: 'crosshair',
              }}
            >
              {/* Crosshairs */}
              <div style={{ position: 'absolute', top: '0', bottom: '0', left: '27px', right: '27px', borderLeft: '1px dashed rgba(0,0,0,0.2)' }} />
              <div style={{ position: 'absolute', left: '0', right: '0', top: '27px', bottom: '27px', borderTop: '1px dashed rgba(0,0,0,0.2)' }} />
              {/* Indicator Dot */}
              <div
                style={{
                  position: 'absolute',
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: '#704435',
                  left: `${(cueSpin.x + 1) * 50}%`,
                  top: `${(1 - cueSpin.y) * 50}%`,
                  transform: 'translate(-50%, -50%)',
                  pointerEvents: 'none',
                }}
              />
            </div>
            <div style={{ fontSize: '0.52rem', color: 'var(--text-muted)', marginTop: '4px', textAlign: 'center', fontWeight: 'bold' }}>
              {cueSpin.y > 0.05 ? 'Top' : cueSpin.y < -0.05 ? 'Back' : 'Center'}
              {cueSpin.x > 0.05 ? ' Right' : cueSpin.x < -0.05 ? ' Left' : ''}
            </div>
          </div>

          {/* Divider */}
          <div style={{ width: '100%', height: '1px', background: 'rgba(255,255,255,0.06)' }} />

          {/* Power Bar */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
            <div className="power-title">Power</div>
            <div
              className="power-bar-vert"
              onMouseDown={onPowerMouseDown}
              style={{ cursor: 'ns-resize', height: '110px' }}
            >
              <div
                className="power-fill-vert"
                style={{
                  height: `${cuePower * 100}%`,
                }}
              />
            </div>
            <div className="power-pct">{Math.round(cuePower * 100)}%</div>
          </div>

          <button
            className="shoot-btn"
            onClick={shoot}
            disabled={cuePower < 0.03}

          >
            Strike
          </button>
        </div>
      )}

      {/* ── SHOT LOG ────────────────────────────────────────────────────── */}
      <div className="shot-log">
        <div className="log-title">{practice?'Practice notes':'Frame notes'}</div>
        <div className="log-entries">
          {[...shotLog].reverse().slice(0, 8).map((msg, i) => (
            <div
              key={i}
              className={`log-entry ${
                msg.includes('Foul') ? 'log-foul' :
                msg.includes('pot') || msg.includes('Pot') ? 'log-pot' :
                i === 0 ? 'log-recent' : ''
              }`}
            >
              {solo ? msg.replaceAll('Player 2','Computer').replaceAll('Player 1','You') : msg}
            </div>
          ))}
        </div>
      </div>

      {/* ── CONTROLS PANEL ──────────────────────────────────────────────── */}
      <div className="controls-bar">
        {!computer && (gameState === 'aiming' || gameState === 'placing') && (
          <button
            className={`ctrl-btn camera-toggle-btn ${cameraMode === 'free' ? 'active-free-look' : ''}`}
            onClick={() => setCameraMode(cameraMode === 'aim' ? 'free' : 'aim')}
          >
            {cameraMode === 'aim' ? 'Free camera' : 'Cue view'}
          </button>
        )}
        <button
          className="ctrl-btn"
          onClick={() => setDifficulty(difficulty === 'easy' ? 'hard' : 'easy')}
        >
          {difficulty === 'easy' ? 'Guides on' : 'Guides off'}
        </button>
        <button className="ctrl-btn" onClick={onOpenRules}>Rules</button>
        {practice && <button className="ctrl-btn" onClick={resetGame}>Rack balls</button>}
        <button className="ctrl-btn" onClick={onMenu}>Match menu</button>
        {!practice && !computer && ['placing','aiming','nominating','foul'].includes(gameState) &&
          <button className="ctrl-btn danger" onClick={()=>setConcede(true)}>Concede</button>}
        {SUPPORT_URL && <a className="ctrl-btn support-link" href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">Buy me a coffee</a>}
      </div>

      {concede && <div className="modal-backdrop" style={{pointerEvents:'auto'}}>
        <div className="match-setup">Concede this frame to {name(3-turn)}?
          <button className="confirm-btn" onClick={()=>{setConcede(false);finishFrame(3-turn)}}>Concede frame</button>
          <button className="ctrl-btn" onClick={()=>setConcede(false)}>Cancel</button>
        </div></div>}
      {gameState==='foul' && !computer && <div className="placement-banner">
        <span>Foul · {foulValue} points to {name(turn)}</span>
        <button className="confirm-btn" onClick={()=>decideFoul(false)}>Take shot</button>
        <button className="ctrl-btn" onClick={()=>decideFoul(true)}>Ask opponent to play again</button>
      </div>}
      {computer && !isGameover && gameState!=='moving' && <div className="hint-bar">Computer lining up</div>}
      {/* ── AIMING HINT ─────────────────────────────────────────────────── */}
      {!computer && gameState === 'aiming' && !cueBallInHand && (
        <div className="hint-bar">
          Drag sideways to aim · Shift for fine aim · Set power, then select Strike
        </div>
      )}
      {gameState === 'moving' && (
        <div className="hint-bar pulsing">Rolling…</div>
      )}
    </div>
  );
}
