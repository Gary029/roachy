import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {DEFAULT_EVENT_TIMEOUT_MS, findSceneObjectByName, nextFrame, sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {PlaceKind} from "../Scripts/Rules/PlaceRules"
import {RoachyLens} from "../Scripts/RoachyLens"

/** The stand-in surfaces: a table in front of you, the floor, and a wall. */
const PLACES = {
  table: {at: new vec3(0, -75, -200), normal: vec3.up()},
  floor: {at: new vec3(0, -165, -170), normal: vec3.up()},
  wall: {at: new vec3(0, -10, -200), normal: vec3.forward()}
}

export const waitFor = (test: () => boolean, ms: number, what: string) => waitUntil(test, ms, () => what)

/** Drives the Lens the way a user would: buttons, holding a tool, and walking a stand-in head. */
export class Player {
  readonly finger = new DefaultLeafInteractor()
  readonly head = global.scene.createSceneObject("TestHead").getTransform()
  readonly lens = findSceneObjectByName("RoachyLens")!.getComponent(RoachyLens.getTypeName()) as RoachyLens
  private readonly realHead = this.lens.camera

  private lookAt = PLACES.table.at
  private watching = true
  /** What a scared player must never see: a cockroach that jumps. */
  private jumped = ""

  constructor() {
    this.finger.eventTimeoutMs = DEFAULT_EVENT_TIMEOUT_MS
    // Its ray starts at the eyes, and here those are the stand-in head's, wherever the preview's camera is.
    const eyes = {getWorldPosition: () => this.head.getWorldPosition()}
    Object.defineProperty(this.finger, "camera", {value: eyes, configurable: true, writable: true})
    this.stand(0)
    this.lens.camera = this.head.getSceneObject()
    this.lens.forget()
    this.watchForJumps().catch((e) => {
      // LEAF cancels the wait when a test ends. Anything else is a real error.
      if (this.watching) this.jumped = "the watcher stopped: " + e
    })
  }

  private async watchForJumps(): Promise<void> {
    const last: {[name: string]: vec3 | null} = {}
    while (this.watching) {
      for (const name of ["RealCockroach", "Cousin1", "Cousin2", "Cousin3"]) {
        const o = findSceneObjectByName(name)
        const t = o ? o.getTransform() : null
        const here = t && o!.isEnabledInHierarchy && t.getLocalScale().x > 0.3 ? t.getLocalPosition() : null
        const before = last[name]
        last[name] = here
        if (!here || !before || this.jumped) continue
        const far = here.distance(before)
        // He runs 75 cm in a second. Anything much faster is a jump.
        if (far > 3 + 110 * getDeltaTime()) this.jumped = name + " jumped " + far.toFixed(1) + " cm in one frame"
      }
      await nextFrame()
    }
  }

  expectNoJumps(): void {
    expect(this.jumped, "no visible cockroach jumps").toBe("")
  }

  done(): void {
    this.watching = false
    this.lens.camera = this.realHead
    this.head.getSceneObject().destroy()
    delete (this.lens.pad as {point?: unknown}).point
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

  distance(name = "RealCockroach"): number {
    const a = this.head.getWorldPosition()
    const b = this.at(name)
    return Math.hypot(a.x - b.x, a.z - b.z)
  }

  stand(z: number): void {
    const eye = new vec3(0, 0, z)
    this.head.setWorldPosition(eye)
    this.head.setWorldRotation(quat.lookAt(eye.sub(this.lookAt).normalize(), vec3.up()))
  }

  /** Stands still but looks far to the side, then back at the play place. */
  async lookAway(seconds: number): Promise<void> {
    const eye = this.head.getWorldPosition()
    for (let s = 0; s < seconds; s += getDeltaTime()) {
      await nextFrame()
      this.head.setWorldRotation(quat.lookAt(new vec3(-1, 0, 0.2).normalize(), vec3.up()))
    }
    this.stand(eye.z)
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
    await waitFor(() => this.says().indexOf("Hi!") === 0 || this.says().indexOf("Welcome") === 0, 5000, "Roachy says hello")
  }

  /** Starts over and plays on a stand-in surface, up to the menu. */
  async choose(kind: PlaceKind): Promise<void> {
    await this.startOver()
    await this.press("Next")
    this.lookAt = PLACES[kind].at
    this.stand(0)
    this.lens.usePlace(kind, PLACES[kind].at, PLACES[kind].normal)
    await waitFor(() => this.shown("LadderBody"), 5000, "the brave steps")
  }

  /** The hello and the care lines, up to picking a place. */
  async skipIntro(): Promise<void> {
    // A surface may be found at once, and then he skips the question.
    const placing = () => /Where shall we play|Press Here/.test(this.says())
    for (let i = 0; i < 4 && !placing(); i++) {
      const line = this.says()
      await this.press("Next")
      await waitFor(() => this.says() !== line && this.says() !== "", 3000, "the next line")
    }
  }

  /** He only comes out when you ask for him. */
  async showHim(): Promise<void> {
    await waitFor(() => this.says().indexOf("Ready?") === 0, 6000, "Roachy asks if you are ready")
    expect(this.shown("RealCockroach"), "he waits for you").toBe(false)
    await this.press("ShowHim")
    await waitFor(() => this.shown("RealCockroach"), 3000, "the cockroach")
  }

  /** Picks a step and walks up slowly until it starts. */
  async begin(step: number, kind: PlaceKind = "table"): Promise<void> {
    await this.choose(kind)
    await this.press("Step " + step)
    if (step === 4) for (let i = 0; i < 3; i++) await this.press("Next")
    await this.showHim()
    await this.walk(-95, 0.45)
    await waitFor(() => this.says() !== "There he is. Come closer. Slowly." && this.says() !== "", 6000, "the step starts")
  }

  async toTutorial(kind: PlaceKind = "table"): Promise<void> {
    await this.begin(4, kind)
    await waitFor(() => this.shown("ToolButtons"), 6000, "the tool buttons")
  }

  /** Any cockroach on the surface, as a local place. */
  roach(name = "RealCockroach"): vec3 {
    return this.lens.place.local(this.at(name))
  }

  /** Stands in for the pinch pointer on the surface. */
  point(at: () => vec3 | null): void {
    Object.defineProperty(this.lens.pad, "point", {get: at, configurable: true})
  }

  /** After a star Roachy asks how it felt. */
  async answer(felt: "easy" | "okay" | "scary" = "okay"): Promise<void> {
    await waitFor(() => this.says().indexOf("How did it feel?") > 0, 9000, "Roachy asks how it felt")
    expect(/\d+ cm/.test(this.says()), "he says how near you came").toBe(true)
    await this.press("Felt " + felt)
  }

  async badge(step: number, felt: "easy" | "okay" | "scary" = "okay"): Promise<void> {
    await this.answer(felt)
    await waitFor(() => this.shown("LadderBody"), 9000, "back at the brave steps")
    await waitFor(() => this.shown("Badge " + step), 3000, "the badge")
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
    const low = this.at("RealCockroach").y
    while (holding) {
      await nextFrame()
      const p = this.at(tool)
      const him = this.at("RealCockroach")
      if (this.lens.place.local(p).y > 18 && Math.abs(p.x - him.x) < 1.5) lifted += getDeltaTime()
      const goalY = lifted > 0.07 ? low - 4 : low + (this.lens.place.kind === "wall" ? 13 : 26)
      // The same speed on a slow computer.
      const f = Math.min(4, getDeltaTime() * 60)
      const go = (v: number) => Math.max(-3 * f, Math.min(3 * f, v * Math.min(0.6, 0.18 * f)))
      push.x = go(him.x - p.x)
      push.y = go(goalY - p.y)
    }
    await drag
    if (lost) throw lost
  }

  /** The win stars, Roachy's cheer and both gone again a moment later. */
  async expectCheer(line: string, ms = 9000): Promise<void> {
    await waitFor(() => this.says() === line, ms, "the cheer: " + line)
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
    p.expectNoJumps()
  } finally {
    p.done()
  }
}
