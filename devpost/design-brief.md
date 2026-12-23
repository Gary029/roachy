---
status: approved
---

# Design brief: Roachy

<!-- Filled in by plan-lens from the learner's interview. Values the learner didn't choose are marked (default). -->

## The one spatial moment
You handle a real-looking cockroach in your own room with a sandal, a spray or a cup, while Roachy, a cute cockroach, tells you how. When you get it, a fun game animation plays and Roachy cheers you on. You have to walk up slowly, or the cockroach runs away from you.

Who it is for: people who are scared of cockroaches. The learner wants them to feel less scared, have fun, and know what to do when a cockroach appears.

## Why it belongs on glasses
- Uses: draws in the world, leaves your body free
- Why it's better than the phone or laptop version: the cockroach is in your room at real size, you walk up to it yourself, and your hand holds the sandal, spray or cup (default)

## Product or overlay
- Type: product. The virtual cockroach, Roachy and the tools are the experience
- What the real version would sense: nothing. It does not recognize real cockroaches
- Stand-in for the preview: a virtual table (default)

## Where things live
- Where the user is looking during the main task: down at the cockroach on the table (default)
- Real cockroach: starts "a bit far", about 2.4 m away, on a table 75 cm high; about 1 m away once you walk up. 4 cm long, realistic (distances, table and size are defaults)
- Roachy: the cute 3D mascot, about 20 cm tall, on the same table to the left of the cockroach, facing you (default). He is the guide and is never a target (default)
- Tool buttons (Sandal, Spray, Cup): one row just below the cockroach's area, within reach, 6 cm targets (position and size are defaults)
- Chosen tool: appears in your hand, at real size

## How the cockroach reacts to you
- Walk up slowly and it stays still. Rush and it runs away from you
- It runs to the far side of the table, never toward you, and settles again after 2 calm seconds (default)
- Speed is how fast your head moves, averaged over half a second. Slow is under 0.6 m/s and rushing is over 1.2 m/s; in between, it stops and raises its antennae (default, from a preview test on 24 December 2026)
- In the preview, short taps on W walk slowly and holding W rushes
- Roachy explains this in the tutorial: "Slowly. He's more scared than you are." (default)

## Hands and input
- Choose a tool: pinch its button, and it appears in your hand
- Sandal: hold it and bring it down on the cockroach, like a slap. Contact counts as the hit; hand speed is not measured
- Spray: pinch (click) the bottle to spray
- Cup: take the cup and put it upside down over the cockroach
- Play with Roachy: pinch him and he reacts by washing his feelers (default)
- Targets are big and highlight when aimed at.
- Voice (if any) and the button that does the same job: none. Roachy speaks in short text bubbles with a small sound (default)

## When things show
- Introduction: shows at the start so people know it has begun. Roachy appears and says hello
- Dirty facts: show at the beginning, before the real cockroach. They say cockroaches can carry germs, so don't touch them with bare hands
- Roachy's instructions: show only in the tutorial, the first time, one short line at a time
- Tool buttons: show from the tutorial on, and can be used whenever you want
- Win animation and Roachy's cheer: show after each success, then hide after about 2 seconds (default)
- Stop button: always there; hides everything within 1 second (default)
- If something needs attention out of view: a small arrow points to the cockroach (default)

## The flow
1. Introduction: you meet Roachy
2. The dirty facts
3. The real cockroach appears a bit far away, and Roachy leads you to it. Walk slowly, or it runs away
4. Tutorial: Roachy shows you the sandal, the spray and the cup, one at a time, with one cockroach
5. Free game: cockroaches come one by one, and you use any tool you like
6. Later, only if there is time: harder levels with a flying cockroach or a swarm

## Done criteria
Each one can be checked in Lens Studio's preview.
1. When the Lens starts, an introduction plays and Roachy says hello, so you know it has started
2. After the facts, the real-looking cockroach appears and Roachy leads you to it. Walking slowly keeps it still; rushing makes it run away from you
3. Bringing the sandal down on the cockroach plays its dying animation, a fun effect and Roachy's cheer
4. Clicking the spray bottle sprays, and a sprayed cockroach also plays the dying animation and the cheer
5. Putting the cup upside down over the cockroach traps it, and Roachy cheers

## Out of scope
- Flying cockroach and swarm, until steps 1 to 5 of the flow work
- Recognizing real cockroaches, voice control, two-hand gestures, measuring hand speed
- Brand names or lookalike packaging: the spray is a plain can of our own design
- Blood or gross effects (default)
- The floor ring and the paper and toy looks from the earlier plan
- Any medical claim. The Lens says "practice", not "treatment" or "cure" (default)

## Risks and open questions
- Killing a cockroach is a common AR game idea. Roachy as the guide has to carry what is new
- Showing dirty facts could make scared people more scared. Keep them short and calm
- A swarm or a flying cockroach may be too much for scared people. The cockroach never moves toward the user (default)
- Slapping with a real hand feels different from dragging with a mouse. Only real glasses can show that
- The walking speed limits only fit the preview. Real glasses will need their own
- LEAF may not be able to move the user's head, so the walking part may need a manual check in the preview

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
