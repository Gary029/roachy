# Roachy

**Practice staying calm around cockroaches, in your own room, with a friendly cockroach on your side.**

Roachy is an AR Lens for SPECS glasses, made for [Learn AR with SPECS, Round 3](https://learn-specs.devpost.com).

![Roachy says hello, a cockroach runs when you rush, crumbs lead it home, it flies past, and torchlight sends the swarm home](docs/images/roachy.gif)

*Recorded in the Lens Studio preview. It has not been tried on real glasses yet.*

## Who it's for

People who freeze when a cockroach runs across the table. You can't choose when a real one turns up, so there is never a good moment to practice. Roachy gives you one: a virtual cockroach, small at first and later about life size (up to 6 cm on the floor, so you can see him from standing height), on a surface you pick, that you can send away at any second.

Specific phobias of all kinds affect about 7.4% of people at some point in their lives ([survey of 124,902 people in 22 countries](https://doi.org/10.1017/S0033291717000174)). Roachy is also for people who are simply scared, with no diagnosis.

## How it plays

1. **Meet Roachy.** He's a cockroach too. He guides you, and he is never a target.
2. **Pick a real place.** Look at a floor, a table or a wall, and press Here.
3. **Call him out when you're ready.** The cockroach never appears by surprise: you press Show him. Roachy says what is coming first. He starts at three quarters of his full size, and **Smaller first** makes him smaller still.
4. **Walk up slowly.** Rush, and the cockroach runs away from you. "He's more scared than you are."
5. **Climb six brave steps.** Roachy points to the next one, but you can take them in any order. He remembers the ones you finished.
6. **Say how it felt.** After every star he tells you how close you got, in centimetres, and asks: Easy, Okay or Scary? Scary makes the cockroach smaller next time and points you to the same step again. Easy makes him a little bigger, up to life size. Roachy always says which. Pressing **Stop** while he is out counts as Scary.
7. **Six stars.** After the last one there is a small ending, with your own closest distance in it.

![The six brave steps as stairs: Stay calm, Crumb trail, Lights out, Use a tool, He can fly, The swarm](docs/images/brave_steps.jpg)

| Step | What you do | |
|---|---|---|
| 1. Stay calm | Stand still for 20 seconds while he washes his feelers. Moving or looking away pauses the circle and never takes progress away. Halfway, Roachy invites you a step closer. You choose. | <img src="docs/images/stay_calm.jpg" width="300" alt="A circle of dots fills around the cockroach while Roachy watches"> |
| 2. Crumb trail | Drop crumbs near him and lead him to his matchbox house. | <img src="docs/images/crumb_trail.jpg" width="300" alt="The cockroach next to a crumb, with the matchbox house behind"> |
| 3. Lights out | He hates light. Hold the torch behind him and he walks home. | <img src="docs/images/lights_out.jpg" width="300" alt="A pool of torchlight behind the cockroach"> |
| 4. Use a tool | Learn the kind way: a cup over him. It's enough for the star. A sandal and a spray are there if you want them. | <img src="docs/images/cup.jpg" width="300" alt="The cockroach under a clear cup, Roachy cheering"> |
| 5. He can fly | Stay calm for three flights. He flies around you, never at you. | |
| 6. The swarm | Four cockroaches at once. Roachy tells you before the other three come out. Send them all home with the torch. | <img src="docs/images/swarm.jpg" width="300" alt="Two cockroaches left and the matchbox house, with the words 2 to go"> |

**Too much? Stop is always there.** One pinch clears everything. Then Roachy looks in with a kind word, and your stars are safe.

## Why it needs glasses

- **Your walking is the control, in every step.** The Lens measures how fast you come closer. Below 0.6 m/s he stays still, above 1.2 m/s he runs, drops his crumb, or scatters with his cousins. While he flies, only flights you stay calm for count.
- **Your distance is the score.** The number you beat is how near you dared to stand, and only glasses in your own room can measure that.
- **He is in your room.** He stands at about real size on your own floor, table or wall, so you practice where it would really happen.
- **Your hands do the work.** You lift the cup and lower it over him. You hold the torch and aim it.

## The promise: he never comes at you

A practice game for scared people must not ambush them. So this is a rule in the code, and tests replay it:

- Every step waits until you call him out, and he never jumps to another spot while you can see him.
- When you rush, he only runs to a spot farther from you than he is now.
- When he flies, he hops around you and never lands nearer.
- He refuses crumbs that would lead him to you.
- When light pushes him, he may walk sideways at a slight angle, but never straight at you.

The rules are plain TypeScript with no Lens Studio code in them: [WalkRules](Assets/Scripts/Rules/WalkRules.ts), [PlaceRules](Assets/Scripts/Rules/PlaceRules.ts), [StepRules](Assets/Scripts/Rules/StepRules.ts) and [ToolRules](Assets/Scripts/Rules/ToolRules.ts).

## Try it in Lens Studio

You need [Lens Studio](https://lensstudio.com) 5.26. You don't need glasses.

1. Clone or download this repository and open `Roachy.esproj`.
2. In the Preview panel, choose Interactive Preview and an indoor room. We used Evening Room.
3. Move with **W A S D** and look around with a **right-drag**. A **click** is a pinch.
4. Press Next until Roachy asks where to play. Look at the floor, a table or a wall until **Here** appears, and click it.
5. Pick a step and press Show him. Tap W to walk up slowly, or hold W to rush and see him run.

No surface found? After a few seconds, **Use a pretend table** appears.

## What we tested

| Check | Result on 30 December 2026 |
|---|---|
| Play tests with [LEAF](Assets/Tests/RoachyTests.ts): a scripted player walks, pinches and lifts the tools through every step | 19 of 19 pass in the headless preview |
| The same tests in the visible Preview panel | 15 of 16 on 24 December, before the latest changes. Not run again since. The real-surface test fails there because that outdoor scene has no surface in view |
| [Rule tests](tests/rules.test.mjs) | 44 of 44 pass |
| Real SPECS glasses | Not tested |
| People who are scared of cockroaches | Not tested |

Real glasses may need other walking speeds, and holding a cup with a real hand will feel different from a mouse.

To run the rule tests (we used Node 24):

```
node tests/rules.test.mjs
```

To run the play tests, turn on the `RoachyTests` object in the scene, refresh the preview and look for `ROACHY-TEST` in the log.

## The research behind it

Meeting a fear in small steps is a known method, and researchers have already tried it with AR cockroaches:

- **2010:** six people with cockroach phobia each had one long AR session, and all six improved. The gains were still there after 12 months. ([Botella et al., Behavior Therapy](https://doi.org/10.1016/j.beth.2009.07.002))
- **2016:** 63 adults with a cockroach or spider phobia were given either real animals or AR ones. Both groups improved. Real animals did better on some measures right after treatment, and that difference was gone at 3 and 6 months. ([Botella et al., PLOS ONE](https://doi.org/10.1371/journal.pone.0148237))

In the 2016 study, trained therapists led sessions of up to three hours. Roachy is not that, and those results are not ours. What Roachy adds is a guide who is a cockroach himself, a game you play by walking, and steps where you help the cockroach home.

**Roachy is a playful practice game, inspired by published step-by-step AR research. It is not treatment. Stop any time.** If cockroaches make you panic, or a child wants to try, ask a doctor or therapist first and keep someone with you.

## How it's built

```
your head and hands
   │
   ├─ PlaceFinder      finds a real floor, table or wall (World Query)
   ├─ SpeedMeter       how fast you come closer
   │
RoachyLens             the flow: hello → place → steps → walk up → play
   │
   ├─ RoachyGuide      Roachy: bones, looks, talks, reacts when you pinch him
   ├─ RealCockroach    legs, feelers, running, flying
   └─ six steps        CalmStep, CrumbStep, LightStep ×2, ToolStep, FlightStep
```

- **Lens:** TypeScript, with Snap's InteractionKit and UIKit for pinches and buttons, and LEAF for play tests.
- **3D models:** made in Blender with Python scripts in [art/blender](art/blender). Roachy's script there makes the light, boned copy from our original mascot, which is not in this repository. Colours are light because dark ones disappear on see-through glasses.
- **Sounds:** made by code in [make_sounds.py](art/sound/make_sounds.py), with no samples.
- **Design brief:** [devpost/design-brief.md](devpost/design-brief.md) is the plan from the start. Playing on real surfaces and most of the brave steps came later.
- **AI help:** the code, models and sounds were made with Claude Code and Snap's Lens Studio agent tools.

## Privacy

The Lens makes no network calls of its own. On the glasses it saves which steps you finished, your closest distance and the size you last chose. It does not record, identify or follow people, and it does not recognise real cockroaches.

## Next

1. Try it on real SPECS and tune the walking speeds.
2. Watch people who are scared of cockroaches play it, and change what doesn't help.

## Licence

[MIT](LICENSE) for our own code, models, sounds and pictures. The files in `Packages/`, the Lens Studio template files and the agent files (`AGENTS.md`, `.claude/`) come from others and keep their own terms.
