// KMM LEGENDS — game shell: title, difficulty, fighter select (coins + unlocks),
// 1P / 2P / Arcade-ladder modes, the 3D arena, live HUD and results.
// The 3D combat itself lives in game.ts.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Arena, type HudState, type Difficulty } from './game'
import { HEROES, VILLAINS, ROSTER, FREE_IDS, byId, type Fighter } from './fighters'
import { pickLang, makeT, type Lang } from './i18n'
import { sfx } from './sound'

type Screen = 'title' | 'select' | 'fight' | 'result'
type Mode = 'cpu' | '2p' | 'arcade'
type Step = 'p1' | 'p2'
type ResultKind = 'win' | 'lose' | 'champion' | 'p1' | 'p2'

const COINS_KEY = 'kmmlegends.coins'
const UNLOCK_KEY = 'kmmlegends.unlocked'
const DIFF_KEY = 'kmmlegends.diff'
const DELUXE_KEY = 'kmmlegends.deluxe'
const DELUXE_COST = 500       // coins to unlock the Deluxe Edition (free coins, no real money)
const LADDER_LEN = 5          // 4 challengers + the boss

const hx = (n: number) => '#' + n.toString(16).padStart(6, '0')
const es = (lang: Lang, a: string, b: string) => (lang === 'en' ? b : a)

function loadCoins(): number {
  try { return Math.max(0, parseInt(localStorage.getItem(COINS_KEY) || '0', 10) || 0) } catch { return 0 }
}
function loadUnlocked(): Set<string> {
  const s = new Set(FREE_IDS)
  try { (JSON.parse(localStorage.getItem(UNLOCK_KEY) || '[]') as string[]).forEach(id => s.add(id)) } catch { /* ignore */ }
  return s
}
function loadDiff(): Difficulty {
  try { const d = localStorage.getItem(DIFF_KEY); if (d === 'easy' || d === 'hard') return d } catch { /* ignore */ }
  return 'normal'
}
function loadDeluxe(): boolean {
  try { return localStorage.getItem(DELUXE_KEY) === '1' } catch { return false }
}
// Build an arcade ladder: random challengers, boss Norberto last. Deluxe fighters
// join the pool only once the Deluxe Edition is unlocked.
function buildLadder(playerId: string, deluxe: boolean): string[] {
  const pool = ROSTER.filter(f => f.id !== playerId && f.id !== 'norberto' && (deluxe || !f.deluxe)).map(f => f.id)
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[pool[i], pool[j]] = [pool[j], pool[i]] }
  return [...pool.slice(0, LADDER_LEN - 1), 'norberto']
}

