import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {play, waitFor} from "./Player"

@component
export class OnTheWall extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      await p.toTutorial("wall")
      await p.press("Pick sandal")
      await waitFor(() => p.shown("Held sandal"), 2000, "the sandal in the hand")
      const down = p.lower("Held sandal")
      await p.expectCheer("You did it!")
      await down
    })
  }
}
