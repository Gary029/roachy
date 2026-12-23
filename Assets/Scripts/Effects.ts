import {newObject} from "./Rig"

const MODELS = {
  star: requireAsset("../Models/Star.glb") as ObjectPrefab,
  puff: requireAsset("../Models/Puff.glb") as ObjectPrefab,
  ring: requireAsset("../Models/Ring.glb") as ObjectPrefab
}
type Kind = keyof typeof MODELS
type Bit = {kind: Kind; t: Transform; o: SceneObject; age: number; life: number; v: vec3; g: number; from: number; to: number; spin: number; live: boolean}
const POOL: {[k in Kind]: number} = {star: 18, puff: 18, ring: 3}

/** Stars, puffs and rings. A fixed pool, nothing gross. */
export class Effects {
  private readonly bits: Bit[] = []
  private readonly root: SceneObject

  constructor(parent: SceneObject) {
    this.root = newObject("Effects", parent)
    for (const kind of Object.keys(POOL) as Kind[]) {
      for (let i = 0; i < POOL[kind]; i++) {
        const o = newObject(kind + i, this.root)
        MODELS[kind].instantiate(o)
        o.enabled = false
        this.bits.push({kind, o, t: o.getTransform(), age: 0, life: 1, v: vec3.zero(), g: 0, from: 1, to: 0, spin: 0, live: false})
      }
    }
  }

  private spawn(kind: Kind, at: vec3, v: vec3, g: number, life: number, from: number, to: number): void {
    const b = this.bits.find((x) => x.kind === kind && !x.live)
    if (!b) return
    Object.assign(b, {v, g, life, from, to, age: 0, live: true, spin: (Math.random() - 0.5) * 9})
    b.t.setWorldPosition(at)
    b.t.setLocalScale(vec3.one().uniformScale(Math.max(0.001, from)))
    b.o.enabled = true
  }

  /** surface: how the ring lies, flat on a table or upright on a wall. */
  win(at: vec3, surface: quat = quat.quatIdentity()): void {
    this.spawn("ring", at.add(surface.multiplyVec3(new vec3(0, 0.4, 0))), vec3.zero(), 0, 0.7, 0.2, 2.4)
    for (const b of this.bits) if (b.kind === "ring") b.t.setWorldRotation(surface)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      const out = 13 + (i % 3) * 5
      this.spawn("star", at.add(new vec3(0, 1.5, 0)), new vec3(Math.cos(a) * out, 26 + (i % 4) * 7, Math.sin(a) * out * 0.7), -62, 0.95, 1, 0)
    }
  }

  puffs(at: vec3, count = 7): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2
      this.spawn("puff", at.add(new vec3(0, 0.8, 0)), new vec3(Math.cos(a) * 9, 4 + (i % 2) * 3, Math.sin(a) * 9), 0, 0.6, 0.7, 0.1)
    }
  }

  /** One puff of spray from the nozzle to the cockroach. */
  mist(from: vec3, to: vec3): void {
    const life = 0.42
    const off = new vec3((Math.random() - 0.5) * 7, Math.random() * 3, (Math.random() - 0.5) * 7)
    this.spawn("puff", from, to.add(off).sub(from).uniformScale(1 / life), 0, life, 0.15, 1.7)
  }

  clear(): void {
    for (const b of this.bits) {
      b.live = false
      b.o.enabled = false
    }
  }

  update(dt: number, camera: vec3): void {
    for (const b of this.bits) {
      if (!b.live) continue
      b.age += dt
      const k = b.age / b.life
      if (k >= 1) {
        b.live = false
        b.o.enabled = false
        continue
      }
      b.v.y += b.g * dt
      const p = b.t.getWorldPosition().add(b.v.uniformScale(dt))
      b.t.setWorldPosition(p)
      let s = b.from + (b.to - b.from) * (b.kind === "ring" ? 1 - (1 - k) * (1 - k) : k)
      if (b.kind === "star") s = b.from * Math.min(1, k * 8) * Math.min(1, (1 - k) * 2.5)
      b.t.setLocalScale(b.kind === "ring" ? new vec3(s, Math.max(0.01, 1 - k), s) : vec3.one().uniformScale(Math.max(0.001, s)))
      if (b.kind === "star") {
        const d = camera.sub(p)
        b.t.setWorldRotation(quat.angleAxis(Math.atan2(d.x, d.z), vec3.up()).multiply(quat.angleAxis(b.spin * b.age, vec3.forward())))
      }
    }
  }
}
