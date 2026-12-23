import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {play, waitFor} from "./Player"

@component
export class FactsThenWalkUp extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      await p.choose("table")
      await p.press("Step 4")
      const lines: string[] = []
      for (let i = 0; i < 3; i++) {
        lines.push(p.says())
        await p.press("Next")
      }
      expect(lines.filter((l) => l.indexOf("germs") >= 0).length, "a germ fact").toBeGreaterThan(0)
      await waitFor(() => p.shown("RealCockroach"), 3000, "the cockroach")
      expect(p.says(), "Roachy leads you").toBe("There he is. Come closer. Slowly.")
      const roach = p.at("RealCockroach")
      const start = p.distance()
      await p.walk(-40, 0.4)
      expect(p.at("RealCockroach").distance(roach), "he stays still when you are slow").toBeLessThan(0.5)
      expect(p.distance(), "you came closer").toBeLessThan(start - 35)
      await p.walk(-125, 1.9)
      await waitFor(() => p.at("RealCockroach").distance(roach) > 8, 3000, "he runs when you rush")
      expect(p.at("RealCockroach").z, "he runs away from you").toBeLessThan(roach.z - 4)
      expect(p.says(), "Roachy calms you").toBe("Slowly. He's more scared than you are.")
      await waitFor(() => p.says().indexOf("sandal") > 0 || p.says().indexOf("Come closer") > 0, 7000, "what to do comes back")
    })
  }
}
