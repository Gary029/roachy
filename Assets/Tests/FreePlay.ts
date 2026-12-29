import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {play, waitFor} from "./Player"

@component
export class FreePlay extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      p.lens.learnTools()
      await p.choose("table")
      await p.press("Step 4")
      await p.showHim()
      await p.walk(-95, 0.45)
      await waitFor(() => p.shown("ToolButtons"), 8000, "no lesson, just the tools")
      await p.press("Pick cup")
      for (let i = 1; i <= 3; i++) {
        await waitFor(() => p.shown("Held cup") && !p.lens.toolsBusy, 6000, "the cup is still in your hand")
        const before = p.lens.catches
        const down = p.lower("Held cup")
        await waitFor(() => p.lens.catches > before, 9000, "catch " + i)
        await down
      }
      await p.badge(4)
    })
  }
}
