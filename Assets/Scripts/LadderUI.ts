import {makeButton} from "./ButtonsUI"
import {Appear, follow, newObject} from "./Rig"

const BADGE = requireAsset("../Models/Badge.glb") as ObjectPrefab
const POINTER = requireAsset("../Models/Arrow.glb") as ObjectPrefab

/** The brave steps, from calm to hard. You can pick any of them. */
export class LadderUI {
  readonly appear: Appear
  onPick: (step: number) => void = () => {}
  private readonly root: Transform
  private readonly badges: Appear[] = []
  private readonly hint: Appear
  private next = 0
  private time = 0
  private readonly slots: vec3[] = []
  private readonly title: Text

  constructor(parent: SceneObject, names: string[]) {
    const root = newObject("Ladder", parent)
    this.root = root.getTransform()
    const body = newObject("LadderBody", root)
    const title = newObject("LadderTitle", body)
    title.getTransform().setLocalPosition(new vec3(0, 14.5, 0))
    const t = title.createComponent("Component.Text") as Text
    t.text = "Pick a brave step"
    t.size = 92
    this.title = t
    t.textFill.color = new vec4(1, 0.97, 0.9, 1)
    names.forEach((name, i) => {
      // Two columns, read from left to right.
      const at = new vec3(i % 2 ? 10.8 : -10.8, 8 - Math.floor(i / 2) * 7.2, 0)
      this.slots.push(at)
      const slot = newObject("Slot step " + (i + 1), body)
      slot.getTransform().setLocalPosition(at)
      makeButton("Step " + (i + 1), slot, i + 1 + "  " + name, new vec3(20, 6, 1), () => this.onPick(i))
      const badge = newObject("Badge " + (i + 1), body)
      badge.getTransform().setLocalPosition(at.add(new vec3(8.6, 0.9, 1.6)))
      BADGE.instantiate(badge)
      this.badges.push(new Appear(badge, 0.4))
    })
    const hint = newObject("LadderHint", body)
    POINTER.instantiate(hint)
    this.hint = new Appear(hint, 0.25, 0.7)
    this.appear = new Appear(body, 0.35)
  }

  /** at: the middle of the menu. again: the step to point at, or -1 for the first one without a star. */
  open(at: vec3, eye: vec3, done: boolean[], again = -1): void {
    this.root.setWorldPosition(at)
    // Always looks the same size, from near or far.
    this.root.setLocalScale(vec3.one().uniformScale(Math.min(1, at.distance(eye) / 112)))
    this.root.setWorldRotation(quat.lookAt(eye.sub(at).normalize(), vec3.up()))
    done.forEach((d, i) => this.badges[i].show(d))
    this.next = again >= 0 ? again : done.indexOf(false)
    this.title.text = done.indexOf(false) < 0 ? "Six stars! Play any step" : "Pick a brave step"
    this.hint.show(this.next >= 0)
    if (this.next >= 0) this.hint.transform.setLocalPosition(this.hintPlace())
    this.appear.show(true)
  }

  private hintPlace(): vec3 {
    const left = this.next % 2 === 0
    const s = this.slots[this.next]
    this.hint.transform.setLocalRotation(quat.angleAxis(((left ? -90 : 90) * Math.PI) / 180, vec3.forward()))
    return new vec3(s.x + (left ? -1 : 1) * (13.4 + Math.sin(this.time * 6) * 0.7), s.y, 0.5)
  }

  update(dt: number): void {
    this.time += dt
    this.appear.update(dt)
    this.hint.update(dt)
    for (const b of this.badges) b.update(dt)
    if (this.next >= 0) this.hint.transform.setLocalPosition(vec3.lerp(this.hint.transform.getLocalPosition(), this.hintPlace(), follow(dt, 12)))
  }
}
