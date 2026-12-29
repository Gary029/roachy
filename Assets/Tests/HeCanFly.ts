import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {play, waitFor} from "./Player"

@component
export class HeCanFly extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      await p.begin(5, "floor")
      const start = p.distance()
      let high = 0
      let near = start
      const won = () => {
        high = Math.max(high, p.roach().y)
        near = Math.min(near, p.distance())
        return p.says() === "Three flights, and you stayed!"
      }
      await waitFor(won, 40000, "three calm flights")
      expect(high, "he really flew").toBeGreaterThan(8)
      expect(near, "never at you").toBeGreaterThan(start - 8)
      await p.badge(5)
    })
  }
}
