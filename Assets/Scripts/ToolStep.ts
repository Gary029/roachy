import {ToolButtonsUI} from "./ButtonsUI"
import {Game, Step} from "./Game"
import {HeldTool} from "./HeldTool"
import {findNode, newObject} from "./Rig"
import {LowerWatcher, TOOL_RULES, ToolKind, sprayCheck} from "./Rules/ToolRules"

const MODELS: {[k in ToolKind]: ObjectPrefab} = {
  sandal: requireAsset("../Models/Sandal.glb") as ObjectPrefab,
  spray: requireAsset("../Models/SprayCan.glb") as ObjectPrefab,
  cup: requireAsset("../Models/Cup.glb") as ObjectPrefab
}
const KINDS: ToolKind[] = ["sandal", "spray", "cup"]
const PICK_LINE: {[k in ToolKind]: string} = {
  sandal: "First, pick the sandal.",
  spray: "Now pick the spray.",
  cup: "Last one. Pick the cup."
}
const USE_LINE: {[k in ToolKind]: string} = {
  sandal: "Hold it, lift it, then bring it down on him.",
  spray: "Look at him, then pinch the bottle.",
  cup: "Hold it, lift it, then lower it over him."
}
const CHEER: {[k in ToolKind]: string} = {sandal: "You did it!", spray: "Got him! Well done!", cup: "Trapped! You're so brave!"}
const FREE_CATCHES = 3

/** Step 4. Sandal, spray and cup. First all three in turn, and from then on your own choice. */
export class ToolStep implements Step {
  readonly scares = true
  /** Set before begin: every tool was learned before, so skip the lesson. */
  free = false
  busy = false
  readonly buttons: ToolButtonsUI
  private readonly tools = {} as {[k in ToolKind]: HeldTool}
  private readonly looks = {} as {[k in ToolKind]: Transform}
  private readonly trigger: Transform
  private readonly nozzle: Transform
  private triggerRest = 0
  private inHand: ToolKind | null = null
  private wanted: ToolKind | null = null
  private readonly watch = new LowerWatcher()
  private learned: ToolKind[] = []
  caught = 0
  private mist = 0
  private tilt = 0
  private on = false

  constructor(private g: Game) {
    this.make("sandal", new vec3(11, 6, 26), new vec3(0, 2, 0))
    this.make("spray", new vec3(8, 18, 8), vec3.zero())
    this.make("cup", new vec3(11, 12, 11), new vec3(0, 5, 0))
    this.tools.spray.aims = true
    this.trigger = findNode(this.tools.spray.root, "Trigger")!.getTransform()
    this.nozzle = findNode(this.tools.spray.root, "Nozzle")!.getTransform()
    this.triggerRest = this.trigger.getLocalPosition().y
    this.buttons = new ToolButtonsUI(g.world)
    this.buttons.onPick = (kind) => this.pick(kind)
  }

  private make(kind: ToolKind, size: vec3, centre: vec3): void {
    const root = newObject("Held " + kind, this.g.world)
    const look = newObject("Look", root)
    MODELS[kind].instantiate(look)
    this.looks[kind] = look.getTransform()
    this.tools[kind] = new HeldTool(kind, root, size, centre)
    this.tools[kind].show(false)
  }

  listen(): void {
    for (const kind of KINDS) {
      this.tools[kind].listen()
      this.tools[kind].onGrab = () => {
        this.watch.reset()
        if (kind === "spray") this.spray()
      }
    }
  }

  begin(): void {
    const {place, camera} = this.g
    const z = place.area.z
    const eye = camera.getTransform().getWorldPosition()
    // The lower the surface, the higher the buttons, so you never bend for them.
    const up = place.kind === "wall" ? 12 : Math.max(-1, Math.min(26, (place.local(eye).y - 70) * 0.25))
    this.buttons.put(place.world(0, up, z + 9), eye)
    this.on = true
    this.caught = 0
    this.learned = this.free ? KINDS.slice() : []
    this.busy = false
    this.buttons.appear.show(true)
    if (this.free) {
      this.buttons.point(null)
      this.g.task("You know all three. Catch him " + FREE_CATCHES + " times!")
    } else this.teachNext()
  }

  private teachNext(): void {
    const kind = KINDS.find((k) => this.learned.indexOf(k) < 0)!
    this.busy = false
    this.putAway()
    if (!this.g.roach.alive) this.g.newCockroach(0, -this.g.place.area.z * 0.2)
    this.buttons.point(kind)
    this.g.task(PICK_LINE[kind])
  }

  private nextCatch(): void {
    const {x, z} = this.g.place.area
    const spots: [number, number][] = [[0.3, -0.3], [-0.2, -0.5], [0.5, -0.5]]
    const s = spots[this.caught % spots.length]
    this.g.newCockroach(s[0] * x, s[1] * z)
    this.busy = false
    // Your tool stays in your hand, or changes to the one you pressed meanwhile.
    const kind = this.wanted ?? this.inHand
    this.wanted = null
    if (kind) this.pick(kind)
  }

  private pick(kind: ToolKind): void {
    if (!this.on) return
    if (this.busy) {
      this.wanted = kind
      return
    }
    for (const k of KINDS) this.tools[k].show(k === kind)
    this.inHand = kind
    this.watch.reset()
    this.g.sounds.play("pick")
    this.g.log("picked " + kind)
    if (this.free) return
    this.buttons.point(null)
    this.g.task(USE_LINE[kind])
  }

