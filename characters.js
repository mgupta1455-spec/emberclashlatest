/* EMBERCLASH - original roster, stages and story text */
(function () {
  'use strict';
  const EC = (window.EC = window.EC || {});

  // Special move types: projectile | rising | dash | teleport | slam | grab | spin | slide
  EC.ROSTER = [
    {
      id: 'kairo', name: 'KAIRO', title: 'The Ember Monk', element: 'fire', stage: 'temple',
      colors: { skin: '#c98a5a', cloth: '#d9481c', pants: '#3a1a12', gear: '#7a2a10', trim: '#ffb000', glow: '#ff7a1a', eye: '#ffe08a', hair: '#1a0d08' },
      head: 'monk', cloth: 'tails', bareArms: true, scale: 1, build: 1, speed: 1.05, power: 1,
      s1: { type: 'projectile', proj: 'orb', name: 'Ember Orb', dmg: 80, speed: 11, motion: '↓→ P' },
      s2: { type: 'rising', name: 'Phoenix Ascent', dmg: 110, motion: '←→ K' },
      s3: { type: 'palm', name: 'Ember Palm', dmg: 95, motion: '↓← P' },
      voice: { base: 118, scale: 1, rasp: 0.15 }, blood: 'red',
      superName: 'Inferno Mandala',
      fin: { name: 'PYRE', style: 'burn' },
      stats: { power: 3, speed: 4, range: 4 },
      bio: 'Last keeper of the Ember Temple. Kairo carries the first flame ever lit in the Realms, and it burns hotter with every oath he keeps.',
      ending: 'With the Hollow King unmade, Kairo returned the stolen flame to the temple brazier. For the first time in a thousand years every realm saw the same dawn, and Kairo set down his fists to teach children how to keep a fire alive.',
    },
    {
      id: 'nyx', name: 'NYX VALE', title: 'Shadow of the Rift', element: 'void', stage: 'rift',
      colors: { skin: '#9a8cc0', cloth: '#3b1f6e', pants: '#160d2b', gear: '#24123f', trim: '#b47cff', glow: '#a855ff', eye: '#e9d5ff', hair: '#0b0614' },
      head: 'hood', cloth: 'cape', bareArms: false, scale: 0.97, build: 0.9, speed: 1.15, power: 0.92,
      s1: { type: 'teleport', name: 'Rift Step', dmg: 85, motion: '↓→ P' },
      s2: { type: 'projectile', proj: 'dagger', name: 'Umbral Daggers', dmg: 70, speed: 14, motion: '←→ K' },
      s3: { type: 'trap', name: 'Shadow Snare', dmg: 45, motion: '↓← P' },
      voice: { base: 215, scale: 1.16, rasp: 0.2 }, blood: 'red',
      superName: 'Event Horizon',
      fin: { name: 'ECLIPSE', style: 'void' },
      stats: { power: 3, speed: 5, range: 3 },
      bio: 'An assassin who slipped through the Rift as a child and came back wrong. Nyx can step between seconds, and no lock in any realm has kept her out.',
      ending: 'Nyx sealed the Rift from the inside, trading her freedom for everyone else\'s. Some nights travellers still see two violet eyes in the dark between stars, keeping watch.',
    },
    {
      id: 'torrak', name: 'TORRAK', title: 'The Living Quarry', element: 'stone', stage: 'quarry',
      colors: { skin: '#7d7266', cloth: '#5a4a3a', pants: '#3b3026', gear: '#4a3f35', trim: '#ff9a3c', glow: '#ff8a2a', eye: '#ffcf7a', hair: '#2b241d' },
      head: 'rock', cloth: 'none', bareArms: true, scale: 1.16, build: 1.35, speed: 0.82, power: 1.25,
      s1: { type: 'slam', name: 'Faultline Slam', dmg: 100, motion: '↓→ P' },
      s2: { type: 'dash', name: 'Avalanche Charge', dmg: 105, motion: '←→ K' },
      s3: { type: 'lob', name: 'Boulder Toss', dmg: 95, motion: '↓← P' },
      voice: { base: 72, scale: 0.82, rasp: 0.55 }, blood: 'dust',
      superName: 'Mountain\'s Wrath',
      fin: { name: 'TECTONIC', style: 'tectonic' },
      stats: { power: 5, speed: 2, range: 3 },
      bio: 'A guardian golem carved from the Quarry of Titans. When the Hollow King cracked the mountain, Torrak woke up angry, and he has stayed that way.',
      ending: 'Torrak carried the Hollow King\'s throne back to the Quarry and ground it into sand. He sleeps again now, but the mountain grows a little every year, as if it is breathing.',
    },
    {
      id: 'isla', name: 'ISLA RIME', title: 'Glacier Witch', element: 'ice', stage: 'spire',
      colors: { skin: '#e8d2c4', cloth: '#2c6e9e', pants: '#173a5a', gear: '#bfe8ff', trim: '#e6f7ff', glow: '#7fdcff', eye: '#d8f6ff', hair: '#f2fbff' },
      head: 'icecrown', cloth: 'cape', bareArms: false, scale: 0.96, build: 0.88, speed: 1.05, power: 0.95,
      s1: { type: 'projectile', proj: 'ice', name: 'Rime Shard', dmg: 55, speed: 9, motion: '↓→ P', freeze: 55 },
      s2: { type: 'slide', name: 'Glacial Glide', dmg: 80, motion: '←→ K' },
      s3: { type: 'erupt', proj: 'icespire', name: 'Frost Spire', dmg: 85, motion: '↓← P' },
      voice: { base: 228, scale: 1.18, rasp: 0.08 }, blood: 'red',
      superName: 'Endless Winter',
      fin: { name: 'ABSOLUTE ZERO', style: 'freeze' },
      stats: { power: 3, speed: 4, range: 5 },
      bio: 'Exiled from the Frozen Spire for reading forbidden snow-songs. Isla fights coldly and precisely, and she does not miss.',
      ending: 'Isla froze the last ember of the Hollow King\'s heart and buried it beneath the Spire. The elders begged her to return. She refused and founded a school of her own where every song is allowed.',
    },
    {
      id: 'zephyra', name: 'ZEPHYRA', title: 'Storm Caller', element: 'lightning', stage: 'bridge',
      colors: { skin: '#b07a55', cloth: '#1f2c4a', pants: '#121a2e', gear: '#e8c547', trim: '#ffe45c', glow: '#9fdcff', eye: '#ffffff', hair: '#f5f0d6' },
      head: 'storm', cloth: 'sash', bareArms: true, scale: 1.0, build: 0.95, speed: 1.12, power: 1.0,
      s1: { type: 'projectile', proj: 'bolt', name: 'Sky Lance', dmg: 70, speed: 20, motion: '↓→ P' },
      s2: { type: 'spin', name: 'Cyclone Dance', dmg: 24, motion: '←→ K' },
      s3: { type: 'field', name: 'Static Field', dmg: 30, motion: '↓← P' },
      voice: { base: 205, scale: 1.14, rasp: 0.12 }, blood: 'red',
      superName: 'Tempest Crown',
      fin: { name: 'SKYFALL', style: 'skyfall' },
      stats: { power: 3, speed: 5, range: 4 },
      bio: 'Daughter of the Storm Bridge wardens. Zephyra hears thunder before it happens and fights like the weather: sudden and loud.',
      ending: 'Zephyra rang the great bell of the Storm Bridge to announce the tournament\'s end. The thunder answered from every realm at once, and the storm finally rested.',
    },
    {
      id: 'grimwald', name: 'GRIMWALD', title: 'The Bone Warden', element: 'bone', stage: 'catacombs',
      colors: { skin: '#d9d2bf', cloth: '#1f3324', pants: '#121e15', gear: '#3a4a2e', trim: '#d9d2bf', glow: '#5dff8a', eye: '#7dffa4', hair: '#0e140f' },
      head: 'skull', cloth: 'cape', bareArms: false, scale: 1.04, build: 1.0, speed: 0.95, power: 1.05,
      s1: { type: 'projectile', proj: 'skull', name: 'Wailing Skull', dmg: 75, speed: 8, motion: '↓→ P' },
      s2: { type: 'grab', name: 'Soul Siphon', dmg: 100, motion: '←→ K' },
      s3: { type: 'groundwave', name: 'Bone Spikes', dmg: 80, motion: '↓← P' },
      voice: { base: 92, scale: 0.92, rasp: 0.6 }, blood: 'ecto',
      superName: 'Ossuary Choir',
      fin: { name: 'OSSUARY', style: 'ossuary' },
      stats: { power: 4, speed: 3, range: 4 },
      bio: 'Grimwald counts the dead in the Bone Catacombs. Lately the count has been wrong, and he means to learn why.',
      ending: 'The missing souls were found chained beneath the Throne of Ash. Grimwald led them home one by one, and for the first time the catacomb\'s ledger balanced.',
    },
    {
      id: 'kestrel', name: 'KESTREL', title: 'Blade Dancer', element: 'blade', stage: 'temple2',
      colors: { skin: '#e0b48f', cloth: '#efe6da', pants: '#2a2a33', gear: '#b3192b', trim: '#ff3048', glow: '#ff4d6a', eye: '#ffd0d8', hair: '#121212' },
      head: 'kasa', cloth: 'sash', bareArms: false, scale: 1.0, build: 0.92, speed: 1.2, power: 0.98,
      s1: { type: 'dash', name: 'Crimson Arc', dmg: 90, motion: '↓→ P' },
      s2: { type: 'rising', name: 'Falcon Rise', dmg: 95, motion: '←→ K' },
      s3: { type: 'projectile', proj: 'crescent', name: 'Blade Fan', dmg: 70, speed: 16, motion: '↓← P' },
      voice: { base: 135, scale: 1.04, rasp: 0.1 }, blood: 'red',
      superName: 'Hundred Petals',
      fin: { name: 'THOUSAND CUTS', style: 'cuts' },
      stats: { power: 4, speed: 5, range: 3 },
      bio: 'A wandering duelist who has never lost a fight, and has never stayed in one place long enough to be asked why.',
      ending: 'Kestrel cut the chains that bound the Realms to the Hollow King, then sheathed the blade for good. Nobody knows where Kestrel went, but blossoms now grow along every road Kestrel walked.',
    },
    {
      id: 'oryn', name: 'ORYN TIDE', title: 'Warden of the Deep', element: 'water', stage: 'sanctum',
      colors: { skin: '#6aa39a', cloth: '#0f5a66', pants: '#0a2f38', gear: '#1aa3a8', trim: '#7ff5e8', glow: '#3ff0e0', eye: '#e0fffb', hair: '#0a3a44' },
      head: 'finhelm', cloth: 'none', bareArms: true, scale: 1.06, build: 1.1, speed: 0.98, power: 1.05,
      s1: { type: 'projectile', proj: 'water', name: 'Tidal Orb', dmg: 85, speed: 8, motion: '↓→ P' },
      s2: { type: 'spin', name: 'Maelstrom', dmg: 24, motion: '←→ K' },
      s3: { type: 'erupt', proj: 'geyser', name: 'Geyser', dmg: 90, motion: '↓← P' },
      voice: { base: 105, scale: 0.96, rasp: 0.2 }, blood: 'red',
      superName: 'Leviathan Surge',
      fin: { name: 'ABYSS', style: 'abyss' },
      stats: { power: 4, speed: 3, range: 4 },
      bio: 'Champion of the Sunken Sanctum. The tides obey Oryn because Oryn has never once asked them to do anything cruel.',
      ending: 'Oryn returned the drowned bells of the Sanctum to the surface. Their song calmed every sea in the Realms, and ships now sail where only monsters swam before.',
    },
  ];

  EC.BOSS = {
    id: 'hollow', name: 'THE HOLLOW KING', title: 'Tyrant of Ash', element: 'void', stage: 'throne', boss: true,
    colors: { skin: '#2a2230', cloth: '#1a0f14', pants: '#0d0709', gear: '#3a1620', trim: '#ffcc44', glow: '#ff3355', eye: '#ff5a6e', hair: '#000000' },
    head: 'king', cloth: 'cape', bareArms: false, scale: 1.24, build: 1.25, speed: 0.92, power: 1.2,
    s1: { type: 'projectile', proj: 'void', name: 'Ashen Sphere', dmg: 90, speed: 10, motion: '↓→ P' },
    s2: { type: 'teleport', name: 'Crown Step', dmg: 100, motion: '←→ K' },
    s3: { type: 'slam', name: 'Throne Quake', dmg: 110, motion: '↓← P' },
    voice: { base: 64, scale: 0.8, rasp: 0.7 }, blood: 'ichor',
      superName: 'Hollow Dominion',
    fin: { name: 'HOLLOWED', style: 'hollow' },
    stats: { power: 5, speed: 3, range: 5 },
    bio: 'Once a champion, now a crown with nothing inside it. The Hollow King feeds on every realm he conquers, and he is still hungry.',
    ending: 'The Hollow King ruled the Realms in ash and silence. But crowns rust, and somewhere a child is learning to light a fire...',
  };

  EC.byId = function (id) {
    if (id === 'hollow') return EC.BOSS;
    if (id && id.indexOf('shadow_') === 0) return EC.shadowOf(EC.byId(id.slice(7)));
    return EC.ROSTER.find((c) => c.id === id) || EC.ROSTER[0];
  };
  // Mirror match: a darker clone of a fighter
  EC.shadowOf = function (def) {
    const d = JSON.parse(JSON.stringify(def));
    d.id = 'shadow_' + def.id;
    d.name = 'SHADOW ' + def.name.split(' ')[0];
    d.title = 'Echo of the Hollow King';
    const U = EC.U;
    for (const k in d.colors) d.colors[k] = U.mix(d.colors[k], '#120818', 0.65);
    d.colors.glow = '#ff3355'; d.colors.eye = '#ff6b7d'; d.colors.trim = '#ff3355';
    d.shadow = true; d.blood = 'ichor';
    return d;
  };

  EC.STAGES = {
    temple: { name: 'Ember Temple', sky: ['#1a0604', '#6b1d08', '#e2621b'], sun: '#ffb347', far: 'pagoda', farColor: '#2a0c06', midColor: '#3d1309', floor: ['#3a1b10', '#1c0c07'], line: '#ff9a3c', fog: '#ff6a1a', particles: 'ember', props: ['torch', 'pillar'], reflect: 0.12 },
    temple2: { name: 'Blossom Court', sky: ['#14070f', '#5a1a33', '#f08a8a'], sun: '#ffd6d6', far: 'pagoda', farColor: '#2a0d1c', midColor: '#3b1226', floor: ['#3a2a2a', '#1a1214'], line: '#ffb3c0', fog: '#ff7a9a', particles: 'petal', props: ['lantern', 'tree'], reflect: 0.15 },
    rift: { name: 'The Void Rift', sky: ['#05020c', '#1d0a3a', '#4b1a7a'], sun: '#c77dff', far: 'rocks', farColor: '#120624', midColor: '#1c0b36', floor: ['#1a0f2e', '#07040f'], line: '#b47cff', fog: '#7b2cff', particles: 'star', props: ['crystal', 'monolith'], reflect: 0.3, portal: true },
    quarry: { name: 'Quarry of Titans', sky: ['#1b0f08', '#7a3d14', '#f2a65a'], sun: '#ffd08a', far: 'canyon', farColor: '#4a2410', midColor: '#5e3016', floor: ['#6b4423', '#2e1c0e'], line: '#ffb066', fog: '#e88a3a', particles: 'dust', props: ['rock', 'statue'], reflect: 0 },
    spire: { name: 'Frozen Spire', sky: ['#020814', '#0b2a4a', '#3a7aa8'], sun: '#dff6ff', far: 'spires', farColor: '#0e2a44', midColor: '#163a5a', floor: ['#3a5f7a', '#10202e'], line: '#bfe8ff', fog: '#8fd0ff', particles: 'snow', props: ['crystal', 'pillar'], reflect: 0.35, aurora: true },
    bridge: { name: 'Storm Bridge', sky: ['#04060c', '#111a2e', '#2a3a58'], sun: '#9fdcff', far: 'mountains', farColor: '#0b1222', midColor: '#121c30', floor: ['#2a2f3a', '#0c0f16'], line: '#9fdcff', fog: '#4a6a9a', particles: 'rain', props: ['railpost', 'banner'], reflect: 0.25, lightning: true },
    catacombs: { name: 'Bone Catacombs', sky: ['#020604', '#0c1f12', '#1f4a2a'], sun: '#7dffa4', far: 'skulls', farColor: '#0b1a10', midColor: '#102416', floor: ['#26302a', '#0a0f0b'], line: '#5dff8a', fog: '#2aff6a', particles: 'spore', props: ['tomb', 'candles'], reflect: 0.1 },
    sanctum: { name: 'Sunken Sanctum', sky: ['#01080c', '#06303a', '#127a80'], sun: '#bffcf5', far: 'city', farColor: '#05262e', midColor: '#083640', floor: ['#145a5e', '#06222a'], line: '#7ff5e8', fog: '#2ad6c8', particles: 'bubble', props: ['kelp', 'pillar'], reflect: 0.2, rays: true },
    throne: { name: 'Throne of Ash', sky: ['#050102', '#2a050c', '#7a0f1e'], sun: '#ff3355', far: 'throne', farColor: '#14040a', midColor: '#22060e', floor: ['#2a0a10', '#0a0204'], line: '#ff3355', fog: '#ff2244', particles: 'ash', props: ['brazier', 'monolith'], reflect: 0.3, portal: true },
  };
  EC.STAGE_ORDER = ['temple', 'temple2', 'rift', 'quarry', 'spire', 'bridge', 'catacombs', 'sanctum', 'throne'];

  // ---- Story mode ladder ----
  EC.STORY = {
    intro: [
      'Every hundred years the Nine Realms send their champions to the Tournament of Embers.',
      'The winner relights the First Flame, and the flame keeps the darkness between worlds at bay.',
      'This century the flame went out before the tournament began.',
      'From the Throne of Ash, the Hollow King has declared himself the final opponent.',
      'Eight champions answered the call. Only one can reach the throne.',
    ],
    // 8 levels: varying difficulty and rule modifiers
    levels: [
      { tier: 'TRIAL I', diff: 0.42, dmg: 1.0, mod: null, text: 'The opening bout. The crowd is restless and your opponent is hungry. Show them who you are.' },
      { tier: 'TRIAL II', diff: 0.55, dmg: 1.05, mod: null, text: 'Word of your first victory travels fast. Your next opponent has been studying you.' },
      { tier: 'TRIAL III', diff: 0.66, dmg: 1.1, mod: 'endurance', text: 'ENDURANCE: Your opponent has drunk from the Ember Well and has 80% more health.' },
      { tier: 'TRIAL IV', diff: 0.7, dmg: 1.1, mod: 'storm', text: 'STORM TRIAL: Lightning strikes the arena at random. Watch the glowing warnings on the floor.' },
      { tier: 'TRIAL V', diff: 0.78, dmg: 1.15, mod: 'glass', text: 'GLASS TRIAL: Both fighters fight with half health. One mistake decides it.' },
      { tier: 'TRIAL VI', diff: 0.84, dmg: 1.2, mod: 'mirror', text: 'MIRROR TRIAL: The Hollow King sends a shadow wearing your face. It knows every move you know.' },
      { tier: 'TRIAL VII', diff: 0.9, dmg: 1.2, mod: 'gauntlet', text: 'GAUNTLET: Two champions, back to back. Your health does not recover between them, and the second one is fresh.' },
      { tier: 'FINAL', diff: 0.97, dmg: 1.3, mod: 'boss', text: 'The Throne of Ash. The Hollow King rises with double health and armour that shrugs off light blows. The realms hold their breath.' },
    ],
    winLines: [
      'Your opponent kneels. The path to the throne grows shorter.',
      'The crowd roars your name across the realm.',
      'Embers swirl around you. The First Flame remembers its champions.',
      'Another realm sides with you.',
      'You can feel the Hollow King watching now.',
      'Your reflection shatters. Nothing stands between you and the throne except one more champion.',
      'The gauntlet is broken. The Throne of Ash waits.',
    ],
  };

  EC.MODS = {
    endurance: { label: 'ENDURANCE', desc: 'Enemy has +80% health' },
    storm: { label: 'STORM', desc: 'Random lightning strikes' },
    glass: { label: 'GLASS', desc: 'Both fighters at half health' },
    mirror: { label: 'MIRROR', desc: 'Fight your shadow' },
    gauntlet: { label: 'GAUNTLET', desc: 'Two foes, no healing' },
    boss: { label: 'BOSS', desc: 'The Hollow King: 2x health, armour' },
  };
})();
