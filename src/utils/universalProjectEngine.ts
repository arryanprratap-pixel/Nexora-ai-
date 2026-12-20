import { synthesizeCompleteThreeJsProject } from './synthesizeThreeJsGame';
import {
  synthesizeCompleteCanvas2dHtml,
  synthesizeCompleteFullStackProject,
  synthesizeCompleteWebAppHtml,
} from './synthesizeCanvas2dAndApps';
import { ensureModularProjectFiles } from './projectFileTree';
import { buildEngineWebPreviewHtml } from './enginePreviewBuilder';
import { buildUnityProjectFiles, buildUnreal5ProjectFiles } from './engineExportBuilders';
import { extractDirectTypedCode } from './directCodeRunner';
import { inferAutoGameCamera, validatePlayableGameHtml } from './nexoraLogic';
import type {
  GameCameraView,
  GameDifficulty,
  GameQualitySummary,
  GameSpeedMode,
  GameTargetEngine,
  StudioCreationMode,
  StudioScriptFile,
  UniversalProjectCategory,
  UniversalProjectState,
  UniversalSubArchetype,
  UniversalThemeMode,
  UniversalWorldBiome,
} from '../types/nexora';

const WEB_APP_KEYWORDS: Array<{
  category: UniversalProjectCategory;
  subArchetype: UniversalSubArchetype;
  rx: RegExp;
  title: string;
}> = [
  {
    category: 'custom_app',
    subArchetype: 'fullstack_app',
    rx: /\b(full[- ]?stack|fullstack|express(?:\s*api)?|sqlite|sql\s*database|database|backend|rest\s*api|crud|api\s*server|booking\s*system|inventory\s*system|crm\s*system|admin\s*panel)\b/i,
    title: 'Full-Stack Express & SQLite Studio',
  },
  {
    category: 'puzzle',
    subArchetype: 'tic_tac_toe',
    rx: /\b(tic[- ]?tac[- ]?toe|noughts and crosses|x and o|zero kata)\b/i,
    title: 'Neon Tic-Tac-Toe Arena',
  },
  {
    category: 'quiz',
    subArchetype: 'memory_match',
    rx: /\b(memory game|memory match|card match|matching cards|flip cards|flash ?cards?)\b/i,
    title: 'Memory Card Match Studio',
  },
  {
    category: 'quiz',
    subArchetype: 'typing_test',
    rx: /\b(typing test|typing speed|wpm test|speed typing|typing game)\b/i,
    title: 'Velocity WPM Typing Lab',
  },
  {
    category: 'calculator',
    subArchetype: 'bmi_calc',
    rx: /\b(bmi|body mass|loan calc|emi calc|age calc|tip calc|gst calc|discount calc)\b/i,
    title: 'Smart BMI & Finance Calculator',
  },
  {
    category: 'calculator',
    subArchetype: 'calculator',
    rx: /\b(calculator|scientific calc|math calc|arithmetic|percentage calc)\b/i,
    title: 'Pro Scientific Calculator',
  },
  {
    category: 'beatmaker',
    subArchetype: 'music_player',
    rx: /\b(music player|mp3 player|audio player|spotify|playlist|song player)\b/i,
    title: 'NEXORA Wave Music Player',
  },
  {
    category: 'beatmaker',
    subArchetype: 'piano',
    rx: /\b(piano|keyboard synth|synthesizer|melody pad|chord pad)\b/i,
    title: 'NEXORA Web Piano & Synth',
  },
  {
    category: 'beatmaker',
    subArchetype: 'beatmaker',
    rx: /\b(beat ?maker|drum ?machine|sequencer|music maker|audio studio|looper|beat studio|midi|dj)\b/i,
    title: 'NEXORA Beat Sequencer Studio',
  },
  {
    category: 'drawing',
    subArchetype: 'drawing',
    rx: /\b(drawing|sketch ?pad|paint app|whiteboard|pixel art|canvas studio|doodle|brush)\b/i,
    title: 'Creative Canvas & Sketch Studio',
  },
  {
    category: 'photo_editor',
    subArchetype: 'photo_editor',
    rx: /\b(photo ?editor|image editor|filter studio|color grad(?:ing|er)|retouch)\b/i,
    title: 'Studio Photo Filter Lab',
  },
  {
    category: 'password_gen',
    subArchetype: 'color_studio',
    rx: /\b(color picker|color palette|palette generator|gradient generator|hex color)\b/i,
    title: 'Chroma Color & Gradient Studio',
  },
  {
    category: 'timer',
    subArchetype: 'clock_app',
    rx: /\b(world clock|digital clock|analog clock|clock app|alarm clock)\b/i,
    title: 'World Clock & Precision Alarm',
  },
  {
    category: 'timer',
    subArchetype: 'timer',
    rx: /\b(timer|pomodoro|stopwatch|countdown|interval clock|alarm)\b/i,
    title: 'Focus Pomodoro & Stopwatch',
  },
  {
    category: 'quiz',
    subArchetype: 'quiz',
    rx: /\b(quiz|trivia|exam prep|mcq|test app|study game)\b/i,
    title: 'Interactive Knowledge Quiz',
  },
  {
    category: 'notes',
    subArchetype: 'notes',
    rx: /\b(notes? app|markdown|journal|diary|notebook|memo pad|writing app|rich text)\b/i,
    title: 'Markdown Notes & Journal',
  },
  {
    category: 'converter',
    subArchetype: 'converter',
    rx: /\b(converter|unit convert|currency|temperature|weight|length|exchange rate)\b/i,
    title: 'Universal Unit & Currency Converter',
  },
  {
    category: 'password_gen',
    subArchetype: 'password_gen',
    rx: /\b(password|keygen|passphrase|qr|hash)\b/i,
    title: 'Password & Security Studio',
  },
  {
    category: 'dashboard',
    subArchetype: 'weather',
    rx: /\b(weather|forecast|climate|temperature tracker)\b/i,
    title: 'Weather & Forecast Workspace',
  },
  {
    category: 'dashboard',
    subArchetype: 'fitness',
    rx: /\b(workout|fitness|calorie|gym|step counter|health log|exercise|diet)\b/i,
    title: 'Fitness & Workout Logbook',
  },
  {
    category: 'todo',
    subArchetype: 'kanban',
    rx: /\b(kanban|sprint board|project board|workflow)\b/i,
    title: 'Kanban Project Board',
  },
  {
    category: 'custom_app',
    subArchetype: 'portfolio_site',
    rx: /\b(portfolio|landing page|restaurant|cafe|e-?commerce|online store|shop website|agency website|blog website|resume website|company website|web ?site)\b/i,
    title: 'Interactive Showcase Website',
  },
  {
    category: 'dashboard',
    subArchetype: 'dashboard',
    rx: /\b(dashboard|analytics|metrics|finance|budget|expense|sales|income tracker)\b/i,
    title: 'Analytics & Budget Tracker',
  },
  {
    category: 'todo',
    subArchetype: 'todo',
    rx: /\b(to-?do|todo|task list|checklist|planner|productivity|reminder|habit|shopping list|grocery|calendar)\b/i,
    title: 'Productivity Task Hub',
  },
];

