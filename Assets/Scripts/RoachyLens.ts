import {CalmStep, CrumbStep, FlightStep, LightStep} from "./BraveSteps"
import {BubbleUI} from "./BubbleUI"
import {CornerButtonUI, FinderArrowUI} from "./ButtonsUI"
import {Effects} from "./Effects"
import {Game, ProgressUI, Step} from "./Game"
import {LadderUI} from "./LadderUI"
import {Place, PlaceFinder, SurfacePad} from "./Place"
import {RealCockroach} from "./RealCockroach"
import {Appear, newObject} from "./Rig"
import {RoachyGuide} from "./RoachyGuide"
import {PlaceKind, runPlaces} from "./Rules/PlaceRules"
import {Feeling, SIZES, nextSize} from "./Rules/StepRules"
import {NerveRules, SpeedMeter, Spot, escapeSpot} from "./Rules/WalkRules"
import {SoundName, Sounds} from "./Sounds"
import {ToolStep} from "./ToolStep"

const HOUSE = requireAsset("../Models/Matchbox.glb") as ObjectPrefab

type Stage = "off" | "intro" | "place" | "steps" | "facts" | "ready" | "walk up" | "play" | "felt" | "felt done" | "finale"

const HELLO = "Hi! I'm Roachy. Let's practice together."
const CARE = ["This is practice, not treatment. Press Stop any time.", "Very scared of them? Ask a doctor or therapist first."]
/** What is coming, step by step, before he is there. */
const READY = [
  "Ready? He sits and washes. You stand still.",
  "Ready? He's hungry. You lead him home with crumbs.",
  "Ready? He runs from your light, never at you.",
  "Ready? He only runs if you hurry. Put a cup over him.",
  "Ready? He'll fly three times, sideways, never at you.",
  "Ready? First one. Then three cousins, one by one."
]
const FREE_READY = "Ready? Catch him three times. The cup is the kind way."
const FELT_LINE: {[k in Feeling]: string} = {
  easy: "Great! Next time, come a little closer.",
  okay: "Good. Same again, or the next step. You choose.",
  scary: "Thanks for telling me. He'll be smaller next time."
}
/** The size line is always true: said when he grows, and when he can't get any smaller. */
const GROWS_LINE = "Great! Next time he's a bit bigger. Smaller first still works."
const SMALLEST_LINE = "Thanks for telling me. This is his smallest. Rest a little."
const HIDING_LINE = "He ran home. Press Show him to call him back."
const PLACE_LINE = "Where shall we play? Look at a floor, table or wall."
const FOUND_LINE: {[k in PlaceKind]: string} = {
  floor: "The floor! Press Here to play.",
  table: "A table! Press Here to play.",
  wall: "A wall! Press Here to play."
}
const FACTS = ["Cockroaches can carry germs from drains and bins.", "They can leave them on food and counters.", "So never touch one with bare hands. Use a tool."]
const WALK_LINE = "There he is. Come closer. Slowly."
const RUSH_LINE = "Slowly. He's more scared than you are."
const NAMES = ["Stay calm", "Crumb trail", "Lights out", "Use a tool", "He can fly", "The swarm"]
const TOOLS = 3
const SAVED = "roachy.steps"
/** How small he starts, and the nearest you ever stood, in cm. */
const SIZE = "roachy.size2"
const NEAREST = "roachy.near"
/** The first time he is not at his full size yet. */
const FIRST_SIZE = 1
/** Saved next to the six steps: you have read the care lines. */
const CARED = 1 << 6
/** And you have seen the ending. */
const CROWNED = 1 << 7
const POKES: {act: "giggle" | "wash" | "highFive" | "cheer"; sound: SoundName; line: string}[] = [
  {act: "giggle", sound: "giggle", line: "Hihi! That tickles!"},
  {act: "wash", sound: "wash", line: "Clean feelers smell better. Really!"},
  {act: "highFive", sound: "pick", line: "High five!"},
  {act: "cheer", sound: "cheer", line: "Wheee!"}
]

/** The whole flow: hello, pick a place, brave steps, walk up slowly, play, stop. */
@component
export class RoachyLens extends BaseScriptComponent implements Game {
  @input
  @hint("The camera object that follows the user's head")
  camera!: SceneObject

