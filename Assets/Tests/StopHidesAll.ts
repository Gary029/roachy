import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {play, waitFor} from "./Player"

@component
export class StopHidesAll extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      await p.toTutorial()
      await p.press("Pick spray")
      const things = ["PracticeTable", "RealCockroach", "RoachyGuide", "ToolButtons", "BubbleBody", "Held spray", "StopBody"]
      for (const name of things) expect(p.shown(name), name + " shows before Stop").toBe(true)
      await p.press("Stop")
      const pressed = getTime()
      await waitFor(() => things.every((name) => !p.shown(name)), 1000, "everything is hidden within 1 second")
      print("ROACHY-TEST hidden after " + (getTime() - pressed).toFixed(2) + " s")
      expect(p.flying("star") + p.flying("puff"), "no effects left").toBe(0)
    })
  }
}
