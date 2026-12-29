import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {nextFrame} from "Leaf.lspkg/Utils/common/Utils"
import {play, waitFor} from "./Player"

@component
export class CupTrap extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      await p.toTutorial()
      await p.press("Pick cup")
      await waitFor(() => p.shown("Held cup"), 2000, "the cup in the hand")
      const look = p.object("Held cup").children.filter((c) => c.name === "Look")[0].getTransform()
      const mouthUp = look.up.y
      const down = p.lower("Held cup")
      await waitFor(() => p.says() === "Trapped! You're so brave!", 8000, "the cheer")
      // Checked first: the ring is gone after 0.7 s, which is only a few frames on a busy computer.
      await p.expectCheer("Trapped! You're so brave!")
      expect(look.up.y * mouthUp, "the cup turned upside down").toBeLessThan(0)
      expect(p.at("Held cup").y, "the cup stands on the table").toBeCloseTo(-75, 0)
      const a = p.at("Held cup")
      for (let i = 0; i < 10; i++) {
        await nextFrame()
        const b = p.at("RealCockroach")
        expect(Math.hypot(a.x - b.x, a.z - b.z), "he stays under the cup").toBeLessThan(3)
      }
      expect(p.roachBody().up.y, "he is alive").toBeGreaterThan(0.8)
      await down
      // The kind way is enough for the star.
      await p.badge(4)
    })
  }
}
