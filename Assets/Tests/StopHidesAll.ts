import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {play, waitFor} from "./Player"

@component
export class StopHidesAll extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      await p.toTutorial()
      await p.press("Pick spray")
      const things = ["Edge", "RealCockroach", "RoachyGuide", "ToolButtons", "BubbleBody", "Held spray", "StopBody"]
      for (const name of things) expect(p.shown(name), name + " shows before Stop").toBe(true)
      await p.press("Stop")
      const pressed = getTime()
      await waitFor(() => things.every((name) => !p.shown(name)), 1000, "everything is hidden within 1 second")
      print("ROACHY-TEST hidden after " + (getTime() - pressed).toFixed(2) + " s")
      await waitFor(() => p.says().indexOf("That's okay.") === 0, 6000, "a kind word after Stop")
      expect(p.shown("RealCockroach") || p.shown("Edge") || p.shown("RoachyGuide"), "nothing else comes back").toBe(false)
      expect(p.says(), "Stop counts as too much").toBe("That's okay. Stopping is fine. He'll be smaller next time.")
      expect(p.flying("star") + p.flying("puff"), "no effects left").toBe(0)
    })
  }
}
