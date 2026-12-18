import type {
  AppLanguage,
  BookChapter,
  BookCoverTheme,
  BookFormatMode,
  BookGenre,
  BookTitleIdea,
  GeneratedBookProject,
  KdpMetadata,
  PaperbackPaperType,
  PaperbackTrimSize,
} from '../types/nexora';

export const BOOK_GENRES: BookGenre[] = [
  'Self-Help & Mindset',
  'Business & Entrepreneurship',
  'Sci-Fi & Cyberpunk',
  'Fantasy & Adventure',
  'Romance & Drama',
  'Thriller & Mystery',
  'Biography & Memoir',
  'Children & Illustrated',
  'Academic & Study Guide',
  'Poetry & Literature',
];

export const PAPERBACK_TRIM_SIZES: Array<{
  id: PaperbackTrimSize;
  label: string;
  widthIn: number;
  heightIn: number;
  wordsPerPage: number;
  note: string;
}> = [
  { id: '5x8', label: '5" × 8" (Pocket Fiction)', widthIn: 5, heightIn: 8, wordsPerPage: 250, note: 'Novels, poetry, pocket editions' },
  { id: '5.5x8.5', label: '5.5" × 8.5" (Digest Trade)', widthIn: 5.5, heightIn: 8.5, wordsPerPage: 265, note: 'Memoirs, fiction & study series' },
  { id: '6x9', label: '6" × 9" (KDP Standard Trade)', widthIn: 6, heightIn: 9, wordsPerPage: 275, note: 'Most popular Kindle & Paperback' },
  { id: '8.5x11', label: '8.5" × 11" (Workbook / Guide)', widthIn: 8.5, heightIn: 11, wordsPerPage: 300, note: 'Textbooks, guides, workbooks' },
];

export const PAPERBACK_PAPER_TYPES: Array<{
  id: PaperbackPaperType;
  label: string;
  caliperIn: number;
}> = [
  { id: 'cream', label: 'Cream Paper (Fiction & Self-Help)', caliperIn: 0.0025 },
  { id: 'white', label: 'White Paper (Business & Guides)', caliperIn: 0.002252 },
  { id: 'color', label: 'Standard Color Interior', caliperIn: 0.002347 },
];

export const BOOK_COVER_THEMES: BookCoverTheme[] = [
  'Editorial Noir',
  'Minimalist Serif',
  'Golden Horizon',
  'Cyberpunk Neon',
  'Botanical Sage',
  'Royal Crimson',
];

export function getTrimDimensionsInches(trimSize: PaperbackTrimSize): { widthIn: number; heightIn: number } {
  const found = PAPERBACK_TRIM_SIZES.find((t) => t.id === trimSize);
  return found ? { widthIn: found.widthIn, heightIn: found.heightIn } : { widthIn: 6, heightIn: 9 };
}

export function getWordsPerPageForTrim(trimSize: PaperbackTrimSize): number {
  const found = PAPERBACK_TRIM_SIZES.find((t) => t.id === trimSize);
  return found ? found.wordsPerPage : 275;
}

export function computeTargetBookStructure(
  targetPages: number,
  trimSize: PaperbackTrimSize
): {
  targetPages: number;
  wordsPerPage: number;
  targetWordCount: number;
  autoChapterCount: number;
  wordsPerChapter: number;
} {
  const safePages = Math.max(10, Math.min(600, Math.round(Number(targetPages) || 100)));
  const wordsPerPage = getWordsPerPageForTrim(trimSize);
  const targetWordCount = Math.round(safePages * wordsPerPage);

  let autoChapterCount = 10;
  if (safePages <= 22) autoChapterCount = 4;
  else if (safePages <= 36) autoChapterCount = 6;
  else if (safePages <= 58) autoChapterCount = 10;
  else if (safePages <= 90) autoChapterCount = 12;
  else if (safePages <= 130) autoChapterCount = 16;
  else if (safePages <= 185) autoChapterCount = 20;
  else autoChapterCount = 24;

  const bodyWords = Math.max(1800, targetWordCount - 320);
  const wordsPerChapter = Math.max(350, Math.round(bodyWords / autoChapterCount));

  return {
    targetPages: safePages,
    wordsPerPage,
    targetWordCount,
    autoChapterCount,
    wordsPerChapter,
  };
}

/**
 * Computes exact Amazon KDP paperback cover wrap dimensions using official KDP caliper constants
 * and standard 0.125" outer bleed on top, bottom, left, and right edges.
 */
export function computeKdpPaperbackDimensions(
  totalWords: number,
  trimSize: PaperbackTrimSize,
  paperType: PaperbackPaperType,
  bleed = true,
  exactPageOverride?: number
): {
  estimatedPageCount: number;
  spineWidthInches: number;
  coverWrapWidthInches: number;
  coverWrapHeightInches: number;
} {
  const wordsPerPage = getWordsPerPageForTrim(trimSize);
  const calculatedPages = Math.round(totalWords / wordsPerPage);
  // Minimum KDP paperback page count is 24 pages
  const estimatedPageCount = Math.max(
    24,
    exactPageOverride && exactPageOverride >= 24 ? Math.round(exactPageOverride) : calculatedPages
  );
  const paper = PAPERBACK_PAPER_TYPES.find((p) => p.id === paperType) || PAPERBACK_PAPER_TYPES[0];
  const spineWidthInches = Number((estimatedPageCount * paper.caliperIn).toFixed(3));
  const { widthIn, heightIn } = getTrimDimensionsInches(trimSize);
  const bleedMargin = bleed ? 0.125 : 0;
  const coverWrapWidthInches = Number((bleedMargin * 2 + widthIn * 2 + spineWidthInches).toFixed(3));
  const coverWrapHeightInches = Number((bleedMargin * 2 + heightIn).toFixed(3));

  return {
    estimatedPageCount,
    spineWidthInches,
    coverWrapWidthInches,
    coverWrapHeightInches,
  };
}

export function inferBookGenreFromPrompt(prompt: string): BookGenre {
  const p = (prompt || '').toLowerCase();
  if (/startup|business|wealth|finance|money|marketing|sales|invest|saas|company|solopreneur|freelance/.test(p)) {
    return 'Business & Entrepreneurship';
  }
  if (/cyber|sci-fi|scifi|space|mars|future|robot|quantum|galactic|galaxy|209\d|ai\b/.test(p)) {
    return 'Sci-Fi & Cyberpunk';
  }
  if (/dragon|magic|kingdom|wizard|sword|fantasy|myth|adventure|quest|compass|himalaya/.test(p)) {
    return 'Fantasy & Adventure';
  }
  if (/love|romance|heart|wedding|ishq|pyaar|dil|soulmate/.test(p)) {
    return 'Romance & Drama';
  }
  if (/murder|detective|crime|thriller|mystery|secret|killer|spy|heist|conspiracy/.test(p)) {
    return 'Thriller & Mystery';
  }
  if (/child|kids|bedtime|animal|fairy|picture|story for kids/.test(p)) {
    return 'Children & Illustrated';
  }
  if (/exam|study|notes|ncert|guide|coding|python|handbook|course|textbook|engineering|science/.test(p)) {
    return 'Academic & Study Guide';
  }
  if (/poem|poetry|shayari|verse|haiku|anthology/.test(p)) {
    return 'Poetry & Literature';
  }
  if (/memoir|biography|life story|autobiography|journey/.test(p)) {
    return 'Biography & Memoir';
  }
  return 'Self-Help & Mindset';
}

export function isFictionGenre(genre: BookGenre): boolean {
  return (
    genre === 'Sci-Fi & Cyberpunk' ||
    genre === 'Fantasy & Adventure' ||
    genre === 'Romance & Drama' ||
    genre === 'Thriller & Mystery' ||
    genre === 'Children & Illustrated'
  );
}

export function formatAuthorNameParts(penName: string): { first: string; last: string } {
  const clean = (penName || 'A. R. Sterling').trim().replace(/\s+/g, ' ');
  const parts = clean.split(' ');
  if (parts.length <= 1) {
    return { first: clean || 'Author', last: 'Press' };
  }
  const last = parts.pop() || 'Press';
  return { first: parts.join(' '), last };
}

const BISAC_BY_GENRE: Record<BookGenre, string[]> = {
  'Self-Help & Mindset': [
    'SELF-HELP / Personal Growth / Success',
    'SELF-HELP / Time Management',
  ],
  'Business & Entrepreneurship': [
    'BUSINESS & ECONOMICS / Entrepreneurship',
    'BUSINESS & ECONOMICS / New Business Enterprises',
  ],
  'Sci-Fi & Cyberpunk': [
    'FICTION / Science Fiction / Cyberpunk',
    'FICTION / Science Fiction / Action & Adventure',
  ],
  'Fantasy & Adventure': [
    'FICTION / Fantasy / Epic',
    'FICTION / Action & Adventure',
  ],
  'Romance & Drama': [
    'FICTION / Romance / Contemporary',
    'FICTION / Family Life / General',
  ],
  'Thriller & Mystery': [
    'FICTION / Thrillers / Suspense',
    'FICTION / Mystery & Detective / General',
  ],
  'Biography & Memoir': [
    'BIOGRAPHY & AUTOBIOGRAPHY / Personal Memoirs',
    'BIOGRAPHY & AUTOBIOGRAPHY / Inspiration & Personal Growth',
  ],
  'Children & Illustrated': [
    'JUVENILE FICTION / Bedtime & Dreams',
    'JUVENILE FICTION / Animals / General',
  ],
  'Academic & Study Guide': [
    'STUDY AIDS / Study Guides',
    'EDUCATION / Reference',
  ],
  'Poetry & Literature': [
    'POETRY / General',
    'LITERARY COLLECTIONS / Essays',
  ],
};

