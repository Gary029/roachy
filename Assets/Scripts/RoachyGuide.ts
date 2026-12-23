import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {Appear, Joint, Spring, clamp01, follow, newObject, smooth} from "./Rig"

const MODEL = requireAsset("../Models/Roachy.glb") as ObjectPrefab

export type RoachyAct = "idle" | "wave" | "beckon" | "cheer" | "wash" | "giggle" | "point" | "scared" | "highFive" | "stretch" | "bye"
const LASTS: {[k in RoachyAct]: number} = {idle: 1e9, wave: 2.4, beckon: 2.4, cheer: 2.2, wash: 2.8, giggle: 1.5, point: 2.2, scared: 1.8, highFive: 1.5, stretch: 2.4, bye: 1.6}
const ACTS = Object.keys(LASTS) as RoachyAct[]
const DEG = 180 / Math.PI
const LINKS = 5

type Feeler = {side: number; joints: Joint[]; swing: Spring[]; nod: Spring[]}

/**
 * Roachy, the cute guide. About 20 cm tall, never a target.
 * One skinned mesh on a rig of 36 bones, all posed here: layered acts, a head and eyes that
 * follow what he looks at, squash and stretch on springs, and feelers that trail behind.
 */
export class RoachyGuide {
  readonly root: SceneObject
  readonly appear: Appear
  readonly interactable: Interactable
  onPinched: () => void = () => {}
  /** You looked at him for a moment, the first time since you looked away. */
  onLookedAt: () => void = () => {}
  /** He looks here. Null means he looks at you. */
  watch: vec3 | null = null
  private readonly transform: Transform
  private readonly model: Transform
  private readonly j: {[name: string]: Joint} = {}
  private readonly feelers: Feeler[] = []
  private readonly mix = {} as {[k in RoachyAct]: number}
  private act: RoachyAct = "idle"
  private actTime = 0
  private time = 0
  private talk = 0
  private blink = 2
  private walkTo: vec3 | null = null
  private walking = 0
  private pace = 17
  private landsFloating = false
  private yaw = 0
  private hover = 0
  private hovered = false
  private fidget = 6
  private seen = 0
  private wasSeen = false
  private near = 0
  private floats = false
  private floating = 0
  private headYaw = 0
  private headPitch = 0
  private eyeX = 0
  private eyeY = 0
  private lastYaw = 0
  private lastPlace = vec3.zero()
  private readonly squash = new Spring(210, 13)
  private readonly lean = new Spring(90, 9)

  constructor(parent: SceneObject) {
    this.root = newObject("RoachyGuide", parent)
    this.transform = this.root.getTransform()
    const body = newObject("Body", this.root)
    this.model = body.getTransform()
    const model = MODEL.instantiate(body)
    for (const n of ["Hips", "Chest", "Head", "Eyes", "Gaze", "Smile", "Wing_L", "Wing_R", "ArmTop_R3"]) this.j[n] = new Joint(model, n)
    for (const s of ["L", "R"]) for (const n of ["ArmTop_", "ArmLow_", "Leg_", "Cercus_"]) for (const i of [1, 2]) this.j[n + s + i] = new Joint(model, n + s + i)
    for (const [s, side] of [["L", -1], ["R", 1]] as [string, number][]) {
      const f: Feeler = {side, joints: [], swing: [], nod: []}
      for (let i = 0; i < LINKS; i++) {
        f.joints.push(new Joint(model, "Feeler_" + s + (i + 1)))
        // Softer towards the tip, so the end arrives last.
        f.swing.push(new Spring(150 - i * 20, 9 - i))
        f.nod.push(new Spring(150 - i * 20, 9 - i))
      }
      this.feelers.push(f)
    }
    for (const a of ACTS) this.mix[a] = a === "idle" ? 1 : 0
    const hit = newObject("Hit", this.root)
    hit.getTransform().setLocalPosition(new vec3(0, 9, 0))
    const collider = hit.createComponent("Physics.ColliderComponent") as ColliderComponent
    const box = Shape.createBoxShape()
    box.size = new vec3(13, 19, 11)
    collider.shape = box
    this.interactable = this.root.createComponent(Interactable.getTypeName()) as Interactable
    this.interactable.colliders = [collider]
    this.appear = new Appear(this.root, 0.45)
  }

  listen(): void {
    this.interactable.onTriggerEnd.add(() => this.onPinched())
    this.interactable.onHoverEnter.add(() => (this.hovered = true))
    this.interactable.onHoverExit.add(() => (this.hovered = false))
  }

  get position(): vec3 {
    return this.transform.getWorldPosition()
  }

  get isWalking(): boolean {
    return this.walkTo !== null
  }

  get doing(): RoachyAct {
    return this.act
  }

