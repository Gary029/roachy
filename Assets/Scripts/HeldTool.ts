import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {InteractorEvent} from "InteractionKit.lspkg/Core/Interactor/InteractorEvent"
import {Interactor} from "InteractionKit.lspkg/Core/Interactor/Interactor"
import {IK} from "InteractionKit.lspkg/IK"
import {Place} from "./Place"
import {ToolKind} from "./Rules/ToolRules"

/** Where things are this frame. */
export type HoldFrame = {
  dt: number
  camera: Transform
  /** The cockroach, in the world and on the surface. */
  target: vec3
  spot: vec3
  place: Place
}

/**
 * One tool in the hand. It rests in front of you, and while you pinch it, it follows
 * your pointer on an upright plane through the cockroach. So moving your hand down
 * brings the tool down. Close hands move it directly.
 */
export class HeldTool {
  readonly interactable: Interactable
  readonly transform: Transform
  onGrab: () => void = () => {}
  onRelease: () => void = () => {}
  /** Rest place relative to the head: right, up, forward (cm). */
  rest = new vec3(15, -15, 62)
  /** 0 at rest, 1 fully grabbed. Visuals use it to turn the cup over or tilt the sandal. */
  grab = 0
  /** Freezes the tool where it is, for example a cup over the cockroach. */
  pinned = false
  /** Turns the front of the tool to the cockroach, for the spray. */
  aims = false
  /** 0 to 1 while you aim at it. */
  hover = 0
  private hovered = false
  private holder: Interactor | null = null
  private fresh = true

  constructor(readonly kind: ToolKind, readonly root: SceneObject, colliderSize: vec3, colliderCentre: vec3) {
    this.transform = root.getTransform()
    const hit = global.scene.createSceneObject("Hit")
    hit.setParent(root)
    hit.layer = root.layer
    hit.getTransform().setLocalPosition(colliderCentre)
    const collider = hit.createComponent("Physics.ColliderComponent") as ColliderComponent
    const box = Shape.createBoxShape()
    box.size = colliderSize
    collider.shape = box
    collider.fitVisual = false
    this.interactable = root.createComponent(Interactable.getTypeName()) as Interactable
    this.interactable.colliders = [collider]
    this.interactable.enableInstantDrag = true
    // The other hand may point at it too; whoever pinches first holds it.
    this.interactable.allowMultipleInteractors = true
  }

  /** Call from OnStartEvent. */
  listen(): void {
    this.interactable.onTriggerStart.add((e: InteractorEvent) => {
      if (this.holder) return
      this.holder = e.interactor
      this.onGrab()
    })
    const end = (e: InteractorEvent) => {
      if (!this.holder || e.interactor !== this.holder) return
      this.holder = null
      this.onRelease()
    }
    this.interactable.onHoverEnter.add(() => (this.hovered = true))
    this.interactable.onHoverExit.add(() => (this.hovered = false))
    this.interactable.onTriggerEnd.add(end)
    this.interactable.onTriggerEndOutside.add(end)
    this.interactable.onTriggerCanceled.add(end)
  }

  get held(): boolean {
    return this.holder !== null
  }

  show(on: boolean): void {
    this.root.enabled = on
    this.holder = null
    this.hovered = false
    this.pinned = false
    this.grab = 0
    this.fresh = true
  }

  update(f: HoldFrame, follow: boolean): void {
    this.hover += ((this.hovered && !this.held ? 1 : 0) - this.hover) * Math.min(1, f.dt * 14)
    if (this.pinned) return
    const lifted = this.held && follow
    this.grab += ((lifted ? 1 : 0) - this.grab) * Math.min(1, f.dt * 12)
    const goal = lifted ? this.pointerGoal(f) : this.restGoal(f)
    const rate = this.fresh ? 1 : Math.min(1, f.dt * (lifted ? 22 : 11))
    this.fresh = false
    this.transform.setWorldPosition(vec3.lerp(this.transform.getWorldPosition(), goal, rate))
    if (this.aims) {
      this.transform.setWorldRotation(quat.lookAt(goal.sub(f.target).normalize(), vec3.up()))
      return
    }
    if (f.place.kind === "wall" && this.grab > 0.02) {
      // Turns from upright in the hand to flat against the wall.
      const back = f.camera.getWorldPosition().sub(goal)
      const upright = quat.angleAxis(Math.atan2(back.x, back.z), vec3.up())
      this.transform.setWorldRotation(quat.slerp(upright, f.place.transform.getWorldRotation(), this.grab))
      return
    }
    const flat = f.camera.getWorldPosition().sub(goal)
    this.transform.setWorldRotation(quat.angleAxis(Math.atan2(flat.x, flat.z), vec3.up()))
  }

  private restGoal(f: HoldFrame): vec3 {
    // On glasses the tool sits in the tracked hand. The preview has no hand, so it uses a fixed place.
    if (!global.deviceInfoSystem.isEditor()) {
      const hand = IK.HandInputData.getDominantHand()
      if (hand.isTracked()) return hand.indexTip.position.add(hand.thumbTip.position).uniformScale(0.5)
    }
    return f.camera.getWorldTransform().multiplyPoint(new vec3(this.rest.x, this.rest.y, -this.rest.z))
  }

  private pointerGoal(f: HoldFrame): vec3 {
    const start = this.holder!.startPoint
    const dir = this.holder!.direction
    if (!start || !dir) return this.transform.getWorldPosition()
    if (f.place.kind === "wall") return this.onWall(start, dir, f)
    if (start.distance(f.target) < 35) return this.aboveTable(start, f)
    const n = f.camera.getWorldPosition().sub(f.target)
    n.y = 0
    const away = n.normalize()
    const slope = dir.dot(away)
    if (slope > -0.05) return this.transform.getWorldPosition()
    const t = Math.min(320, f.target.sub(start).dot(away) / slope)
    return this.aboveTable(start.add(dir.uniformScale(t)), f)
  }

  /** On a wall, pointing above him holds the tool off the wall, and coming down brings it onto him. */
  private onWall(start: vec3, dir: vec3, f: HoldFrame): vec3 {
    const at = f.place.hit(start, dir)
    if (!at) return this.transform.getWorldPosition()
    const lift = Math.max(0, Math.min(45, f.spot.z - at.z))
    return f.place.world(at.x, lift, lift > 0 ? f.spot.z - lift * 0.5 : at.z)
  }

  private aboveTable(p: vec3, f: HoldFrame): vec3 {
    const low = f.place.transform.getWorldPosition().y
    return new vec3(p.x, Math.max(low, Math.min(low + 70, p.y)), p.z)
  }
}
