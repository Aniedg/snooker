# Snooker

A single-frame snooker game for solo play against a Club or Expert computer opponent, or local two-player play built with React, Three.js, and a fixed-step physics simulation. It includes six shaped pockets, cushion jaws, cue-ball spin, free and cue-following cameras, and synthesized shot sounds.

## Run locally

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. No account or server is required to play.

## Controls

- Place the white inside the D and confirm its position.
- Drag sideways to aim, hold Shift for finer adjustments, then pull down and release to strike. Set power and spin on the right, then select **Strike**.
- Use **Free camera** to orbit the table, and **Cue view** to return to the shot.
- Toggle **Guides** for an aiming line and predicted contact.

## Checks

```sh
npm run lint
npm test
npm run build
```

The tests cover pocket capture, jaw and cushion interactions, ball contact, cue clearance, and legal cue-ball placement.

Support: [Buy me a coffee](https://buymeacoffee.com/ani.dg).
