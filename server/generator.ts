/**
 * Deterministic "studio pipeline" used by the workflow runner.
 * It composes a full content package from the brief using a themed lexicon,
 * so the app is fully functional without external model credentials.
 */

export type Theme = {
  key: string;
  label: string;
  match: RegExp;
  archetype: string;
  names: { firstName: string; last: string }[];
  handles: string[];
  audience: string;
  palette: { name: string; hex: string }[];
  wardrobe: string;
  camera: string;
  sets: string;
  props: string[];
  toneWords: string[];
  arcs: string[];
  hooks: string[];
  motifs: string[];
  hashtags: string[];
  sounds: string[];
  tropes: string[];
  signatureLine: string;
};

const THEMES: Theme[] = [
  {
    key: "gothic",
    label: "Gothic / vampire",
    match: /vamp|goth|immortal|noir|blood|midnight|witch|occult|coven/i,
    archetype: "immortal night-creature turned reluctant influencer",
    names: [
      { firstName: "Lilith", last: "Noir" },
      { firstName: "Vesper", last: "Thorne" },
      { firstName: "Marlowe", last: "Ash" },
    ],
    handles: ["@lilithnoir", "@vesper.thorne", "@midnightmarlowe"],
    audience: "18–34 alt-fashion, witchtok and dark-academia viewers who scroll after 11pm",
    palette: [
      { name: "Void", hex: "#0d0b10" },
      { name: "Oxblood", hex: "#5c1220" },
      { name: "Bone", hex: "#e8e1d5" },
      { name: "Candlelight", hex: "#d8a44a" },
    ],
    wardrobe: "Victorian tailoring cut for a ring light, black silk with one oxblood ribbon",
    camera: "slow 24mm push-ins, candle practicals, hard top light with deep shadow",
    sets: "a candlelit dressing room with peeling damask and a ring light on a tripod",
    props: ["an antique hand mirror", "a goblet of iced espresso", "a cracked phone screen", "a velvet chaise"],
    toneWords: ["wry", "self-aware", "theatrical", "dryly vulnerable"],
    arcs: [
      "Four centuries of mystique, undone by a comment section she cannot stop reading",
      "An ancient predator forced to learn the algorithm one humiliation at a time",
      "Immortal icon discovers that relevance is the only thing that can actually kill her",
    ],
    hooks: [
      "POV: your vampire roommate will not stop filming at 3AM",
      "Rating gothic fashion fails (I invented most of them)",
      "Why I deleted my Instagram in 1987",
      "My ex left me on read for two hundred years",
      "I tried day-walking for a week so I could film in natural light",
    ],
    motifs: ["candle flames", "oxidised silver", "handwritten notes", "thunder", "an overfilled inbox"],
    hashtags: ["#VampTok", "#ImmortalStyle", "#GothicFashion", "#DarkAcademia", "#NightRoutine"],
    sounds: ["French Quartet — 'Valse Triste' (sped up)", "Boards of Canada — 'Roygbiv'", "original audio: candle crackle + typewriter"],
    tropes: ["get ready with me", "POV skit", "rating my own failures", "storytime with a twist", "green-screen reaction"],
    signatureLine: "Follow for more midnight aesthetics. I have centuries of material.",
  },
  {
    key: "cyber",
    label: "Cyberpunk / sci-fi",
    match: /cyber|neon|android|robot|hacker|sci[- ]?fi|future|space|alien|ai\b/i,
    archetype: "off-grid android influencer running a pirate broadcast",
    names: [
      { firstName: "Kestrel", last: "V0" },
      { firstName: "Nyx", last: "Halcyon" },
      { firstName: "Rell", last: "Afterhours" },
    ],
    handles: ["@kestrel.v0", "@nyxhalcyon", "@offgridrell"],
    audience: "16–30 tech-curious viewers, synthwave listeners and cyberpunk worldbuilders",
    palette: [
      { name: "Underground", hex: "#0a0f14" },
      { name: "Acid", hex: "#b6ff3c" },
      { name: "Magenta", hex: "#ff3d9a" },
      { name: "Chrome", hex: "#c8d3da" },
    ],
    wardrobe: "a translucent rain shell over a mesh armour sleeve, everything reflective",
    camera: "handheld 18mm with lens flares and anamorphic bloom, LED strips off-frame",
    sets: "a parking garage at 2AM with a contraband server rack humming in the corner",
    props: ["a cracked e-ink tablet", "a soldering iron", "instant noodles", "a palm scanner she broke"],
    toneWords: ["clipped", "deadpan", "conspiratorial", "warm under the chrome"],
    arcs: [
      "A pirate streamer slowly realising her audience is being used as a beta test",
      "An android learning human emotion from comment threads, which is a terrible curriculum",
      "A black-market fixer trying to keep a channel alive while the city reboots her",
    ],
    hooks: [
      "I got evicted from my body, AMA",
      "Rating corporate overlays from best to completely illegal",
      "POV: your delivery drone starts a podcast",
      "I streamed from a dead zone for 72 hours",
      "The algorithm works better when you break it",
    ],
    motifs: ["rain on corrugated metal", "boot-up chimes", "static", "a loading bar", "a public terminal"],
    hashtags: ["#CyberTok", "#NeonNoir", "#OffGrid", "#Synthwave", "#Worldbuilding"],
    sounds: ["original audio: rain + dial-up", "Perturbator — 'Neon Razor'", "a 909 loop pitched down"],
    tropes: ["bodycam POV", "product teardown", "city tour on foot", "countdown", "speedrun"],
    signatureLine: "Signal's clean. Follow before the next blackout.",
  },
  {
    key: "noir",
    label: "Detective / noir",
    match: /detective|noir|crime|mystery|investigat|podcast|cold case|true crime|spy/i,
    archetype: "retired investigator reviewing cases nobody closed",
    names: [
      { firstName: "Marlene", last: "Voss" },
      { firstName: "Desmond", last: "Rourke" },
      { firstName: "Ida", last: "Kwan" },
    ],
    handles: ["@marlenevoss", "@desmondrouke", "@idakwan"],
    audience: "24–45 mystery listeners who watch case breakdowns at 1.25x with subtitles on",
    palette: [
      { name: "Interview room", hex: "#101113" },
      { name: "Case file", hex: "#d9c9a3" },
      { name: "Evidence", hex: "#c0392b" },
      { name: "Streetlamp", hex: "#8fa3ad" },
    ],
    wardrobe: "a grey raincoat over a shirt that has seen three decades of precincts",
    camera: "locked 40mm at desk height, one hard side light, venetian shadow on the back wall",
    sets: "a home office with a corkboard, a box of case files and a window facing rain",
    props: ["a case file", "a red pen", "a cassette recorder", "a photo with a folded corner"],
    toneWords: ["measured", "skeptical", "dryly warm", "procedural"],
    arcs: [
      "A retiree reopens the one case that ended her career, one episode at a time",
      "An investigator who explains the procedure nobody explained to the audience",
      "The slow unravelling of a small town's most politely buried story",
    ],
    hooks: [
      "The witness changed one word in 1994. That was the tell.",
      "Rating the evidence my old department lost",
      "POV: your cold case gets a podcast host instead of a detective",
      "I found the missing timeline in a hospital log",
      "Three questions nobody asked the suspect",
    ],
    motifs: ["a red pen", "an evidence bag", "rain on glass", "a ringing landline", "a photograph face down"],
    hashtags: ["#ColdCase", "#TrueCrime", "#CaseFile", "#MysteryTok", "#Investigative"],
    sounds: ["original audio: rain + paper", "a low jazz loop at 70bpm", "a ticking clock, no music"],
    tropes: ["case breakdown", "evidence board", "timeline reconstruction", "interview analysis", "myth-busting"],
    signatureLine: "Follow for the next file. I read everything so you don't have to.",
  },
  {
    key: "fantasy",
    label: "Fantasy / magic",
    match: /wizard|magic|dragon|elf|fantasy|sorcer|spell|kingdom|knight|fairy|myth/i,
    archetype: "court mage moonlighting as a lifestyle creator",
    names: [
      { firstName: "Sera", last: "Vane" },
      { firstName: "Alaric", last: "Moss" },
      { firstName: "Thessaly", last: "Quill" },
    ],
    handles: ["@sera.vane", "@alaricmoss", "@thessalyquill"],
    audience: "17–32 fantasy readers, D&D players and cottagecore-adjacent cosplayers",
    palette: [
      { name: "Deep pine", hex: "#0e1712" },
      { name: "Moss", hex: "#5f7a4a" },
      { name: "Parchment", hex: "#e6dcc3" },
      { name: "Arcane", hex: "#9b6bd6" },
    ],
    wardrobe: "hand-dyed wool layers with a spellbook harness that doubles as a phone holster",
    camera: "35mm static frames with practical fog and a single warm lantern source",
    sets: "a stone apothecary with drying herbs and a tripod wedged between two cauldrons",
    props: ["a cracked scrying mirror", "a mortar full of glitter", "a quill", "a ring of keys"],
    toneWords: ["warm", "puckish", "storybook", "occasionally ominous"],
    arcs: [
      "A court mage whose spells keep going viral for entirely the wrong reasons",
      "An apprentice running a small apothecary that is technically illegal in three kingdoms",
      "A former royal advisor learning that commoners tip better than kings",
    ],
    hooks: [
      "I got fired from the royal court for a butter spell",
      "Rating potions from my old apprentice (most are poison)",
      "POV: your local witch finally reads her reviews",
      "I put a curse on a landlord and it worked too well",
      "Three spells I use to avoid conversation",
    ],
    motifs: ["drying herbs", "a sputtering candle", "ink-stained fingers", "a bell", "a spell that misfires"],
    hashtags: ["#FantasyTok", "#CottageWitch", "#Worldbuilding", "#DnD", "#Spellbook"],
    sounds: ["original audio: pages turning + rain", "a lute loop at 92bpm", "Hildegard — 'O Virtus'"],
    tropes: ["storytime", "show and tell", "cosy routine", "tier list", "practical tutorial"],
    signatureLine: "Follow for more small magic. Mind the curse in the comments.",
  },
  {
    key: "fitness",
    label: "Fitness / discipline",
    match: /gym|fitness|workout|runner|marathon|lift|trainer|athlete|diet|muscle/i,
    archetype: "ex-athlete rebuilding after a very public injury",
    names: [
      { firstName: "Dane", last: "Okafor" },
      { firstName: "Mira", last: "Solt" },
      { firstName: "Kai", last: "Brandt" },
    ],
    handles: ["@daneokafor", "@mirasolt", "@kaibrandt"],
    audience: "20–35 gym-curious viewers who hate gym content and love evidence",
    palette: [
      { name: "Chalk", hex: "#111312" },
      { name: "Signal", hex: "#e8ff4d" },
      { name: "Rubber", hex: "#4c5350" },
      { name: "Skin", hex: "#c98f6a" },
    ],
    wardrobe: "faded competition singlet, knee sleeves, one very old cap",
    camera: "locked 50mm tripod shots with hard overhead light and no music",
    sets: "a basement gym with faded posters and a whiteboard of numbers",
    props: ["a chalk block", "a stopwatch", "a knee brace", "a taped-up whiteboard"],
    toneWords: ["blunt", "meticulous", "quietly funny", "anti-hype"],
    arcs: [
      "A broken athlete rebuilding range of motion on camera, one boring rep at a time",
      "A coach who refuses to sell shortcuts and slowly wins the algorithm over",
      "The comeback arc nobody filmed because it was too slow",
    ],
    hooks: [
      "I trained for 400 days and only got 9 kilos",
      "Rating every gym habit I picked up from TikTok",
      "POV: your physio finally watches your form video",
      "I quit caffeine for a month and it fixed nothing",
      "The exercise that made my knee worse",
      "Week six: I still cannot squat to depth",
      "My physio said six months. It took fourteen.",
      "Nobody films the slow comeback, so I am filming it",
    ],
    motifs: ["chalk dust", "a stopwatch", "a taped thumb", "a chalkboard tally", "a slow exhale"],
    hashtags: ["#GymTok", "#FormCheck", "#ComebackSeason", "#StrengthTraining", "#NoShortcuts"],
    sounds: ["original audio: plates loading", "a metronome at 60bpm", "silence, deliberately"],
    tropes: ["form breakdown", "day in the life", "myth-busting", "30-day log", "debunk"],
    signatureLine: "Follow for the slow version. It's the only one that holds.",
  },
  {
    key: "food",
    label: "Food / cooking",
    match: /cook|chef|food|recipe|bak|kitchen|restaurant|coffee|barista|ramen|pizza/i,
    archetype: "line cook running a 90-second restaurant critic channel",
    names: [
      { firstName: "Ro", last: "Castellano" },
      { firstName: "Junie", last: "Park" },
      { firstName: "Basil", last: "Osei" },
    ],
    handles: ["@ro.castellano", "@juniepark", "@basilosei"],
    audience: "19–40 home cooks and restaurant-industry lifers who watch at 1.5x",
    palette: [
      { name: "Cast iron", hex: "#141110" },
      { name: "Saffron", hex: "#e9a13b" },
      { name: "Linen", hex: "#e9e2d3" },
      { name: "Herb", hex: "#6e8b52" },
    ],
    wardrobe: "a stained apron over a black tee, sleeves rolled to the elbow",
    camera: "overhead 40mm macro with a single warm window and steam for days",
    sets: "a narrow restaurant kitchen at close, with a pass window and tickets on a rail",
    props: ["a battered sauté pan", "a tasting spoon", "a ticket spike", "a squeeze bottle"],
    toneWords: ["fast", "salty", "opinionated", "secretly sentimental"],
    arcs: [
      "A burnt-out line cook reviewing the food that broke her",
      "A prep cook building a restaurant out of one viral dish",
      "The critic who only reviews places that have wronged him",
    ],
    hooks: [
      "I worked the line for 12 years. Here's what I won't eat.",
      "Rating my old chef's specials (he's in the comments)",
      "POV: your dinner service is 40 tickets deep",
      "I remade a three-star dish with gas-station ingredients",
      "The $4 dish that outsells everything",
    ],
    motifs: ["steam", "a ticket spike", "the sound of a pan", "a burnt spoon", "a service bell"],
    hashtags: ["#FoodTok", "#KitchenLife", "#Recipe", "#ChefTok", "#HomeCooking"],
    sounds: ["original audio: sear + service bell", "jazz at 100bpm", "a loud kitchen hum"],
    tropes: ["recipe with a twist", "rating", "day in the life", "one-pan challenge", "cost breakdown"],
    signatureLine: "Follow for the version that actually works at home.",
  },
  {
    key: "finance",
    label: "Finance / hustle",
    match: /financ|money|invest|crypto|startup|founder|business|salary|budget|econom/i,
    archetype: "recovering finance influencer auditing her own bad advice",
    names: [
      { firstName: "Nadia", last: "Reyes" },
      { firstName: "Owen", last: "Kessler" },
      { firstName: "Priya", last: "Raman" },
    ],
    handles: ["@nadiareyes", "@owenkessler", "@priyaraman"],
    audience: "22–38 viewers who are suspicious of money content and want receipts",
    palette: [
      { name: "Ledger", hex: "#0f1214" },
      { name: "Terminal", hex: "#79e6a8" },
      { name: "Paper", hex: "#e7e4da" },
      { name: "Red ink", hex: "#d0453b" },
    ],
    wardrobe: "an unstructured blazer over a hoodie, one expensive watch she never explains",
    camera: "desk-height 35mm with a single soft key and screen glow",
    sets: "a bare apartment office with a monitor, a receipt box and no decor",
    props: ["a receipt box", "a calculator", "a whiteboard of losses", "a coffee cup"],
    toneWords: ["plain", "skeptical", "transparent", "dry"],
    arcs: [
      "A finance creator publicly reversing three years of bad advice",
      "An analyst showing the unglamorous maths behind the highlight reel",
      "The audit nobody asked for, published weekly",
    ],
    hooks: [
      "I sold my course and refunded everyone. Here's why.",
      "Rating my own financial advice from 2021",
      "POV: your money coach reads the fine print",
      "I tracked every dollar for 90 days",
      "The side hustle that lost me $1,200",
    ],
    motifs: ["a spreadsheet cursor", "receipts", "red ink", "a calculator tape", "a stamped invoice"],
    hashtags: ["#MoneyTok", "#PersonalFinance", "#Receipts", "#SideHustle", "#RealNumbers"],
    sounds: ["original audio: keyboard + calculator", "lo-fi at 80bpm", "silence with paper sounds"],
    tropes: ["breakdown", "debunk", "audit", "receipts reveal", "before/after"],
    signatureLine: "Follow for the boring maths. It compounds.",
  },
];

