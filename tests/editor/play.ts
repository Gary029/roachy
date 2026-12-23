// Plays a list of steps in its own hidden preview: walks the head, presses like a pinch, records video.
// Run through the ExecuteEditorCode tool with this file's path. args: {tag, out?, steps: [...]}
const tag = String(args.tag), out = String(args.out)
const LP: any = await import('LensStudio:LensPreview')
const P: any = await import('LensStudio:Preview')
const engineModule: string = 'LensStudio:Engine' // missing from the type file
const Engine: any = await import(engineModule as any)
const HALF = 0.3365
// The preview stays open between calls, because loading takes a while. {do: 'open'} starts it, {do: 'close'} ends it.
const keep: any = globalThis as any
keep.roachyPreviews ??= {}
let preview: any = keep.roachyPreviews[tag]?.preview
// Lens Studio drops timers that nothing refers to, so keep them until they fire.
keep.roachyTimers ??= new Set()
const sleep = (ms: number) => new Promise<void>((r) => {
  const timer = setTimeout(() => { keep.roachyTimers.delete(timer); r() }, ms)
  keep.roachyTimers.add(timer)
})
const state: {eye: vec3; look: vec3; surface?: {kind: string; at: vec3; eye: vec3}} = keep.roachyPreviews[tag]?.state ?? {eye: new vec3(0, 0, 0), look: new vec3(0, -50, -235)}
const notes: string[] = []
const begin = Date.now()
const note = (s: string) => notes.push(((Date.now() - begin) / 1000).toFixed(1) + ' ' + s)
const lerp = (a: vec3, b: vec3, t: number) => new vec3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t)
const v = (a: number[]) => new vec3(a[0], a[1], a[2])
const aim = () => { preview.pose = mat4.lookAt(state.eye, state.look, new vec3(0, 1, 0)).inverse() }
/** World point to a place on the preview picture, 0 to 1. */
const screen = (p: vec3) => {
  const c = mat4.lookAt(state.eye, state.look, new vec3(0, 1, 0)).multiplyPoint(p)
  return new vec2(0.5 + c.x / -c.z / HALF / 2, 0.5 - c.y / -c.z / HALF / 2)
}
// Buttons that follow the head, as right, up, forward in cm.
const view = (x: number, y: number, z: number) => () => mat4.lookAt(state.eye, state.look, new vec3(0, 1, 0)).inverse().multiplyPoint(new vec3(x, y, -z))
const NAMED: {[k: string]: () => vec3} = {
  hand: view(15, -15, 62), stop: view(14.5, 16.5, 70), next: view(14.5, -15.5, 70), again: view(0, -8, 70),
  here: view(0, -13, 70), pretend: view(0, -13, 70), steps: view(-14.5, -15.5, 70), move: view(-14.5, -15.5, 70)
}
// Where the Lens puts things on the surface. {do: 'surface', kind, at} tells this script which surface was picked, from the current head place.
const basis = () => {
  const s = state.surface!, wall = s.kind === 'wall'
  const up = wall ? new vec3(0, 0, 1) : new vec3(0, 1, 0)
  const flat = new vec3(s.eye.x - s.at.x, 0, s.eye.z - s.at.z).normalize()
  const front = wall ? new vec3(0, -1, 0) : flat
  return {s, up, front, right: up.cross(front)}
}
/** Local place on the surface: x right, y off it, z towards you. */
const on = (x: number, y: number, z: number) => {
  const b = basis()
  return b.s.at.add(b.right.uniformScale(x)).add(b.up.uniformScale(y)).add(b.front.uniformScale(z))
}
const step = (i: number) => {
  const s = state.surface!
  const to = s.at.add(new vec3(0, s.kind === 'wall' ? 6 : Math.min(23, state.eye.sub(s.at).length * 0.11), 0)).sub(state.eye)
  const k = Math.min(1, to.length * 0.72 / 112)
  const at = state.eye.add(to.normalize().uniformScale(Math.min(112, to.length * 0.72)))
  const d = state.eye.sub(at).normalize(), right = new vec3(d.z, 0, -d.x).normalize(), up = d.cross(right)
  return at.add(right.uniformScale((i % 2 ? 10.8 : -10.8) * k)).add(up.uniformScale((8 - Math.floor(i / 2) * 7.2) * k))
}
const tool = (x: number) => {
  const s = state.surface!, z = s.kind === 'floor' ? 28 : s.kind === 'wall' ? 24 : 17
  const up = s.kind === 'wall' ? 12 : Math.max(-1, Math.min(26, (state.eye.y - s.at.y - 70) * 0.25))
  const at = on(0, up, z + 9), d = state.eye.sub(at).normalize()
  return at.add(new vec3(d.z, 0, -d.x).normalize().uniformScale(x))
}
/** A place is a name, step1 to step6, {on: [x, y, z]} on the surface, or [x, y, z] in the room. */
const place = (at: any): vec3 => {
  if (typeof at !== 'string') return at.on ? on(at.on[0], at.on[1], at.on[2]) : v(at)
  if (/^step\d$/.test(at)) return step(+at[4] - 1)
  const row: {[k: string]: number} = {sandal: -10, spray: 0, cup: 10}
  return at in row ? tool(row[at]) : NAMED[at]()
}
let finger = new vec2(0.5, 0.5)
const touch = (s: any, at: vec2) => { finger = at; preview.sendGesture(new P.Touch(s, [at])) }
let video: Promise<any> | null = null
const open = async () => {
  const options = new LP.LensPreviewOptions()
  options.tag = tag
  preview = new LP.LensPreview(pluginSystem, options)
  keep.roachyPreviews[tag] = {preview, state}
  const config = new P.Config()
  config.device = Engine.Device.presets.stereo[0]
  config.cameraView = P.CameraView.Back
  const input = new P.Input()
  input.type = P.StreamType.Interactive
  const scenes: any[] = await P.allScenes()
  input.sourcePath = scenes.find((s) => s.sourcePath.toString().endsWith('/' + (args.room || 'Evening Room'))).sourcePath
  config.input = input
  preview.config = config
  aim()
}
{
  // The first touch after a pause only wakes the pointer up.
  if ((args.steps as any[])[0].do !== 'open') { const c = screen(NAMED.next()); touch(P.GestureState.Began, c); await sleep(120); touch(P.GestureState.Ended, c); await sleep(200) }
  for (const s of args.steps as any[]) {
    note(s.do + ' ' + (s.name || s.at || s.to || s.s || ''))
    if (s.do === 'open') await open()
    else if (s.do === 'close') { preview.dispose(); delete keep.roachyPreviews[tag] }
    else if (s.do === 'reload') preview.refresh()
    else if (s.do === 'jump') { state.eye = v(s.to); state.look = v(s.look); aim() }
    else if (s.do === 'surface') state.surface = {kind: s.kind, at: v(s.at), eye: state.eye}
    else if (s.do === 'wait') await sleep(s.s * 1000)
    else if (s.do === 'record') video = preview.recordVideo(s.s * 1000)
    else if (s.do === 'shot') {
      const shot = await preview.screenshot()
      shot.scaledToFit(s.size || 900, s.size || 900).save(new Editor.Path(out + '/' + s.name + '.png'))
    } else if (s.do === 'walk') {
      // to: head position. speed in m/s, or s for a fixed time. look: where the eyes end up.
      const from = state.eye, to = s.to ? v(s.to) : from, look0 = state.look, look1 = s.look ? v(s.look) : look0
      const total = s.s ? s.s : to.sub(from).length / 100 / s.speed
      const t0 = Date.now()
      for (;;) {
        const k = Math.min(1, (Date.now() - t0) / 1000 / total)
        const e = s.steady ? k : k * k * (3 - 2 * k)
        state.eye = lerp(from, to, e)
        state.look = lerp(look0, look1, k * k * (3 - 2 * k))
        aim()
        if (k >= 1) break
        await sleep(16)
      }
    } else if (s.do === 'hover' || s.do === 'click' || s.do === 'press') {
      // The preview needs one touch to aim and a second one to pinch.
      const at = screen(place(s.at))
      touch(P.GestureState.Began, at); await sleep(150); touch(P.GestureState.Ended, at); await sleep(s.gap || 550)
      if (s.do !== 'hover') { touch(P.GestureState.Began, at); await sleep(s.hold || 450) }
      if (s.do === 'click') { touch(P.GestureState.Ended, at); await sleep(100) }
    } else if (s.do === 'drag') {
      const a = finger, b = screen(place(s.at)), t0 = Date.now()
      for (;;) {
        const k = Math.min(1, (Date.now() - t0) / 1000 / s.s), e = k * k * (3 - 2 * k)
        touch(P.GestureState.Changed, new vec2(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e))
        if (k >= 1) break
        await sleep(25)
      }
    } else if (s.do === 'release') touch(P.GestureState.Ended, finger)
  }
  if (video) { (await video).save(new Editor.Path(out + '/' + (args.video || tag) + '.mp4')); note('video saved') }
}
return notes
