// MURMURATION — Shepherd of the Dawn: leg definitions and tuning.
// You fly a weight-shift microlight at first light, leading a flock of
// white cranes south over a river delta. The cranes imprint on your wing:
// fly smooth and they hold formation, wrench the bar and they scatter.
export const GAME_TITLE = 'MURMURATION';
export const GAME_SUBTITLE = 'Shepherd of the Dawn';

export const TUNING = {
  stallSpeedKt: 34,        // below this the wing mushes and drops
  cruiseSpeedKt: 62,       // where the flock is happiest
  maxSpeedKt: 96,
  flockComfortKt: [46, 78],// outside this band cohesion drains
  maxBankDeg: 52,
  turnRateAtFullBank: 26,  // deg/s
  climbFpm: 780,
  sinkFpm: 1150,
  thermalLiftFpm: 920,     // free height inside a thermal column
  fuelBurnPerSec: 0.16,    // at full throttle; idle sips
  strainLimit: 100,
};

export const LEGS = [
  {
    id: 'first-flight',
    name: 'Leg 1 · First Flight',
    brief: 'Lead the cranes through 4 dawn thermals, then settle them on the meadow strip.',
    rings: 4, hawks: 0, windKt: 4, fuel: 100, flock: 14,
    parSeconds: 150, sky: 'dawn',
  },
  {
    id: 'hawk-country',
    name: 'Leg 2 · Hawk Country',
    brief: 'Five thermals, two hawks working the reed beds. A stoop scatters the flock — climb, do not turn hard.',
    rings: 5, hawks: 2, windKt: 8, fuel: 92, flock: 16,
    parSeconds: 185, sky: 'morning',
  },
  {
    id: 'the-long-crossing',
    name: 'Leg 3 · The Long Crossing',
    brief: 'Six thermals over the wide water, crosswind on the strip, fuel tight. Smooth hands bring them home.',
    rings: 6, hawks: 3, windKt: 13, fuel: 84, flock: 18,
    parSeconds: 220, sky: 'golden',
  },
];

export const CONTROLS_HELP = [
  ['W / S or ↑ / ↓', 'push out to climb · pull in to descend'],
  ['A / D or ← / →', 'shift weight — bank left / right'],
  ['Shift / Ctrl', 'throttle up / down (or mouse wheel)'],
  ['Mouse drag', 'weight-shift with the pointer'],
  ['G', 'gear down for the meadow strip'],
  ['F', 'flaps — slower, steeper approach'],
  ['Space', 'whoop call — regroups a scattered flock, costs stamina'],
  ['1 / 2 / 3', 'choose leg    P pause    M mute    R restart'],
];
