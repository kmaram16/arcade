// KMM HEROES: ARENA — fighter roster (50 heroes + 50 villains).
//
// All ORIGINAL characters (no real Marvel/DC heroes). The KMM cast stars as the
// free "classic" fighters (Kamyar = Súper K, Mami = Lady Llama, Javier =
// Máscara, Super Perro, and the villain Norberto). The rest are unlocked with
// KMM Coins 🪙 earned by winning fights — NO real money.
//
// Every fighter is drawn procedurally from its colors + `feature`, so the game
// needs no external 3D model files.

export type Feature =
  | 'cape' | 'mask' | 'hood' | 'helmet' | 'wings'
  | 'robot' | 'horns' | 'ears' | 'crown' | 'none'

export interface Fighter {
  id: string
  name: string
  side: 'hero' | 'villain'
  icon: string
  suit: number       // main costume color
  accent: number     // secondary / trim color
  skin: number       // skin / metal / fur color
  feature: Feature
  proj: number       // energy blast color
  hp: number         // max health (≈100)
  speed: number      // move multiplier (0.85–1.3)
  power: number      // damage multiplier (0.85–1.3)
  unlock: number     // KMM Coins to unlock (0 = free from the start)
  special: { es: string; en: string }  // special move name
  super: { es: string; en: string }    // super (finisher) name
  desc: { es: string; en: string }
  deluxe?: boolean   // exclusive to the Deluxe Edition (shown only when it's unlocked)
}

// ---------------------------------------------------------------------------
// Signature fighters — the KMM cast + original leads. All FREE (unlock 0).
// ---------------------------------------------------------------------------
const SIG_HEROES: Fighter[] = [
  { id: 'superk', name: 'Súper K', side: 'hero', icon: '⚡', suit: 0x1e5bff, accent: 0xffd23f, skin: 0xe8b98c, feature: 'cape', proj: 0x6fd0ff, hp: 105, speed: 1.1, power: 1.15, unlock: 0, special: { es: 'Rayo Estelar', en: 'Star Beam' }, super: { es: 'Supernova K', en: 'Supernova K' }, desc: { es: 'El héroe máximo: vuela y lanza energía.', en: 'The ultimate hero: flies and blasts energy.' } },
  { id: 'vigia', name: 'El Vigía', side: 'hero', icon: '🦇', suit: 0x23283a, accent: 0x6c7bd6, skin: 0xd9ad85, feature: 'hood', proj: 0x9aa7ff, hp: 100, speed: 1.15, power: 1.0, unlock: 0, special: { es: 'Bumerán', en: 'Boomerang' }, super: { es: 'Noche Eterna', en: 'Eternal Night' }, desc: { es: 'Héroe de la sombra con gadgets.', en: 'Shadow hero with gadgets.' } },
  { id: 'rayo', name: 'Rayo', side: 'hero', icon: '💨', suit: 0xffd21f, accent: 0xd4352a, skin: 0xe8b98c, feature: 'mask', proj: 0xfff07a, hp: 92, speed: 1.3, power: 0.9, unlock: 0, special: { es: 'Carrera Veloz', en: 'Speed Rush' }, super: { es: 'Tormenta Veloz', en: 'Speed Storm' }, desc: { es: 'El más rápido de todos.', en: 'The fastest of them all.' } },
  { id: 'titan', name: 'Titán', side: 'hero', icon: '💪', suit: 0x3f8f4e, accent: 0x9ad06a, skin: 0x8fb36a, feature: 'none', proj: 0x9ad06a, hp: 125, speed: 0.85, power: 1.3, unlock: 0, special: { es: 'Puño Sísmico', en: 'Seismic Fist' }, super: { es: 'Terremoto', en: 'Earthquake' }, desc: { es: 'Fuerza enorme: rompe el suelo.', en: 'Huge strength: smashes the ground.' } },
  { id: 'ladyllama', name: 'Lady Llama', side: 'hero', icon: '🔥', suit: 0xff6a1f, accent: 0xffd23f, skin: 0xe8b98c, feature: 'cape', proj: 0xff5a2a, hp: 98, speed: 1.1, power: 1.1, unlock: 0, special: { es: 'Bola de Fuego', en: 'Fireball' }, super: { es: 'Infierno', en: 'Inferno' }, desc: { es: 'Mami heroína: domina el fuego.', en: 'Mami as a heroine: commands fire.' } },
  { id: 'mascara', name: 'Máscara', side: 'hero', icon: '🎭', suit: 0xd4352a, accent: 0x1e5bff, skin: 0xd9ad85, feature: 'mask', proj: 0xff7a7a, hp: 95, speed: 1.25, power: 0.95, unlock: 0, special: { es: 'Patada Veloz', en: 'Flying Kick' }, super: { es: 'Furia Enmascarada', en: 'Masked Fury' }, desc: { es: 'Javier, el héroe ágil con máscara.', en: 'Javier, the agile masked hero.' } },
  { id: 'flecha', name: 'Flecha', side: 'hero', icon: '🏹', suit: 0x2f7d3a, accent: 0x173f1e, skin: 0xd9ad85, feature: 'hood', proj: 0x8ff07a, hp: 96, speed: 1.15, power: 1.05, unlock: 0, special: { es: 'Flecha Explosiva', en: 'Blast Arrow' }, super: { es: 'Lluvia de Flechas', en: 'Arrow Storm' }, desc: { es: 'Arquero que nunca falla.', en: 'Archer who never misses.' } },
  { id: 'tormenta', name: 'Tormenta', side: 'hero', icon: '🌩️', suit: 0xeaf2ff, accent: 0x3f8fff, skin: 0xe8b98c, feature: 'cape', proj: 0x9fe0ff, hp: 102, speed: 1.1, power: 1.15, unlock: 0, special: { es: 'Rayo del Cielo', en: 'Sky Bolt' }, super: { es: 'Juicio Divino', en: 'Divine Judgment' }, desc: { es: 'Controla el trueno y los rayos.', en: 'Controls thunder and lightning.' } },
  { id: 'superperro', name: 'Super Perro', side: 'hero', icon: '🐶', suit: 0x8a5a2b, accent: 0xd4352a, skin: 0xb07a43, feature: 'ears', proj: 0xffd23f, hp: 100, speed: 1.2, power: 1.0, unlock: 0, special: { es: 'Ladrido Sónico', en: 'Sonic Bark' }, super: { es: 'Cometa Perruno', en: 'Comet Dog' }, desc: { es: '¡El perro héroe que vuela!', en: 'The hero dog that flies!' } },
  { id: 'marea', name: 'Marea', side: 'hero', icon: '🌊', suit: 0x1f9fae, accent: 0x0e5f6a, skin: 0xd9ad85, feature: 'none', proj: 0x4fe0ff, hp: 108, speed: 1.0, power: 1.1, unlock: 0, special: { es: 'Ola', en: 'Wave' }, super: { es: 'Tsunami', en: 'Tsunami' }, desc: { es: 'Rey del mar: ataca con olas.', en: 'King of the sea: attacks with waves.' } },
]