  world!: SceneObject
  place!: Place
  pad!: SurfacePad
  guide!: RoachyGuide
  effects!: Effects
  sounds!: Sounds
  roach!: RealCockroach
  progress!: ProgressUI
  house!: Appear
  user: Spot = {x: 0, z: 0}
  /** The spot on the surface nearest to your eyes. On a wall that is not where you stand. */
  private eyes: Spot = {x: 0, z: 0}
  speed = 0
  moving = 0

  private stage: Stage = "off"
  private finder!: PlaceFinder
  private bubble!: BubbleUI
  private ladder!: LadderUI
  private stopButton!: CornerButtonUI
  private startButton!: CornerButtonUI
  private nextButton!: CornerButtonUI
  private hereButton!: CornerButtonUI
  private showButton!: CornerButtonUI
  private smallerButton!: CornerButtonUI
  private feltButtons: CornerButtonUI[] = []
  private pretendButton!: CornerButtonUI
  private stepsButton!: CornerButtonUI
  private moveButton!: CornerButtonUI
  private arrow!: FinderArrowUI
  private steps: Step[] = []
  private tools!: ToolStep
  private index = -1
  private playing: Step | null = null
  private won = false
  private done = [false, false, false, false, false, false]
  private readonly meter = new SpeedMeter()
  private readonly allMoves = new SpeedMeter()
  private readonly nerve = new NerveRules()
  private readonly waits: {left: number; run: () => void}[] = []
  private fact = 0
  private intro: string[] = []
  /** He has been out long enough for you to see him before the step starts. */
  private seen = false
  private job = ""
  private noteLeft = 0
  private glance = 0
  private pokes = 0
  private reach = 125
  private onSurface = 1
  private smaller = 0
  /** The nearest you came to him in this round, in cm. */
  private nearest = Infinity
  /** The step to try next, or -1 for the first one without a star. */
  private again = -1
  private tooMuch = false
  private standing = vec3.zero()

  onAwake(): void {
    this.world = newObject("RoachyWorld", null)
    this.place = new Place(this.world)
    this.pad = new SurfacePad(this.place)
    this.finder = new PlaceFinder(this.world)
    this.roach = new RealCockroach(this.place.root)
    this.guide = new RoachyGuide(this.world)
    this.effects = new Effects(this.world)
    this.sounds = new Sounds(this.world)
    this.progress = new ProgressUI(this.place.root, this.sounds)
    const house = newObject("House", this.place.root)
    HOUSE.instantiate(house)
    this.house = new Appear(house, 0.4)
    this.tools = new ToolStep(this)
    this.steps = [new CalmStep(this), new CrumbStep(this), new LightStep(this, 1), this.tools, new FlightStep(this), new LightStep(this, 4)]
    this.done = NAMES.map((_, i) => (this.load() & (1 << i)) !== 0)
    this.createEvent("OnStartEvent").bind(() => this.start())
    this.createEvent("UpdateEvent").bind(() => this.tick())
  }

  private start(): void {
    this.bubble = new BubbleUI(this.world)
    this.ladder = new LadderUI(this.world, NAMES)
    this.ladder.onPick = (i) => this.pickStep(i)
    this.arrow = new FinderArrowUI(this.world)
    const small = new vec3(8, 4.5, 1)
    const corner = (name: string, words: string, size: vec3, x: number, y: number, run: () => void, atOnce = false) => new CornerButtonUI(name, this.world, words, size, new vec3(x, y, -70), run, atOnce)
    this.stopButton = corner("Stop", "Stop", small, 14.5, 16.5, () => this.stop(), true)
    this.startButton = corner("StartAgain", "Start again", new vec3(15, 5, 1), 0, -8, () => this.begin())
    this.nextButton = corner("Next", "Next", small, 14.5, -15.5, () => this.next())
    this.hereButton = corner("Here", "Here", new vec3(12, 5.5, 1), 0, -13, () => this.takePlace())
    this.showButton = corner("ShowHim", "Show him", new vec3(14, 5.5, 1), 0, -13, () => this.showHim())
    this.smallerButton = corner("Smaller", "Smaller first", new vec3(14, 4.5, 1), 0, -18.6, () => this.showHim(true))
    const felt: [Feeling, string, number][] = [["easy", "Easy", -10.5], ["okay", "Okay", 0], ["scary", "Scary", 10.5]]
    this.feltButtons = felt.map(([f, words, x]) => corner("Felt " + f, words, new vec3(9.5, 5.5, 1), x, -13, () => this.felt(f)))
    this.pretendButton = corner("Pretend", "Use a pretend table", new vec3(20, 5, 1), 0, -13, () => this.pretendPlace())
    this.stepsButton = corner("Steps", "Steps", small, -14.5, -15.5, () => this.showSteps())
    this.moveButton = corner("Move", "Move", small, -14.5, -15.5, () => this.findPlace())
    this.guide.listen()
    this.guide.onPinched = () => this.poke()
    this.guide.onLookedAt = () => {
      if (this.stage === "steps" && this.guide.doing === "idle") this.guide.play("wave")
    }
    this.pad.listen()
    this.tools.listen()
    this.begin()
  }

