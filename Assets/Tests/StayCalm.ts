import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {nextFrame} from "Leaf.lspkg/Utils/common/Utils"
import {play, waitFor} from "./Player"

@component
export class StayCalm extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      await p.begin(1)
      await waitFor(() => p.lens.progress.done >= 3, 14000, "the circle fills while you stand still")
      const before = p.lens.progress.done
      let z = p.head.getWorldPosition().z
      for (let t = 0; t < 5; t += getDeltaTime()) {
        await nextFrame()
        z += 45 * getDeltaTime()
        p.stand(z)
      }
      expect(p.lens.progress.done - before, "backing away slowly pauses the circle too").toBeLessThan(2)
      expect(p.lens.progress.done, "and takes nothing away").toBeGreaterThan(before - 1)
      const watched = p.lens.progress.done
      await p.lookAway(4)
      expect(p.lens.progress.done - watched, "looking away pauses the circle").toBeLessThan(2)
      await p.expectCheer("You stayed so calm!", 30000)
      await p.badge(1)
    })
  }
}
