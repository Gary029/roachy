import {Appear, Joint, clamp01, follow, newObject, smooth, softLight} from "./Rig"
import {Mood, Spot} from "./Rules/WalkRules"

const MODEL = requireAsset("../Models/Cockroach.glb") as ObjectPrefab
const GLOW = requireAsset("../Models/Glow.glb") as ObjectPrefab
const RUN_SPEED = 75
const FLIGHT_SECONDS = 1.3

type Act = "live" | "dying" | "trapped" | "home" | "gone"

/** The realistic cockroach, 4 cm long. All places are local to the surface he stands on. */
export class RealCockroach {
  readonly root: SceneObject
  readonly appear: Appear
  readonly transform: Transform
  private readonly body: Transform
  private readonly legs: {hip: Joint; knee: Joint; side: number; phase: number}[] = []
  private readonly feelers: {base: Joint; tip: Joint; side: number}[] = []
  private act: Act = "gone"
  private mood: Mood = "still"
  private time = 0
  private actTime = 0
  private raise = 0
  private run = 0
  private heading = 0
  private goal: vec3 | null = null
  private trapCentre = vec3.zero()
  private flat = 0
  private speed = RUN_SPEED
  private steered = 0
  private washing = false
  private wash = 0
  private eating = 0
  private flight: {from: vec3; to: vec3; age: number; high: number} | null = null
  private open = 0
  private readonly wings: {joint: Joint; side: number; hind: boolean}[] = []
  private readonly glow: Appear

  constructor(parent: SceneObject, name = "RealCockroach") {
    this.root = newObject(name, parent)
    this.transform = this.root.getTransform()
    const body = newObject("Body", this.root)
    this.body = body.getTransform()
    const model = MODEL.instantiate(body)
    for (const [row, phase] of [["Front", 0], ["Mid", 0.5], ["Back", 0]] as [string, number][]) {
      for (const [s, side] of [["L", -1], ["R", 1]] as [string, number][]) {
        const name = "Leg_" + row + "_" + s
        this.legs.push({hip: new Joint(model, name), knee: new Joint(model, name + "_knee"), side, phase: (phase + (side > 0 ? 0.5 : 0)) % 1})
      }
    }
    for (const [s, side] of [["L", -1], ["R", 1]] as [string, number][]) {
      this.feelers.push({base: new Joint(model, "Feeler_" + s), tip: new Joint(model, "Feeler_" + s + "_tip"), side})
    }
    for (const [s, side] of [["L", -1], ["R", 1]] as [string, number][]) {
      this.wings.push({joint: new Joint(model, "Wing_" + s), side, hind: false}, {joint: new Joint(model, "Hind_" + s), side, hind: true})
    }
    const glow = newObject("FindGlow", this.root)
    softLight(GLOW.instantiate(glow))
    glow.getTransform().setLocalPosition(new vec3(0, 0.06, 0))
    this.glow = new Appear(glow, 0.3)
    this.appear = new Appear(this.root, 0.5)
  }

  /** Where he is on the surface. */
  get spot(): vec3 {
    return this.transform.getLocalPosition()
  }

  get world(): vec3 {
    return this.transform.getWorldPosition()
  }

  get flying(): boolean {
    return this.flight !== null
  }

  get alive(): boolean {
    return this.act === "live"
  }

  get running(): boolean {
    return this.goal !== null
  }

  /** Running from you, not just walking somewhere. */
  get fleeing(): boolean {
    return this.goal !== null && this.speed === RUN_SPEED
  }

  /** Comes out at a new spot. He always grows from nothing there, so nobody ever sees him jump. */
  place(x: number, z: number, headingDegrees = 150): void {
    this.appear.hideNow()
    this.act = "live"
    this.actTime = 0
    this.goal = null
    this.mood = "still"
    this.flat = 0
    this.raise = this.run = 0
    this.heading = (headingDegrees * Math.PI) / 180
    this.flight = null
    this.washing = false
    this.eating = 0
    this.steered = 0
    this.transform.setLocalPosition(new vec3(x, 0, z))
    this.glow.show(true)
    this.body.setLocalPosition(vec3.zero())
    this.appear.show(true)
  }