const SIG_VILLAINS: Fighter[] = [
  { id: 'norberto', name: 'Norberto', side: 'villain', icon: '👑', suit: 0x2a1740, accent: 0x9b3cff, skin: 0x6a4a86, feature: 'crown', proj: 0xb14cff, hp: 120, speed: 1.0, power: 1.25, unlock: 0, special: { es: 'Esfera Oscura', en: 'Dark Orb' }, super: { es: 'Apocalipsis', en: 'Apocalypse' }, desc: { es: 'El jefe final: energía oscura.', en: 'The final boss: dark energy.' } },
  { id: 'mechax', name: 'Mecha-X', side: 'villain', icon: '🤖', suit: 0x5a6472, accent: 0xff3b3b, skin: 0x8b95a3, feature: 'robot', proj: 0xff4d4d, hp: 130, speed: 0.85, power: 1.3, unlock: 0, special: { es: 'Láser', en: 'Laser' }, super: { es: 'Misiles X', en: 'X Missiles' }, desc: { es: 'Robot gigante lleno de armas.', en: 'Giant robot full of weapons.' } },
  { id: 'glacial', name: 'Glacial', side: 'villain', icon: '❄️', suit: 0x8fd6ff, accent: 0xeaffff, skin: 0xbfe6ff, feature: 'helmet', proj: 0xbfefff, hp: 100, speed: 0.95, power: 1.1, unlock: 0, special: { es: 'Carámbano', en: 'Icicle' }, super: { es: 'Era Glacial', en: 'Ice Age' }, desc: { es: 'Congela todo lo que toca.', en: 'Freezes all he touches.' } },
  { id: 'toxina', name: 'Toxina', side: 'villain', icon: '☣️', suit: 0x4caf3f, accent: 0x7b3cff, skin: 0x9ad06a, feature: 'hood', proj: 0x7dff3a, hp: 96, speed: 1.1, power: 1.05, unlock: 0, special: { es: 'Veneno', en: 'Venom Shot' }, super: { es: 'Niebla Tóxica', en: 'Toxic Fog' }, desc: { es: 'Villano del veneno verde.', en: 'Villain of green poison.' } },
  { id: 'iman', name: 'Imán', side: 'villain', icon: '🧲', suit: 0xb0202a, accent: 0xc0c6d0, skin: 0xd9ad85, feature: 'helmet', proj: 0xff6a6a, hp: 104, speed: 0.95, power: 1.15, unlock: 0, special: { es: 'Campo Magnético', en: 'Magnet Field' }, super: { es: 'Lluvia de Chatarra', en: 'Scrap Storm' }, desc: { es: 'Controla el metal con la mente.', en: 'Controls metal with his mind.' } },
  { id: 'lasombra', name: 'La Sombra', side: 'villain', icon: '👤', suit: 0x14121a, accent: 0x5a2a7a, skin: 0x201c2a, feature: 'hood', proj: 0x9b3cff, hp: 98, speed: 1.2, power: 1.1, unlock: 0, special: { es: 'Garra Sombría', en: 'Shadow Claw' }, super: { es: 'Oscuridad Total', en: 'Total Darkness' }, desc: { es: 'La sombra de Don\'t Look Back.', en: 'The shadow from Don\'t Look Back.' } },
  { id: 'garra', name: 'Garra', side: 'villain', icon: '🐾', suit: 0x6a1f1f, accent: 0xd4a017, skin: 0xc98a4a, feature: 'ears', proj: 0xffb14c, hp: 102, speed: 1.2, power: 1.15, unlock: 0, special: { es: 'Zarpazo', en: 'Claw Swipe' }, super: { es: 'Frenesí', en: 'Frenzy' }, desc: { es: 'Bestia salvaje con garras.', en: 'Wild beast with claws.' } },
  { id: 'infernal', name: 'Infernal', side: 'villain', icon: '😈', suit: 0x1a1210, accent: 0xff5a1f, skin: 0x3a1410, feature: 'horns', proj: 0xff7a1f, hp: 110, speed: 1.0, power: 1.2, unlock: 0, special: { es: 'Llamarada', en: 'Flame Burst' }, super: { es: 'Volcán', en: 'Volcano' }, desc: { es: 'Villano de fuego del volcán.', en: 'Fire villain from the volcano.' } },
]

