import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {addContentToElement} from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import {RoundedRectangleVisual} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangleVisual"
import {Appear, follow, newObject} from "./Rig"
import {ToolKind} from "./Rules/ToolRules"

const MINI: {[k in ToolKind]: ObjectPrefab} = {
  sandal: requireAsset("../Models/Sandal.glb") as ObjectPrefab,
  spray: requireAsset("../Models/SprayCan.glb") as ObjectPrefab,
  cup: requireAsset("../Models/Cup.glb") as ObjectPrefab
}
const POINTER = requireAsset("../Models/Arrow.glb") as ObjectPrefab
export const TOOL_NAMES: {[k in ToolKind]: string} = {sandal: "Sandal", spray: "Spray", cup: "Cup"}

/** Same teal and cream as Roachy's bubble, brighter when you aim at it. */
function paint(v: RoundedRectangleVisual): void {
  const cream = new vec4(1, 0.93, 0.78, 1)
  v.defaultBaseType = v.hoveredBaseType = v.triggeredBaseType = "Color"
  v.baseDefaultColor = new vec4(0.06, 0.36, 0.34, 1)
  v.baseHoveredColor = new vec4(0.1, 0.58, 0.53, 1)
  v.baseTriggeredColor = new vec4(0.86, 0.46, 0.16, 1)
  v.defaultHasBorder = v.hoveredHasBorder = v.triggeredHasBorder = true
  v.defaultBorderType = v.hoveredBorderType = v.triggeredBorderType = "Color"
  v.defaultBorderSize = 0.12
  v.hoveredBorderSize = v.triggeredBorderSize = 0.24
  v.borderDefaultColor = v.borderHoveredColor = v.borderTriggeredColor = cream
}

export function makeButton(name: string, parent: SceneObject, words: string, size: vec3, onPress: () => void, atOnce = false): SceneObject {
  const o = newObject(name, parent)
  const b = o.createComponent(Button.getTypeName()) as Button
  b.setVariant({theme: "System3", shape: "Rectangle", style: "Primary"})
  b.size = size
  b.initialize()
  paint(b.visual as RoundedRectangleVisual)
  addContentToElement(o, {text: words})
  if (atOnce) b.onTriggerDown.add(() => onPress())
  else b.onTriggerUp.add(() => onPress())
  return o
}

/** Sandal, Spray and Cup in one row, with a small model over each. */
export class ToolButtonsUI {
  readonly appear: Appear
  onPick: (kind: ToolKind) => void = () => {}
  private readonly minis = {} as {[k in ToolKind]: Transform}
  private readonly hint: Appear
  private hinted: ToolKind | null = null
  private time = 0
  private readonly xs: {[k in ToolKind]: number} = {sandal: -10, spray: 0, cup: 10}

  constructor(parent: SceneObject, at: vec3) {
    const root = newObject("ToolButtons", parent)
    root.getTransform().setWorldPosition(at)
    for (const kind of ["sandal", "spray", "cup"] as ToolKind[]) {
      const slot = newObject("Slot " + kind, root)
      slot.getTransform().setLocalPosition(new vec3(this.xs[kind], 0, 0))
      const b = makeButton("Pick " + kind, slot, TOOL_NAMES[kind], new vec3(9, 6, 1), () => this.onPick(kind))
      b.getTransform().setLocalRotation(quat.angleAxis((-38 * Math.PI) / 180, vec3.right()))
      const mini = newObject("Mini " + kind, slot)
      const m = MINI[kind].instantiate(mini)
      m.getTransform().setLocalPosition(kind === "cup" ? new vec3(0, -4.8, 0) : vec3.zero())
      const t = mini.getTransform()
      t.setLocalPosition(new vec3(0, 6.2, -2.4))
      t.setLocalScale(vec3.one().uniformScale(kind === "sandal" ? 0.24 : 0.34))
      this.minis[kind] = t
    }
    const hint = newObject("Hint", root)
    POINTER.instantiate(hint).getTransform().setLocalRotation(quat.angleAxis(Math.PI, vec3.forward()))
    this.hint = new Appear(hint, 0.25, 0.8)
    this.appear = new Appear(root, 0.35)
  }

  /** Points at the button to press next. */
  point(kind: ToolKind | null): void {
    this.hinted = kind
    this.hint.show(kind !== null)
  }

  update(dt: number): void {
    this.time += dt
    this.appear.update(dt)
    this.hint.update(dt)
    for (const kind of Object.keys(this.minis) as ToolKind[]) {
      const tilt = kind === "sandal" ? 0.9 : 0.15
      this.minis[kind].setLocalRotation(quat.angleAxis(Math.sin(this.time * 0.9 + this.xs[kind]) * 0.5, vec3.up()).multiply(quat.angleAxis(tilt, vec3.right())))
    }
    if (this.hinted) {
      const p = this.hint.transform.getLocalPosition()
      const want = new vec3(this.xs[this.hinted], 13 + Math.sin(this.time * 6) * 0.9, -2)
      this.hint.transform.setLocalPosition(vec3.lerp(p, want, follow(dt, 12)))
    }
  }
}

/** A small button that stays in the upper right of your view and follows slowly. */
export class CornerButtonUI {
  readonly appear: Appear
  private readonly root: SceneObject
  private placed = false

  constructor(name: string, parent: SceneObject, words: string, size: vec3, private offset: vec3, onPress: () => void, atOnce = false) {
    this.root = newObject(name + "Follower", parent)
    const body = newObject(name + "Body", this.root)
    makeButton(name, body, words, size, onPress, atOnce)
    this.appear = new Appear(body, 0.25)
  }

  update(dt: number, camera: Transform): void {
    this.appear.update(dt)
    const goal = camera.getWorldTransform().multiplyPoint(this.offset)
    const t = this.root.getTransform()
    const p = this.placed ? vec3.lerp(t.getWorldPosition(), goal, follow(dt, 7)) : goal
    this.placed = true
    t.setWorldPosition(p)
    t.setWorldRotation(quat.lookAt(camera.getWorldPosition().sub(p).normalize(), vec3.up()))
  }
}

/** Points to the cockroach when he is out of view. */
export class FinderArrowUI {
  private readonly appear: Appear
  private time = 0

  constructor(parent: SceneObject) {
    const root = newObject("FinderArrow", parent)
    POINTER.instantiate(root)
    this.appear = new Appear(root, 0.25)
  }

  get shown(): boolean {
    return this.appear.shown
  }

  update(dt: number, camera: Transform, target: vec3 | null): void {
    this.time += dt
    let out = false
    if (target) {
      const p = camera.getInvertedWorldTransform().multiplyPoint(target)
      const ahead = -p.z
      const edge = 0.285
      out = ahead <= 0 || Math.abs(p.x) > ahead * edge || Math.abs(p.y) > ahead * edge
      if (out) {
        const flat = new vec3(p.x, p.y, 0)
        const dir = flat.length > 0.01 ? flat.normalize() : vec3.right()
        const r = 13 + Math.sin(this.time * 6) * 0.8
        this.appear.transform.setWorldPosition(camera.getWorldTransform().multiplyPoint(new vec3(dir.x * r, dir.y * r, -60)))
        this.appear.transform.setWorldRotation(camera.getWorldRotation().multiply(quat.angleAxis(Math.atan2(-dir.x, dir.y), vec3.forward())))
      }
    }
    if (out !== this.appear.shown) this.appear.show(out)
    this.appear.update(dt)
  }
}
