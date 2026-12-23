import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {play} from "./Player"

@component
export class IntroHello extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      await p.startOver()
      expect(p.says().indexOf("Hi! I'm Roachy"), "Roachy says hello").toBe(0)
      expect(p.shown("RoachyGuide"), "Roachy is there").toBe(true)
      expect(p.shown("PracticeTable"), "the table is there").toBe(true)
      expect(p.shown("RealCockroach"), "no cockroach yet").toBe(false)
    })
  }
}
