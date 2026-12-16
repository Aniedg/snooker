# Snooker

A local two-player snooker game built with React, Three.js, and a fixed-step physics simulation. It includes six shaped pockets, cushion jaws, cue-ball spin, free and cue-following cameras, and synthesized shot sounds.

## Run locally

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. No account or server is required to play.

## Controls

- Place the white inside the D and confirm its position.
- Drag across the table to aim. Set power and spin on the right, then select **Strike**.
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
