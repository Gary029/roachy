// Replays walking and tool moves through the Lens's own rule files. Run: node tests/rules.test.mjs
import {test} from "node:test"
import {registerHooks} from "node:module"
import assert from "node:assert/strict"
import {NerveRules, SpeedMeter, escapeSpot} from "../Assets/Scripts/Rules/WalkRules.ts"
import {LowerWatcher, TOOL_RULES, sprayCheck} from "../Assets/Scripts/Rules/ToolRules.ts"

/** Walks forward with a speed that can change over time, and lists each mood seen. */
function walk(speedAt, seconds, fps, rules = new NerveRules(), meter = new SpeedMeter()) {
  let z = 0
  const seen = []
  for (let t = 0; t < seconds; t += 1 / fps) {
    z -= (speedAt(t) * 100) / fps
    const mood = rules.step(1 / fps, meter.step(1 / fps, 0, z))
    if (seen.at(-1) !== mood) seen.push(mood)
  }
  return {seen, rules, meter}
}

for (const fps of [12, 20, 60]) {
  test(`${fps} fps: slow walking keeps him still`, () => assert.deepEqual(walk(() => 0.45, 4, fps).seen, ["still"]))
  test(`${fps} fps: short taps on W keep him still`, () => {
    assert.deepEqual(walk((t) => (t % 0.5 < 0.08 ? 1.9 : 0), 4, fps).seen, ["still"])
  })
  test(`${fps} fps: holding W makes him run`, () => assert.equal(walk(() => 1.9, 1.5, fps).seen.at(-1), "run"))
  test(`${fps} fps: in between he raises his feelers`, () => assert.deepEqual(walk(() => 0.9, 3, fps).seen, ["still", "alert"]))
  test(`${fps} fps: he settles after two calm seconds, not before`, () => {
    const {rules, meter} = walk(() => 1.9, 1.5, fps)
    walk(() => 0, 1.6, fps, rules, meter)
    assert.equal(rules.mood, "run")
    walk(() => 0, 1.2, fps, rules, meter)
    assert.equal(rules.mood, "still")
  })
}
test("a tracking jump is not walking", () => {
  const m = new SpeedMeter()
  m.step(0.05, 0, 0)
  assert.equal(m.step(0.05, 0, -140), 0)
})
test("he never runs closer to you, from any side", () => {
  const places = [[0, -35], [22, -35], [42, -33], [-14, -36], [-44, -33], [44, -10]].map(([x, z]) => ({x, z: z - 235}))
  for (let x = -120; x <= 120; x += 20)
    for (let z = -170; z <= 0; z += 20) {
      let me = {x: 0, z: -240}
      for (let i = 0; i < 6; i++) {
        const next = escapeSpot(me, {x, z}, places)
        if (!next) break
        assert.ok(Math.hypot(next.x - x, next.z - z) > Math.hypot(me.x - x, me.z - z))
        me = next
      }
      assert.notDeepEqual(me, {x: 0, z: -240})
    }
})
test("a tool counts only after it was lifted, then brought down", () => {
  const w = new LowerWatcher()
  assert.equal(w.step(0, 0, 7), "none")
  assert.equal(w.step(20, 0, 7), "none")
  assert.equal(w.step(1, 3, 7), "hit")
  assert.equal(w.step(1, 3, 7), "none")
  w.step(20, 0, 7)
  assert.equal(w.step(1, 9, 7), "miss")
})
test("carrying a tool over to him is not a miss", () => {
  for (const reach of [TOOL_RULES.sandalReach, TOOL_RULES.cupReach]) {
    const w = new LowerWatcher()
    // From the hand, high up and far away, down to the table, along it, then lifted over him and lowered.
    for (const [height, offset] of [[50, 60], [20, 40], [1, 25], [0, 20], [1, 12]]) assert.equal(w.step(height, offset, reach), "none")
    w.step(20, 2, reach)
    assert.equal(w.step(1, 2, reach), "hit")
  }
})
test("spray needs range and aim", () => {
  assert.equal(sprayCheck(120, 5), "hit")
  assert.equal(sprayCheck(TOOL_RULES.sprayRange + 1, 5), "too far")
  assert.equal(sprayCheck(120, 60), "look at him")
})

// ---- The place and the brave steps ----
// Lens Studio imports have no file ending, Node wants one.
registerHooks({resolve: (what, context, next) => next(/^\.\/\w+$/.test(what) ? what + ".ts" : what, context)})
const {AREAS, freshSpot, mayGo, placeKind, runPlaces, towardsUser, TOWARDS_YOU} = await import("../Assets/Scripts/Rules/PlaceRules.ts")
const {CALM, CRUMBS, CalmRules, FLIGHT, checkCrumb, cousinSpots, fleeLight, flightSpot, nextSize, SIZES, startSpot} = await import("../Assets/Scripts/Rules/StepRules.ts")
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

