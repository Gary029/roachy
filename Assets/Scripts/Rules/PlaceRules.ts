// Plain rules for the surface you play on. No Lens Studio types, so Node can replay them.
import type {Spot} from "./WalkRules"

export type PlaceKind = "floor" | "table" | "wall"
export type Area = {x: number; z: number}

/** Half of the play area in cm: x to the side, z towards you (down on a wall). */
export const AREAS: {[k in PlaceKind]: Area} = {
  floor: {x: 40, z: 28},
  table: {x: 27, z: 17},
  wall: {x: 34, z: 24}
}

/** Level surfaces this far under your eyes (cm) count as the floor. A coffee table is about 140 below, a floor 160 or more. */
export const FLOOR_BELOW = 152

/** normalUp: how much the surface faces up, 1 is level. Null means it is too slanted to play on. */
export function placeKind(normalUp: number, belowEyes: number): PlaceKind | null {
  if (normalUp > 0.85) return belowEyes >= FLOOR_BELOW ? "floor" : "table"
  if (Math.abs(normalUp) < 0.3) return "wall"
  return null
}

/** The most a cockroach may ever head for you: 0 is sideways, 1 is straight at you. */
export const TOWARDS_YOU = 0.3

/** How directly a move from me to goal heads for the user, from -1 (away) to 1 (straight at them). */
export function towardsUser(me: Spot, goal: Spot, user: Spot): number {
  const mx = goal.x - me.x
  const mz = goal.z - me.z
  const ux = user.x - me.x
  const uz = user.z - me.z
  const l = Math.hypot(mx, mz) * Math.hypot(ux, uz)
  return l < 1e-6 ? 0 : (mx * ux + mz * uz) / l
}

/** Bends a direction so it never heads for the user. Returns a unit direction, or zero if nothing is left. */
export function bendAway(dir: Spot, me: Spot, user: Spot): Spot {
  const ux = user.x - me.x
  const uz = user.z - me.z
  const far = Math.hypot(ux, uz)
  const l = Math.hypot(dir.x, dir.z)
  if (l < 1e-6) return {x: 0, z: 0}
  const d = {x: dir.x / l, z: dir.z / l}
  if (far < 1e-6) return d
  const n = {x: ux / far, z: uz / far}
  const at = d.x * n.x + d.z * n.z
  if (at <= TOWARDS_YOU) return d
  const side = {x: d.x - n.x * at, z: d.z - n.z * at}
  const s = Math.hypot(side.x, side.z)
  if (s < 1e-3) return {x: 0, z: 0}
  const k = Math.sqrt(1 - TOWARDS_YOU * TOWARDS_YOU) / s
  return {x: n.x * TOWARDS_YOU + side.x * k, z: n.z * TOWARDS_YOU + side.z * k}
}

export const inside = (p: Spot, a: Area, edge = 0): Spot => ({
  x: Math.max(-a.x + edge, Math.min(a.x - edge, p.x)),
  z: Math.max(-a.z + edge, Math.min(a.z - edge, p.z))
})