  /** floats: he flutters next to a wall instead of standing. */
  place(at: vec3, floats = false): void {
    this.transform.setWorldPosition(at)
    this.lastPlace = at
    this.floats = floats
    this.walkTo = null
    this.act = "idle"
    this.watch = null
  }

  /** landsFloating: whether he flutters (at a wall) or stands when he gets there. */
  go(to: vec3, speed = 17, landsFloating = this.floats): void {
    this.walkTo = to
    this.pace = speed
    this.landsFloating = landsFloating
  }

  /** Flies along beside your view while you look for a place. */
  flyAlong(to: vec3, dt: number): void {
    this.floats = true
    this.walkTo = null
    this.transform.setWorldPosition(vec3.lerp(this.position, to, follow(dt, 3.5)))
  }

  play(act: RoachyAct): void {
    this.act = act
    this.actTime = 0
    this.fidget = 5 + Math.random() * 4
    // A little dip before every move.
    if (act !== "idle") this.squash.kick(act === "cheer" || act === "giggle" ? -3.4 : -1.8)
  }

  say(seconds: number): void {
    this.talk = seconds
  }

  update(dt: number, camera: Transform): void {
    this.appear.update(dt)
    if (!this.root.enabled) return
    const user = camera.getWorldPosition()
    this.time += dt
    this.actTime += dt
    if (this.actTime > LASTS[this.act]) this.play("idle")
    for (const k of ACTS) this.mix[k] += ((k === this.act ? 1 : 0) - this.mix[k]) * follow(dt, 10)
    this.notice(dt, camera, user)

    const target = this.watch ?? user
    const to = target.sub(this.position)
    let faceDir = user.sub(this.position)
    if (this.walkTo) {
      const go = this.walkTo.sub(this.position)
      const step = this.pace * dt
      if (go.length <= step) {
        this.transform.setWorldPosition(this.walkTo)
        this.walkTo = null
        this.floats = this.landsFloating
        this.squash.kick(-2)
      } else {
        this.transform.setWorldPosition(this.position.add(go.normalize().uniformScale(step)))
        faceDir = go
      }
    }
    this.walking += ((this.walkTo && !this.floats ? 1 : 0) - this.walking) * follow(dt, 10)
    this.floating += ((this.floats ? 1 : 0) - this.floating) * follow(dt, 6)

    // The body faces you and turns part of the way to what he watches. Eyes go first, then the head.
    const face = Math.atan2(faceDir.x, faceDir.z)
    const there = Math.atan2(to.x, to.z)
    const off = wrap(there - face)
    const want = this.walkTo ? face : face + Math.max(-0.7, Math.min(0.7, off)) * 0.35
    this.yaw += wrap(want - this.yaw) * follow(dt, 6)
    const lookYaw = Math.max(-55, Math.min(55, wrap(there - this.yaw) * DEG))
    const lookPitch = Math.max(-42, Math.min(32, -Math.atan2(to.y - 14, Math.hypot(to.x, to.z)) * DEG))
    this.eyeX += (Math.max(-1, Math.min(1, (lookYaw - this.headYaw) / 22)) - this.eyeX) * follow(dt, 22)
    this.eyeY += (Math.max(-1, Math.min(1, -(lookPitch - this.headPitch) / 18)) - this.eyeY) * follow(dt, 22)
    // While he watches the cockroach his eyes do most of it, and his face stays turned up to you.
    const part = this.watch && !this.walkTo ? 0.35 : 1
    const you = user.sub(this.position)
    const youYaw = Math.max(-55, Math.min(55, wrap(Math.atan2(you.x, you.z) - this.yaw) * DEG))
    const youPitch = Math.max(-42, Math.min(32, -Math.atan2(you.y - 14, Math.hypot(you.x, you.z)) * DEG))
    this.headYaw += (youYaw + (lookYaw - youYaw) * part - this.headYaw) * follow(dt, 7)
    this.headPitch += (youPitch + (lookPitch - youPitch) * part - this.headPitch) * follow(dt, 7)
    this.pose(dt)
  }

  /** Eye contact, coming close, and small idle moves so he is never frozen. */
  private notice(dt: number, camera: Transform, user: vec3): void {
    const head = this.position.add(new vec3(0, 12, 0))
    const to = head.sub(user)
    const looking = to.normalize().dot(camera.back) > 0.985
    this.seen = looking ? this.seen + dt : 0
    if (this.seen > 0.7 && !this.wasSeen) {
      this.wasSeen = true
      this.onLookedAt()
    }
    if (!looking) this.wasSeen = false
    this.near += ((to.length < 48 ? 1 : 0) - this.near) * follow(dt, 4)
    this.fidget -= dt
    if (this.fidget < 0 && this.act === "idle" && !this.walkTo) this.play(Math.random() < 0.5 ? "stretch" : "wash")
  }