// ---------------------------------------------------------------------------
// Extra fighters — unlocked with KMM Coins. Names are original; stats, colors,
// looks and move names are generated deterministically from the name so every
// fighter is distinct and stable across sessions.
// ---------------------------------------------------------------------------
const EXTRA_HERO_NAMES = [
  'Centella', 'Aurora', 'Cometa', 'Relámpago', 'Estelar', 'Vértigo', 'Pulso', 'Fénix', 'Halcón', 'Guardián',
  'Meteoro', 'Prisma', 'Roca', 'Nova', 'Zafiro', 'Escarlata', 'Tifón', 'Sable', 'Centinela', 'Átomo',
  'Órbita', 'Eclipse', 'Galaxia', 'Chispa', 'Voltio', 'Titanio', 'Acero', 'Jade', 'Brisa', 'Cohete',
  'Alas', 'Puño de Hierro', 'Espectro', 'Tigre Azul', 'Cóndor', 'Destello', 'Trueno Joven', 'Luz', 'Dragón Blanco', 'Pantera',
]
const EXTRA_VILLAIN_NAMES = [
  'Caos', 'Cráneo', 'Tinieblas', 'Escorpión', 'Buitre', 'Plaga', 'Cobra', 'Terror', 'Fobia', 'Óxido',
  'Mortis', 'Abismo', 'Vórtice', 'Pesadilla', 'Chatarra', 'Demoledor', 'Garfio', 'Colmillo', 'Tóxico', 'Reptil',
  'Verdugo', 'Hielo Negro', 'Lava', 'Cuervo', 'Espina', 'Máquina', 'Destructor', 'Gólem', 'Niebla', 'Ceniza',
  'Zarpa', 'Alacrán', 'Basilisco', 'Medusa', 'Quimera', 'Minotauro', 'Ciclón', 'Relámpago Rojo', 'Furia Roja', 'Sombra Roja',
  'Veneno Negro', 'Araña Negra',
]