test("floor, table, wall and slopes", () => {
  assert.equal(placeKind(1, 165), "floor")
  assert.equal(placeKind(1, 144), "table")
  assert.equal(placeKind(1, 75), "table")
  assert.equal(placeKind(0.02, 10), "wall")
  assert.equal(placeKind(0.6, 90), null)
  assert.equal(placeKind(-1, -60), null)
})

for (const fps of [12, 20, 60]) {
  test(`${fps} fps: staying calm takes 20 still seconds, and moving only pauses it`, () => {
    const c = new CalmRules()
    let full = false
    for (let t = 0; t < 10; t += 1 / fps) full = c.step(1 / fps, 0.05)
    const half = c.part
    for (let t = 0; t < 5; t += 1 / fps) full = c.step(1 / fps, 0.8)
    assert.equal(full, false)
    assert.equal(c.part, half)
    for (let t = 0; t < CALM.seconds / 2 + 0.2; t += 1 / fps) full = c.step(1 / fps, 0.05)
    assert.equal(full, true)
  })

  for (const [kind, area] of Object.entries(AREAS)) {
    test(`${fps} fps, ${kind}: a light held behind him sends him home, never at you`, () => {
      for (const user of [{x: 0, z: 90}, {x: 60, z: 70}, {x: -60, z: 70}]) {
        // The house stands on the side away from you, and he starts on the other one.
        const side = user.x > 12 ? -1 : 1
        const home = {x: side * area.x * 0.62, z: -area.z * 0.25}
        for (const start of [startSpot("light", kind, area, side), ...cousinSpots(kind, area, side), {x: side * 0.8 * area.x, z: 0.8 * area.z}]) {
          let me = start
          let done = false
          for (let t = 0; t < 25 && !done; t += 1 / fps) {
            // The player keeps the light 10 cm behind him, seen from his house.
            const d = gap(me, home) || 1
            const light = {x: me.x + ((me.x - home.x) / d) * 10, z: me.z + ((me.z - home.z) / d) * 10}
            const s = fleeLight(me, light, user, home, area, 1 / fps)
            if (s.moved) assert.ok(towardsUser(me, s.at, user) <= TOWARDS_YOU + 0.05, "heads for you " + towardsUser(me, s.at, user))
            me = s.at
            done = s.home
          }
          assert.ok(done, `not home from ${start.x},${start.z} with you at ${user.x},${user.z}`)
        }
      }
    })
  }
}

for (const [kind, area] of Object.entries(AREAS)) {
  test(`${kind}: he never flies nearer to you, and always finds room`, () => {
    for (const ux of [-70, -30, 0, 30, 70]) {
      const user = {x: ux, z: 90}
      let me = {x: 0, z: -area.z * 0.2}
      const start = gap(me, user)
      const hop = Math.min(FLIGHT.metres * 100, area.x)
      for (let i = 0; i < 6; i++) {
        let to = null
        for (const side of [1, -1]) for (const h of [hop, hop * 0.5]) to = to ?? flightSpot(me, user, area, side, h)
        assert.ok(to, "no room at flight " + i)
        me = to
        assert.ok(gap(me, user) >= start - 3)
      }
    }
  })
}

for (const [kind, area] of Object.entries(AREAS)) {
  test(`${kind}: his cousins come out behind him, inside the lines, not in his house and not in a heap`, () => {
    for (const user of [{x: 0, z: 90}, {x: 12, z: 90}, {x: 60, z: 70}, {x: -60, z: 70}]) {
      const side = user.x > 12 ? -1 : 1
      const home = {x: side * area.x * 0.62, z: -area.z * 0.25}
      const all = [startSpot("light", kind, area, side), ...cousinSpots(kind, area, side)]
      all.forEach((c, i) => {
        assert.ok(gap(c, user) >= gap(all[0], user) - 1, "cousin " + i + " is nearer to you")
        assert.ok(Math.abs(c.x) < area.x - 2 && Math.abs(c.z) < area.z - 2, "outside the lines")
        assert.ok(gap(c, home) > 12, "already home")
        // Roachy stands at the end away from the house.
        if (i > 0) assert.ok(c.x * side > -area.x * 0.5, "hidden behind Roachy")
        all.slice(0, i).forEach((o) => assert.ok(gap(c, o) > 7, "on top of each other"))
      })
    }
  })
}

