# Don't Wake the House

A first-person stealth game with a cozy-horror mood, in the browser. It is 2:00 am on Christmas morning, and you want one look at the presents.

Built with Three.js, TypeScript and Vite. Every model and texture is made in code.

## Run it

```bash
npm install
npm run dev
```

`npm test` runs the collision tests and `npm run build` makes a production build.

## Progress

Step 2 of 8: the whole house, with working doors, drawers, curtains and light switches. See the [floor plan](docs/FLOORPLAN.md) for the rest of the house.

## Code map

- `src/config.ts`: every tuning value
- `src/core`: game loop, input, render pipeline
- `src/player`: movement, hands, flashlight
- `src/house`: layout data, collision, room shell, furniture
- `src/fx`: light shafts, dust, snow, fairy lights
- `src/ui`: start and pause card, battery gauge
