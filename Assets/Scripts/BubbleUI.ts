import {RoundedRectangle} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"
import {Appear, newObject} from "./Rig"

const PANEL = new vec4(0.05, 0.3, 0.29, 0.94)
const EDGE = new vec4(1, 0.93, 0.78, 1)
const INK = new vec4(1, 0.97, 0.9, 1)

/** Roachy's text bubble. Light text, and it grows with distance so it stays readable. */
export class BubbleUI {
  readonly appear: Appear
  private readonly root: SceneObject
  private readonly holder: SceneObject
  private readonly label: Text
  private readonly plate: RoundedRectangle
  private left = 0

  constructor(parent: SceneObject) {
    this.root = newObject("Bubble", parent)
    this.holder = newObject("BubbleBody", this.root)
    this.plate = newObject("Plate", this.holder).createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    this.plate.size = new vec2(26, 9)
    this.plate.cornerRadius = 2.6
    this.plate.backgroundColor = PANEL
    this.plate.border = true
    this.plate.borderSize = 0.22
    this.plate.borderColor = EDGE
    const t = newObject("Words", this.holder)
    t.getTransform().setLocalPosition(new vec3(0, 0, 0.4))
    this.label = t.createComponent("Component.Text") as Text
    this.label.size = 76
    this.label.textFill.color = INK
    this.label.horizontalAlignment = HorizontalAlignment.Center
    this.label.verticalAlignment = VerticalAlignment.Center
    this.label.horizontalOverflow = HorizontalOverflow.Wrap
    this.label.verticalOverflow = VerticalOverflow.Overflow
    this.label.layoutRect = Rect.create(-11.8, 11.8, -5, 5)
    this.appear = new Appear(this.holder, 0.22)
  }

  get text(): string {
    return this.appear.shown ? this.label.text : ""
  }

  /** seconds 0 keeps it until the next line. */
  say(words: string, seconds = 0): void {
    this.label.text = words
    this.appear.hideNow()
    this.appear.show(true)
    this.left = seconds > 0 ? seconds : 1e9
    const lines = Math.ceil(words.length / 22)
    this.plate.size = new vec2(26, 3 + lines * 3)
  }

  hide(): void {
    this.appear.show(false)
  }

  update(dt: number, above: vec3, camera: vec3): void {
    this.left -= dt
    if (this.left <= 0) this.hide()
    this.appear.update(dt)
    const d = camera.sub(above)
    const size = Math.max(0.85, Math.min(2.4, d.length / 125))
    const t = this.root.getTransform()
    t.setWorldPosition(above.add(new vec3(6 * size, 5.5 * size, 0)))
    t.setLocalScale(vec3.one().uniformScale(size))
    t.setWorldRotation(quat.lookAt(d.normalize(), vec3.up()))
  }
}
