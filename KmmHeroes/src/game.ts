// KMM HEROES: ARENA — 3D fighting engine (three.js).
// Procedural fighters (no model files), side-view combat, CPU AI, projectiles,
// specials & supers, rounds (best of 3), gamepad + keyboard, camera shake & slow-mo.
import * as THREE from 'three'
import type { Fighter } from './fighters'
import type { Lang } from './i18n'
import { pollPads, type PadState } from './gamepad'
import { sfx } from './sound'

export interface SideHud { name: string; icon: string; hp: number; sup: number; wins: number; combo: number }
export interface HudState { p1: SideHud; p2: SideHud; timer: number; banner: string; big: boolean }
export type Difficulty = 'easy' | 'normal' | 'hard'
export interface ArenaOpts {
  p1: Fighter; p2: Fighter; p2cpu: boolean; lang: Lang
  stageIndex?: number
  difficulty?: Difficulty
  p1gold?: boolean; p2gold?: boolean   // Deluxe golden skins
  onHud: (h: HudState) => void
  onEnd: (winner: 1 | 2) => void
}

const FLOOR = 0
const WALK = 4.2
const GRAVITY = -22
const JUMP_V = 9.5
const ARENA_HALF = 7.5
const ROUND_TIME = 60
const WIN_ROUNDS = 2

type St = 'idle' | 'walk' | 'jump' | 'light' | 'heavy' | 'block' | 'hit' | 'special' | 'super' | 'ko' | 'win'

interface Parts {
  torso: THREE.Object3D; head: THREE.Object3D
  armL: THREE.Object3D; armR: THREE.Object3D
  legL: THREE.Object3D; legR: THREE.Object3D
  cape?: THREE.Object3D
  aura: THREE.Mesh
}
interface Ent {
  f: Fighter; g: THREE.Group; parts: Parts
  x: number; y: number; vx: number; vy: number
  face: 1 | -1
  st: St; t: number
  hp: number; sup: number
  blocking: boolean
  atk: null | 'light' | 'heavy' | 'special' | 'super'
  hitDone: boolean
  stun: number; cool: number; flash: number
  wins: number
  combo: number; comboT: number   // hits landed in a row, and time left before it resets
}
interface Proj { m: THREE.Mesh; x: number; y: number; vx: number; owner: 0 | 1; dmg: number; life: number; r: number }
interface Particle { m: THREE.Mesh; vx: number; vy: number; life: number; max: number }

const std = (c: number, opts: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.1, ...opts })

export class Arena {
  private sc = new THREE.Scene()
  private cam: THREE.PerspectiveCamera
  private rn: THREE.WebGLRenderer
  private host: HTMLElement
  private opts: ArenaOpts
  private ents: [Ent, Ent]
  private projs: Proj[] = []
  private parts2: Particle[] = []
  private keys: Record<string, boolean> = {}
  private edge: Record<string, boolean> = {}   // just-pressed this frame
  private prevKeys: Record<string, boolean> = {}
  private clock = new THREE.Clock()
  private raf = 0
  private shake = 0
  private slow = 1
  private timer = ROUND_TIME
  private phase: 'intro' | 'fight' | 'end' | 'match' = 'intro'
  private phaseT = 0
  private banner = ''
  private bannerBig = false
  private bannerT = 0
  private round = 1
  private disposed = false
  private cpuTimer = 0
  private cpuMove = 0
  // CPU behaviour, tuned by difficulty (set in constructor)
  private diffCfg = { block: 0.55, reactMin: 0.22, reactRnd: 0.55, moveSpd: 0.9, superRange: 2.4, specialChance: 0.32, dmgTaken: 1 }

  constructor(host: HTMLElement, opts: ArenaOpts) {
    this.host = host; this.opts = opts
    const d = opts.difficulty || 'normal'
    if (d === 'easy') this.diffCfg = { block: 0.28, reactMin: 0.42, reactRnd: 0.7, moveSpd: 0.78, superRange: 2.0, specialChance: 0.2, dmgTaken: 0.8 }
    else if (d === 'hard') this.diffCfg = { block: 0.8, reactMin: 0.1, reactRnd: 0.3, moveSpd: 1.0, superRange: 3.0, specialChance: 0.5, dmgTaken: 1.25 }
    const w = host.clientWidth || 960, h = host.clientHeight || 540
    this.rn = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.rn.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.rn.setSize(w, h)
    this.rn.shadowMap.enabled = true
    this.rn.shadowMap.type = THREE.PCFSoftShadowMap
    host.appendChild(this.rn.domElement)
    this.cam = new THREE.PerspectiveCamera(42, w / h, 0.1, 120)
    this.cam.position.set(0, 3.2, 12)

    this.buildStage(opts.stageIndex || 0)
    this.ents = [
      this.spawn(opts.p1, -3, 1, !!opts.p1gold),
      this.spawn(opts.p2, 3, -1, !!opts.p2gold),
    ]
    window.addEventListener('keydown', this.onKey)
    window.addEventListener('keyup', this.onKey)
    window.addEventListener('resize', this.onResize)
    this.setBanner(`${this.tr('Asalto', 'Round')} ${this.round}`, true)
    this.raf = requestAnimationFrame(this.loop)
  }

