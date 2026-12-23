import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {InteractorEvent} from "InteractionKit.lspkg/Core/Interactor/InteractorEvent"
import {Interactor} from "InteractionKit.lspkg/Core/Interactor/Interactor"
import {AREAS, Area, PlaceKind, placeKind} from "./Rules/PlaceRules"
import {Spot} from "./Rules/WalkRules"
import {Appear, follow, newObject} from "./Rig"

const DASH = requireAsset("../Models/Dash.glb") as ObjectPrefab
const DASH_EVERY = 8
const TABLE = requireAsset("../Models/Table.glb") as ObjectPrefab
const CURSOR = requireAsset("../Models/Cursor.glb") as ObjectPrefab

/**
 * The surface you play on. Everything on it uses local places:
 * x to your right, y away from the surface, z towards you (down on a wall).
 */
export class Place {
  readonly root: SceneObject
  readonly transform: Transform
  kind: PlaceKind = "table"
  area: Area = AREAS.table
  /** Which side his house is on: 1 is right. Always the side away from you, so going home never leads to you. */
  side = 1
  private readonly edge: SceneObject
  private readonly edgeLook: Appear
  private readonly pretend: Appear

  constructor(parent: SceneObject) {
    this.root = newObject("Place", parent)
    this.transform = this.root.getTransform()
    this.edge = newObject("Edge", this.root)
    this.edgeLook = new Appear(this.edge, 0.4)
    const table = newObject("PretendTable", this.root)
    const model = TABLE.instantiate(table).getTransform()
    model.setLocalScale(model.getLocalScale().mult(new vec3(0.62, 0.62, 0.56)))
    model.setLocalPosition(new vec3(0, -0.1, 0))
    this.pretend = new Appear(table, 0.4)
  }

  set(kind: PlaceKind, at: vec3, normal: vec3, eye: vec3, pretend = false): void {
    this.kind = kind
    this.area = AREAS[kind]
    const up = kind === "wall" ? new vec3(normal.x, 0, normal.z).normalize() : vec3.up()
    const flat = new vec3(eye.x - at.x, 0, eye.z - at.z)
    const front = kind === "wall" ? vec3.down() : flat.length > 1 ? flat.normalize() : vec3.forward()
    this.transform.setWorldPosition(at)
    this.transform.setWorldRotation(quat.lookAt(front, up))
    for (const c of this.edge.children.slice()) c.destroy()
    const {x, z} = this.area
    const dash = (px: number, pz: number, turn: number) => {
      const o = DASH.instantiate(this.edge).getTransform()
      o.setLocalPosition(new vec3(px, 0.1, pz))
      o.setLocalRotation(quat.angleAxis(turn, vec3.up()))
    }
    const across = Math.round((x * 2) / DASH_EVERY)
    const along = Math.round((z * 2) / DASH_EVERY)
    for (let i = 0; i < across; i++) for (const s of [-1, 1]) dash(-x + ((i + 0.5) * 2 * x) / across, s * z, 0)
    for (let i = 0; i < along; i++) for (const s of [-1, 1]) dash(s * x, -z + ((i + 0.5) * 2 * z) / along, Math.PI / 2)
    this.edgeLook.hideNow()
    this.edgeLook.show(true)
    this.pretend.show(pretend)
  }

  show(on: boolean): void {
    this.edgeLook.show(on)
    if (!on) this.pretend.show(false)
  }

  update(dt: number): void {
    this.edgeLook.update(dt)
    this.pretend.update(dt)
  }

  world(x: number, y: number, z: number): vec3 {
    return this.transform.getWorldTransform().multiplyPoint(new vec3(x, y, z))
  }

  local(p: vec3): vec3 {
    return this.transform.getInvertedWorldTransform().multiplyPoint(p)
  }

  /** Where a ray meets the surface, as a local place. */
  hit(start: vec3, dir: vec3): vec3 | null {
    const up = this.transform.up
    const down = dir.dot(up)
    if (down > -0.02) return null
    const t = this.transform.getWorldPosition().sub(start).dot(up) / down
    return t > 0 && t < 600 ? this.local(start.add(dir.uniformScale(t))) : null
  }

  /** The doorstep of his house. */
  get home(): Spot {
    return {x: this.side * this.area.x * 0.62, z: -this.area.z * 0.25}
  }
}

export type Found = {kind: PlaceKind; at: vec3; normal: vec3}

/** Looks for real floors, tables and walls in the middle of your view. */
export class PlaceFinder {
  found: Found | null = null
  /** Seconds without any surface. */
  lost = 0
  private readonly root: SceneObject
  private readonly look: Appear
  private readonly transform: Transform
  private session: HitTestSession | null = null
  private wait = 0
  private on = false
  private time = 0

