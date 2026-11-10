// KMM LEGENDS — synthesized sound. No audio files: every effect and the music
// loop is generated with the Web Audio API, so the whole game stays tiny and
// works offline. All calls are safe no-ops until the first user gesture resumes
// the audio context (and while muted).

type OscType = OscillatorType

class Sfx {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private musicGain: GainNode | null = null
  private musicStep = 0
  private musicId = 0
  muted = false
  musicOn = true

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx
    try {
      const AC: typeof AudioContext = (window as any).AudioContext || (window as any).webkitAudioContext
      if (!AC) return null
      this.ctx = new AC()
      this.master = this.ctx.createGain(); this.master.gain.value = 0.9
      this.master.connect(this.ctx.destination)
      this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.0
      this.musicGain.connect(this.master)
    } catch { this.ctx = null }
    return this.ctx
  }

  /** Call once from a user gesture (a click/tap) so browsers allow audio. */
  resume() {
    const c = this.ensure()
    if (c && c.state === 'suspended') c.resume().catch(() => {})
  }

  setMuted(m: boolean) {
    this.muted = m
    if (this.master) this.master.gain.value = m ? 0 : 0.9
  }

  // --- low-level voices -----------------------------------------------------
  private tone(freq: number, dur: number, type: OscType, gain: number, slideTo?: number) {
    const c = this.ensure(); if (!c || this.muted || !this.master) return
    const t = c.currentTime
    const o = c.createOscillator(); const g = c.createGain()
    o.type = type; o.frequency.setValueAtTime(freq, t)
    if (slideTo !== undefined) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g); g.connect(this.master)
    o.start(t); o.stop(t + dur + 0.02)
  }

  private noise(dur: number, gain: number, hp = 400, lp = 6000) {
    const c = this.ensure(); if (!c || this.muted || !this.master) return
    const t = c.currentTime
    const n = Math.floor(c.sampleRate * dur)
    const buf = c.createBuffer(1, n, c.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n)
    const src = c.createBufferSource(); src.buffer = buf
    const hpF = c.createBiquadFilter(); hpF.type = 'highpass'; hpF.frequency.value = hp
    const lpF = c.createBiquadFilter(); lpF.type = 'lowpass'; lpF.frequency.value = lp
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(hpF); hpF.connect(lpF); lpF.connect(g); g.connect(this.master)
    src.start(t); src.stop(t + dur + 0.02)
  }

  // --- named game events ----------------------------------------------------
  ui() { this.tone(660, 0.08, 'square', 0.12) }
  back() { this.tone(330, 0.09, 'square', 0.12) }
  coin() { this.tone(988, 0.07, 'square', 0.14); setTimeout(() => this.tone(1319, 0.12, 'square', 0.14), 70) }
  hit(heavy: boolean) {
    this.noise(heavy ? 0.14 : 0.08, heavy ? 0.5 : 0.3, 300, heavy ? 3000 : 5000)
    this.tone(heavy ? 140 : 220, heavy ? 0.16 : 0.09, 'triangle', heavy ? 0.4 : 0.22, heavy ? 60 : 110)
  }
  block() { this.tone(520, 0.1, 'sawtooth', 0.12, 300); this.noise(0.05, 0.15, 1200, 7000) }
  jump() { this.tone(300, 0.14, 'sine', 0.14, 620) }
  blast() { this.tone(680, 0.22, 'sawtooth', 0.16, 240); this.tone(1020, 0.18, 'sine', 0.08, 360) }
  superCast() {
    this.tone(180, 0.5, 'sawtooth', 0.22, 900)
    this.tone(90, 0.5, 'square', 0.14, 300)
    this.noise(0.5, 0.25, 200, 4000)
    setTimeout(() => this.tone(1200, 0.3, 'sine', 0.14, 500), 120)
  }
  ko() {
    this.noise(0.5, 0.5, 100, 2500)
    this.tone(200, 0.6, 'sawtooth', 0.3, 40)
    setTimeout(() => this.tone(120, 0.5, 'square', 0.2, 50), 90)
  }
  fight() {
    this.tone(523, 0.12, 'square', 0.18)
    setTimeout(() => this.tone(659, 0.12, 'square', 0.18), 110)
    setTimeout(() => this.tone(1047, 0.3, 'square', 0.2), 220)
  }
  win() {
    const notes = [523, 659, 784, 1047]
    notes.forEach((n, i) => setTimeout(() => this.tone(n, 0.18, 'square', 0.18), i * 120))
  }

  // --- background music: a looping minor-key battle riff --------------------
  startMusic() {
    const c = this.ensure(); if (!c || !this.musicGain) return
    this.musicOn = true
    this.musicGain.gain.setTargetAtTime(this.muted ? 0 : 0.16, c.currentTime, 0.4)
    if (this.musicId) return
    // A natural-minor-ish bass + arp pattern (eighth notes @ ~140bpm).
    const bass = [55, 55, 82.41, 73.42, 65.41, 65.41, 98, 82.41]       // A1 ..
    const arp = [220, 329.63, 440, 329.63, 261.63, 392, 523.25, 392]    // bright lead
    const step = () => {
      const cc = this.ctx; if (!cc || !this.musicGain) return
      if (!this.musicOn) return
      const i = this.musicStep % 8
      const t = cc.currentTime
      // bass
      this.mnote(bass[i], 0.22, 'triangle', 0.5, t)
      // lead on off-beats
      if (i % 2 === 0) this.mnote(arp[i], 0.18, 'square', 0.18, t)
      // soft kick
      if (i % 4 === 0) this.mkick(t)
      this.musicStep++
    }
    step()
    this.musicId = window.setInterval(step, 214)
  }
  stopMusic() {
    this.musicOn = false
    if (this.musicGain && this.ctx) this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2)
    if (this.musicId) { clearInterval(this.musicId); this.musicId = 0 }
  }
  private mnote(freq: number, dur: number, type: OscType, gain: number, t: number) {
    const c = this.ctx; if (!c || !this.musicGain) return
    const o = c.createOscillator(); const g = c.createGain()
    o.type = type; o.frequency.setValueAtTime(freq, t)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g); g.connect(this.musicGain)
    o.start(t); o.stop(t + dur + 0.02)
  }
  private mkick(t: number) {
    const c = this.ctx; if (!c || !this.musicGain) return
    const o = c.createOscillator(); const g = c.createGain()
    o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12)
    g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14)
    o.connect(g); g.connect(this.musicGain)
    o.start(t); o.stop(t + 0.16)
  }
}

export const sfx = new Sfx()
