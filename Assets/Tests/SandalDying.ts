import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {play, waitFor} from "./Player"

@component
export class SandalDying extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      await p.toTutorial()
      await p.press("Pick sandal")
      await waitFor(() => p.shown("Held sandal"), 2000, "the sandal in the hand")
      expect(p.roachBody().up.y, "he stands on his feet first").toBeGreaterThan(0.8)
      const down = p.lower("Held sandal")
      await p.expectOnHisBack()
      await down
    })
  }
}