  private get buttons(): CornerButtonUI[] {
    return [this.stopButton, this.startButton, this.nextButton, this.hereButton, this.showButton, this.smallerButton, ...this.feltButtons, this.pretendButton, this.stepsButton, this.moveButton]
  }

  /** Shows only these corner buttons. */
  private only(...shown: CornerButtonUI[]): void {
    for (const b of this.buttons) b.appear.show(shown.indexOf(b) >= 0)
  }

  // ---- Flow ----

  private begin(): void {
    this.waits.length = 0
    this.meter.reset()
    this.allMoves.reset()
    this.nerve.reset()
    this.only(this.stopButton)
    this.go("intro")
    this.guide.appear.size = 1
    this.guide.place(this.beside(), true)
    this.standing = vec3.zero()
    this.guide.appear.show(true)
    this.after(0.4, () => {
      this.guide.play("wave")
      this.nextButton.appear.show(true)
      const stars = this.stars
      const hello = stars ? "Welcome back! You have " + stars + (stars > 1 ? " stars." : " star.") + (this.read(NEAREST) ? " Closest: " + this.read(NEAREST) + " cm." : "") : HELLO
      this.intro = this.load() & CARED ? [hello] : [hello, ...CARE]
      this.showIntro(0)
    })
  }

  private showIntro(i: number): void {
    this.fact = i
    if (i >= this.intro.length) {
      this.store(this.load() | CARED)
      return this.findPlace()
    }
    this.speak(this.intro[i], i ? "talk" : "hello")
    this.after(5, () => {
      if (this.stage === "intro" && this.fact === i) this.showIntro(i + 1)
    })
  }

  private get stars(): number {
    return this.done.filter((d) => d).length
  }

  private next(): void {
    if (this.stage === "intro") this.showIntro(this.fact + 1)
    else if (this.stage === "facts") this.showFact(this.fact + 1)
  }

  private findPlace(): void {
    this.leaveStep()
    this.ladder.appear.show(false)
    this.place.show(false)
    this.go("place")
    this.only(this.stopButton)
    this.finder.start()
    this.standing = vec3.zero()
    this.speak(PLACE_LINE)
  }

  private takePlace(): void {
    const f = this.finder.found
    if (f && this.stage === "place") this.usePlace(f.kind, f.at, f.normal)
  }

  /** For rooms where no surface is found: a virtual table in front of you. */
  private pretendPlace(): void {
    const eye = this.camera.getTransform().getWorldPosition()
    const ahead = this.camera.getTransform().back
    // Looking straight up or down there is no "ahead", so your feet's side counts.
    const level = Math.hypot(ahead.x, ahead.z) > 0.05 ? ahead : this.camera.getTransform().up.uniformScale(ahead.y > 0 ? -1 : 1)
    const flat = new vec3(level.x, 0, level.z).normalize()
    if (this.stage === "place") this.usePlace("table", eye.add(flat.uniformScale(170)).add(new vec3(0, -72, 0)), vec3.up(), true)
  }

  /** Plays on this surface from now on. */
  usePlace(kind: PlaceKind, at: vec3, normal: vec3, pretend = false): void {
    this.finder.stop()
    const eye = this.camera.getTransform().getWorldPosition()
    this.place.set(kind, at, normal, eye, pretend)
    this.log("place " + kind + " at " + at.x.toFixed(0) + " " + at.y.toFixed(0) + " " + at.z.toFixed(0))
    this.place.side = 1
    const h = this.place.home
    // Further from your eyes means a little bigger.
    this.onSurface = kind === "floor" ? 1.45 : kind === "wall" ? 1.25 : 1.1
    this.guide.appear.size = kind === "floor" ? 1.35 : 1
    const size = 0.75 * this.onSurface
    this.house.size = size
    this.house.transform.setLocalPosition(new vec3(h.x, 0, h.z - 9.3 * size))
    this.bubble.side = 1
    this.sounds.play("pick")
    this.effects.win(at, this.place.transform.getWorldRotation())
    this.showSteps(1.1)
  }