  private pose(dt: number): void {
    const t = this.time
    const a = this.actTime
    const {wave, beckon, cheer, wash, giggle, point, scared, highFive, stretch, bye} = this.mix
    const j = this.j
    const step = Math.sin(t * 11)
    const w = this.walking
    const breathe = Math.sin(t * 2.1)
    this.hover += ((this.hovered ? 1 : 0) - this.hover) * follow(dt, 14)

    // Jumps: stretch on the way up, squash on landing.
    const beat = (a * 2.2) % 1
    const air = cheer * (this.act === "cheer" ? Math.sin(Math.PI * beat) : 0)
    const landed = this.act === "cheer" && beat < dt * 2.2 * 1.5 && a > 0.2
    if (landed) this.squash.kick(-3)
    const s = Math.max(-0.22, Math.min(0.22, this.squash.step(dt, 0.1 * air + 0.05 * stretch * Math.sin(Math.PI * clamp01(a / 2.4)) - 0.07 * scared)))
    const float = this.floating * (3 + Math.sin(t * 2.6) * 1.2)
    const shake = giggle * Math.sin(t * 34) * 2.6 + scared * Math.sin(t * 46) * 1.6
    const spin = this.act === "cheer" ? smooth((a - 0.05) / 0.8) * Math.PI * 2 : 0
    this.transform.setWorldRotation(quat.angleAxis(this.yaw + spin, vec3.up()))
    this.model.setLocalPosition(new vec3(step * 0.35 * w, air * 4.5 + Math.abs(step) * 0.6 * w + float, 0))
    this.model.setLocalRotation(quat.fromEulerAngles((this.floating * 0.12 - 0.1 * this.near) * 1, 0, step * 0.07 * w))
    const grow = 1 + 0.07 * this.hover
    this.model.setLocalScale(vec3.one().uniformScale(grow))
    j.Hips.stretch(1 - s * 0.6, 1 + s + breathe * 0.012, 1 - s * 0.6)
    j.Hips.turn(4 * w - 5 * this.near + 6 * scared, 0, step * 4 * w + shake)
    j.Chest.turn(5 * w - 4 * cheer - 8 * stretch + 10 * wash + 5 * bye * Math.sin(Math.PI * clamp01(a / 1.2)) * 4, 5 * point, -step * 3 * w - 6 * point + 4 * beckon * Math.sin(t * 8))

    const lean = this.lean.step(dt, 5 * wave + 6 * giggle * Math.sin(t * 9) + 7 * wash * Math.sin(t * 3.2))
    const curious = 5 * Math.sin(t * 0.6) * (1 - w)
    j.Head.turn(this.headPitch * 0.8 + breathe * 1.2 - 8 * cheer + 8 * wash - 14 * stretch + 10 * scared - 6 * giggle, this.headYaw * (1 - 0.6 * wash), lean + curious)

    this.moveFeelers(dt, step)

    // Wings: folded, a flutter when happy, and steady beats while he floats.
    const flap = Math.max(this.floating, cheer)
    const beatWing = Math.sin(t * 46) * 16 * flap
    const open = 34 * this.floating + 24 * cheer + 26 * stretch
    j.Wing_L.turn(0, 0, -(open + beatWing))
    j.Wing_R.turn(0, 0, open + beatWing)

    // Legs with ankles that stay flat, dangling while he floats.
    for (const [s2, side] of [["L", 1], ["R", -1]] as [string, number][]) {
      const swing = step * side * 34 * w + Math.sin(t * 2.6 + side) * 10 * this.floating
      const lift = Math.max(0, Math.cos(t * 11) * side) * 14 * w
      j["Leg_" + s2 + "1"].turn(swing - lift, 0, 0)
      j["Leg_" + s2 + "2"].turn(-swing * 0.7 + lift + 22 * this.floating, 0, 0)
      j["Cercus_" + s2 + "1"].turn(0, Math.sin(t * 3 + side) * 8, 0)
      j["Cercus_" + s2 + "2"].turn(0, Math.sin(t * 3 + side - 0.8) * 14, 0)
    }
    this.moveArms(t, a, step)

    this.blink -= dt
    if (this.blink < -0.13) this.blink = 2 + Math.random() * 2.5
    const shut = this.blink < 0 ? 0.88 : 0
    // Happy eyes close into arcs, scared eyes open wide.
    j.Eyes.stretch(1 + 0.08 * scared, Math.max(0.12, 1 - shut - 0.6 * giggle - 0.45 * wash - 0.4 * cheer - 0.5 * stretch + 0.12 * scared), 1)
    j.Gaze.shift(this.eyeX * GAZE, this.eyeY * GAZE * 0.7, 0)
    this.talk = Math.max(0, this.talk - dt)
    const chat = this.talk > 0 ? Math.abs(Math.sin(t * 13) * Math.sin(t * 5.3 + 1)) : 0
    j.Smile.stretch(1 + 0.12 * cheer + 0.1 * giggle - 0.3 * scared, 1 + chat * 0.9 + 0.5 * cheer + 0.4 * giggle + 0.5 * stretch - 0.2 * scared, 1)
  }

