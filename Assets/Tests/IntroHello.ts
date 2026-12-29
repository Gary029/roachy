import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {play, waitFor} from "./Player"

@component
export class IntroHello extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      await p.startOver()
      expect(p.says().indexOf("Hi! I'm Roachy"), "Roachy says hello").toBe(0)
      const lines: string[] = []
      for (let i = 0; i < 2; i++) {
        const line = p.says()
        await p.press("Next")
        await waitFor(() => p.says() !== line && p.says() !== "", 3000, "the next line")
        lines.push(p.says())
      }
      expect(lines.join(" ").indexOf("not treatment") > 0, "he says it is not treatment").toBe(true)
      expect(lines.join(" ").indexOf("doctor or therapist") > 0, "and who should ask first").toBe(true)
      expect(p.shown("RoachyGuide"), "Roachy is there").toBe(true)
      expect(p.shown("RealCockroach"), "no cockroach yet").toBe(false)
    })
  }
}
