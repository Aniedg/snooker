export default function RulesModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <h2>How to play</h2>
          <button className="close-btn" onClick={onClose} aria-label="Close rules">&times;</button>
        </div>
        <div className="modal-body">
          <h3>Controls</h3>
          <ul>
            <li><strong>Place the white:</strong> Click a position inside the D, then confirm. Occupied spots are adjusted to the nearest free position.</li>
            <li><strong>Aim:</strong> Drag sideways to aim. Hold Shift for fine adjustments. Set power and spin at the right of the table, then select Strike.</li>
            <li><strong>Camera:</strong> Select Free camera to orbit and zoom around the table. Select Cue view to return to the shot.</li>
            <li><strong>Guides:</strong> Toggle the aiming line and predicted contact with Guides on/off.</li>
          </ul>
          <h3>Modes</h3>
          <p>Solo practice has no opponent or foul penalties. Potted balls stay down, and a potted white returns to the D. Rack the balls when you want to start over.</p>
          <h3>Scoring</h3>
          <p>Pot a red for one point, then a nominated colour. Continue alternating until the reds are gone. Clear the colours in order: yellow, green, brown, blue, pink, black.</p>
          <p>A foul gives the other player four to seven points and the choice to play or ask the offender to play again. Potting the white, missing every ball, or striking the wrong ball first are fouls.</p>
          <p>If the final black leaves the scores level, it returns to its spot. A player is drawn to start from the D. The next score or foul decides the frame.</p>
        </div>
        <div className="modal-footer">
          <button className="confirm-btn" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
