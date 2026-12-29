// Plain rules for the brave steps. No Lens Studio types, so Node can replay them.
import type {Area, PlaceKind} from "./PlaceRules"
import {TOWARDS_YOU, bendAway, inside, towardsUser} from "./PlaceRules"
import type {Spot} from "./WalkRules"

const distance = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z)

/** Where he waits before a step that leads him home: on the side away from his house. He is there before you walk up. */
export function startSpot(step: "crumbs" | "light", kind: PlaceKind, area: Area, side: number): Spot {
  if (step === "crumbs") return {x: -side * area.x * (kind === "wall" ? 0.35 : 0.6), z: area.z * 0.45}
  // On a wall Roachy floats in front of it, so he starts further from him.
  return {x: side * area.x * (kind === "wall" ? -0.27 : -0.55), z: area.z * 0.4}
}

/** The swarm: his cousins come out behind him, never nearer to you than he is, and none behind Roachy. */
export function cousinSpots(kind: PlaceKind, area: Area, side: number): Spot[] {
  const clear = kind === "wall" ? 0.28 : 0
  return [[-0.1, 0.15], [0, -0.6], [-0.3, -0.35]].map(([x, z]) => ({x: side * (clear + x) * area.x, z: z * area.z}))
}

/** Stay calm: the ring fills only while you stand still. Moving pauses it and never takes anything away. */
export const CALM = {seconds: 20, stillBelow: 0.25}
export class CalmRules {
  time = 0
  still = true

  step(dt: number, speed: number): boolean {
    this.still = speed < CALM.stillBelow
    if (this.still) this.time = Math.min(CALM.seconds, this.time + dt)
    return this.time >= CALM.seconds
  }

  get part(): number {
    return this.time / CALM.seconds
  }
}

/** How it felt decides his size next time, so nobody has to jump to life size. 0 is life size. */
export type Feeling = "easy" | "okay" | "scary"
export const SIZES = [1, 0.75, 0.55]
export function nextSize(level: number, felt: Feeling): number {
  const to = level + (felt === "scary" ? 1 : felt === "easy" ? -1 : 0)
  return Math.max(0, Math.min(SIZES.length - 1, to))
}

/** Lights out: he walks away from the light, and goes in when he is near his door. */
export const LIGHT = {fears: 17, speed: 17, homeRange: 9}
export function fleeLight(me: Spot, light: Spot | null, user: Spot, home: Spot, area: Area, dt: number): {at: Spot; moved: boolean; home: boolean} {
  if (distance(me, home) < LIGHT.homeRange) return {at: me, moved: false, home: true}
  if (!light || distance(me, light) > LIGHT.fears) return {at: me, moved: false, home: false}
  let away = {x: me.x - light.x, z: me.z - light.z}
  if (Math.hypot(away.x, away.z) < 0.5) away = {x: home.x - me.x, z: home.z - me.z}
  const l = Math.hypot(away.x, away.z)
  // Close to his house he also turns to it a little, so the last bit is not fiddly.
  const near = distance(me, home)
  const pull = near < 24 ? 0.9 : 0.25
  const dir = bendAway({x: away.x / l + ((home.x - me.x) / near) * pull, z: away.z / l + ((home.z - me.z) / near) * pull}, me, user)
  const go = LIGHT.speed * dt
  const at = inside({x: me.x + dir.x * go, z: Math.max(Math.min(home.z, me.z), me.z + dir.z * go)}, area, 2)
  return {at, moved: distance(at, me) > go * 0.1, home: false}
}

/** Crumb trail: he smells a crumb this far away, and never walks to one that is on your side. */
export const CRUMBS = {smells: 28, needed: 3, homeRange: 34, nearest: 5}
export type CrumbAnswer = "good" | "too far" | "too close" | "towards you" | "off the edge"
export function checkCrumb(me: Spot, crumb: Spot, user: Spot, area: Area): CrumbAnswer {
  if (Math.abs(crumb.x) > area.x || Math.abs(crumb.z) > area.z) return "off the edge"
  const d = distance(me, crumb)
  if (d < CRUMBS.nearest) return "too close"
  if (towardsUser(me, crumb, user) > TOWARDS_YOU) return "towards you"
  return d > CRUMBS.smells ? "too far" : "good"
}

/** Flying: a hop around you at the same distance, never nearer. side is -1 or 1. Null if there is no room. */
export const FLIGHT = {flights: 3, calmBelow: 0.6, metres: 0.26}
export function flightSpot(me: Spot, user: Spot, area: Area, side: number, hop: number): Spot | null {
  const r = distance(me, user)
  if (r < 1) return null
  const a = (side * Math.min(hop, r)) / r
  const dx = me.x - user.x
  const dz = me.z - user.z
  const k = 1.01
  const p = {x: user.x + (dx * Math.cos(a) - dz * Math.sin(a)) * k, z: user.z + (dx * Math.sin(a) + dz * Math.cos(a)) * k}
  const q = inside(p, area, 3)
  return distance(q, user) >= r - 0.5 && distance(q, me) > hop * 0.4 ? q : null
}
