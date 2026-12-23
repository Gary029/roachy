import {BubbleUI} from "./BubbleUI"
import {CornerButtonUI, FinderArrowUI, ToolButtonsUI} from "./ButtonsUI"
import {Effects} from "./Effects"
import {HeldTool} from "./HeldTool"
import {RealCockroach} from "./RealCockroach"
import {Appear, findNode, newObject} from "./Rig"
import {RoachyGuide} from "./RoachyGuide"
import {LowerWatcher, TOOL_RULES, ToolKind, sprayCheck} from "./Rules/ToolRules"
import {NerveRules, SpeedMeter, Spot, escapeSpot} from "./Rules/WalkRules"
import {Sounds} from "./Sounds"

const TABLE = requireAsset("../Models/Table.glb") as ObjectPrefab
const TOOL_MODELS: {[k in ToolKind]: ObjectPrefab} = {
  sandal: requireAsset("../Models/Sandal.glb") as ObjectPrefab,
  spray: requireAsset("../Models/SprayCan.glb") as ObjectPrefab,
  cup: requireAsset("../Models/Cup.glb") as ObjectPrefab
}
const KINDS: ToolKind[] = ["sandal", "spray", "cup"]

type Stage = "off" | "intro" | "facts" | "walk up" | "tutorial" | "free"

const HELLO = "Hi! I'm Roachy. Let's practice together."
const FACTS = [
  "Cockroaches can carry germs from drains and bins.",
  "They can leave them on food and counters.",
  "So never touch one with bare hands. Use a tool."
]
const WALK_LINE = "There he is. Come with me. Slowly."
const RUSH_LINE = "Slowly. He's more scared than you are."
const PICK_LINE: {[k in ToolKind]: string} = {
  sandal: "First, pick the sandal.",
  spray: "Now pick the spray.",
  cup: "Last one. Pick the cup."
}
const USE_LINE: {[k in ToolKind]: string} = {
  sandal: "Hold it, lift it, then bring it down on him.",
  spray: "Pinch the bottle to spray him.",
  cup: "Hold it, lift it, then lower it over him."
}

/** The whole flow: hello, facts, walk up slowly, tutorial, free game, stop. */
@component
export class RoachyLens extends BaseScriptComponent {
  @input
  @hint("The camera object that follows the user's head")
  camera!: SceneObject
  @input
  @hint("Height of the virtual table top, in cm from the starting eye height")
  tableY: number = -75
  @input
  @hint("Distance of the table centre from the start, in cm")
  tableDistance: number = 235

  private stage: Stage = "off"
  private world!: SceneObject
  private table!: Appear
  private roach!: RealCockroach
  private guide!: RoachyGuide
  private bubble!: BubbleUI
  private buttons!: ToolButtonsUI
  private stopButton!: CornerButtonUI
  private startButton!: CornerButtonUI
  private nextButton!: CornerButtonUI
  private arrow!: FinderArrowUI
  private effects!: Effects
  private sounds!: Sounds
  private tools = {} as {[k in ToolKind]: HeldTool}
  private visuals = {} as {[k in ToolKind]: Transform}
  private inHand: ToolKind | null = null
  private readonly watch = new LowerWatcher()
  private readonly meter = new SpeedMeter()
  private readonly nerve = new NerveRules()
  private readonly waits: {left: number; run: () => void}[] = []
  private fact = 0
  private learned: ToolKind[] = []
  private caught = 0
  private busy = false
  private mistLeft = 0
  private slapTilt = 0

  onAwake(): void {
    this.world = newObject("RoachyWorld", null)
    const table = newObject("PracticeTable", this.world)
    table.getTransform().setWorldPosition(new vec3(0, this.tableY, -this.tableDistance))
    TABLE.instantiate(table)
    this.table = new Appear(table, 0.4)
    this.roach = new RealCockroach(this.world)
    this.guide = new RoachyGuide(this.world)
    this.effects = new Effects(this.world)
    this.sounds = new Sounds(this.world)
    this.makeTool("sandal", new vec3(11, 6, 26), new vec3(0, 2, 0))
    this.makeTool("spray", new vec3(8, 18, 8), vec3.zero())
    this.makeTool("cup", new vec3(11, 12, 11), new vec3(0, 5, 0))
    this.tools.spray.aims = true
    this.createEvent("OnStartEvent").bind(() => this.start())
    this.createEvent("UpdateEvent").bind(() => this.tick())
  }