  get bigger(): number {
    return this.onSurface * SIZES[this.smaller]
  }

  /** Roachy's own spot: in front while you choose, beside the cockroach while you play. */
  private standBy(choosing: boolean, speed: number): void {
    const {x, z} = this.place.area
    const wall = this.place.kind === "wall"
    // The closer you are, the nearer he comes to the middle, so he stays in your view.
    const away = this.camera.getTransform().getWorldPosition().distance(this.place.world(0, 0, 0))
    const side = choosing ? x - 3 : Math.max(15, Math.min(x - 3, away * 0.2))
    const to = this.place.world(-side * this.place.side, wall ? 13 : 0, z * (choosing ? 0.95 : wall ? 0.5 : 0.1))
    if (to.distance(this.standing) < 4) return
    this.standing = to
    this.guide.go(to, speed, wall)
  }

  private showSteps(wait = 0): void {
    this.leaveStep()
    this.go("steps")
    this.only(this.stopButton, this.moveButton)
    this.bubble.hide()
    this.job = ""
    this.standBy(true, wait > 0 ? 130 : 24)
    this.after(wait, () => {
      if (this.stage !== "steps") return
      const eye = this.camera.getTransform().getWorldPosition()
      const flat = this.place.world(0, 0, 0)
      const to = flat.add(new vec3(0, this.place.kind === "wall" ? 6 : Math.min(23, eye.distance(flat) * 0.11), 0)).sub(eye)
      this.ladder.open(eye.add(to.normalize().uniformScale(Math.min(112, to.length * 0.72))), eye, this.done, this.again)
    })
  }

  private pickStep(i: number): void {
    if (this.stage !== "steps") return
    this.index = i
    this.log("step " + (i + 1))
    this.ladder.appear.show(false)
    this.sounds.play("pick")
    this.standBy(false, 24)
    this.tools.free = i === TOOLS && this.done[TOOLS]
    if (i === TOOLS && !this.done[TOOLS]) {
      this.go("facts")
      this.only(this.stopButton, this.stepsButton, this.nextButton)
      this.showFact(0)
    } else this.walkUp()
  }

  private showFact(i: number): void {
    this.fact = i
    if (i >= FACTS.length) return this.walkUp()
    this.speak(FACTS[i])
    this.after(5.5, () => {
      if (this.stage === "facts" && this.fact === i) this.next()
    })
  }

  private walkUp(): void {
    const seen = this.place.local(this.camera.getTransform().getWorldPosition())
    this.place.side = seen.x > 12 ? -1 : 1
    this.bubble.side = this.place.side
    const h = this.place.home
    this.house.transform.setLocalPosition(new vec3(h.x, 0, h.z - 9.3 * this.house.full))
    this.askReady(this.index === TOOLS && this.tools.free ? FREE_READY : READY[this.index])
  }

  /** He never comes out unannounced: you call him yourself. */
  private askReady(line: string): void {
    this.go("ready")
    this.smaller = this.savedSize
    this.only(this.stopButton, this.stepsButton, this.showButton, ...(this.smaller < SIZES.length - 1 ? [this.smallerButton] : []))
    this.task(line)
  }

  private showHim(smaller = false): void {
    if (this.stage !== "ready") return
    if (smaller) this.smaller = nextSize(this.smaller, "scary")
    this.savedSize = this.smaller
    this.log("size " + SIZES[this.smaller])
    this.nearest = Infinity
    this.roach.appear.size = this.bigger
    this.go("walk up")
    this.only(this.stopButton, this.stepsButton)
    const s = this.steps[this.index].start?.() ?? {x: 0, z: -this.place.area.z * 0.2}
    this.newCockroach(s.x, s.z)
    this.seen = false
    this.after(2, () => (this.seen = true))
    // Half a metre of slow walking, unless you already stand close.
    this.reach = Math.max(95, Math.min(this.place.kind === "wall" ? 145 : 125, this.userDistance() - 45))
    this.task(WALK_LINE)
    this.guide.play("point")
    this.after(2.4, () => {
      if (this.stage === "walk up") this.guide.play("beckon")
    })
  }

