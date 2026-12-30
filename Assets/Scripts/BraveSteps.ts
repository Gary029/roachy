import {Game, Step} from "./Game"
import {RealCockroach} from "./RealCockroach"
import {Appear, newObject, softLight} from "./Rig"
import {mayGo} from "./Rules/PlaceRules"
import {CRUMBS, CalmRules, FLIGHT, checkCrumb, cousinSpots, fleeLight, flightSpot, startSpot} from "./Rules/StepRules"
import {Spot} from "./Rules/WalkRules"

const CRUMB = requireAsset("../Models/Crumb.glb") as ObjectPrefab
const TORCH = requireAsset("../Models/Torch.glb") as ObjectPrefab
const POOL = requireAsset("../Models/LightPool.glb") as ObjectPrefab

const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z)

/** Degrees off the middle of your view that still count as looking at him. */
const LOOKING = 24

/** Step 1. Stand still and watch while he washes his feelers. Moving or looking away only pauses the circle. */
export class CalmStep implements Step {
  readonly scares = true
  private rules = new CalmRules()
  private over = false
  private told = 0
  private invited = false

  constructor(private g: Game) {}

  begin(): void {
    this.rules = new CalmRules()
    this.over = false
    this.told = 0
    this.invited = false
    this.g.roach.washFeelers(true)
    this.g.progress.start(10, 7.5)
    this.g.task("Stand still. He's washing his feelers.")
  }

  update(dt: number): void {
    if (this.over) return
    const g = this.g
    const cam = g.camera.getTransform()
    const watching = g.roach.world.sub(cam.getWorldPosition()).normalize().dot(cam.back) > Math.cos((LOOKING * Math.PI) / 180)
    // Looking away is allowed, but it does not fill the circle: the step is about staying with him.
    const full = this.rules.step(dt, watching ? g.moving : 9)
    g.roach.washFeelers(this.rules.still)
    g.progress.set(this.rules.part, g.roach.spot)
    this.told -= dt
    if (!this.rules.still && this.told <= 0) {
      this.told = 6
      g.note(watching ? "Moving is fine. The circle waits for you." : "Look at him when you're ready. The circle waits.")
    }
    if (!this.invited && this.rules.part >= 0.5) {
      this.invited = true
      g.note("Halfway! Want to come a step closer? You choose.", 4)
    }
    if (!full) return
    this.over = true
    g.win("You stayed so calm!")
  }

  end(): void {
    this.g.roach.washFeelers(false)
    this.g.progress.hide()
  }
}

const MORE_LINE = "One more, closer to his house."

/** Step 2. Lay crumbs, and he follows them to his house. */
export class CrumbStep implements Step {
  readonly scares = true
  private readonly crumbs: Appear[] = []
  private target = -1
  private used = 0
  private eaten = 0
  private eating = 0
  /** Fed and near his house, and only waits until you are not standing that way. */
  private ready = false
  private going = false
  private over = false

  constructor(private g: Game) {
    for (let i = 0; i < 4; i++) {
      const o = newObject("Crumb" + i, g.place.root)
      CRUMB.instantiate(o)
      this.crumbs.push(new Appear(o, 0.25))
    }
  }

  start(): Spot {
    const {kind, area, side} = this.g.place
    return startSpot("crumbs", kind, area, side)
  }

  begin(): void {
    const g = this.g
    this.target = -1
    this.used = this.eaten = 0
    this.ready = this.going = this.over = false
    g.house.show(true)
    g.pad.show(true)
    g.pad.onPress = (p) => this.drop(p)
    g.progress.start(CRUMBS.needed, 5.5)
    g.task("Pinch near him to drop a crumb. Lead him home.")
  }

  /** He forgets the crumb and runs. Once he's on his way to his door, he just goes in. */
  rushed(): boolean {
    if (this.over || this.going) return true
    if (this.target >= 0) this.crumbs[this.target].show(false)
    this.target = -1
    this.eating = 0
    if (this.ready) this.g.task(MORE_LINE)
    this.ready = false
    return false
  }

  private drop(p: vec3): void {
    const g = this.g
    if (this.over || this.going || this.ready || this.target >= 0 || g.roach.running) return
    const answer = checkCrumb(g.roach.spot, p, g.user, g.place.area)
    g.log("crumb " + answer)
    if (answer === "too far") return g.note("He can't smell that one. A bit closer to him.")
    if (answer === "towards you") return g.note("Not on your side. Lead him away from you.")
    if (answer === "off the edge") return g.note("Keep it inside the lines.")
    if (answer === "too close") return g.note("A little further, so he walks.")
    this.target = this.used++ % this.crumbs.length
    const c = this.crumbs[this.target]
    c.transform.setLocalPosition(new vec3(p.x, 0, p.z))
    c.hideNow()
    c.show(true)
    g.sounds.play("pop")
    const him = g.roach.spot
    const l = far(him, p)
    // He stops with his mouth at the crumb.
    g.roach.runTo({x: p.x - ((p.x - him.x) / l) * 2.6, z: p.z - ((p.z - him.z) / l) * 2.6}, 13)
    this.eating = 0
  }

