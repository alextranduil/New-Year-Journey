import { LocationData } from './types';

export const LOCATIONS: LocationData[] = [
  // ================= ACT I: THE COZY VALLEY =================
  {
    id: 'home',
    name: 'Home Location',
    chapter: 1,
    description: 'The journey begins at your cozy village.',
    gameInstructions: 'Clean up the snow to leave the village! Use your hands like a shovel.',
    gestureHint: 'Wave hands (✋) side to side vigorously.',
    x: 8, y: 82,
    icon: '🏠'
  },
  {
    id: 'snowman',
    name: "Snowman's City",
    chapter: 1,
    description: 'A city inhabited by living snowmen.',
    gameInstructions: 'Shoot the snowmen with snowballs! Aim and fire.',
    gestureHint: 'Point (👉) to aim, or press ESP32 BOOT / Space to fire.',
    x: 20, y: 74,
    icon: '☃️'
  },
  {
    id: 'midnight_bells',
    name: 'Belltower of 12 Chimes',
    chapter: 1,
    badge: 'NEW · RELIC',
    description: 'The Great New Year Clock is frozen at 23:59 — ring the magic bells on beat!',
    gameInstructions: 'Hit the falling golden chimes across 3 lanes using the ESP32 Relic or A / Space / D!',
    gestureHint: 'Touch 1 (Left / A) · BOOT (Center / Space) · Touch 2 (Right / D). Wave hand for 2x Star Fever!',
    x: 13, y: 60,
    icon: '🔔'
  },
  {
    id: 'narnia',
    name: 'Narnia Forest',
    chapter: 1,
    description: 'A magical forest full of delicious fruits.',
    gameInstructions: 'Eat as many fruits as you can!',
    gestureHint: 'Open your mouth 😮 (or tap ESP32 BOOT) to eat nearby fruit.',
    x: 24, y: 50,
    icon: '🌲'
  },

  // ================= ACT II: THE ENCHANTED WILDS =================
  {
    id: 'troll',
    name: "Troll's Valley",
    chapter: 2,
    description: 'The Trolls need help decorating for the holiday.',
    gameInstructions: 'Drag toys to the tree.',
    gestureHint: 'Point (☝️) to hover, Fist (✊) or ESP32 Hold to grab, Open (✋) to drop.',
    x: 34, y: 40,
    icon: '👹'
  },
  {
    id: 'shield_bridge',
    name: "Krampus's Blizzard Bridge",
    chapter: 2,
    badge: 'NEW · SHIELD',
    description: 'Mischievous ice imps bombard the bridge! Deflect snowballs & icicles with your Frost Shield.',
    gameInstructions: 'Move your Frost Shield with your hand/head. Hold Touch1/Shift for Heavy Shield, or tap BOOT/Space right on impact for 3x PERFECT PARRY!',
    gestureHint: 'Move hand/head to block · Tap ESP32 BOOT (Space) on impact to Parry back!',
    x: 43, y: 24,
    icon: '🛡️'
  },
  {
    id: 'arendelle',
    name: 'Arendelle',
    chapter: 2,
    description: 'Help Olaf spread cheer.',
    gameInstructions: 'Guide Olaf to doors, knock, and wish Happy New Year.',
    gestureHint: 'Point (☝️) move, Fist (✊) or BOOT knock, Heart (🫶) wish.',
    x: 52, y: 36,
    icon: '🏰'
  },
  {
    id: 'ice_statues',
    name: 'Frozen Mirror Hall',
    chapter: 2,
    badge: 'NEW · FREEZE',
    description: 'The Ice Queen watches! Dance fast on Green Light, then FREEZE like a statue on Red Light!',
    gameInstructions: 'Move wildly during GREEN LIGHT to charge midnight magic. Stand 100% STILL during RED LIGHT!',
    gestureHint: 'Wave & dance on GREEN · Stand completely STILL on RED (Webcam + ESP32)!',
    x: 61, y: 20,
    icon: '🧊'
  },
  {
    id: 'giant',
    name: "Giant's Frost Mountains",
    chapter: 2,
    description: 'Dangerous peaks guarded by Giants.',
    gameInstructions: "Dodge the Giant's feet!",
    gestureHint: 'Move your head Left/Right to dodge.',
    x: 72, y: 18,
    icon: '🏔️'
  },

  // ================= ACT III: THE ROYAL PEAK =================
  {
    id: 'polar',
    name: "Polar's Bears Lake",
    chapter: 3,
    description: 'A frozen lake teeming with magic fish.',
    gameInstructions: 'Catch fish for the bears.',
    gestureHint: 'Index (☝️) or BOOT cast rod, Victory (✌️) pull, Palm (✋) catch.',
    x: 84, y: 24,
    icon: '🐻‍❄️'
  },
  {
    id: 'yeti',
    name: "Yeti's Sculpture Contest",
    chapter: 3,
    description: 'The Yeti wants the biggest snowball.',
    gameInstructions: 'Roll the biggest snowball possible.',
    gestureHint: 'Push forward with both hands (🤲).',
    x: 91, y: 40,
    icon: '❄️'
  },
  {
    id: 'elf',
    name: "Elf's Present Cave",
    chapter: 3,
    description: 'Wrap and load the presents.',
    gameInstructions: 'Wrap the gifts quickly.',
    gestureHint: 'Circular motions with hands to wrap.',
    x: 86, y: 58,
    icon: '🎁'
  },
  {
    id: 'aurora_forge',
    name: 'Hearth of Northern Lights',
    chapter: 3,
    badge: 'NEW · CO-OP',
    description: 'Asymmetric 2-Player Co-op! Player 1 catches falling Starlight via Webcam; Player 2 stokes the Aurora Forge with the ESP32 Relic!',
    gameInstructions: 'P1 (Webcam) catches falling Starlight & drops it in the cauldron. P2 (ESP32 BOOT/Touch) keeps flame heat in the Green Zone & taps BOOT to Forge!',
    gestureHint: 'P1: Move hand/head to guide Starlight · P2: Hold/Tap ESP32 BOOT (Space) to Forge!',
    x: 76, y: 74,
    icon: '🔥'
  },
  {
    id: 'snowmaiden',
    name: "Snowmaiden's Realm",
    chapter: 3,
    description: 'Help the Snowmaiden look her best.',
    gameInstructions: "Brush the Snowmaiden's hair.",
    gestureHint: 'Move hand (✋) over head area like a comb.',
    x: 64, y: 84,
    icon: '👸'
  },
  {
    id: 'father_frost',
    name: "Father Frost Realm",
    chapter: 3,
    description: 'The Reindeers have escaped!',
    gameInstructions: 'Catch the reindeers with a lasso.',
    gestureHint: 'Aim and use OK sign (👌) or ESP32 BOOT to lasso.',
    x: 50, y: 86,
    icon: '🎅'
  },
  {
    id: 'frost_dragon',
    name: 'Frost Dragon of Old Year',
    chapter: 3,
    badge: 'NEW · BOSS',
    description: 'The final guardian blocks the Midnight Fireworks! Defend, Charge the Crystal, and Shatter the Ice Crown!',
    gameInstructions: 'Phase 1: Block icicles (Shield). Phase 2: Wave + mash ESP32 BOOT to Charge. Phase 3: Aim at Ice Crown & BLAST!',
    gestureHint: 'Aim with Hand/Head · Shield with Touch1/Shift · Smash ESP32 BOOT (Space) to Strike!',
    x: 36, y: 88,
    icon: '🐉'
  },
  {
    id: 'castle',
    name: "New Year's Castle",
    chapter: 3,
    description: 'The final destination. Celebrate!',
    gameInstructions: 'Launch the fireworks display.',
    gestureHint: 'Grab (✊) firework, move up, Open (🖐️) or tap ESP32 BOOT to explode.',
    x: 20, y: 90,
    icon: '🎆'
  }
];

export const DEFAULT_SETTINGS = {
  numPlayers: 1, // Default fallback
  durationSeconds: 30,
  goal: 100,
  intermissionSeconds: 5,
  pointsPerAction: 10,
};
