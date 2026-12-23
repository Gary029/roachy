import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {play, waitFor} from "./Player"

@component
export class CrumbTrail extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      await p.begin(2, "wall")
      const pad = p.lens.pad
      pad.onPress(new vec3(p.roach().x + 60, 0, 0))
      await waitFor(() => p.says() !== "Pinch near him to drop a crumb. Lead him home.", 2000, "an answer to a bad spot")
      for (let i = 0; i < 9 && p.says() !== "Home! He trusted you."; i++) {
        const me = p.roach()
        const home = p.lens.place.home
        const l = Math.max(1, Math.hypot(home.x - me.x, home.z - me.z))
        const far = Math.min(14, Math.max(6, l - 2))
        pad.onPress(new vec3(me.x + ((home.x - me.x) / l) * far, 0, me.z + ((home.z - me.z) / l) * far))
        await sleep(3200)
      }
      await waitFor(() => p.says() === "Home! He trusted you.", 9000, "he is home")
      await p.badge(2)
    })
  }
}
