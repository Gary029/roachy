import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {play, waitFor} from "./Player"

@component
export class RealSurface extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      // The room of the preview, seen from where its real camera starts.
      await p.startOver()
      await p.press("Next")
      const from = p.head.getWorldPosition()
      let t = 0
      const straight = () => {
        // A small sway, like a real head: the depth of the room needs it.
        t += getDeltaTime()
        p.head.setWorldPosition(new vec3(Math.sin(t) * 3, 0, 0))
        p.head.setWorldRotation(quat.quatIdentity())
        return p.shown("HereBody")
      }
      await waitFor(straight, 20000, "a real surface")
      expect(p.shown("CursorLook"), "the cursor lies on it").toBe(true)
      await sleep(300)
      const at = p.at("PlaceCursor")
      await p.press("Here")
      await waitFor(() => p.shown("LadderBody"), 5000, "the brave steps")
      expect(p.at("Place").distance(at), "the play area is where the cursor was").toBeLessThan(12)
      p.head.setWorldPosition(from)
    })
  }
}
