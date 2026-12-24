/**
 * NOCTIS — Central Configuration
 * Tune section heights, scroll chapter ranges, frame counts/paths,
 * dismantle callout coordinates, and lineup models here.
 */
window.NOCTIS_CONFIG = {
  // Viewport width (px) below which mobile frame sequences (-mobile) and stacked accordion are used
  breakpoints: {
    mobileMaxWidth: 767,
  },

  // Pinned & full-bleed section scroll heights
  sections: {
    heroHeight: '600vh',
    statementHeight: '100vh',
    dismantleHeight: '350vh',
    lineupHeight: '100vh',
    reserveHeight: '100vh',
  },

  // Motion, canvas, grain, and cursor tuning
  motion: {
    canvasLerp: 0.15,
    cursorLerp: 0.18,
    maxDpr: 2,
    grainFps: 8,
    grainOpacity: 0.035,
    hoverDebounceMs: 80,
    // Static frame indices used when prefers-reduced-motion: reduce is active
    reducedMotionHeroIndices: [0, 150, 279, 429],
    reducedMotionDismantleIndices: [0, 143],
  },

  // Preloading & sequence paths (real converted WebP frame counts)
  frames: {
    preloadInitialCount: 40,
    preloadConcurrency: 6,
    hero: {
      count: 430,
      desktopPath: 'assets/frames/hero/frame_',
      mobilePath: 'assets/frames/hero-mobile/frame_',
      ext: '.webp',
      pad: 4,
    },
    dismantle: {
      count: 144,
      desktopPath: 'assets/frames/dismantle/frame_',
      mobilePath: 'assets/frames/dismantle-mobile/frame_',
      ext: '.webp',
      pad: 4,
    },
  },

  // SECTION 1 — HERO
  hero: {
    fadeToBlackStart: 0.95,
    maxSpeedKmh: 118,
    maxDistanceKm: 4.2,
    chapters: [
      {
        id: '01',
        range: [0.0, 0.12],
        isPrimaryHeading: true,
        title: ['NOCTIS'],
        subtitle: 'The city is asleep.',
        hint: 'SCROLL TO WAKE IT',
      },
      {
        id: '02',
        range: [0.22, 0.4],
        title: ["It doesn't need", "the city's light."],
      },
      {
        id: '03',
        range: [0.5, 0.68],
        title: ['It brings', 'its own.'],
      },
      {
        id: '04',
        range: [0.8, 1.0],
        title: ['GT-E'],
        specs: ['0–100 KM/H 3.1S', '640 KM RANGE', 'DUAL MOTOR'],
        cta: 'Discover the GT-E',
        ctaTarget: '#dismantle',
      },
    ],
  },

  // SECTION 2 — STATEMENT
  statement: {
    eyebrow: '02 — ENGINEERING',
    text: 'Every part was designed to disappear into one line of light.',
  },

  // SECTION 3 — DISMANTLE
  // Callout coordinates are percentages relative to the rendered 16:9 car image box:
  // dot: target part location; label: text anchor location; align: 'left' | 'right'
  dismantle: {
    title: 'Look closer.',
    calloutRevealStart: 0.7,
    calloutStagger: 0.06,
    callouts: [
      {
        id: 'body',
        label: 'BODY',
        text: 'Carbon composite monocoque',
        dot: { x: 56, y: 24 },
        anchor: { x: 75, y: 12 },
        align: 'left',
      },
      {
        id: 'light',
        label: 'LIGHT',
        text: 'Single-line LED signature',
        dot: { x: 11, y: 44 },
        anchor: { x: 4, y: 31 },
        align: 'left',
      },
      {
        id: 'drive',
        label: 'DRIVE',
        text: 'Dual axial-flux motors, 680 kW',
        dot: { x: 29, y: 58 },
        anchor: { x: 23, y: 83 },
        align: 'right',
      },
      {
        id: 'battery',
        label: 'BATTERY',
        text: '110 kWh structural pack',
        dot: { x: 52, y: 72 },
        anchor: { x: 71, y: 84 },
        align: 'left',
      },
    ],
  },

  // SECTION 4 — LINEUP
  lineup: {
    eyebrow: '03 — THE LINEUP',
    title: 'Five ways to drive the night.',
    defaultOpenIndex: 0,
    models: [
      {
        id: 'gt-e',
        num: '01',
        name: 'GT-E',
        tagline: 'The grand tourer.',
        image: 'assets/cars/gt-e.webp',
        alt: 'NOCTIS GT-E matte graphite electric grand tourer coupe in side profile',
        isPlaceholder: false,
        specs: [
          { label: 'RANGE', value: '640 KM' },
          { label: '0–100 KM/H', value: '3.1 S' },
          { label: 'POWER', value: '680 KW' },
        ],
        swatches: [
          { name: 'Matte Graphite', hex: '#34383F' },
          { name: 'Asphalt', hex: '#14171C' },
          { name: 'Satin Bone', hex: '#D8D4CC' },
          { name: 'Midnight Blue', hex: '#182436' },
        ],
      },
      {
        id: 's',
        num: '02',
        name: 'S',
        tagline: 'Four doors, no compromise.',
        image: 'assets/cars/s.webp',
        alt: 'NOCTIS S satin bone white four-door electric sport sedan in side profile',
        isPlaceholder: false,
        specs: [
          { label: 'RANGE', value: '600 KM' },
          { label: '0–100 KM/H', value: '3.6 S' },
          { label: 'POWER', value: '520 KW' },
        ],
        swatches: [
          { name: 'Satin Bone', hex: '#DEDAD2' },
          { name: 'Matte Graphite', hex: '#34383F' },
          { name: 'Obsidian', hex: '#101216' },
          { name: 'Xenon Silver', hex: '#8F9AA8' },
        ],
      },
      {
        id: 'x',
        num: '03',
        name: 'X',
        tagline: 'Higher, never heavier.',
        image: 'assets/cars/x.webp',
        alt: 'NOCTIS X midnight blue electric coupe SUV in side profile',
        isPlaceholder: false,
        specs: [
          { label: 'RANGE', value: '560 KM' },
          { label: '0–100 KM/H', value: '4.2 S' },
          { label: 'POWER', value: '480 KW' },
        ],
        swatches: [
          { name: 'Midnight Blue', hex: '#18263A' },
          { name: 'Matte Graphite', hex: '#34383F' },
          { name: 'Satin Bone', hex: '#D8D4CC' },
          { name: 'Deep Slate', hex: '#232830' },
        ],
      },
      {
        id: 'r',
        num: '04',
        name: 'R',
        tagline: 'Built for the track.',
        image: 'assets/cars/r.webp',
        alt: 'NOCTIS R satin black two-seat electric track coupe with fixed rear wing',
        isPlaceholder: false,
        specs: [
          { label: 'RANGE', value: '420 KM' },
          { label: '0–100 KM/H', value: '2.4 S' },
          { label: 'POWER', value: '900 KW' },
        ],
        swatches: [
          { name: 'Satin Black / Red', hex: '#141518' },
          { name: 'Taillight Red', hex: '#9E1D17' },
          { name: 'Matte Graphite', hex: '#34383F' },
          { name: 'Carbon Raw', hex: '#212429' },
        ],
      },
      {
        id: 'one',
        num: '05',
        name: 'ONE',
        tagline: 'The future, early.',
        // Placeholder until assets/cars/one.webp is generated
        image: 'assets/frames/dismantle/frame_0001.webp',
        alt: 'NOCTIS ONE concept electric hypercar reference view',
        isPlaceholder: true,
        specs: [
          { label: 'STATUS', value: 'CONCEPT' },
          { label: '0–100 KM/H', value: 'CONCEPT' },
          { label: 'POWER', value: 'CONCEPT' },
        ],
        swatches: [
          { name: 'Liquid Silver', hex: '#AEB5BE' },
          { name: 'Asphalt', hex: '#121418' },
          { name: 'Xenon Chrome', hex: '#CFE3FF' },
          { name: 'Satin Bone', hex: '#DEDAD2' },
        ],
      },
    ],
  },
};
