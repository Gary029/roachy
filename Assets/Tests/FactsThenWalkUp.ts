import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {play, waitFor} from "./Player"

@component
export class FactsThenWalkUp extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      await p.startOver()
      const roachyBefore = p.at("RoachyGuide")
      const lines = await p.skipToCockroach()
      expect(lines.filter((l) => l.indexOf("germs") >= 0).length, "a germ fact").toBeGreaterThan(0)
      expect(lines[3], "Roachy leads you").toBe("There he is. Come with me. Slowly.")
      const roach = p.at("RealCockroach")
      const start = p.distance()
      await p.walk(-50, 0.4)
      expect(p.at("RealCockroach").distance(roach), "he stays still when you are slow").toBeLessThan(0.5)
      expect(p.distance(), "you came closer").toBeLessThan(start - 45)
      expect(p.at("RoachyGuide").distance(roachyBefore), "Roachy walked ahead").toBeGreaterThan(8)
      await p.walk(-150, 1.9)
      await waitFor(() => p.at("RealCockroach").distance(roach) > 15, 3000, "he runs when you rush")
      expect(p.at("RealCockroach").z, "he runs to the far side").toBeLessThan(roach.z - 10)
      expect(p.says(), "Roachy calms you").toBe("Slowly. He's more scared than you are.")
    })
  }
}