  update(dt: number): void {
    for (const c of this.crumbs) c.update(dt)
    const g = this.g
    if (this.over) return
    g.progress.set(Math.min(1, this.eaten / CRUMBS.needed), g.roach.spot)
    if (this.going) {
      if (g.roach.running) return
      this.over = true
      g.roach.goHome({x: g.place.home.x, z: g.place.home.z - 4})
      g.sounds.play("pop")
      return g.win("Home! He trusted you.")
    }
    if (this.ready && !g.roach.running) return this.headHome()
    if (this.target < 0 || g.roach.running) return
    if (this.eating === 0) {
      g.roach.eat(1.1)
      g.sounds.play("crunch")
      this.crumbs[this.target].show(false)
    }
    this.eating += dt
    if (this.eating < 1.2) return
    this.target = -1
    this.eaten++
    g.log("crumbs eaten " + this.eaten)
    if (this.eaten < CRUMBS.needed) return
    if (far(g.roach.spot, g.place.home) >= CRUMBS.homeRange) return g.task(MORE_LINE)
    this.ready = true
    if (!mayGo(g.roach.spot, g.place.home, g.user)) g.task("Step out of his way, so he can go home.")
  }

  /** He never walks to his door while you stand on that side. */
  private headHome(): void {
    const g = this.g
    if (!mayGo(g.roach.spot, g.place.home, g.user)) return
    this.ready = false
    this.going = true
    g.task("There's his door!")
    g.roach.runTo(g.place.home, 13)
  }

  end(): void {
    for (const c of this.crumbs) c.show(false)
    this.g.pad.show(false)
    this.g.progress.hide()
    this.g.house.show(false)
  }
}

/** Steps 3 and 6. Cockroaches avoid light, so a torch sends them home. */
export class LightStep implements Step {
  readonly scares = true
  private readonly torch: Appear
  private readonly pool: Appear
  private readonly others: RealCockroach[] = []
  private out: RealCockroach[] = []
  private over = false
  private lit = false
  private quiet = 0
  /** His cousins are still coming out. */
  private coming = false

  constructor(private g: Game, private count: number) {
    const torch = newObject("Torch" + count, g.world)
    TORCH.instantiate(torch)
    this.torch = new Appear(torch, 0.3)
    const pool = newObject("LightPool" + count, g.place.root)
    softLight(POOL.instantiate(pool))
    this.pool = new Appear(pool, 0.18, 1.1)
  }

  start(): Spot {
    const {kind, area, side} = this.g.place
    return startSpot("light", kind, area, side)
  }

  begin(): void {
    const g = this.g
    // The others are heavy, so they are made the first time they are needed.
    while (this.others.length < this.count - 1) this.others.push(new RealCockroach(g.place.root, "Cousin" + (this.others.length + 1)))
    this.over = this.lit = false
    this.out = [g.roach, ...this.others]
    this.coming = this.count > 1
    g.house.show(true)
    g.pad.onPress = () => g.sounds.play("click")
    this.torch.show(true)
    if (!this.coming) {
      g.pad.show(true)
      return g.task("He hates light. Pinch and hold to shine it behind him.")
    }
    // Nobody pops up unannounced: first Roachy tells you, then they come out one by one.
    g.task("His three cousins are coming out now.")
    const {kind, area, side} = g.place
    cousinSpots(kind, area, side).forEach((s, i) =>
      g.after(2.6 + i * 0.8, () => {
        this.others[i].appear.size = g.bigger
        this.others[i].place(s.x, s.z, 120 + i * 70)
      })
    )
    g.after(5, () => {
      this.coming = false
      g.pad.show(true)
      g.task("Shine the light behind them. Send them all home.")
    })
  }

