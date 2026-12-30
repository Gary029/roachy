import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {DefaultScenarioManager} from "Leaf.lspkg/Scenarios/scenario/manager/DefaultLeafScenarioManager"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import {IntroHello} from "./IntroHello"
import {RealSurface} from "./RealSurface"
import {PretendTable} from "./PretendTable"
import {FactsThenWalkUp} from "./FactsThenWalkUp"
import {StayCalm} from "./StayCalm"
import {CrumbTrail} from "./CrumbTrail"
import {LightsOut} from "./LightsOut"
import {SandalHit} from "./SandalHit"
import {SandalDying} from "./SandalDying"
import {SprayHit} from "./SprayHit"
import {CupTrap} from "./CupTrap"
import {OnTheWall} from "./OnTheWall"
import {FreePlay} from "./FreePlay"
import {HeCanFly} from "./HeCanFly"
import {TheSwarm} from "./TheSwarm"
import {StopHidesAll} from "./StopHidesAll"
import {HowItFelt} from "./HowItFelt"
import {RushTheSwarm} from "./RushTheSwarm"
import {RushFromBeside} from "./RushFromBeside"
import {SixStars} from "./SixStars"

// One LEAF scenario per done criterion of devpost/design-brief.md, one per brave step, picking a place, and Stop.
// The RoachyTests object is off in the shipped Lens. Turn it on to run all of them.

@component
export class RoachyTests extends BaseScriptComponent {
  @scenariosIndex
  static scenarios: ScenarioMetadata[] = [
    {id: "1_intro_hello", typename: IntroHello.getTypeName()},
    {id: "place_real_surface", typename: RealSurface.getTypeName()},
    {id: "place_pretend_table", typename: PretendTable.getTypeName()},
    {id: "2_facts_then_walk_up", typename: FactsThenWalkUp.getTypeName()},
    {id: "step1_stay_calm", typename: StayCalm.getTypeName()},
    {id: "step2_crumb_trail_wall", typename: CrumbTrail.getTypeName()},
    {id: "step3_lights_out_floor", typename: LightsOut.getTypeName()},
    {id: "3_sandal_cheer", typename: SandalHit.getTypeName()},
    {id: "3_sandal_dying", typename: SandalDying.getTypeName()},
    {id: "4_spray_hit", typename: SprayHit.getTypeName()},
    {id: "5_cup_trap", typename: CupTrap.getTypeName()},
    {id: "step4_sandal_wall", typename: OnTheWall.getTypeName()},
    {id: "step4_free_play", typename: FreePlay.getTypeName()},
    {id: "step5_he_can_fly_floor", typename: HeCanFly.getTypeName()},
    {id: "step6_the_swarm", typename: TheSwarm.getTypeName()},
    {id: "stop_hides_all", typename: StopHidesAll.getTypeName()},
    {id: "how_it_felt", typename: HowItFelt.getTypeName()},
    {id: "rush_the_swarm", typename: RushTheSwarm.getTypeName()},
    {id: "rush_from_beside", typename: RushFromBeside.getTypeName()},
    {id: "six_stars", typename: SixStars.getTypeName()}
  ]

  @input
  @hint("Runs every scenario one after the other when the Lens starts, without the LEAF panel")
  runAll: boolean = true

  @input
  @hint("Only runs scenarios with one of these words in their name. Empty runs all of them")
  only: string = ""

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => {
      if (this.runAll) this.runEverything()
    })
  }

  private async runEverything(): Promise<void> {
    const manager = DefaultScenarioManager.getInstance()
    const words = this.only.split(" ")
    // The frame rate goes next to every result: under about 8 the computer is too busy for a fair test.
    let frames = 0
    this.createEvent("UpdateEvent").bind(() => frames++)
    for (const s of RoachyTests.scenarios.filter((x) => words.some((w) => x.id.indexOf(w) >= 0))) {
      const from = Date.now()
      frames = 0
      const speed = () => " | " + Math.round((frames * 1000) / Math.max(1, Date.now() - from)) + " fps"
      try {
        await manager.startScenario(s.id)
        print("ROACHY-TEST PASS " + s.id + speed())
      } catch (e) {
        print("ROACHY-TEST FAIL " + s.id + speed() + " | " + e)
      }
    }
    print("ROACHY-TEST END")
  }
}