  private makeTool(kind: ToolKind, size: vec3, centre: vec3): void {
    const root = newObject("Held " + kind, this.world)
    const look = newObject("Look", root)
    TOOL_MODELS[kind].instantiate(look)
    this.visuals[kind] = look.getTransform()
    this.tools[kind] = new HeldTool(kind, root, size, centre)
    this.tools[kind].show(false)
  }

  private start(): void {
    this.bubble = new BubbleUI(this.world)
    this.buttons = new ToolButtonsUI(this.world, new vec3(0, this.tableY + 5, -this.tableDistance + 26))
    this.arrow = new FinderArrowUI(this.world)
    const corner = new vec3(14.5, 16.5, -70)
    this.stopButton = new CornerButtonUI("Stop", this.world, "Stop", new vec3(8, 4.5, 1), corner, () => this.stop(), true)
    this.startButton = new CornerButtonUI("StartAgain", this.world, "Start again", new vec3(15, 5, 1), new vec3(0, -8, -70), () => this.begin())
    this.nextButton = new CornerButtonUI("Next", this.world, "Next", new vec3(8, 4.5, 1), new vec3(14.5, -15.5, -70), () => this.next())
    this.buttons.onPick = (kind) => this.pick(kind)
    this.guide.listen()
    this.guide.onPinched = () => this.pinchRoachy()
    for (const kind of KINDS) {
      this.tools[kind].listen()
      this.tools[kind].onGrab = () => {
        this.watch.reset()
        if (kind === "spray") this.spray()
      }
    }
    this.begin()
  }

  // ---- Flow ----

  private begin(): void {
    this.waits.length = 0
    this.caught = 0
    this.learned = []
    this.fact = 0
    this.busy = false
    this.meter.reset()
    this.nerve.reset()
    this.startButton.appear.show(false)
    this.stopButton.appear.show(true)
    this.table.show(true)
    this.guide.place(this.at(-7, -8))
    this.guide.appear.show(true)
    this.go("intro")
    this.after(0.4, () => {
      this.guide.play("wave")
      this.speak(HELLO, "hello")
      this.nextButton.appear.show(true)
    })
    this.after(5, () => this.nextFrom("intro", 0))
  }

  private next(): void {
    if (this.stage === "intro") this.showFacts()
    else if (this.stage === "facts") this.showFact(this.fact + 1)
  }

  /** Moves on by itself, unless Next was already pressed. */
  private nextFrom(stage: Stage, fact: number): void {
    if (this.stage === stage && this.fact === fact) this.next()
  }

  private showFacts(): void {
    this.go("facts")
    this.showFact(0)
  }

  private showFact(i: number): void {
    this.fact = i
    if (i >= FACTS.length) return this.walkUp()
    this.speak(FACTS[i])
    this.after(5.5, () => this.nextFrom("facts", i))
  }

  private walkUp(): void {
    this.go("walk up")
    this.nextButton.appear.show(false)
    this.newCockroach(0, -5)
    this.guide.go(this.at(-22, -5))
    this.speak(WALK_LINE)
    this.after(2.6, () => this.guide.play("beckon"))
  }

  private teach(): void {
    this.go("tutorial")
    this.buttons.appear.show(true)
    this.teachNext()
  }

  private teachNext(): void {
    const kind = KINDS.find((k) => this.learned.indexOf(k) < 0)
    if (!kind) return this.freeGame()
    this.busy = false
    this.putAway()
    if (!this.roach.alive) this.newCockroach(0, -5)
    this.buttons.point(kind)
    this.speak(PICK_LINE[kind])
  }

  private freeGame(): void {
    this.go("free")
    this.putAway()
    this.buttons.point(null)
    this.speak("You know all three. Now you choose!", "talk", 3)
    this.guide.play("cheer")
    this.after(1.6, () => this.nextCockroach())
  }

  private nextCockroach(): void {
    this.busy = false
    this.putAway()
    const spots: [number, number][] = [[8, -10], [18, -14], [-4, -20], [14, -26], [2, -14]]
    const [x, z] = spots[this.caught % spots.length]
    this.newCockroach(x, z)
  }

  private stop(): void {
    if (this.stage === "off") return
    this.go("off")
    this.waits.length = 0
    this.sounds.stopAll()
    this.sounds.play("bye")
    this.putAway()
    this.effects.clear()
    this.mistLeft = 0
    this.bubble.hide()
    this.buttons.point(null)
    this.roach.leave()
    for (const a of [this.table, this.guide.appear, this.buttons.appear, this.stopButton.appear, this.nextButton.appear]) a.show(false)
    this.after(2, () => this.startButton.appear.show(true))
  }

  // ---- Tools ----