  react(mood: Mood): void {
    this.mood = mood
  }

  runTo(spot: Spot, speed = RUN_SPEED): void {
    this.goal = new vec3(spot.x, 0, spot.z)
    this.speed = speed
  }

  /** Moves him this frame, for a mode that steers him itself. */
  steer(to: Spot): void {
    const d = new vec3(to.x, 0, to.z).sub(this.spot)
    if (d.length < 1e-4) return
    this.transform.setLocalPosition(new vec3(to.x, 0, to.z))
    this.heading = this.turnTo(Math.atan2(d.x, d.z), 0.033, 9)
    this.steered = 0.12
  }

  /** Cleans his feelers, the calmest thing he does. */
  washFeelers(on: boolean): void {
    this.washing = on
  }

  eat(seconds: number): void {
    this.eating = seconds
  }

  /** high: how far off the surface he goes, in cm. */
  fly(to: Spot, high: number): void {
    this.goal = null
    this.flight = {from: this.spot, to: new vec3(to.x, 0, to.z), age: 0, high}
  }

  /** Slips into his house. */
  goHome(door: Spot): void {
    this.act = "home"
    this.actTime = 0
    this.goal = new vec3(door.x, 0, door.z)
    this.speed = 14
    this.appear.show(false)
  }

  /** Falls on his back. squash is 1 for the sandal and 0 for the spray. */
  die(squash: number): void {
    this.act = "dying"
    this.actTime = 0
    this.goal = null
    this.flat = squash
    this.flight = null
    this.glow.show(false)
  }

  trap(centre: vec3): void {
    this.act = "trapped"
    this.actTime = 0
    this.goal = null
    this.trapCentre = new vec3(centre.x, 0, centre.z)
    this.flight = null
    this.glow.show(false)
  }

  leave(): void {
    this.act = "gone"
    this.appear.show(false)
  }

  update(dt: number): void {
    this.appear.update(dt)
    this.glow.update(dt)
    if (!this.root.enabled) return
    this.time += dt
    this.actTime += dt
    let roll = 0
    let hop = 0
    let squeeze = 1
    let curl = 0
    let twitch = 0
    let moving = false

    this.steered -= dt
    this.eating -= dt
    if (this.flight) {
      const f = this.flight
      f.age += dt
      const k = clamp01(f.age / FLIGHT_SECONDS)
      const p = vec3.lerp(f.from, f.to, smooth(k))
      p.y = Math.sin(Math.PI * k) * f.high
      this.transform.setLocalPosition(p)
      const d = f.to.sub(f.from)
      this.heading = this.turnTo(Math.atan2(d.x, d.z), dt, 9)
      if (k >= 1) this.flight = null
    } else if ((this.act === "live" || this.act === "home") && this.goal) {
      const p = this.spot
      const to = this.goal.sub(p)
      to.y = 0
      const step = this.speed * dt
      if (to.length <= step) {
        this.transform.setLocalPosition(this.goal)
        this.goal = null
      } else {
        const dir = to.normalize()
        this.transform.setLocalPosition(p.add(dir.uniformScale(step)))
        this.heading = this.turnTo(Math.atan2(dir.x, dir.z) + Math.sin(this.time * 22) * 0.12, dt, 18)
        moving = true
      }
    } else if (this.act === "trapped") {
      const a = this.actTime * 5
      const want = this.trapCentre.add(new vec3(Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9))
      this.transform.setLocalPosition(vec3.lerp(this.spot, want, follow(dt, 12)))
      this.heading = -a
      moving = this.actTime < 1.8
    } else if (this.act === "dying") {
      const wait = this.flat > 0 ? 0.28 : 0.1
      const t = clamp01((this.actTime - wait) / 0.38)
      roll = 180 * smooth(t)
      hop = Math.sin(Math.PI * t) * 3.2 + smooth(t) * 0.75
      squeeze = this.actTime < wait && this.flat > 0 ? 0.35 : 1
      const after = this.actTime - wait - 0.38
      curl = smooth(after / 1.1)
      twitch = after > 0 ? Math.max(0, 1 - after / 1.2) : 0.6
    }

    if (this.steered > 0) moving = true
    this.open += ((this.flight ? 1 : 0) - this.open) * follow(dt, 14)
    this.wash += ((this.washing && !moving && !this.flight && this.act === "live" ? 1 : 0) - this.wash) * follow(dt, 5)
    this.run += ((moving ? 1 : 0) - this.run) * follow(dt, 16)
    const up = this.act === "live" && this.mood !== "still" ? 1 : 0
    this.raise += (up - this.raise) * follow(dt, 9)
    this.transform.setLocalRotation(quat.angleAxis(this.heading, vec3.up()))
    this.body.setLocalRotation(quat.angleAxis((roll * Math.PI) / 180, vec3.forward()))
    this.body.setLocalPosition(new vec3(0, hop + Math.abs(Math.sin(this.time * 40)) * 0.06 * this.run, 0))
    if (this.open > 0.01 || this.eating > 0) {
      const nod = this.eating > 0 ? Math.abs(Math.sin(this.time * 11)) * 7 : 0
      this.body.setLocalRotation(quat.fromEulerAngles(((nod - 16 * this.open) * Math.PI) / 180, 0, 0))
    }
    for (const w of this.wings) {
      const beat = Math.sin(this.time * (w.hind ? 70 : 34)) * (w.hind ? 26 : 5)
      this.openWing(w.joint, w.side, w.hind ? 48 : 72, (w.hind ? 8 : 24) + beat)
      if (w.hind) w.joint.stretch(1 + 1.4 * this.open, 1, 1)
    }
    this.body.setLocalScale(squeeze === 1 ? vec3.one() : new vec3(1.12, squeeze, 1.12))
    this.poseLegs(curl, twitch)
    this.poseFeelers()
  }