const MULTILINGUAL_LEXICON: Array<[RegExp, string]> = [
  // Hindi / Hinglish / Urdu
  [/(?:जीटीए|\bgta\b|चोर\s*पुलिस|गैंगस्टर|माफिया|गुंडा|\bcrime city\b|\bdesi crime\b|\bgunda\b|\bchor\s*police\b|\bshahar\b|\bshehar\b|\bsheher\b)/i, ' open_world_gta gangster crime city sandbox game '],
  [/(?:गाड़ी|कार|रेसिंग|बाइक|मोटरसाइकिल|ट्रक|\bgaadi\b|\bgadi\b|\bauto\s*rickshaw\b|\btez\s*daud\b)/i, ' supercar racing car highway game '],
  [/(?:ट्रैक्टर|खेती|किसान|गाँव|गांव|\btractor\b|\bkheti\b|\bkisan\b|\bgaon\b)/i, ' farm tractor village sandbox game '],
  [/(?:टैंक|तोप|गोला|\btank\b|\bartillery\b)/i, ' tank_war armored tank warfare game '],
  [/(?:माइनक्राफ्ट|ब्लॉक|ब्लाक|\bminecraft\b|\bvoxel\b)/i, ' voxel_sandbox minecraft block builder game '],
  [/(?:बंदूक|गोली|शूटर|लड़ाई|तलवार|जंग|फौजी|\bbandook\b|\bgoli\b|\bgoliyan\b|\bladai\b|\btalwar\b|\byudh\b|\bkushti\b)/i, ' shooter gun combat fighting game '],
  [/(?:ग्रैनी|भूत|चुड़ैल|डरावना|खौफ|\bbhoot\b|\bchudail\b|\bdarawna\b|\bgranny\b)/i, ' horror_survival haunted escape game '],
  [/(?:ज़ॉम्बी|राक्षस|जंगल|बचाव|डायनासोर|ड्रैगन|\brakshas\b|\bjungle\b|\bzinda\b|\bsher\b|\bdragon\b|\bdino)/i, ' zombie survival monster forest game '],
  [/(?:क्रिकेट|बैट|बॉल|विकेट|\bcricket\b|\bipl\b)/i, ' cricket sports stadium game '],
  [/(?:फुटबॉल|बास्केटबॉल|मैच|गोल|\bmaidan\b|\bkhel\b)/i, ' soccer football sports stadium game '],
  [/(?:नाव|जहाज|समुंदर|पानी|\bnaav\b|\bsamundar\b|\bpirate\b)/i, ' boat ship coastal simulator game '],
  [/(?:हवाई\s*जहाज|विमान|रॉकेट|अंतरिक्ष|असमान|\bhawai\s*jahaz\b|\bviman\b|\bantariksh\b)/i, ' flight plane space jet simulator game '],
  [/(?:सांप|\bsaanp\b|\bsaap\b)/i, ' snake 2d arcade game '],
  [/(?:उड़ने|चिड़िया|पक्षी|udna|chidiya)/i, ' flappy bird 2d game '],
  [/(?:कैलकुलेटर|हिसाब|जोड़|hisab|ganit)/i, ' calculator web app '],
  [/(?:पियानो|संगीत|गाना|डीजे|sangeet|gaana|baja)/i, ' piano beatmaker music web app '],
  [/(?:नोट्स|डायरी|लिखना|likhna|khata)/i, ' notes journal markdown web app '],
  [/(?:घड़ी|टाइमर|समय|alram|ghadi|samay)/i, ' timer pomodoro stopwatch web app '],
  [/(?:मौसम|बारिश|तापमान|mausam|tapman)/i, ' weather forecast web app '],
  [/(?:जिम|कसरत|व्यायाम|फिटनेस|kasrat|vyayam)/i, ' workout fitness calorie tracker web app '],
  [/(?:चित्र|पेंटिंग|ड्राइंग|tasveer|chitra)/i, ' drawing canvas sketch web app '],
  [/(?:गेम|खेल|बनाओ|बनाएं|banavo|banao|khelo)/i, ' playable game '],
  [/(?:ऐप|एप्प|वेबसाइट)/i, ' web app '],
  [/(?:रात|अंधेरा|नियॉन|raat|andhera)/i, ' neon night '],
  [/(?:दिन|धूप|धुप|dhoop)/i, ' daylight sunny '],
  [/(?:बारिश|बरसात|barsaat)/i, ' rain weather '],
  // Spanish & Portuguese
  [/(?:ciudad\s*abierta|crimen|pandilla|ladron|mafia|mundo\s*abierto)/i, ' open_world_gta crime city sandbox game '],
  [/(?:coche|carro|auto|carreras|carrera|moto|conducir|corrida)/i, ' car racing supercar game '],
  [/(?:disparos|pistola|tiroteo|guerra|armas|lucha|pelea|espada|luta|tiro)/i, ' shooter combat fighting game '],
  [/(?:zombis|zumbis|supervivencia|bosque|monstruo|terror|floresta)/i, ' zombie survival horror game '],
  [/(?:futbol|futebol|baloncesto|partido|deporte)/i, ' soccer football sports game '],
  [/(?:avion|nave|espacio|espaco|cohete|volar)/i, ' flight plane space shooter game '],
  [/(?:serpiente|cobra)/i, ' snake 2d game '],
  [/(?:calculadora)/i, ' calculator web app '],
  [/(?:notas|diario)/i, ' notes markdown web app '],
  [/(?:temporizador|reloj|relogio)/i, ' timer stopwatch web app '],
  [/(?:clima|tiempo|tempo)/i, ' weather forecast web app '],
  [/(?:musica|bateria|piano|cancion)/i, ' beatmaker piano music web app '],
  [/(?:dibujo|dibujar|pintar|desenho)/i, ' drawing paint web app '],
  [/(?:juego|jugar|jogo)/i, ' playable game '],
  [/(?:aplicacion|aplicativo)/i, ' web app '],
  // French / German / Indonesian / Turkish / Arabic romanized
  [/(?:voiture|course|bagnole|rennwagen|rennspiel|balap\s*mobil|araba\s*yarisi)/i, ' car racing supercar game '],
  [/(?:ville\s*ouverte|kota\s*terbuka|suc\s*sehri)/i, ' open_world_gta crime city sandbox game '],
  [/(?:tir|guerre|epee|kampf|schiessen|tembak|perang|savas)/i, ' shooter combat fighting game '],
  [/(?:calculatrice|rechner|kalkulator|hesap\s*makinesi)/i, ' calculator web app '],
  [/(?:meteo|wetter|cuaca|hava\s*durumu)/i, ' weather forecast web app '],
  [/(?:jeu|spiel|permainan|oyun)/i, ' playable game '],
];

export function normalizeMultilingualPrompt(prompt: string): string {
  const raw = (prompt || '').trim();
  if (!raw) return '';
  let semanticTail = '';
  for (const [rx, tokens] of MULTILINGUAL_LEXICON) {
    if (rx.test(raw)) {
      semanticTail += tokens;
    }
  }
  return `${raw} ${semanticTail}`.toLowerCase().replace(/\s+/g, ' ').trim();
}

const GAME_KEYWORDS: Array<{
  category: UniversalProjectCategory;
  subArchetype: UniversalSubArchetype;
  rx: RegExp;
  title: string;
}> = [
  {
    category: 'puzzle',
    subArchetype: 'snake',
    rx: /\b(snake|serpent|slither|worm)\b/i,
    title: 'Neon Venom Snake',
  },
  {
    category: 'runner',
    subArchetype: 'flappy',
    rx: /\b(flappy|flap|bird fly|jetpack fly)\b/i,
    title: 'Sky Wing Flappy Rush',
  },
  {
    category: 'puzzle',
    subArchetype: 'brick_breaker',
    rx: /\b(brick ?breaker|breakout|arkanoid|pong|paddle ball)\b/i,
    title: 'Hyper Brick Breaker',
  },
  {
    category: 'sandbox',
    subArchetype: 'open_world_gta',
    rx: /\b(open_world_gta|gta(?:\s*[vvi0-9]+)?|grand\s*theft(?:\s*auto)?|vice\s*city|san\s*andreas|crime\s*city|desi\s*crime|gangster|mafia|free\s*roam\s*city|city\s*sandbox|chor\s*police|open[- ]?world\s*(?:city|action|crime|game))\b/i,
    title: 'Neon Vice Open World',
  },
  {
    category: 'sandbox',
    subArchetype: 'voxel_sandbox',
    rx: /\b(voxel_sandbox|minecraft|voxel|block\s*craft|block\s*builder|craft\s*world|cube\s*world|mine\s*and\s*build|block\s*world)\b/i,
    title: 'Voxel Craft 3D World',
  },
  {
    category: 'sandbox',
    subArchetype: 'sandbox_world',
    rx: /\b(farm(?:ing)?|tractor|kheti|kisan|harvest|crop|barn|ranch|village\s*life|tycoon)\b/i,
    title: 'Countryside Farm & Tractor 3D',
  },
  {
    category: 'sandbox',
    subArchetype: 'sandbox_world',
    rx: /\b(pirate|ship\s*battle|naval|boat|yacht|sail(?:ing)?|submarine|naav|samundar)\b/i,
    title: 'Ocean Voyage & Pirate Seas',
  },
  {
    category: 'racing',
    subArchetype: 'supercar',
    rx: /\b(rac(?:e|ing)|drift|car|supercar|formula|f1|kart|rally|highway|traffic|motorcycle|motorbike|superbike|bike|ducati|harley|ktm|driving|open[- ]world driv|lamborghini|ferrari|bugatti|porsche|supra|mustang|bmw|thar|truck|bus|train|locomotive|off[- ]?road|jeep)\b/i,
    title: 'Apex Supercar Circuit',
  },
  {
    category: 'shooter',
    subArchetype: 'tank_war',
    rx: /\b(tank_war|tank|panzer|artillery|armored\s*war|world\s*of\s*tanks|battle\s*tank)\b/i,
    title: 'Iron Vanguard Tank War',
  },
  {
    category: 'shooter',
    subArchetype: 'fps_shooter',
    rx: /\b(fps|first[- ]?person shoot|sniper|call of duty|valorant|counter[- ]?strike|free\s*fire|pubg|bgmi|halo|doom)\b/i,
    title: 'Vanguard FPS Tactical Strike',
  },
  {
    category: 'shooter',
    subArchetype: 'space_shooter',
    rx: /\b(space invader|starfighter|galaga|space shoot|alien shoot|galaxy shoot|star wars|spaceship)\b/i,
    title: 'Starfighter Orbital Strike',
  },
  {
    category: 'shooter',
    subArchetype: 'shooter_2d',
    rx: /\b(shoot(?:er|ing)?|tps|gun|blaster|laser|battle royale|combat|turret|warfare)\b/i,
    title: 'Vanguard Combat Strike',
  },
  {
    category: 'survival',
    subArchetype: 'horror_survival',
    rx: /\b(horror_survival|horror|granny|fnaf|backrooms|slender|haunted|ghost|nightmare|scary|escape\s*house|monster\s*house)\b/i,
    title: 'Midnight Manor Escape',
  },
  {
    category: 'survival',
    subArchetype: 'zombie_survival',
    rx: /\b(zombie|undead|apocalypse|monster|dinosaur|t-?rex|trex|raptor|dragon|wyvern|surviv(?:al|e)|island|forest|craft|horde|wilderness)\b/i,
    title: 'Dawn Horizon Survival',
  },
  {
    category: 'runner',
    subArchetype: 'parkour',
    rx: /\b(endless runner|runner|parkour|subway(?:\s*surfer)?|temple(?:\s*run)?|rooftop|vault|dash|sprint|obstacle|obby|spider[- ]?man|spiderman|web[- ]?swing)\b/i,
    title: 'Skyline Vault Parkour',
  },
  {
    category: 'fighting',
    subArchetype: 'knight_duel',
    rx: /\b(fight(?:ing|er)?|duel|brawl|arena|gladiator|knight|sword|samurai|ninja|martial|boxing|karate|superhero|batman|iron\s?man|superman|avengers|hero|wwe)\b/i,
    title: 'Titan Arena Combat',
  },
  {
    category: 'sports',
    subArchetype: 'cricket',
    rx: /\b(cricket|ipl|batting|wicket)\b/i,
    title: 'Pro Stadium Cricket',
  },
  {
    category: 'sports',
    subArchetype: 'soccer',
    rx: /\b(soccer|football|fifa|goal|penalty|world cup|premier league)\b/i,
    title: 'Pro Stadium Football',
  },
  {
    category: 'sports',
    subArchetype: 'basketball',
    rx: /\b(sport|basketball|nba|dunk|tennis|golf|hockey|baseball|bowling)\b/i,
    title: 'Champions Stadium Pro',
  },
  {
    category: 'simulator',
    subArchetype: 'flight_sim',
    rx: /\b(flight|pilot|plane|jet|airplane|helicopter|chopper|rocket|fly(?:ing)?\s*sim|aero)\b/i,
    title: 'Aero Flight & Air Combat Sim',
  },
  {
    category: 'platformer',
    subArchetype: 'platformer_2d',
    rx: /\b(platformer|side[- ]?scroller|jump|mario|ledge|coin collect|sonic)\b/i,
    title: 'Horizon Jump Obby',
  },
  {
    category: 'puzzle',
    subArchetype: 'maze_puzzle',
    rx: /\b(puzzle|maze|labyrinth|match|tile|logic|memory|tetris|sudoku|sokoban|riddle|chess)\b/i,
    title: 'Prism Labyrinth 3D',
  },
  {
    category: 'sandbox',
    subArchetype: 'sandbox_world',
    rx: /\b(sandbox|open[- ]world|explore|builder|world|playground|free roam|roblox)\b/i,
    title: 'Infinite Horizon Sandbox',
  },
];