  private pick(kind: ToolKind): void {
    if (this.busy || (this.stage !== "tutorial" && this.stage !== "free")) return
    for (const k of KINDS) this.tools[k].show(k === kind)
    this.inHand = kind
    this.watch.reset()
    this.sounds.play("pick")
    this.log("picked " + kind)
    if (this.stage === "tutorial") {
      this.buttons.point(null)
      this.speak(USE_LINE[kind], "talk")
    }
  }

  private putAway(): void {
    for (const k of KINDS) this.tools[k].show(false)
    this.inHand = null
  }

  private canReach(): boolean {
    if (this.userDistance() <= TOOL_RULES.walkUpRange) return true
    this.speak("Walk closer first. Slowly.", "talk", 2.5)
    return false
  }

  private spray(): void {
    if (this.busy || !this.roach.alive) return
    const cam = this.camera.getTransform()
    const to = this.roach.position.sub(cam.getWorldPosition())
    const angle = (Math.acos(Math.max(-1, Math.min(1, to.normalize().dot(cam.back)))) * 180) / Math.PI
    this.sounds.play("spray")
    this.mistLeft = 0.7
    const result = sprayCheck(to.length, angle)
    this.log("spray " + result)
    if (result === "hit") {
      this.busy = true
      this.after(0.45, () => {
        this.roach.die(0)
        this.success("spray")
      })
    } else if (result === "too far") this.speak("Get a little closer. Slowly.", "talk", 2.5)
    else this.speak("Look at him, then spray.", "talk", 2.5)
  }

  private lower(kind: ToolKind): void {
    const tool = this.tools[kind]
    const p = tool.transform.getWorldPosition()
    const him = this.roach.position
    const off = Math.hypot(p.x - him.x, p.z - him.z)
    const result = this.watch.step(p.y - this.tableY, off, kind === "cup" ? TOOL_RULES.cupReach : TOOL_RULES.sandalReach)
    if (result === "none" || !this.canReach()) return
    this.log(kind + " " + result)
    this.sounds.play(kind === "cup" ? "cup" : "slap")
    if (result === "miss") {
      this.effects.puffs(new vec3(p.x, this.tableY, p.z), 5)
      if (this.stage === "tutorial") this.speak("Close! Lift it and try again.", "talk", 2.5)
      return
    }
    this.busy = true
    tool.pinned = true
    if (kind === "cup") {
      tool.transform.setWorldPosition(new vec3(him.x, this.tableY, him.z))
      this.roach.trap(him)
    } else {
      this.roach.die(1)
      this.effects.puffs(him)
      this.after(0.22, () => (tool.pinned = false))
    }
    this.success(kind)
  }

  private success(kind: ToolKind): void {
    this.busy = true
    this.caught++
    if (this.learned.indexOf(kind) < 0) this.learned.push(kind)
    this.log("success " + kind + " " + this.caught)
    const him = this.roach.position
    this.after(0.35, () => {
      this.effects.win(him)
      this.sounds.play("cheer")
      this.guide.play("cheer")
      this.bubble.say(this.cheerLine(kind), 2)
    })
    this.after(2.3, () => {
      this.effects.puffs(him)
      this.sounds.play("pop")
      this.roach.leave()
      this.putAway()
    })
    this.after(3, () => (this.stage === "tutorial" ? this.teachNext() : this.nextCockroach()))
  }

  private cheerLine(kind: ToolKind): string {
    if (this.stage === "free") return "Yes! That's " + this.caught + "!"
    return {sandal: "You did it!", spray: "Got him! Well done!", cup: "Trapped! You're so brave!"}[kind]
  }

  // ---- Every frame ----

  private tick(): void {
    const real = Math.min(0.5, getDeltaTime())
    const dt = Math.min(0.1, real)
    if (!this.bubble) return
    for (const w of this.waits.slice()) {
      w.left -= real
      if (w.left > 0) continue
      const i = this.waits.indexOf(w)
      if (i < 0) continue
      this.waits.splice(i, 1)
      w.run()
    }
    const cam = this.camera.getTransform()
    const eye = cam.getWorldPosition()
    this.watchWalking(getDeltaTime(), eye)
    this.moveTool(dt, cam)
    this.sounds.update(dt)
    this.table.update(dt)
    this.roach.update(dt)
    this.guide.update(dt, eye)
    this.effects.update(dt, eye)
    this.bubble.update(dt, this.guide.position.add(new vec3(0, 21, 0)), eye)
    this.buttons.update(dt)
    this.stopButton.update(dt, cam)
    this.startButton.update(dt, cam)
    this.nextButton.update(dt, cam)
    this.arrow.update(dt, cam, this.stage !== "off" && this.roach.appear.shown ? this.roach.position : null)
    if (this.stage === "walk up" && !this.guide.isWalking && this.distanceTo(this.at(0, -5)) < 125 && this.nerve.mood === "still") this.teach()
  }