  private play(): void {
    const step = this.steps[this.index]
    const s = step.start?.()
    const me = this.roach.spot
    if (s && Math.hypot(s.x - me.x, s.z - me.z) > 3) {
      // He ran off. He never walks back towards you, so he leaves, and you call him again.
      this.roach.leave()
      return this.askReady(HIDING_LINE)
    }
    this.go("play")
    this.won = false
    this.playing = step
    this.playing.begin()
  }

  win(line: string): void {
    if (this.won) return
    this.won = true
    const i = this.index
    this.done[i] = true
    this.store(this.load() | (1 << i))
    this.log("step done " + (i + 1))
    this.effects.win(this.roach.world, this.place.transform.getWorldRotation())
    this.sounds.play("cheer")
    this.guide.play("cheer")
    this.job = ""
    this.bubble.say(line, 2.6)
    this.after(3.4, () => this.askFelt())
  }

  /** After every star: how near you came, and how it felt. The answer decides how big he is next time. */
  private askFelt(): void {
    this.leaveStep()
    this.go("felt")
    this.only(this.stopButton, ...this.feltButtons)
    const cm = Math.round(this.nearest)
    const best = this.read(NEAREST)
    const record = cm < 1000 && best > 0 && cm < best - 3
    if (cm < 1000 && (best === 0 || cm < best)) this.write(NEAREST, cm)
    this.log("nearest " + cm)
    this.task((record ? "Your closest yet: " : "You got this close: ") + cm + " cm. How did it feel?")
  }

  private felt(f: Feeling): void {
    if (this.stage !== "felt") return
    this.log("felt " + f)
    const next = nextSize(this.smaller, f)
    this.savedSize = next
    this.again = f === "scary" ? this.index : -1
    this.only(this.stopButton)
    this.guide.play(f === "easy" ? "highFive" : "wave")
    this.job = ""
    // The answer belongs to the finale too, so it is always heard.
    const finale = this.stars === NAMES.length && (this.load() & CROWNED) === 0
    this.go(finale ? "finale" : "felt done")
    this.speak(next < this.smaller ? GROWS_LINE : f === "scary" && next === this.smaller ? SMALLEST_LINE : FELT_LINE[f])
    this.after(3.2, () => (finale ? this.finale() : this.showSteps()))
  }

  /** All six stars, once: three rounds of stars and what you did, in your own numbers. */
  private finale(): void {
    this.store(this.load() | CROWNED)
    this.guide.play("cheer")
    const lines = ["Six stars! You did every brave step.", "Your closest: " + this.read(NEAREST) + " cm. You walked there yourself."]
    lines.forEach((words, i) => this.after(i * 4.2, () => {
      this.speak(words, "cheer")
      this.guide.play(i ? "highFive" : "cheer")
    }))
    for (let i = 0; i < 3; i++) this.after(i * 1.6, () => this.effects.win(this.place.world((i - 1) * 14, 0, 0), this.place.transform.getWorldRotation()))
    this.after(8.6, () => this.showSteps())
  }

  private leaveStep(): void {
    this.waits.length = 0
    if (this.playing) this.playing.end()
    this.playing = null
    this.won = false
    this.roach.leave()
    this.guide.watch = null
  }

  private stop(): void {
    if (this.stage === "off") return
    // Stop while he is out means "too much", so he is smaller next time, on the same step.
    this.tooMuch = false
    if ((this.stage === "walk up" || this.stage === "play") && !this.won) {
      const next = nextSize(this.smaller, "scary")
      this.tooMuch = next !== this.smaller
      this.savedSize = next
      this.again = this.index
    }
    this.leaveStep()
    this.go("off")
    this.finder.stop()
    this.sounds.stopAll()
    this.sounds.play("bye")
    this.effects.clear()
    this.job = ""
    this.bubble.hide()
    this.ladder.appear.show(false)
    this.place.show(false)
    this.guide.appear.show(false)
    this.only()
    this.after(1.2, () => this.comfort())
  }

  /** After Stop everything is gone. Then only a kind word, and no cockroach of any kind. */
  private comfort(): void {
    this.only(this.startButton)
    this.guide.appear.size = 1
    this.guide.place(this.beside(), true)
    this.standing = vec3.zero()
    this.speak(this.tooMuch ? "That's okay. Stopping is fine. He'll be smaller next time." : this.stars ? "That's okay. Stopping is fine. Your stars are safe." : "That's okay. Stopping is fine. Take a breath.", "talk", 7)
  }

