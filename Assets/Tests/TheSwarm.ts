import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {play, waitFor} from "./Player"

@component
export class TheSwarm extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      await p.begin(6)
      expect(p.shown("Cousin3"), "his cousins are announced first").toBe(false)
      await waitFor(() => p.says().indexOf("Shine the light") === 0, 12000, "all cousins are out")
      expect(p.shown("Cousin3"), "his cousins are here").toBe(true)
      for (const n of ["Cousin1", "Cousin2", "Cousin3"]) expect(p.distance(n), n + " is not nearer than he is").toBeGreaterThan(p.distance() - 1)
      const him = p.at("RoachyGuide")
      const names = ["RealCockroach", "Cousin1", "Cousin2", "Cousin3"]
      const home = p.lens.place.home
      p.point(() => {
        // The light stays behind the first one who is still out, seen from his house.
        for (const n of names) {
          if (!p.shown(n)) continue
          const me = p.roach(n)
          const l = Math.max(1, Math.hypot(me.x - home.x, me.z - home.z))
          if (l < 9) continue
          return new vec3(me.x + ((me.x - home.x) / l) * 10, 0, me.z + ((me.z - home.z) / l) * 10)
        }
        return null
      })
      const away = names.map((n) => p.distance(n))
      let nearest = 0
      const won = () => {
        names.forEach((n, i) => (nearest = p.shown(n) ? Math.max(nearest, away[i] - p.distance(n)) : nearest))
        return p.says() === "All home! You're so brave!"
      }
      await waitFor(won, 45000, "all home")
      expect(nearest, "nobody came towards you").toBeLessThan(12)
      expect(p.at("RoachyGuide").distance(him), "Roachy stayed with you").toBeLessThan(40)
      await p.badge(6)
    })
  }
}