  private putAway(): void {
    for (const k of KINDS) this.tools[k].show(false)
    this.inHand = null
  }

  private distance(): number {
    const u = this.g.camera.getTransform().getWorldPosition()
    const him = this.g.roach.world
    return Math.hypot(u.x - him.x, u.z - him.z)
  }

  private spray(): void {
    const g = this.g
    if (this.busy || !g.roach.alive) return
    const cam = g.camera.getTransform()
    const to = g.roach.world.sub(cam.getWorldPosition())
    const angle = (Math.acos(Math.max(-1, Math.min(1, to.normalize().dot(cam.back)))) * 180) / Math.PI
    g.sounds.play("spray")
    this.mist = 0.7
    const result = sprayCheck(to.length, angle)
    g.log("spray " + result)
    if (result === "hit") {
      this.busy = true
      g.after(0.45, () => {
        g.roach.die(0)
        this.success("spray")
      })
    } else g.note(result === "too far" ? "Get a little closer. Slowly." : "Look at him, then spray.")
  }

  private lower(kind: ToolKind): void {
    const g = this.g
    const tool = this.tools[kind]
    const p = g.place.local(tool.transform.getWorldPosition())
    const him = g.roach.spot
    const result = this.watch.step(p.y, Math.hypot(p.x - him.x, p.z - him.z), kind === "cup" ? TOOL_RULES.cupReach : TOOL_RULES.sandalReach)
    if (result === "none") return
    if (this.distance() > TOOL_RULES.walkUpRange) return g.note("Walk closer first. Slowly.")
    g.log(kind + " " + result)
    g.sounds.play(kind === "cup" ? "cup" : "slap")
    if (result === "miss") {
      g.effects.puffs(g.place.world(p.x, 0, p.z), 5)
      g.note("Close! Lift it and try again.")
      return
    }
    this.busy = true
    tool.pinned = true
    if (kind === "cup") {
      tool.transform.setWorldPosition(g.place.world(him.x, 0, him.z))
      g.roach.trap(him)
    } else {
      g.roach.die(1)
      g.effects.puffs(g.roach.world)
      g.after(0.22, () => (tool.pinned = false))
    }
    this.success(kind)
  }

  private success(kind: ToolKind): void {
    const g = this.g
    this.busy = true
    this.caught++
    if (this.learned.indexOf(kind) < 0) this.learned.push(kind)
    g.log("success " + kind + " " + this.caught)
    const last = this.free ? this.caught >= FREE_CATCHES : this.learned.length === KINDS.length
    const him = g.roach.world
    const line = this.free ? "Yes! That's " + this.caught + "!" : CHEER[kind]
    if (!last) {
      g.after(0.35, () => {
        g.effects.win(him, g.place.transform.getWorldRotation())
        g.sounds.play("cheer")
        g.guide.play("cheer")
        g.note(line, 2)
      })
    } else g.after(0.35, () => g.win(line))
    g.after(2.3, () => {
      g.effects.puffs(him)
      g.sounds.play("pop")
      g.roach.leave()
      if (!this.free || last) this.putAway()
      else this.tools[kind].pinned = false
    })
    if (!last) g.after(3, () => (this.free ? this.nextCatch() : this.teachNext()))
  }

  update(dt: number): void {
    const g = this.g
    const cam = g.camera.getTransform()
    const kind = this.inHand
    if (kind) {
      const tool = this.tools[kind]
      tool.update({dt, camera: cam, target: g.roach.world, spot: g.roach.spot, place: g.place}, kind !== "spray")
      if (tool.held && !this.busy && g.roach.alive && kind !== "spray") this.lower(kind)
      this.pose(kind, tool, dt)
    }
    this.mist -= dt
    const t = this.trigger.getLocalPosition()
    t.y += (this.triggerRest - (this.mist > 0 ? this.triggerPress : 0) - t.y) * Math.min(1, dt * 25)
    this.trigger.setLocalPosition(t)
    if (this.mist > 0 && kind === "spray") for (let i = 0; i < 2; i++) g.effects.mist(this.nozzle.getWorldPosition(), g.roach.world)
  }

  /** 0.35 cm in the model's own units. */
  private get triggerPress(): number {
    return 0.35 / Math.max(1e-4, this.trigger.getWorldScale().y / this.trigger.getLocalScale().y)
  }

  private pose(kind: ToolKind, tool: HeldTool, dt: number): void {
    const look = this.looks[kind]
    const grow = 1 + 0.08 * tool.hover
    look.setLocalScale(new vec3(grow, grow, grow))
    if (kind === "cup") {
      // Mouth up in the hand, turned over as you grab it.
      const a = Math.PI * (1 - tool.grab)
      look.setLocalRotation(quat.angleAxis(a, vec3.right()))
      look.setLocalPosition(new vec3(0, 4.8 - 4.8 * Math.cos(a), -4.8 * Math.sin(a)))
    } else if (kind === "sandal") {
      const high = Math.max(0, Math.min(1, this.g.place.local(tool.transform.getWorldPosition()).y / 14))
      this.tilt += ((tool.held ? high : 1) - this.tilt) * Math.min(1, dt * 20)
      look.setLocalRotation(quat.angleAxis(0.6 * this.tilt, vec3.right()))
    }
  }

  end(): void {
    this.on = false
    this.busy = false
    this.wanted = null
    this.mist = 0
    this.putAway()
    this.buttons.point(null)
    this.buttons.appear.show(false)
  }
}