  // ---- Every frame ----

  private tick(): void {
    const real = Math.min(0.5, getDeltaTime())
    const dt = Math.min(0.1, real)
    if (!this.bubble) return
    for (const w of this.waits.slice()) {
      w.left -= real
      if (w.left > 0) continue
      const i = this.waits.indexOf(w)
      if (i < 0) continue
      this.waits.splice(i, 1)
      w.run()
    }
    const cam = this.camera.getTransform()
    const eye = cam.getWorldPosition()
    const seen = this.place.local(eye)
    // On a wall "towards you" is down, where you stand.
    this.eyes = {x: seen.x, z: seen.z}
    this.user = {x: seen.x, z: this.place.kind === "wall" ? Math.max(seen.z, 0) + 90 : seen.z}
    this.watchWalking(getDeltaTime(), eye)
    this.finder.update(dt, cam)
    if (this.stage === "place") this.askPlace(dt)
    if (this.stage === "intro" || this.stage === "off") this.guide.flyAlong(this.beside(), dt)
    if (this.playing) this.playing.update(dt)
    for (const s of this.steps) if (s instanceof LightStep && s !== this.playing) s.settle(dt)
    this.talkOn(dt)
    this.sounds.update(dt)
    this.place.update(dt)
    this.house.update(dt)
    this.progress.update(dt)
    this.roach.update(dt)
    this.guide.update(dt, cam)
    this.effects.update(dt, eye)
    this.bubble.update(dt, this.guide.position.add(new vec3(0, 21 * this.guide.appear.full, 0)), cam)
    this.tools.buttons.update(dt)
    this.ladder.update(dt)
    for (const b of this.buttons) b.update(dt, cam)
    const hunting = this.stage === "walk up" || this.stage === "play"
    const lost = hunting && this.roach.appear.shown ? this.roach.world : this.stage === "steps" || this.stage === "facts" || this.stage === "ready" ? this.place.world(0, 0, 0) : null
    this.arrow.update(dt, cam, lost)
    if (this.stage === "walk up" && this.seen && this.userDistance() < this.reach && this.nerve.mood === "still" && !this.roach.running) this.play()
  }

  private askPlace(dt: number): void {
    const f = this.finder.found
    this.guide.flyAlong(this.beside(), dt)
    if (f && !this.hereButton.appear.shown) this.guide.play("point")
    const words = f ? FOUND_LINE[f.kind] : PLACE_LINE
    if (this.job !== words && (f || this.finder.lost > 1.5)) this.task(words)
    if (this.hereButton.appear.shown !== (f !== null)) this.hereButton.appear.show(f !== null)
    const stuck = !f && this.finder.lost > 7
    if (this.pretendButton.appear.shown !== stuck) this.pretendButton.appear.show(stuck)
  }

  /** Where Roachy flutters while there is no place yet. */
  private beside(): vec3 {
    return this.camera.getTransform().getWorldTransform().multiplyPoint(new vec3(-17, -17, -105))
  }

  private watchWalking(dt: number, eye: vec3): void {
    const him = this.roach.world
    this.speed = this.meter.step(dt, eye.x, eye.z, this.roach.alive ? {x: him.x, z: him.z} : null)
    this.moving = this.allMoves.step(dt, eye.x, eye.z)
    const before = this.nerve.mood
    const mood = this.nerve.step(dt, this.speed)
    const step = this.stage === "walk up" || (this.playing !== null && this.playing.scares)
    const near = this.stage === "walk up" || (this.playing !== null && !(this.playing === this.tools && this.tools.busy))
    if (!this.won && near && this.roach.alive && this.seen) this.nearest = Math.min(this.nearest, this.userDistance())
    if (this.won || !step || (this.playing === this.tools && this.tools.busy)) return
    this.roach.react(mood)
    if (mood !== before) this.log("cockroach " + mood + " at " + this.speed.toFixed(2) + " m/s")
    if (mood !== "run" || this.speed < 1.2) return
    const staysPut = this.playing?.rushed?.() ?? false
    if (staysPut || !this.roach.alive || this.roach.fleeing) return
    const me = this.roach.spot
    const spot = this.escape(me)
    this.guide.play("scared")
    this.note(RUSH_LINE, 3, "tooFast")
    if (!spot) return
    this.log("runs away from " + Math.hypot(me.x - this.user.x, me.z - this.user.z).toFixed(0) + " to " + Math.hypot(spot.x - this.user.x, spot.z - this.user.z).toFixed(0) + " cm")
    this.roach.runTo(spot)
    this.sounds.play("skitter")
  }

