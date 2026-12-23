import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {play, waitFor} from "./Player"

@component
export class SprayHit extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      await p.toTutorial()
      await p.press("Pick spray")
      expect(p.roachBody().up.y, "he stands on his feet first").toBeGreaterThan(0.8)
      const spray = p.press("Held spray")
      await waitFor(() => p.flying("puff") > 1, 5000, "mist from the bottle")
      await spray
      await p.expectOnHisBack()
      await p.expectCheer("Got him! Well done!")
    })
  }
}