  /** Swings a wing out by out degrees and up by up degrees, as far as he has opened them. */
  private openWing(j: Joint, side: number, out: number, up: number): void {
    j.turn(up * this.open, -side * out * this.open, 0)
  }

  private turnTo(angle: number, dt: number, rate: number): number {
    const d = Math.atan2(Math.sin(angle - this.heading), Math.cos(angle - this.heading))
    return this.heading + d * follow(dt, rate)
  }

  private poseLegs(curl: number, twitch: number): void {
    for (const leg of this.legs) {
      const c = this.time * 9 * Math.PI * 2 * 0.55 + leg.phase * Math.PI * 2
      const swing = Math.sin(c) * 24 * this.run
      const lift = Math.max(0, Math.cos(c)) * 14 * this.run
      const shake = Math.sin(this.time * 31 + leg.phase * 9 + leg.side) * 20 * twitch
      leg.hip.turn(0, swing + shake, leg.side * (lift + curl * -34 + shake * 0.4))
      leg.knee.turn(0, leg.side * curl * 30, leg.side * (curl * -62 + shake * 0.5))
    }
  }

  private poseFeelers(): void {
    const calm = this.act === "dying" ? 0.2 : 1
    for (const f of this.feelers) {
      const sway = Math.sin(this.time * 1.3 + f.side) * 7 * calm + Math.sin(this.time * 9 + f.side * 2) * 7 * this.raise
      const tucked = this.act === "trapped" ? 1 : 0
      // Washing: one feeler at a time is pulled down to his mouth and slides through it.
      const turn = 0.5 + 0.5 * Math.sin(this.time * 1.6)
      const mine = this.wash * smooth((f.side > 0 ? turn : 1 - turn) * 1.6 - 0.3)
      const pull = 0.5 + 0.5 * Math.sin(this.time * 7)
      if (mine > 0.02) {
        f.base.turn(38 * mine, sway * (1 - mine) - f.side * 26 * mine, 0)
        f.tip.turn((30 + 45 * pull) * mine, sway * 0.8 * (1 - mine) - f.side * 50 * mine, 0)
        continue
      }
      f.base.turn(-34 * this.raise - 20 * tucked, sway - f.side * (this.run * 14 + tucked * 30), 0)
      f.tip.turn(-12 * this.raise, sway * 0.8 + f.side * tucked * 120, 0)
    }
  }
}