  private watchWalking(dt: number, eye: vec3): void {
    const speed = this.meter.step(dt, eye.x, eye.z)
    const before = this.nerve.mood
    const mood = this.nerve.step(dt, speed)
    if (!this.roach.alive || this.busy) return
    this.roach.react(mood)
    if (mood !== before) this.log("cockroach " + mood + " at " + speed.toFixed(2) + " m/s")
    if (mood !== "run" || speed < 1.2 || this.roach.running) return
    const me = this.roach.position
    const spot = escapeSpot(me, eye, this.places())
    if (!spot) return
    this.log("runs away from " + Math.hypot(me.x - eye.x, me.z - eye.z).toFixed(0) + " to " + Math.hypot(spot.x - eye.x, spot.z - eye.z).toFixed(0) + " cm")
    this.roach.runTo(spot)
    this.sounds.play("skitter")
    if (this.stage === "walk up" || this.stage === "tutorial") this.speak(RUSH_LINE, "tooFast")
  }

  private moveTool(dt: number, cam: Transform): void {
    const kind = this.inHand
    if (kind) {
      const tool = this.tools[kind]
      tool.update({dt, camera: cam, target: this.roach.position, tableY: this.tableY}, kind !== "spray")
      if (tool.held && !this.busy && this.roach.alive && kind !== "spray") this.lower(kind)
      this.poseTool(kind, tool, dt)
    }
    if (this.mistLeft > 0) {
      this.mistLeft -= dt
      const nozzle = findNode(this.tools.spray.root, "Nozzle")
      if (this.inHand === "spray" && nozzle) for (let i = 0; i < 2; i++) this.effects.mist(nozzle.getTransform().getWorldPosition(), this.roach.position)
    }
  }

  private poseTool(kind: ToolKind, tool: HeldTool, dt: number): void {
    const look = this.visuals[kind]
    const grow = 1 + 0.08 * tool.hover
    look.setLocalScale(new vec3(grow, grow, grow))
    if (kind === "cup") {
      // Mouth up in the hand, turned over as you grab it.
      const a = Math.PI * (1 - tool.grab)
      look.setLocalRotation(quat.angleAxis(a, vec3.right()))
      look.setLocalPosition(new vec3(0, 4.8 - 4.8 * Math.cos(a), -4.8 * Math.sin(a)))
    } else if (kind === "sandal") {
      const high = Math.max(0, Math.min(1, (tool.transform.getWorldPosition().y - this.tableY) / 14))
      this.slapTilt += ((tool.held ? high : 1) - this.slapTilt) * Math.min(1, dt * 20)
      look.setLocalRotation(quat.angleAxis(0.6 * this.slapTilt, vec3.right()))
    }
  }

  // ---- Small helpers ----

  private at(x: number, z: number): vec3 {
    return new vec3(x, this.tableY, -this.tableDistance + z)
  }

  private places(): Spot[] {
    return [[0, -35], [22, -35], [42, -33], [-14, -36], [-44, -33], [44, -10]].map(([x, z]) => ({x, z: z - this.tableDistance}))
  }

  private newCockroach(x: number, z: number): void {
    this.nerve.reset()
    this.roach.place(this.at(x, z), 28)
    this.log("cockroach here")
  }

  private userDistance(): number {
    return this.distanceTo(this.roach.position)
  }

  /** Level distance from the user's head. */
  private distanceTo(p: vec3): number {
    const eye = this.camera.getTransform().getWorldPosition()
    return Math.hypot(eye.x - p.x, eye.z - p.z)
  }

  private speak(words: string, sound: "hello" | "talk" | "tooFast" = "talk", seconds = 0): void {
    this.bubble.say(words, seconds)
    this.guide.say(Math.min(2, words.length * 0.045))
    this.sounds.play(sound)
  }

  private pinchRoachy(): void {
    if (this.stage === "off") return
    this.guide.play("wash")
    this.sounds.play("wash")
    this.log("Roachy washes his feelers")
  }

  private go(stage: Stage): void {
    this.stage = stage
    this.log("stage " + stage)
  }

  private after(seconds: number, run: () => void): void {
    this.waits.push({left: seconds, run})
  }

  private log(words: string): void {
    print("ROACHY " + words)
  }
}
