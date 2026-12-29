import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {play, waitFor} from "./Player"

/** Walking is the control in the torch steps too: rush, and all four run away from you. */
@component
export class RushTheSwarm extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      await p.begin(6)
      await waitFor(() => p.says().indexOf("Shine the light") === 0, 12000, "all cousins are out")
      await sleep(1200)
      const names = ["RealCockroach", "Cousin1", "Cousin2", "Cousin3"]
      const before = names.map((n) => p.roach(n))
      // From one and a half metres further back, so there is room to rush.
      p.stand(-10)
      await sleep(1500)
      await p.walk(-175, 1.9)
      const user = p.lens.user
      const from = before.map((s) => Math.hypot(s.x - user.x, s.z - user.z))
      await sleep(1500)
      const moved = names.map((n, i) => {
        const s = p.roach(n)
        // Seen from where you stand now, nobody may be nearer than his old spot was.
        if (p.shown(n)) expect(Math.hypot(s.x - user.x, s.z - user.z), n + " runs away, never nearer").toBeGreaterThan(from[i] - 1)
        return s.distance(before[i]) > 5
      })
      expect(moved.filter((m) => m).length, "most of them ran").toBeGreaterThan(1)
    })
  }
}
