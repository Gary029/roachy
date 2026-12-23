import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {DEFAULT_EVENT_TIMEOUT_MS, findSceneObjectByName, nextFrame, sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {RoachyLens} from "../Scripts/RoachyLens"

export const TABLE_Y = -75

export const waitFor = (test: () => boolean, ms: number, what: string) => waitUntil(test, ms, () => what)

/** Drives the Lens the way a user would: buttons, holding a tool, and walking a stand-in head. */
export class Player {
  readonly finger = new DefaultLeafInteractor()
  readonly head = global.scene.createSceneObject("TestHead").getTransform()
  private readonly lens = findSceneObjectByName("RoachyLens")!.getComponent(RoachyLens.getTypeName()) as RoachyLens
  private readonly realHead = this.lens.camera

  constructor() {
    this.finger.eventTimeoutMs = DEFAULT_EVENT_TIMEOUT_MS
    this.stand(0)
    this.lens.camera = this.head.getSceneObject()
  }

  done(): void {
    this.lens.camera = this.realHead
    this.head.getSceneObject().destroy()
  }

  object(name: string): SceneObject {
    const o = findSceneObjectByName(name)
    if (!o) throw new Error("No object called " + name)
    return o
  }

  shown(name: string): boolean {
    return this.object(name).isEnabledInHierarchy
  }

  at(name: string): vec3 {
    return this.object(name).getTransform().getWorldPosition()
  }

  /** What Roachy says now, empty when his bubble is hidden. */
  says(): string {
    return this.shown("BubbleBody") ? (this.object("Words").getComponent("Component.Text") as Text).text : ""
  }

  /** How many stars, puffs or rings are flying. */
  flying(kind: string): number {
    return this.object("Effects").children.filter((c) => c.name.indexOf(kind) === 0 && c.enabled).length
  }

  roachBody(): Transform {
    return this.object("RealCockroach").children[0].getTransform()
  }

  distance(): number {
    const a = this.head.getWorldPosition()
    const b = this.at("RealCockroach")
    return Math.hypot(a.x - b.x, a.z - b.z)
  }

  stand(z: number): void {
    const eye = new vec3(0, 0, z)
    this.head.setWorldPosition(eye)
    this.head.setWorldRotation(quat.lookAt(eye.sub(new vec3(0, TABLE_Y, -240)).normalize(), vec3.up()))
  }

  async walk(toZ: number, metresPerSecond: number): Promise<void> {
    let z = this.head.getWorldPosition().z
    while (z > toZ) {
      await nextFrame()
      z = Math.max(toZ, z - metresPerSecond * 100 * getDeltaTime())
      this.stand(z)
    }
  }

  async press(name: string): Promise<void> {
    await waitFor(() => findInteractableByName(name, undefined, true) !== undefined, 8000, name + " can be pressed")
    await sleep(400)
    await this.finger.trigger(findInteractableByName(name, undefined, true)!)
  }

  /** Stop and Start again, so every scenario begins at the hello. */
  async startOver(): Promise<void> {
    await waitFor(() => this.shown("StopBody") || this.shown("StartAgainBody"), 20000, "the Lens has started")
    this.stand(0)
    if (this.shown("StopBody")) await this.press("Stop")
    await this.press("StartAgain")
    await waitFor(() => this.says() !== "", 5000, "Roachy says something")
  }

  async skipToCockroach(): Promise<string[]> {
    const lines: string[] = []
    for (let i = 0; i < 4; i++) {
      const before = this.says()
      await this.press("Next")
      await waitFor(() => this.says() !== before && this.says() !== "", 4000, "the next line")
      lines.push(this.says())
    }
    await waitFor(() => this.shown("RealCockroach"), 3000, "the cockroach")
    return lines
  }

  async toTutorial(): Promise<void> {
    await this.startOver()
    await this.skipToCockroach()
    await this.walk(-140, 0.5)
    await waitFor(() => this.shown("ToolButtons"), 12000, "the tool buttons")
  }

  /** Holds a tool, lifts it over the cockroach and brings it down. */
  async lower(tool: string): Promise<void> {
    const target = findInteractableByName(tool, undefined, true)!
    const push = vec3.zero()
    let holding = true
    let lost: unknown = null
    // After a win the Lens puts the tool away, which ends the hold early. Losing it while it shows is a failure.
    const drag = this.finger.drag(target, push, 3200).then(
      () => (holding = false),
      (e) => {
        holding = false
        if (this.shown(tool)) lost = e
      }
    )
    let lifted = 0
    while (holding) {
      await nextFrame()
      const p = this.at(tool)
      const him = this.at("RealCockroach")
      if (p.y > TABLE_Y + 18 && Math.abs(p.x - him.x) < 1.5) lifted++
      const goalY = lifted > 4 ? TABLE_Y - 4 : TABLE_Y + 26
      const go = (v: number) => Math.max(-3, Math.min(3, v * 0.18))
      push.x = go(him.x - p.x)
      push.y = go(goalY - p.y)
    }
    await drag
    if (lost) throw lost
  }

  /** The win stars, Roachy's cheer and both gone again a moment later. */
  async expectCheer(line: string): Promise<void> {
    await waitFor(() => this.says() === line, 9000, "the cheer: " + line)
    expect(this.flying("star"), "stars fly").toBeGreaterThan(5)
    expect(this.flying("ring"), "a ring opens").toBeGreaterThan(0)
    await waitFor(() => this.says() !== line, 3500, "the cheer goes away")
    expect(this.flying("star"), "stars are gone").toBe(0)
  }

  async expectOnHisBack(): Promise<void> {
    await waitFor(() => this.roachBody().up.y < -0.8, 9000, "the cockroach is on his back")
  }
}

export async function play(run: (p: Player) => Promise<void>): Promise<void> {
  const p = new Player()
  try {
    await run(p)
  } finally {
    p.done()
  }
}
