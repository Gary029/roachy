// Plain rules for the three tools. No Lens Studio types, so Node can replay them.

export type ToolKind = "sandal" | "spray" | "cup"

export const TOOL_RULES = {
  /** The tool must first be lifted this high above the table (cm). */
  liftHeight: 7,
  /** At or below this height the tool touches the table (cm). */
  contactHeight: 1.6,
  /** How far from the cockroach's centre the tool still covers it (cm). */
  sandalReach: 7.5,
  cupReach: 6,
  /** Coming down this much further away is a near miss. Beyond that you are only carrying the tool. */
  nearMiss: 9,
  /** Spray works from this close (cm), and this far off the middle of your view (degrees). */
  sprayRange: 165,
  sprayAngle: 32,
  /** Sandal and cup need you to have walked up (cm, level distance). */
  walkUpRange: 165
}

export type LowerResult = "none" | "miss" | "hit"

/** Watches one tool being lifted and brought down. Hand speed is not measured. */
export class LowerWatcher {
  private lifted = false

  reset(): void {
    this.lifted = false
  }

  get isLifted(): boolean {
    return this.lifted
  }

  /** height: tool above the table. offset: level distance to the cockroach. */
  step(height: number, offset: number, reach: number): LowerResult {
    if (height >= TOOL_RULES.liftHeight) {
      this.lifted = true
      return "none"
    }
    if (!this.lifted || height > TOOL_RULES.contactHeight) return "none"
    this.lifted = false
    if (offset <= reach) return "hit"
    return offset <= reach + TOOL_RULES.nearMiss ? "miss" : "none"
  }
}

export type SprayResult = "hit" | "too far" | "look at him"

export function sprayCheck(distance: number, angleDegrees: number): SprayResult {
  if (distance > TOOL_RULES.sprayRange) return "too far"
  if (angleDegrees > TOOL_RULES.sprayAngle) return "look at him"
  return "hit"
}
