import {newObject} from "./Rig"

const TRACKS = {
  hello: requireAsset("../Sounds/Hello.wav") as AudioTrackAsset,
  talk: requireAsset("../Sounds/Talk.wav") as AudioTrackAsset,
  pick: requireAsset("../Sounds/Pick.wav") as AudioTrackAsset,
  slap: requireAsset("../Sounds/Slap.wav") as AudioTrackAsset,
  spray: requireAsset("../Sounds/Spray.wav") as AudioTrackAsset,
  cup: requireAsset("../Sounds/Cup.wav") as AudioTrackAsset,
  cheer: requireAsset("../Sounds/Cheer.wav") as AudioTrackAsset,
  skitter: requireAsset("../Sounds/Skitter.wav") as AudioTrackAsset,
  pop: requireAsset("../Sounds/Pop.wav") as AudioTrackAsset,
  wash: requireAsset("../Sounds/Wash.wav") as AudioTrackAsset,
  tooFast: requireAsset("../Sounds/TooFast.wav") as AudioTrackAsset,
  crunch: requireAsset("../Sounds/Crunch.wav") as AudioTrackAsset,
  flutter: requireAsset("../Sounds/Flutter.wav") as AudioTrackAsset,
  tick: requireAsset("../Sounds/Tick.wav") as AudioTrackAsset,
  click: requireAsset("../Sounds/Click.wav") as AudioTrackAsset,
  giggle: requireAsset("../Sounds/Giggle.wav") as AudioTrackAsset,
  bye: requireAsset("../Sounds/Bye.wav") as AudioTrackAsset
}
export type SoundName = keyof typeof TRACKS

/** Loading a sound takes a moment, so only the first two load at the start and the rest follow one by one. */
export class Sounds {
  private readonly players: {[name: string]: AudioComponent} = {}
  private readonly root: SceneObject
  private readonly waiting = Object.keys(TRACKS) as SoundName[]
  private pause = 1

  constructor(parent: SceneObject) {
    this.root = newObject("Sounds", parent)
    this.load("hello")
    this.load("talk")
  }

  private load(name: SoundName): void {
    const i = this.waiting.indexOf(name)
    if (i < 0) return
    this.waiting.splice(i, 1)
    const a = this.root.createComponent("Component.AudioComponent") as AudioComponent
    a.audioTrack = TRACKS[name]
    this.players[name] = a
  }

  update(dt: number): void {
    this.pause -= dt
    if (this.pause > 0 || !this.waiting.length) return
    this.pause = 0.4
    this.load(this.waiting[0])
  }

  play(name: SoundName): void {
    this.load(name)
    this.players[name].play(1)
  }

  stopAll(): void {
    for (const name of Object.keys(this.players)) if (this.players[name].isPlaying()) this.players[name].stop(false)
  }
}