type Elem = { es: string; en: string; proj: number; suit: number; accent: number }
const HERO_ELEMS: Elem[] = [
  { es: 'Energía', en: 'Energy', proj: 0x6fd0ff, suit: 0x2f6bff, accent: 0xffd23f },
  { es: 'Fuego', en: 'Fire', proj: 0xff6a2a, suit: 0xff6a1f, accent: 0xffd23f },
  { es: 'Hielo', en: 'Ice', proj: 0xbfefff, suit: 0x7fc6ff, accent: 0xeaffff },
  { es: 'Rayo', en: 'Lightning', proj: 0xfff07a, suit: 0xffd21f, accent: 0x3f8fff },
  { es: 'Viento', en: 'Wind', proj: 0xcfeecf, suit: 0x6fcf97, accent: 0xeaffea },
  { es: 'Cósmico', en: 'Cosmic', proj: 0xb98cff, suit: 0x6a3cff, accent: 0xff7ad0 },
  { es: 'Acero', en: 'Steel', proj: 0xcfd6e0, suit: 0x8a95a5, accent: 0x3f8fff },
  { es: 'Luz', en: 'Light', proj: 0xffffcf, suit: 0xffe36a, accent: 0xffffff },
]
const VILLAIN_ELEMS: Elem[] = [
  { es: 'Sombra', en: 'Shadow', proj: 0x9b3cff, suit: 0x1e1726, accent: 0x5a2a7a },
  { es: 'Veneno', en: 'Venom', proj: 0x7dff3a, suit: 0x2f6a24, accent: 0x7b3cff },
  { es: 'Terror', en: 'Terror', proj: 0xff4d6a, suit: 0x3a0f16, accent: 0xff2a4a },
  { es: 'Hielo Negro', en: 'Black Ice', proj: 0x8fd6ff, suit: 0x16242e, accent: 0x7fc6ff },
  { es: 'Lava', en: 'Lava', proj: 0xff7a1f, suit: 0x2a0f0a, accent: 0xff5a1f },
  { es: 'Metal', en: 'Metal', proj: 0xff6a6a, suit: 0x3a3f4a, accent: 0xc0c6d0 },
  { es: 'Ruina', en: 'Ruin', proj: 0xd4a017, suit: 0x2a1f10, accent: 0xd4a017 },
  { es: 'Caos', en: 'Chaos', proj: 0xb14cff, suit: 0x1a1020, accent: 0x9b3cff },
]

const HERO_FEATURES: Feature[] = ['cape', 'mask', 'hood', 'helmet', 'wings', 'ears', 'none']
const VILLAIN_FEATURES: Feature[] = ['horns', 'helmet', 'hood', 'robot', 'crown', 'ears', 'none']
const SKINS = [0xe8b98c, 0xd9ad85, 0xc98a4a, 0xf0c9a0, 0xb07a43, 0x9a6b3f]
const UNLOCK_TIERS = [200, 350, 500, 800, 1200]

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return (h >>> 0)
}
const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '')

function genFighter(name: string, side: 'hero' | 'villain', j: number): Fighter {
  const h = hash(name + side)
  const elems = side === 'hero' ? HERO_ELEMS : VILLAIN_ELEMS
  const feats = side === 'hero' ? HERO_FEATURES : VILLAIN_FEATURES
  // Use UNSIGNED right shift (>>>). hash() is a uint32; a signed >> would go
  // negative when the top bit is set, giving negative %-results (speed/power
  // far below the floor, sub-floor hp, even negative array indices).
  const el = elems[h % elems.length]
  const feature = feats[(h >>> 3) % feats.length]
  const skin = feature === 'robot' ? el.accent : SKINS[(h >>> 6) % SKINS.length]
  const hp = 90 + ((h >>> 9) % 36)                     // 90–125
  const speed = +(0.85 + (((h >>> 13) % 46) / 100)).toFixed(2)   // 0.85–1.30
  const power = +(0.85 + (((h >>> 17) % 46) / 100)).toFixed(2)   // 0.85–1.30
  const unlock = UNLOCK_TIERS[Math.min(UNLOCK_TIERS.length - 1, Math.floor(j / 8))]
  const icon = side === 'hero' ? '🦸' : '🦹'
  return {
    id: slug(name), name, side, icon,
    suit: el.suit, accent: el.accent, skin, feature, proj: el.proj,
    hp, speed, power, unlock,
    special: { es: `Ráfaga de ${el.es}`, en: `${el.en} Blast` },
    super: { es: `${el.es} Definitivo`, en: `${el.en} Overdrive` },
    desc: {
      es: `${side === 'hero' ? 'Héroe' : 'Villano'} de ${el.es.toLowerCase()}.`,
      en: `${side === 'hero' ? 'Hero' : 'Villain'} of ${el.en.toLowerCase()}.`,
    },
  }
}

