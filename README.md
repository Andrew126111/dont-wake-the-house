# Don't Wake the House

**[Play it in your browser](https://andrew126111.github.io/dont-wake-the-house/)** (needs a keyboard and mouse)

It is 2:00 am on Christmas morning. You want one look at the presents. Everybody is asleep, the house feels wrong, and you are fairly sure you closed that door.

A first-person stealth game with a cozy-horror mood, played in the browser. Built with Three.js, TypeScript and Vite. Every model, texture and sound is made in code, so there are no asset files to download.

![Title screen: a dark bedroom at 2:00 am](docs/images/title.jpg)

| | |
|---|---|
| ![The tree](docs/images/tree.jpg) | ![Dad checks the hall with a flashlight](docs/images/dad.jpg) |
| ![Peeling the tape](docs/images/peel.jpg) | ![Biscuit growls](docs/images/biscuit.jpg) |

![Somebody is standing in the doorway](docs/images/doorway.jpg)

## Run it

```bash
npm install
npm run dev
```

`npm test` runs the tests. `npm run build` type-checks and makes a production build in `dist`.

## How to play

Creep downstairs, find your present, open it, and be back in bed before six. A night lasts at most 15 real minutes.

| Key | Does |
|---|---|
| W A S D, mouse | Move, look |
| Shift | Tiptoe |
| Ctrl or C | Crouch |
| Q, R | Lean |
| E | Interact. Hold it and move the mouse to swing a door |
| F | Flashlight |
| Click | Throw what you are carrying |
| Esc or P | Pause |

Tiptoe. Walking normally will wake people. Pale, crooked boards creak. Open doors slowly. Wait for the clock or the furnace to cover you. There are three endings and six secrets.

## How noise works

Everything that makes a sound goes through [`NoiseSystem`](src/noise/NoiseSystem.ts) as a position and a **radius**: how many metres it would carry across open floor.

1. **How loud.** A step starts from the floor (carpet 2.6 m, wood 4.5 m, tile 6.5 m) and is scaled by how you move (tiptoe is about a third of walking) and by wool socks. A creaky board adds more. A door's radius depends on how fast it swings and how squeaky its hinges are.
2. **Cover.** While the grandfather clock chimes, the furnace rumbles or a tap runs, your radius shrinks by up to 70%.
3. **How far it really travels.** [`Acoustics`](src/noise/Acoustics.ts) finds the easiest route to each listener: straight through walls and floors, paying a toll for each, or round through the doorways, where a shut door costs extra. Closing a door behind you works.
4. **What they hear.** If the route is shorter than the radius, the listener gets a strength from 0 (just audible) to 1 (right beside them).

The same route also decides what *you* hear, so Dad's snoring gets muffled behind a door and comes from the doorway it leaks through. The meter in the corner shows how loud you are being.

## How the people work

Everyone runs a small state machine ([`Fsm`](src/ai/Fsm.ts)) and shares the same senses.

```
asleep -> stirring -> investigating -> searching -> returning -> asleep
             |                                          ^
             +---- nothing more heard ------------------+
```

- **Hearing** fills up a sleeper's *arousal*, which drains again when it is quiet. At one level they stir, which is your warning. If you go on, they get up and walk to the last place they heard something.
- **Sight** ([`Sight`](src/ai/Sight.ts)) is a cone with a clear centre and a vague edge. Range depends on how lit you are, from 2.3 m in the dark to 9.5 m in the light, and on your stance. Walls, furniture and doors block it. Your flashlight beam gives you away.
- **Certainty** builds while they can see you and fades when they cannot. They always say something first, and it grows more slowly after that, so there is time to slip away.
- **Movement** uses A* on a grid built from the furniture ([`NavGrid`](src/ai/NavGrid.ts)). They open doors, and close them again.

| Who | What to know |
|---|---|
| **Dad** | Sleeps heavily and snores. If the snoring stops, so should you. Searches with a flashlight. |
| **Mom** | Sleeps lightly and turns lights on. Sometimes goes down to the kitchen for a glass of water. |
| **Biscuit** | Sleeps in one of three beds. Growls, then barks. Loves treats. Will investigate a thrown ball. |
| **Ellie** | Your sister. If she wakes up she wants a cookie, or she tells. |

Nobody is animated from recordings. Feet are planted and step, knees and elbows are solved to reach, and the rest leans to match ([`Humanoid`](src/characters/Humanoid.ts), [`Hound`](src/characters/Hound.ts)).

And there is a [`Director`](src/horror/Director.ts), which decides when the house does something it should not. It waits until you are in the right place, and looking the wrong way. What happens, where and in what order changes every night. There are never more than two real jump scares, and you can turn those off.

## Change things

- **Tuning:** nearly every number is in [`src/config.ts`](src/config.ts).
- **Real recordings:** put a file in `public/audio` and list it at the top of [`AudioEngine.ts`](src/audio/AudioEngine.ts). It replaces the generated sound of the same name.
- **The house:** rooms, doors and windows are data in [`layout.ts`](src/house/layout.ts). See the [floor plan](docs/FLOORPLAN.md).

## Performance

A frame costs about 6 ms on an Apple M2 at 1920 x 1140, against a budget of 16.7 ms for 60 fps.

- Each room's furniture is merged into a handful of meshes, and rooms behind closed doors are not drawn.
- Lamps are plain shader uniforms that only light their own room. Real shadows come from three lights: the moon (redrawn only when a door or curtain moves), your flashlight, and Dad's.
- If a machine cannot keep up, the game lowers its resolution until it can, and raises it again later ([`Quality`](src/core/Quality.ts)).

## Code map

| Folder | Holds |
|---|---|
| `src/core` | Game loop, input, render pipeline, one playthrough (`Session`) |
| `src/player` | Movement, hands, hiding, flashlight |
| `src/interaction`, `src/items` | Pointing and using, drawers, pockets, throwing |
| `src/house` | Layout, collision, rooms, furniture, doors, lights |
| `src/noise`, `src/audio` | What carries, and what it sounds like |
| `src/ai`, `src/characters` | Minds, and bodies |
| `src/flow` | Objectives, presents, secrets, endings |
| `src/horror` | Everything else that might be in the house |
| `src/ui` | Menus, captions, meter |
| `src/dev` | Test helpers that play the game by themselves. Only in development |

## Publishing

Every push to `main` is tested, built and published to [the live game](https://andrew126111.github.io/dont-wake-the-house/) by [`pages.yml`](.github/workflows/pages.yml). If a test or the build fails, the live game stays as it was.
