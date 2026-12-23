import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {Appear, Joint, follow, newObject, smooth} from "./Rig"

const MODEL = requireAsset("../Models/Roachy.glb") as ObjectPrefab

export type RoachyAct = "idle" | "wave" | "beckon" | "cheer" | "wash"
const LASTS: {[k in RoachyAct]: number} = {idle: 1e9, wave: 2.6, beckon: 2.4, cheer: 2, wash: 2.2}

/** Roachy, the cute guide. About 20 cm tall, never a target. */
export class RoachyGuide {
  readonly root: SceneObject
  readonly appear: Appear
  readonly interactable: Interactable
  onPinched: () => void = () => {}
  private readonly transform: Transform
  private readonly model: Transform
  private readonly j: {[name: string]: Joint} = {}
  private act: RoachyAct = "idle"
  private actTime = 0
  private time = 0
  private talk = 0
  private blink = 2
  private walkTo: vec3 | null = null
  private walking = 0
  private yaw = 0
  private hover = 0
  private hovered = false
  private mix: {[k in RoachyAct]: number} = {idle: 1, wave: 0, beckon: 0, cheer: 0, wash: 0}

  constructor(parent: SceneObject) {
    this.root = newObject("RoachyGuide", parent)
    this.transform = this.root.getTransform()
    const body = newObject("Body", this.root)
    this.model = body.getTransform()
    const model = MODEL.instantiate(body)
    for (const n of ["Head_pivot", "Antenna_L_pivot", "Antenna_R_pivot", "Wing_L_pivot", "Wing_R_pivot", "Leg_L_pivot", "Leg_R_pivot", "ArmLow_L_pivot", "ArmLow_R_pivot", "ArmTop_L_pivot", "ArmTop_R_pivot", "Eyes", "Smile"]) {
      this.j[n.replace("_pivot", "")] = new Joint(model, n)
    }
    const hit = newObject("Hit", this.root)
    hit.getTransform().setLocalPosition(new vec3(0, 9, 0))
    const collider = hit.createComponent("Physics.ColliderComponent") as ColliderComponent
    const box = Shape.createBoxShape()
    box.size = new vec3(12, 18, 10)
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

  place(at: vec3): void {
    this.transform.setWorldPosition(at)
    this.walkTo = null
    this.act = "idle"
  }

  go(to: vec3): void {
    this.walkTo = to
  }

  play(act: RoachyAct): void {
    this.act = act
    this.actTime = 0
  }

  say(seconds: number): void {
    this.talk = seconds
  }

  update(dt: number, user: vec3): void {
    this.appear.update(dt)
    if (!this.root.enabled) return
    this.time += dt
    this.actTime += dt
    if (this.actTime > LASTS[this.act]) this.play("idle")
    for (const k of Object.keys(this.mix) as RoachyAct[]) this.mix[k] += ((k === this.act ? 1 : 0) - this.mix[k]) * follow(dt, 10)

    let faceDir = user.sub(this.position)
    if (this.walkTo) {
      const to = this.walkTo.sub(this.position)
      to.y = 0
      const step = 15 * dt
      if (to.length <= step) {
        this.transform.setWorldPosition(this.walkTo)
        this.walkTo = null
      } else {
        this.transform.setWorldPosition(this.position.add(to.normalize().uniformScale(step)))
        faceDir = to
      }
    }
    this.walking += ((this.walkTo ? 1 : 0) - this.walking) * follow(dt, 10)
    const want = Math.atan2(faceDir.x, faceDir.z)
    this.yaw += Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)) * follow(dt, 6)
    this.pose(dt)
  }

  private pose(dt: number): void {
    const t = this.time
    const {wave, beckon, cheer, wash} = this.mix
    const j = this.j
    const step = Math.sin(t * 11)
    const jump = Math.abs(Math.sin(this.actTime * 7)) * 4 * cheer
    const breathe = Math.sin(t * 2.1)
    this.hover += ((this.hovered ? 1 : 0) - this.hover) * follow(dt, 14)
    this.transform.setWorldRotation(quat.angleAxis(this.yaw + smooth(this.actTime / 0.9) * Math.PI * 2 * (this.act === "cheer" ? 1 : 0), vec3.up()))
    this.model.setLocalPosition(new vec3(0, jump + Math.abs(step) * 0.5 * this.walking, 0))
    const land = 1 - 0.07 * cheer * Math.max(0, 1 - jump / 1.2)
    const grow = 1 + 0.07 * this.hover
    this.model.setLocalScale(new vec3(grow, grow * (1 + breathe * 0.012) * land, grow))
    this.model.setLocalRotation(quat.fromEulerAngles(0, 0, step * 0.06 * this.walking))

    j.Head.turn(6 * wash + breathe * 1.2 - 6 * cheer, Math.sin(t * 0.7) * 5 * (1 - wash), Math.sin(t * 1.1) * 3 + 5 * wave + 7 * wash * Math.sin(t * 8))
    const sway = Math.sin(t * 1.7) * 7
    const stroke = 0.5 + 0.5 * Math.sin(t * 9)
    j.Antenna_L.turn(sway + cheer * Math.sin(t * 19) * 14 + wash * (20 + stroke * 40), 0, sway * 0.6 - wash * 18)
    j.Antenna_R.turn(-sway * 0.8 + cheer * Math.cos(t * 19) * 14 + wash * (20 + (1 - stroke) * 40), 0, sway * 0.5 + wash * 18)
    const flutter = Math.sin(t * 46) * 12 * cheer
    j.Wing_L.turn(0, 0, -(16 * cheer + flutter))
    j.Wing_R.turn(0, 0, 16 * cheer + flutter)
    j.Leg_L.turn(step * 32 * this.walking, 0, 0)
    j.Leg_R.turn(-step * 32 * this.walking, 0, 0)
    // The right top arm is modelled raised, so idle turns it down.
    const rightUp = Math.min(1, wave + cheer + beckon + wash)
    j.ArmTop_R.turn(-20 * beckon * (1 + Math.sin(t * 8)) - 25 * wash, 0, -95 * (1 - rightUp) + (wave * 20 + cheer * 14) * Math.sin(t * 10) + 24 * wash * stroke)
    j.ArmTop_L.turn(-35 * wash, 0, -(105 * cheer + 112 * wash) - 14 * cheer * Math.sin(t * 10) - 24 * wash * (1 - stroke) - breathe * 2)
    j.ArmLow_L.turn(step * 18 * this.walking, 0, -45 * cheer - breathe * 2)
    j.ArmLow_R.turn(-step * 18 * this.walking, 0, 45 * cheer + breathe * 2)

    this.blink -= dt
    if (this.blink < -0.13) this.blink = 2 + Math.random() * 2.5
    j.Eyes.stretch(1, this.blink < 0 ? 0.12 : 1 - 0.5 * wash, 1)
    this.talk = Math.max(0, this.talk - dt)
    const chat = this.talk > 0 ? Math.abs(Math.sin(t * 13)) : 0
    j.Smile.stretch(1 + 0.1 * cheer, 1 + chat * 0.8 + 0.5 * cheer, 1)
  }
}
