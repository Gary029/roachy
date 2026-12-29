import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {play, waitFor} from "./Player"

/** The sixth star brings an ending with your own number in it. */
@component
export class SixStars extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      p.lens.almostDone(1)
      await p.begin(1)
      await p.expectCheer("You stayed so calm!", 90000)
      await p.answer("easy")
      await waitFor(() => p.says().indexOf("Six stars!") === 0, 8000, "the ending")
      expect(p.flying("star"), "stars fly").toBeGreaterThan(5)
      await waitFor(() => /Your closest: \d+ cm/.test(p.says()), 8000, "your own number")
      await waitFor(() => p.shown("LadderBody"), 9000, "back at the brave steps")
      for (let i = 1; i <= 6; i++) expect(p.shown("Badge " + i), "badge " + i).toBe(true)
    })
  }
}