  private tr(es: string, en: string) { return this.opts.lang === 'en' ? en : es }

  // ---------------- stage ----------------
  private buildStage(idx: number) {
    const stages = [
      { sky: [0x1a2a66, 0x0a0f24], ground: 0x2a2f45, accent: 0x5bd6ff, fog: 0x0a0f24 }, // city rooftop night
      { sky: [0x3a1430, 0x120a1e], ground: 0x40243a, accent: 0xff5a9e, fog: 0x120a1e }, // volcano dusk
      { sky: [0x06212a, 0x02060a], ground: 0x123038, accent: 0x4fe0ff, fog: 0x02060a }, // space station
      { sky: [0x6a4a10, 0x241703], ground: 0x4a3a12, accent: 0xffd23f, fog: 0x241703 }, // DELUXE: golden palace
      { sky: [0x2a0a4a, 0x0a0220], ground: 0x24123a, accent: 0xff5ad0, fog: 0x0a0220 }, // DELUXE: neon rainbow void
    ]
    const s = stages[idx % stages.length]
    this.sc.fog = new THREE.Fog(s.fog, 16, 40)
    // gradient sky
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(60, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: { top: { value: new THREE.Color(s.sky[0]) }, bot: { value: new THREE.Color(s.sky[1]) } },
        vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: 'varying vec3 vP; uniform vec3 top; uniform vec3 bot; void main(){ float h=clamp((vP.y+30.0)/60.0,0.0,1.0); gl_FragColor=vec4(mix(bot,top,h),1.0); }',
      }),
    )
    this.sc.add(sky)
    // floor
    const floor = new THREE.Mesh(new THREE.BoxGeometry(ARENA_HALF * 2 + 6, 1, 10), std(s.ground, { roughness: 0.9 }))
    floor.position.y = -0.5; floor.receiveShadow = true
    this.sc.add(floor)
    // neon edge strips
    for (const sx of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 10), new THREE.MeshBasicMaterial({ color: s.accent }))
      strip.position.set(sx * (ARENA_HALF + 2.9), 0.06, 0)
      this.sc.add(strip)
    }
    // backdrop pillars / buildings
    for (let i = 0; i < 14; i++) {
      const bw = 1.2 + Math.random() * 1.6, bh = 3 + Math.random() * 8
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 1), std(_dark(s.ground, 0.55), { roughness: 1, metalness: 0.2 }))
      b.position.set(-16 + i * 2.4 + Math.random(), bh / 2 - 1, -7 - Math.random() * 3)
      this.sc.add(b)
      // a few lit windows
      const win = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.8, bh * 0.8, 0.02), new THREE.MeshBasicMaterial({ color: s.accent, transparent: true, opacity: 0.12 }))
      win.position.set(b.position.x, b.position.y, -6.49)
      this.sc.add(win)
    }
    // lights
    this.sc.add(new THREE.HemisphereLight(0xbfd4ff, 0x20242f, 0.75))
    const key = new THREE.DirectionalLight(0xffffff, 1.4)
    key.position.set(4, 12, 8); key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.camera.left = -12; key.shadow.camera.right = 12
    key.shadow.camera.top = 12; key.shadow.camera.bottom = -4
    this.sc.add(key)
    const rim = new THREE.PointLight(s.accent, 0.8, 40)
    rim.position.set(-6, 5, 4); this.sc.add(rim)
  }

  // ---------------- fighter build ----------------
  private spawn(f: Fighter, x: number, face: 1 | -1, gold = false): Ent {
    const g = new THREE.Group()
    const suitC = gold ? 0xd4af37 : f.suit
    const accC = gold ? 0xfff3b0 : f.accent
    const suit = std(suitC, { roughness: gold ? 0.22 : 0.5, metalness: gold ? 0.95 : (f.feature === 'robot' ? 0.75 : 0.15) })
    const skin = std(f.skin, { roughness: 0.7 })
    const acc = std(accC, { roughness: gold ? 0.2 : 0.4, metalness: gold ? 0.9 : 0.3 })

    const torso = new THREE.Group()
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.68, 0.4), suit)
    chest.position.y = 1.45; chest.castShadow = true; torso.add(chest)
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.26, 0.42), acc)
    belt.position.y = 1.06; torso.add(belt)
    const hips = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.3, 0.4), suit)
    hips.position.y = 0.88; torso.add(hips)
    const emblem = new THREE.Mesh(new THREE.CircleGeometry(0.15, 12), new THREE.MeshBasicMaterial({ color: f.accent }))
    emblem.position.set(0, 1.5, 0.205); torso.add(emblem)
    g.add(torso)

    // head
    const head = new THREE.Group()
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.42), skin)
    skull.castShadow = true; head.add(skull)
    const eyeMat = new THREE.MeshBasicMaterial({ color: f.feature === 'robot' ? f.proj : 0xffffff })
    for (const ex of [-0.1, 0.1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.02), eyeMat)
      eye.position.set(ex, 0.03, 0.22); head.add(eye)
    }
    head.position.y = 1.95; g.add(head)
    this.addFeature(f, head, torso, acc, g)

    // arms (pivot at shoulder, arm hangs down -Y)
    const mkArm = (sx: number) => {
      const pivot = new THREE.Group(); pivot.position.set(sx * 0.5, 1.68, 0)
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.22), suit); upper.position.y = -0.21; upper.castShadow = true
      const fore = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.4, 0.2), skin); fore.position.y = -0.6
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.22), acc); hand.position.y = -0.84
      pivot.add(upper, fore, hand); g.add(pivot); return pivot
    }
    const armL = mkArm(-1), armR = mkArm(1)

    // legs (pivot at hip)
    const mkLeg = (sx: number) => {
      const pivot = new THREE.Group(); pivot.position.set(sx * 0.2, 0.86, 0)
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.46, 0.26), suit); thigh.position.y = -0.23; thigh.castShadow = true
      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 0.24), suit); shin.position.y = -0.66
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.42), acc); foot.position.set(0, -0.9, 0.08)
      pivot.add(thigh, shin, foot); g.add(pivot); return pivot
    }
    const legL = mkLeg(-1), legR = mkLeg(1)

    // aura (for super / glow)
    const aura = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 12),
      new THREE.MeshBasicMaterial({ color: f.proj, transparent: true, opacity: 0 }))
    aura.position.y = 1.2; g.add(aura)

    g.position.set(x, FLOOR, 0)
    this.sc.add(g)
    const parts: Parts = { torso, head, armL, armR, legL, legR, aura }
    return {
      f, g, parts, x, y: 0, vx: 0, vy: 0, face, st: 'idle', t: 0,
      hp: f.hp, sup: 0, blocking: false, atk: null, hitDone: false,
      stun: 0, cool: 0, flash: 0, wins: 0, combo: 0, comboT: 0,
    }
  }

  private addFeature(f: Fighter, head: THREE.Group, _torso: THREE.Group, acc: THREE.Material, g: THREE.Group) {
    const accColor = f.accent
    switch (f.feature) {
      case 'cape': {
        const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.5, 1, 1),
          new THREE.MeshStandardMaterial({ color: accColor, side: THREE.DoubleSide, roughness: 0.8 }))
        cape.position.set(0, 1.2, -0.25); cape.rotation.x = 0.1
          ; (g as any).__cape = cape; g.add(cape)
        break
      }
      case 'mask': {
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.46), acc)
        band.position.set(0, 0.06, 0.02); head.add(band)
        break
      }
      case 'hood': {
        const hood = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
          new THREE.MeshStandardMaterial({ color: f.suit, roughness: 0.8 }))
        hood.position.set(0, 0.12, -0.04); head.add(hood)
        break
      }
      case 'helmet': {
        const helm = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 12), acc)
        helm.position.y = 0.08; helm.scale.set(1.1, 1.05, 1.1); head.add(helm)
        break
      }
      case 'wings': {
        for (const sx of [-1, 1]) {
          const wing = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.1),
            new THREE.MeshStandardMaterial({ color: accColor, side: THREE.DoubleSide, roughness: 0.7, transparent: true, opacity: 0.9 }))
          wing.position.set(sx * 0.3, 1.5, -0.3); wing.rotation.set(0.2, sx * 0.7, sx * 0.3); g.add(wing)
        }
        break
      }
      case 'robot': {
        const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.26), acc); ant.position.y = 0.34; head.add(ant)
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), new THREE.MeshBasicMaterial({ color: f.proj })); bulb.position.y = 0.48; head.add(bulb)
        break
      }
      case 'horns': {
        for (const sx of [-1, 1]) {
          const horn = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.3, 8), acc)
          horn.position.set(sx * 0.14, 0.3, 0); horn.rotation.z = sx * -0.4; head.add(horn)
        }
        break
      }
      case 'ears': {
        for (const sx of [-1, 1]) {
          const ear = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 6), new THREE.MeshStandardMaterial({ color: f.skin, roughness: 0.8 }))
          ear.position.set(sx * 0.17, 0.3, 0); head.add(ear)
        }
        break
      }
      case 'crown': {
        for (let i = 0; i < 6; i++) {
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 6), acc)
          const a = (i / 6) * Math.PI * 2
          sp.position.set(Math.cos(a) * 0.22, 0.3, Math.sin(a) * 0.22); head.add(sp)
        }
        break
      }
      default: break
    }
  }

  // ---------------- input ----------------
  private onKey = (e: KeyboardEvent) => {
    const down = e.type === 'keydown'
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault()
    this.keys[e.code] = down
  }

  private pressed(code: string) { return !!this.keys[code] }
  private tapped(code: string) { return !!this.edge[code] }

  // ---------------- main loop ----------------
  private loop = () => {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.loop)
    let dt = Math.min(this.clock.getDelta(), 0.05)
    // edge detection
    for (const k in this.keys) this.edge[k] = this.keys[k] && !this.prevKeys[k]
    this.prevKeys = { ...this.keys }
    const dts = dt * this.slow
    this.slow += (1 - this.slow) * Math.min(1, dt * 3)   // ease slow-mo back to normal

    const [pad1, pad2] = pollPads()

    if (this.phase === 'intro') {
      this.phaseT += dt
      if (this.phaseT > 0.9 && this.banner.indexOf('!') < 0) { this.setBanner(this.tr('¡LUCHA!', 'FIGHT!'), true); sfx.fight() }
      if (this.phaseT > 1.6) { this.phase = 'fight'; this.setBanner('', false) }
    } else if (this.phase === 'fight') {
      this.timer -= dt
      this.handleInput(this.ents[0], 'p1', pad1)
      if (this.opts.p2cpu) this.cpu(this.ents[1], this.ents[0], dts)
      else this.handleInput(this.ents[1], 'p2', pad2)
      if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) this.setBanner('', false) }
      if (this.timer <= 0) { this.timer = 0; this.endRound() }
    } else if (this.phase === 'end') {
      this.phaseT += dt
      if (this.phaseT > 1.9) this.nextRound()
    }

    this.physics(this.ents[0], dts)
    this.physics(this.ents[1], dts)
    this.faceEachOther()
    if (this.phase === 'fight') this.resolveHits()
    this.updateProjectiles(dts)
    this.updateParticles(dts)
    this.animate(this.ents[0], dts)
    this.animate(this.ents[1], dts)
    this.updateCamera(dt)
    this.pushHud()
    this.rn.render(this.sc, this.cam)
  }

  // ---------------- input handling ----------------
  private handleInput(e: Ent, who: 'p1' | 'p2', pad: PadState) {
    if (e.st === 'ko' || e.st === 'win' || e.stun > 0) return
    const busy = e.atk !== null && e.t < this.atkRecovery(e.atk)
    const K = who === 'p1'
      ? { l: 'KeyA', r: 'KeyD', j: 'KeyW', b: 'KeyS', light: 'KeyF', heavy: 'KeyG', sp: 'KeyH', su: 'KeyT' }
      : { l: 'ArrowLeft', r: 'ArrowRight', j: 'ArrowUp', b: 'ArrowDown', light: 'Numpad1', heavy: 'Numpad2', sp: 'Numpad3', su: 'Numpad0' }
    let mx = 0
    if (this.pressed(K.l)) mx -= 1
    if (this.pressed(K.r)) mx += 1
    if (pad.connected) { mx += pad.x; if (Math.abs(mx) > 1) mx = Math.sign(mx) }
    const jump = this.tapped(K.j) || (pad.connected && pad.jump && !this.padPrev[who].jump)
    const block = this.pressed(K.b) || (pad.connected && pad.block)
    const light = this.tapped(K.light) || (pad.connected && pad.light && !this.padPrev[who].light)
    const heavy = this.tapped(K.heavy) || (pad.connected && pad.heavy && !this.padPrev[who].heavy)
    const special = this.tapped(K.sp) || (pad.connected && pad.special && !this.padPrev[who].special)
    const su = this.tapped(K.su) || (pad.connected && pad.super && !this.padPrev[who].super)
    this.padPrev[who] = pad

    e.blocking = block && e.y <= 0.01 && !busy
    if (busy) return

    if (su && e.sup >= 100) { this.startAtk(e, 'super'); e.sup = 0; this.slow = 0.35; return }
    if (special && e.cool <= 0) { this.startAtk(e, 'special'); e.cool = 0.6; return }
    if (heavy) { this.startAtk(e, 'heavy'); return }
    if (light) { this.startAtk(e, 'light'); return }
    if (jump && e.y <= 0.01) { e.vy = JUMP_V; e.st = 'jump'; e.t = 0; sfx.jump() }

    if (e.y <= 0.01 && !e.blocking) {
      if (Math.abs(mx) > 0.1) { e.vx = mx * WALK * e.f.speed; if (e.st !== 'jump') e.st = 'walk' }
      else { e.vx = 0; if (e.st === 'walk' || e.st === 'idle') e.st = 'idle' }
    }
  }
  private padPrev: Record<'p1' | 'p2', PadState> = {
    p1: { connected: false, x: 0, jump: false, light: false, heavy: false, block: false, special: false, super: false, start: false },
    p2: { connected: false, x: 0, jump: false, light: false, heavy: false, block: false, special: false, super: false, start: false },
  }

  // ---------------- CPU ----------------
  private cpu(e: Ent, foe: Ent, dt: number) {
    if (e.st === 'ko' || e.st === 'win' || e.stun > 0) return
    const busy = e.atk !== null && e.t < this.atkRecovery(e.atk)
    this.cpuTimer -= dt
    const dx = foe.x - e.x, adx = Math.abs(dx)
    e.blocking = false
    if (busy) return
    // block if foe is attacking close
    const c = this.diffCfg
    if (foe.atk && adx < 2.2 && Math.random() < c.block && e.y <= 0.01) { e.blocking = true; e.vx = 0; return }
    if (this.cpuTimer <= 0) {
      this.cpuTimer = c.reactMin + Math.random() * c.reactRnd
      if (e.sup >= 100 && adx < c.superRange) { this.startAtk(e, 'super'); e.sup = 0; this.slow = 0.35; return }
      if (adx < 1.7) {
        const r = Math.random()
        if (r < 0.5) this.startAtk(e, 'light')
        else if (r < 0.8) this.startAtk(e, 'heavy')
        else if (e.y <= 0.01) { e.vy = JUMP_V; e.st = 'jump'; e.t = 0 }
        return
      }
      if (adx < 6 && Math.random() < c.specialChance && e.cool <= 0) { this.startAtk(e, 'special'); e.cool = 0.7; return }
      this.cpuMove = Math.sign(dx)
    }
    if (e.y <= 0.01) {
      e.vx = this.cpuMove * WALK * e.f.speed * c.moveSpd
      e.st = Math.abs(e.vx) > 0.1 ? 'walk' : 'idle'
    }
  }

  // ---------------- attacks ----------------
  private startAtk(e: Ent, type: 'light' | 'heavy' | 'special' | 'super') {
    e.atk = type; e.st = type; e.t = 0; e.hitDone = false; e.vx = 0
    if (type === 'special' || type === 'super') {
      // projectile spawns mid-animation via resolveHits timing
    }
  }
  private atkActiveWindow(type: string): [number, number] {
    switch (type) {
      case 'light': return [0.07, 0.2]
      case 'heavy': return [0.14, 0.32]
      case 'special': return [0.18, 0.22]
      case 'super': return [0.25, 0.3]
      default: return [0, 0]
    }
  }
  private atkRecovery(type: string): number {
    switch (type) { case 'light': return 0.34; case 'heavy': return 0.52; case 'special': return 0.5; case 'super': return 0.9; default: return 0.3 }
  }

  private resolveHits() {
    for (let i = 0; i < 2; i++) {
      const a = this.ents[i], d = this.ents[1 - i]
      if (!a.atk) continue
      const [s, e2] = this.atkActiveWindow(a.atk)
      // spawn projectile at window start for ranged
      if ((a.atk === 'special' || a.atk === 'super') && !a.hitDone && a.t >= s) {
        a.hitDone = true
        this.spawnProj(a, i as 0 | 1, a.atk === 'super')
        continue
      }
      if (a.atk === 'special' || a.atk === 'super') continue
      if (a.hitDone || a.t < s || a.t > e2) continue
      const dx = d.x - a.x
      if (Math.sign(dx) !== a.face) continue
      const range = a.atk === 'heavy' ? 1.95 : 1.6
      if (Math.abs(dx) > range || Math.abs(d.y - a.y) > 1.3) continue
      a.hitDone = true
      const base = a.atk === 'heavy' ? 11 : 6
      this.hit(d, base * a.f.power, a.atk === 'heavy' ? 5 : 3, a.face, false)
      a.sup = Math.min(100, a.sup + (a.atk === 'heavy' ? 10 : 6))
    }
  }

  private spawnProj(a: Ent, owner: 0 | 1, big: boolean) {
    const r = big ? 0.55 : 0.28
    const geo = new THREE.SphereGeometry(r, 16, 12)
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: a.f.proj }))
    const glow = new THREE.Mesh(new THREE.SphereGeometry(r * 1.8, 16, 12), new THREE.MeshBasicMaterial({ color: a.f.proj, transparent: true, opacity: 0.3 }))
    m.add(glow)
    m.position.set(a.x + a.face * 0.8, a.y + 1.3, 0)
    this.sc.add(m)
    this.projs.push({ m, x: m.position.x, y: m.position.y, vx: a.face * (big ? 10 : 13), owner, dmg: (big ? 24 : 10) * a.f.power, life: 2, r })
    if (big) { this.flashAura(a); this.setBanner(this.langMove(a.f.super), true); this.bannerT = 1.1; this.shake = 0.6; sfx.superCast() }
    else sfx.blast()
    a.sup = Math.min(100, a.sup + 4)
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i]
      p.x += p.vx * dt; p.life -= dt
      p.m.position.x = p.x
      p.m.rotation.y += dt * 8
      const foe = this.ents[1 - p.owner]
      if (Math.abs(foe.x - p.x) < 0.7 + p.r && Math.abs((foe.y + 1.3) - p.y) < 1.1 && foe.st !== 'ko') {
        this.hit(foe, p.dmg, p.r > 0.4 ? 6 : 3.5, Math.sign(p.vx) as 1 | -1, true)
        this.burst(p.x, p.y, (p.m.material as THREE.MeshBasicMaterial).color)
        this.disposeMesh(p.m); this.projs.splice(i, 1); continue
      }
      if (p.life <= 0 || Math.abs(p.x) > ARENA_HALF + 4) { this.disposeMesh(p.m); this.projs.splice(i, 1) }
    }
  }

  private hit(d: Ent, dmg: number, kb: number, dir: 1 | -1, _ranged: boolean) {
    if (d.st === 'ko') return
    const atk = d === this.ents[0] ? this.ents[1] : this.ents[0]   // the striker
    // A block works only when you are facing the incoming hit (front guard).
    const blocked = d.blocking && d.face === -dir
    // Combo scaling: deep combos deal a little less so they can't be infinite.
    const comboScale = Math.max(0.55, 1 - atk.combo * 0.05)
    // Difficulty: the CPU (p2) hits the human (p1) a bit harder/softer.
    const diffScale = (this.opts.p2cpu && d === this.ents[0]) ? this.diffCfg.dmgTaken : 1
    let dealt = dmg * diffScale
    if (!blocked) dealt *= comboScale
    else dealt *= 0.16
    d.hp = Math.max(0, d.hp - dealt)
    d.sup = Math.min(100, d.sup + dealt * (blocked ? 1.2 : 0.8))
    d.flash = 0.12
    const heavy = kb > 4
    if (!blocked) {
      d.vx = dir * kb; d.vy = Math.min(d.vy + (heavy ? 3 : 1.4), 5)
      d.st = 'hit'; d.t = 0; d.stun = heavy ? 0.4 : 0.26; d.atk = null
      d.combo = 0                               // getting hit breaks your own combo
      atk.combo++; atk.comboT = 1.3             // striker extends their combo
      if (atk.combo >= 2) this.setBanner(`${atk.combo} ${this.tr('¡COMBO!', 'COMBO!')}`, false, 0.9)
      sfx.hit(heavy)
    } else { d.vx = dir * kb * 0.3; sfx.block() }
    this.shake = Math.max(this.shake, blocked ? 0.12 : (heavy ? 0.55 : 0.3))
    const col = new THREE.Color(blocked ? 0x9fd0ff : d.f.proj)
    this.burst(d.x, d.y + 1.3, col, heavy ? 16 : 10)
    if (!blocked && heavy) this.burst(d.x, d.y + 1.3, new THREE.Color(0xffffff), 6)   // white impact spark
    if (dmg >= 18) this.slow = Math.min(this.slow, 0.5)
    if (d.hp <= 0) this.endRound()
  }

  // ---------------- physics / anim ----------------
  private physics(e: Ent, dt: number) {
    e.t += dt
    if (e.cool > 0) e.cool -= dt
    if (e.flash > 0) e.flash -= dt
    if (e.comboT > 0) { e.comboT -= dt; if (e.comboT <= 0) e.combo = 0 }
    if (e.stun > 0) { e.stun -= dt; if (e.stun <= 0 && e.st === 'hit' && e.y <= 0.01) e.st = 'idle' }
    // gravity
    e.vy += GRAVITY * dt
    e.y += e.vy * dt
    if (e.y <= 0) { e.y = 0; e.vy = 0; if (e.st === 'jump') e.st = 'idle' }
    // horizontal
    e.x += e.vx * dt
    if (e.y <= 0.01 && e.st !== 'hit') e.vx *= 0.75   // ground friction
    else e.vx *= 0.98
    e.x = Math.max(-ARENA_HALF, Math.min(ARENA_HALF, e.x))
    // end attack
    if (e.atk && e.t >= this.atkRecovery(e.atk)) { e.atk = null; if (e.st !== 'hit' && e.st !== 'ko') e.st = e.y > 0.01 ? 'jump' : 'idle' }
    e.g.position.set(e.x, e.y, 0)
    // flash tint
    const emb = (e.parts.torso.children[3] as THREE.Mesh)
    void emb
  }

  private faceEachOther() {
    const [a, b] = this.ents
    if (a.st !== 'ko' && !a.atk && a.stun <= 0) a.face = (b.x >= a.x ? 1 : -1)
    if (b.st !== 'ko' && !b.atk && b.stun <= 0) b.face = (a.x >= b.x ? 1 : -1)
    a.g.rotation.y = a.face === 1 ? 0 : Math.PI
    b.g.rotation.y = b.face === 1 ? 0 : Math.PI
  }

  private animate(e: Ent, dt: number) {
    const p = e.parts
    const t = e.t
    // reset
    let aL = 0, aR = 0, lL = 0, lR = 0, bob = 0, lean = 0
    const walkPhase = performance.now() * 0.01 * e.f.speed
    switch (e.st) {
      case 'idle': bob = Math.sin(walkPhase) * 0.03; aL = Math.sin(walkPhase) * 0.1; aR = -Math.sin(walkPhase) * 0.1; break
      case 'walk': aL = Math.sin(walkPhase * 1.6) * 0.8; aR = -Math.sin(walkPhase * 1.6) * 0.8; lL = -Math.sin(walkPhase * 1.6) * 0.7; lR = Math.sin(walkPhase * 1.6) * 0.7; break
      case 'jump': aL = 1.6; aR = 1.6; lL = 0.8; lR = 0.5; break
      case 'block': aL = 1.5; aR = 1.5; lean = -0.1; break
      case 'hit': lean = 0.4; aL = -0.6; aR = -0.6; break
      case 'ko': lean = 1.4; aL = -0.5; aR = -0.5; break
      case 'light': { const k = Math.min(1, t / 0.14); aR = Math.sin(k * Math.PI) * 1.7; break }
      case 'heavy': { const k = Math.min(1, t / 0.26); aR = (k < 0.5 ? -k * 1.2 : Math.sin((k - 0.3) * Math.PI) * 1.9); lean = k * 0.15; break }
      case 'special': { const k = Math.min(1, t / 0.22); aL = Math.sin(k * Math.PI) * 1.5; aR = Math.sin(k * Math.PI) * 1.5; lean = -0.1; break }
      case 'super': { const k = Math.min(1, t / 0.3); aL = 1.6 + Math.sin(k * Math.PI) * 0.6; aR = 1.6 + Math.sin(k * Math.PI) * 0.6; bob = Math.sin(k * Math.PI) * 0.2; break }
      case 'win': bob = Math.abs(Math.sin(walkPhase)) * 0.15; aL = 1.4; aR = 1.4; break
    }
    // arm pivots rotate about Z so the arm swings forward (+local X)
    p.armR.rotation.z = aR
    p.armL.rotation.z = aL
    p.armR.rotation.x = 0; p.armL.rotation.x = 0
    p.legL.rotation.x = lL
    p.legR.rotation.x = lR
    p.torso.position.y = bob
    p.torso.rotation.z = 0
    this.leanApply(e, lean)
    // aura
    const auraMat = p.aura.material as THREE.MeshBasicMaterial
    const targetAura = (e.st === 'super' || e.sup >= 100) ? 0.35 : (e.flash > 0 ? 0.5 : 0)
    auraMat.opacity += (targetAura - auraMat.opacity) * Math.min(1, dt * 10)
    p.aura.scale.setScalar(1 + Math.sin(performance.now() * 0.008) * 0.05)
    // cape sway
    const cape = (e.g as any).__cape as THREE.Object3D | undefined
    if (cape) cape.rotation.x = 0.1 + Math.sin(performance.now() * 0.006) * 0.12 + Math.min(0.5, Math.abs(e.vx) * 0.05)
    // flash tint on body
    const tint = e.flash > 0 ? 1 : 0
    e.g.traverse(o => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
      if (m && (m as any).emissive) { (m as any).emissive.setRGB(tint, tint * 0.2, tint * 0.2) }
    })
  }

  // small helper attached for lean (kept as method to avoid extra fields)
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private leanApply(e: Ent, lean: number) { e.g.rotation.x = lean * e.face }

  private updateCamera(dt: number) {
    const [a, b] = this.ents
    const mid = (a.x + b.x) / 2
    const spread = Math.abs(a.x - b.x)
    const dist = 9.5 + spread * 0.5
    const tx = mid * 0.6
    this.cam.position.x += (tx - this.cam.position.x) * Math.min(1, dt * 4)
    this.cam.position.z += (Math.min(16, dist) - this.cam.position.z) * Math.min(1, dt * 3)
    this.cam.position.y += (3.2 - this.cam.position.y) * Math.min(1, dt * 3)
    if (this.shake > 0) {
      this.cam.position.x += (Math.random() - 0.5) * this.shake
      this.cam.position.y += (Math.random() - 0.5) * this.shake
      this.shake *= 0.85; if (this.shake < 0.01) this.shake = 0
    }
    this.cam.lookAt(mid * 0.6, 1.6, 0)
  }

  // ---------------- particles ----------------
  private burst(x: number, y: number, color: THREE.Color, n = 10) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshBasicMaterial({ color }))
      m.position.set(x, y, (Math.random() - 0.5) * 0.4)
      this.sc.add(m)
      const ang = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 4
      this.parts2.push({ m, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp + 1, life: 0.4, max: 0.4 })
    }
  }
  private flashAura(e: Ent) { (e.parts.aura.material as THREE.MeshBasicMaterial).opacity = 0.6 }
  private updateParticles(dt: number) {
    for (let i = this.parts2.length - 1; i >= 0; i--) {
      const p = this.parts2[i]
      p.life -= dt; p.vy += GRAVITY * 0.5 * dt
      p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt
      const s = Math.max(0, p.life / p.max); p.m.scale.setScalar(s)
      if (p.life <= 0) { this.disposeMesh(p.m); this.parts2.splice(i, 1) }
    }
  }

  // ---------------- rounds ----------------
  private endRound() {
    if (this.phase !== 'fight') return
    this.phase = 'end'; this.phaseT = 0
    const [a, b] = this.ents
    let winner: Ent
    if (a.hp <= 0 && b.hp <= 0) winner = a.hp >= b.hp ? a : b
    else if (a.hp <= 0) winner = b
    else if (b.hp <= 0) winner = a
    else winner = a.hp >= b.hp ? a : b
    winner.wins++
    const loser = winner === a ? b : a
    loser.st = 'ko'; loser.vx = (loser.x < winner.x ? -1 : 1) * 2; loser.vy = 4
    winner.st = 'win'; winner.atk = null
    this.slow = 0.4; this.shake = 0.7
    sfx.ko()
    this.setBanner(this.tr('¡K.O.!', 'K.O.!'), true)
  }
  private nextRound() {
    const [a, b] = this.ents
    if (a.wins >= WIN_ROUNDS || b.wins >= WIN_ROUNDS || this.round >= 3) {
      this.phase = 'match'
      const winner = a.wins >= b.wins ? 1 : 2
      this.opts.onEnd(winner as 1 | 2)
      return
    }
    this.round++
    a.hp = a.f.hp; b.hp = b.f.hp; a.sup = Math.min(a.sup, 50); b.sup = Math.min(b.sup, 50)
    a.x = -3; b.x = 3; a.y = b.y = 0; a.vx = b.vx = a.vy = b.vy = 0
    a.st = b.st = 'idle'; a.atk = b.atk = null; a.stun = b.stun = 0
    a.combo = b.combo = 0; a.comboT = b.comboT = 0
    this.phase = 'intro'; this.phaseT = 0
    this.setBanner(`${this.tr('Asalto', 'Round')} ${this.round}`, true)
  }

  private setBanner(txt: string, big: boolean, holdT = 0) { this.banner = txt; this.bannerBig = big; if (holdT > 0) this.bannerT = holdT }
  private langMove(m: { es: string; en: string }) { return this.opts.lang === 'en' ? m.en : m.es }

  private pushHud() {
    const [a, b] = this.ents
    this.opts.onHud({
      p1: { name: a.f.name, icon: a.f.icon, hp: a.hp / a.f.hp, sup: a.sup / 100, wins: a.wins, combo: a.combo },
      p2: { name: b.f.name, icon: b.f.icon, hp: b.hp / b.f.hp, sup: b.sup / 100, wins: b.wins, combo: b.combo },
      timer: Math.ceil(this.timer), banner: this.banner, big: this.bannerBig,
    })
  }

  private onResize = () => {
    const w = this.host.clientWidth || 960, h = this.host.clientHeight || 540
    this.rn.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix()
  }
  private disposeMesh(m: THREE.Mesh) {
    this.sc.remove(m); m.geometry.dispose()
    const mat = m.material as THREE.Material | THREE.Material[]
    if (Array.isArray(mat)) mat.forEach(x => x.dispose()); else mat.dispose()
  }
  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    window.removeEventListener('keydown', this.onKey)
    window.removeEventListener('keyup', this.onKey)
    window.removeEventListener('resize', this.onResize)
    this.rn.dispose()
    if (this.rn.domElement.parentElement === this.host) this.host.removeChild(this.rn.domElement)
  }
}

// helper color darken for buildings
function _dark(c: number, f: number) {
  const r = Math.floor(((c >> 16) & 255) * f), g = Math.floor(((c >> 8) & 255) * f), b = Math.floor((c & 255) * f)
  return (r << 16) | (g << 8) | b
}
