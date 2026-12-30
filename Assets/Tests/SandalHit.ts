import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {play, waitFor} from "./Player"

@component
export class SandalHit extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      await p.toTutorial()
      await p.press("Pick sandal")
      await waitFor(() => p.shown("Held sandal"), 2000, "the sandal in the hand")
      const down = p.lower("Held sandal")
      await p.expectCheer("You did it!")
      await down
      await waitFor(() => p.says() === "Now the kind way. Here he comes. Pick the cup.", 6000, "then the kind way")
    })
  }
}