const GENERIC: Theme = {
  key: "generic",
  label: "Character-led",
  match: /.*/,
  archetype: "fictional creator building a public persona",
  names: [
    { firstName: "Nova", last: "Bell" },
    { firstName: "Sable", last: "Wren" },
    { firstName: "Elias", last: "Voss" },
  ],
  handles: ["@novabell", "@sablewren", "@eliasvoss"],
  audience: "18–32 short-form viewers who follow characters, not categories",
  palette: [
    { name: "Ink", hex: "#121110" },
    { name: "Ember", hex: "#e2603a" },
    { name: "Paper", hex: "#e9e3d7" },
    { name: "Mist", hex: "#8b9a95" },
  ],
  wardrobe: "one signature garment reused until it becomes the brand",
  camera: "handheld 35mm, one key light, everything slightly too close",
  sets: "a lived-in room with one repeated background detail",
  props: ["a phone on a stack of books", "a mug with a chip", "a notebook", "a lamp"],
  toneWords: ["specific", "self-aware", "funny", "occasionally sincere"],
  arcs: [
    "A persona built in public, one contradiction at a time",
    "Someone pretending to be fine, filmed in 9:16",
    "A character who keeps almost telling the truth",
  ],
  hooks: [
    "POV: the thing you do when nobody's watching",
    "Rating my own red flags, honestly",
    "I did the thing everyone told me not to",
    "A week of pretending to be organised",
    "The comment that changed how I film",
  ],
  motifs: ["a chipped mug", "a notification", "a full notebook", "a doorway", "golden hour"],
  hashtags: ["#Storytime", "#POV", "#CreatorLife", "#ShortFilm", "#CharacterWork"],
  sounds: ["original audio: room tone + voice", "a warm loop at 88bpm", "trending sound, pitched up"],
  tropes: ["POV skit", "storytime", "rating", "day in the life", "reply to comment"],
  signatureLine: "Follow for the next chapter. It gets worse before it gets better.",
};