  update(dt: number): void {
    const g = this.g
    this.torch.update(dt)
    this.pool.update(dt)
    for (const r of this.others) r.update(dt)
    const p = this.over ? null : g.pad.point
    this.shine(p, dt)
    if (this.over || this.coming) return
    const home = g.place.home
    this.quiet -= dt
    for (const r of this.out.slice()) {
      if (r.fleeing) continue
      const s = fleeLight(r.spot, p, g.user, home, g.place.area, dt)
      if (p && far(r.spot, p) < 30) r.react("alert")
      else if (r !== g.roach) r.react("still")
      if (s.home) {
        this.out.splice(this.out.indexOf(r), 1)
        r.goHome({x: home.x, z: home.z - 4})
        g.sounds.play("pop")
        g.log("home, " + this.out.length + " left")
        if (this.out.length) g.task(this.out.length === 1 ? "One more!" : this.out.length + " to go!")
      } else if (s.moved) {
        r.steer(s.at)
        if (this.quiet <= 0) {
          this.quiet = 1
          g.sounds.play("skitter")
        }
      }
    }
    if (this.out.length) return
    this.over = true
    g.win(this.count > 1 ? "All home! You're so brave!" : "Home! Lights out.")
  }

  /** When you rush, his cousins run too, each to a free spot. */
  rushed(): boolean {
    if (this.over) return true
    const taken: Spot[] = []
    for (const r of this.out) {
      if (r === this.g.roach || !r.alive || r.fleeing) continue
      const to = this.g.escape(r.spot, taken)
      if (!to) continue
      taken.push(to)
      r.runTo(to)
    }
    return false
  }

  private shine(p: vec3 | null, dt: number): void {
    const g = this.g
    if ((p !== null) !== this.lit) {
      this.lit = p !== null
      this.pool.show(this.lit)
    }
    if (p) this.pool.transform.setLocalPosition(new vec3(p.x, 0.12, p.z))
    const cam = g.camera.getTransform()
    const hand = cam.getWorldTransform().multiplyPoint(new vec3(12, -13, -58))
    const aim = p ? g.place.world(p.x, 0, p.z) : cam.getWorldTransform().multiplyPoint(new vec3(4, -8, -160))
    const t = this.torch.transform
    const k = 1 - Math.exp(-dt * 12)
    t.setWorldPosition(vec3.lerp(t.getWorldPosition(), hand, t.getWorldPosition().distance(hand) > 60 ? 1 : k))
    // The lens is at the model's back (-z), so z points from the light to the hand.
    t.setWorldRotation(quat.slerp(t.getWorldRotation(), quat.lookAt(hand.sub(aim).normalize(), vec3.up()), k))
  }

  end(): void {
    const g = this.g
    this.torch.show(false)
    this.pool.show(false)
    this.lit = false
    for (const r of this.others) r.leave()
    g.pad.show(false)
    g.house.show(false)
    g.progress.hide()
  }

  /** Lets things finish shrinking after the step. */
  settle(dt: number): void {
    this.torch.update(dt)
    this.pool.update(dt)
    for (const r of this.others) r.update(dt)
  }
}

/** Step 5. He flies three times, always around you, never at you. Stay calm while he does. */
export class FlightStep implements Step {
  readonly scares = false
  private flights = 0
  private side = 1
  private sit = 0
  private calm = true
  private inAir = false
  private over = false

  constructor(private g: Game) {}

  begin(): void {
    this.flights = 0
    this.side = 1
    this.sit = 4
    this.inAir = this.over = false
    this.g.progress.start(FLIGHT.flights, 5.5)
    this.g.task("He'll fly now, never at you. Stand still and breathe.")
  }

  update(dt: number): void {
    const g = this.g
    if (this.over) return
    g.progress.set(this.flights / FLIGHT.flights, g.roach.spot)
    if (g.moving > FLIGHT.calmBelow) this.calm = false
    if (this.inAir) {
      if (g.roach.flying) return
      this.inAir = false
      this.sit = 3
      if (this.calm) {
        this.flights++
        g.log("calm flight " + this.flights)
        if (this.flights < FLIGHT.flights) g.note(this.flights === 1 ? "See? He flew past." : "Two! One more.", 2)
      } else g.note("That's okay. Take a breath. He'll go again.")
      if (this.flights < FLIGHT.flights) return
      this.over = true
      g.progress.set(1, g.roach.spot)
      g.win("Three flights, and you stayed!")
      return
    }
    this.sit -= dt
    if (this.sit > 0) return
    const me = g.roach.spot
    const hop = Math.min(FLIGHT.metres * 100, g.place.area.x)
    let to: Spot | null = null
    for (const side of [this.side, -this.side]) for (const h of [hop, hop * 0.5]) to = to ?? flightSpot(me, g.user, g.place.area, side, h)
    this.side = to && to.x < me.x ? 1 : -1
    // Off a wall means nearer to you, so he stays low there.
    g.roach.fly(to ?? me, g.place.kind === "wall" ? 4 : 24)
    g.sounds.play("flutter")
    g.log("flies")
    this.calm = true
    this.inAir = true
  }

  end(): void {
    this.g.progress.hide()
  }
}
