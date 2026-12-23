// Replays walking and tool moves through the Lens's own rule files. Run: node tests/rules.test.mjs
import {test} from "node:test"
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
test("spray needs range and aim", () => {
  assert.equal(sprayCheck(120, 5), "hit")
  assert.equal(sprayCheck(TOOL_RULES.sprayRange + 1, 5), "too far")
  assert.equal(sprayCheck(120, 60), "look at him")
})
