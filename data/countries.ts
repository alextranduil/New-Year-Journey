import { CountryTradition } from '../types';

// Starter catalog of countries & New Year traditions around the world.
// Ready to be replaced or expanded when your full Countries & Traditions file is imported!
export const COUNTRIES: CountryTradition[] = [
  {
    id: 'greece',
    name: 'Greece',
    flag: '🇬🇷',
    region: 'Europe',
    lat: 39.07,
    lng: 21.82,
    celebrationDate: 'January 1 (St. Basil’s Day)',
    howCelebrated:
      'Families gather to cut the Vasilopita — a sweet spiced New Year bread baked with a hidden lucky coin inside, honoring Saint Basil.',
    traditionTitle: 'Vasilopita — Find the Lucky Coin!',
    traditionDescription:
      'One by one, each player picks a slice of Vasilopita and eats it using the Open/Close Mouth face scan until someone discovers the hidden gold coin!',
    mechanic: 'vasilopita_coin_bread',
    competitiveRule:
      'Timed turns! Chew faster to earn speed points — and whoever uncovers the hidden coin wins a massive +100 Lucky Coin Bonus!',
    collaborativeRule:
      'No timer, no points! Take turns choosing & eating slices together until someone finds the coin and receives the New Year luck blessing.',
    blessingTemplate:
      '🪙 {player} found the lucky Vasilopita coin — good fortune, health, and joy all year long!',
  },
  {
    id: 'spain',
    name: 'Spain',
    flag: '🇪🇸',
    region: 'Europe',
    lat: 40.42,
    lng: -3.7,
    celebrationDate: 'December 31 at Midnight',
    howCelebrated:
      'As the clock in Madrid’s Puerta del Sol strikes midnight, people eat twelve lucky grapes — one on each chime — for 12 prosperous months.',
    traditionTitle: 'Las Doce Uvas — 12 Midnight Grapes',
    traditionDescription:
      'Match each of the 12 midnight bell chimes by opening & closing your mouth (or tapping the ESP32 Relic on beat) to eat all 12 grapes in time!',
    mechanic: 'esp32_relic_trigger',
    competitiveRule:
      'Each grape eaten right on the bell chime awards combo points — clean 12/12 sweep earns a Golden Chime multiplier!',
    collaborativeRule:
      'Chime together as a group to help everyone finish all 12 grapes and unlock 12 months of shared good luck!',
    blessingTemplate:
      '🍇 All 12 chimes cleared — wishing your whole group 12 sweet and lucky months ahead!',
  },
  {
    id: 'japan',
    name: 'Japan',
    flag: '🇯🇵',
    region: 'Asia',
    lat: 35.68,
    lng: 139.69,
    celebrationDate: 'January 1 (Shōgatsu)',
    howCelebrated:
      'Temples across Japan ring their giant bronze bells 108 times (Joya no Kane) on New Year’s Eve to purify the spirit and welcome Toshigami.',
    traditionTitle: 'Joya no Kane — Ring the Temple Bell',
    traditionDescription:
      'Team up to swing the great wooden striker! Players alternate full-body pulls or press the ESP32 Relic in rhythm to ring the sacred chimes.',
    mechanic: 'esp32_relic_trigger',
    competitiveRule:
      'Score points for precision strikes on the golden gong ring — build streaks for top leaderboard rank!',
    collaborativeRule:
      'Work together calmly to ring the temple chimes and sweep away last year’s worries for a peaceful fresh start.',
    blessingTemplate:
      '🔔 The temple bell echoes across the night — may the New Year bring peace and clarity!',
  },
  {
    id: 'brazil',
    name: 'Brazil',
    flag: '🇧🇷',
    region: 'Americas',
    lat: -22.91,
    lng: -43.17,
    celebrationDate: 'December 31 – January 1 (Réveillon)',
    howCelebrated:
      'Millions dress in white on Copacabana Beach, launch flowers into the ocean, and jump over seven incoming waves while making seven New Year wishes.',
    traditionTitle: 'Pular Sete Ondas — Jump 7 Waves',
    traditionDescription:
      'Watch the glowing ocean waves roll across the room and perform full-body jumps (or arms-up leaps) over 7 waves in a row!',
    mechanic: 'full_body_pose',
    competitiveRule:
      'Earn points for every cleanly timed jump — zero splashes earns the Copacabana Champion bonus!',
    collaborativeRule:
      'Jump all 7 waves together at your own pace and shout out a New Year wish on the 7th wave!',
    blessingTemplate:
      '🌊 Seven waves leaped — may all seven of your New Year wishes come true!',
  },
  {
    id: 'denmark',
    name: 'Denmark',
    flag: '🇩🇰',
    region: 'Europe',
    lat: 55.68,
    lng: 12.57,
    celebrationDate: 'December 31 at Midnight',
    howCelebrated:
      'Danes leap off chairs at the stroke of midnight ("jumping into the New Year") and lovingly smash old plates on friends’ doorsteps for good luck.',
    traditionTitle: 'Jump Into the New Year & Lucky Plates',
    traditionDescription:
      'Two players use 4 hands together to toss & shatter virtual festive porcelain plates — the bigger the pile, the more friends & luck!',
    mechanic: 'four_hands_coop',
    competitiveRule:
      'Shatter as many lucky plates as possible before midnight strikes for maximum party points!',
    collaborativeRule:
      'Team up with 4 hands to build a mountain of lucky shards — celebrating friendship and laughter!',
    blessingTemplate:
      '🍽️ A giant pile of lucky plates — your New Year will be full of great friends!',
  },
  {
    id: 'china',
    name: 'China',
    flag: '🇨🇳',
    region: 'Asia',
    lat: 39.9,
    lng: 116.4,
    celebrationDate: 'Lunar New Year (Jan / Feb)',
    howCelebrated:
      'Families reunite for dumplings, red lanterns, red envelopes (hongbao), fireworks, and lively Dragon & Lion Dances to chase away Nian.',
    traditionTitle: 'Twin-Player Dragon Lantern Dance',
    traditionDescription:
      'Two players stand side-by-side and mirror sweeping Dragon poses together so the golden dragon weaves smoothly through the lantern gates!',
    mechanic: 'full_body_pose',
    competitiveRule:
      'Sync your Dragon poses quickly for high accuracy bonuses and climb the global leaderboard!',
    collaborativeRule:
      'Dance the golden dragon together through the gates to chase away bad luck and bring prosperity!',
    blessingTemplate:
      '🐉 The Golden Dragon soars — wishing you abundance, energy, and good fortune!',
  },
  {
    id: 'colombia',
    name: 'Colombia',
    flag: '🇨🇴',
    region: 'Americas',
    lat: 4.71,
    lng: -74.07,
    celebrationDate: 'December 31 at Midnight',
    howCelebrated:
      'At midnight, travelers grab an empty suitcase and run around the block to invite a New Year packed with exciting journeys and adventures.',
    traditionTitle: 'La Maleta — Midnight Suitcase Run',
    traditionDescription:
      'Jog in place and sidestep full-body obstacles while carrying your magic suitcase around the neighborhood!',
    mechanic: 'full_body_pose',
    competitiveRule:
      'Sprint fast and dodge obstacles cleanly to rack up travel-mile points!',
    collaborativeRule:
      'Take turns jogging the magic suitcase around the block so everyone gets a year full of travel!',
    blessingTemplate:
      '🧳 Suitcase packed and blessed — get ready for unforgettable adventures this year!',
  },
  {
    id: 'australia',
    name: 'Australia',
    flag: '🇦🇺',
    region: 'Oceania',
    lat: -33.87,
    lng: 151.21,
    celebrationDate: 'January 1 (Summer Midnight)',
    howCelebrated:
      'One of the first major cities on Earth to ring in the New Year, Sydney lights up the warm summer sky with iconic Harbour Bridge fireworks.',
    traditionTitle: 'Harbour Bridge Fireworks Finale',
    traditionDescription:
      'One player aims firework rockets across the harbour sky with their hands while another player triggers the midnight burst on the ESP32 Relic!',
    mechanic: 'esp32_relic_trigger',
    competitiveRule:
      'Chain multi-color bursts right inside the star rings for explosive score multipliers!',
    collaborativeRule:
      'Paint the Sydney Harbour night sky together with synchronized fireworks — pure celebration!',
    blessingTemplate:
      '🎆 The summer sky shines bright — Happy New Year from Sydney Harbour!',
  },
  {
    id: 'scotland',
    name: 'Scotland',
    flag: '🏴󠁧󠁢󠁳󠁣󠁴󠁿',
    region: 'Europe',
    lat: 55.95,
    lng: -3.19,
    celebrationDate: 'December 31 – January 2 (Hogmanay)',
    howCelebrated:
      'Hogmanay features torchlight parades, singing "Auld Lang Syne", and "First-Footing" — bringing symbolic gifts like shortbread and coal across the threshold.',
    traditionTitle: 'First-Footing Gift Relay',
    traditionDescription:
      'Pass symbolic gifts across the glowing doorway in a relay: strike each greeting pose as players tag in one by one!',
    mechanic: 'full_body_pose',
    competitiveRule:
      'Complete each doorway pose as fast as possible for Hogmanay Relay points!',
    collaborativeRule:
      'Every player steps through the doorway together bearing warmth, sweetness, and cheer!',
    blessingTemplate:
      '🔥 Warm hearth and sweet shortbread — Lang may yer lum reek in the New Year!',
  },
  {
    id: 'south_africa',
    name: 'South Africa',
    flag: '🇿🇦',
    region: 'Africa',
    lat: -33.92,
    lng: 18.42,
    celebrationDate: 'January 1 – 2 (Tweede Nuwe Jaar)',
    howCelebrated:
      'Cape Town erupts with colorful carnival music, dancing parades, and celebratory choirs welcoming a bright summer New Year.',
    traditionTitle: 'Cape Carnival Rhythm Parade',
    traditionDescription:
      'Wave all 4 hands together to the carnival beat and freeze on the festive drum breaks!',
    mechanic: 'four_hands_coop',
    competitiveRule:
      'Stay locked on the carnival rhythm to earn combo points and lead the parade!',
    collaborativeRule:
      'Dance and clap together with zero pressure to light up the Cape Town carnival!',
    blessingTemplate:
      '🥁 The carnival drums roll on — wishing you rhythm, joy, and bright sunny days!',
  },
];