  private moveArms(t: number, a: number, step: number): void {
    const {wave, beckon, cheer, wash, giggle, point, scared, highFive, stretch, bye} = this.mix
    const j = this.j
    const w = this.walking
    const breathe = Math.sin(t * 2.1)
    const stroke = 0.5 + 0.5 * Math.sin(t * 9)
    // The right top arm is modelled raised, so resting turns it down.
    const up = Math.min(1, wave + cheer + beckon + wash + point + scared + highFive + stretch + bye)
    j.ArmTop_R1.turn(-28 * beckon - 42 * wash - 40 * scared - 70 * highFive - 12 * wave, -30 * point, -92 * (1 - up) - 52 * point + 24 * stretch + 14 * cheer * Math.sin(t * 10) - 30 * giggle)
    // The hand follows the elbow a moment later.
    j.ArmTop_R2.turn(-34 * beckon * (1 + Math.sin(t * 8)) * 0.6 - 26 * wash * stroke, 0, 26 * (wave + bye) * Math.sin(t * 9) + 22 * point + 38 * wash + 46 * scared - step * 10 * w)
    j.ArmTop_R3.turn(0, 0, 24 * (wave + bye) * Math.sin(t * 9 - 0.7) + 20 * cheer * Math.sin(t * 10 - 0.7))
    j.ArmTop_L1.turn(-42 * wash - 40 * scared, 0, -(112 * cheer + 104 * wash + 92 * scared + 96 * stretch) - 14 * cheer * Math.sin(t * 10) + 24 * giggle - breathe * 2)
    j.ArmTop_L2.turn(-26 * wash * (1 - stroke), 0, -40 * wash - 48 * scared - 18 * cheer * Math.sin(t * 10 - 0.7) + step * 10 * w)
    j.ArmLow_L1.turn(step * 24 * w, 0, -45 * cheer - 30 * stretch - breathe * 3 + 16 * giggle)
    j.ArmLow_R1.turn(-step * 24 * w, 0, 45 * cheer + 30 * stretch + breathe * 3 - 16 * giggle)
    j.ArmLow_L2.turn(0, 0, -14 * Math.sin(t * 2.1 - 0.8) - 20 * cheer * Math.sin(t * 10 - 0.6))
    j.ArmLow_R2.turn(0, 0, 14 * Math.sin(t * 2.1 - 0.8) + 20 * cheer * Math.sin(t * 10 - 0.6))
  }

  /** Every link chases the one before it, so a turn or a hop runs along the feeler like a wave. */
  private moveFeelers(dt: number, step: number): void {
    const {cheer, wash, giggle, scared, stretch} = this.mix
    const t = this.time
    const place = this.position
    const h = Math.max(0.004, dt)
    const turnSpeed = wrap(this.yaw - this.lastYaw) / h
    const v = place.sub(this.lastPlace).uniformScale(1 / h)
    const ahead = v.x * Math.sin(this.yaw) + v.z * Math.cos(this.yaw)
    this.lastYaw = this.yaw
    this.lastPlace = place
    const drag = Math.max(-16, Math.min(16, turnSpeed * 7))
    const blow = Math.max(-14, Math.min(14, ahead * 0.6))
    for (const f of this.feelers) {
      const stroke = 0.5 + 0.5 * Math.sin(t * 5 + (f.side > 0 ? 0 : Math.PI))
      let side = Math.sin(t * 1.7 + f.side) * 4 + drag + f.side * (5 * cheer * Math.sin(t * 13) - 9 * scared) + giggle * Math.sin(t * 17) * 7
      let nod = Math.sin(t * 1.25 + f.side * 0.7) * 5 - blow + step * 2 * this.walking + 13 * scared - 9 * stretch - 6 * cheer + wash * (13 + 11 * stroke)
      for (let i = 0; i < LINKS; i++) {
        side = f.swing[i].step(dt, side)
        nod = f.nod[i].step(dt, nod)
        f.joints[i].turn(nod, 0, side + f.side * wash * -7)
      }
    }
  }
}

/** How far the pupils travel, in the model's own units. */
const GAZE = 0.0016

function wrap(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a))
}
