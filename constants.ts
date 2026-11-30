import { LocationData } from './types';

export const LOCATIONS: LocationData[] = [
  {
    id: 'home',
    name: 'Home Location',
    description: 'The journey begins at your cozy village.',
    gameInstructions: 'Clean up the snow to leave the village! Use your hands like a shovel.',
    gestureHint: 'Wave hands (✋) side to side vigorously.',
    x: 10, y: 80,
    icon: '🏠'
  },
  {
    id: 'snowman',
    name: "Snowman's City",
    description: 'A city inhabited by living snowmen.',
    gameInstructions: 'Shoot the snowmen with snowballs! Aim and fire.',
    gestureHint: 'Point (👉) to aim. Auto-fire or tap.',
    x: 25, y: 70,
    icon: '☃️'
  },
  {
    id: 'narnia',
    name: 'Narnia Forest',
    description: 'A magical forest full of delicious fruits.',
    gameInstructions: 'Eat as many fruits as you can!',
    gestureHint: 'Open your mouth 😮 to eat nearby fruit.',
    x: 15, y: 50,
    icon: '🌲'
  },
  {
    id: 'troll',
    name: "Troll's Valley",
    description: 'The Trolls need help decorating for the holiday.',
    gameInstructions: 'Drag toys to the tree.',
    gestureHint: 'Point (☝️) to hover, Fist (✊) to grab, Open (✋) to drop.',
    x: 35, y: 40,
    icon: '👹'
  },
  {
    id: 'arendelle',
    name: 'Arendelle',
    description: 'Help Olaf spread cheer.',
    gameInstructions: 'Guide Olaf to doors, knock, and wish Happy New Year.',
    gestureHint: 'Point (☝️) move, Fist (✊) knock, Heart (🫶) wish.',
    x: 50, y: 30,
    icon: '🏰'
  },
  {
    id: 'giant',
    name: "Giant's Frost Mountains",
    description: 'Dangerous peaks guarded by Giants.',
    gameInstructions: 'Dodge the Giant\'s feet!',
    gestureHint: 'Move your head Left/Right to dodge.',
    x: 65, y: 20,
    icon: '🏔️'
  },
  {
    id: 'polar',
    name: "Polar's Bears Lake",
    description: 'A frozen lake teeming with magic fish.',
    gameInstructions: 'Catch fish for the bears.',
    gestureHint: 'Index (☝️) hold rod, Victory (✌️) pull, Palm (✋) catch.',
    x: 80, y: 25,
    icon: '🐻‍❄️'
  },
  {
    id: 'yeti',
    name: "Yeti's Sculpture Contest",
    description: 'The Yeti wants the biggest snowball.',
    gameInstructions: 'Roll the biggest snowball possible.',
    gestureHint: 'Push forward with both hands (🤲).',
    x: 90, y: 40,
    icon: '❄️'
  },
  {
    id: 'elf',
    name: "Elf's Present Cave",
    description: 'Wrap and load the presents.',
    gameInstructions: 'Wrap the gifts quickly.',
    gestureHint: 'Circular motions with hands to wrap.',
    x: 85, y: 60,
    icon: '🎁'
  },
  {
    id: 'snowmaiden',
    name: "Snowmaiden's Realm",
    description: 'Help the Snowmaiden look her best.',
    gameInstructions: 'Brush the Snowmaiden\'s hair.',
    gestureHint: 'Move hand (✋) over head area like a comb.',
    x: 70, y: 75,
    icon: '👸'
  },
  {
    id: 'father_frost',
    name: "Father Frost Realm",
    description: 'The Reindeers have escaped!',
    gameInstructions: 'Catch the reindeers with a lasso.',
    gestureHint: 'Aim and use OK sign (👌) to lasso.',
    x: 50, y: 85,
    icon: '🎅'
  },
  {
    id: 'castle',
    name: "New Year's Castle",
    description: 'The final destination. Celebrate!',
    gameInstructions: 'Launch the fireworks display.',
    gestureHint: 'Grab (✊) firework, move up, Open (🖐️) to explode.',
    x: 30, y: 90,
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