  escape(me: Spot, taken: Spot[] = []): Spot | null {
    return escapeSpot(me, this.place.kind === "wall" ? [this.eyes, this.user] : this.user, runPlaces(me, this.place.area), taken)
  }

  /** Brings the task back after a note, and keeps Roachy's eyes on what matters. */
  private talkOn(dt: number): void {
    if (this.noteLeft > 0) {
      this.noteLeft -= dt
      if (this.noteLeft <= 0 && this.job && !this.won) this.bubble.say(this.job)
    }
    this.glance -= dt
    // While you aim at the play area, a pinch near him still belongs to the play area.
    this.guide.interactable.enabled = !this.pad.open
    if (this.stage !== "ready" && this.stage !== "walk up" && this.stage !== "play") return
    if (this.guide.doing !== "scared") this.standBy(false, 24)
    // He looks at you while he talks, then back at the cockroach.
    this.guide.watch = this.glance > 0 || this.won || !this.roach.appear.shown ? null : this.roach.world
  }

  // ---- Small helpers ----

  newCockroach(x: number, z: number): void {
    this.nerve.reset()
    this.roach.place(x, z)
    this.log("cockroach here")
  }

  private userDistance(): number {
    const eye = this.camera.getTransform().getWorldPosition()
    const him = this.roach.world
    return Math.hypot(eye.x - him.x, eye.z - him.z)
  }

  task(words: string): void {
    this.job = words
    this.speak(words)
  }

  note(words: string, seconds = 2.6, sound: SoundName = "talk"): void {
    this.speak(words, sound, seconds)
    this.noteLeft = seconds + 0.25
  }

  private speak(words: string, sound: SoundName = "talk", seconds = 0): void {
    this.noteLeft = 0
    this.bubble.say(words, seconds)
    const long = Math.min(2.2, words.length * 0.045)
    this.guide.say(long)
    this.glance = long + 0.6
    this.sounds.play(sound)
  }

  /** Pinching Roachy: each time he does something else. */
  private poke(): void {
    if (this.stage === "off" || this.won) return
    const p = POKES[this.pokes++ % POKES.length]
    this.guide.play(p.act)
    if (p.act === "highFive") this.after(0.3, () => this.effects.puffs(this.guide.position.add(new vec3(0, 15, 0)), 5))
    if (this.stage === "steps") this.sounds.play(p.sound)
    else this.note(p.line, 2, p.sound)
    this.log("Roachy " + p.act)
  }

  /** For the tests: every step but this one has its star. */
  almostDone(step: number): void {
    this.done = this.done.map((_, i) => i !== step - 1)
  }

  /** How big he is now, 1 for life size. */
  get size(): number {
    return SIZES[this.smaller]
  }

  /** For the tests: the tools were learned before. */
  learnTools(): void {
    this.done[TOOLS] = true
  }

  get catches(): number {
    return this.tools.caught
  }

  get toolsBusy(): boolean {
    return this.tools.busy
  }

  /** Forgets the finished steps. */
  forget(): void {
    this.done = this.done.map(() => false)
    this.store(0)
    this.write(SIZE, 0)
    this.write(NEAREST, 0)
    this.again = -1
  }

  private get savedSize(): number {
    const s = this.read(SIZE)
    return s ? Math.min(SIZES.length, s) - 1 : FIRST_SIZE
  }

  /** Saved as 1 to 3, because an empty store reads 0. */
  private set savedSize(level: number) {
    this.write(SIZE, level + 1)
  }

  private load(): number {
    return this.read(SAVED)
  }

  private store(bits: number): void {
    this.write(SAVED, bits)
  }

  private read(key: string): number {
    try {
      return global.persistentStorageSystem.store.getInt(key)
    } catch (e) {
      return 0
    }
  }

  private write(key: string, value: number): void {
    try {
      global.persistentStorageSystem.store.putInt(key, value)
    } catch (e) {
      this.log("could not save " + key)
    }
  }

  private go(stage: Stage): void {
    this.stage = stage
    this.log("stage " + stage)
  }

  after(seconds: number, run: () => void): void {
    this.waits.push({left: seconds, run})
  }

  log(words: string): void {
    print("ROACHY " + words)
  }
}
