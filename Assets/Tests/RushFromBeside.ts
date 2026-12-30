import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {nextFrame, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {play} from "./Player"

/** You rush at him from the side of the table. No step of his run may bring him nearer to where you were. */
@component
export class RushFromBeside extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      await p.begin(3)
      const y = p.head.getWorldPosition().y
      const him = p.at("RealCockroach")
      // One step beside him, on the side away from his house, and a little behind him.
      const side = -p.lens.place.side
      let x = him.x + side * 230
      const stand = () => p.head.setWorldPosition(new vec3(x, y, him.z - 12))
      stand()
      await sleep(1500)
      const start = p.roach()
      let from: {x: number; z: number} | null = null
      let last = 0
      let ran = 0
      for (let t = 0; t < 4; t += getDeltaTime()) {
        if (Math.abs(x - him.x) > 35) x -= side * Math.min(20, 190 * getDeltaTime())
        stand()
        await nextFrame()
        const s = p.roach()
        if (!from) {
          if (s.distance(start) < 0.5) continue
          from = {x: p.lens.user.x, z: p.lens.user.z}
          last = Math.hypot(start.x - from.x, start.z - from.z)
        }
        const now = Math.hypot(s.x - from.x, s.z - from.z)
        expect(now, "never nearer on the way").toBeGreaterThan(last - 0.5)
        last = Math.max(last, now)
        ran = s.distance(start)
      }
      expect(ran, "he ran").toBeGreaterThan(5)
    })
  }
}