// ---------------------------------------------------------------------------
// DELUXE EDITION fighters — exclusive legends, shown only when the Deluxe
// Edition is unlocked (with free KMM Coins). All original characters.
// ---------------------------------------------------------------------------
const DELUXE_HEROES: Fighter[] = [
  { id: 'auroraprime', name: 'Aurora Prime', side: 'hero', icon: '🌟', suit: 0xffd23f, accent: 0xfff3b0, skin: 0xe8b98c, feature: 'cape', proj: 0xfff07a, hp: 115, speed: 1.2, power: 1.2, unlock: 0, deluxe: true, special: { es: 'Rayo Dorado', en: 'Golden Ray' }, super: { es: 'Supernova Dorada', en: 'Golden Supernova' }, desc: { es: 'Leyenda dorada de la edición Deluxe.', en: 'Golden legend of the Deluxe Edition.' } },
  { id: 'cometakmm', name: 'Cometa KMM', side: 'hero', icon: '☄️', suit: 0x3fd0ff, accent: 0xffffff, skin: 0xe8b98c, feature: 'wings', proj: 0x9fe0ff, hp: 104, speed: 1.3, power: 1.1, unlock: 0, deluxe: true, special: { es: 'Estela Estelar', en: 'Star Trail' }, super: { es: 'Impacto Cometa', en: 'Comet Impact' }, desc: { es: 'Héroe cósmico ultrarrápido Deluxe.', en: 'Ultra-fast cosmic Deluxe hero.' } },
]
const DELUXE_VILLAINS: Fighter[] = [
  { id: 'reyvoid', name: 'Rey Vacío', side: 'villain', icon: '🕳️', suit: 0x14121a, accent: 0xb14cff, skin: 0x201c2a, feature: 'crown', proj: 0xb14cff, hp: 128, speed: 1.05, power: 1.3, unlock: 0, deluxe: true, special: { es: 'Agujero Negro', en: 'Black Hole' }, super: { es: 'Fin del Universo', en: 'End of Universe' }, desc: { es: 'Jefe secreto de la edición Deluxe.', en: 'Secret boss of the Deluxe Edition.' } },
  { id: 'titancromo', name: 'Titán Cromo', side: 'villain', icon: '🤖', suit: 0xcfd6e0, accent: 0xffd23f, skin: 0x8b95a3, feature: 'robot', proj: 0xffe36a, hp: 134, speed: 0.9, power: 1.3, unlock: 0, deluxe: true, special: { es: 'Cañón Cromo', en: 'Chrome Cannon' }, super: { es: 'Sobrecarga Dorada', en: 'Golden Overload' }, desc: { es: 'Robot dorado colosal Deluxe.', en: 'Colossal golden Deluxe robot.' } },
]

export const HEROES: Fighter[] = [
  ...SIG_HEROES,
  ...EXTRA_HERO_NAMES.map((n, j) => genFighter(n, 'hero', j)),
  ...DELUXE_HEROES,
]
export const VILLAINS: Fighter[] = [
  ...SIG_VILLAINS,
  ...EXTRA_VILLAIN_NAMES.map((n, j) => genFighter(n, 'villain', j)),
  ...DELUXE_VILLAINS,
]
export const ROSTER: Fighter[] = [...HEROES, ...VILLAINS]
export const FREE_IDS: string[] = ROSTER.filter(f => f.unlock === 0).map(f => f.id)
export const byId = (id: string): Fighter => ROSTER.find(f => f.id === id) || ROSTER[0]