export default function App() {
  const [lang, setLang] = useState<Lang>(pickLang())
  const t = makeT(lang)
  const [screen, setScreen] = useState<Screen>('title')
  const [mode, setMode] = useState<Mode>('cpu')
  const [diff, setDiff] = useState<Difficulty>(loadDiff())
  const [step, setStep] = useState<Step>('p1')
  const [tab, setTab] = useState<'hero' | 'villain'>('hero')
  const [p1, setP1] = useState('superk')
  const [p2, setP2] = useState('norberto')
  const [coins, setCoins] = useState(loadCoins())
  const [unlocked, setUnlocked] = useState<Set<string>>(loadUnlocked())
  const [deluxe, setDeluxe] = useState(loadDeluxe())
  const [gold, setGold] = useState(false)   // use golden skin for player's fighter
  const [showControls, setShowControls] = useState(false)
  const [muted, setMuted] = useState(false)
  const [hud, setHud] = useState<HudState | null>(null)
  const [result, setResult] = useState<{ kind: ResultKind; reward: number } | null>(null)
  const [toast, setToast] = useState<{ msg: string; good: boolean } | null>(null)
  const [fightNonce, setFightNonce] = useState(0)
  // arcade ladder
  const [ladder, setLadder] = useState<string[]>([])
  const [ladderIdx, setLadderIdx] = useState(0)

  const hostRef = useRef<HTMLDivElement | null>(null)
  const arenaRef = useRef<Arena | null>(null)
  const aliveRef = useRef(false)

  useEffect(() => { try { localStorage.setItem(COINS_KEY, String(coins)) } catch { /* ignore */ } }, [coins])
  useEffect(() => { try { localStorage.setItem(UNLOCK_KEY, JSON.stringify([...unlocked])) } catch { /* ignore */ } }, [unlocked])
  useEffect(() => { try { localStorage.setItem('arcade.lang', lang) } catch { /* ignore */ } }, [lang])
  useEffect(() => { try { localStorage.setItem(DIFF_KEY, diff) } catch { /* ignore */ } }, [diff])
  useEffect(() => { try { localStorage.setItem(DELUXE_KEY, deluxe ? '1' : '0') } catch { /* ignore */ } }, [deluxe])
  // Gold skin is a Deluxe perk; turn it off if Deluxe isn't owned.
  useEffect(() => { if (!deluxe && gold) setGold(false) }, [deluxe, gold])

  const popToast = useCallback((msg: string, good = false) => {
    setToast({ msg, good })
    window.setTimeout(() => setToast(null), 1600)
  }, [])

  const click = useCallback(() => { sfx.resume(); sfx.ui() }, [])

  const startFight = () => { sfx.resume(); sfx.fight(); setResult(null); setHud(null); setFightNonce(n => n + 1); setScreen('fight') }

  // ----- fight lifecycle -----
  useEffect(() => {
    if (screen !== 'fight' || !hostRef.current) return
    aliveRef.current = true
    sfx.resume(); if (!muted) sfx.startMusic()
    const isCpu = mode === 'cpu' || mode === 'arcade'
    const stageCount = deluxe ? 5 : 3
    const arena = new Arena(hostRef.current, {
      p1: byId(p1), p2: byId(p2), p2cpu: isCpu, lang, difficulty: diff,
      p1gold: gold, p2gold: mode === '2p' ? false : false,
      stageIndex: mode === 'arcade' ? ladderIdx % stageCount : Math.floor(Math.random() * stageCount),
      onHud: h => { if (aliveRef.current) setHud(h) },
      onEnd: w => {
        aliveRef.current = false
        if (mode === 'arcade') {
          if (w === 1) {
            const next = ladderIdx + 1
            const reward = 40 + ladderIdx * 10
            setCoins(c => c + reward)
            if (next >= ladder.length) { sfx.win(); setResult({ kind: 'champion', reward: reward + 100 }); setCoins(c => c + 100); setScreen('result') }
            else {
              sfx.win()
              setLadderIdx(next); setP2(ladder[next])
              popToast(`${es(lang, '¡Siguiente!', 'Next!')} ${byId(ladder[next]).icon} ${byId(ladder[next]).name}`, true)
              window.setTimeout(() => startFight(), 900)
            }
          } else { setResult({ kind: 'lose', reward: 10 }); setCoins(c => c + 10); setScreen('result') }
          return
        }
        let reward = 0
        if (mode === 'cpu') reward = w === 1 ? 60 : 15
        else reward = 20
        setCoins(c => c + reward)
        if (w === 1 && mode === 'cpu') sfx.win()
        setResult({ kind: mode === '2p' ? (w === 1 ? 'p1' : 'p2') : (w === 1 ? 'win' : 'lose'), reward })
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

  const quitFight = () => { setHud(null); setScreen('title') }

  // ----- navigation -----
  const goSelect = (m: Mode) => { click(); setMode(m); setStep('p1'); setTab('hero'); setScreen('select') }

  const rematch = () => {
    if (mode === 'arcade') { const l = buildLadder(p1, deluxe); setLadder(l); setLadderIdx(0); setP2(l[0]) }
    startFight()
  }

  const buyDeluxe = () => {
    if (deluxe) return
    if (coins >= DELUXE_COST) {
      setCoins(c => c - DELUXE_COST); setDeluxe(true)
      sfx.win(); popToast(es(lang, '✨ ¡Edición Deluxe desbloqueada!', '✨ Deluxe Edition unlocked!'), true)
    } else { sfx.back(); popToast(`${es(lang, 'Necesitas', 'You need')} ${DELUXE_COST}🪙`) }
  }

  // Deluxe fighters are hidden until the Deluxe Edition is unlocked.
  const roster = (tab === 'hero' ? HEROES : VILLAINS).filter(f => deluxe || !f.deluxe)

  const choose = (f: Fighter) => {
    if (!unlocked.has(f.id)) {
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
      if (mode === 'arcade') {
        const l = buildLadder(f.id, deluxe)
        setLadder(l); setLadderIdx(0); setP2(l[0])
        sfx.resume(); sfx.fight(); setResult(null); setHud(null); setFightNonce(n => n + 1); setScreen('fight')
      } else setStep('p2')
    } else {
      setP2(f.id)
      sfx.resume(); sfx.fight(); setResult(null); setHud(null); setFightNonce(n => n + 1); setScreen('fight')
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
        {f.deluxe && <div className="dxtag">✨</div>}
        {lock && (<div className="lock"><div className="big">🔒</div><div className="cost">{f.unlock}🪙</div></div>)}
      </div>
    )
  }

  const pickerTitle = mode === 'arcade'
    ? es(lang, 'Elige tu héroe — ¡Modo Arcade!', 'Pick your hero — Arcade Mode!')
    : mode === 'cpu'
      ? (step === 'p1' ? t('pickP1') : t('pickCpu'))
      : (step === 'p1' ? t('pickP1') : t('pickP2'))

  const DiffBtn = ({ d, label }: { d: Difficulty; label: string }) => (
    <button className={`diffbtn${diff === d ? ' on' : ''}`} onClick={() => { click(); setDiff(d) }}>{label}</button>
  )

  return (
    <div className={`app${deluxe ? ' deluxe' : ''}`}>
      {screen !== 'fight' && (
        <div className="topbar">
          <div className="brandmini">KMM <b>LEGENDS</b></div>
          {deluxe && <span className="deluxebadge">✨ DELUXE</span>}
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
          <div className="difrow">
            <span className="diflabel">{es(lang, 'Dificultad', 'Difficulty')}:</span>
            <DiffBtn d="easy" label={es(lang, 'Fácil', 'Easy')} />
            <DiffBtn d="normal" label={es(lang, 'Normal', 'Normal')} />
            <DiffBtn d="hard" label={es(lang, 'Difícil', 'Hard')} />
          </div>
          <div className="cta">
            <button className="btn big" onClick={() => goSelect('arcade')}>🏆 {es(lang, 'Modo Arcade', 'Arcade Mode')}</button>
            <button className="btn blue" onClick={() => goSelect('cpu')}>⚔️ {t('vsCpu')}</button>
            <button className="btn secondary" onClick={() => goSelect('2p')}>👥 {t('vs2p')}</button>
            <button className="btn secondary" onClick={() => { click(); setShowControls(true) }}>🎮 {t('howTo')}</button>
          </div>
          <div className="hint">{es(lang,
            'Arcade: vence a 5 rivales hasta el jefe • gana monedas para 90+ luchadores',
            'Arcade: beat 5 rivals up to the boss • win coins for 90+ fighters')}</div>

          {/* DELUXE EDITION — unlocked with free coins (never real money) */}
          <div className="deluxebox">
            {deluxe ? (
              <div className="deluxeowned">✨ {es(lang, '¡Tienes la Edición DELUXE!', 'You own the DELUXE Edition!')} ✨<br />
                <span className="deluxesmall">{es(lang, 'Skins doradas · luchadores secretos · arenas extra', 'Golden skins · secret fighters · bonus arenas')}</span></div>
            ) : (
              <>
                <div className="deluxetitle">✨ {es(lang, 'EDICIÓN DELUXE', 'DELUXE EDITION')} ✨</div>
                <div className="deluxesmall">{es(lang,
                  'Skins doradas, luchadores secretos, arenas extra y tema dorado.',
                  'Golden skins, secret fighters, bonus arenas and a gold theme.')}</div>
                <button className="btn deluxebtn" onClick={() => { click(); buyDeluxe() }}>
                  {es(lang, 'Desbloquear', 'Unlock')} — {DELUXE_COST}🪙
                </button>
                <div className="deluxenote">{es(lang, 'Con monedas gratis del juego — nunca dinero real.', 'With free in-game coins — never real money.')}</div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ---------- SELECT ---------- */}
      {screen === 'select' && (
        <div className="select">
          <div className="selhead"><h2><span className="who">{pickerTitle}</span></h2></div>
          <div className="tabs">
            <button className={`tab hero${tab === 'hero' ? ' on' : ''}`} onClick={() => { click(); setTab('hero') }}>{t('heroes')}</button>
            <button className={`tab villain${tab === 'villain' ? ' on' : ''}`} onClick={() => { click(); setTab('villain') }}>{t('villains')}</button>
          </div>
          <div className="grid">{roster.map(f => <Card key={f.id} f={f} />)}</div>
          <div className="selfoot">
            <button className="btn secondary" onClick={() => { click(); if (step === 'p2') setStep('p1'); else setScreen('title') }}>← {t('back')}</button>
            {deluxe && (
              <button className={`btn secondary goldtoggle${gold ? ' on' : ''}`} onClick={() => { click(); setGold(g => !g) }}>
                ✨ {es(lang, 'Oro', 'Gold')}: {gold ? es(lang, 'SÍ', 'ON') : 'OFF'}
              </button>
            )}
            <div className="chosen">
              <span className="chip">{byId(p1).icon} {byId(p1).name}</span>
              {mode !== 'arcade' && <span className="chip"><span className="vs">VS</span> {step === 'p2' ? '…' : `${byId(p2).icon} ${byId(p2).name}`}</span>}
              {mode === 'arcade' && <span className="chip">🏆 {es(lang, '5 rivales', '5 rivals')}</span>}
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
                    {hud.p1.combo >= 2 && <div className="combo">{hud.p1.combo} {es(lang, 'GOLPES', 'HITS')}</div>}
                  </div>
                  <div className="timer">
                    {hud.timer}
                    {mode === 'arcade' && <div className="ladderpill">🏆 {ladderIdx + 1}/{ladder.length}</div>}
                  </div>
                  <div className="side right">
                    <div className="namerow">
                      <span>{hud.p2.name} {hud.p2.icon}</span>
                      <span className="wins">{[0, 1].map(i => <span key={i} className={`w${i < hud.p2.wins ? ' on' : ''}`} />)}</span>
                    </div>
                    <div className="bar"><div className={`fill${hud.p2.hp < 0.3 ? ' low' : ''}`} style={{ transform: `scaleX(${hud.p2.hp})` }} /></div>
                    <div className={`supbar${hud.p2.sup >= 1 ? ' full' : ''}`}><div className="fill" style={{ transform: `scaleX(${hud.p2.sup})` }} /></div>
                    {hud.p2.combo >= 2 && <div className="combo r">{hud.p2.combo} {es(lang, 'GOLPES', 'HITS')}</div>}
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
        <div className="result">
          {result.kind === 'champion' && <div className="heroemoji">🏆</div>}
          <div className={`big ${result.kind === 'lose' || result.kind === 'p2' ? 'lose' : 'win'}`}>
            {result.kind === 'champion' ? es(lang, '¡CAMPEÓN!', 'CHAMPION!')
              : result.kind === 'win' ? t('win')
                : result.kind === 'lose' ? t('lose')
                  : result.kind === 'p1' ? t('p1wins') : t('p2wins')}
          </div>
          {result.kind === 'champion' && <div className="reward">{es(lang, '¡Venciste a todos los rivales!', 'You beat every rival!')}</div>}
          {result.reward > 0 && <div className="reward">+{result.reward} 🪙 {t('coins')}</div>}
          <div className="cta">
            {mode === 'arcade' && result.kind === 'lose'
              ? <button className="btn big" onClick={() => { click(); rematch() }}>🔁 {es(lang, 'Reintentar', 'Retry')}</button>
              : <button className="btn big" onClick={() => { click(); rematch() }}>🔁 {mode === 'arcade' ? es(lang, 'Jugar de nuevo', 'Play again') : t('rematch')}</button>}
            <button className="btn blue" onClick={() => { click(); setStep('p1'); setScreen('select') }}>🧑‍🤝‍🧑 {es(lang, 'Cambiar', 'Change')}</button>
            <button className="btn secondary" onClick={() => { click(); setScreen('title') }}>🏠 {t('menu')}</button>
          </div>
        </div>
      )}

      {/* ---------- CONTROLS MODAL ---------- */}
      {showControls && (
        <div className="modal" onClick={() => { click(); setShowControls(false) }}>
          <div className="sheet" onClick={e => e.stopPropagation()}>
            <h2>🎮 {t('howTo')}</h2>
            <div className="ctrlsec">{es(lang, 'Jugador 1 (teclado)', 'Player 1 (keyboard)')}</div>
            <div className="ctrlgrid">
              <span className="k">A / D</span><span className="lbl">{t('ctrlMove')}</span><span className="p">{t('pad')}: ⟵⟶</span>
              <span className="k">W</span><span className="lbl">{t('ctrlJump')}</span><span className="p">A</span>
              <span className="k">S</span><span className="lbl">{t('ctrlBlock')}</span><span className="p">B</span>
              <span className="k">F</span><span className="lbl">{t('ctrlLight')}</span><span className="p">X</span>
              <span className="k">G</span><span className="lbl">{t('ctrlHeavy')}</span><span className="p">Y</span>
              <span className="k">H</span><span className="lbl">{t('ctrlSpecial')}</span><span className="p">RB</span>
              <span className="k">T</span><span className="lbl">{t('ctrlSuper')}</span><span className="p">RT</span>
            </div>
            <div className="ctrlsec">{es(lang, 'Jugador 2 (teclado)', 'Player 2 (keyboard)')}</div>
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
