/** Every tuning value in the game lives here. Distances are metres, times are seconds. */
export const CONFIG = {
  player: {
    radius: 0.2,
    standEye: 1.12,
    tiptoeEye: 1.17,
    crouchEye: 0.6,
    /** Body height used for collision while crawling; furniture you can hide under must clear this. */
    crawlHeight: 0.44,
    /** Gap kept between the eyes and whatever is overhead. */
    headroom: 0.1,
    speed: { walk: 1.75, tiptoe: 0.85, crouch: 0.75 },
    accel: 9,
    decel: 12,
    stanceRate: 9,
    maxPitch: 1.45,
    mouseSensitivity: 0.0021,
    lookSmoothing: 38,
    lean: { distance: 0.3, roll: 0.17, rate: 8 },
    bob: { stride: 0.62, height: 0.021, sway: 0.013, roll: 0.0045, tiptoeScale: 0.45, crouchScale: 0.7 },
    breath: { rate: 1.5, height: 0.0045 },
  },
  flashlight: {
    batterySeconds: 300,
    intensity: 8,
    range: 14,
    /** Softer than real inverse-square falloff, so near walls do not blow out. */
    decay: 1.15,
    angle: 0.5,
    penumbra: 0.9,
    color: 0xffe2b4,
    lag: 13,
    /** Below this charge the beam dims and flickers. */
    lowBattery: 0.15,
  },
  light: {
    moonColor: 0x8fb4ff,
    moonIntensity: 5,
    /** Direction the moonlight travels. */
    moonDir: [0.8, -0.53, 0.24] as const,
    ambientSky: 0x5f7cc4,
    ambientGround: 0x2b2438,
    ambientIntensity: 1.25,
    fogColor: 0x0a1020,
    fogDensity: 0.028,
  },
  post: {
    exposure: 1.4,
    bloom: 0.55,
    bloomThreshold: 0.95,
    vignette: 0.36,
    grain: 0.045,
    /** Added at full danger. */
    dangerVignette: 0.3,
    dangerGrain: 0.06,
    volumeSteps: 14,
    moonShaft: 0.2,
    flashShaft: 0.06,
  },
  noise: {
    /** How far each step carries on each floor, in metres. */
    step: { carpet: 2.6, wood: 4.5, tile: 6.5 },
    stance: { walk: 1, tiptoe: 0.32, crouch: 0.25 },
    socks: 0.65,
    /** Added when a creaky board or stair takes your weight. */
    creak: { walk: 6.5, tiptoe: 3.6, crouch: 2.8 },
    /** Extra metres a sound loses on the way to somebody's ears. */
    wall: 1.9,
    floor: 2.2,
    shutDoor: 1.7,
    door: { perSpeed: 1.5, squeak: 1.9, max: 8, latch: 1.1, shut: 1.6 },
    fixture: { fast: 4.6, slow: 1.3 },
    lightSwitch: 1.6,
    /** Anything carrying this far counts as a noise on the end screen. */
    counted: 4,
    /** Loudness that fills the meter. */
    meterFull: 10,
    meterFade: 1.7,
    /** While the clock chimes or the furnace rumbles, your noises shrink by this much. */
    mask: { chime: 0.7, furnace: 0.62 },
    furnace: { every: [65, 105] as const, lasts: 10 },
  },
  ai: {
    sight: {
      /** How far away you can be spotted, in pitch dark and in full light. */
      range: [2.3, 9.5] as const,
      /** Full attention inside the first angle, corner of the eye out to the second (radians from straight ahead). */
      fov: [0.95, 1.4] as const,
      stance: { walk: 1, tiptoe: 0.85, crouch: 0.55 },
      /** Seconds to be recognised when standing right there in good light. */
      quickest: 0.75,
      /** Once they have said something, certainty grows this much slower, so there is time to slip away. */
      grace: 0.6,
      /** How fast doubt fades once you are out of sight. */
      forget: 0.24,
      /** Seen this well, they say something and come closer. */
      noticed: 0.32,
    },
    dad: { gain: 1.05, stirAt: 0.42, wakeAt: 1, calm: 0.045, walk: 1.12, looks: 3, tired: 0.93 },
    mom: { gain: 1.5, stirAt: 0.4, wakeAt: 1, calm: 0.05, walk: 1.2, looks: 2, tired: 0.93, water: [95, 170] as const },
    ellie: {
      gain: 1.25, stirAt: 0.4, calm: 0.05, walk: 1.0,
      /** Seconds you get to fetch her a cookie. */
      patience: 80,
      /** How far away she can make you out once she is sitting up. */
      sees: 5.5,
      yell: 24,
    },
    dog: {
      gain: 1.0, wakeAt: 0.55, calm: 0.05, walk: 0.95, trot: 1.9,
      /** Biscuit notices you this close if nothing is in the way. */
      notices: 3.4,
      /** Seconds of growling before the first bark. */
      growl: 3.4,
      bark: 17,
      /** How often he gets up and picks another bed. */
      wander: [55, 105] as const,
    },
    /** Seconds of warning between stirring and getting up, whatever happens. */
    stirLasts: 2.4,
    getUp: 3.6,
    lieDown: 3.6,
    /** Louder than this and they stop to think even when already up. */
    notice: 0.12,
  },
  /** 2:00 to 6:00 am. */
  clock: { start: 120, end: 360, secondsPerMinute: 3.75 },
  items: { throwSpeed: 6.4, gravity: 9.8, oilUses: 3, batteryCharge: 0.6, treatCalm: 120 },
  horror: {
    /** Quiet minutes at the start, then the shortest and longest pause between strange things. */
    first: 38,
    gap: [26, 58] as const,
  },
  present: {
    /** Noise of a good rattle, of peeling, and of a strip tearing. */
    shake: 2.6, hiss: 0.9, snap: 11,
    /** Seconds per strip with a steady hand. */
    seconds: 6,
    /** How much the hand wanders, how fast mistakes grow, and how strongly the mouse corrects. */
    tremble: 0.62, slip: 0.7, steer: 3.4,
  },
  render: {
    maxPixelRatio: 1.5, fov: 72, near: 0.02, far: 90,
    /** Automatic resolution: average frame time (s) that counts as slow or fast, and how far to go. */
    quality: { slow: 1 / 52, fast: 1 / 57, window: 1.2, step: 0.86, min: 0.5, retry: 15 },
  },
  fx: { dust: 700, snow: 1600 },
};
