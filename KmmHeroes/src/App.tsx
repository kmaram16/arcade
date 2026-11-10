// KMM LEGENDS — game shell: title, fighter select (coins + unlocks), the 3D
// arena, live HUD, and results. The 3D combat itself lives in game.ts.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Arena, type HudState } from './game'
import { HEROES, VILLAINS, FREE_IDS, byId, type Fighter } from './fighters'
import { pickLang, makeT, type Lang } from './i18n'
import { sfx } from './sound'

type Screen = 'title' | 'select' | 'fight' | 'result'
type Mode = 'cpu' | '2p'
type Step = 'p1' | 'p2'

const COINS_KEY = 'kmmlegends.coins'
const UNLOCK_KEY = 'kmmlegends.unlocked'

const hx = (n: number) => '#' + n.toString(16).padStart(6, '0')

function loadCoins(): number {
  try { return Math.max(0, parseInt(localStorage.getItem(COINS_KEY) || '0', 10) || 0) } catch { return 0 }
}
function loadUnlocked(): Set<string> {
  const s = new Set(FREE_IDS)
  try { (JSON.parse(localStorage.getItem(UNLOCK_KEY) || '[]') as string[]).forEach(id => s.add(id)) } catch { /* ignore */ }
  return s
}

export default function App() {
  const [lang, setLang] = useState<Lang>(pickLang())
  const t = makeT(lang)
  const [screen, setScreen] = useState<Screen>('title')
  const [mode, setMode] = useState<Mode>('cpu')
  const [step, setStep] = useState<Step>('p1')
  const [tab, setTab] = useState<'hero' | 'villain'>('hero')
  const [p1, setP1] = useState('superk')
  const [p2, setP2] = useState('norberto')
  const [coins, setCoins] = useState(loadCoins())
  const [unlocked, setUnlocked] = useState<Set<string>>(loadUnlocked())
  const [showControls, setShowControls] = useState(false)
  const [muted, setMuted] = useState(false)
  const [hud, setHud] = useState<HudState | null>(null)
  const [result, setResult] = useState<{ winner: 1 | 2; reward: number } | null>(null)
  const [toast, setToast] = useState<{ msg: string; good: boolean } | null>(null)
  const [fightNonce, setFightNonce] = useState(0)

  const hostRef = useRef<HTMLDivElement | null>(null)
  const arenaRef = useRef<Arena | null>(null)
  const aliveRef = useRef(false)
  const resultRef = useRef<HTMLDivElement | null>(null)

  // persist coins + unlocks
  useEffect(() => { try { localStorage.setItem(COINS_KEY, String(coins)) } catch { /* ignore */ } }, [coins])
  useEffect(() => { try { localStorage.setItem(UNLOCK_KEY, JSON.stringify([...unlocked])) } catch { /* ignore */ } }, [unlocked])
  useEffect(() => { try { localStorage.setItem('arcade.lang', lang) } catch { /* ignore */ } }, [lang])

  const popToast = useCallback((msg: string, good = false) => {
    setToast({ msg, good })
    window.setTimeout(() => setToast(null), 1600)
  }, [])

  const click = useCallback(() => { sfx.resume(); sfx.ui() }, [])

  // ----- fight lifecycle -----
  useEffect(() => {
    if (screen !== 'fight' || !hostRef.current) return
    aliveRef.current = true
    sfx.resume(); if (!muted) sfx.startMusic()
    const arena = new Arena(hostRef.current, {
      p1: byId(p1), p2: byId(p2), p2cpu: mode === 'cpu', lang,
      stageIndex: Math.floor(Math.random() * 3),
      onHud: h => { if (aliveRef.current) setHud(h) },
      onEnd: w => {
        aliveRef.current = false
        let reward = 0
        if (mode === 'cpu') reward = w === 1 ? 60 : 15
        else reward = 20
        setCoins(c => c + reward)
        if (w === 1 && mode === 'cpu') sfx.win()
        setResult({ winner: w, reward })
        setScreen('result')
      },
    })
    arenaRef.current = arena
    const onKey = (e: KeyboardEvent) => { if (e.code === 'Escape') quitFight() }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      aliveRef.current = false
      sfx.stopMusic()
      arena.dispose(); arenaRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, fightNonce])

  const quitFight = () => { setHud(null); setScreen('select') }

  // ----- navigation -----
  const goSelect = (m: Mode) => { click(); setMode(m); setStep('p1'); setTab('hero'); setScreen('select') }
  const rematch = () => { sfx.fight(); setResult(null); setFightNonce(n => n + 1); setScreen('fight') }

  const roster = tab === 'hero' ? HEROES : VILLAINS

  const choose = (f: Fighter) => {
    if (!unlocked.has(f.id)) {
      // try to unlock
      if (coins >= f.unlock) {
        setCoins(c => c - f.unlock)
        setUnlocked(s => new Set(s).add(f.id))
        sfx.coin(); popToast(`${t('unlocked')} ${f.name}`, true)
      } else {
        sfx.back(); popToast(`${t('needCoins')} (${f.unlock}🪙)`)
      }
      return
    }
    sfx.ui()
    if (step === 'p1') {
      setP1(f.id)
      setStep('p2')
    } else {
      // P2 chosen -> go straight to the fight (effect reads committed state)
      setP2(f.id)
      sfx.resume(); sfx.fight()
      setResult(null); setFightNonce(n => n + 1); setScreen('fight')
    }
  }

  const randomPick = () => {
    const pool = roster.filter(f => unlocked.has(f.id))
    const f = pool[Math.floor(Math.random() * pool.length)]
    if (f) choose(f)
  }

  const toggleMute = () => {
    const m = !muted; setMuted(m); sfx.setMuted(m)
    if (m) sfx.stopMusic(); else if (screen === 'fight') sfx.startMusic()
  }

  // ----- render helpers -----
  const Card = ({ f }: { f: Fighter }) => {
    const lock = !unlocked.has(f.id)
    const sel = (step === 'p1' && p1 === f.id) || (step === 'p2' && p2 === f.id)
    const pw = Math.round(f.power * 2.3)
    return (
      <div
        className={`card${sel ? ' sel' : ''}${lock ? ' locked' : ''}`}
        style={{ ['--c1' as string]: hx(f.suit), ['--c2' as string]: hx(f.accent) }}
        onClick={() => choose(f)}
        role="button"
      >
        <div className="face">{f.icon}</div>
        <div className="nm">{f.name}</div>
        <div className="el">{lang === 'en' ? f.special.en : f.special.es}</div>
        <div className="stat">{[0, 1, 2, 3].map(i => <span key={i} className={`pip${i < pw ? ' on' : ''}`} />)}</div>
        {lock && (
          <div className="lock">
            <div className="big">🔒</div>
            <div className="cost">{f.unlock}🪙</div>
          </div>
        )}
      </div>
    )
  }

  const pickerTitle = mode === 'cpu'
    ? (step === 'p1' ? t('pickP1') : t('pickCpu'))
    : (step === 'p1' ? t('pickP1') : t('pickP2'))

  return (
    <div className="app">
      {/* top bar (hidden during fight) */}
      {screen !== 'fight' && (
        <div className="topbar">
          <div className="brandmini">KMM <b>LEGENDS</b></div>
          <div className="spacer" />
          <span className="coinpill">🪙 {coins}</span>
          <button className="icobtn" onClick={() => { click(); setLang(l => l === 'es' ? 'en' : 'es') }} title="Language">{lang === 'es' ? '🇪🇸' : '🇬🇧'}</button>
          <button className="icobtn" onClick={toggleMute} title="Sound">{muted ? '🔇' : '🔊'}</button>
        </div>
      )}

      {/* ---------- TITLE ---------- */}
      {screen === 'title' && (
        <div className="title">
          <div className="heroemoji">🦸</div>
          <div className="logo">KMM<br /><span className="k">LEGENDS</span></div>
          <div className="sub">{t('tagline')}</div>
          <div className="cta">
            <button className="btn big" onClick={() => goSelect('cpu')}>⚔️ {t('vsCpu')}</button>
            <button className="btn blue" onClick={() => goSelect('2p')}>👥 {t('vs2p')}</button>
            <button className="btn secondary" onClick={() => { click(); setShowControls(true) }}>🎮 {t('howTo')}</button>
          </div>
          <div className="hint">{lang === 'es'
            ? 'Teclado o mando • gana monedas para desbloquear 90+ luchadores'
            : 'Keyboard or gamepad • win coins to unlock 90+ fighters'}</div>
        </div>
      )}

      {/* ---------- SELECT ---------- */}
      {screen === 'select' && (
        <div className="select">
          <div className="selhead">
            <h2><span className="who">{pickerTitle}</span></h2>
          </div>
          <div className="tabs">
            <button className={`tab hero${tab === 'hero' ? ' on' : ''}`} onClick={() => { click(); setTab('hero') }}>{t('heroes')}</button>
            <button className={`tab villain${tab === 'villain' ? ' on' : ''}`} onClick={() => { click(); setTab('villain') }}>{t('villains')}</button>
          </div>
          <div className="grid">
            {roster.map(f => <Card key={f.id} f={f} />)}
          </div>
          <div className="selfoot">
            <button className="btn secondary" onClick={() => { click(); if (step === 'p2') setStep('p1'); else setScreen('title') }}>← {t('back')}</button>
            <div className="chosen">
              <span className="chip">{byId(p1).icon} {byId(p1).name}</span>
              <span className="chip"><span className="vs">VS</span> {step === 'p2' ? '…' : `${byId(p2).icon} ${byId(p2).name}`}</span>
            </div>
            <button className="btn blue" onClick={() => { click(); randomPick() }}>🎲</button>
          </div>
        </div>
      )}

      {/* ---------- FIGHT ---------- */}
      {screen === 'fight' && (
        <div className="fight">
          <div className="arena" ref={hostRef} />
          <div className="hud">
            {hud && (
              <>
                <div className="hudtop">
                  <div className="side left">
                    <div className="namerow">
                      <span>{hud.p1.icon} {hud.p1.name}</span>
                      <span className="wins">{[0, 1].map(i => <span key={i} className={`w${i < hud.p1.wins ? ' on' : ''}`} />)}</span>
                    </div>
                    <div className="bar"><div className={`fill${hud.p1.hp < 0.3 ? ' low' : ''}`} style={{ transform: `scaleX(${hud.p1.hp})` }} /></div>
                    <div className={`supbar${hud.p1.sup >= 1 ? ' full' : ''}`}><div className="fill" style={{ transform: `scaleX(${hud.p1.sup})` }} /></div>
                  </div>
                  <div className="timer">{hud.timer}</div>
                  <div className="side right">
                    <div className="namerow">
                      <span>{hud.p2.name} {hud.p2.icon}</span>
                      <span className="wins">{[0, 1].map(i => <span key={i} className={`w${i < hud.p2.wins ? ' on' : ''}`} />)}</span>
                    </div>
                    <div className="bar"><div className={`fill${hud.p2.hp < 0.3 ? ' low' : ''}`} style={{ transform: `scaleX(${hud.p2.hp})` }} /></div>
                    <div className={`supbar${hud.p2.sup >= 1 ? ' full' : ''}`}><div className="fill" style={{ transform: `scaleX(${hud.p2.sup})` }} /></div>
                  </div>
                </div>
                {hud.banner && <div className={`banner ${hud.big ? 'big' : 'small'}`}>{hud.banner}</div>}
              </>
            )}
            <button className="btn secondary fightpause" onClick={() => { click(); quitFight() }}>⏸ {t('menu')}</button>
          </div>
        </div>
      )}

      {/* ---------- RESULT ---------- */}
      {screen === 'result' && result && (
        <div className="result" ref={resultRef}>
          <div className={`big ${(mode === 'cpu' && result.winner === 1) || mode === '2p' ? 'win' : 'lose'}`}>
            {mode === '2p'
              ? (result.winner === 1 ? t('p1wins') : t('p2wins'))
              : (result.winner === 1 ? t('win') : t('lose'))}
          </div>
          {result.reward > 0 && <div className="reward">+{result.reward} 🪙 {t('coins')}</div>}
          <div className="cta">
            <button className="btn big" onClick={rematch}>🔁 {t('rematch')}</button>
            <button className="btn blue" onClick={() => { click(); setStep('p1'); setScreen('select') }}>🧑‍🤝‍🧑 {lang === 'es' ? 'Cambiar' : 'Change'}</button>
            <button className="btn secondary" onClick={() => { click(); setScreen('title') }}>🏠 {t('menu')}</button>
          </div>
        </div>
      )}

      {/* ---------- CONTROLS MODAL ---------- */}
      {showControls && (
        <div className="modal" onClick={() => { click(); setShowControls(false) }}>
          <div className="sheet" onClick={e => e.stopPropagation()}>
            <h2>🎮 {t('howTo')}</h2>
            <div className="ctrlsec">{lang === 'es' ? 'Jugador 1 (teclado)' : 'Player 1 (keyboard)'}</div>
            <div className="ctrlgrid">
              <span className="k">A / D</span><span className="lbl">{t('ctrlMove')}</span><span className="p">{t('pad')}: ⟵⟶</span>
              <span className="k">W</span><span className="lbl">{t('ctrlJump')}</span><span className="p">A</span>
              <span className="k">S</span><span className="lbl">{t('ctrlBlock')}</span><span className="p">B</span>
              <span className="k">F</span><span className="lbl">{t('ctrlLight')}</span><span className="p">X</span>
              <span className="k">G</span><span className="lbl">{t('ctrlHeavy')}</span><span className="p">Y</span>
              <span className="k">H</span><span className="lbl">{t('ctrlSpecial')}</span><span className="p">RB</span>
              <span className="k">T</span><span className="lbl">{t('ctrlSuper')}</span><span className="p">RT</span>
            </div>
            <div className="ctrlsec">{lang === 'es' ? 'Jugador 2 (teclado)' : 'Player 2 (keyboard)'}</div>
            <div className="ctrlgrid">
              <span className="k p2">◄ ►</span><span className="lbl">{t('ctrlMove')}</span><span className="p">{t('pad')} 2</span>
              <span className="k p2">▲</span><span className="lbl">{t('ctrlJump')}</span><span className="p"></span>
              <span className="k p2">▼</span><span className="lbl">{t('ctrlBlock')}</span><span className="p"></span>
              <span className="k p2">1</span><span className="lbl">{t('ctrlLight')}</span><span className="p"></span>
              <span className="k p2">2</span><span className="lbl">{t('ctrlHeavy')}</span><span className="p"></span>
              <span className="k p2">3</span><span className="lbl">{t('ctrlSpecial')}</span><span className="p"></span>
              <span className="k p2">0</span><span className="lbl">{t('ctrlSuper')}</span><span className="p"></span>
            </div>
            <div style={{ marginTop: 20, textAlign: 'center' }}>
              <button className="btn" onClick={() => { click(); setShowControls(false) }}>{t('close')}</button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className={`toast${toast.good ? ' good' : ''}`}>{toast.msg}</div>}
    </div>
  )
}
