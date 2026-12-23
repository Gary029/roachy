import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {play, waitFor} from "./Player"

@component
export class PretendTable extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      await p.startOver()
      await p.press("Next")
      p.head.setWorldRotation(quat.angleAxis(Math.PI / 2, vec3.right()))
      await waitFor(() => p.shown("PretendBody"), 15000, "the offer of a pretend table")
      await p.press("Pretend")
      await waitFor(() => p.shown("LadderBody") && p.shown("PretendTable"), 5000, "the table and the brave steps")
    })
  }
}