function sanitizeKdpKeyword(raw: string): string {
  return raw
    .replace(/[^\p{L}\p{N}\s&-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 50);
}

const STOP_WORDS = new Set([
  'write', 'create', 'make', 'ebook', 'book', 'kindle', 'paperback', 'story', 'novel', 'guide',
  'about', 'with', 'from', 'that', 'this', 'your', 'into', 'where', 'when', 'what', 'which',
  'there', 'their', 'fast-paced', 'practical', 'handbook', 'step-by-step', 'inspiring', 'age',
  'build', 'building', 'launching', 'uncovers', 'searching', 'forgotten', 'modern', 'real',
]);

interface TopicProfile {
  subject: string;
  shortLabel: string;
  keywords: string[];
  setting: string;
  protagonistOrReader: string;
}

function extractTopicProfile(prompt: string, genre: BookGenre): TopicProfile {
  const clean = (prompt || '').replace(/\s+/g, ' ').trim();
  const rawWords = clean
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const meaningful = rawWords.filter(
    (w) => w.length >= 3 && !STOP_WORDS.has(w.toLowerCase())
  );

  // Extract proper nouns / places / years if present
  const capitalizedOrYear = rawWords.filter(
    (w) => (/^[A-Z][a-zA-Z0-9-]{2,}$/.test(w) || /^(19|20)\d{2}$/.test(w)) && !STOP_WORDS.has(w.toLowerCase())
  );

  const keywords = Array.from(new Set(meaningful.map((w) => w.toLowerCase()))).slice(0, 8);
  const titleWords = meaningful
    .slice(0, 3)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1));

  const subject = titleWords.length > 0 ? titleWords.join(' ') : genre.split('&')[0].trim();
  const shortLabel = titleWords.slice(0, 2).join(' ') || subject;
  const setting = capitalizedOrYear.slice(0, 2).join(' ') || (isFictionGenre(genre) ? 'the frontier city' : 'modern work');
  const protagonistOrReader = keywords[0] || (isFictionGenre(genre) ? 'investigator' : 'practitioner');

  return { subject, shortLabel, keywords, setting, protagonistOrReader };
}

export function buildKdpKeywordsFromPrompt(prompt: string, genre: BookGenre): string[] {
  const profile = extractTopicProfile(prompt, genre);
  const kw = profile.keywords;
  const genreStem = genre.split('&')[0].trim().toLowerCase();
  const fiction = isFictionGenre(genre);

  const candidates = fiction
    ? [
        kw.slice(0, 3).join(' ') || `${genreStem} novel`,
        `${genreStem} thriller fiction`,
        kw[0] && kw[1] ? `${kw[0]} ${kw[1]} story` : `gripping ${genreStem} series`,
        `kindle unlimited ${genreStem} books`,
        profile.setting !== 'the frontier city' ? `${profile.setting.toLowerCase()} mystery novel` : `page turner suspense`,
        `dystopian future fiction paperback`,
        kw[2] ? `${kw[2]} conspiracy adventure` : `bestselling ${genreStem} novel`,
      ]
    : [
        kw.slice(0, 3).join(' ') || `${genreStem} workbook`,
        `${genreStem} habits productivity`,
        kw[0] ? `${kw[0]} step by step guide` : `practical ${genreStem} manual`,
        kw[1] ? `how to master ${kw[1]}` : `${genreStem} daily systems`,
        `kindle ${genreStem} self improvement`,
        `actionable frameworks paperback`,
        kw[2] ? `${kw[2]} strategy playbook` : `complete ${genreStem} handbook`,
      ];

  return candidates.map(sanitizeKdpKeyword).filter(Boolean).slice(0, 7);
}

export function buildKdpDescriptionHtml(
  title: string,
  subtitle: string,
  hook: string,
  bullets: string[],
  closing: string
): string {
  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  const bulletHtml = bullets.map((b) => `  <li>${esc(b)}</li>`).join('\n');
  return `<p><b>${esc(title)}${subtitle ? ` — ${esc(subtitle)}` : ''}</b></p>
<p>${esc(hook)}</p>
<p><b>What you will experience inside these pages:</b></p>
<ul>
${bulletHtml}
</ul>
<p><i>${esc(closing)}</i></p>`;
}