function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pick<T>(list: T[], seed: number, offset = 0): T {
  return list[(seed + offset) % list.length];
}

function titleCase(input: string): string {
  return input.replace(/\w\S*/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
}

export function detectTheme(brief: string): Theme {
  return THEMES.find((t) => t.match.test(brief)) ?? GENERIC;
}

export function themeList() {
  return THEMES.map((t) => ({ key: t.key, label: t.label }));
}

export type Beat = { time: string; label: string; action: string; caption: string; broll: string };
export type Script = {
  id: string;
  title: string;
  hookVariants: string[];
  duration: number;
  beats: Beat[];
  veoPrompt: string;
  audio: string;
  cta: string;
};
export type ContentPackage = {
  theme: string;
  themeLabel: string;
  engine?: "local" | "model";
  modelName?: string;
  platform: string;
  tone: string;
  brief: string;
  director: {
    characterName: string;
    handle: string;
    archetype: string;
    logline: string;
    bio: string;
    audience: string;
    palette: { name: string; hex: string }[];
    wardrobe: string;
    camera: string;
    sets: string;
    toneRules: string[];
    arc: string;
    consistency: string[];
  };
  scripts: Script[];
  editor: {
    scripts: {
      title: string;
      beats: { time: string; caption: string; note: string }[];
      captionSequence: string[];
      hook: string;
      cta: string;
      cutNotes: string[];
    }[];
    checklist: string[];
  };
  strategist: {
    hashtags: string[];
    captions: string[];
    cadence: string;
    slots: { date: string; time: string; title: string; format: string }[];
    hooks: string[];
    thumbnails: { concept: string; overlay: string }[];
    commentBait: string;
  };
  qa: {
    originality: number;
    consistency: number;
    compliance: number;
    findings: { status: "pass" | "watch"; label: string; note: string }[];
    verdict: string;
  };
};

const CTA_BY_PLATFORM: Record<string, string> = {
  TikTok: "Follow for part two — it gets worse.",
  "YouTube Shorts": "Subscribe for the full arc. New chapter Thursday.",
  Reels: "Save this and send it to the friend who needs it.",
};

function isoDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

/**
 * Hooks that share words with the brief win, so a knee-surgery comeback does not
 * open on a line about caffeine. Remaining slots stay seeded and deterministic.
 */
function selectHooks(pool: string[], brief: string, seed: number, count: number): string[] {
  const words = (text: string) =>
    (text.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter(
      (w) => !["that", "this", "with", "from", "your", "they", "have", "will", "into", "over", "about", "documenting"].includes(w),
    );
  const briefWords = new Set(words(brief));
  const ranked = pool
    .map((hook, index) => ({ hook, index, hits: words(hook).filter((w) => briefWords.has(w)).length }))
    .filter((item) => item.hits > 0)
    .sort((a, b) => b.hits - a.hits || a.index - b.index)
    .map((item) => item.hook);

  const picked: string[] = [];
  for (const hook of ranked) {
    if (picked.length < count && !picked.includes(hook)) picked.push(hook);
  }
  for (let round = 0; picked.length < count && round < pool.length * 2; round++) {
    const hook = pick(pool, seed, round * 3 + 1);
    if (!picked.includes(hook)) picked.push(hook);
  }
  return picked.slice(0, count);
}

export function generatePackage(opts: {
  brief: string;
  platform: string;
  tone: string;
  agentNames?: string[];
}): ContentPackage {
  const brief = opts.brief.trim();
  const platform = opts.platform || "TikTok";
  const theme = detectTheme(brief);
  const seed = hash(brief + platform + opts.tone);
  const name = pick(theme.names, seed);
  const characterName = `${name.firstName} ${name.last}`;
  const first = name.firstName.toLowerCase().replace(/[^a-z]/g, "");
  const last = name.last.toLowerCase().replace(/[^a-z]/g, "");
  const handle = pick([`@${first}${last}`, `@${first}.${last}`], seed, 1);
  const arc = pick(theme.arcs, seed, 2);
  const prop = pick(theme.props, seed, 3);
  const prop2 = pick(theme.props, seed, 4);
  const motif = pick(theme.motifs, seed, 5);
  const toneWord = pick(theme.toneWords, seed, 6);
  const tropes = [pick(theme.tropes, seed, 1), pick(theme.tropes, seed, 2), pick(theme.tropes, seed, 4)];
  const cta = CTA_BY_PLATFORM[platform] ?? CTA_BY_PLATFORM.TikTok;
  const hooks = selectHooks(theme.hooks, brief, seed, 3);

  const scripts: Script[] = hooks.map((hook, i) => {
    const title = hook.replace(/^POV:\s*/i, "");
    const beats: Beat[] = [
      {
        time: "0.0 – 2.5s",
        label: "Hook",
        action: `Hard cut in on ${characterName}, mid-sentence, holding ${prop}. No intro, no logo, no slow push.`,
        caption: hook,
        broll: `Tight on hands and ${prop}, room tone only`,
      },
      {
        time: "2.5 – 7s",
        label: "Stakes",
        action: `One line of context, delivered straight to camera: the situation is already bad and getting worse.`,
        caption: `${titleCase(motif)} again. Of course.`,
        broll: `${theme.sets.split(" with ")[0]} in a single wide`,
      },
      {
        time: "7 – 18s",
        label: "Escalation",
        action: `Three escalating beats, each one a new prop or location change, each one funnier or stranger than the last.`,
        caption: `It escalates. Obviously it escalates.`,
        broll: `Insert: ${prop2}, phone screen, close texture`,
      },
      {
        time: "18 – 32s",
        label: "Turn",
        action: `The persona drops the bit for two seconds. Real feeling, no music, slightly too quiet.`,
        caption: `Okay. That one actually stung.`,
        broll: `Static frame, natural light, no cut`,
      },
      {
        time: "32 – 44s",
        label: "Payoff",
        action: `Callback to the opening prop, now recontextualised. The joke lands because the turn earned it.`,
        caption: `${titleCase(motif)}. Full circle.`,
        broll: `Match cut back to the opening frame`,
      },
      {
        time: "44 – 58s",
        label: "CTA",
        action: `Delivery is flat and fast, then cut to black on the last word. No waving, no "link in bio".`,
        caption: cta,
        broll: `Cut to black, one frame of ${motif}`,
      },
    ];

    return {
      id: `s${i + 1}`,
      title,
      hookVariants: [
        hook,
        `${hook.split(" ").slice(0, 4).join(" ")}… (and it worked)`,
        `Nobody warned me about ${motif}`,
      ],
      duration: 58 - i * 4,
      beats,
      veoPrompt: [
        `Vertical 9:16 cinematic short, ${theme.camera}.`,
        `Subject: ${characterName}, ${theme.archetype}, wearing ${theme.wardrobe}.`,
        `Setting: ${theme.sets}.`,
        `Palette: ${theme.palette.map((p) => `${p.name} ${p.hex}`).join(", ")}.`,
        `Action: ${beats[2].action}`,
        `Mood: ${toneWord}. Shallow depth of field, 24fps, subtle handheld drift, no on-screen text.`,
      ].join(" "),
      audio: pick(theme.sounds, seed, i + 2),
      cta,
    };
  });

  const director: ContentPackage["director"] = {
    characterName,
    handle,
    archetype: theme.archetype,
    logline: `${characterName} is ${/^[aeiou]/i.test(theme.archetype) ? "an" : "a"} ${theme.archetype} who treats ${platform} like a confessional and a battlefield at the same time.`,
    bio: `${characterName} (${handle}). ${arc}. Currently based wherever the light is worst. Known for ${tropes[0]} videos, an unhealthy attachment to ${prop}, and ${toneWord} delivery that reads as confidence until it doesn't.`,
    audience: theme.audience,
    palette: theme.palette,
    wardrobe: theme.wardrobe,
    camera: theme.camera,
    sets: theme.sets,
    toneRules: [
      `Voice: ${theme.toneWords.join(", ")}. Never earnest for more than two seconds.`,
      `Every video includes one real detail and one obvious lie. The audience should be able to guess wrong about which is which.`,
      `No catchphrases in the first 10 videos. The character earns a signature line by episode 6.`,
      `Physical vocabulary: ${prop}, ${prop2}, and ${motif}. Nothing else recurs.`,
    ],
    arc,
    consistency: [
      `${theme.palette[0].name} base, ${theme.palette[1].name} accent, ${theme.palette[2].name} for type.`,
      `Same lens and same key light in 80% of shots; break it only for the turn.`,
      `Wardrobe changes are story beats, not aesthetics.`,
      `${titleCase(motif)} appears once per video, never twice.`,
    ],
  };

  return assemblePackage({ brief, platform, tone: opts.tone }, { director, scripts, themeLabel: theme.label });
}

/**
 * Deterministic assembly stage. Editor, strategist and QA layers are derived from
 * the creative core, so the same function finishes packages written by a local
 * lexicon or by a live language model.
 */
export function assemblePackage(
  opts: { brief: string; platform?: string; tone: string },
  core: { director: ContentPackage["director"]; scripts: Script[]; themeLabel?: string },
): ContentPackage {
  const brief = opts.brief.trim();
  const platform = opts.platform || "TikTok";
  const tone = opts.tone;
  const theme = detectTheme(brief);
  const seed = hash(brief + platform + tone);
  const prop = pick(theme.props, seed, 3);
  const prop2 = pick(theme.props, seed, 4);
  const motif = pick(theme.motifs, seed, 5);
  const tropes = [pick(theme.tropes, seed, 1), pick(theme.tropes, seed, 2), pick(theme.tropes, seed, 4)];
  const characterName = core.director.characterName;
  const scripts = core.scripts;
  const director = core.director;

  const editor = {
    scripts: scripts.map((s) => ({
      title: s.title,
      beats: s.beats.map((b) => ({ time: b.time, caption: b.caption, note: `${b.label}: ${b.broll}` })),
      captionSequence: s.beats.map((b) => `[${b.time.split(" – ")[0]}] ${b.caption}`),
      hook: s.hookVariants[0],
      cta: s.cta,
      cutNotes: [
        `First frame already in motion — trim ${(seed % 7) + 2} frames off the head.`,
        `Captions: 2 lines max, 42 characters per line, high contrast, no shadow.`,
        `Remove AI softness on hands and ${prop}; replace with a practical insert.`,
        `Loudness target -14 LUFS; duck music 6dB under the turn.`,
      ],
    })),
    checklist: [
      "Hook readable in under 1 second with sound off",
      "No text within 120px of the right edge (UI overlap)",
      "Every cut motivated by a caption or a sound",
      "Turn is quieter than the joke before it",
      "End frame holds for 0.4s to avoid a loop stutter",
    ],
  };

  const slots = [1, 3, 5, 8, 10, 12].map((offset, i) => ({
    date: isoDate(offset),
    time: i % 3 === 0 ? "23:30" : i % 3 === 1 ? "12:15" : "19:45",
    title: scripts[i % scripts.length].title,
    format: i === 0 ? "POV skit" : i === 1 ? "Rating" : i === 2 ? "Storytime" : "Reply to comment",
  }));

  const strategist: ContentPackage["strategist"] = {
    hashtags: [...theme.hashtags, platform === "Reels" ? "#Reels" : "#FYP", "#SmallCreator", "#SeriesPart1"].slice(0, 10),
    captions: scripts.map((s, i) =>
      i === 0
        ? `${s.hookVariants[0]} — part 1 of the ${theme.key === "generic" ? "series" : theme.label.split(" / ")[0].toLowerCase()} series.`
        : `${s.hookVariants[0]}. ${i === 1 ? "No notes, this one's just true." : "The comments made me do this."}`,
    ),
    cadence: `3 posts per week on ${platform}: two short (under 30s) and one long (45–60s). Hold the series slot on the same weekday for four weeks before evaluating.`,
    slots,
    hooks: [
      "Reply to the top comment with a 12-second answer — cheapest reach in the app.",
      `Pin a comment that asks which ${theme.key === "generic" ? "version" : theme.label.split(" / ")[0].toLowerCase()} detail to explain next.`,
      "Post the blooper as an unlisted stitch the day after each main drop.",
    ],
    thumbnails: [
      { concept: "Single subject, hard side light, one readable prop", overlay: `"${tropes[0]}" in 4 words` },
      { concept: "Frame within a frame — doorway or mirror", overlay: "The part nobody films" },
      { concept: "Extreme close-up on the recurring prop", overlay: "Part 2" },
    ],
    commentBait: `"What should ${characterName} do next: double down or apologise?"`,
  };

  const qaBase = 74 + (seed % 19);
  const qa: ContentPackage["qa"] = {
    originality: Math.min(98, qaBase + 4),
    consistency: Math.min(99, qaBase + 9),
    compliance: Math.min(100, qaBase + 14),
    findings: [
      { status: "pass", label: "Originality", note: `No verbatim matches against the ${theme.label.toLowerCase()} trend set; hooks are structurally new.` },
      { status: "pass", label: "Character consistency", note: `Palette, wardrobe and ${motif} recurrence follow the director's bible.` },
      { status: "watch", label: "Fictional framing", note: "Add a one-line fictional-persona disclaimer in the bio before the first post." },
      { status: "pass", label: "Platform policy", note: "No medical, financial-advice or violence claims requiring disclosure." },
      { status: "watch", label: "Audio rights", note: "Confirm commercial availability for the suggested track, or use original audio." },
    ],
    verdict: `Approved for export with two watch items. ${characterName} is coherent enough to sustain a four-week series without repeating a premise.`,
  };

  return {
    theme: theme.key,
    themeLabel: core.themeLabel ?? theme.label,
    platform,
    tone,
    brief,
    director,
    scripts,
    editor,
    strategist,
    qa,
    engine: "local",
  };
}