const APP_CATEGORIES = new Set<UniversalProjectCategory>([
  'calculator',
  'todo',
  'drawing',
  'beatmaker',
  'photo_editor',
  'dashboard',
  'timer',
  'quiz',
  'notes',
  'converter',
  'password_gen',
  'custom_app',
]);

export function isWebAppCategory(cat: UniversalProjectCategory): boolean {
  return APP_CATEGORIES.has(cat);
}

const STOP_WORDS = new Set([
  'make',
  'build',
  'create',
  'generate',
  'design',
  'write',
  'develop',
  'app',
  'webapp',
  'website',
  'game',
  'play',
  'playable',
  'ultra',
  'realistic',
  'real',
  'threejs',
  'three',
  'canvas',
  'html',
  'html5',
  'with',
  'that',
  'this',
  'from',
  'into',
  'for',
  'and',
  'the',
  'a',
  'an',
  'please',
  'want',
  'like',
  'studio',
  'pro',
  'mode',
  'using',
]);

export function extractPromptKeywords(prompt: string): string[] {
  const words = (prompt || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return Array.from(new Set(words)).slice(0, 6);
}

function deriveNiceTitle(prompt: string, fallback: string): string {
  const cleaned = prompt
    .replace(
      /^(?:(?:please|can you|i want to|make me|build me|build|create|make|generate|design|an?|the|with|ultra[- ]?realistic|3d|2d|web\s?app)\s+)+/i,
      ''
    )
    .replace(/\b(please|right now|for me)\b/gi, '')
    .replace(/(?:बनाओ|बनाएं|banavo|banao)\s*$/iu, '')
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return fallback;
  const words = cleaned.split(' ').filter(Boolean).slice(0, 5);
  while (
    words.length > 2 &&
    /^(in|on|at|with|for|of|by|to|from|and|the|a|an)$/i.test(words[words.length - 1])
  ) {
    words.pop();
  }
  if (words.length === 0) return fallback;
  if (words.length === 1 && words[0].length < 3) return fallback;
  const result = words
    .map((w) => {
      if (/^(gta|fps|tps|ai|vr|ar|f1|nba|fifa|rpg|3d|2d)$/i.test(w)) return w.toUpperCase();
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    })
    .join(' ');
  if (/^GTA(?:\s+[0-9]+)?$/i.test(result)) {
    return `${result} Open-World City`;
  }
  return result;
}

function detectColorPreference(
  lower: string,
  prevPrimary?: string,
  prevAccent?: string
): { primaryColor: string; accentColor: string } {
  if (/\b(red|crimson|ferrari|scarlet|flame|spider)\b/.test(lower)) {
    return { primaryColor: '#dc2626', accentColor: '#f59e0b' };
  }
  if (/\b(gold|golden|royal|amber|luxury|watch|jewelry|fragrance|couture)\b/.test(lower)) {
    return { primaryColor: '#b45309', accentColor: '#eab308' };
  }
  if (/\b(emerald|green|forest|nature|jade|zombie|football|soccer|botanical|spa|wellness|organic|yoga|tea)\b/.test(lower)) {
    return { primaryColor: '#15803d', accentColor: '#84cc16' };
  }
  if (/\b(purple|violet|magenta|synthwave|cyber|music|audio|studio)\b/.test(lower)) {
    return { primaryColor: '#7c3aed', accentColor: '#22d3ee' };
  }
  if (/\b(orange|sunset|tangerine|desert|mars|basketball|restaurant|cafe|coffee|bakery|bistro|pizza|food|kitchen|dining)\b/.test(lower)) {
    return { primaryColor: '#c2410c', accentColor: '#f59e0b' };
  }
  if (/\b(architect|brutalist|editorial|gallery|real estate|minimal|portfolio|agency)\b/.test(lower)) {
    return { primaryColor: '#e11d48', accentColor: '#fb7185' };
  }
  if (/\b(cyan|blue|cobalt|ice|ocean)\b/.test(lower)) {
    return { primaryColor: '#0284c7', accentColor: '#38bdf8' };
  }
  return {
    primaryColor: prevPrimary || '#2563eb',
    accentColor: prevAccent || '#06b6d4',
  };
}

function detectThemeMode(
  lower: string,
  isApp: boolean,
  category: UniversalProjectCategory,
  subArchetype: UniversalSubArchetype,
  prevTheme?: UniversalThemeMode
): UniversalThemeMode {
  if (/\b(light theme|light mode|white ui|clean light|paper|minimal|swiss|bakery|cafe|bistro|spa|wellness|yoga|organic)\b/.test(lower)) {
    return 'studio_light';
  }
  if (/\b(dark mode|dark theme|obsidian|studio dark|luxury|watch|fragrance)\b/.test(lower)) {
    return 'studio_dark';
  }
  if (/\b(neon|night|midnight|dark cyberpunk|cyberpunk|cyber|horror|zombie|space|galaxy|mars|synthwave|sci-?fi|futuristic)\b/.test(lower)) {
    return /\b(cyber|space|galaxy|sci-?fi|futuristic|fps|shooter)\b/.test(lower) ? 'cyber' : 'neon_night';
  }
  if (/\b(sunset|golden hour|dusk|evening|desert|canyon|vice\s*city|miami|samurai|gladiator|colosseum)\b/.test(lower)) {
    return 'sunset';
  }
  if (/\b(daylight|sunny|bright|outdoor|beach|island|tropical|stadium|soccer|football|park|cricket)\b/.test(lower)) {
    return 'daylight';
  }
  if (/\b(emerald|forest|jungle|dino|dragon|survival|minecraft|voxel)\b/.test(lower)) {
    return 'emerald';
  }
  if (prevTheme) return prevTheme;

  // Genre & App-specific realistic atmospheric defaults (never identical backgrounds!)
  if (isApp) {
    if (
      subArchetype === 'beatmaker' ||
      subArchetype === 'piano' ||
      subArchetype === 'music_player' ||
      subArchetype === 'drawing' ||
      subArchetype === 'photo_editor' ||
      subArchetype === 'timer' ||
      subArchetype === 'clock_app' ||
      subArchetype === 'quiz' ||
      subArchetype === 'typing_test' ||
      subArchetype === 'tic_tac_toe' ||
      subArchetype === 'memory_match' ||
      subArchetype === 'color_studio' ||
      subArchetype === 'fitness'
    ) {
      return 'studio_dark';
    }
    if (subArchetype === 'portfolio_site') {
      if (/\b(tech|saas|cyber|gaming|audio|fintech|store|shop|sneaker|boutique)\b/.test(lower)) {
        return 'studio_dark';
      }
      return 'studio_light';
    }
    return 'studio_light';
  }

  if (subArchetype === 'open_world_gta' || subArchetype === 'knight_duel') return 'sunset';
  if (subArchetype === 'fps_shooter' || subArchetype === 'space_shooter' || subArchetype === 'shooter_2d') return 'cyber';
  if (subArchetype === 'zombie_survival' || subArchetype === 'horror_survival') return 'neon_night';
  if (subArchetype === 'tank_war') return 'sunset';
  if (category === 'survival' || subArchetype === 'voxel_sandbox') return 'emerald';
  return 'daylight';
}

function detectWorldBiome(
  lower: string,
  category: UniversalProjectCategory,
  subArchetype: UniversalSubArchetype
): UniversalWorldBiome {
  if (/\b(space|mars|moon|galaxy|orbit|planet|cosmos|starship|alien)\b/.test(lower) || subArchetype === 'space_shooter') {
    return 'space';
  }
  if (/\b(snow|winter|ice|arctic|glacier|blizzard|mountain peak|ski)\b/.test(lower)) {
    return 'snow_peak';
  }
  if (/\b(beach|island|ocean|sea|coast|coastal|tropical|water|boat|pirate|ship|vice\s*city|miami)\b/.test(lower)) {
    return 'coastal';
  }
  if (/\b(desert|sand|dune|canyon|egypt|pyramid|army|military)\b/.test(lower) || subArchetype === 'tank_war') {
    return 'desert';
  }
  if (/\b(stadium|pitch|field|soccer|football|basketball|court|match|cricket)\b/.test(lower) || category === 'sports') {
    return 'stadium';
  }
  if (/\b(colosseum|arena|gladiator|dojo|knight|medieval|castle|samurai|ninja)\b/.test(lower) || category === 'fighting') {
    return 'colosseum';
  }
  if (/\b(forest|jungle|woods|park|nature|trees|dino|dinosaur|dragon|farm|farming|tractor|village|kheti|crop|barn|ranch)\b/.test(lower)) {
    return 'forest';
  }
  if (/\b(cyber|neon grid|matrix|synthwave|tron|sci-?fi|futuristic|fps|sniper|valorant|halo)\b/.test(lower)) {
    return 'cyber_grid';
  }
  if (/\b(zombie|survival|minecraft|voxel)\b/.test(lower) || category === 'survival' || subArchetype === 'voxel_sandbox') {
    return 'forest';
  }
  if (/\b(city|street|highway|town|rooftop|urban|traffic|subway)\b/.test(lower) || category === 'racing' || category === 'runner') {
    return 'city';
  }
  return 'city';
}

/**
 * Determines whether a prompt submitted inside an existing active session is an
 * incremental tweak ("Add rain", "Switch to dark mode") vs a completely new build request.
 */
export function isIncrementalTweakPrompt(
  prompt: string,
  prevState?: UniversalProjectState | null
): boolean {
  if (!prevState) return false;
  const raw = (prompt || '').trim();
  const lower = normalizeMultilingualPrompt(raw);
  if (!lower) return true;

  // Explicit fresh build commands always start a brand-new project (do NOT reset on "create a new level / boss / map / car / weapon")
  if (
    /\b(new game|another game|different game|start over|reset game|from scratch|naya game|dusra game|new app|another app|different app|new website|naya app|dusra app|instead of this|switch to (?:a )?new|completely different)\b/i.test(
      lower
    ) ||
    /\b(make a new|build a new|create a new|generate a new)\s+(?:ultra[- ]?realistic\s+)?(?:3d\s+|2d\s+)?(?:game|app|webapp|website|site|project|world)\b/i.test(
      lower
    )
  ) {
    return false;
  }

  const matchedApp = WEB_APP_KEYWORDS.find((k) => k.rx.test(lower));
  const matchedGame = GAME_KEYWORDS.find((k) => k.rx.test(lower));
  const prevWasApp = isWebAppCategory(prevState.category);

  // Explicit upgrade / edit / add intent anywhere in the prompt (English, Hindi, Hinglish)
  const strongUpgradeVerb =
    /\b(upgrade|update|improve|enhance|modify|tweak|patch|fix|polish|refine|rework|redesign|revamp|overhaul|extend|expand|optimize|buff|nerf|level\s*\d+|next level|new level|new map|new stage|new boss|new car|new weapon|new mode|new feature|new enemy|new enemies|boss fight|better graphics|more realistic|ultra realistic graphics|realistic graphics|hd graphics|4k graphics|rtx|graphics|add|also add|include|enable|switch|change|make it|make the|make this|give me|give it|put|spawn|attach|equip|unlock|increase|reduce|more|less|harder|easier|faster|slower|bigger|smaller|taller|wider|darker|brighter|smoother|cooler|cleaner|better|apply|set|turn on|turn off|toggle|keep the|same game|existing game|current game|this game|this app|current app|in this|to this|inside|detail|details|detailed|badhao|sudhar|udgrade|upgarde|isme|iss game|iss app|yeh game|ye game|yeh app|ye app|dal do|daal do|laga do|jodo|karo|kar do|aur|jyada|mast|theek|sahi|behtar)\b/i.test(
      lower
    );
  const gameFeatureNoun =
    /\b(drift|smoke|flames?|fire|police chase|wanted|shield|boost|nitro|turbo|power-?ups?|coins?|missions?|checkpoints?|lag|bugs?|float(?:ing)?|clip(?:ping)?|stiff|recoil|sfx|vfx|fx|hud|minimap|radar|shadows?|reflections?|lighting|particles?|rainy?|foggy?|snowy?|stormy?)\b/i.test(
      lower
    );
  const matchesDifferentGameGenre = Boolean(
    matchedGame &&
      !prevWasApp &&
      (matchedGame.category !== prevState.category || matchedGame.subArchetype !== prevState.subArchetype)
  );
  const explicitUpgradeIntent =
    strongUpgradeVerb || (!matchedApp && !matchesDifferentGameGenre && gameFeatureNoun);

  if (explicitUpgradeIntent) {
    // Only reset if user explicitly asked to switch from a game into a standalone web app/website
    const explicitSwitchToWebApp =
      /\b(new app|web ?app|website|switch to (?:an? )?(?:app|website)|turn.*into (?:an? )?(?:app|website)|instead of (?:the )?game)\b/i.test(
        lower
      );
    if (matchedApp && !prevWasApp && explicitSwitchToWebApp) {
      return false;
    }
    // Only reset if user explicitly asked to switch from a web app into a standalone game
    const explicitSwitchToGame =
      /\b(new game|3d game|2d game|switch to (?:a )?game|turn.*into (?:a )?game|instead of (?:the )?app)\b/i.test(
        lower
      );
    if (matchedGame && prevWasApp && explicitSwitchToGame) {
      return false;
    }
    return true;
  }

  // Only treat matchedApp/matchedGame as a fresh build when user uses standalone creation verbs OR clearly switches genre/domain
  const hasFreshCreationVerb =
    /\b(make an?|build an?|create an?|generate an?|design an?|banao)\b/i.test(lower);
  const mentionsSameProjectContext =
    /\b(it|its|this|same|current|existing|here|also|plus)\b/i.test(lower);

  if (
    matchedApp &&
    (matchedApp.category !== prevState.category || matchedApp.subArchetype !== prevState.subArchetype) &&
    (hasFreshCreationVerb || !mentionsSameProjectContext)
  ) {
    return false;
  }
  if (
    matchedGame &&
    (matchedGame.category !== prevState.category || matchedGame.subArchetype !== prevState.subArchetype) &&
    (hasFreshCreationVerb || (!prevWasApp && !mentionsSameProjectContext))
  ) {
    return false;
  }

  // Distinct subject entity words signal a fresh build when there's NO explicit upgrade intent or same-project pronoun
  const subjectTokenMatch = lower.match(
    /\b(dragon|dinosaur|trex|t-rex|bike|motorcycle|ducati|pirate|ship|boat|train|tractor|farm|farming|village|kheti|cooking|kitchen|restaurant|chef|hospital|school|spiderman|spider-man|batman|ironman|cricket|football|soccer|zombie|granny|horror|ghost|bhoot|minecraft|gta|tank|helicopter|lamborghini|ferrari|knight|samurai|ninja|archery|bow|shark|submarine|calculator|weather|piano|beatmaker|music|fitness|workout|timer|pomodoro|clock|quiz|notes|converter|password|portfolio|tic|memory|typing|palette|kanban|fullstack|full-stack|express|sqlite|database|backend)\b/
  );
  if (
    subjectTokenMatch &&
    !mentionsSameProjectContext &&
    !(prevState.rawPrompt || '').toLowerCase().includes(subjectTokenMatch[1])
  ) {
    return false;
  }

  // Modifier-only or descriptive enhancement prompts (up to 24 words) inside an existing project
  const words = raw.toLowerCase().split(/\s+/);
  const modifierOnlyRx =
    /\b(rain|rainy|snow|snowy|mist|fog|foggy|night|sunset|daylight|dark mode|light mode|faster|turbo|nitro|speed|shake|combo|multiplier|boost|trail|particle|neon|crimson|emerald|purple|gold|more rival|hardcore|camera|first-person|third-person|isometric|harder|easier|level|boss|multiplayer|realistic|ultra|hd|sky|trees|buildings|roads?|water|lights?|shadows?|drift|smoke|flames?|police|helicopter|music|sound|hud|minimap|fps|controls?|mobile|touch|menu|shop|garage)\b/;
  if (words.length <= 24 && modifierOnlyRx.test(lower) && !hasFreshCreationVerb) {
    return true;
  }

  // Only treat uncategorized prompts as upgrades if the user explicitly references the current project
  if (mentionsSameProjectContext && !hasFreshCreationVerb && !(matchedApp && !prevWasApp) && !(matchedGame && prevWasApp)) {
    return true;
  }

  return false;
}

export function parseUniversalPrompt(
  prompt: string,
  engine: GameTargetEngine | 'auto',
  mode: StudioCreationMode | 'auto',
  difficulty: GameDifficulty,
  prevState?: UniversalProjectState | null
): UniversalProjectState {
  const text = (prompt || '').trim();
  const lower = normalizeMultilingualPrompt(text);

  const incremental = isIncrementalTweakPrompt(text, prevState);
  const matchedApp = WEB_APP_KEYWORDS.find((k) => k.rx.test(lower));
  const matchedGame = GAME_KEYWORDS.find((k) => k.rx.test(lower));

  const explicitNewAppIntent =
    /\b(web ?app|website|site|landing page|dashboard|tracker|manager|planner|tool|utility|calculator|converter|journal|notes app|portfolio|store|shop|crm|kanban|calendar|form|resume|blog|menu|clock|alarm|player|picker|generator)\b/i.test(
      lower
    ) && !matchedGame;
  const explicitNewGameIntent =
    Boolean(matchedGame) ||
    /\b(game|3d game|2d game|arcade|playable|boss fight|parkour|obby|level|enemy|enemies|monsters|bullets|weapons|race car)\b/i.test(
      lower
    );

  let category: UniversalProjectCategory;
  let subArchetype: UniversalSubArchetype;
  let fallbackTitle: string;

  if (incremental && prevState) {
    category = prevState.category;
    subArchetype = prevState.subArchetype || (isWebAppCategory(prevState.category) ? 'custom_app' : 'supercar');
    fallbackTitle = prevState.title;
  } else if (
    matchedApp &&
    (matchedApp.subArchetype === 'tic_tac_toe' ||
      matchedApp.subArchetype === 'memory_match' ||
      matchedApp.subArchetype === 'typing_test') &&
    !/\b3d\b/.test(lower)
  ) {
    category = matchedApp.category;
    subArchetype = matchedApp.subArchetype;
    fallbackTitle = matchedApp.title;
  } else if (matchedGame && !matchedApp) {
    category = matchedGame.category;
    subArchetype = matchedGame.subArchetype;
    fallbackTitle = matchedGame.title;
  } else if (matchedApp && !matchedGame) {
    category = matchedApp.category;
    subArchetype = matchedApp.subArchetype;
    fallbackTitle = matchedApp.title;
  } else if (matchedGame && matchedApp) {
    if (mode === 'webapp' || engine === 'webapp' || /\b(app|website|tool|board|tracker)\b/.test(lower)) {
      category = matchedApp.category;
      subArchetype = matchedApp.subArchetype;
      fallbackTitle = matchedApp.title;
    } else {
      category = matchedGame.category;
      subArchetype = matchedGame.subArchetype;
      fallbackTitle = matchedGame.title;
    }
  } else if (explicitNewGameIntent) {
    category = /\b(fly|plane|jet)\b/.test(lower)
      ? 'simulator'
      : /\b(sword|fight|hero|monster)\b/.test(lower)
        ? 'fighting'
        : /\b(2d|arcade)\b/.test(lower)
          ? 'shooter'
          : 'sandbox';
    subArchetype =
      category === 'simulator'
        ? 'flight_sim'
        : category === 'fighting'
          ? 'knight_duel'
          : category === 'shooter'
            ? 'shooter_2d'
            : 'sandbox_world';
    fallbackTitle = deriveNiceTitle(text, 'NEXORA Interactive Adventure');
  } else if (mode === 'webapp' || engine === 'webapp' || explicitNewAppIntent) {
    category = 'custom_app';
    subArchetype = /\b(website|site|landing|portfolio|agency|shop|store|cafe|restaurant|blog|resume)\b/.test(lower)
      ? 'portfolio_site'
      : 'custom_app';
    fallbackTitle = deriveNiceTitle(text, 'Custom Interactive Workspace');
  } else {
    category = mode === 'game2d' || engine === 'canvas2d' ? 'shooter' : 'sandbox';
    subArchetype = mode === 'game2d' || engine === 'canvas2d' ? 'shooter_2d' : 'sandbox_world';
    fallbackTitle = deriveNiceTitle(text, 'Horizon 3D World');
  }

  const prevWasAppState = Boolean(incremental && prevState && (isWebAppCategory(prevState.category) || prevState.engine === 'webapp'));
  const asksFullStack =
    (!incremental || prevWasAppState || Boolean(prevState?.isFullStack)) &&
    !matchedGame &&
    (subArchetype === 'fullstack_app' ||
      /\b(full[- ]?stack|fullstack|express(?:\s*api)?|sqlite|database|backend|rest\s*api|crud|api\s*server)\b/i.test(
        lower
      ));
  if (asksFullStack) {
    category = 'custom_app';
    subArchetype = 'fullstack_app';
  }

  const isApp =
    incremental && prevState
      ? prevWasAppState
      : isWebAppCategory(category) || subArchetype === 'tic_tac_toe' || asksFullStack;
  const asks2D =
    !isApp &&
    (/\b(2d|top-?down|side[- ]?scroller|pixel)\b/.test(lower) ||
      subArchetype === 'snake' ||
      subArchetype === 'flappy' ||
      subArchetype === 'brick_breaker' ||
      subArchetype === 'pong');
  const asksBlender = !isApp && /\b(blender|bpy|python 3d)\b/.test(lower);
  const asksUnity = !isApp && /\b(unity|unity3d|unity 6|urp|hdrp|c#\s*game)\b/.test(lower);
  const asksUnreal = !isApp && /\b(unreal|ue5|ue 5|unreal engine|lumen|nanite)\b/.test(lower);
  const asksVideo3D = !isApp && /\b(3d video|cutscene|animated movie|animated video|cinematic film)\b/.test(lower);

  let resolvedKind: StudioCreationMode;
  let resolvedEngine: GameTargetEngine;

  if (incremental && prevState) {
    const wantsConvertTo2D = /\b(convert|switch|make it)\s+(?:to\s+)?2d\b/i.test(lower);
    const wantsConvertTo3D = /\b(convert|switch|make it)\s+(?:to\s+)?3d\b/i.test(lower);
    const wantsBlenderUpgrade = /\b(export|switch|convert)\s+(?:to\s+)?blender\b/i.test(lower);
    const wantsUnityUpgrade = /\b(export|switch|convert|connect)\s+(?:to|with)?\s*unity\b/i.test(lower);
    const wantsUnrealUpgrade = /\b(export|switch|convert|connect)\s+(?:to|with)?\s*(?:unreal|ue5)\b/i.test(lower);

    if (wantsUnrealUpgrade && !isApp) {
      resolvedKind = prevState.kind;
      resolvedEngine = 'unreal';
    } else if (wantsUnityUpgrade && !isApp) {
      resolvedKind = prevState.kind;
      resolvedEngine = 'unity';
    } else if (wantsBlenderUpgrade && !isApp) {
      resolvedKind = prevState.kind;
      resolvedEngine = 'blender';
    } else if (wantsConvertTo2D && !isApp) {
      resolvedKind = 'game2d';
      resolvedEngine = 'canvas2d';
    } else if (wantsConvertTo3D && !isApp) {
      resolvedKind = 'game';
      resolvedEngine = 'threejs';
    } else {
      resolvedKind = prevState.kind;
      resolvedEngine = prevState.engine;
    }
  } else {
    if (isApp) {
      resolvedKind = 'webapp';
    } else if ((mode === 'video3d' || asksVideo3D) && !explicitNewGameIntent && !/\b(playable|2d|web ?app)\b/.test(lower)) {
      resolvedKind = 'video3d';
    } else if ((mode === 'game2d' || engine === 'canvas2d' || asks2D) && !/\b3d\b/.test(lower)) {
      resolvedKind = 'game2d';
    } else {
      resolvedKind = 'game';
    }

    if (resolvedKind !== 'game2d' && subArchetype !== 'tic_tac_toe') {
      if (subArchetype === 'shooter_2d') {
        subArchetype = /\b(space|alien|galaxy|star)\b/.test(lower) ? 'space_shooter' : 'fps_shooter';
      } else if (subArchetype === 'platformer_2d') {
        subArchetype = 'parkour';
      }
    }

    if (isApp) {
      resolvedEngine = 'webapp';
    } else if (resolvedKind === 'game2d') {
      resolvedEngine = 'canvas2d';
    } else if (engine === 'unreal' || asksUnreal) {
      resolvedEngine = 'unreal';
    } else if (engine === 'unity' || asksUnity) {
      resolvedEngine = 'unity';
    } else if (engine === 'blender' || asksBlender) {
      resolvedEngine = 'blender';
    } else {
      resolvedEngine = 'threejs';
    }
  }

  const isFreshTopic = !incremental;
  const title = isFreshTopic
    ? text.length >= 3
      ? deriveNiceTitle(text, fallbackTitle)
      : fallbackTitle
    : prevState?.title || fallbackTitle;

  const themeMode = detectThemeMode(
    lower,
    isApp,
    category,
    subArchetype,
    incremental ? prevState?.themeMode : undefined
  );
  const colors = detectColorPreference(
    lower,
    incremental ? prevState?.primaryColor : undefined,
    incremental ? prevState?.accentColor : undefined
  );
  const explicitBiomeMentioned =
    /\b(space|galaxy|mars|moon|asteroid|snow|winter|ice|arctic|glacier|beach|island|ocean|sea|coast|desert|sand|dune|stadium|pitch|colosseum|arena|dojo|forest|jungle|woods|cyber|neon grid|matrix|city|street|highway|urban)\b/.test(
      lower
    );
  const worldBiome =
    incremental && prevState?.worldBiome && !explicitBiomeMentioned
      ? prevState.worldBiome
      : detectWorldBiome(lower, category, subArchetype);

  let weather: UniversalProjectState['weather'] = incremental ? prevState?.weather || 'clear' : 'clear';
  if (/\b(rain|storm|wet|puddle|drizzle)\b/.test(lower)) weather = 'rain';
  else if (/\b(snow|blizzard|winter|frost)\b/.test(lower)) weather = 'snow';
  else if (/\b(mist|fog|volumetric|haze|atmospheric)\b/.test(lower)) weather = 'mist';
  else if (/\b(clear sky|no rain|sunny)\b/.test(lower)) weather = 'clear';

  const genericUpgradeCue =
    incremental &&
    /\b(upgrade|improve|enhance|polish|refine|better graphics|more realistic|ultra realistic|next level|level\s*\d+|boss)\b/i.test(
      lower
    );

  const baseSpeed =
    difficulty === 'Hardcore' ? 28 : difficulty === 'Relaxed' ? 18 : 23;
  const speedDelta = /\b(faster|speed|turbo|hyper|extreme|nitro)\b/.test(lower)
    ? 5
    : /\b(slower|slow down)\b/.test(lower)
      ? -3
      : genericUpgradeCue
        ? 2
        : 0;
  const playerSpeed =
    incremental && prevState
      ? Math.min(40, Math.max(14, prevState.playerSpeed + speedDelta))
      : baseSpeed + Math.max(0, speedDelta);

  const baseEnemies =
    difficulty === 'Hardcore' ? 9 : difficulty === 'Relaxed' ? 4 : 6;
  const extraEnemies = /\b(more enem|more rival|traffic|swarm|horde|wave|boss|level\s*\d+|next level)\b/.test(lower)
    ? 3
    : /\b(fewer|easier|less enem)\b/.test(lower)
      ? -2
      : genericUpgradeCue && (category === 'shooter' || category === 'survival' || category === 'fighting' || subArchetype === 'open_world_gta')
        ? 2
        : 0;
  const enemyCount =
    incremental && prevState
      ? Math.min(18, Math.max(2, prevState.enemyCount + extraEnemies))
      : Math.max(2, baseEnemies + extraEnemies);

  const hasBoostTrail =
    (incremental && Boolean(prevState?.hasBoostTrail)) ||
    Boolean(genericUpgradeCue && !isApp) ||
    /\b(boost|trail|nitro|spark|flame|glow|particle)\b/.test(lower) ||
    category === 'racing' ||
    subArchetype === 'space_shooter' ||
    subArchetype === 'flight_sim';

  const hasCameraShake =
    (incremental && Boolean(prevState?.hasCameraShake)) ||
    Boolean(genericUpgradeCue && !isApp) ||
    /\b(shake|impact|recoil|explosion|cinematic)\b/.test(lower);

  const hasComboMultiplier =
    (incremental && Boolean(prevState?.hasComboMultiplier)) ||
    Boolean(genericUpgradeCue && !isApp) ||
    /\b(combo|multiplier|streak|rival|score)\b/.test(lower);

  const cameraView: Exclude<GameCameraView, 'Auto'> =
    incremental &&
    prevState?.cameraView &&
    !/\b(first[- ]?person|fps|chase|isometric|third[- ]?person)\b/.test(lower)
      ? prevState.cameraView
      : subArchetype === 'open_world_gta' || subArchetype === 'voxel_sandbox' || subArchetype === 'tank_war'
        ? 'Third-Person'
        : subArchetype === 'parkour' && !/\b(first[- ]?person|fps)\b/.test(lower)
          ? 'Third-Person'
          : inferAutoGameCamera(lower || category);

  const upgradesSet = new Set<string>(incremental ? prevState?.upgrades || [] : []);
  if (incremental && prevState && text) {
    upgradesSet.add(text);
  }

  const featuresSet = new Set<string>(incremental ? prevState?.features || [] : []);
  if (weather !== 'clear') featuresSet.add(`${weather} weather`);
  if (hasBoostTrail) featuresSet.add('boost trail FX');
  if (hasCameraShake) featuresSet.add('camera shake');
  if (hasComboMultiplier) featuresSet.add('combo multiplier');
  if (resolvedKind === 'video3d') featuresSet.add('cinematic orbit cut');

  // Detail-scaled feature extraction so longer, explained prompts inject concrete mechanics & FX
  const detailFeatureMatchers: Array<[RegExp, string]> = [
    [/\b(drift|tire smoke|skid)\b/i, 'drift smoke & skid FX'],
    [/\b(police|cop|wanted|chase|siren)\b/i, 'police pursuit AI'],
    [/\b(boss|titan|dragon boss|mega)\b/i, 'boss encounter wave'],
    [/\b(shield|armor|invincib|power-?up)\b/i, 'shield & power-ups'],
    [/\b(nitro|turbo|afterburner|overdrive)\b/i, 'turbo nitro burst'],
    [/\b(minimap|radar|gps|compass)\b/i, 'live minimap radar'],
    [/\b(mission|quest|objective|checkpoint|stage)\b/i, 'mission checkpoints'],
    [/\b(reflection|puddle|wet|rtx|ultra realistic|hd|4k)\b/i, 'enhanced PBR reflections'],
    [/\b(helicopter|chopper|jet|drone|aircraft)\b/i, 'aerial patrols'],
    [/\b(headlight|neon|glow|spotlight|volumetric)\b/i, 'volumetric light cones'],
    [/\b(sound|music|audio|sfx|engine roar|synth)\b/i, 'procedural Web Audio SFX'],
    [/\b(coin|gem|ring|loot|treasure|pickup)\b/i, 'collectible reward pickups'],
    [/\b(explosion|blast|fire|flame|spark)\b/i, 'dynamic explosion & flame VFX'],
  ];
  for (const [rx, label] of detailFeatureMatchers) {
    if (rx.test(lower)) featuresSet.add(label);
  }

  const promptKeywords = extractPromptKeywords(text);
  const mergedKeywords =
    incremental && prevState
      ? Array.from(new Set([...(prevState.promptKeywords || []), ...promptKeywords])).slice(0, 20)
      : promptKeywords;
  const combinedRawPrompt =
    incremental && prevState?.rawPrompt
      ? prevState.rawPrompt.toLowerCase().includes(text.toLowerCase()) || !text
        ? prevState.rawPrompt
        : `${prevState.rawPrompt} | ${text}`.slice(0, 1200)
      : text || prevState?.rawPrompt || title;

  return {
    category,
    subArchetype,
    worldBiome,
    kind: resolvedKind,
    engine: resolvedEngine,
    title,
    rawPrompt: combinedRawPrompt,
    promptKeywords: mergedKeywords.length > 0 ? mergedKeywords : prevState?.promptKeywords || [],
    themeMode:
      subArchetype === 'horror_survival' &&
      !incremental &&
      !/\b(daylight|sunny|bright)\b/.test(lower)
        ? 'neon_night'
        : themeMode,
    cameraView,
    difficulty,
    weather,
    primaryColor: colors.primaryColor,
    accentColor: colors.accentColor,
    playerSpeed,
    enemyCount,
    hasBoostTrail,
    hasCameraShake,
    hasComboMultiplier,
    upgrades: Array.from(upgradesSet),
    features: Array.from(featuresSet),
    promptHistory: incremental && prevState ? [...prevState.promptHistory, text].filter(Boolean) : [text].filter(Boolean),
    ...(asksFullStack || (incremental && prevState?.isFullStack) ? { isFullStack: true } : {}),
  };
}

function hexToRgbFloatTuple(hex: string): string {
  const clean = (hex || '#2563eb').replace('#', '');
  if (clean.length !== 6) return '(0.15, 0.39, 0.92, 1.0)';
  const r = (parseInt(clean.slice(0, 2), 16) / 255).toFixed(3);
  const g = (parseInt(clean.slice(2, 4), 16) / 255).toFixed(3);
  const b = (parseInt(clean.slice(4, 6), 16) / 255).toFixed(3);
  return `(${r}, ${g}, ${b}, 1.0)`;
}

export function synthesizeCompleteBlenderPython(state: UniversalProjectState): string {
  const safeTitle = state.title.replace(/["\\]/g, '');
  const primaryTuple = hexToRgbFloatTuple(state.primaryColor);
  const accentTuple = hexToRgbFloatTuple(state.accentColor);
  const isNight = state.themeMode === 'neon_night' || state.themeMode === 'cyber' || state.themeMode === 'studio_dark';
  const skyColor = isNight ? '(0.02, 0.04, 0.10)' : '(0.48, 0.72, 0.94)';
  const sunEnergy = isNight ? '1.8' : '4.5';
  const isRacing = state.category === 'racing';

  return `# NEXORA Zero-Credit Studio — Complete Blender Python (bpy) Scene Script
# Title: ${safeTitle}
# Category: ${state.category} (${state.subArchetype || '3d'}) | Biome: ${state.worldBiome || 'city'} | Theme: ${state.themeMode}
# Run inside Blender -> Scripting workspace -> Run Script

import bpy
import math
from mathutils import Vector


def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for datablock in (bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras):
        for item in list(datablock):
            if item.users == 0:
                datablock.remove(item)


def make_pbr_material(name, base_color, metallic=0.25, roughness=0.35, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = base_color
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if "Emission Color" in bsdf.inputs and emission is not None:
            bsdf.inputs["Emission Color"].default_value = emission
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def setup_world_and_lighting():
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE_NEXT' if hasattr(bpy.types, 'ShaderNodeEeveeSpecular') else 'BLENDER_EEVEE'
    scene.frame_start = 1
    scene.frame_end = 240
    scene.render.fps = 30

    world = scene.world or bpy.data.worlds.new("NEXORA_World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (*${skyColor}, 1.0)
        bg.inputs[1].default_value = 1.15

    sun_data = bpy.data.lights.new(name="Sun_Key", type='SUN')
    sun_data.energy = ${sunEnergy}
    sun_obj = bpy.data.objects.new(name="Sun_Key", object_data=sun_data)
    scene.collection.objects.link(sun_obj)
    sun_obj.location = (16.0, -18.0, 26.0)
    sun_obj.rotation_euler = (math.radians(48), math.radians(15), math.radians(32))

    rim_data = bpy.data.lights.new(name="Rim_Accent", type='AREA')
    rim_data.energy = 850.0
    rim_data.color = ${accentTuple}[:3]
    rim_obj = bpy.data.objects.new(name="Rim_Accent", object_data=rim_data)
    scene.collection.objects.link(rim_obj)
    rim_obj.location = (-8.0, 10.0, 7.0)
    rim_obj.rotation_euler = (math.radians(65), 0.0, math.radians(-135))


def build_environment(mats):
    bpy.ops.mesh.primitive_plane_add(size=140.0, location=(0.0, 0.0, 0.0))
    ground = bpy.context.active_object
    ground.name = "Ground_Arena"
    ground.data.materials.append(mats["ground"])

    for i in range(12):
        angle = (i / 12.0) * math.tau
        radius = 24.0
        px = math.cos(angle) * radius
        py = math.sin(angle) * radius
        height = 4.5 + (i % 3) * 2.2
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(px, py, height * 0.5))
        pillar = bpy.context.active_object
        pillar.name = f"Landmark_Pillar_{i:02d}"
        pillar.scale = (1.6, 1.6, height)
        bpy.ops.object.modifier_add(type='BEVEL')
        pillar.modifiers["Bevel"].width = 0.08
        pillar.data.materials.append(mats["pillar"])

    for i in range(6):
        ring_y = -18.0 + i * 7.5
        bpy.ops.mesh.primitive_torus_add(
            major_radius=1.1,
            minor_radius=0.14,
            location=(math.sin(i * 0.9) * 4.5, ring_y, 1.8)
        )
        ring = bpy.context.active_object
        ring.name = f"Energy_Ring_{i:02d}"
        ring.rotation_euler = (math.radians(90), 0.0, 0.0)
        ring.data.materials.append(mats["accent"])
        ring.rotation_euler.z = 0.0
        ring.keyframe_insert(data_path="rotation_euler", frame=1)
        ring.rotation_euler.z = math.tau * 2.0
        ring.keyframe_insert(data_path="rotation_euler", frame=240)


def build_hero_assembly(mats):
    hero_root = bpy.data.objects.new("Hero_Root", None)
    bpy.context.scene.collection.objects.link(hero_root)

    if ${isRacing ? 'True' : 'False'}:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 0.62))
        chassis = bpy.context.active_object
        chassis.name = "Car_Chassis"
        chassis.scale = (2.1, 4.4, 0.68)
        bpy.ops.object.modifier_add(type='BEVEL')
        chassis.modifiers["Bevel"].width = 0.12
        chassis.modifiers["Bevel"].segments = 3
        chassis.data.materials.append(mats["primary"])
        chassis.parent = hero_root

        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, -0.25, 1.18))
        cabin = bpy.context.active_object
        cabin.name = "Car_Cabin"
        cabin.scale = (1.62, 2.0, 0.52)
        bpy.ops.object.modifier_add(type='BEVEL')
        cabin.modifiers["Bevel"].width = 0.1
        cabin.data.materials.append(mats["glass"])
        cabin.parent = hero_root

        for wx, wy in [(-1.05, 1.35), (1.05, 1.35), (-1.05, -1.35), (1.05, -1.35)]:
            bpy.ops.mesh.primitive_cylinder_add(radius=0.42, depth=0.32, location=(wx, wy, 0.42))
            wheel = bpy.context.active_object
            wheel.name = f"Wheel_{wx}_{wy}"
            wheel.rotation_euler = (0.0, math.radians(90), 0.0)
            wheel.data.materials.append(mats["tire"])
            wheel.parent = hero_root
    else:
        bpy.ops.mesh.primitive_cylinder_add(radius=0.55, depth=1.35, location=(0.0, 0.0, 1.15))
        torso = bpy.context.active_object
        torso.name = "Hero_Torso"
        torso.data.materials.append(mats["primary"])
        torso.parent = hero_root

        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.42, location=(0.0, 0.0, 2.18))
        head = bpy.context.active_object
        head.name = "Hero_Head"
        head.data.materials.append(mats["accent"])
        head.parent = hero_root

    for f, x, y, rz in [
        (1, 0.0, -14.0, 0.0),
        (60, 2.4, -4.0, -0.18),
        (120, 0.0, 6.0, 0.0),
        (180, -2.4, 15.0, 0.18),
        (240, 0.0, 24.0, 0.0),
    ]:
        hero_root.location = Vector((x, y, 0.0))
        hero_root.rotation_euler = (0.0, 0.0, rz)
        hero_root.keyframe_insert(data_path="location", frame=f)
        hero_root.keyframe_insert(data_path="rotation_euler", frame=f)

    return hero_root


def setup_tracking_camera(hero_root):
    cam_data = bpy.data.cameras.new("Studio_Camera")
    cam_data.lens = 35.0
    cam_obj = bpy.data.objects.new("Studio_Camera", cam_data)
    bpy.context.scene.collection.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj

    constraint = cam_obj.constraints.new(type='TRACK_TO')
    constraint.target = hero_root
    constraint.track_axis = 'TRACK_NEGATIVE_Z'
    constraint.up_axis = 'UP_Y'

    for f, cx, cy, cz in [
        (1, -6.5, -23.0, 4.5),
        (120, 6.0, -3.0, 5.2),
        (240, 0.0, 14.0, 4.0),
    ]:
        cam_obj.location = Vector((cx, cy, cz))
        cam_obj.keyframe_insert(data_path="location", frame=f)


def main():
    clear_scene()
    mats = {
        "primary": make_pbr_material("Hero_Primary", ${primaryTuple}, metallic=0.82, roughness=0.22),
        "accent": make_pbr_material("Neon_Accent", ${accentTuple}, metallic=0.35, roughness=0.2, emission=${accentTuple}, emission_strength=3.2),
        "ground": make_pbr_material("Arena_Ground", (0.12, 0.16, 0.22, 1.0), metallic=0.1, roughness=0.65),
        "pillar": make_pbr_material("Architecture_Stone", (0.28, 0.32, 0.38, 1.0), metallic=0.15, roughness=0.5),
        "glass": make_pbr_material("Tinted_Glass", (0.06, 0.10, 0.18, 1.0), metallic=0.1, roughness=0.08),
        "tire": make_pbr_material("Rubber_Tire", (0.05, 0.05, 0.06, 1.0), metallic=0.05, roughness=0.85),
    }
    setup_world_and_lighting()
    build_environment(mats)
    hero = build_hero_assembly(mats)
    setup_tracking_camera(hero)
    print(f"NEXORA Blender scene '${safeTitle}' ready for rendering.")


if __name__ == "__main__":
    main()
`;
}

export interface UniversalSynthesisResult {
  title: string;
  summary: string;
  html: string;
  files: StudioScriptFile[];
  setupGuide: string;
  engine: GameTargetEngine;
  creationKind: StudioCreationMode;
  projectState: UniversalProjectState;
  quality: GameQualitySummary;
}

export function synthesizeUniversalProject(
  params: {
    prompt: string;
    engine?: GameTargetEngine | 'auto';
    creationKind?: StudioCreationMode | 'auto';
    difficulty?: GameDifficulty;
    cameraView?: GameCameraView;
    speedMode?: GameSpeedMode;
  },
  previousState?: UniversalProjectState | null,
  directorOverride?: Partial<UniversalProjectState> | null
): UniversalSynthesisResult {
  const effectiveEngine = params.engine || 'auto';
  const effectiveMode = params.creationKind || 'auto';
  const effectiveDifficulty = params.difficulty || 'Balanced';
  const direct = extractDirectTypedCode(
    params.prompt,
    effectiveEngine === 'auto' ? 'threejs' : effectiveEngine
  );
  if (direct.detected) {
    if (direct.kind === 'html' || direct.kind === 'javascript_threejs') {
      const hasThree = /THREE\.|three(?:\.min|\.module)?\.js|from\s+['"]three['"]|new\s+THREE\./i.test(
        direct.html
      );
      const hasCanvas2d = /getContext\(['"]2d['"]\)/i.test(direct.html) && !hasThree;
      const derivedEngine: GameTargetEngine =
        params.engine === 'webapp' && !hasThree && !/<canvas\b/i.test(direct.html)
          ? 'webapp'
          : hasCanvas2d
            ? 'canvas2d'
            : hasThree || /<canvas\b/i.test(direct.html)
              ? 'threejs'
              : 'webapp';
      const derivedKind: StudioCreationMode =
        derivedEngine === 'webapp' ? 'webapp' : derivedEngine === 'canvas2d' ? 'game2d' : 'game';
      const state = parseUniversalPrompt(
        direct.title,
        derivedEngine,
        derivedKind,
        effectiveDifficulty,
        null
      );
      state.title = direct.title;
      const modularDirect = ensureModularProjectFiles(
        direct.html,
        direct.files,
        derivedEngine,
        derivedKind,
        direct.title
      );
      return {
        title: direct.title,
        summary: `Running your exact typed code ("${direct.title}") verbatim — zero modifications applied.`,
        html: modularDirect.html,
        files: modularDirect.files,
        setupGuide: 'Your exact typed source code is active in Preview and Code.',
        engine: derivedEngine,
        creationKind: derivedKind,
        projectState: state,
        quality: validatePlayableGameHtml(modularDirect.html),
      };
    }

    const derivedEngine: GameTargetEngine =
      direct.kind === 'python_bpy'
        ? 'blender'
        : direct.kind === 'lua_roblox'
          ? 'roblox'
          : 'unity';
    const previewHtml = buildEngineWebPreviewHtml({
      engine: derivedEngine,
      creationKind: 'game',
      title: direct.title,
      prompt: params.prompt,
      summary: `Exact user script (${derivedEngine})`,
      difficulty: params.difficulty,
      files: direct.files,
    });
    const state = parseUniversalPrompt(
      direct.title,
      derivedEngine,
      'game',
      effectiveDifficulty,
      null
    );
    state.title = direct.title;
    return {
      title: direct.title,
      summary: `Preserved your exact ${derivedEngine.toUpperCase()} script verbatim.`,
      html: previewHtml,
      files: direct.files,
      setupGuide: 'Your exact typed script is ready in the Code tab.',
      engine: derivedEngine,
      creationKind: 'game',
      projectState: state,
      quality: validatePlayableGameHtml(previewHtml),
    };
  }

  const projectState = parseUniversalPrompt(
    params.prompt,
    effectiveEngine,
    effectiveMode,
    effectiveDifficulty,
    previousState
  );

  const incrementalUpgrade = isIncrementalTweakPrompt(params.prompt, previousState);
  const promptLowerNorm = normalizeMultilingualPrompt(params.prompt || '');
  if (directorOverride) {
    if (!incrementalUpgrade || !previousState) {
      if (directorOverride.title) projectState.title = directorOverride.title;
      if (directorOverride.category) projectState.category = directorOverride.category;
      if (directorOverride.subArchetype) projectState.subArchetype = directorOverride.subArchetype;
      if (directorOverride.worldBiome) projectState.worldBiome = directorOverride.worldBiome;
      if (directorOverride.themeMode) projectState.themeMode = directorOverride.themeMode;
      if (directorOverride.weather) projectState.weather = directorOverride.weather;
      if (directorOverride.primaryColor) projectState.primaryColor = directorOverride.primaryColor;
      if (directorOverride.accentColor) projectState.accentColor = directorOverride.accentColor;
      if (typeof directorOverride.playerSpeed === 'number') {
        projectState.playerSpeed = Math.min(40, Math.max(12, directorOverride.playerSpeed));
      }
      if (typeof directorOverride.enemyCount === 'number') {
        projectState.enemyCount = Math.min(18, Math.max(2, directorOverride.enemyCount));
      }
      if (directorOverride.cameraView) projectState.cameraView = directorOverride.cameraView;
    } else {
      const askedThemeChange = /\b(theme|mode|night|day|daylight|sunny|sunset|dusk|cyber|neon|dark|light|emerald|mood|lighting|atmosphere)\b/.test(promptLowerNorm);
      const askedWeatherChange = /\b(rain|storm|snow|blizzard|mist|fog|haze|clear sky|sunny|weather)\b/.test(promptLowerNorm);
      const askedColorChange = /\b(color|colour|palette|red|crimson|blue|cyan|green|emerald|purple|violet|gold|orange|pink|neon)\b/.test(promptLowerNorm);
      const askedCameraChange = /\b(first[- ]?person|fps|chase|isometric|third[- ]?person|camera)\b/.test(promptLowerNorm);
      const askedSlowOrEasy = /\b(slower|slow down|easier|fewer|less enem)\b/.test(promptLowerNorm);

      if (askedThemeChange && directorOverride.themeMode && projectState.themeMode === previousState.themeMode) {
        projectState.themeMode = directorOverride.themeMode;
      }
      if (
        askedWeatherChange &&
        directorOverride.weather &&
        (projectState.weather === previousState.weather || directorOverride.weather !== 'clear')
      ) {
        projectState.weather = directorOverride.weather;
      }
      if (askedColorChange && directorOverride.primaryColor && projectState.primaryColor === previousState.primaryColor) {
        projectState.primaryColor = directorOverride.primaryColor;
      }
      if (askedColorChange && directorOverride.accentColor && projectState.accentColor === previousState.accentColor) {
        projectState.accentColor = directorOverride.accentColor;
      }
      if (askedCameraChange && directorOverride.cameraView && projectState.cameraView === previousState.cameraView) {
        projectState.cameraView = directorOverride.cameraView;
      }
      if (typeof directorOverride.playerSpeed === 'number') {
        const clampedSpeed = Math.min(40, Math.max(12, directorOverride.playerSpeed));
        projectState.playerSpeed = askedSlowOrEasy
          ? clampedSpeed
          : Math.max(projectState.playerSpeed, clampedSpeed);
      }
      if (typeof directorOverride.enemyCount === 'number') {
        const clampedCount = Math.min(18, Math.max(2, directorOverride.enemyCount));
        projectState.enemyCount = askedSlowOrEasy
          ? clampedCount
          : Math.max(projectState.enemyCount, clampedCount);
      }
    }
    if (directorOverride.customAssetQueries) {
      projectState.customAssetQueries = directorOverride.customAssetQueries;
    }
    if (directorOverride.aiDirectedSummary) {
      projectState.aiDirectedSummary = directorOverride.aiDirectedSummary;
    }
  }

  if (params.cameraView && params.cameraView !== 'Auto' && incrementalUpgrade) {
    projectState.cameraView = params.cameraView;
  }

  const featureTail =
    projectState.features.length > 0
      ? ` with ${projectState.features.join(', ')}`
      : '';

  if (projectState.kind === 'webapp' || projectState.engine === 'webapp') {
    const isFullStack = Boolean(projectState.isFullStack || projectState.subArchetype === 'fullstack_app');
    if (isFullStack) {
      const fullStack = synthesizeCompleteFullStackProject(projectState);
      const modular = ensureModularProjectFiles(
        fullStack.html,
        fullStack.files,
        'webapp',
        'webapp',
        projectState.title
      );
      const quality = validatePlayableGameHtml(modular.html);
      return {
        title: projectState.title,
        summary:
          projectState.aiDirectedSummary ||
          `Built full-stack Express + SQLite application "${projectState.title}" (${projectState.themeMode.replace('_', ' ')} theme) with REST CRUD API routes (server/app.js), SQLite schema & seed data (db/schema.sql), and live preview.`,
        html: modular.html,
        files: modular.files,
        setupGuide:
          'Test CRUD endpoints live in Preview, inspect server/app.js & db/schema.sql in Code, or Download .zip and run `npm install && npm start`.',
        engine: 'webapp',
        creationKind: 'webapp',
        projectState,
        quality,
      };
    }

    const rawHtml = synthesizeCompleteWebAppHtml(projectState);
    const modular = ensureModularProjectFiles(
      rawHtml,
      undefined,
      'webapp',
      'webapp',
      projectState.title
    );
    const quality = validatePlayableGameHtml(modular.html);
    return {
      title: projectState.title,
      summary:
        projectState.aiDirectedSummary ||
        `Built "${projectState.title}" interactive ${projectState.subArchetype?.replace('_', ' ') || projectState.category.replace('_', ' ')} web app (${projectState.themeMode.replace('_', ' ')} theme${featureTail}) across modular HTML, CSS, and JS files.`,
      html: modular.html,
      files: modular.files,
      setupGuide: 'Open directly in any browser, edit styles/main.css or src/app.js in Code, or deploy to GitHub Pages.',
      engine: 'webapp',
      creationKind: 'webapp',
      projectState,
      quality,
    };
  }

  if (projectState.engine === 'canvas2d' || projectState.kind === 'game2d') {
    const rawHtml = synthesizeCompleteCanvas2dHtml(projectState);
    const modular = ensureModularProjectFiles(
      rawHtml,
      undefined,
      'canvas2d',
      'game2d',
      projectState.title
    );
    const quality = validatePlayableGameHtml(modular.html);
    return {
      title: projectState.title,
      summary:
        projectState.aiDirectedSummary ||
        `Built playable 2D Canvas game "${projectState.title}" (${projectState.subArchetype || projectState.category} · ${projectState.difficulty}${featureTail}) with modular HTML/CSS/JS, custom sprites, collision physics, Web Audio SFX, and touch controls.`,
      html: modular.html,
      files: modular.files,
      setupGuide: 'Play immediately in Preview, inspect src/game.js & styles/arcade.css, or export as a ZIP project.',
      engine: 'canvas2d',
      creationKind: 'game2d',
      projectState,
      quality,
    };
  }

  if (projectState.engine === 'unity') {
    const unityFiles = buildUnityProjectFiles(projectState, projectState.title);
    const threePreview = synthesizeCompleteThreeJsProject(projectState);
    const totalLines = unityFiles.reduce((acc, f) => acc + f.content.split('\n').length, 0);
    const previewQuality = validatePlayableGameHtml(threePreview.html);
    return {
      title: projectState.title,
      summary:
        projectState.aiDirectedSummary ||
        `Generated complete Unity 6 / URP C# project "${projectState.title}" (PlayerController, SmoothFollowCamera, GameManager, Editor scene builder) with a live playable 3D web preview.`,
      html: threePreview.html,
      files: [...unityFiles, { path: 'Preview/web_viewer.html', language: 'html', content: threePreview.html }],
      setupGuide:
        'Click "Export Unity (.zip)" or "Download .zip", extract into a Unity 3D (URP) project, and click NEXORA -> Build Scene in the top menu bar.',
      engine: 'unity',
      creationKind: projectState.kind === 'video3d' ? 'video3d' : 'game',
      projectState,
      quality: {
        ...previewQuality,
        lineCount: totalLines,
      },
    };
  }

  if (projectState.engine === 'unreal') {
    const ue5Files = buildUnreal5ProjectFiles(projectState, projectState.title);
    const threePreview = synthesizeCompleteThreeJsProject(projectState);
    const totalLines = ue5Files.reduce((acc, f) => acc + f.content.split('\n').length, 0);
    const previewQuality = validatePlayableGameHtml(threePreview.html);
    return {
      title: projectState.title,
      summary:
        projectState.aiDirectedSummary ||
        `Generated complete Unreal Engine 5.4+ C++/Python project "${projectState.title}" (NexoraCharacter, NexoraGameMode, Lumen/VSM DefaultEngine.ini, UE5 Editor Python level builder) with a live playable 3D web preview.`,
      html: threePreview.html,
      files: [...ue5Files, { path: 'Preview/web_viewer.html', language: 'html', content: threePreview.html }],
      setupGuide:
        'Click "Export UE5 (.zip)" or "Download .zip", merge Source/, Config/, and Scripts/ into your UE5 C++ project, then run Scripts/build_ue5_level.py.',
      engine: 'unreal',
      creationKind: projectState.kind === 'video3d' ? 'video3d' : 'game',
      projectState,
      quality: {
        ...previewQuality,
        lineCount: totalLines,
      },
    };
  }

  if (projectState.engine === 'blender') {
    const bpyScript = synthesizeCompleteBlenderPython(projectState);
    const threePreview = synthesizeCompleteThreeJsProject(projectState);
    const filePath =
      projectState.kind === 'video3d'
        ? 'scripts/render_3d_animation.py'
        : 'scripts/scene_builder.py';
    const files: StudioScriptFile[] = [
      { path: filePath, language: 'python', content: bpyScript },
      { path: 'preview/web_viewer.html', language: 'html', content: threePreview.html },
    ];
    const previewQuality = validatePlayableGameHtml(threePreview.html);
    return {
      title: projectState.title,
      summary:
        projectState.aiDirectedSummary ||
        `Generated full Blender Python (bpy) ${projectState.category} scene script plus sculpted 3D live Three.js preview (${projectState.worldBiome || 'city'} · ${projectState.themeMode.replace('_', ' ')}${featureTail}).`,
      html: threePreview.html,
      files,
      setupGuide: 'Paste scripts/scene_builder.py into Blender -> Scripting -> Run Script, or explore the matching 3D scene live in Preview.',
      engine: 'blender',
      creationKind: projectState.kind === 'video3d' ? 'video3d' : 'game',
      projectState,
      quality: {
        ...previewQuality,
        lineCount: bpyScript.split('\n').length,
      },
    };
  }

  const threeProject = synthesizeCompleteThreeJsProject(projectState);
  const quality = validatePlayableGameHtml(threeProject.html);
  return {
    title: projectState.title,
    summary:
      projectState.aiDirectedSummary ||
      `Built "${projectState.title}" ultra-realistic 3D ${projectState.kind === 'video3d' ? 'cinematic animation' : (projectState.subArchetype || projectState.category).replace('_', ' ')} (${projectState.cameraView} · ${projectState.worldBiome || 'city'}${featureTail}) organized cleanly across src/ modules, styles/main.css, and index.html.`,
    html: threeProject.html,
    files: threeProject.files,
    setupGuide: 'Play live in Preview, inspect & edit separated src/*.js and styles/main.css files in Code, or export as ZIP / GitHub.',
    engine: 'threejs',
    creationKind: projectState.kind === 'video3d' ? 'video3d' : 'game',
    projectState,
    quality,
  };
}
