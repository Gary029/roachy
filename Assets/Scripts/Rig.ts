const DEG = Math.PI / 180

export function findNode(root: SceneObject, name: string): SceneObject | null {
  if (root.name === name) return root
  for (let i = 0; i < root.getChildrenCount(); i++) {
    const found = findNode(root.getChild(i), name)
    if (found) return found
  }
  return null
}

/** One movable part of a model. Angles are degrees added to its modelled pose. */
export class Joint {
  readonly transform: Transform
  private readonly rest: quat
  private readonly restScale: vec3

  constructor(root: SceneObject, name: string) {
    const node = findNode(root, name)
    if (!node) throw new Error("Model part not found: " + name)
    this.transform = node.getTransform()
    this.rest = this.transform.getLocalRotation()
    this.restScale = this.transform.getLocalScale()
  }

  turn(x: number, y: number, z: number): void {
    this.transform.setLocalRotation(this.rest.multiply(quat.fromEulerAngles(x * DEG, y * DEG, z * DEG)))
  }

  stretch(x: number, y: number, z: number): void {
    this.transform.setLocalScale(this.restScale.mult(new vec3(x, y, z)))
  }
}

/** Shows and hides an object by growing and shrinking it, so nothing pops. */
export class Appear {
  private value = 0
  private goal = 0
  readonly transform: Transform

  constructor(readonly object: SceneObject, private seconds = 0.35, private full = 1) {
    this.transform = object.getTransform()
    this.apply()
  }

  show(on: boolean): void {
    this.goal = on ? 1 : 0
    if (on) this.object.enabled = true
  }

  hideNow(): void {
    this.goal = this.value = 0
    this.apply()
  }

  get shown(): boolean {
    return this.goal === 1
  }

  set size(v: number) {
    this.full = v
    this.apply()
  }

  update(dt: number): void {
    if (this.value === this.goal) return
    const step = dt / this.seconds
    this.value = this.goal > this.value ? Math.min(1, this.value + step) : Math.max(0, this.value - step)
    this.apply()
  }

  private apply(): void {
    const v = this.value
    const s = this.goal === 1 ? 1 + 2.2 * Math.pow(v - 1, 3) + 1.2 * Math.pow(v - 1, 2) : v * v
    this.transform.setLocalScale(vec3.one().uniformScale(Math.max(0.0001, s * this.full)))
    this.object.enabled = v > 0 || this.goal === 1
  }
}

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
export const smooth = (v: number) => {
  const t = clamp01(v)
  return t * t * (3 - 2 * t)
}
/** Follow factor that feels the same at any frame rate. */
export const follow = (dt: number, rate: number) => 1 - Math.exp(-dt * rate)

export function newObject(name: string, parent: SceneObject | null): SceneObject {
  const o = global.scene.createSceneObject(name)
  if (parent) o.setParent(parent)
  return o
}