test("crumbs: near him, on the way home, not on your side", () => {
  const area = AREAS.table
  const user = {x: 0, z: 90}
  const me = {x: -16, z: 7}
  assert.equal(checkCrumb(me, {x: -5, z: 4}, user, area), "good")
  assert.equal(checkCrumb(me, {x: 20, z: 0}, user, area), "too far")
  assert.equal(checkCrumb(me, {x: -14, z: 7}, user, area), "too close")
  assert.equal(checkCrumb(me, {x: -14, z: 16}, user, area), "towards you")
  assert.equal(checkCrumb(me, {x: -40, z: 0}, user, area), "off the edge")
  assert.equal(CRUMBS.needed, 3)
})
test("backing away quickly does not scare him", () => {
  const meter = new SpeedMeter()
  const rules = new NerveRules()
  let z = 0
  for (let t = 0; t < 1.5; t += 1 / 30) {
    z += 150 / 30
    rules.step(1 / 30, meter.step(1 / 30, 0, z, {x: 0, z: -80}))
  }
  assert.notEqual(rules.mood, "run")
})
test("for standing still, backing away counts in full", () => {
  const meter = new SpeedMeter()
  let z = 0
  for (let t = 0; t < 1; t += 1 / 30) meter.step(1 / 30, 0, (z += 50 / 30))
  assert.ok(meter.speed > CALM.stillBelow && Math.abs(meter.speed - 0.5) < 0.05)
})
test("scary makes him smaller, easy brings him back, never past the ends", () => {
  assert.equal(nextSize(0, "scary"), 1)
  assert.equal(nextSize(1, "okay"), 1)
  assert.equal(nextSize(1, "easy"), 0)
  assert.equal(nextSize(0, "easy"), 0)
  assert.equal(nextSize(SIZES.length - 1, "scary"), SIZES.length - 1)
  assert.equal(SIZES[0], 1)
})
test("a frightened swarm never runs to one heap", () => {
  const user = {x: 0, z: 90}
  const places = [[0, -14], [13, -14], [22, -14], [-9, -14], [-22, -14], [22, -5]].map(([x, z]) => ({x, z}))
  const taken = []
  for (const me of [{x: -14, z: 6}, {x: -3, z: 2}, {x: -8, z: -6}]) {
    const to = escapeSpot(me, user, places, taken)
    assert.ok(to && taken.every((t) => gap(t, to) > 6))
    taken.push(to)
  }
})

/** The nearest a straight walk from a to b ever comes to you. */
function nearest(a, b, user) {
  let best = Infinity
  for (let i = 0; i <= 50; i++) best = Math.min(best, gap({x: a.x + ((b.x - a.x) * i) / 50, z: a.z + ((b.z - a.z) * i) / 50}, user))
  return best
}
for (const [kind, area] of Object.entries(AREAS)) {
  test(`${kind}: a run never brings him nearer on the way, even when you stand beside, behind or over him`, () => {
    let runs = 0
    for (let ux = -80; ux <= 80; ux += 10)
      for (let uz = -60; uz <= 100; uz += 10)
        for (let mx = -0.9; mx <= 0.91; mx += 0.3)
          for (let mz = -0.9; mz <= 0.91; mz += 0.3) {
            const me = {x: mx * area.x, z: mz * area.z}
            const eyes = {x: ux, z: uz}
            // On a wall you look at it from the front, and your body is below.
            const you = kind === "wall" ? [eyes, {x: ux, z: Math.max(uz, 0) + 90}] : [eyes]
            const to = escapeSpot(me, you, runPlaces(me, area))
            if (!to) continue
            runs++
            assert.ok(Math.abs(to.x) <= area.x && Math.abs(to.z) <= area.z, "outside the lines")
            for (const u of you) assert.ok(nearest(me, to, u) >= gap(me, u) - 0.01, `nearer on the way: ${JSON.stringify({me, u, to})}`)
          }
    assert.ok(runs > 5000, "he almost never finds a way out: " + runs)
  })
  test(`${kind}: from where the steps put him he can always run, wherever you stand in front`, () => {
    for (const ux of [-70, -30, 0, 30, 70])
      for (const me of [{x: 0, z: -area.z * 0.2}, startSpot("crumbs", kind, area, 1), startSpot("light", kind, area, 1)]) {
        const eyes = {x: ux, z: kind === "wall" ? -10 : 70}
        assert.ok(escapeSpot(me, kind === "wall" ? [eyes, {x: ux, z: 90}] : [eyes], runPlaces(me, area)), JSON.stringify({me, eyes}))
      }
  })
  test(`${kind}: the next one never comes out nearer to you than the last one was`, () => {
    for (const user of [{x: 0, z: 90}, {x: 5, z: 35}, {x: -50, z: 10}, {x: 0, z: -45}, {x: 45, z: -20}])
      for (let turn = 0; turn < 3; turn++) {
        const last = {x: 0, z: -area.z * 0.2}
        const s = freshSpot(turn, last, user, area)
        assert.ok(Math.abs(s.x) < area.x - 2 && Math.abs(s.z) < area.z - 2)
        assert.ok(gap(s, user) >= gap(last, user) - 0.01, JSON.stringify({user, s}))
      }
  })
}
test("he only walks to his door when you are not in the way", () => {
  const door = {x: 17, z: -4}
  assert.ok(mayGo({x: -8, z: 3}, door, {x: 0, z: 90}))
  assert.ok(!mayGo({x: -8, z: 3}, door, {x: 40, z: -10}))
})
