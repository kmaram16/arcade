// Bilingual UI strings (Spanish default + English), matching the KMM arcade.
export type Lang = 'es' | 'en'

export function pickLang(): Lang {
  try {
    const s = (localStorage.getItem('arcade.lang') || navigator.language || 'es').slice(0, 2).toLowerCase()
    return s === 'en' ? 'en' : 'es'
  } catch { return 'es' }
}

type Dict = Record<string, { es: string; en: string }>
const S: Dict = {
  title: { es: 'KMM Legends', en: 'KMM Legends' },
  tagline: { es: 'Choque de héroes y villanos', en: 'Hero & villain clash' },
  play: { es: 'JUGAR', en: 'PLAY' },
  vsCpu: { es: '1 Jugador (vs CPU)', en: '1 Player (vs CPU)' },
  vs2p: { es: '2 Jugadores', en: '2 Players' },
  howTo: { es: 'Controles', en: 'Controls' },
  pickP1: { es: 'Jugador 1: elige tu personaje', en: 'Player 1: pick your fighter' },
  pickP2: { es: 'Jugador 2: elige tu personaje', en: 'Player 2: pick your fighter' },
  pickCpu: { es: 'Elige al rival (CPU)', en: 'Pick the rival (CPU)' },
  heroes: { es: 'HÉROES', en: 'HEROES' },
  villains: { es: 'VILLANOS', en: 'VILLAINS' },
  locked: { es: 'Bloqueado', en: 'Locked' },
  unlock: { es: 'Desbloquear', en: 'Unlock' },
  unlocked: { es: '¡Desbloqueado!', en: 'Unlocked!' },
  needCoins: { es: 'Te faltan monedas', en: 'Not enough coins' },
  coins: { es: 'Monedas', en: 'Coins' },
  start: { es: '¡LUCHAR!', en: 'FIGHT!' },
  back: { es: 'Atrás', en: 'Back' },
  round: { es: 'Asalto', en: 'Round' },
  fight: { es: '¡LUCHA!', en: 'FIGHT!' },
  ko: { es: '¡K.O.!', en: 'K.O.!' },
  win: { es: '¡GANAS!', en: 'YOU WIN!' },
  lose: { es: 'Has perdido', en: 'You lose' },
  p1wins: { es: '¡Gana Jugador 1!', en: 'Player 1 wins!' },
  p2wins: { es: '¡Gana Jugador 2!', en: 'Player 2 wins!' },
  rematch: { es: 'Revancha', en: 'Rematch' },
  menu: { es: 'Menú', en: 'Menu' },
  reward: { es: 'Recompensa', en: 'Reward' },
  super: { es: 'SÚPER', en: 'SUPER' },
  ctrlMove: { es: 'Mover', en: 'Move' },
  ctrlJump: { es: 'Saltar', en: 'Jump' },
  ctrlBlock: { es: 'Bloquear', en: 'Block' },
  ctrlLight: { es: 'Golpe rápido', en: 'Quick hit' },
  ctrlHeavy: { es: 'Golpe fuerte', en: 'Heavy hit' },
  ctrlSpecial: { es: 'Especial', en: 'Special' },
  ctrlSuper: { es: 'Súper (barra llena)', en: 'Super (full bar)' },
  pad: { es: 'Mando', en: 'Gamepad' },
  close: { es: 'Cerrar', en: 'Close' },
}

export function makeT(lang: Lang) {
  return (k: keyof typeof S): string => (S[k] ? S[k][lang] : k as string)
}
