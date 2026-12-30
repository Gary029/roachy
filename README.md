# Roachy

![Roachy waves, a cockroach walks, and a clear cup stands over a cockroach. Meet a friend, walk up slowly, catch him kindly](docs/images/hero.jpg)

**Roachy helps people who are scared of cockroaches practice staying calm, in their own room.** It is an AR Lens for SPECS glasses with two cockroaches: Roachy, a friend who guides you, and a virtual one that you walk up to, one small step at a time.

**Will he come at me?** That is what we built it to avoid. In every step he waits until you call him. When you rush, he runs to a spot farther from you, and when he flies, he hops to the side, not at you. The running and flying rules are [tested](tests/rules.test.mjs). [What we tested, and what we did not](#does-it-hold-up).

**Watch it:** [the demo video](https://youtu.be/WhQIvuxrW8c), 1:51, with sound.

[<img src="docs/images/video.jpg" width="480" alt="Watch the demo video: Don't move. Roachy stands behind a cockroach">](https://youtu.be/WhQIvuxrW8c)

**Run it yourself:** open `Roachy.esproj` in [Lens Studio](https://lensstudio.com) 5.26. It is free and you don't need glasses. [What to try first](#try-it).

Made for [Learn AR with SPECS, Round 3](https://learn-specs.devpost.com). It has only run in the Lens Studio preview, not on real glasses yet. It is a playful practice game, not treatment.

[![checks](https://github.com/Gary029/roachy/actions/workflows/checks.yml/badge.svg)](https://github.com/Gary029/roachy/actions/workflows/checks.yml)

[The idea](#the-idea-in-one-example) · [Six brave steps](#six-brave-steps) · [For the judges](#for-the-judges) · [Try it](#try-it) · [Results](#does-it-hold-up) · [Research](#the-research-behind-it) · [How it is built](#how-it-is-built)

## The idea in one example

A cockroach runs across your table and you freeze. You can't choose when a real one turns up, so there is never a good moment to practice. Roachy gives you one.

| 1. Call him out | 2. Walk up slowly | 3. Say how it felt |
| --- | --- | --- |
| ![Roachy on a table, with the buttons Show him and Smaller first](docs/images/show_him.jpg) | ![The cockroach in a white ring on the table. Roachy says: There he is. Come closer. Slowly.](docs/images/walk_up.jpg) | ![Roachy says: You got this close, 82 cm. How did it feel? Easy, Okay or Scary](docs/images/how_did_it_feel.jpg) |
| Pick a real table, floor or wall. Roachy says what is coming, and the cockroach waits until you press **Show him**, or **Smaller first**. | Your own walking is the control. Walk slowly and he stays. Rush and he runs off to a spot farther from you: "He's more scared than you are." | Roachy tells you how close you got, measured along the surface. **Scary** is a good answer: he is smaller next time, down to the smallest size. **Easy** makes him bigger, up to about life size. |

**Too much?** **Stop** is always there. One pinch clears everything, Roachy has a kind word, and your stars are safe.

**Who is it for?** People who are simply scared, and people with a stronger fear who want something playful. Specific phobias, a strong fear of one thing, affect about 7.4% of people at some point in their lives ([survey of 124,902 people in 22 countries](https://doi.org/10.1017/S0033291717000174)).

**Why glasses?** Because your walking is the control, and your distance is the score: how near did you dare to stand? Only glasses in your own room can measure that. He is at about real size on your own table, where it would really happen, and you lift the cup and aim the torch with your own hand.

**What it is not:** it is not treatment and it does not cure a fear. It does not recognise real cockroaches. If cockroaches make you panic, or a child wants to try, ask a doctor or therapist first and keep someone with you.

## Six brave steps

Roachy points to the next step, but you can take them in any order. He remembers your stars.

| | |
| --- | --- |
| ![A circle of dots fills around the cockroach](docs/images/stay_calm.jpg) **1. Stay calm.** Stand still for 20 seconds while he washes his feelers. Moving or looking away pauses the circle, and never takes progress away. | ![The cockroach next to his matchbox house](docs/images/crumb_trail.jpg) **2. Crumb trail.** Drop crumbs near him and lead him to his matchbox house. |
| ![A pool of torchlight behind the cockroach](docs/images/lights_out.jpg) **3. Lights out.** He hates light. Hold the torch behind him and he walks home. | ![The cockroach under a clear cup, Roachy cheers](docs/images/cup.jpg) **4. Use a tool.** Lower a cup over him, the kind way. A sandal and a spray are there if you want them. Do it again for free play. |
| ![The cockroach flies past on the floor](docs/images/he_can_fly.jpg) **5. He can fly.** Stay calm for three flights. He hops to the side, not at you. | ![Three cockroaches, a pool of light and the matchbox house on a wall](docs/images/swarm.jpg) **6. The swarm.** Four at once. Roachy warns you first. Send them all home with the torch. |

<details>
<summary><b>See it move</b> (13 seconds, shows the cockroach running and flying)</summary>

![Roachy finds a table, a cockroach runs away, follows crumbs, goes under a cup, flies past, and the swarm goes home](docs/images/roachy.webp)

</details>

*These pictures come from the demo video. It was filmed in the Lens Studio preview, in a room we changed and brightened, and played by a script.*

## For the judges

| Criterion | What to look for |
| --- | --- |
| **Design** | Someone who is scared stays in charge: call him out, choose a smaller one, say "Scary", or stop with one pinch. Colours are light because dark ones disappear on see-through glasses. **See:** [Video at 0:32](https://youtu.be/WhQIvuxrW8c?t=32), [1:28](https://youtu.be/WhQIvuxrW8c?t=88) and [1:40](https://youtu.be/WhQIvuxrW8c?t=100) |
| **Idea** | You play by walking: your speed decides if he stays or runs. The guide is a cockroach too. Five of the six steps never hurt the other one, and some help him home. The AR studies [below](#the-research-behind-it) were run with therapists. This is a game with a friend. **See:** [Video at 0:38](https://youtu.be/WhQIvuxrW8c?t=38), [WalkRules.ts](Assets/Scripts/Rules/WalkRules.ts) |
| **Presentation** | The whole idea in under two minutes, and what we have not tested. **See:** [Video](https://youtu.be/WhQIvuxrW8c), [results](#does-it-hold-up) |

## Try it

You need [Lens Studio](https://lensstudio.com) 5.26 on a computer.

1. Clone or download this repository and open `Roachy.esproj`.
2. In the Preview panel, choose Interactive Preview and an indoor room. We used Evening Room.
3. Move with **W A S D** and look around with a **right-drag**. A **click** is a pinch.
4. Press **Next** until Roachy asks where to play. Look at the floor, a table or a wall until **Here** appears, and click it. No surface found? After a few seconds, **Use a pretend table** appears.
5. Pick **Stay calm** and press **Show him**. Tap W to walk up slowly.
6. Now hold W to rush, and see him run off.

## Does it hold up?

| Check | Result on 30 December 2026 |
| --- | --- |
| [Rule tests](tests/rules.test.mjs): speeds, places, tools, light and flying | **54 of 54** pass. They are 24 different tests, and some run again for each frame rate or kind of surface |
| [Play tests](Assets/Tests/RoachyTests.ts): a scripted player walks, pinches and lifts the tools through every step | **20 of 20** pass in the headless preview |
| The 16 play tests we had on 24 December, in the visible Preview panel | 15 of 16. Not run again since. The real-surface test fails there because that outdoor scene has no surface in view |
| Real SPECS glasses | **Not tested** |
| People who are scared of cockroaches | **Not tested** |

**The rules that keep him away from you:**

- Every step waits until you call him out. In the swarm, Roachy tells you before the other three come. In step 4, another one comes out after a sandal or spray hit, and after each catch in free play. Roachy tells you first, and it does not come out nearer to you than the last one was.
- When you rush, he picks a spot farther from you than he is now, and the straight way there never brings him nearer to where you stand. If there is no such spot, he stays where he is.
- When he flies, he hops to the side and does not land nearer (within half a centimetre for each flight). In that step, rushing does not make him run.
- He refuses crumbs that would lead him to you. He also waits with his last walk to his door while you stand on that side.
- When light pushes him, he may walk sideways at a slight angle, but never straight at you.

**A gap we found and fixed:** the running rule used to check only where he ends up, not the way there, so he could come a little nearer for a moment as he ran past you. On a wall it measured from below him, not from your eyes. We wrote tests that failed, and then fixed the rule. He chooses his way when he starts to run, so if you keep running yourself, you can still get nearer to him.

Below 0.6 m/s he stays, above 1.2 m/s he runs, and in between he raises his feelers. Real glasses may need other speeds, and holding a cup with a real hand will feel different from a mouse.

**Run the tests:** `node tests/rules.test.mjs` (we used Node 24). For the play tests, turn on the `RoachyTests` object in the scene, refresh the preview and look for `ROACHY-TEST` in the log.

## The research behind it

Meeting a fear in small steps is a known method, and researchers have already tried it with AR cockroaches:

| Study | Who | What they found |
| --- | --- | --- |
| [Botella et al., 2010](https://doi.org/10.1016/j.beth.2009.07.002) | 6 people with cockroach phobia, one long AR session each | All six improved, and it lasted 12 months |
| [Botella et al., 2016](https://doi.org/10.1371/journal.pone.0148237) | 63 adults with a cockroach or spider phobia, real animals or AR ones | Both groups improved. Real animals did better on some measures right after, but not at 3 and 6 months |

In the 2016 study, trained therapists led sessions of up to three hours. Roachy is not that, and those results are not ours.

## How it is built

```mermaid
flowchart LR
  Y["You<br/>head and hands"] --> F["Place finder<br/>table, floor or wall"]
  Y --> M["Speed meter<br/>how fast you come closer"]
  F --> R["Rules<br/>plain TypeScript, tested"]
  M --> R
  R --> L["RoachyLens<br/>hello, place, steps, play"]
  L --> G["Roachy<br/>guide"]
  L --> C["The cockroach<br/>walks, runs, flies"]
  L --> S["Six brave steps"]
```

| Folder | What is in it |
| --- | --- |
| [`Assets/Scripts/`](Assets/Scripts) | The Lens, in TypeScript, with Snap's InteractionKit and UIKit |
| [`Assets/Scripts/Rules/`](Assets/Scripts/Rules) | The rules, with no Lens Studio code in them, so tests can check them on their own |
| [`Assets/Tests/`](Assets/Tests) | The play tests, with Snap's LEAF |
| [`tests/`](tests) | The rule tests |
| [`art/`](art) | Python scripts that make the 3D models in Blender and every sound, with no samples. The original Roachy mascot file is not included |
| [`devpost/design-brief.md`](devpost/design-brief.md) | The plan from the start. Real surfaces and most steps came later |

**AI help:** the code, models and sounds were made with Claude Code and Snap's Lens Studio agent tools.

**Privacy:** the Lens makes no network calls of its own and does not record, identify or follow people. On the glasses it saves your finished steps, your closest distance, the last size, and whether you have seen the care lines and the ending.

**Next:** try it on real SPECS and tune the walking speeds. Then watch people who are scared of cockroaches play it, and change what doesn't help.

## Licence

[MIT](LICENSE) for our own code, models, sounds and pictures. The files in `Packages/`, the Lens Studio template files and the agent files (`AGENTS.md`, `.claude/`) come from others and keep their own terms. Independent project, not endorsed by Snap or Devpost.
