import {Effects} from "./Effects"
import {Place, SurfacePad} from "./Place"
import {RealCockroach} from "./RealCockroach"
import {Appear, newObject} from "./Rig"
import {RoachyGuide} from "./RoachyGuide"
import {Spot} from "./Rules/WalkRules"
import {Sounds} from "./Sounds"

const DOT = requireAsset("../Models/Dot.glb") as ObjectPrefab

/** What a brave step can use. */
export interface Game {
  readonly world: SceneObject
  readonly camera: SceneObject
  readonly place: Place
  readonly pad: SurfacePad
  readonly guide: RoachyGuide
  readonly effects: Effects
  readonly sounds: Sounds
  readonly roach: RealCockroach
  readonly progress: ProgressUI
  readonly house: Appear
  /** How much bigger cockroaches are here than on a table close by. */
  readonly bigger: number
  /** The user's head, seen on the surface. */
  readonly user: Spot
  /** Any movement in m/s, in every direction. For steps where you stand still. */
  readonly moving: number
  /** Where a cockroach runs when you rush: always farther from you, all the way there, and not on top of another one. */
  escape(me: Spot, taken?: Spot[]): Spot | null
  /** What to do now. It stays, and comes back after a note. */
  task(words: string): void
  /** A short answer to something you did. */
  note(words: string, seconds?: number): void
  after(seconds: number, run: () => void): void
  /** The step is done: stars, a cheer and back to the brave steps. */
  win(line: string): void
  newCockroach(x: number, z: number): void
  log(words: string): void
}

export interface Step {
  /** Rushing makes the cockroach run off. */
  readonly scares: boolean
  /** You rushed. Return true if he should not run from you now. */
  rushed?(): boolean
  /** Where he must be when the step begins. Without it any spot will do. */
  start?(): Spot
  begin(): void
  update(dt: number): void
  end(): void
}

/** Pebbles in a circle that light up one by one. */
export class ProgressUI {
  private readonly root: SceneObject
  private readonly dots: Appear[] = []
  private readonly transform: Transform
  private count = 0
  private lit = 0

  constructor(parent: SceneObject, private sounds: Sounds) {
    this.root = newObject("Progress", parent)
    this.transform = this.root.getTransform()
    for (let i = 0; i < 10; i++) {
      const o = newObject("Dot" + i, this.root)
      DOT.instantiate(o)
      this.dots.push(new Appear(o, 0.35))
    }
  }

  start(count: number, radius: number): void {
    this.count = count
    this.lit = 0
    this.dots.forEach((d, i) => {
      const a = (i / count) * Math.PI * 2
      d.transform.setLocalPosition(new vec3(Math.sin(a) * radius, 0.1, -Math.cos(a) * radius))
      d.size = 0.6
      d.hideNow()
      d.show(i < count)
    })
  }

  /** part from 0 to 1. */
  set(part: number, around: Spot): void {
    this.transform.setLocalPosition(new vec3(around.x, 0, around.z))
    const lit = Math.floor(part * this.count + 1e-6)
    if (lit > this.lit) this.sounds.play("tick")
    this.lit = lit
  }

  get done(): number {
    return this.lit
  }

  hide(): void {
    for (const d of this.dots) d.show(false)
  }

  update(dt: number): void {
    this.dots.forEach((d, i) => {
      if (d.shown) d.size = d.full + ((i < this.lit ? 1.5 : 0.6) - d.full) * Math.min(1, dt * 9)
      d.update(dt)
    })
  }
}