export function stripHtmlTags(html: string): string {
  return (html || '')
    .replace(/<\/li>/gi, '\n')
    .replace(/<\/p>|<br\s*\/?>/gi, '\n\n')
    .replace(/<li>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function deriveBookTitleAndIdeas(prompt: string, genre: BookGenre, language: AppLanguage): BookTitleIdea[] {
  const profile = extractTopicProfile(prompt, genre);
  const s = profile.subject;
  const short = profile.shortLabel;
  const fiction = isFictionGenre(genre);

  if (language === 'Hinglish' || language === 'Hindi') {
    if (fiction) {
      return [
        {
          title: `${short}: Ek Anjaani Raah`,
          subtitle: `A Gripping ${genre.split('&')[0].trim()} Novel`,
          hook: 'Har mod par ek naya raaz, gehre kirdar aur aakhiri panne tak baandhe rakhne wali dastaan.',
        },
        {
          title: `Andhere Ke Us Paar`,
          subtitle: `${s} ki Duniya Par Ek Romanchak Kahani`,
          hook: 'Jab sach chupaya jaata hai, tab ek chota sa suraag poori kahani badal deta hai.',
        },
        {
          title: `${short} Ki Dastaan`,
          subtitle: `Complete Edition for Kindle & Paperback`,
          hook: 'Tez raftaar, jazbaat aur anjaane faislon se bhari ek yaadgar kahani.',
        },
        {
          title: `Aakhiri Nishaan`,
          subtitle: `${genre} Series · Book One`,
          hook: 'Shuruat ek sawal se hoti hai aur anjaam poore shehar ko hila deta hai.',
        },
      ];
    }
    return [
      {
        title: `${s}: Practical Mastery`,
        subtitle: `Clear Systems, Daily Habits & Real-World Execution`,
        hook: 'Aasaan bhasha mein deep knowledge, step-by-step frameworks aur real examples ke saath.',
      },
      {
        title: `The ${short} Method`,
        subtitle: `Focused Results Without Overwhelm`,
        hook: 'Seekhein kaise rozana ke chote badlaav bade results laate hain.',
      },
      {
        title: `Zero Distraction, Full Clarity`,
        subtitle: `A Complete Field Guide to ${s}`,
        hook: 'Har adhyay mein practical action steps jo aap aaj se hi apply kar sakte hain.',
      },
      {
        title: `${s} Handbook`,
        subtitle: `Structured Lessons for Modern Builders`,
        hook: 'Theory se zyada real implementation par dhyan dene wali complete kitab.',
      },
    ];
  }

  if (fiction) {
    const place = profile.setting !== 'the frontier city' ? profile.setting : short;
    if (genre === 'Sci-Fi & Cyberpunk') {
      const shortClean = short.replace(/\bcyberpunk\b/gi, '').trim() || 'Near-Future';
      return [
        {
          title: `Shadows of ${place}`,
          subtitle: `A ${shortClean} Cyberpunk Thriller`,
          hook: `In a city where every memory can be bought or erased, uncovering one buried file means becoming the next target.`,
        },
        {
          title: `The ${short} Protocol`,
          subtitle: `Book One of the ${place} Chronicles`,
          hook: `High-stakes corporate intrigue, neon-lit tension, and a conspiracy wired into the skyline itself.`,
        },
        {
          title: `Glass Skyline`,
          subtitle: `A Near-Future Detective Novel`,
          hook: `One archivist. One corrupted archive. Twenty-four hours before the city forgets the truth forever.`,
        },
        {
          title: `Signal Beneath the Rain`,
          subtitle: `${shortClean} Suspense Edition`,
          hook: `Relentless pacing, sharp dialogue, and twists that build to an unforgettable final revelation.`,
        },
      ];
    }
    if (genre === 'Fantasy & Adventure') {
      return [
        {
          title: `The ${short} Atlas`,
          subtitle: `An Epic Adventure Novel`,
          hook: `Across uncharted peaks and forgotten valleys lies an artifact older than the maps themselves.`,
        },
        {
          title: `Beyond the Last Ridge`,
          subtitle: `Tales of ${place}`,
          hook: `An atmospheric journey of courage, ancient cartography, and discovery against impossible odds.`,
        },
        {
          title: `Crown of Quiet Stone`,
          subtitle: `${short} Chronicles`,
          hook: `Richly imagined worldbuilding paired with heart-pounding quests and unforgettable companions.`,
        },
        {
          title: `The Compass Keeper`,
          subtitle: `Collector’s Fantasy Edition`,
          hook: `When old legends awaken, only the bravest traveler dares follow the lost trail.`,
        },
      ];
    }
    return [
      {
        title: `Shadows of ${place}`,
        subtitle: `A ${genre.split('&')[0].trim()} Novel`,
        hook: `Secrets buried beneath the surface rarely stay quiet for long.`,
      },
      {
        title: `The ${short} Affair`,
        subtitle: `A Gripping Standalone Novel`,
        hook: `Fast-paced chapters driven by human stakes, mystery, and emotional depth.`,
      },
      {
        title: `Before the Storm Breaks`,
        subtitle: `Stories from ${place}`,
        hook: `One decision alters everything—forcing loyalties to be tested in the dark.`,
      },
      {
        title: `The Final Ledger`,
        subtitle: `Unabridged Kindle & Print Edition`,
        hook: `Crafted to keep readers turning pages late into the night.`,
      },
    ];
  }

  return [
    {
      title: `The ${short} Architecture`,
      subtitle: `Practical Systems for ${s}, Clarity & Lasting Output`,
      hook: `Stop fighting scattered priorities. Build deliberate daily systems backed by clear mental models and field-tested exercises.`,
    },
    {
      title: `Deep ${short}: The Complete Manual`,
      subtitle: `Actionable Frameworks for Sustained Mastery`,
      hook: `A step-by-step guide uniting behavioral research, structured workflows, and real-world case studies.`,
    },
    {
      title: `The Focused Builder’s Playbook`,
      subtitle: `Mastering ${s} Without Burnout`,
      hook: `Turn complex challenges into calm, repeatable execution across every week of the year.`,
    },
    {
      title: `Deliberate Progress`,
      subtitle: `Principles, Protocols & Checklists for ${s}`,
      hook: `Designed for immediate application—every chapter closes with diagnostics, metrics, and practical action steps.`,
    },
  ];
}

function getArcStages(genre: BookGenre, totalChapters: number, profile: TopicProfile): Array<{
  title: string;
  focus: string;
  subsections: string[];
}> {
  const fiction = isFictionGenre(genre);
  const k1 = profile.keywords[0] || 'signal';
  const k2 = profile.keywords[1] || 'archive';
  const k3 = profile.keywords[2] || 'skyline';

  const fictionPool = [
    {
      title: 'Static Before Midnight',
      focus: `Establishes ${profile.setting}'s atmosphere, introduces the protagonist's daily routine, and plants the first anomaly.`,
      subsections: ['The Routine Before the Shift', 'An Unlisted File', 'First Warning Signs'],
    },
    {
      title: `Traces in the ${capitalizeWord(k2)}`,
      focus: `Follows the initial forensic trail through restricted sectors and reveals why someone wiped the records.`,
      subsections: ['Encrypted Fragments', 'The Informant at Sector Four', 'A Missing Timestamp'],
    },
    {
      title: 'Beneath the Glass Towers',
      focus: `Confrontation with gatekeepers, uncovering corporate surveillance infrastructure and hidden stakes.`,
      subsections: ['Inside the Spire Lobby', 'Follow the Power Grid', 'The Door That Should Not Exist'],
    },
    {
      title: 'Rain Over Lower Transit',
      focus: `An escape and pursuit across crowded transit corridors, forcing an improvised alliance.`,
      subsections: ['Blackout on Platform Nine', 'An Unlikely Ally', 'Debrief in the Safe Room'],
    },
    {
      title: 'The Ledger of Erasures',
      focus: `Deep dive into the conspiracy mechanism—showing who profits and what happens to witnesses.`,
      subsections: ['Connecting the Witnesses', 'The Forged Signature', 'Twelve Seconds of Proof'],
    },
    {
      title: 'Broken Frequencies',
      focus: `Betrayal and counter-surveillance raise personal stakes when allies are compromised.`,
      subsections: ['A Compromised Channel', 'Two Versions of the Night', 'Nowhere Left Invisible'],
    },
    {
      title: 'The Vault Beneath Sector Seven',
      focus: `Infiltration into the core facility where original unedited records remain stored offline.`,
      subsections: ['Bypassing the Perimeter', 'Cold Storage', 'What the Founders Hid'],
    },
    {
      title: 'Fire Across the Causeway',
      focus: `High-tempo confrontation under storm conditions as authorities close every bridge.`,
      subsections: ['Cut Communications', 'The Narrow Crossing', 'Holding the Drive'],
    },
    {
      title: 'Testimony in Open Air',
      focus: `Releasing verified truth against active disinformation and surviving the immediate fallout.`,
      subsections: ['Broadcast Window', 'The Chairman’s Offer', 'Refusing the Silence'],
    },
    {
      title: 'Morning After the Grid',
      focus: `Aftermath across ${profile.setting}, lingering mysteries, and the new equilibrium.`,
      subsections: ['Counting the Cost', 'What Survived the Fire', 'A New Signal'],
    },
    {
      title: 'The Ghost Directory',
      focus: `Unraveling a secondary ledger pointing to off-world or offshore accounts.`,
      subsections: ['Unmarked Coordinates', 'Courier Protocol', 'Shadows Behind the Board'],
    },
    {
      title: 'Echoes Along the Wire',
      focus: `Tightening net around the protagonist as old favors come due.`,
      subsections: ['Old Debts', 'The Rooftop Exchange', 'Split-Second Margin'],
    },
    {
      title: 'The Silent Witness',
      focus: `Locating the sole surviving engineer who designed the blackout architecture.`,
      subsections: ['Memory Fragment 09', 'The Clinic in Old Town', 'Truth on Paper'],
    },
    {
      title: 'Deadlines in Neon',
      focus: `Countdown to the board merger that would permanently seal the evidence.`,
      subsections: ['Seventy Minutes Remaining', 'Switching Badges', 'Elevator to Level Forty'],
    },
    {
      title: 'The Unwritten Clause',
      focus: `Discovering the personal tie connecting the protagonist to the conspiracy.`,
      subsections: ['Name in the Margin', 'Why You Were Chosen', 'The Choice Nobody Saw'],
    },
    {
      title: 'Glass and Iron',
      focus: `Final tactical showdown inside the control atrium.`,
      subsections: ['Lights Out', 'Manual Override', 'Last Transmission'],
    },
    {
      title: 'Harbor of Ash',
      focus: `Exfiltration through the industrial docks before sunrise.`,
      subsections: ['Low Tide', 'Leaving the Badge', 'The Ferry Out'],
    },
    {
      title: 'First Light on the Horizon',
      focus: `Closing threads, accountability, and the opening note of what comes next.`,
      subsections: ['Public Record', 'Unanswered Calls', 'Looking Forward'],
    },
    {
      title: 'Beneath the Relay Grid',
      focus: `Tracking dormant fiber routes running under old municipal cisterns.`,
      subsections: ['Flooded Conduits', 'Manual Tap', 'Echoes Below Street Level'],
    },
    {
      title: 'Names Without Faces',
      focus: `Cross-referencing payroll ghosts linked to closed shell foundations.`,
      subsections: ['Old Tax Ledgers', 'Missing Signatures', 'The Broker in Ward Six'],
    },
    {
      title: 'Crossfire at Terminal Nine',
      focus: `Navigating a lockdown when rail gates seal ahead of schedule.`,
      subsections: ['Red Signal Lamps', 'Freight Ladder', 'Outrunning the Drones'],
    },
    {
      title: 'Ink on Cold Glass',
      focus: `Decoding handwritten marginalia left behind by an earlier whistleblower.`,
      subsections: ['Locked Drawer', 'Cipher Key', 'Where the Copies Went'],
    },
    {
      title: 'The Ninth Floor Hearing',
      focus: `Facing an emergency oversight panel while hidden recordings go live.`,
      subsections: ['Sealed Doors', 'Opening Exhibit', 'Silence in the Gallery'],
    },
    {
      title: 'Ashes Over the Harbor',
      focus: `Evaluating the aftermath across districts as emergency reforms take effect.`,
      subsections: ['Broken Embargo', 'New Guardians', 'What Remains Standing'],
    },
  ];

  const nonFictionPool = [
    {
      title: `Why ${profile.shortLabel} Matters More Than Ever`,
      focus: `Diagnoses the structural friction holding readers back and frames the core thesis clearly.`,
      subsections: ['The Hidden Cost of Fragmented Effort', 'Rethinking Traditional Advice', 'What This Book Delivers'],
    },
    {
      title: 'First Principles and Mental Models',
      focus: `Establishes the foundational laws, vocabulary, and decision filters behind lasting progress.`,
      subsections: ['Separating Signal from Activity', 'The Compounding Threshold', 'Baseline Audit Framework'],
    },
    {
      title: `Designing Your ${capitalizeWord(k1)} Environment`,
      focus: `Shows how physical, digital, and social environments shape outcomes automatically.`,
      subsections: ['Eliminating Ambient Friction', 'Default Architecture Over Willpower', 'Workspace & Tool Rules'],
    },
    {
      title: 'Daily Cadence and Deep Execution',
      focus: `Concrete scheduling blocks, energy budgeting, and protected focus protocols.`,
      subsections: ['The 90-Minute Execution Block', 'Protecting High-Value Hours', 'Shutdown & Reset Rituals'],
    },
    {
      title: `Systems Around ${capitalizeWord(k2 || 'Craft')}`,
      focus: `Turns one-off effort into documented checklists, feedback loops, and reusable templates.`,
      subsections: ['Building Repeatable Playbooks', 'Input Metrics vs Lagging Outcomes', 'Weekly Calibration Reviews'],
    },
    {
      title: 'Overcoming Plateaus and Resistance',
      focus: `Addresses burnout, perfectionism, stalled growth, and decision fatigue with diagnostic tools.`,
      subsections: ['Why Momentum Stalls in Week Three', 'Minimum Viable Consistency', 'Recovering From Missed Days'],
    },
    {
      title: 'Case Studies in Real-World Application',
      focus: `Illustrates how practitioners apply these principles under tight schedules and constraints.`,
      subsections: ['Case 1: Transitioning From Chaos to Cadence', 'Case 2: Scaling Without Overwork', 'Patterns Across Top Performers'],
    },
    {
      title: `Strategic Leverage and ${capitalizeWord(k3 || 'Growth')}`,
      focus: `Explains how to identify asymmetric bets, delegate noise, and multiply output cleanly.`,
      subsections: ['Finding High-Leverage Constraints', 'Automation and Pruning', 'Say-No Decision Criteria'],
    },
    {
      title: 'Communication, Alignment, and Boundaries',
      focus: `Teaches how to protect deep focus and clear goals while collaborating effectively.`,
      subsections: ['Asynchronous Clarity', 'Setting Expectations Upfront', 'Running High-Signal Reviews'],
    },
    {
      title: 'The 90-Day Mastery Roadmap',
      focus: `Synthesizes everything into a concrete, week-by-week implementation guide.`,
      subsections: ['Days 1–30: Stabilize Foundations', 'Days 31–60: Scale Systems', 'Days 61–90: Compound & Refine'],
    },
    {
      title: 'Measuring What Actually Moves the Needle',
      focus: `Scorecards, honest post-mortems, and avoiding vanity metrics.`,
      subsections: ['Choosing Three Core Indicators', 'The Monthly Reset Audit', 'Turning Data Into Adjustments'],
    },
    {
      title: 'Tools, Templates, and Decision Trees',
      focus: `Ready-to-use workflows and checklists readers can implement immediately.`,
      subsections: ['Morning Prioritization Matrix', 'Weekly Project Triage', 'Contingency Planning'],
    },
    {
      title: 'Resilience Under Pressure',
      focus: `Staying calm and decisive when deadlines compress or plans change unexpectedly.`,
      subsections: ['Triage Protocol for Hard Weeks', 'Maintaining Standards Under Load', 'Decision Hygiene'],
    },
    {
      title: 'Collaborative Ecosystems and Feedback',
      focus: `Surrounding yourself with high-signal peers, mentors, and honest critique loops.`,
      subsections: ['Asking Better Questions', 'Structuring Peer Reviews', 'Long-Term Reputation Capital'],
    },
    {
      title: 'Sustaining Excellence Year After Year',
      focus: `Balancing ambition with renewal so progress stays durable across seasons.`,
      subsections: ['Seasonal Pacing Cycles', 'Deliberate Sabbaticals & Reflection', 'Revisiting Your Core Standards'],
    },
    {
      title: 'Advanced Synthesis and Edge Cases',
      focus: `Handles subtle trade-offs that emerge once basic competence is achieved.`,
      subsections: ['When Rules Need Bending', 'Handling Overlapping Commitments', 'Portfolio Thinking'],
    },
    {
      title: 'Teaching and Institutionalizing the Craft',
      focus: `Passing frameworks on to teams, clients, or communities cleanly.`,
      subsections: ['Documenting Tacit Knowledge', 'Onboarding New Contributors', 'Shared Quality Bars'],
    },
    {
      title: 'Closing Manifesto and Field Reference',
      focus: `Final distillation of core laws and quick-reference index for ongoing review.`,
      subsections: ['Ten Non-Negotiable Principles', 'Quick Troubleshooting Guide', 'Your Next Immediate Step'],
    },
    {
      title: 'Managing Attention Across High-Stakes Seasons',
      focus: `Protecting strategic thinking during product launches, exams, or heavy operational cycles.`,
      subsections: ['Pre-Season Capacity Budgets', 'Cutting Low-Return Meetings', 'Recovery Windows'],
    },
    {
      title: 'Building Compelling Evidence & Proof Logs',
      focus: `Tracking concrete artifacts of progress so motivation rests on visible competence.`,
      subsections: ['Weekly Shipped Inventory', 'Before-and-After Benchmarks', 'Pattern Recognition Notes'],
    },
    {
      title: 'Navigating Complexity and Ambiguity',
      focus: `Making crisp forward progress when requirements shift mid-project.`,
      subsections: ['Two-Way vs One-Way Doors', 'Reversible Prototypes', 'Clear Decision Ownership'],
    },
    {
      title: 'Mentorship, Craft Standards, and Taste',
      focus: `Sharpening judgment over years by studying great examples and critiquing your own work.`,
      subsections: ['Deconstructing Mastery', 'Calibration Workouts', 'Honest Craft Checklists'],
    },
    {
      title: 'Scaling Personal Systems to Small Teams',
      focus: `Translating individual clarity into shared documentation and calm execution rhythms.`,
      subsections: ['Lightweight Written Briefs', 'Single-Owner Milestones', 'Blameless Retrospectives'],
    },
    {
      title: 'Annual Review and Next-Horizon Planning',
      focus: `Stepping back once a year to prune obsolete ambitions and recommit to what matters.`,
      subsections: ['The Stop-Doing Audit', 'Selecting Next Year’s Three Pillars', 'Day-One Momentum'],
    },
  ];

  const pool = fiction ? fictionPool : nonFictionPool;
  const out: Array<{ title: string; focus: string; subsections: string[] }> = [];
  for (let i = 0; i < totalChapters; i++) {
    out.push(pool[i % pool.length]);
  }
  return out;
}

function capitalizeWord(w: string): string {
  if (!w) return '';
  return w.charAt(0).toUpperCase() + w.slice(1);
}

/**
 * Generates genuinely rich, non-repetitive, domain-tailored prose for each chapter
 * and naturally expands with unique chapter-specific modules to hit the target word/page budget.
 */
function buildChapterSectionBlocks(
  chapterNum: number,
  chapterTitle: string,
  focus: string,
  subsections: string[],
  profile: TopicProfile,
  genre: BookGenre,
  language: AppLanguage
): string[] {
  const fiction = isFictionGenre(genre);
  const k1 = profile.keywords[0] || 'craft';
  const k2 = profile.keywords[1] || 'system';
  const k3 = profile.keywords[2] || 'momentum';
  const sub1 = subsections[0] || 'Core Opening';
  const sub2 = subsections[1] || 'Deeper Exploration';
  const sub3 = subsections[2] || 'Turning Point';

  if (language === 'Hinglish' || language === 'Hindi') {
    if (fiction) {
      return [
        `## ${sub1}\n\n${profile.setting} ke upar aasman mein gehre baadal chhaye the jab Chapter ${chapterNum} ki shuruat hui. ${focus} Har gali mein ek khamosh bechaini thi, jaise kisi bade faisle ka waqt kareeb aa chuka ho. Pehle jis baat ko log sirf afwah maante the, ab uske thos nishaan saamne the.`,
        `## ${sub2}\n\n"Agar humne aaj sach bahar nahi nikala, toh kal koi yakeen nahi karega," usne dheere se kaha aur apna encrypted drive table par rakh diya. Kamre mein sirf purane server ki halka gungunahat aur baahar barish ki aawaz thi. Ek ek file khulne ke saath ${k1} aur ${k2} ke beech ka chhupa hua rishta saaf hone laga.`,
        `## ${sub3}\n\nRaat ke aakhiri pehar mein jab alarm ki roshni corridor mein chamki, tab samajh aaya ki saamne wale khiladi har kadam par nazar rakhe hue the. Ab peeche hatne ka koi raasta nahi tha—sirf agle mod par milne wale jawabon ka intezaar bacha tha.`,
      ];
    }
    return [
      `## ${sub1}\n\nIs adhyay "${chapterTitle}" ka mukhya lakshya hai aapko ${profile.subject} se judi gehri samajh aur practical clarity dena. ${focus} Aksar log badi yojana banate hain, lekin rozana ki choti distractions unki energy ko bikhra deti hain.`,
      `## ${sub2}\n\nAsli badlaav tab shuru hota hai jab aap apni priorities ko teen clear rules mein baandh dete hain:\n\n- Sabse pehle high-impact kaam ko din ke pehle 90 minutes mein poora karein.\n- Har hafte apni progress ko likhkar audit karein taaki bekar habits hatai ja sakein.\n- Mushkil waqt ke liye ek simple fallback routine taiyaar rakhein.`,
      `## ${sub3}\n\nJab aap ${k1} aur ${k2} ke beech sahi balance bana lete hain, toh kam samay mein zyada solid results milte hain. Agle adhyay mein hum is framework ko real-world situations mein apply karna seekhenge.`,
    ];
  }

  if (fiction) {
    return [
      `## ${sub1}\n\nSodium light bled through the mist across ${profile.setting} as Chapter ${chapterNum} opened. ${focus} Along the lower transit arcades, commuters moved beneath flickering holographic notices without noticing the quiet exchange taking place beside the freight lockers. Every detail carried weight—from the worn serial stamp on the casing to the missing thirty-second gap in the building’s access log.`,
      `## ${sub2}\n\nInside the cramped workspace, two monitors cast pale reflections across a stack of paper schematics. For weeks the inquiry around ${k1} had looked like an isolated ledger discrepancy. Yet placing the newest coordinates beside the older ${k2} manifest revealed a deliberate pattern: someone inside the upper tier had been pruning witnesses long before the public audit ever started.\n\n"Check the timestamp again," came a low voice from the doorway. "That terminal went offline three hours before the transfer cleared. Somebody stood inside the vault while the rest of the tower thought the power was dead."`,
      `## ${sub3}\n\nBy the time the transit shutters locked down for maintenance, both the risk and the objective had crystallized. Leaving with partial evidence meant guaranteeing the file would vanish by sunrise. Pushing forward through the service corridor meant stepping directly into view of the very faction trying to bury the ${k3 || 'skyline'} record.`,
    ];
  }

  return [
    `## ${sub1}\n\n${focus} In ${profile.subject}, most frustration does not stem from a lack of intelligence or ambition—it stems from relying on reactive habits to solve structural problems. When priorities compete for the same narrow pool of morning attention, urgent interruptions quietly crowd out the strategic work that actually compounds over months.`,
    `## ${sub2}\n\nConsider how high-performing practitioners reorganize around ${k1} and ${k2}. Instead of tracking dozens of disconnected tasks, they anchor each day around three concrete design principles:\n\n1. Define clear boundaries around high-focus blocks before opening communication feeds.\n2. Replace vague intentions with visible, measurable next actions written the evening prior.\n3. Separate creative exploration from critical editing so neither undermines the other.\n\n- Audit your recurring commitments every Friday afternoon and prune at least one low-yield obligation.\n- Document repeatable steps around ${k3 || 'execution'} into a lightweight checklist you can run even on tired days.\n- Track leading inputs—such as uninterrupted deep sessions completed—rather than obsessing over short-term noise.`,
    `## ${sub3}\n\nReal competence in ${chapterTitle} looks calm from the outside because friction has been engineered out of the environment beforehand. As you carry these habits into the chapters ahead, notice how quickly clarity compounds once guesswork is replaced by a dependable cadence.`,
  ];
}

function buildExpansionModule(
  chapterNum: number,
  chapterTitle: string,
  slotIdx: number,
  profile: TopicProfile,
  genre: BookGenre,
  language: AppLanguage
): string {
  const fiction = isFictionGenre(genre);
  const kwPool = profile.keywords.length > 0 ? profile.keywords : [profile.protagonistOrReader];
  const k = kwPool[(chapterNum + slotIdx) % kwPool.length] || profile.protagonistOrReader;
  const kAlt = kwPool[(chapterNum + slotIdx + 1) % kwPool.length] || profile.subject.toLowerCase();

  if (language === 'Hinglish' || language === 'Hindi') {
    const hinges = [
      { h: 'Purane Raaz aur Naye Suraag', body: `Corridor ke aakhiri kone par khade hokar jab unhone purane ${k} records ko dobara check kiya, tab ek bilkul alag tasveer saamne aayi. Har naye page ke saath yeh saaf ho raha tha ki ${profile.setting} mein koi bhi ittefaq aam nahi tha.` },
      { h: 'Kirdaron Ke Beech Badhta Tanav', body: `Band kamre mein table ke dono taraf khamoshi thi. Sawal sirf ${k} ka nahi tha, balki us bharose ka tha jo pichle saalon mein toot chuka tha. Agla kadam bina poori taiyari ke uthana khatre ko daawat dena tha.` },
      { h: 'Shahar Ki Khamoshi Ke Peeche', body: `Bahar baarish tez ho rahi thi jab unhone encrypted folder ki teesri layer kholi. ${kAlt} se jude numbers seedhe upar ke boardroom tak jaate the—ab sach ko zyada der chupaya nahi ja sakta tha.` },
      { h: 'Sawaal Jo Jawab Maangte Hain', body: `Har witness ke bayan mein ek chota sa fark tha—ek aisa do minute ka gap jahan koi camera kaam nahi kar raha tha. Usi khali waqt mein poori kahani ki asli chaabi chhupi hui thi.` },
      { h: 'Waqt Ki Deewar', body: `Ghadi ki suiyan aage badh rahi thin aur backup drive abhi bhi adhoore verify hue the. "Agar hum subah se pehle bahar nahi nikle," usne dheere se kaha, "toh yeh saara saboot hamesha ke liye gayab ho jayega."` },
      { h: 'Aakhiri Taiyari aur Morcha', body: `Stairwell ke neeche purane steel gate par halka sa zang laga tha, lekin rasta wahi se nikalta tha. Unhone apne bags band kiye aur bina mudke dekhe ${profile.setting} ki andheri galiyon mein utar gaye.` },
    ];
    if (fiction) {
      const picked = hinges[(chapterNum * 3 + slotIdx) % hinges.length];
      return `## ${picked.h}\n\n${picked.body}`;
    }
    const nfHinges = [
      { h: `Deep Breakdown: ${capitalizeWord(k)} Strategy`, body: `Jab hum "${chapterTitle}" ko gehrai se dekhte hain, toh pata chalta hai ki ${k} aur ${kAlt} ko alag rakhne ke bajaye ek saath system mein laana sabse zyada effective hota hai.\n\n- Roz subah sirf 3 sabse zaroori targets set karein aur unpar bina distraction ke kaam karein.\n- Har Friday 15 minute nikal kar pichle hafte ke results ka honest review likhein.` },
      { h: `Practical Implementation Guide`, body: `Sirf theory padhne se badlaav nahi aata. Aaj hi apne calendar mein 60 minute ka protected deep-work block lock karein jahan notifications off hon aur sirf ek concrete deliverable par focus ho.` },
      { h: 'Aam Galtiyan aur Unka Sahi Hal', body: `Zyadatar log pehle din itna bada schedule bana lete hain jo ek hafte mein toot jaata hai. Behtar tarika hai chote, realistic daily checkpoints banana jo busy dino mein bhi poore ho sakein.` },
      { h: 'Weekly Action Checklist', body: `1. Apne week ke top 2 priorities likhkar desk par saamne rakhein.\n2. Har shaam 5 minute mein kal ki pehli activity decide kar lein.\n3. Unnecessary commitments ko politely decline karna seekhein.` },
      { h: 'Long-Term Growth Mindset', body: `Chote-chote consistent steps mahino mein bada compound result banate hain. Har Sunday shaam ko pichle 7 dino ki seekh ek chote notebook mein note karein.` },
      { h: 'Field Notes & Reflection', body: `Khud se poochein: is hafte kaunsa ek kaam tha jisne sabse kam waqt mein sabse zyada real value banayi? Agle hafte usi ko double down karein.` },
    ];
    const picked = nfHinges[(chapterNum * 3 + slotIdx) % nfHinges.length];
    return `## ${picked.h}\n\n${picked.body}`;
  }

  if (fiction) {
    const fModules = [
      () =>
        `## Encrypted Threads Beneath Sector Four\n\nBeneath the archive terminal, a secondary cooling duct hummed against the concrete floor. Dust drifted through the narrow beam of a pocket torch as the technician compared two parallel versions of the ${k} registry. Lines of altered authorization codes ran down the screen—timestamps shifted backward by four minutes to make an unauthorized departure look like a routine shift change.\n\n"Look at the checksums," she murmured, tapping the cracked glass. "Whoever rewrote the night ledger knew the exact hardware serials used by ${profile.setting} transit security. This wasn't an outside breach. The order came from inside the upper floor."`,
      () =>
        `## Rain on the Overpass\n\nTraffic crawled four stories below the skybridge, headlights smearing across wet asphalt like streaks of molten copper. Pulling his collar tighter against the wind, he crossed toward the courier kiosk where old analog payphones still operated independent of the municipal grid. The receiver clicked twice before an unfamiliar voice answered, steady and unhurried.\n\n"Stay off the main rail line tonight," the voice warned. "Every scanner east of the canal has been flagged for ${kAlt}. Use the maintenance ferry at pier twelve and trust nobody carrying a silver credential."`,
      () =>
        `## Inside the Holding Room\n\nA single overhead bulb swung lazily above a steel desk bolted to the tile floor. Across the glass partition, compliance officers reviewed printouts pulled from the harbor relay tower. Every unanswered question now converged on one timeline: seven missing hours between the dockside blackout and the emergency board vote.\n\nRemaining calm meant watching micro-expressions instead of listening to rehearsed denials. One nervous glance toward the sealed courier satchel confirmed that the real original copy of the ${k} dossier had never left the building.`,
      () =>
        `## Voices in Static\n\nAt midnight the backup generator kicked over, dipping the safehouse into brief amber gloom before the secondary batteries stabilized. Spread across the workbench lay printed maps, transit tokens, and three hand-annotated pages recovered from a burned locker. Each clue pointed away from the obvious scapegoat and toward a quiet architectural flaw built into ${profile.setting} decades earlier.\n\nFor the first time since the chase began, the pieces formed an unmistakable silhouette—not of random crime, but of systematic erasure designed to silence anyone asking about ${kAlt}.`,
      () =>
        `## Threshold at Dawn\n\nGray morning light began filtering through the slatted shutters, turning stale coffee cold in chipped ceramic mugs. Packs were zipped, backup drives duplicated across three micro-cards, and exit routes memorized down to the stairwell turn counts. Beyond the alley gate, sirens wailed faintly toward the financial district.\n\nWhatever waited on the next leg of the investigation, carrying verified proof changed the balance of power. Silence had protected the syndicate until tonight; daylight was about to expose every link in the chain.`,
      () =>
        `## Unlisted Freight Manifest\n\nOn the third sub-basement catwalk, cargo manifests printed on yellowing thermal tape hung beside rusty pipe valves. None of the crates bore customs stamps, yet every serial number matched municipal infrastructure allocations billed to ghost clinics. Running a thumb across the ink smudge, the investigator noticed a handwritten margin note referencing ${k}.\n\nThe dock supervisor kept his eyes fixed on his boots when questioned. Fear traveled fast along the waterfront, faster than any official memo.`,
      () =>
        `## Shadows in the Server Conservatory\n\nRows of water-cooled glass blades stretched into dim violet shadow, breathing faint ozone into the aisle. At the far end of row twelve, one rack blinked amber instead of steady white—an air-gapped node wired directly to the rooftop microwave dish. Bypassing the housing took ninety seconds and two borrowed diagnostic probes.\n\nWait until the transfer finishes, whispered the earpiece. If they see a sudden drop in bandwidth around ${kAlt}, every blast door in this wing seals automatically.`,
      () =>
        `## Coffee Behind the Old Foundry\n\nBefore dawn broke clean, they met at a crooked tin stall wedged between two shuttered machine shops. Steam rose off chipped glasses of spiced tea while distant cargo horns echoed off the breakwater. Neither spoke for the first full minute; exhaustion sat heavy behind both pairs of eyes.\n\n"You still think walking into the atrium changes their minds?" he asked softly, sliding an envelope across the wet counter. "Money buys juries, friend. Only public daylight scares boards."`,
      () =>
        `## Frequency Offset Seven\n\nTuning the field scanner past emergency dispatch channels revealed a rhythmic burst repeating every eleven seconds—compressed packets hopping between weather buoys and penthouse receivers. Logging three full cycles produced a partial key header stamped with an expired government research prefix.\n\nThe city below kept sleeping beneath neon haze, unaware that its private records were moving like cargo across invisible airwaves.`,
      () =>
        `## The Archive Elevator\n\nSteel cables groaned inside the narrow service shaft as the car descended past flooded foundation levels forgotten on tourist maps. Emergency lanterns flickered along damp concrete walls covered in faded stencil markings from an older century. When the grate rattled open, dry air smelled sharply of cedarwood and magnetic tape.\n\nSomeone had visited recently—fresh boot scuffs cut cleanly through decades of settled dust toward vault drawer four.`,
      () =>
        `## Paper Copies Don't Burn Easily\n\nUnlike network drives that vanish on a remote command, binder clips and linen rag paper left stubborn traces. Inside the retired clerk's apartment above a stationery shop, three shoeboxes held carbon copies of clearance waivers signed years before the skyline towers existed.\n\nEvery signature traced back to the same two consortium lawyers now sitting on the ${profile.setting} oversight committee.`,
      () =>
        `## Signal Flare Over the Pier\n\nA cold gust swept the timber pilings as distant searchlights swung low across black water. Ducking beneath the gantry truss, she checked the battery bar on her recorder—eleven percent remaining, just enough to reach the relay buoy beyond the seawall.\n\nBoots clattered down the iron steps thirty yards behind her. She slipped over the wet railing into the flat-bottomed skiff just as floodlights lit the pier empty.`,
      () =>
        `## Dead Drop in the Bookshop\n\nBetween outdated marine engineering manuals on shelf C, a hollowed cloth binding concealed two micro-cassettes and a locker token from the central station. The elderly proprietor barely glanced up from her ledger as the bell chimed.\n\n"Rain brings strange collectors," she remarked without looking away from her spectacles. "The man who left that book yesterday looked like he hadn't slept since Tuesday."`,
      () =>
        `## Countdown Behind Glass\n\nUp on the thirty-eighth floor, acoustic glass muted street noise to a hollow pressure against the ears. Across the polished conference table sat four executives flanked by legal counsel, watching encrypted metrics climb on wall-mounted displays. Nobody checked their watches aloud, yet every gaze drifted toward the clock above the fire door.\n\nWhen the courier alarm tripped in the east stairwell, the lead counsel's pen froze mid-sentence.`,
      () =>
        `## Fracture in the Alibi\n\nComparing municipal toll receipts against satellite parking logs turned up an unmistakable contradiction: the armored van listed as parked for maintenance had crossed the bay bridge twice between midnight and two a.m. That single twenty-minute discrepancy dismantled three weeks of carefully staged testimony.\n\nSuddenly the hunters realized their own footsteps had been recorded all along.`,
      () =>
        `## Across the Quiet Courtyard\n\nBy early afternoon rain had thinned to a fine silver mist curling around courtyard banyan roots. Seated on a stone bench where no directional microphones could cleanly isolate voices beneath fountain spray, two former rivals traded final terms.\n\nTruth would not repair everything broken in ${profile.setting}, both agreed—but burying one more witness would cost whatever soul the city still claimed.`,
    ];
    const pickedIdx = (chapterNum * 5 + slotIdx) % fModules.length;
    return fModules[pickedIdx]();
  }

  const nfModules = [
    () =>
      `## Field Case Study: Turning ${capitalizeWord(k)} Into Execution\n\nTo see how "${chapterTitle}" works outside idealized textbooks, examine a common real-world bottleneck. Teams and solo creators frequently invest heavy energy into planning tools while starving the actual production block of uninterrupted time. When an individual shifts from open-ended multitasking to scheduled single-thread sprints centered on ${k}, output quality rises sharply within two weeks.\n\nFirst, every recurring interruption is routed into two fixed daily check-in windows rather than answered continuously. Second, each work session opens with a single written deliverable rather than a broad category like "work on project." Within thirty days, stress drops while finished work doubles.`,
    () =>
      `## Diagnostic Breakdown: Avoiding Traps Around ${capitalizeWord(kAlt)}\n\nEven motivated readers stumble over subtle friction points when applying ${profile.subject} under tight deadlines. Recognizing these three warning patterns early saves weeks of wasted effort:\n\n1. Mistaking motion for measurable output—polishing peripheral settings instead of completing the core milestone.\n2. Overbuilding rigid schedules that shatter the first time an unexpected client request or personal emergency arrives.\n3. Evaluating daily effort emotionally rather than inspecting objective weekly trends.\n\nWhen any of those signals appear, scale the commitment down for forty-eight hours rather than abandoning the habit altogether.`,
    () =>
      `## Step-by-Step Implementation Protocol\n\nTranslate the principles of ${chapterTitle} into immediate action with this twenty-minute setup routine:\n\n- Clear your active workspace of secondary tabs, alerts, and unrelated reference documents.\n- Write one specific target outcome for your upcoming ${k} session at the top of a blank page.\n- Set a physical timer for forty-five minutes and batch minor administrative questions onto a scratchpad until the timer finishes.\n- Close the session by recording two sentences describing exactly where the next block should begin tomorrow.`,
    () =>
      `## Deeper Architecture: Connecting ${capitalizeWord(k)} and ${capitalizeWord(kAlt)}\n\nTrue leverage emerges when individual habits connect into a coherent operating rhythm. Notice how preparation completed the night before removes morning decision fatigue, which in turn protects creative stamina for complex problem solving. Over several quarters, small structural advantages—cleaner notes, sharper briefs, faster review loops—compound into an unmistakable edge.\n\nAsk yourself at the close of each week: which single process consumed disproportionate energy without producing proportional clarity? Refining that constraint delivers far greater gains than pushing harder on everything else.`,
    () =>
      `## Reader Reflection & Application Audit\n\nBefore advancing to the next section, take five quiet minutes to apply this chapter directly to your current week:\n\n1. Identify one recurring commitment related to ${k} that no longer aligns with your primary objective.\n2. Sketch a simpler default workflow that requires half as many manual handoffs or context switches.\n3. Choose one measurable indicator you will review every Sunday evening for the next four weeks.\n\nBooks create lasting change only at the exact moment ideas become scheduled behavior.`,
    () =>
      `## Counterintuitive Trade-Offs Worth Making\n\nMany ambitious builders secretly resist simplification because complex routines feel industrious. Yet deliberate omission is often where mastery lives. Choosing to complete two vital deliverables cleanly beats half-finishing seven secondary initiatives.\n\nWhen deciding what deserves your sharpest hours around ${kAlt}, ask: "If only one outcome from this week mattered six months from now, which would it be?" Protect that commitment ruthlessly and let lower-leverage noise wait its turn.`,
    () =>
      `## Designing Friction For Distractions, Flow For Deep Craft\n\nBehavior follows ease. Put twenty seconds of healthy friction between yourself and reactive habits—signed-out feeds, phones parked outside the workspace, notifications muted until noon—while keeping primary tools open and ready on desk.\n\nWithin ten days, starting deep work requires dramatically less willpower because the room itself nudges your attention toward creation rather than consumption.`,
    () =>
      `## Energy Budgeting Over Clock Watching\n\nTwo hours on a rested morning routinely outperform six fragmented hours late at night. Map your personal peak clarity window across seven consecutive days before locking major commitments onto your calendar.\n\nReserve high-cognition crafting, writing, and strategic design for peak energy; group routine correspondence, billing, and administrative sorting into natural afternoon troughs.`,
    () =>
      `## Building Short Feedback Loops\n\nLong projects stall when months pass between real reality checks. Break quarterly goals into fourteen-day cycles with small tangible checkpoints—a shipped draft, a working prototype, or ten real customer interviews.\n\nShort feedback loops catch flawed assumptions early when course corrections cost afternoon edits rather than wasted quarters.`,
    () =>
      `## Written Clarity Before Group Discussion\n\nClear writing exposes fuzzy thinking faster than hour-long brainstorms. Before requesting collaborators' time on a problem tied to ${k}, spend fifteen quiet minutes drafting a one-page brief outlining context, constraints, and two concrete options.\n\nMeetings shrink by half while decisions turn sharper and easier to document.`,
    () =>
      `## Handling Disruptions Without Derailing the Week\n\nUnexpected urgent demands arrive in every real career. What separates resilient practitioners from burned-out ones is a pre-built triage rule:\n\n- Pause optional polish tasks immediately.\n- Protect at least one non-negotiable thirty-minute anchor block daily.\n- Schedule a deliberate thirty-minute cleanup block Friday to reset back to normal cadence.`,
    () =>
      `## From Isolated Tips to Cohesive Systems\n\nTips help on good days; systems carry you through chaotic ones. Connect your capture inbox, calendar blocks, and weekly review onto one simple loop so important ideas never vanish between meetings.\n\nReview the chain monthly and remove any step you skipped twice in a row—complexity unused is weight wasted.`,
    () =>
      `## Measuring Progress Without Anxiety\n\nObsessing over lagging outcomes creates constant emotional swings, while ignoring feedback leads to drift. Pick two steady input metrics under your direct control—such as uninterrupted deep-focus hours logged weekly—and check outcome numbers only once per month.\n\nThis calm cadence sustains confidence while keeping standards high.`,
    () =>
      `## Protecting Creative Incubation Time\n\nContinuous input crowds out original synthesis. Walks without podcasts, quiet showers, and margin between meetings are not wasted hours—they are where subconscious connections link scattered insights from ${kAlt} into breakthroughs.\n\nGuard small pockets of unscheduled silence every week just as seriously as high-output blocks.`,
    () =>
      `## Onboarding Future Habits With Minimum Friction\n\nNever overhaul five routines simultaneously. Install one small cornerstone anchor for twenty-one days until it feels automatic before adding the next layer.\n\nSteady sequencing beats dramatic bursts that collapse by month two.`,
    () =>
      `## Quick Troubleshooting Reference for This Chapter\n\nIf you find yourself hesitating when opening your next session, check three instant fixes: shrink the opening step until it takes under five minutes, verify what "done" looks like in one plain sentence, and remove the nearest source of visual clutter.\n\nMomentum begins cleanly once ambiguity disappears.`,
  ];

  const pickedIdx = (chapterNum * 5 + slotIdx) % nfModules.length;
  return nfModules[pickedIdx]();
}

export function expandChapterToTargetWords(
  chapter: BookChapter,
  targetWordsPerChapter: number,
  profile: TopicProfile,
  genre: BookGenre,
  language: AppLanguage
): BookChapter {
  let content = (chapter.content || '').trim();
  let currentWords = content.split(/\s+/).filter(Boolean).length;
  const maxUniqueSlots = language === 'Hinglish' || language === 'Hindi' ? 6 : 16;
  const usedSlots = new Set<number>();
  let modIdx = 0;

  while (currentWords < targetWordsPerChapter * 0.92 && modIdx < maxUniqueSlots) {
    const pickedSlot = modIdx;
    if (!usedSlots.has(pickedSlot)) {
      usedSlots.add(pickedSlot);
      const addition = buildExpansionModule(
        chapter.number,
        chapter.title,
        pickedSlot,
        profile,
        genre,
        language
      );
      content = `${content}\n\n${addition}`;
      currentWords = content.split(/\s+/).filter(Boolean).length;
    }
    modIdx += 1;
  }

  return {
    ...chapter,
    content,
    wordCount: currentWords,
  };
}

export function synthesizeLocalBookManuscript(params: {
  prompt: string;
  formatMode?: BookFormatMode;
  genre?: BookGenre | 'Auto';
  language?: AppLanguage;
  targetPages?: number;
  targetChapters?: number;
  penName?: string;
  trimSize?: PaperbackTrimSize;
  paperType?: PaperbackPaperType;
  coverTheme?: BookCoverTheme;
  primaryMarketplace?: 'Amazon.com' | 'Amazon.in' | 'Amazon.co.uk';
}): GeneratedBookProject {
  const cleanPrompt = (params.prompt || 'Practical deep focus habits and creative systems for modern builders').trim();
  const language: AppLanguage = params.language || 'English';
  const formatMode: BookFormatMode = params.formatMode || 'ebook_and_paperback';
  const genre: BookGenre =
    params.genre && params.genre !== 'Auto'
      ? params.genre
      : inferBookGenreFromPrompt(cleanPrompt);
  const trimSize: PaperbackTrimSize = params.trimSize || '6x9';
  const paperType: PaperbackPaperType = params.paperType || 'cream';
  const coverTheme: BookCoverTheme = params.coverTheme || 'Editorial Noir';
  const primaryMarketplace = params.primaryMarketplace || 'Amazon.com';

  // Compute exact page -> word -> chapter structure (backward compatible if only targetChapters was supplied)
  const inferredPages =
    params.targetPages && Number(params.targetPages) > 0
      ? Number(params.targetPages)
      : params.targetChapters
      ? Math.max(24, Math.round(params.targetChapters * 10))
      : 100;

  const structure = computeTargetBookStructure(inferredPages, trimSize);
  const chapterCount =
    params.targetChapters && !params.targetPages
      ? Math.max(3, Math.min(24, Math.round(params.targetChapters)))
      : structure.autoChapterCount;
  const wordsPerChapter =
    params.targetChapters && !params.targetPages
      ? Math.max(450, Math.round((structure.targetWordCount - 400) / chapterCount))
      : structure.wordsPerChapter;

  const penName = (params.penName || 'A. R. Sterling').trim();
  const { first: authorFirstName, last: authorLastName } = formatAuthorNameParts(penName);
  const profile = extractTopicProfile(cleanPrompt, genre);
  const titleIdeas = deriveBookTitleAndIdeas(cleanPrompt, genre, language);
  const mainTitle = titleIdeas[0];
  const arcStages = getArcStages(genre, chapterCount, profile);

  const chapters: BookChapter[] = arcStages.map((stage, idx) => {
    const chNum = idx + 1;
    const baseSections = buildChapterSectionBlocks(
      chNum,
      stage.title,
      stage.focus,
      stage.subsections,
      profile,
      genre,
      language
    ).join('\n\n');

    const baseChapter: BookChapter = {
      id: `ch_${chNum}`,
      number: chNum,
      title: stage.title,
      summary: stage.focus,
      content: baseSections,
      wordCount: baseSections.split(/\s+/).filter(Boolean).length,
    };

    return expandChapterToTargetWords(baseChapter, wordsPerChapter, profile, genre, language);
  });

  const fiction = isFictionGenre(genre);
  const dedication = fiction
    ? `For readers who stay up for one more chapter—and anyone who still believes hidden stories deserve daylight.`
    : `For focused creators, builders, and quiet learners turning everyday discipline into remarkable work.`;

  const foreword = fiction
    ? `Every compelling story starts with a disturbance in an ordinary evening. Across these ${chapterCount} chapters (~${structure.targetPages} pages), "${mainTitle.title}" invites you deep inside ${profile.setting}—exploring loyalty, truth, and high-stakes choices from the opening page through the final turning point.`
    : `Welcome to "${mainTitle.title}". Designed as a clear, structured ${structure.targetPages}-page field manual around ${profile.subject}, every chapter replaces vague theory with concrete frameworks, real-world case studies, and immediate implementation checklists tailored for both Kindle reading and print study.`;

  const epilogue = fiction
    ? `As the final chapter closes, remember that every answered thread leaves behind its own quiet echo. Thank you for walking these corridors from beginning to end—and if this story moved you, a brief Amazon review helps new readers discover this world.`
    : `Knowledge changes little until it reshapes Tuesday morning. Keep the checklists inside "${mainTitle.title}" close by during your weekly review, revisit the core principles whenever priorities crowd in, and thank you for making this book part of your personal library.`;

  const aboutAuthor = `${penName} is an author focused on ${genre.toLowerCase()}, combining clear storytelling, structured research, and atmospheric worldbuilding for global Amazon Kindle and print readers.`;

  const totalWords =
    chapters.reduce((acc, c) => acc + c.wordCount, 0) +
    dedication.split(/\s+/).length +
    foreword.split(/\s+/).length +
    epilogue.split(/\s+/).length +
    aboutAuthor.split(/\s+/).length;

  const dims = computeKdpPaperbackDimensions(totalWords, trimSize, paperType, true);
  const bullets = fiction
    ? [
        `An immersive ${chapterCount}-chapter narrative (~${dims.estimatedPageCount} pages) set against vivid, high-stakes tension`,
        `Rich sensory worldbuilding, sharp dialogue, and relentless chapter-by-chapter cliffhangers`,
        `Cleanly formatted for effortless reading across Kindle devices, tablets, and ${trimSize}" paperback print`,
      ]
    : [
        `Complete ${chapterCount}-chapter roadmap (~${dims.estimatedPageCount} pages) covering ${profile.subject} from fundamentals to execution`,
        `Step-by-step frameworks, practical case studies, and weekly diagnostic checklists in every section`,
        `Formatted to professional KDP trade standards for both Kindle eBooks and ${trimSize}" print editions`,
      ];
  const closing = fiction
    ? `Scroll up and click Buy Now or Read for Free with Kindle Unlimited to begin Chapter 1 tonight.`
    : `Scroll up and click Buy Now to start applying Chapter 1 today.`;

  const descriptionHtml = buildKdpDescriptionHtml(
    mainTitle.title,
    mainTitle.subtitle,
    mainTitle.hook,
    bullets,
    closing
  );

  const kdp: KdpMetadata = {
    language: language === 'Hindi' ? 'Hindi' : 'English',
    title: mainTitle.title,
    subtitle: mainTitle.subtitle,
    seriesName: fiction ? `${profile.shortLabel} Chronicles` : `${profile.shortLabel} Mastery Series`,
    seriesNumber: '1',
    editionNumber: '1',
    authorFirstName,
    authorLastName,
    penName,
    descriptionHtml,
    descriptionPlain: stripHtmlTags(descriptionHtml),
    keywords: buildKdpKeywordsFromPrompt(cleanPrompt, genre),
    bisacCategories: BISAC_BY_GENRE[genre] || BISAC_BY_GENRE['Self-Help & Mindset'],
    readingAgeMin: genre === 'Children & Illustrated' ? '6' : '14',
    readingAgeMax: genre === 'Children & Illustrated' ? '11' : '18+',
    primaryMarketplace,
    publishingRights: 'own_copyright',
    adultContent: false,
    trimSize,
    paperType,
    bleed: true,
    ...dims,
  };

  const now = Date.now();
  return {
    id: `book_${now}_${Math.floor(Math.random() * 9000 + 1000).toString(36)}`,
    prompt: cleanPrompt,
    formatMode,
    genre,
    language,
    targetPages: structure.targetPages,
    targetWordCount: structure.targetWordCount,
    targetChapters: chapterCount,
    coverTheme,
    coverArtPrompt: `Editorial book cover illustration without any text or letters for "${mainTitle.title}" (${genre}), rich atmospheric lighting, symbolic centerpiece inspired by ${profile.subject}, ${coverTheme} color palette, clean negative space at top and bottom for typography.`,
    titleIdeas,
    dedication,
    foreword,
    chapters,
    epilogue,
    aboutAuthor,
    kdp,
    publishChecklist: {
      signedInKdp: false,
      copiedDetails: false,
      uploadedManuscriptAndCover: false,
      setAiDisclosureAndPricing: false,
    },
    modelLabel: 'NEXORA KDP Book Architect',
    createdAt: now,
    updatedAt: now,
  };
}

export function sanitizeGeneratedBookProject(
  partial: {
    coverArtPrompt?: string;
    dedication?: string;
    foreword?: string;
    epilogue?: string;
    aboutAuthor?: string;
    modelLabel?: string;
    kdp?: Partial<KdpMetadata>;
    chapters?: Array<Partial<BookChapter>>;
    titleIdeas?: Array<Partial<BookTitleIdea>>;
  },
  fallback: GeneratedBookProject
): GeneratedBookProject {
  const profile = extractTopicProfile(fallback.prompt, fallback.genre);
  const structure = computeTargetBookStructure(fallback.targetPages || 100, fallback.kdp.trimSize);
  const targetPerChapter = Math.max(
    400,
    Math.round(structure.targetWordCount / Math.max(1, fallback.chapters.length))
  );

  const safeChapters: BookChapter[] =
    Array.isArray(partial.chapters) && partial.chapters.length >= 3
      ? partial.chapters.slice(0, 24).map((ch, i) => {
          const rawContent =
            typeof ch.content === 'string' && ch.content.trim().length > 120
              ? ch.content.trim()
              : fallback.chapters[i % fallback.chapters.length].content;
          const title =
            typeof ch.title === 'string' && ch.title.trim()
              ? ch.title.trim().slice(0, 95)
              : fallback.chapters[i % fallback.chapters.length].title;
          const baseCh: BookChapter = {
            id: `ch_${i + 1}`,
            number: i + 1,
            title,
            summary:
              typeof ch.summary === 'string' && ch.summary.trim()
                ? ch.summary.trim().slice(0, 260)
                : fallback.chapters[i % fallback.chapters.length].summary,
            content: rawContent,
            wordCount: rawContent.split(/\s+/).filter(Boolean).length,
          };
          return expandChapterToTargetWords(
            baseCh,
            targetPerChapter,
            profile,
            fallback.genre,
            fallback.language
          );
        })
      : fallback.chapters;

  const titleIdeas: BookTitleIdea[] =
    Array.isArray(partial.titleIdeas) && partial.titleIdeas.length >= 2
      ? partial.titleIdeas
          .slice(0, 5)
          .filter((t) => typeof t?.title === 'string' && t.title.trim())
          .map((t) => ({
            title: String(t.title).trim().slice(0, 90),
            subtitle: typeof t.subtitle === 'string' ? t.subtitle.trim().slice(0, 120) : '',
            hook: typeof t.hook === 'string' ? t.hook.trim().slice(0, 240) : '',
          }))
      : fallback.titleIdeas;

  const rawKeywords = Array.isArray(partial.kdp?.keywords)
    ? partial.kdp!.keywords.map((k) => sanitizeKdpKeyword(String(k))).filter(Boolean).slice(0, 7)
    : [];
  const keywords =
    rawKeywords.length >= 7
      ? rawKeywords
      : [...rawKeywords, ...fallback.kdp.keywords.filter((k) => !rawKeywords.includes(k))].slice(0, 7);

  const rawBisac = Array.isArray(partial.kdp?.bisacCategories)
    ? partial.kdp!.bisacCategories.map((c) => String(c).trim()).filter(Boolean).slice(0, 2)
    : [];
  const bisacCategories =
    rawBisac.length >= 2
      ? rawBisac
      : [...rawBisac, ...fallback.kdp.bisacCategories.filter((c) => !rawBisac.includes(c))].slice(0, 2);

  const descriptionHtml =
    typeof partial.kdp?.descriptionHtml === 'string' && partial.kdp.descriptionHtml.trim().length > 60
      ? partial.kdp.descriptionHtml.trim()
      : fallback.kdp.descriptionHtml;

  const totalWords = safeChapters.reduce((acc, c) => acc + c.wordCount, 0) + 250;
  const dims = computeKdpPaperbackDimensions(
    totalWords,
    fallback.kdp.trimSize,
    fallback.kdp.paperType,
    fallback.kdp.bleed
  );

  const selectedTitle =
    typeof partial.kdp?.title === 'string' && partial.kdp.title.trim()
      ? partial.kdp.title.trim().slice(0, 95)
      : titleIdeas[0]?.title || fallback.kdp.title;
  const selectedSubtitle =
    typeof partial.kdp?.subtitle === 'string' && partial.kdp.subtitle.trim()
      ? partial.kdp.subtitle.trim().slice(0, 120)
      : titleIdeas[0]?.subtitle || fallback.kdp.subtitle;

  return {
    ...fallback,
    targetWordCount: totalWords,
    coverArtPrompt:
      typeof partial.coverArtPrompt === 'string' && partial.coverArtPrompt.trim().length > 20
        ? partial.coverArtPrompt.trim().slice(0, 420)
        : fallback.coverArtPrompt,
    titleIdeas: titleIdeas.length >= 2 ? titleIdeas : fallback.titleIdeas,
    dedication:
      typeof partial.dedication === 'string' && partial.dedication.trim()
        ? partial.dedication.trim().slice(0, 500)
        : fallback.dedication,
    foreword:
      typeof partial.foreword === 'string' && partial.foreword.trim()
        ? partial.foreword.trim().slice(0, 1400)
        : fallback.foreword,
    chapters: safeChapters,
    epilogue:
      typeof partial.epilogue === 'string' && partial.epilogue.trim()
        ? partial.epilogue.trim().slice(0, 1400)
        : fallback.epilogue,
    aboutAuthor:
      typeof partial.aboutAuthor === 'string' && partial.aboutAuthor.trim()
        ? partial.aboutAuthor.trim().slice(0, 800)
        : fallback.aboutAuthor,
    kdp: {
      ...fallback.kdp,
      title: selectedTitle,
      subtitle: selectedSubtitle,
      seriesName:
        typeof partial.kdp?.seriesName === 'string'
          ? partial.kdp.seriesName.trim().slice(0, 80)
          : fallback.kdp.seriesName,
      descriptionHtml,
      descriptionPlain: stripHtmlTags(descriptionHtml),
      keywords,
      bisacCategories,
      ...dims,
    },
    modelLabel:
      typeof partial.modelLabel === 'string' && partial.modelLabel.trim()
        ? partial.modelLabel.trim()
        : fallback.modelLabel,
  };
}

/**
 * Normalizes any previously saved book record so all KDP publishing fields & targetPages are always populated.
 */
export function normalizeBookProject(raw: GeneratedBookProject): GeneratedBookProject {
  const trimSize = raw.kdp?.trimSize || '6x9';
  const paperType = raw.kdp?.paperType || 'cream';
  const totalWords = (raw.chapters || []).reduce((acc, c) => acc + (c.wordCount || 0), 0) + 200;
  const wordsPerPage = getWordsPerPageForTrim(trimSize);
  const targetPages = raw.targetPages || Math.max(24, Math.round(totalWords / wordsPerPage));
  const dims = computeKdpPaperbackDimensions(totalWords, trimSize, paperType, raw.kdp?.bleed ?? true);
  const genre = raw.genre || inferBookGenreFromPrompt(raw.prompt || raw.kdp?.title || '');
  const { first, last } = formatAuthorNameParts(raw.kdp?.penName || 'A. R. Sterling');

  const keywords =
    Array.isArray(raw.kdp?.keywords) && raw.kdp.keywords.length >= 7
      ? raw.kdp.keywords.slice(0, 7)
      : buildKdpKeywordsFromPrompt(raw.prompt || raw.kdp?.title || '', genre);

  const bisacCategories =
    Array.isArray(raw.kdp?.bisacCategories) && raw.kdp.bisacCategories.length >= 2
      ? raw.kdp.bisacCategories.slice(0, 2)
      : BISAC_BY_GENRE[genre] || BISAC_BY_GENRE['Self-Help & Mindset'];

  const descriptionHtml =
    raw.kdp?.descriptionHtml && raw.kdp.descriptionHtml.trim().length > 20
      ? raw.kdp.descriptionHtml
      : buildKdpDescriptionHtml(
          raw.kdp?.title || 'Untitled Book',
          raw.kdp?.subtitle || '',
          `A complete ${genre.toLowerCase()} edition written for Amazon Kindle and paperback readers.`,
          [
            `Structured across ${(raw.chapters || []).length} comprehensive chapters`,
            `Prepared for ${trimSize}" paperback print and Kindle eBook reflowable layout`,
          ],
          'Scroll up and click Buy Now to begin Chapter 1.'
        );

  return {
    ...raw,
    genre,
    targetPages,
    targetWordCount: raw.targetWordCount || totalWords,
    kdp: {
      language: raw.kdp?.language || 'English',
      title: raw.kdp?.title || 'Untitled Book',
      subtitle: raw.kdp?.subtitle || '',
      seriesName: raw.kdp?.seriesName || '',
      seriesNumber: raw.kdp?.seriesNumber || '1',
      editionNumber: raw.kdp?.editionNumber || '1',
      authorFirstName: raw.kdp?.authorFirstName || first,
      authorLastName: raw.kdp?.authorLastName || last,
      penName: raw.kdp?.penName || `${first} ${last}`.trim(),
      descriptionHtml,
      descriptionPlain: stripHtmlTags(descriptionHtml),
      keywords,
      bisacCategories,
      readingAgeMin: raw.kdp?.readingAgeMin || '14',
      readingAgeMax: raw.kdp?.readingAgeMax || '18+',
      primaryMarketplace: raw.kdp?.primaryMarketplace || 'Amazon.com',
      publishingRights: raw.kdp?.publishingRights || 'own_copyright',
      adultContent: Boolean(raw.kdp?.adultContent),
      trimSize,
      paperType,
      bleed: raw.kdp?.bleed !== false,
      ...dims,
    },
  };
}
