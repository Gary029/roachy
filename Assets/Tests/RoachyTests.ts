import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {DefaultScenarioManager} from "Leaf.lspkg/Scenarios/scenario/manager/DefaultLeafScenarioManager"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import {IntroHello} from "./IntroHello"
import {FactsThenWalkUp} from "./FactsThenWalkUp"
import {SandalHit} from "./SandalHit"
import {SandalDying} from "./SandalDying"
import {SprayHit} from "./SprayHit"
import {CupTrap} from "./CupTrap"
import {StopHidesAll} from "./StopHidesAll"

// One LEAF scenario per done criterion of devpost/design-brief.md, plus Stop.
// The RoachyTests object is off in the shipped Lens. Turn it on to run all of them.

@component
export class RoachyTests extends BaseScriptComponent {
  @scenariosIndex
  static scenarios: ScenarioMetadata[] = [
    {id: "1_intro_hello", typename: IntroHello.getTypeName()},
    {id: "2_facts_then_walk_up", typename: FactsThenWalkUp.getTypeName()},
    {id: "3_sandal_cheer", typename: SandalHit.getTypeName()},
    {id: "3_sandal_dying", typename: SandalDying.getTypeName()},
    {id: "4_spray_hit", typename: SprayHit.getTypeName()},
    {id: "5_cup_trap", typename: CupTrap.getTypeName()},
    {id: "stop_hides_all", typename: StopHidesAll.getTypeName()}
  ]

  @input
  @hint("Runs every scenario one after the other when the Lens starts, without the LEAF panel")
  runAll: boolean = true

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => {
      if (this.runAll) this.runEverything()
    })
  }

  private async runEverything(): Promise<void> {
    const manager = DefaultScenarioManager.getInstance()
    for (const s of RoachyTests.scenarios) {
      try {
        await manager.startScenario(s.id)
        print("ROACHY-TEST PASS " + s.id)
      } catch (e) {
        print("ROACHY-TEST FAIL " + s.id + " | " + e)
      }
    }
    print("ROACHY-TEST END")
  }
}
