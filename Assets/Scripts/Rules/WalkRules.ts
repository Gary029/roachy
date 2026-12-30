// Plain rules for how the cockroach reacts to walking. No Lens Studio types, so Node can replay them.

export const WALK_RULES = {
  /** Speeds in metres per second, averaged over windowSeconds. */
  slowBelow: 0.6,
  rushAbove: 1.2,
  windowSeconds: 0.5,
  /** After a run he settles again when you were calm for this long. */
  settleSeconds: 2,
  /** Stepping back or sideways counts this much, so backing off never scares him into a run. */
  notCloser: 0.45,
  /** A single frame faster than this is a tracking jump, not walking. */
  jumpAbove: 6
}

/** Level head speed in m/s, averaged over the last half second. */
export class SpeedMeter {
  private steps: {dt: number; metres: number}[] = []
  private lastX = 0
  private lastZ = 0
  private started = false

  reset(): void {
    this.steps = []
    this.started = false
  }

  /** x and z in centimetres. With a target, only walking up to it counts in full. */
  step(dt: number, x: number, z: number, target: Spot | null = null): number {
    if (dt <= 0) return this.speed
    let metres = this.started ? Math.hypot(x - this.lastX, z - this.lastZ) / 100 : 0
    if (metres / dt > WALK_RULES.jumpAbove) metres = 0
    if (target && this.started) {
      const closer = Math.hypot(this.lastX - target.x, this.lastZ - target.z) - Math.hypot(x - target.x, z - target.z)
      if (closer < metres * 100 * 0.3) metres *= WALK_RULES.notCloser
    }
    this.lastX = x
    this.lastZ = z
    this.started = true
    this.steps.push({dt, metres})
    let time = this.steps.reduce((sum, s) => sum + s.dt, 0)
    while (this.steps.length > 1 && time - this.steps[0].dt >= WALK_RULES.windowSeconds) time -= this.steps.shift()!.dt
    return this.speed
  }

  get speed(): number {
    let time = 0
    let metres = 0
    for (const s of this.steps) {
      time += s.dt
      metres += s.metres
    }
    return metres / Math.max(time, WALK_RULES.windowSeconds)
  }
}

export type Mood = "still" | "alert" | "run"

/** Still while you are slow, alert in between, runs when you rush, settles after two calm seconds. */
export class NerveRules {
  mood: Mood = "still"
  private calm = 0

  reset(): void {
    this.mood = "still"
    this.calm = 0
  }

  step(dt: number, speed: number): Mood {
    this.calm = speed < WALK_RULES.slowBelow ? this.calm + dt : 0
    if (speed > WALK_RULES.rushAbove) this.mood = "run"
    else if (this.mood === "run") {
      if (this.calm >= WALK_RULES.settleSeconds) this.mood = "still"
    } else this.mood = speed < WALK_RULES.slowBelow ? "still" : "alert"
    return this.mood
  }
}

export type Spot = {x: number; z: number}

const distance = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z)

/** The nearest free place that is farther from you, with a straight way there that is never nearer to you. Null means he is cornered. */
export function escapeSpot(me: Spot, you: Spot | Spot[], places: Spot[], taken: Spot[] = []): Spot | null {
  const users = Array.isArray(you) ? you : [you]
  // Setting off sideways or away means every step of a straight run is farther than the one before.
  const setsOffAway = (p: Spot, u: Spot) => (p.x - me.x) * (u.x - me.x) + (p.z - me.z) * (u.z - me.z) <= 0
  const away = (p: Spot) => users.every((u) => setsOffAway(p, u) && distance(p, u) > distance(me, u) + 0.5)
  const better = places.filter((p) => distance(p, me) > 8 && away(p) && taken.every((t) => distance(t, p) > 6))
  better.sort((a, b) => distance(a, me) - distance(b, me))
  return better.length ? better[0] : null
}
