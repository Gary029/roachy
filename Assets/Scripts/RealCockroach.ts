import {Appear, Joint, clamp01, follow, newObject, smooth} from "./Rig"
import {Mood, Spot} from "./Rules/WalkRules"

const MODEL = requireAsset("../Models/Cockroach.glb") as ObjectPrefab
const RUN_SPEED = 75

type Act = "live" | "dying" | "trapped" | "gone"

/** The realistic cockroach: 4 cm long, still, alert, running, dying or trapped. */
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

  constructor(parent: SceneObject) {
    this.root = newObject("RealCockroach", parent)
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
    this.appear = new Appear(this.root, 0.3)
  }

  get position(): vec3 {
    return this.transform.getWorldPosition()
  }

  get alive(): boolean {
    return this.act === "live"
  }

  get running(): boolean {
    return this.goal !== null
  }

  place(at: vec3, headingDegrees: number): void {
    this.act = "live"
    this.actTime = 0
    this.goal = null
    this.mood = "still"
    this.flat = 0
    this.raise = this.run = 0
    this.heading = (headingDegrees * Math.PI) / 180
    this.transform.setWorldPosition(at)
    this.body.setLocalPosition(vec3.zero())
    this.appear.show(true)
  }

  react(mood: Mood): void {
    this.mood = mood
  }

  runTo(spot: Spot): void {
    this.goal = new vec3(spot.x, this.position.y, spot.z)
  }

  /** Falls on his back. squash is 1 for the sandal and 0 for the spray. */
  die(squash: number): void {
    this.act = "dying"
    this.actTime = 0
    this.goal = null
    this.flat = squash
  }

  trap(centre: vec3): void {
    this.act = "trapped"
    this.actTime = 0
    this.goal = null
    this.trapCentre = new vec3(centre.x, this.position.y, centre.z)
  }

  leave(): void {
    this.act = "gone"
    this.appear.show(false)
  }

  update(dt: number): void {
    this.appear.update(dt)
    if (!this.root.enabled) return
    this.time += dt
    this.actTime += dt
    let roll = 0
    let hop = 0
    let squeeze = 1
    let curl = 0
    let twitch = 0
    let moving = false

    if (this.act === "live" && this.goal) {
      const p = this.position
      const to = this.goal.sub(p)
      to.y = 0
      const step = RUN_SPEED * dt
      if (to.length <= step) {
        this.transform.setWorldPosition(this.goal)
        this.goal = null
      } else {
        const dir = to.normalize()
        this.transform.setWorldPosition(p.add(dir.uniformScale(step)))
        this.heading = this.turnTo(Math.atan2(dir.x, dir.z) + Math.sin(this.time * 22) * 0.12, dt, 18)
        moving = true
      }
    } else if (this.act === "trapped") {
      const a = this.actTime * 5
      const want = this.trapCentre.add(new vec3(Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9))
      this.transform.setWorldPosition(vec3.lerp(this.position, want, follow(dt, 12)))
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

    this.run += ((moving ? 1 : 0) - this.run) * follow(dt, 16)
    const up = this.act === "live" && this.mood !== "still" ? 1 : 0
    this.raise += (up - this.raise) * follow(dt, 9)
    this.transform.setWorldRotation(quat.angleAxis(this.heading, vec3.up()))
    this.body.setLocalRotation(quat.angleAxis((roll * Math.PI) / 180, vec3.forward()))
    this.body.setLocalPosition(new vec3(0, hop + Math.abs(Math.sin(this.time * 40)) * 0.06 * this.run, 0))
    this.body.setLocalScale(squeeze === 1 ? vec3.one() : new vec3(1.12, squeeze, 1.12))
    this.poseLegs(curl, twitch)
    this.poseFeelers()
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
      f.base.turn(-34 * this.raise - 20 * tucked, sway - f.side * (this.run * 14 + tucked * 30), 0)
      f.tip.turn(-12 * this.raise, sway * 0.8 + f.side * tucked * 120, 0)
    }
  }
}
