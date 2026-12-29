import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {play, waitFor} from "./Player"

/** He starts at three quarters. "Scary" makes him smaller, "Easy" bigger, and Roachy always says which. */
@component
export class HowItFelt extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      await p.begin(1)
      expect(p.lens.size, "three quarters at first").toBe(0.75)
      const full = p.object("RealCockroach").getTransform().getLocalScale().x
      await p.expectCheer("You stayed so calm!", 90000)
      await p.answer("scary")
      await waitFor(() => p.says().indexOf("Thanks for telling me") === 0, 3000, "a kind answer")
      await waitFor(() => p.shown("LadderBody"), 8000, "back at the brave steps")
      await p.press("Step 1")
      await p.showHim()
      await waitFor(() => p.object("RealCockroach").getTransform().getLocalScale().x > full * 0.7, 4000, "he is out")
      expect(p.object("RealCockroach").getTransform().getLocalScale().x, "and smaller than before").toBeLessThan(full * 0.8)
      // Every round asks for a few slow steps, so he comes a little closer than before.
      await p.walk(-112, 0.45)
      await p.expectCheer("You stayed so calm!", 90000)
      await p.answer("easy")
      await waitFor(() => p.says().indexOf("Great! Next time he's a bit bigger") === 0, 3000, "he says that he grows")
      await waitFor(() => p.shown("LadderBody"), 8000, "back at the brave steps")
      await p.press("Step 1")
      await p.showHim()
      expect(p.lens.size, "three quarters again").toBe(0.75)
    })
  }
}