  constructor(parent: SceneObject) {
    this.root = newObject("PlaceCursor", parent)
    this.transform = this.root.getTransform()
    const spin = newObject("CursorLook", this.root)
    CURSOR.instantiate(spin)
    this.look = new Appear(spin, 0.2)
  }

  start(): void {
    this.on = true
    this.found = null
    this.lost = 0
    try {
      if (!this.session) {
        const world = require("LensStudio:WorldQueryModule") as WorldQueryModule
        const options = HitTestSessionOptions.create()
        options.filter = true
        this.session = world.createHitTestSessionWithOptions(options)
      }
      this.session.start()
    } catch (e) {
      print("ROACHY no surface finder: " + e)
      this.session = null
      this.lost = 99
    }
  }

  stop(): void {
    this.on = false
    this.found = null
    this.look.show(false)
    if (this.session) this.session.stop()
  }

  update(dt: number, camera: Transform): void {
    this.look.update(dt)
    if (!this.on) return
    this.time += dt
    this.wait -= dt
    this.lost += dt
    const eye = camera.getWorldPosition()
    if (this.wait <= 0 && this.session) {
      this.wait = 0.08
      this.session.hitTest(eye.add(camera.back.uniformScale(20)), eye.add(camera.back.uniformScale(520)), (hit) => this.answer(hit ?? null, eye))
    }
    if (this.lost > 0.6) this.found = null
    // It opens right on the surface and only then starts to follow.
    const k = this.look.object.enabled ? follow(dt, 12) : 1
    if (this.look.shown !== (this.found !== null)) this.look.show(this.found !== null)
    if (!this.found) return
    const n = this.found.normal
    const front = Math.abs(n.y) > 0.8 ? new vec3(eye.x - this.found.at.x, 0, eye.z - this.found.at.z).normalize() : vec3.down()
    this.transform.setWorldPosition(vec3.lerp(this.transform.getWorldPosition(), this.found.at.add(n.uniformScale(0.6)), k))
    this.transform.setWorldRotation(quat.slerp(this.transform.getWorldRotation(), quat.lookAt(front, n), k))
    this.transform.setLocalScale(vec3.one().uniformScale(1 + Math.sin(this.time * 4) * 0.04))
  }

  private answer(hit: WorldQueryHitTestResult | null, eye: vec3): void {
    if (!hit || !this.on) return
    const kind = placeKind(hit.normal.y, eye.y - hit.position.y)
    if (!kind) return
    this.lost = 0
    this.found = {kind, at: hit.position, normal: hit.normal}
  }
}

/** Lets you point at the surface and pinch it, for crumbs and the torch. */
export class SurfacePad {
  onPress: (at: vec3) => void = () => {}
  private readonly root: SceneObject
  private readonly box: BoxShape
  private readonly collider: ColliderComponent
  private readonly interactable: Interactable
  private holder: Interactor | null = null

  constructor(private place: Place) {
    this.root = newObject("SurfacePad", place.root)
    const hit = newObject("PadHit", this.root)
    this.collider = hit.createComponent("Physics.ColliderComponent") as ColliderComponent
    this.box = Shape.createBoxShape()
    this.collider.shape = this.box
    this.collider.fitVisual = false
    this.interactable = this.root.createComponent(Interactable.getTypeName()) as Interactable
    this.interactable.colliders = [this.collider]
    this.interactable.enableInstantDrag = true
    this.show(false)
  }

  listen(): void {
    this.interactable.onTriggerStart.add((e: InteractorEvent) => {
      if (this.holder) return
      this.holder = e.interactor
      const p = this.point
      if (p) this.onPress(p)
    })
    const end = (e: InteractorEvent) => {
      if (e.interactor === this.holder) this.holder = null
    }
    this.interactable.onTriggerEnd.add(end)
    this.interactable.onTriggerEndOutside.add(end)
    this.interactable.onTriggerCanceled.add(end)
  }

  show(on: boolean): void {
    this.holder = null
    if (on) {
      // A little bigger than the play area, so a point just outside still gets an answer.
      this.box.size = new vec3(this.place.area.x * 2 + 16, 1, this.place.area.z * 2 + 16)
      this.collider.shape = this.box
    }
    this.root.enabled = on
  }

  get open(): boolean {
    return this.root.enabled
  }

  /** Where you point while you pinch, as a local place. Null when you don't pinch. */
  get point(): vec3 | null {
    if (!this.holder) return null
    const start = this.holder.startPoint
    const dir = this.holder.direction
    return start && dir ? this.place.hit(start, dir) : null
  }
}
