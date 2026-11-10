// Minimal gamepad snapshot for two players. Standard mapping:
//  axes[0] / dpad  -> move x        buttons[0] A -> jump
//  buttons[2] X    -> light          buttons[3] Y -> heavy
//  buttons[1] B    -> block (hold)   buttons[5] RB -> special
//  buttons[7] RT   -> super          buttons[9] Start -> pause
export interface PadState {
  connected: boolean
  x: number        // -1..1
  jump: boolean
  light: boolean
  heavy: boolean
  block: boolean
  special: boolean
  super: boolean
  start: boolean
}

const EMPTY: PadState = { connected: false, x: 0, jump: false, light: false, heavy: false, block: false, special: false, super: false, start: false }

function read(gp: Gamepad | null): PadState {
  if (!gp) return { ...EMPTY }
  const b = (i: number) => !!gp.buttons[i] && gp.buttons[i].pressed
  let x = gp.axes[0] || 0
  if (Math.abs(x) < 0.25) x = 0
  if (b(14)) x = -1      // dpad left
  if (b(15)) x = 1       // dpad right
  return {
    connected: true,
    x,
    jump: b(0),
    light: b(2),
    heavy: b(3),
    block: b(1),
    special: b(5) || b(4),
    super: b(7) || b(6),
    start: b(9),
  }
}

export function pollPads(): [PadState, PadState] {
  let pads: (Gamepad | null)[] = []
  try { pads = Array.from(navigator.getGamepads ? navigator.getGamepads() : []) } catch { pads = [] }
  const connected = pads.filter(Boolean) as Gamepad[]
  return [read(connected[0] || null), read(connected[1] || null)]
}
