# Elemon Arena 3D

A browser-based **3D turn-based creature battle and evolution RPG** built with React, TypeScript and Three.js. You pick a starter partner, fight your way through a 10-battle arena gauntlet, level up, evolve, and take on the Champion. The arena has cinematic camera work, real-time lighting and particle effects for every element.

All creatures, moves, characters and music are **original**.

---

## Table of contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [How to play](#how-to-play)
- [Game mechanics](#game-mechanics)
- [The cast](#the-cast)
- [Project structure](#project-structure)
- [Architecture](#architecture)
- [Seasonal theme](#seasonal-theme)
- [Custom 3D models](#custom-3d-models)
- [Debug mode](#debug-mode)
- [Testing](#testing)
- [Troubleshooting](#troubleshooting)

---

## Features

**3D arena and cinematics**
- A stadium with a directional sun and soft shadows, contact shadows under the creatures, image-based lighting, a physical sky, fog, wind-swept instanced grass, an animated crowd, floodlights and type-coloured banners.
- A dynamic camera rig with a wide shot, an over-the-shoulder view during move selection, action close-ups, impact zooms, an orbit during evolution and orbits in the hub and on the Champion screen. Shot changes are smooth gsap camera moves.
- Hits get trauma-based screen shake and hit-stop (a brief freeze-frame).
- A bloom and vignette post-processing pass.

**Creatures**
- 17 original species built procedurally in code from 3D primitives. Bipeds, quadrupeds, a bird, a ghost, a rock golem and a serpent each have their own body shape.
- Every stage of an evolution line looks clearly different: wings, horns, shells, spikes, and the plant on its back growing into a bloom.
- Procedural animations: breathing, hovering, tail wagging, wing flapping and a flickering flame. Battle states include entering, lunging attacks, special-move casting, hit recoil with a red flash, dodging and fainting.
- Optional GLB model loader with Draco compression and skeletal animation mapping. The procedural model is the fallback.

**Elemental VFX**
- Each move type has its own effect, travelling from attacker to target:
  - fireballs with ember trails
  - water beams drawn with a custom shader, with splash particles
  - leaf storms of spinning leaves
  - forked lightning
  - shadow orbs and poison sludge
  - a dragon-energy helix
  - wind rings
  - falling boulders
  - impact bursts for physical moves
  - auras for stat changes, status conditions and healing

**Evolution cutscene**
1. The camera locks onto your creature.
2. Glowing particles swirl around it.
3. It turns into a white energy silhouette.
4. The old and new forms flicker back and forth, faster and faster.
5. A shockwave bursts and the evolved model appears, with a fanfare.
6. A stat-growth screen shows the changes, followed by a prompt to learn new moves.

You can cancel the evolution with **B / Esc**.

**HUD and audio**
- Glass-style panels and a nameplate that follows the enemy in 3D.
- HP bars that animate and turn green, yellow or red. The XP bar is blue.
- Move buttons coloured by type, showing PP, power, category and an effectiveness hint ("Super", "Weak", "No effect").
- A typewriter battle log. Click or press Z to skip ahead.
- All sound is synthesized with the Web Audio API: sound effects for each element, positional sound, a procedural cry for each species, a low-HP heartbeat, the evolution and Champion fanfares, and looping chiptune battle music.

**Explorable world: Verdant Meadow** (see [Exploring the world](#exploring-the-world))
- A large outdoor region to walk around in third person: grassland, the Whispering Woods, the Silverbrook River with a bridge, a pond, rocky hills, hidden spots and Brookhollow Village.
- NPCs with dialogue: residents, a researcher, a ranger, a gatekeeper and trainers who challenge you when you walk into their line of sight.
- Six habitats where wild creatures wander. Walk into one to start a battle. Each habitat has a spawn table with rare species, limits and respawn cooldowns.
- A physical **Training Center** you enter through its door. Inside: practice matches against AI trainers (Easy, Normal, Hard), a battle simulator, target practice rigs and a challenge board.
- A world map with all eight regions (seven are locked future destinations), a local map with discovered places, completion % and fast travel. Plus a quest log with tracked objectives and rewards.

**Game loop**
- Title screen → Professor Maple's intro → starter selection → **Verdant Meadow** → the Arena Gate leads to the hub → 10-battle gauntlet → Champion victory screen.
- The hub has the **Healing Station**, which fully heals your partner and restocks Super Tonics.
- Progress is saved to `localStorage`, so you can continue later.

---

## Tech stack

| Area | Library |
| --- | --- |
| UI framework | React 19 + TypeScript |
| Build tool | Vite 6 |
| 3D engine | Three.js via `@react-three/fiber` |
| 3D helpers | `@react-three/drei` (`useGLTF`, `Environment`, `ContactShadows`, `Sky`, `Html`, `Line`) |
| Post-processing | `@react-three/postprocessing` (Bloom, Vignette) |
| Animation | `gsap` (camera moves, evolution timeline) |
| State | `zustand` (with `persist` middleware for saves) |
| Audio | Web Audio API (no audio files) |
| Tests | Vitest |

The game loads nothing from the internet at runtime. The Draco decoder is bundled locally, and every model, sound and texture is generated in code.

---

## Getting started

### Requirements
- **Node.js 20+** (tested on 20.11) and npm
- A browser with WebGL 2 (current Chrome, Edge, Firefox or Safari)

### Install and run

```bash
cd elemon-arena-3d
npm install        # also copies the Draco decoder into public/draco
npm run dev        # open http://localhost:5199
```

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server on port 5199 |
| `npm run build` | Type-check, then build for production into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run unit and integration tests |
| `npm run typecheck` | Run the TypeScript type check only |

---

## How to play

1. Press **Start** and listen to Professor Maple, or press **Skip**.
2. **Choose your partner** from Emberkit (Fire), Drizzlet (Water) or Sproutling (Grass). Click a card once to select it and again to confirm.
3. In the **hub**, start the next gauntlet battle or visit the **Healing Station**.
4. In battle, choose **FIGHT** and pick a move, use a **TONIC** (restores 50% HP), or **RUN** (wild battles only).
5. Win battles to earn XP, level up, learn moves and **evolve**.
6. Beat all 10 battles, including **Champion Aurelia**, to enter the Hall of Fame.

If your partner faints, you return to the hub fully healed and can try the battle again.

### Controls

| Action | Keyboard | Mouse |
| --- | --- | --- |
| Move between options | Arrow keys | Hover |
| Confirm / advance text | `Z`, `Enter`, `Space` | Click |
| Back | `X`, `Esc`, `Backspace` | **Back** button |
| Stop an evolution | `B` or `Esc` | **STOP** button |
| Mute / unmute | `M` | 🔊 button |

### Exploring the world

After choosing a starter (or pressing **Continue**) you arrive in Brookhollow Village in Verdant Meadow.

| Action | Keyboard | Mouse |
| --- | --- | --- |
| Walk / run | `WASD` or arrow keys, hold `Shift` to run | |
| Rotate the camera | `Q` / `R` | Drag |
| Zoom | | Wheel |
| Talk / interact / advance dialogue | `E`, `Enter`, `Space` | Click the prompt or dialogue |
| Pick a dialogue choice | `1`–`9`, or `W`/`S` then `E` | Click |
| World map | `Tab` | **Map** button |
| Quest log | `J` | **Quests** button |
| Close a panel | `Esc` | ✕ |

- **Wild creatures** wander inside habitats such as tall grass, the clearing, the riverbank and the ridge. Touch one to battle it. Rare ones sparkle. After a battle you get a few seconds of grace before another creature can trigger.
- **Trainers** (red marker above their head) challenge you when you walk in front of them. You can also talk to them. Each can be beaten once and pays Super Tonics.
- **The Training Center** is east of the square. Coach Marla heals your partner. Practice matches give EXP and Tonics and can be repeated. The **simulator** lets you play any species at any level without affecting your partner. **Target practice** rigs never fight back and report damage and type effectiveness for every hit. **Challenges** pay Tonics when you win under a condition.
- **The Arena Gate** at the south end of the village leads to the 10-battle gauntlet hub. From the hub, **Back to Verdant Meadow** returns you to the world.
- Losing an outdoor battle sends you back to the Training Center door, healed.
- World progress is saved separately from the gauntlet save, under the `elemon-world-save` key. Adding `?save=<name>` to the URL uses a separate save slot.

---

## Game mechanics

### Damage formula

```
Base   = floor( floor( floor(2 × Level / 5 + 2) × Power × A / D ) / 50 ) + 2
Damage = floor( Base × STAB × Type × Crit × Random × Burn )
```

- **A / D**: Attack / Defense for physical moves; Sp. Atk / Sp. Def for special moves. Stat stages (−6 to +6) apply.
- **STAB**: ×1.5 when the move's type matches one of the attacker's types.
- **Type**: the product of the move's multiplier against each defender type, giving 0×, 0.25×, 0.5×, 1×, 2× or 4×.
- **Crit**: ×1.5. The chance is 1/24, or 1/8 for high-crit moves. A critical hit ignores the attacker's negative stages and the defender's positive stages.
- **Random**: a factor from 0.85 to 1.00.
- **Burn**: ×0.5 on physical moves when the attacker is burned.

### Turn order
1. Items and running always happen first.
2. Then higher **move priority** goes first; for example, Quick Strike has +1 priority.
3. Then higher **effective Speed** (stat stages apply, and paralysis halves Speed).
4. Ties are decided at random.

### Status conditions

| Status | Effect | Immune type |
| --- | --- | --- |
| Burn | Loses 1/16 max HP per turn; physical damage halved | Fire |
| Poison | Loses 1/8 max HP per turn | Poison |
| Paralysis | Speed halved; 25% chance to lose the turn | Electric |

### Type chart
The game uses an original chart of 14 types: Normal, Fire, Water, Grass, Electric, Rock, Flying, Ghost, Poison, Dragon, Fighting, Ice, Dark and Psychic. Some examples:
- Grass vs Water/Rock is **4×**.
- Fire vs Water/Rock is **0.25×**.
- Ice vs Grass/Flying is **4×**; Fire, Rock and Fighting all shatter Ice.
- Dark preys on Ghost and Psychic; Fighting beats Dark.
- Normal and Fighting moves have **no effect** on Ghost types.
- Electric moves have **no effect** on Rock types, and Psychic moves have **no effect** on Dark types.

The full chart is in [`src/data/types.ts`](src/data/types.ts).

### XP and evolution
- Growth curve: the total XP needed for level *n* is *n³*.
- XP gained = `yield × enemyLevel / 7 × (1.5 if trainer) × XP_RATE`. The rate is tuned so a normal run evolves around battle 5 and reaches the final form just before the Champion.
- Evolution is checked **after a battle is won**. If you cancel it, it is offered again at the next level up.
- When a creature evolves, its stats are recalculated and it is offered a **signature move**, such as Rend, Dragon Claw, Tide Crash or Thorn Spear.
- Each creature knows up to 4 moves. Learning a fifth asks you to replace one, or skip the new move.

### Enemy AI
The AI picks the move with the highest expected damage, counting power, type effectiveness, same-type bonus, accuracy and its own attack stat. It uses status moves when they would do something, and picks a random move 15% of the time.

---

## The cast

### Starter lines

| Stage 1 | Evolves at | Stage 2 | Evolves at | Stage 3 |
| --- | --- | --- | --- | --- |
| **Emberkit** (Fire) | Lv 16 | **Blazefang** (Fire) | Lv 36 | **Infernox** (Fire/Dragon) |
| **Drizzlet** (Water) | Lv 16 | **Rivershell** (Water) | Lv 36 | **Tsunamaw** (Water/Rock) |
| **Sproutling** (Grass) | Lv 16 | **Thornback** (Grass) | Lv 32 | **Verdantusk** (Grass/Poison) |

### Opponents

| Species | Type | Appears in |
| --- | --- | --- |
| Gnawrat | Normal | Early wild battles and trainers |
| Featherpip | Normal/Flying | Early wild battles and trainers |
| Sparkit | Electric | Mid gauntlet |
| Pebblor | Rock | Mid gauntlet |
| Wispook | Ghost/Poison | Mid–late gauntlet |
| Cindhound | Fire | Late gauntlet |
| Serpentide | Water/Dragon | Late gauntlet |
| Wyrmlord | Dragon/Flying | Champion's ace |

### The gauntlet

| # | Battle | Kind |
| --- | --- | --- |
| 1 | Tall Grass | Wild |
| 2 | Flagpole Perch | Wild |
| 3 | Rookie Tamer Juno | Trainer |
| 4 | Crackling Meadow | Wild |
| 5 | Ranger Kel | Trainer |
| 6 | Misty Hollow | Wild |
| 7 | Scholar Ines | Trainer |
| 8 | Ace Tamer Dorian | Trainer |
| 9 | Elite Vesper | Trainer |
| 10 | Champion Aurelia | Champion |

---

## Project structure

```
elemon-arena-3d/
├─ index.html
├─ package.json · tsconfig.json · vite.config.ts
├─ scripts/
│  └─ copy-draco.mjs          # postinstall: copies the Draco decoder into public/draco
├─ public/
│  ├─ draco/                  # local Draco decoder (generated, git-ignored)
│  └─ models/manifest.json    # optional custom GLB models
└─ src/
   ├─ main.tsx · App.tsx      # entry point, screen switching, mute toggle
   ├─ index.css               # glass-style HUD styles
   ├─ data/
   │  ├─ types.ts             # type list, effectiveness chart, colours
   │  ├─ moves.ts             # move definitions
   │  └─ species.ts           # stats, learnsets, evolutions, procedural look, cry params
   ├─ engine/                 # pure, framework-free game logic
   │  ├─ stats.ts             # stat formula, XP curve, creature factory
   │  ├─ damage.ts            # damage formula and modifiers
   │  ├─ turn.ts              # turn resolution → event list, enemy AI
   │  └─ gauntlet.ts          # the 10 battles
   ├─ store/                  # Zustand stores
   │  ├─ battleStore.ts       # battle state machine / director
   │  ├─ partyStore.ts        # saved progress (persisted)
   │  ├─ gameStore.ts         # current screen, mute, debug flag
   │  ├─ cameraStore.ts       # camera shot, shake, hit-stop, game clock
   │  └─ fxStore.ts           # VFX requests, creature animation triggers, evolution state
   ├─ scene/                  # React Three Fiber scene
   │  ├─ ArenaScene.tsx       # Canvas, lights, environment, post-processing
   │  ├─ Terrain.tsx          # stadium, field, grass, crowd, scenery
   │  ├─ CameraRig.tsx        # shot presets, gsap moves, shake
   │  ├─ CreatureModel.tsx    # creature actor: GLB, sculpt or primitive model, animation, tint
   │  ├─ modelRegistry.ts     # manifest loading/validation, clip matching, GLB transforms
   │  ├─ procedural/          # primitive creature builder (fallback model)
   │  ├─ sculpt/              # code-sculpted creatures: SDF mesher, kit, species specs, shader, animators
   │  ├─ VFXManager.tsx       # creates and removes move effects
   │  ├─ vfx/                 # particle system, effect components, move→effect map
   │  ├─ EvolutionCutscene.tsx
   │  ├─ Fireworks.tsx
   │  └─ positions.ts         # platform positions and battle direction
   ├─ hud/                    # DOM overlay
   │  ├─ BattleHUD.tsx · Nameplate.tsx · MoveLearnModal.tsx · StatGrowthModal.tsx
   │  ├─ DebugPanel.tsx · Typewriter.tsx · useMenuKeys.ts
   │  └─ screens/             # Title, Intro (starter pick), Hub, Champion
   ├─ world/                  # exploration: pure config + logic (no React/Three)
   │  ├─ types.ts             # region, location, habitat, NPC, building, prop, interactable types
   │  ├─ regions.ts           # the eight regions, map positions, unlock requirements
   │  ├─ areas.ts             # registry of every loadable area: region layouts and interiors
   │  ├─ biomes.ts            # sky, light, terrain colours, liquid, vegetation, particles, music per biome
   │  ├─ progress.ts          # region unlock / clear rules and requirement checklists
   │  ├─ meadow.ts            # Verdant Meadow layout (paths, river, village, NPCs, habitats, interactables)
   │  ├─ terrain.ts · scatter.ts · collision.ts   # height field, seeded vegetation, collision
   │  ├─ encounters.ts        # spawn tables, rarity, the encounter director
   │  ├─ quests.ts · dialogue.ts · training.ts    # quests, NPC scripts, Training Center rules
   │  ├─ actions.ts           # side effects: dialogue, rewards, area changes, starting battles
   │  └─ scene/               # rendering: WorldScene, Player, MeadowNature, Village, Actors,
   │                          #   TrainingHall, FieldBackdrop (battle surroundings), Humanoid
   ├─ hud/world/              # WorldHUD (dialogue, prompt, tracker, toasts), WorldMap, QuestLog, TrainingPanels
   ├─ audio/soundEngine.ts    # Web Audio sound effects, cries, music, exploration ambience
   └─ tests/                  # Vitest suites
```

---

## Architecture

```
 HUD (React DOM)                Zustand stores                     3D scene (R3F)
 ─────────────────              ─────────────────                  ─────────────────
 BattleHUD ── choose() ───────► battleStore (director)
                                 │ resolveTurn() ◄── engine/ (pure logic)
                                 │   returns BattleEvent[]
                                 │ plays each event in order:
                                 ├─ camera shot ──────► cameraStore ──► CameraRig
                                 ├─ VFX request ──────► fxStore ──────► VFXManager
                                 ├─ animation trigger ► fxStore ──────► CreatureActor
                                 ├─ HP / status ──────► state ────────► Nameplates, HUD
                                 └─ sounds ───────────► soundEngine
```

- **The engine is pure.** `resolveTurn()` takes two creatures and two actions and returns new creature states plus an ordered list of `BattleEvent`s (`log`, `use`, `hit`, `miss`, `status`, `stat`, `tick`, `heal`, `faint`, `flee`). It has no knowledge of React or Three.js, so it can be unit-tested.
- **The battle store is the director.** It plays events one at a time. For each event it moves the camera, spawns effects, triggers animations, updates HP and plays sounds, then waits. Text waits can be skipped. After a battle it runs the XP, level-up, move-learning and evolution flows.
- **Effects are stateless.** Particle effects are pure functions of a pausable game clock. That makes hit-stop work everywhere for free.
- **Per-frame values live outside React.** Camera shake, the evolution glow and particle positions are mutated in `useFrame`, so React doesn't re-render every frame.
- **The world reuses the battle system.** World battles go through `startEncounter({ stage, source: 'world', backdrop, mode, onFinish })`. `backdrop` picks the surroundings: the stadium, the training ring, or a biome's field (`BACKDROPS` in `FieldBackdrop.tsx`). `mode` is `normal`, `sim` (rental creature, nothing saved) or `dummy` (target practice). `onFinish` receives the battle stats, which challenges and quests use. Gauntlet battles call the same function with `source: 'gauntlet'`, so the gauntlet and Champion are unchanged.
- **World config is separate from rendering.** Everything under `src/world/` except `scene/` is plain TypeScript data and logic, covered by `tests/world.test.ts` and `tests/regions.test.ts`. Only the current area is mounted (a region's outdoor layout or an interior), and leaving one disposes its geometry and materials.
- **Regions plug in as data.** A region is a `RegionLayout` (terrain features, settlement, NPCs, habitats, interactables, arrival points) plus a `BiomeDef` (sky, light, terrain colours, liquid, vegetation palettes and densities, particles, music, battle backdrop). `areas.ts` registers layouts and interiors; the scene, collision, encounters, map, quests and battles all look the current area up there. Region gates (`exit:<region>`) check `progress.ts`: level, beaten trainers, finished quests and cleared regions (a region is cleared when every outdoor trainer in it is beaten). Saves from earlier versions migrate automatically. Repeated objects (trees, rocks, bushes, flowers, grass) are instanced. Wind and water are small `onBeforeCompile` shader tweaks, with no extra post-processing.

---

## Seasonal theme

A Christmas and New Year theme sits on top of the normal game: snow, lights, a village tree, six presents holding Super Tonics, winter hats and music. It shows Christmas until 26 December and a New Year evening with fireworks from the 27th.

**To turn it off:** set `SEASON` to `'off'` in `src/season/config.ts`, commit and deploy. The normal game comes back exactly as it was. It never switches off by itself.

- Preview either state without changing anything: `?season=off`, `?season=christmas` or `?season=newyear`.
- Saves are not affected. Opened presents are remembered under their own key (`elemon-season-2026`), and Tonics already collected are kept.
- To bring it back next year, set `SEASON` to `'christmas'` and change `SEASON_ID` so presents can be opened again.
- To remove the code as well, delete `src/season/` and `src/tests/season.test.ts`, then the hook lines marked `season` (or revert the commit that added the theme).

---

## Custom 3D models

You can replace any species' procedural model with your own `.glb` file:

1. Put the file in `public/models/`, for example `public/models/emberkit.glb`.
2. Map the species ID to the file in `public/models/manifest.json`:
   ```json
   {
     "models": {
       "emberkit": "emberkit.glb"
     }
   }
   ```
3. Reload. The model is automatically scaled to the species' height and placed on the ground. Draco-compressed files are supported.

For more control, use an object entry instead of a file name. Both formats can be mixed:

```json
{
  "models": {
    "emberkit": "emberkit.glb",
    "blazefang": {
      "file": "blazefang.glb",
      "rotationY": 3.14159,
      "height": 1.9,
      "offset": [0, 0.05, 0],
      "clips": { "idle": "Idle_Loop", "attack": "Bite", "special": "Roar_Cast", "hit": "Hurt", "faint": "Death", "enter": "Spawn" },
      "rootMotion": false
    }
  }
}
```

| Field | Default | Meaning |
| --- | --- | --- |
| `file` | required | `.glb` or `.gltf`, relative to `public/models/` (or a `/…` path or full URL) |
| `rotationY` | `0` | Extra Y rotation in radians, e.g. `3.14159` for models that face −Z |
| `height` | species estimate | Standing height in world units. The camera, nameplate and VFX use it too |
| `offset` | `[0, 0, 0]` | Position nudge after scaling |
| `clips` | auto | Exact clip names for `idle`, `attack`, `special`, `hit`, `faint`, `enter` |
| `rootMotion` | `false` | `true` keeps the clip's horizontal root movement and turns off the procedural lunge |

Invalid entries are skipped with a console warning, and invalid optional fields are ignored, so a typo never breaks the game.

Clips you don't name are matched by name:

| Game state | Clip name containing |
| --- | --- |
| Idle | `idle`, `stand`, `breath` |
| Attack | `attack`, `atk`, `strike`, `bite`, `punch`, `slash`, `tackle`, `claw`, `melee` |
| Special | `special`, `cast`, `spell`, `skill`, `magic`, `ability` |
| Hit | `hit`, `hurt`, `damage`, `flinch`, `impact` |
| Faint | `faint`, `die`, `death`, `dead`, `knockout`, `ko` |
| Enter | `enter`, `spawn`, `appear`, `intro`, `summon` |

A name like `SpecialAttack` counts as Special, not Attack. If only one of Attack and Special exists, it is used for both. One-shot clips cross-fade back to idle when they finish, and skeletal animation pauses during hit-stop like everything else.

Models without clips still get the procedural lunge, recoil and faint motion, plus procedural breathing (and hovering for floating species) when there is no idle clip. If a model fails to load, the game falls back to the procedural creature.

> Only use models you created or have a license to use.

### Code-sculpted creatures

Every species has a detailed model generated entirely in code, in `src/scene/sculpt/`. No external modelling tools or downloaded assets are involved.

- **Species specs.** `species/*.ts` describe each creature's anatomy as smooth-blended volumes (ellipsoids, tapered cones, thin triangles for fins and wings) on a skeleton. The files are grouped as follows:

  | File | Species |
  | --- | --- |
  | `fire.ts` | Blazefang, Infernox, Cindhound |
  | `water.ts` | Drizzlet, Rivershell, Tsunamaw |
  | `grass.ts` | Sproutling, Thornback, Verdantusk |
  | `wild.ts` | Gnawrat, Sparkit |
  | One file each | Emberkit, Featherpip, Pebblor, Wispook, Serpentide, Wyrmlord |

  Evolution lines share proportions and features, so they read as families.
- **Shared parts.** `kit.ts` holds reusable anatomy:
  - a parametric quadruped (layout, rig, body, head)
  - heads shared by every body plan
  - ears, horns, manes, shells, plants, dorsal spikes, membrane wings and flame licks
- **Body plans.** quadruped, biped (wyvern), bird, serpent (coil plus S-neck), ghost (tendrils) and golem (arms).
- **Meshing.** `sdf.ts` turns the signed-distance field into one watertight mesh (surface nets plus projection onto the surface). It bakes these per vertex: colour regions, roughness, glow, surface type, ambient occlusion and skin weights. Rock surfaces get noise displacement.
- **Rendering.** `materials.ts` is a single body shader whose detail depends on the surface type:
  - fur grain (smooth when roughness is low, for wet skin)
  - scales, shell plates, rock cracks and leaf veins
  - a translucent fresnel finish for ghosts
- **Animation.** `SculptedCreature.tsx` adds blinking eyes, plus a tail flame, sparks or aura where the species has one. `animators.ts` drives whatever bones a skeleton has on the game clock:
  - breathing, head, jaw and ear motion, and tail sway
  - leg poses, wing flaps, serpent waves and ghost tendrils
  - battle reactions

Each mesh is generated once per session in a Web Worker, taking about 1–4 seconds, with at most two running at a time. The primitive model shows until the mesh is ready and remains the fallback if generation fails. The model order is: manifest GLB, then sculpted model, then primitive model. Each species is 27k–63k triangles.

**Inspecting a creature (dev only):** run `npm run dev` and open `http://localhost:5199/?sculpt=<speciesId>`. Drag to orbit, use the buttons to switch species or play battle animations.

**Limitations.** The models are stylised sculpts, not photoreal scans:
- There are no texture maps. Surface detail comes from shader bump patterns.
- Features thinner than about one voxel (whiskers, fine claws) are left out or thickened.
- Wings and fins are solid slabs a few millimetres thick at game scale.
- Animation is procedural, not keyframed.

Species IDs: `emberkit`, `blazefang`, `infernox`, `drizzlet`, `rivershell`, `tsunamaw`, `sproutling`, `thornback`, `verdantusk`, `gnawrat`, `featherpip`, `sparkit`, `pebblor`, `wispook`, `cindhound`, `serpentide`, `wyrmlord`.

---

## Debug mode

Open **http://localhost:5199/?debug**. The hub then shows a debug panel with these options:
- **+1 / +5 / +10 Lv**: level up your partner instantly. Win the next battle to trigger an evolution.
- **Heal** and **+5 Tonics**
- **Stage**: jump to any gauntlet battle, including the Champion.

In development builds, the stores are also available in the browser console as `window.__stores`.

---

## Testing

```bash
npm test
```

| Suite | What it covers |
| --- | --- |
| `damage.test.ts` | Base-damage values, the modifiers, stat stages, 4× / 0.25× / 0× matchups, immunity handling |
| `turn.test.ts` | Speed and priority order, paralysis, status ticks, type-based status immunity, fainted creatures not acting, the AI choosing super-effective moves |
| `stats.test.ts` | The stat formula, the XP curve, the 4-move limit, learnset validity, a simulated gauntlet run reaching the evolution levels |
| `flow.test.ts` | End-to-end battles on fake timers: win → XP → evolution → new move; cancelling an evolution; beating the Champion; losing and being healed |

---

## Troubleshooting

- **No sound:** browsers only allow audio after you interact with the page. Click or press a key, and check the 🔊 button or press `M`.
- **Black or blank canvas:** make sure WebGL is enabled and your graphics drivers are up to date.
- **Low frame rate:** the game renders at up to 1.75× device pixel ratio with 2048 px shadows. Shrinking the browser window helps on integrated GPUs.
- **Start a fresh run:** choose **New Game** on the title screen, or clear the `elemon-arena-3d-save` key in `localStorage`.
- **Draco errors when loading a custom GLB:** run `npm install` again, or run `node scripts/copy-draco.mjs`, so that `public/draco/` is populated.
