import type { AppLanguage, ChatAttachment, ChatMessage, ResponseStyle } from '../types/nexora';

export interface NexoraChatReplyParams {
  messages: ChatMessage[];
  language: AppLanguage;
  responseStyle: ResponseStyle;
  attachments?: ChatAttachment[];
  customInstructions?: string;
}

/* ==================== SAFE MATH & FORMULA SOLVER ==================== */

function tokenizeMath(expr: string): string[] | null {
  const tokens: string[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      let dots = 0;
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        if (expr[i] === '.') dots++;
        if (dots > 1) return null;
        num += expr[i++];
      }
      if (num === '.') return null;
      tokens.push(num);
      continue;
    }
    if ('+-*/^()%'.includes(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let word = '';
      while (i < expr.length && /[a-zA-Z]/.test(expr[i])) {
        word += expr[i++];
      }
      tokens.push(word.toLowerCase());
      continue;
    }
    return null;
  }
  return tokens;
}

export function evaluateSafeMathExpression(rawInput: string): number | null {
  const cleaned = rawInput
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/,/g, '')
    .trim();

  if (!cleaned || cleaned.length > 140) return null;
  const tokens = tokenizeMath(cleaned);
  if (!tokens || tokens.length === 0) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parsePrimary = (): number | null => {
    const t = peek();
    if (!t) return null;

    if (t === '+' || t === '-') {
      consume();
      const val = parsePrimary();
      if (val === null) return null;
      return t === '-' ? -val : val;
    }

    if (t === '(') {
      consume();
      const inner = parseAddSub();
      if (inner === null || consume() !== ')') return null;
      return inner;
    }

    if (/^(?:\d+\.?\d*|\.\d+)$/.test(t)) {
      consume();
      const val = Number(t);
      if (peek() === '%') {
        consume();
        return val / 100;
      }
      return Number.isFinite(val) ? val : null;
    }

    if (t === 'pi') {
      consume();
      return Math.PI;
    }
    if (t === 'e') {
      consume();
      return Math.E;
    }

    const funcs: Record<string, (x: number) => number> = {
      sqrt: Math.sqrt,
      abs: Math.abs,
      sin: (d) => Math.sin((d * Math.PI) / 180),
      cos: (d) => Math.cos((d * Math.PI) / 180),
      tan: (d) => Math.tan((d * Math.PI) / 180),
      log: Math.log10,
      ln: Math.log,
      round: Math.round,
      floor: Math.floor,
      ceil: Math.ceil,
    };

    if (funcs[t]) {
      consume();
      if (consume() !== '(') return null;
      const arg = parseAddSub();
      if (arg === null || consume() !== ')') return null;
      const out = funcs[t](arg);
      return Number.isFinite(out) ? out : null;
    }

    return null;
  };

  const parsePow = (): number | null => {
    const left = parsePrimary();
    if (left === null) return null;
    if (peek() === '^') {
      consume();
      const right = parsePow();
      if (right === null) return null;
      const out = Math.pow(left, right);
      return Number.isFinite(out) ? out : null;
    }
    return left;
  };

  const parseMulDiv = (): number | null => {
    let left = parsePow();
    if (left === null) return null;
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = consume();
      const right = parsePow();
      if (right === null) return null;
      if (op === '*') left *= right;
      else if (op === '/') {
        if (right === 0) return null;
        left /= right;
      } else {
        if (right === 0) return null;
        left %= right;
      }
      if (!Number.isFinite(left)) return null;
    }
    return left;
  };

  const parseAddSub = (): number | null => {
    let left = parseMulDiv();
    if (left === null) return null;
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseMulDiv();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
      if (!Number.isFinite(left)) return null;
    }
    return left;
  };

  const result = parseAddSub();
  if (result === null || pos !== tokens.length) return null;
  return Math.round(result * 1e10) / 1e10;
}

function trySolveMathQuestion(text: string, lang: AppLanguage): string | null {
  // 1. "X% of Y"
  const pctMatch = text.match(/(\d+(?:\.\d+)?)\s*%\s*of\s*(\d+(?:\.\d+)?)/i);
  if (pctMatch) {
    const pct = Number(pctMatch[1]);
    const base = Number(pctMatch[2]);
    const ans = Math.round((pct / 100) * base * 1e6) / 1e6;
    if (lang === 'Hinglish') {
      return `Bilkul! \`${pct}%\` of \`${base}\` = **${ans}**\n\n- Formula: \`(${pct} / 100) × ${base} = ${ans}\``;
    }
    return `Here you go — \`${pct}%\` of \`${base}\` is **${ans}**!\n\n- Quick math: \`${pct / 100} × ${base} = ${ans}\``;
  }

  // 2. Unit conversions
  const unitMatch = text.match(
    /(-?\d+(?:\.\d+)?)\s*(km|kilometers?|mi|miles?|kg|kilograms?|lbs?|pounds?|c|celsius|f|fahrenheit|cm|m|meters?|feet|ft|inches?|in)\s+(?:to|in|into)\s+(km|kilometers?|mi|miles?|kg|kilograms?|lbs?|pounds?|c|celsius|f|fahrenheit|cm|m|meters?|feet|ft|inches?|in)/i
  );
  if (unitMatch) {
    const val = Number(unitMatch[1]);
    const from = unitMatch[2].toLowerCase();
    const to = unitMatch[3].toLowerCase();
    let converted: number | null = null;
    if (from.startsWith('km') && to.startsWith('mi')) converted = val * 0.621371;
    else if (from.startsWith('mi') && to.startsWith('km')) converted = val * 1.60934;
    else if (from.startsWith('kg') && (to.startsWith('lb') || to.startsWith('pound'))) converted = val * 2.20462;
    else if ((from.startsWith('lb') || from.startsWith('pound')) && to.startsWith('kg')) converted = val / 2.20462;
    else if (from.startsWith('c') && !from.startsWith('cm') && to.startsWith('f') && !to.startsWith('ft') && !to.startsWith('feet')) converted = (val * 9) / 5 + 32;
    else if (from.startsWith('f') && !from.startsWith('ft') && !from.startsWith('feet') && to.startsWith('c') && !to.startsWith('cm')) converted = ((val - 32) * 5) / 9;
    else if (from === 'cm' && (to === 'm' || to.startsWith('meter'))) converted = val / 100;
    else if ((from === 'm' || from.startsWith('meter')) && to === 'cm') converted = val * 100;
    else if ((from === 'ft' || from === 'feet') && (to === 'm' || to.startsWith('meter'))) converted = val * 0.3048;
    else if ((from === 'm' || from.startsWith('meter')) && (to === 'ft' || to === 'feet')) converted = val / 0.3048;
    else if ((from === 'in' || from.startsWith('inch')) && to === 'cm') converted = val * 2.54;
    else if (from === 'cm' && (to === 'in' || to.startsWith('inch'))) converted = val / 2.54;

    if (converted !== null) {
      const rounded = Math.round(converted * 10000) / 10000;
      return `${val} ${unitMatch[2]} equals **${rounded} ${unitMatch[3]}**.`;
    }
  }

  // 3. Linear equation ax + b = c
  const linearMatch = text.match(/(-?\d+(?:\.\d+)?)?\s*x\s*([+-]\s*\d+(?:\.\d+)?)?\s*=\s*(-?\d+(?:\.\d+)?)/i);
  if (linearMatch && !/x\^2/i.test(text)) {
    const aStr = (linearMatch[1] || '1').replace(/\s+/g, '');
    const a = aStr === '-' ? -1 : aStr === '+' ? 1 : Number(aStr);
    const b = linearMatch[2] ? Number(linearMatch[2].replace(/\s+/g, '')) : 0;
    const c = Number(linearMatch[3]);
    if (a !== 0 && Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c)) {
      const x = Math.round(((c - b) / a) * 1e6) / 1e6;
      return `**x = ${x}**\n\nHere's how that works out:\n1. \`${a}x ${b >= 0 ? '+' : '-'} ${Math.abs(b)} = ${c}\`\n2. \`${a}x = ${c - b}\`\n3. \`x = ${x}\``;
    }
  }

  // 4. Pythagoras theorem question
  if (/pythagor/i.test(text)) {
    const nums = text.match(/\d+(?:\.\d+)?/g)?.map(Number) || [];
    if (nums.length >= 2) {
      const a = nums[0];
      const b = nums[1];
      const c = Math.round(Math.hypot(a, b) * 10000) / 10000;
      return lang === 'Hinglish'
        ? `Sides **${a}** aur **${b}** ke liye hypotenuse **${c}** hoga!\n\n- \`c² = ${a}² + ${b}² = ${a * a} + ${b * b} = ${a * a + b * b}\`\n- \`c = √${a * a + b * b} = ${c}\``
        : `For sides **${a}** and **${b}**, the hypotenuse is **${c}**!\n\n- \`c² = ${a}² + ${b}² = ${a * a + b * b}\`\n- \`c = √${a * a + b * b} = ${c}\``;
    }
    if (lang === 'Hinglish') {
      return `Bilkul easy hai! Right-angled triangle me sabse lambi side (**c**) ka square baaki dono sides (**a** aur **b**) ke squares ke sum ke barabar hota hai:\n\n\`a² + b² = c²\`\n\nJaise agar **a = 3** aur **b = 4** hai, toh \`3² + 4² = 9 + 16 = 25\`, aur \`√25 = 5\`!`;
    }
    return `In any right-angled triangle, the square of the longest side (the hypotenuse **c**) equals the sum of the squares of the other two sides (**a** and **b**):\n\n\`a² + b² = c²\`\n\nFor example, with a 3-4-5 triangle: \`3² + 4² = 9 + 16 = 25\`, and \`√25 = 5\`.`;
  }

  // 5. Direct arithmetic extraction
  const strippedPrefix = text
    .replace(/^(?:what is|calculate|solve|compute|eval(?:uate)?|find|what's|whats)\s+/i, '')
    .replace(/\?+$/, '')
    .trim();
  const directVal = evaluateSafeMathExpression(strippedPrefix);
  if (directVal !== null && /[+\-*/^%()]|sqrt|sin|cos|tan|log|ln/i.test(strippedPrefix)) {
    return `\`${strippedPrefix}\` = **${directVal}**`;
  }

  return null;
}

/* ==================== CODE & ATTACHMENT ANALYZER ==================== */

function analyzeCodeSnippet(code: string, label = 'Your Code'): string {
  const lines = code.split('\n');
  let parens = 0;
  let braces = 0;
  let brackets = 0;
  for (const ch of code) {
    if (ch === '(') parens++;
    else if (ch === ')') parens--;
    else if (ch === '{') braces++;
    else if (ch === '}') braces--;
    else if (ch === '[') brackets++;
    else if (ch === ']') brackets--;
  }

  const issues: string[] = [];
  if (parens !== 0) issues.push(`Unbalanced parentheses \`()\` (off by ${parens > 0 ? `+${parens}` : parens}).`);
  if (braces !== 0) issues.push(`Unbalanced curly braces \`{}\` (off by ${braces > 0 ? `+${braces}` : braces}).`);
  if (brackets !== 0) issues.push(`Unbalanced square brackets \`[]\` (off by ${brackets > 0 ? `+${brackets}` : brackets}).`);
  if (/\bvar\s+/.test(code)) issues.push('Has `var` — switching to `const` or `let` avoids accidental scoping bugs.');
  if (/innerHTML\s*=/.test(code)) issues.push('Sets `innerHTML` directly — `textContent` is safer for dynamic text.');
  if (/==(?!=)/.test(code)) issues.push('Uses `==` — `===` avoids surprise type coercion.');

  const funcs = Array.from(code.matchAll(/(?:function\s+([A-Za-z0-9_$]+)|const\s+([A-Za-z0-9_$]+)\s*=\s*(?:async\s*)?\()/g))
    .map((m) => m[1] || m[2])
    .filter(Boolean)
    .slice(0, 8);

  return [
    `I looked over **${label}** (${lines.length} lines):`,
    funcs.length ? `- Functions found: ${funcs.map((f) => `\`${f}()\``).join(', ')}` : null,
    issues.length
      ? `\n**Things worth fixing:**\n${issues.map((i) => `- ${i}`).join('\n')}`
      : `\nBrackets \`() {} []\` balance cleanly and I didn't spot any syntax or scoping pitfalls!`,
  ]
    .filter(Boolean)
    .join('\n');
}

function summarizePlainText(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  const sentences = clean.split(/(?<=[.!?])\s+/).filter((s) => s.length > 12);
  const top = sentences.slice(0, Math.min(4, Math.max(1, sentences.length)));
  if (top.length === 0) {
    return clean.slice(0, 220);
  }
  return `Here are the key takeaways:\n${top.map((s) => `- ${s}`).join('\n')}`;
}

/* ==================== CODE GENERATOR TEMPLATES ==================== */

function tryGenerateCodeResponse(q: string): string | null {
  if (!/\b(write|build|create|make|generate|show|give)\b.*\b(code|html|css|javascript|typescript|react|python|sql|script|function|website|counter|luau|roblox|blender|bpy|c#)\b/i.test(q) &&
      !/\b(python code|html code|react component|sql query|javascript function|lua script|blender python)\b/i.test(q)) {
    return null;
  }

  if (/blender|bpy/i.test(q)) {
    return `Here is a clean **Blender Python (\`bpy\`)** script that builds a lit hero mesh with a smooth metallic material:

\`\`\`python
import bpy

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1.2, location=(0, 0, 1.2))
hero = bpy.context.active_object
hero.name = "HeroSphere"
bpy.ops.object.shade_smooth()

mat = bpy.data.materials.new(name="CobaltMetallic")
mat.use_nodes = True
bsdf = mat.node_tree.nodes.get("Principled BSDF")
bsdf.inputs["Base Color"].default_value = (0.14, 0.45, 0.95, 1.0)
bsdf.inputs["Metallic"].default_value = 0.7
bsdf.inputs["Roughness"].default_value = 0.22
hero.data.materials.append(mat)
\`\`\`

I can expand this with keyframe animation or camera tracking anytime you'd like!`;
  }

  if (/roblox|luau/i.test(q)) {
    return `Here is a crisp **Roblox Luau** script with smooth delta-time movement:

\`\`\`lua
local RunService = game:GetService("RunService")
local part = script.Parent
local speed = 4
local t = 0

RunService.Heartbeat:Connect(function(dt)
	t += dt
	part.CFrame = part.CFrame * CFrame.Angles(0, dt * speed, 0)
	part.Position = Vector3.new(part.Position.X, 4 + math.sin(t * 2) * 0.6, part.Position.Z)
end)
\`\`\`

Happy to customize this for leaderstats, doors, cars, or NPC AI!`;
  }

  if (/python/i.test(q)) {
    return `Here is a clean **Python** example for you:

\`\`\`python
def rank_items(items: list[str]) -> list[dict]:
    seen = set()
    results = []
    for index, raw in enumerate(items, start=1):
        cleaned = " ".join(raw.split())
        if cleaned and cleaned.lower() not in seen:
            seen.add(cleaned.lower())
            results.append({"rank": index, "label": cleaned, "length": len(cleaned)})
    return results

if __name__ == "__main__":
    print(rank_items(["NEXORA", "3D World", "nexora", "Studio"]))
\`\`\`

Want me to adapt it for CSV files, FastAPI, or a specific game loop?`;
  }

  if (/sql/i.test(q)) {
    return `Here is a clean parameterized **SQL** query:

\`\`\`sql
SELECT
  id,
  title,
  category,
  created_at
FROM projects
WHERE status = 'active'
ORDER BY created_at DESC
LIMIT 25;
\`\`\`

Let me know your exact tables if you want a \`JOIN\` or grouping added!`;
  }

  if (/react|component|tsx|typescript/i.test(q)) {
    return `Here is a clean **React + TypeScript** component:

\`\`\`tsx
import React, { useState } from 'react';

export function InteractiveCard({ title }: { title: string }) {
  const [count, setCount] = useState(0);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <h2 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Count: <span className="font-mono font-semibold">{count}</span>
      </p>
      <button
        type="button"
        onClick={() => setCount((c) => c + 1)}
        className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
      >
        Increment
      </button>
    </div>
  );
}
\`\`\`

Just say what extra props or styles you'd like!`;
  }

  return `Here is a self-contained **HTML/CSS/JS** snippet ready to run:

\`\`\`html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Interactive Counter</title>
  <style>
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0f172a; color: #f8fafc; font-family: system-ui, sans-serif; }
    .card { width: min(92vw, 380px); padding: 24px; border-radius: 16px; background: #1e293b; border: 1px solid #334155; }
    button { margin-top: 12px; padding: 10px 18px; border: 0; border-radius: 10px; background: #06b6d4; color: #082f49; font-weight: 700; cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    <h2>Interactive Counter</h2>
    <p id="status">Count: 0</p>
    <button id="btn" type="button">Tap Me</button>
  </div>
  <script>
    let count = 0;
    const status = document.getElementById('status');
    document.getElementById('btn').addEventListener('click', () => {
      count += 1;
      status.textContent = 'Count: ' + count;
    });
  </script>
</body>
</html>
\`\`\``;
}

/* ==================== COMPREHENSIVE FRIENDLY KNOWLEDGE ENGINE ==================== */

interface TopicEntry {
  keywords: string[];
  match?: RegExp;
  english: string;
  hinglish?: string;
}

const KNOWLEDGE_TOPICS: TopicEntry[] = [
  // Science & Space
  {
    keywords: ['sky', 'blue', 'rayleigh', 'scattering', 'atmosphere', 'sunset', 'red'],
    match: /why is the sky blue|sky blue|rayleigh/i,
    english: `The sky looks blue because of **Rayleigh scattering**!

Sunlight looks white, but it's actually a rainbow of colors with different wavelengths:
- **Blue & violet light** travel in short, choppy waves, so when sunlight hits nitrogen and oxygen molecules in Earth's atmosphere, blue light scatters in every direction across the sky.
- At **sunset**, sunlight travels through way more atmosphere, scattering the blue away before it reaches your eyes — leaving gorgeous reds, oranges, and pinks behind.`,
    hinglish: `Aasman neela **Rayleigh scattering** ki wajah se dikhta hai!

Sunlight safed lagti hai par usme saare colors hote hain. **Blue light** ke waves chhote hote hain, isliye jab dhoop hawa ke molecules se takraati hai toh blue color poore aasman me sabse zyada fail jaata hai. Sunset ke time light zyada door se aati hai, isliye blue fail kar khatam ho jaata hai aur humein **orange-red** aasman dikhta hai!`,
  },
  {
    keywords: ['black hole', 'event horizon', 'singularity', 'hawking'],
    match: /black hole|event horizon|singularity/i,
    english: `A **black hole** is a region in space where gravity is so unbelievably strong that nothing — not even light — can escape once it crosses the **event horizon** (the point of no return).

- They usually form when a massive star runs out of fuel and collapses inward under its own gravity.
- Near a black hole, **time slows down** compared to people far away (Einstein's relativity!).
- At the center of our Milky Way sits a supermassive black hole called **Sagittarius A\*** — about 4 million times the mass of our Sun.`,
    hinglish: `**Black hole** space ki aisi jagah hai jahan gravity itni zyada hoti hai ki wahan se **light bhi wapas bahar nahi nikal sakti**!

- Jab koi bahut bada tara (star) apna fuel khatam karke apne hi weight se andar pichak jaata hai, tab black hole banta hai.
- Iske border ko **Event Horizon** kehte hain — uske paas time bhi slow chalne lagta hai!`,
  },
  {
    keywords: ['quantum', 'superposition', 'qubit', 'entanglement'],
    match: /quantum|superposition|qubit|entanglement/i,
    english: `Think of a normal coin resting on a table: it's either **Heads** or **Tails**.

Now imagine spinning that coin:
- While it's **spinning**, it isn't strictly Heads or Tails yet — it's in a smooth blend of both possibilities at the same time. That's **quantum superposition**!
- The instant you press your hand down to look, it snaps into one final result.

In quantum computing, a normal computer bit is \`0\` or \`1\`, while a **qubit** uses superposition to explore huge numbers of combinations simultaneously.`,
    hinglish: `Ek normal coin table par ya toh **Heads** hota hai ya **Tails**. Jab aap us coin ko **spin** kar dete ho, jab tak woh ghum raha hai tab tak woh dono possibilities ke mix me hota hai — isi ko **Quantum Superposition** kehte hain! Haath rakhkar check karte hi woh ek final answer par ruk jaata hai.`,
  },
  {
    keywords: ['photosynthesis', 'chlorophyll', 'plant', 'plants', 'leaves', 'oxygen'],
    match: /photosynthesis|chlorophyll|how do plants make food/i,
    english: `**Photosynthesis** is how green plants cook their own food using sunlight, water, and carbon dioxide:

\`6 CO₂ + 6 H₂O + Sunlight → C₆H₁₂O₆ (Glucose) + 6 O₂\`

1. Roots drink up water from the soil.
2. Tiny pores in leaves (\`stomata\`) breathe in carbon dioxide (\`CO₂\`).
3. **Chlorophyll** (what makes leaves green) turns that sunlight energy into sugar to help the plant grow — and releases fresh **oxygen** for us to breathe!`,
    hinglish: `**Photosynthesis** woh process hai jisse hare paudhe dhoop, paani aur \`CO₂\` se apna khana (glucose) banate hain:

\`6 CO₂ + 6 H₂O + Sunlight → Glucose + Oxygen (O₂)\`

Jaden paani leti hain, patte \`CO₂\` lete hain, aur green **chlorophyll** dhoop ki energy se glucose banakar humein fresh **oxygen** deta hai!`,
  },
  {
    keywords: ['newton', 'gravity', 'motion', 'inertia', 'force', 'laws of motion'],
    match: /newton|gravity|laws? of motion|inertia/i,
    english: `Here are **Newton's Three Laws of Motion** in plain English:

1. **Inertia:** Something sitting still stays still, and something moving keeps moving in a straight line unless a force pushes or pulls it *(like your body lurching forward when a car brakes)*.
2. **\`F = m × a\`:** Heavier things take more force to speed up *(an empty shopping cart vs. a packed one)*.
3. **Action & Reaction:** Every push creates an equal push back in the opposite direction *(a rocket blasting gas downward shoots the rocket upward)*.`,
    hinglish: `**Newton ke 3 Laws** bilkul simple bhasha me:
1. **Inertia:** Koi cheez tab tak nahi hilti ya rukti jab tak uspe force na lage (bus ke achanak brake maarne par aage jhukna).
2. **\`F = m × a\`:** Jitna bhaari object, utna zyada force lagana padega.
3. **Action-Reaction:** Har action ka barabar aur ulta reaction hota hai (rocket neeche gas chhodta hai aur upar udta hai).`,
  },
  {
    keywords: ['solar system', 'planets', 'sun', 'mars', 'jupiter', 'saturn', 'earth', 'moon', 'mercury', 'venus'],
    match: /solar system|planets|how many planets|milky way|mars|jupiter|saturn/i,
    english: `Our **Solar System** orbits the Sun and has **8 official planets** (in order from the Sun):

1. **Mercury** — smallest & closest, extreme hot/cold swings
2. **Venus** — hottest planet (thick greenhouse atmosphere!)
3. **Earth** — our home, liquid water & life
4. **Mars** — the Red Planet, home to Olympus Mons (largest volcano in the solar system)
5. **Jupiter** — giant gas planet with the Great Red Spot storm
6. **Saturn** — famous for its bright icy ring system
7. **Uranus** — spins completely sideways like a rolling ball
8. **Neptune** — deep icy blue with supersonic winds`,
  },
  {
    keywords: ['dna', 'genetics', 'gene', 'genes', 'chromosome'],
    match: /\bdna\b|genetics|chromosom/i,
    english: `**DNA** (*Deoxyribonucleic Acid*) is the instruction manual inside almost every living cell!

- It looks like a twisted ladder (**double helix**) made from four chemical "letters": **A, T, C, and G** (A always pairs with T, C always pairs with G).
- Those letters spell out **genes**, which tell your body how to build proteins — shaping everything from your eye color to how your cells repair themselves.`,
  },
  {
    keywords: ['human brain', 'brain', 'neurons', 'memory', 'neuroscience'],
    match: /human brain|how does the brain|neurons|memory work/i,
    english: `Your **brain** weighs around 1.4 kg (~3 lbs) yet contains roughly **86 billion neurons** firing tiny electrical and chemical signals!

- **Prefrontal cortex** handles planning, decisions, and personality.
- **Hippocampus** turns short-term experiences into long-term memories (especially during deep sleep!).
- **Amygdala** handles fast emotional reactions like fear and excitement.
Fun fact: even though it's only ~2% of your body weight, your brain uses about **20% of your daily energy**!`,
  },
  {
    keywords: ['electricity', 'voltage', 'current', 'battery', 'circuit', 'ohm'],
    match: /electricity|voltage|electric current|how do batteries|ohm/i,
    english: `Think of **electricity** like water flowing through a pipe:

- **Voltage (Volts)** is the water pressure pushing electrons forward.
- **Current (Amps)** is how much flow is actually moving past a point each second.
- **Resistance (Ohms)** is a narrow pinch in the pipe slowing the flow down.

And a **battery** uses a chemical reaction inside two separated sides (anode & cathode) so electrons want to travel through your device's circuit to reach the other side!`,
  },
  {
    keywords: ['rain', 'water cycle', 'clouds', 'thunder', 'lightning', 'weather'],
    match: /how does rain|water cycle|why does it rain|lightning|clouds/i,
    english: `Rain happens through Earth's **Water Cycle**:

1. **Evaporation:** The Sun warms oceans, rivers, and soil, turning liquid water into invisible vapor that rises.
2. **Condensation:** High up in the cold sky, that vapor cools around tiny dust specks and forms **clouds**.
3. **Precipitation:** When water droplets bump together and get too heavy to float in the air currents, gravity pulls them down as **rain** (or snow when freezing)!`,
  },
  {
    keywords: ['evolution', 'darwin', 'natural selection', 'dinosaurs'],
    match: /evolution|natural selection|darwin|dinosaurs/i,
    english: `**Evolution by natural selection** means living populations gradually adapt over many generations:

- Individuals naturally have slight differences (say, thicker fur or faster legs).
- Traits that help survive and have offspring in a given environment get passed down more often.
- Over thousands or millions of years, tiny advantages add up into completely new species! And fun fact: **birds** are literally living theropod dinosaurs!`,
  },
  // Tech, AI, Coding & 3D Game Creation
  {
    keywords: ['ai', 'artificial intelligence', 'machine learning', 'neural network', 'llm', 'chatgpt'],
    match: /how does ai work|artificial intelligence|machine learning|neural network/i,
    english: `Modern **Artificial Intelligence** works by spotting mathematical patterns in massive amounts of examples rather than following rigid human-written \`if/else\` rules!

- In **Machine Learning**, a **neural network** adjusts millions (or billions) of tiny number weights every time it makes a guess and checks how close it was.
- **Language Models** break text into small pieces called **tokens** and predict the most helpful next piece in context — which lets them answer questions, write code, summarize, and translate.`,
  },
  {
    keywords: ['internet', 'wifi', 'http', 'dns', 'ip address', 'website'],
    match: /how does the internet|what is dns|ip address|how wifi works/i,
    english: `Here's what happens in a split second when you open a website:

1. **DNS** acts like the internet's phonebook — turning a name like \`example.com\` into an **IP address** (like \`93.184.216.34\`).
2. Your request gets chopped into tiny digital **packets** that travel over Wi-Fi, fiber-optic undersea cables, and routers to the server.
3. The server sends back HTML, CSS, JavaScript, and images, and your browser assembles the page on your screen!`,
  },
  {
    keywords: ['cpu', 'gpu', 'ram', 'processor', 'graphics card'],
    match: /\bcpu\b|\bgpu\b|\bram\b|graphics card|processor/i,
    english: `Quick difference between the three main parts of a computer:

- **CPU (Processor):** Like a super-smart head chef — handles complex step-by-step logic and runs your OS & apps fast.
- **GPU (Graphics Card):** Like thousands of line cooks working in parallel — renders millions of 3D pixels, shaders, and AI matrix math at the same time!
- **RAM (Memory):** Your kitchen countertop — super-fast temporary workspace for apps currently open (cleared when you shut down).`,
  },
  {
    keywords: ['blender', 'prisma', '3d modeling', 'rigging', 'pbr', 'mesh', 'shader', 'gltf', 'glb'],
    match: /blender|prisma 3d|pbr material|gltf|\.glb|3d modeling/i,
    english: `In **3D modeling (like Blender or Prisma 3D)**, everything starts from three core layers:

1. **Mesh Geometry:** Vertices (points), edges (lines), and faces/triangles sculpted or combined from primitives like cubes, spheres, cylinders, and extrusions.
2. **PBR Materials:** Realistic shading controlled by **Base Color**, **Metallic** (0 for plastic/wood, 1 for chrome/gold), **Roughness** (0 mirror-glossy to 1 matte), plus Clearcoat or Emissive glow.
3. **Keyframes & Rigging:** Recording position, rotation, and scale at different timestamps so objects smoothly animate — then exporting as **.GLB** or **Blender Python**!`,
  },
  {
    keywords: ['roblox', 'unity', 'unreal', 'game dev', 'game engine', 'threejs', 'three.js'],
    match: /roblox studio|unity engine|game engine|how games are made|three\.?js/i,
    english: `Every 3D game engine (**Three.js, Unity, Unreal, Roblox Studio**) runs the same heartbeat **Game Loop** 60 times a second:

1. **Input:** Read keyboard, mouse, controller, or mobile touch joystick.
2. **Update (\`deltaTime\`):** Move characters, check AABB/raycast collisions, run physics & enemy AI using elapsed frame time so speed stays identical on every device.
3. **Render:** Project 3D meshes, PBR materials, lights, and shadows onto the screen camera!`,
  },
  // History & World
  {
    keywords: ['world war', 'ww1', 'ww2', 'history', 'roman empire', 'egypt', 'pyramids'],
    match: /world war|ww1|ww2|pyramids|ancient egypt|roman empire/i,
    english: `Here's a quick, clear snapshot across ancient & modern history:

- **Ancient Egypt & Pyramids:** Built over 4,500 years ago (the Great Pyramid of Giza around 2560 BC) using ~2.3 million limestone blocks as monumental tombs for pharaohs like Khufu.
- **Roman Empire:** Grew from a republic into a powerhouse spanning Europe, North Africa, and the Middle East — giving us roads, aqueducts, legal systems, and concrete architecture.
- **World War II (1939–1945):** The largest global conflict in history, between the Allies and Axis powers, reshaping modern borders, founding the United Nations, and sparking the Space & Computer ages.

Ask me about any specific era, empire, or event if you want to zoom in!`,
  },
  {
    keywords: ['moon landing', 'apollo 11', 'neil armstrong', 'nasa', 'isro', 'chandrayaan', 'spacecraft'],
    match: /moon landing|apollo 11|neil armstrong|isro|chandrayaan|space race/i,
    english: `Humans first walked on the Moon on **July 20, 1969** during NASA's **Apollo 11** mission — **Neil Armstrong** and **Buzz Aldrin** landed in the Eagle module while **Michael Collins** orbited above!

More recently, India's **ISRO Chandrayaan-3** (2023) made history as the first mission ever to soft-land near the **Moon's south pole**, where shadowed craters hold water ice crucial for future lunar bases.`,
  },
  {
    keywords: ['india', 'capital', 'delhi', 'taj mahal', 'cricket', 'earth population', 'continents', 'oceans'],
    match: /capital of india|taj mahal|continents|oceans|tallest mountain|everest/i,
    english: `Here are the quick facts:

- **7 Continents:** Asia, Africa, North America, South America, Antarctica, Europe, Australia (Oceania).
- **5 Oceans:** Pacific (largest!), Atlantic, Indian, Southern, Arctic.
- **Tallest Mountain:** **Mount Everest** (8,848.86 m / 29,031.7 ft) in the Himalayas; **Mauna Kea** is actually taller (~10,210 m) if measured from its ocean-floor base!
- **India:** Capital is **New Delhi**; the **Taj Mahal** in Agra was commissioned in 1632 by Emperor Shah Jahan.`,
  },
  // Health, Food, Daily Life, Fitness & Sports
  {
    keywords: ['sleep', 'insomnia', 'tired', 'rest', 'dream', 'dreams', 'rem'],
    match: /why do we sleep|how much sleep|sleep better|dreams|rem sleep/i,
    english: `We spend about a third of our lives asleep because the brain uses sleep as its **overnight maintenance shift**:

- **Deep Sleep** repairs muscles, releases growth hormones, and clears metabolic waste out of brain tissue.
- **REM Sleep** (when most vivid dreams happen) sorts emotions and locks in new memories and skills you learned that day.
- For better sleep tonight: keep your room cool and dark, avoid heavy caffeine 8+ hours before bed, and dim bright phone screens ~30 minutes before sleeping.`,
  },
  {
    keywords: ['workout', 'gym', 'muscle', 'protein', 'fitness', 'weight loss', 'lose weight', 'cardio'],
    match: /build muscle|workout|lose weight|fat loss|protein|fitness/i,
    english: `Getting fitter really comes down to consistency across three basics:

1. **Movement / Training:** Mix **strength training** 3–4 days a week (squats, push-ups, rows, presses — slowly adding reps or weight) with brisk walking or cardio you enjoy.
2. **Nutrition:** Hit solid protein (~1.4–1.8g per kg of target body weight), prioritize whole foods/veggies/hydration, and keep calories slightly under maintenance for fat loss or slightly above for muscle gain.
3. **Recovery:** Aim for **7–9 hours of sleep** — muscles actually rebuild while you rest, not inside the gym!`,
  },
  {
    keywords: ['pasta', 'recipe', 'cook', 'cooking', 'biryani', 'pizza', 'chai', 'tea', 'coffee', 'food'],
    match: /recipe|how to make.*(pasta|chai|tea|coffee|pizza|biryani|omelette|pancake)|cook/i,
    english: `Here is a foolproof 15-minute **Garlic Butter & Herb Pasta** (or **Masala Chai** below!):

**Quick Garlic Pasta:**
1. Boil pasta in well-salted water until al dente; save **half a cup of pasta water** before draining.
2. Sauté sliced garlic + chili flakes in 2 tbsp olive oil/butter for 60 seconds (don't brown!).
3. Toss in the pasta, saved starchy water, grated parmesan, black pepper, and fresh basil/parsley — stir fast so it turns silky!

*(And if you wanted **Masala Chai**: simmer crushed ginger + 2 green cardamom pods + milk + water + black tea leaves + sugar for 4–5 minutes until rich caramel-tan and strain hot!)*`,
    hinglish: `Bilkul! **15-minute Creamy Garlic Pasta** ya **Kadak Masala Chai** dono easy hain:

- **Garlic Pasta:** Pasta ko namak wale paani me boil karke half-cup paani bacha lo. Pan me butter + garlic + chili flakes 1 min bhoono, fir pasta + bacha hua paani + cheese + black pepper daalkar mix kar do!
- **Kadak Masala Chai:** Paani me adrak aur elaichi koot kar ubaalo, fir chai patti + cheeni daal kar 2 min pakao, fir doodh daalkar 2–3 ubaal aane do aur chhaan kar piyo!`,
  },
  {
    keywords: ['cricket', 'football', 'soccer', 'messi', 'ronaldo', 'virat', 'kohli', 'chess', 'sports'],
    match: /cricket|football|soccer|offside|chess rules|ipl|world cup/i,
    english: `Sports breakdown right here:

- **Cricket:** Two teams of 11 trade innings scoring **runs** (1s/2s/3s running, **4** if the ball hits the boundary after bouncing, **6** if it clears it on the full) while 10 wickets end an innings.
- **Football (Soccer):** 90 minutes across two halves; **Offside** simply means an attacker can't be closer to the opponent's goal line than the ball AND the second-last defender when the ball is played to them.
- **Chess:** Protect your **King**, control the center four squares early, develop knights and bishops before bringing the Queen out too fast, and castle early for king safety!`,
  },
  {
    keywords: ['study', 'focus', 'procrastinate', 'procrastination', 'exam', 'exams', 'pomodoro', 'learn faster'],
    match: /study|focus|procrastinat|memorize|pomodoro|exam/i,
    english: `The fastest way to study without burning out is **Active Recall + Pomodoro**:

1. **25/5 Rhythm:** Study focused for 25 minutes (phone in another room), then take a real 5-minute stretch break.
2. **Test Yourself Early:** Instead of re-reading notes 4 times, read a page, close it, and write or speak everything you remember — gaps stick out immediately!
3. **Feynman Trick:** Try explaining the topic as simply as you would to a 10-year-old friend. Wherever you get stuck is the exact spot to review.`,
  },
  // Jokes, Riddles & Fun
  {
    keywords: ['joke', 'funny', 'laugh', 'humor', 'comedy'],
    match: /tell me a joke|make me laugh|funny joke|joke sunao/i,
    english: `Haha, okay here's a good one for you:

Why don't scientists trust atoms anymore?
**Because they make up everything!** 😄

*(Bonus one: A programmer's partner says "Go to the store and get a gallon of milk. If they have eggs, get a dozen." The programmer comes home with 12 gallons of milk — "They had eggs.")*`,
    hinglish: `Haha suno ek mast joke:

Teacher: "Batao Taj Mahal kahan hai?"
Student: "Sir, jahan kal tha wahin hoga, itna bhaari building kaun utha kar le jayega!" 😄`,
  },
  {
    keywords: ['riddle', 'puzzle', 'brain teaser'],
    match: /riddle|puzzle|brain teaser/i,
    english: `Here's a fun riddle for you:

**I speak without a mouth and hear without ears. I have no body, yet I come alive with wind. What am I?**

*(Think for a second...)*
**Answer:** An **echo**! Want another one?`,
  },
  {
    keywords: ['meaning of life', 'happiness', 'happy', 'life', 'philosophy', 'love'],
    match: /meaning of life|what is happiness|secret to happiness|what is love/i,
    english: `Deep question — and honestly a great one! Beyond the classic sci-fi answer (**42** from *The Hitchhiker's Guide to the Galaxy*!), most philosophers and psychologists agree happiness and meaning come down to three grounded things:

1. **Real connection** with people you care about.
2. **Building or learning things** that make you proud or curious.
3. **Being present** enough to enjoy tiny everyday moments — good music, a quiet walk, or laughing with a friend.`,
  },
  {
    keywords: ['samurai', 'armor', 'katana', 'shogun', 'bushido', 'japan'],
    match: /samurai|katana|shogun|bushido/i,
    english: `**Samurai armor history** spans more than 800 years of Japanese craftsmanship balancing mobility with protection:

- **Ō-yoroi (Heian–Kamakura period, 10th–14th c.):** Boxy armor worn by mounted archers, built from hundreds of small lacquered iron and leather scales (*kozane*) laced together with silk cords (*odoshi*).
- **Dō-maru & Hara-ate (Muromachi period):** Closer-fitting, lighter armor wrapped around the torso for fast infantry & sword combat as warfare shifted from horseback archery to foot soldiers.
- **Tōsei-gusoku (Sengoku–Edo period, 16th–19th c.):** Modern plate-style armor adapted to resist matchlock firearms (*tanegashima*), featuring solid iron breastplates (*dō*), protective *kabuto* helmets with crests, and throat guards (*nodowa*).`,
    hinglish: `**Samurai armor history** Japan ki 800+ saal purani war craft hai:
- **Ō-yoroi:** Ghode par ladne wale archers ke liye lacquered iron aur leather scales se bana armor.
- **Dō-maru:** Paidal ladne wale warriors ke liye halka aur flexible armor.
- **Tōsei-gusoku:** Sengoku period me guns se bachne ke liye solid iron plates aur *kabuto* helmet wala armor bana!`,
  },
  {
    keywords: ['react', 'hooks', 'usestate', 'useeffect', 'component', 'jsx', 'frontend'],
    match: /\breact\b|usestate|useeffect|react hooks/i,
    english: `**React** is a JavaScript library for building fast interactive UIs out of reusable components, and **React Hooks** let functional components manage state and side effects cleanly:

- **\`useState\`:** Stores dynamic UI values (counters, form inputs, toggles) and re-renders the component when updated.
- **\`useEffect\`:** Runs side effects after render — like fetching APIs, timers, or event listeners — with a cleanup function.
- **\`useMemo\` / \`useRef\`:** \`useMemo\` caches expensive calculations; \`useRef\` holds mutable DOM references or values without triggering re-renders.`,
    hinglish: `**React Hooks** simple functions hain jo functional components me state aur lifecycle features dete hain:

- **\`useState\`:** Component ka data (jaise score, input text, toggle) store aur update karta hai.
- **\`useEffect\`:** API fetch, timers, ya event listeners jaise side-effects handle karta hai render ke baad.
- **\`useRef\` & \`useMemo\`:** \`useRef\` DOM elements ya values ko bina re-render ke hold karta hai, aur \`useMemo\` heavy calculations cache karta hai!`,
  },
  {
    keywords: ['python', 'javascript', 'typescript', 'node', 'programming', 'coding'],
    match: /\b(what is python|what is javascript|python vs javascript|difference between js and ts|typescript)\b/i,
    english: `Quick breakdown of the top languages:

- **Python:** Clean, English-like syntax; dominant in AI/ML, automation, data science, and fast backend scripting.
- **JavaScript:** Runs natively in every browser (plus servers via Node.js), powering interactive websites, games, and full-stack apps.
- **TypeScript:** JavaScript with static type checking — catches bugs before your code even runs!`,
    hinglish: `**Python** AI, data science aur automation ke liye best hai kyunki iska syntax bilkul simple hai. **JavaScript** har browser me chalta hai aur websites/3D games banata hai, aur **TypeScript** JavaScript me type safety add karta hai taaki bugs pehle hi pakde jaayein!`,
  },
  {
    keywords: ['elon musk', 'spacex', 'tesla', 'starship', 'falcon'],
    match: /elon musk|spacex|starship|tesla/i,
    english: `**Elon Musk** is a tech entrepreneur known for founding/leading **SpaceX** (reusable orbital rockets like Falcon 9 and the heavy Starship vehicle), **Tesla** (electric vehicles, battery storage, and autonomous driving software), **Neuralink**, and **xAI**.`,
    hinglish: `**Elon Musk** ek famous tech entrepreneur hain jo **SpaceX** (reusable Falcon 9 & Starship rockets), **Tesla** (electric cars aur battery tech), **Neuralink**, aur **xAI** ke CEO/founder hain.`,
  },
  {
    keywords: ['gta', 'gta 6', 'rockstar', 'open world', '3d game', 'game studio'],
    match: /\bgta\b|gta\s*6|rockstar games/i,
    english: `**Grand Theft Auto (GTA)** is Rockstar Games' open-world action series — **GTA VI** takes players back to Leonida (inspired by Vice City / Florida) with dual protagonists Lucia & Jason.

Right inside **AI 3D Game Studio**, you can type prompts like \`GTA 6 neon vice city police chase\` or \`Ferrari highway racing\` to generate playable 3D worlds with unified procedural PBR vehicles, articulated character rigs, and responsive mobile controls!`,
    hinglish: `**GTA 6** Rockstar Games ka upcoming open-world game hai jo Leonida (Vice City / Florida) me set hai! Aur aap **AI 3D Game Studio** tab me \`GTA 6 city\` ya koi bhi 3D game prompt likh kar turant playable 3D game aur procedural PBR 3D world chala sakte ho.`,
  },
  {
    keywords: ['money', 'finance', 'invest', 'investing', 'saving', 'budget', 'rich'],
    match: /save money|invest|compound interest|budgeting|50\/30\/20/i,
    english: `The simplest personal finance rule of thumb is the **50 / 30 / 20 framework**:

- **50%** for essentials (rent, groceries, bills, transport).
- **30%** for wants (food out, hobbies, entertainment).
- **20%** straight into savings/investing first!

And why starting early matters: **compound interest** means your returns earn returns of their own — money invested in your 20s has decades to snowball compared to starting later.`,
  },
];

function scoreTopicMatch(q: string, entry: TopicEntry): number {
  if (entry.match && entry.match.test(q)) return 100;
  let score = 0;
  for (const kw of entry.keywords) {
    if (q.includes(kw.toLowerCase())) {
      score += kw.includes(' ') ? 3 : 2;
    }
  }
  return score;
}

function findBestKnowledgeTopic(q: string, lang: AppLanguage): string | null {
  let bestEntry: TopicEntry | null = null;
  let bestScore = 0;
  for (const entry of KNOWLEDGE_TOPICS) {
    const score = scoreTopicMatch(q, entry);
    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  }
  if (!bestEntry || bestScore < 3) return null;
  return lang === 'Hinglish' && bestEntry.hinglish ? bestEntry.hinglish : bestEntry.english;
}

/* ==================== GENERAL FRIENDLY CONVERSATIONAL REASONER ==================== */

function tryHandleFriendlyConversation(q: string, lang: AppLanguage): string | null {
  const hinglishDetected = lang === 'Hinglish' || /\b(bhai|yaar|kaise|kya|tum|aap|samjhao|batao|haan|nahi|achha|shukriya)\b/i.test(q);

  // Casual greetings & check-ins
  if (/^(hlo+|hi+|helo+|hello+|hey+|hola|namaste|namaskar|hii+|yo+|sup|what'?s up|wassup|good (morning|afternoon|evening|night)|kaise ho|how are you|how r u|how's it going|hey buddy|hello friend)[!.\s?,a-z]{0,20}$/i.test(q) &&
      !/\b(sky|code|math|solve|game|why|what is|explain)\b/i.test(q)) {
    if (hinglishDetected) {
      return `Heyy! Main bilkul badhiya hoon, shukriya! 😊 Batao aaj kya jaanna hai ya kis cheez me help chahiye? Coding, science, general knowledge, recipes, ya kuch bhi pooch lo!`;
    }
    return `Hey! Doing great — ready to help! 😊 Ask me anything — coding, science, history, math, recipes, or whatever you're curious about today.`;
  }

  // Gratitude / compliments
  if (/^(thanks?|thank you|thx|ty|shukriya|dhanyawad|awesome|cool|nice|great|love you|you are smart|good job|bahut badhiya)[!.\s]*$/i.test(q)) {
    return hinglishDetected
      ? `Anytime yaar! Koi aur sawal ho toh seedha pooch lena. 🙌`
      : `Anytime! Glad that helped — let me know if anything else comes up. 🙌`;
  }

  // Mood / emotional support
  if (/\b(i feel|i am|i'm|feeling)\s+(sad|tired|exhausted|stressed|anxious|lonely|bored|demotivated|overwhelmed|happy|excited)\b/i.test(q)) {
    if (/\b(happy|excited)\b/i.test(q)) {
      return `Awesome to hear that!! 🎉 Enjoy the moment — what's got you excited today?`;
    }
    if (/\bbored\b/i.test(q)) {
      return `Let's fix that! Want a mind-blowing space fact, a quick brain riddle, or a fresh 3D game idea to build in Game Studio?`;
    }
    return hinglishDetected
      ? `Sun kar bura laga yaar — thoda deep breath lo aur paani piyo. Kabhi kabhi din heavy lagta hai, aur isme kuch galat nahi. Agar baat karni ho ya koi fun cheez dekhni ho, main yahin hoon. 💙`
      : `I hear you — some days just feel heavy, and it's completely okay to take a breather. Step away for a few minutes, grab some water, and if you want to talk it out or switch gears to something fun, I'm right here. 💙`;
  }

  // Comparisons: "X vs Y"
  const vsMatch = q.match(/([a-z0-9 .+#-]{2,28})\s+(?:vs\.?|versus|compared to)\s+([a-z0-9 .+#-]{2,28})/i);
  if (vsMatch) {
    const a = vsMatch[1].replace(/^(between|compare|which is better)\s+/i, '').trim();
    const b = vsMatch[2].replace(/[?!.]+$/, '').trim();
    if (a && b) {
      return `Comparing **${a}** vs **${b}**:

- **Choose ${a}** when you want faster onboarding, direct simplicity, or its specific ecosystem strengths.
- **Choose ${b}** when you need deeper customization, scaling flexibility, or compatibility with its wider toolchain.

Tell me your exact use case (e.g., mobile game, study, budget, or production app) and I'll recommend the exact winner between **${a}** and **${b}**.`;
    }
  }

  // Actionable "how to" step guide when offline
  if (/^(how to|how do i|how can i)\s+/i.test(q)) {
    const subjectRaw = q
      .replace(/^(?:please\s+)?(?:how to|how do i|how can i)\s+/i, '')
      .replace(/\?+$/, '')
      .trim();
    if (subjectRaw.length >= 2) {
      const cleanSubject = subjectRaw.charAt(0).toUpperCase() + subjectRaw.slice(1);
      return hinglishDetected
        ? `**${cleanSubject}** karne ka sabse practical tarika:\n\n1. **Setup ready karo:** Pehle zaroori tools ya ingredients ek jagah ikattha karo.\n2. **Chhota step pehle lo:** Sabse basic working version start karo aur turant test karo.\n3. **Refine karo:** Result dekh kar jo step slow ya weak lage use improve karo.`
        : `Practical steps for **${cleanSubject}**:\n\n1. **Gather the essentials:** Prepare the core inputs, tools, or setup before starting.\n2. **Build the smallest working pass first:** Get a working baseline quickly rather than over-engineering step one.\n3. **Test and refine:** Check the output right away and adjust the weakest part first.`;
    }
  }

  return null;
}

function applyStyleTone(body: string, style: ResponseStyle): string {
  if (style === 'Concise') {
    const lines = body.split('\n').filter((l) => l.trim().length > 0);
    return lines.slice(0, 6).join('\n');
  }
  return body;
}

function applyCustomInstructionsFormatting(
  body: string,
  customInstructions?: string
): string {
  const custom = (customInstructions || '').trim();
  if (!custom) return body;
  let next = body;

  const callMeMatch = custom.match(/(?:call me|address me as|my name is)\s+([A-Za-z0-9 _-]{2,24})/i);
  if (callMeMatch && /^(?:hey|hello|hi|bilkul|here|sure|in any|our|modern|quick|a |the )/i.test(next)) {
    const preferredName = callMeMatch[1].trim().replace(/[.,!?]+$/, '');
    if (preferredName && !next.toLowerCase().includes(preferredName.toLowerCase())) {
      next = `${preferredName} — ${next}`;
    }
  }

  return next;
}

export function generateNexoraChatReply(params: NexoraChatReplyParams): string {
  const { messages, language: rawLanguage, responseStyle: rawStyle, attachments = [], customInstructions = '' } = params;
  const cleanCustom = customInstructions.trim();
  const language: AppLanguage =
    rawLanguage === 'English' && /\bhinglish\b/i.test(cleanCustom)
      ? 'Hinglish'
      : rawLanguage === 'English' && /\bhindi\b/i.test(cleanCustom)
        ? 'Hindi'
        : rawLanguage;
  const responseStyle: ResponseStyle =
    rawStyle === 'Balanced' && /\b(concise|short|brief|bullets?|tldr)\b/i.test(cleanCustom)
      ? 'Concise'
      : rawStyle;
  const finishReply = (text: string) =>
    applyCustomInstructionsFormatting(applyStyleTone(text, responseStyle), cleanCustom);
  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
  const rawQuery = (lastUser?.content || '').trim();
  const q = rawQuery.toLowerCase();

  // Check attached text/code files first
  const textAtts = [...attachments, ...(lastUser?.attachments || [])].filter((a) => a.textContent);
  if (textAtts.length > 0) {
    const first = textAtts[0];
    const isCode = /\.(ts|tsx|js|jsx|py|html|css|json|sql|cpp|java|lua|cs)$/i.test(first.name);
    if (isCode) {
      return finishReply(analyzeCodeSnippet(first.textContent || '', first.name));
    }
    return finishReply(summarizePlainText(first.textContent || ''));
  }

  // Math / Formula solver (check early so combined prompts like "15% of 480 and who made you?" solve math cleanly)
  const mathAns = trySolveMathQuestion(rawQuery, language);

  // Identity, credits, and "who made you" — warm, friendly, zero external credits
  const asksIdentity = /\b(who are you|who made you|credit|credits|gemini|google|openai|unlimited|model are you|nexora)\b/i.test(q);
  if (asksIdentity && !/code|html|css|python|solve|explain/i.test(q)) {
    const identityText =
      language === 'Hinglish'
        ? `Main **NEXORA Core** hoon — aapka AI assistant jo English, Hindi aur Hinglish me direct answers deta hai! Maths, coding, science, history, ya game ideas — kuch bhi poochiye, main seedha jawab dunga.`
        : `I'm **NEXORA Core** — your AI assistant ready with unlimited help! Ask me about science, coding, maths, history, daily life, or anything else and I'll give you a direct answer.`;

    if (mathAns) {
      return finishReply(`${mathAns}\n\n---\n\n${identityText}`);
    }
    return finishReply(identityText);
  }

  // Context follow-ups ("shorter", "simpler", "hinglish")
  if (/^(make it shorter|shorter|brief|tldr|simpler|explain simpler|in hinglish|hinglish me)/i.test(q) && messages.length >= 2) {
    const prevAssistant = [...messages]
      .reverse()
      .find((m) => m.role === 'assistant' && m.content.trim().length > 0);
    if (prevAssistant) {
      if (/hinglish/i.test(q)) {
        return finishReply(`Simple Hinglish summary:\n\n${summarizePlainText(prevAssistant.content)}`);
      }
      return finishReply(summarizePlainText(prevAssistant.content));
    }
  }

  // Pasted code fence analysis
  const fencedCode = rawQuery.match(/```[\w]*\n([\s\S]+?)```/);
  if (fencedCode) {
    return finishReply(analyzeCodeSnippet(fencedCode[1], 'Your Snippet'));
  }

  // Explicit summarize prefix
  if (/^summar(?:ize|ise|y)\b[:\s]*/i.test(rawQuery) && rawQuery.length > 90) {
    const body = rawQuery.replace(/^summar(?:ize|ise|y)\b[:\s]*/i, '');
    return finishReply(summarizePlainText(body));
  }

  if (mathAns) {
    return finishReply(mathAns);
  }

  // Iteration & Self-Correction when user flags basic / broken / repetitive output
  if (
    /\b(basic|broken|repetitive|stiff|clipping|floating|flat pacing|boring|not working|too simple)\b/i.test(q) &&
    messages.length >= 2
  ) {
    const hinglishMode = language === 'Hinglish' || language === 'Hindi' || /\b(bhai|yaar|kaise|kya|batao)\b/i.test(q);
    const flaws: string[] = [];
    if (/stiff|camera|snap/i.test(q)) flaws.push('**Stiff Camera:** Replace instant position assignment with exponential frame-rate damping (`camera.position.lerp(..., 1 - Math.exp(-8 * dt))`) and damped look-at targets.');
    if (/clip|float|ground|collision|hitbox/i.test(q)) flaws.push('**Ground & Collision Bounds:** Snap entity Y to terrain height + contact shadow disc (`y = terrainY + 0.02`) and resolve solid obstacles via `THREE.Box3` / AABB push-out.');
    if (/repetitive|flat|loop|static|basic|boring/i.test(q)) flaws.push('**Flat Pacing & Empty World:** Vary shot framing/actions across 4+ acts and populate roads, landmarks, practical lights, particles, and clear HUD feedback.');
    if (flaws.length === 0) {
      flaws.push(
        '**Camera & Movement Feel:** Switch to smoothed exponential camera damping, clamped delta-time (`Math.min(dt, 0.05)`), and distinct `idle / move / sprint / jump / action` states.',
        '**World Depth & Collisions:** Add solid AABB obstacle push-out, ground snapping with contact shadows, landmarks, and visual HUD feedback.'
      );
    }
    return finishReply(
      hinglishMode
        ? `**Diagnosis & Upgrade Plan:**\n${flaws.map((f) => `- ${f}`).join('\n')}\n\nNext step: **AI 3D Game Studio** ya **Animated Video Studio** me seedha batao kaunsa upgrade chahiye (jaise *"add damped chase cam, rain, and highway landmarks"*), aur main existing project ko bina reset kiye upgrade kar dunga.`
        : `**Diagnosis & Concrete Upgrade Fix:**\n${flaws.map((f) => `- ${f}`).join('\n')}\n\nShare your target prompt or ask me to apply these upgrades directly in **AI 3D Game Studio** or **Video Studio**—I will upgrade the existing mechanics rather than repeating the old layout.`
    );
  }

  // MODE 1: 3D Game & Interactive World Builder in Chat
  const asksGameBuild =
    !/\b(what is|who made|history of|explain|tell me about)\b/i.test(q) &&
    /\b(build|create|make|generate|design|write)\b.*\b(game|3d world|open[- ]?world|racing|driving|shooter|rpg|adventure|parkour|platformer|simulator)\b/i.test(q);
  if (asksGameBuild) {
    const cleanSubject = rawQuery.replace(/^(?:please\s+)?(?:build|create|make|generate|design|write)\s+(?:a|an|the)?\s*/i, '').trim() || '3D Adventure World';
    return finishReply(
      `### Game Blueprint — ${cleanSubject}
- **Core Loop & Objective:** Explore landmarks, complete checkpoint/combat objectives, earn combo score, and trigger Win/Retry progression.
- **Controls:** \`WASD\` / Arrow Keys to move, \`Shift\` to sprint/boost, \`Space\` to jump/action, Mouse/Touch-drag to orbit, plus mobile virtual joystick & action buttons.
- **Camera Behavior:** Damped third-person follow (\`1 - Math.exp(-7 * dt)\`) looking ahead of velocity with smooth collision pull-in—zero jarring snaps.
- **World & Collision Rules:** Ground-snapped player/NPCs with contact shadows, \`THREE.Box3\` AABB solid obstacle resolution, and world perimeter bounds so nothing floats or clips.
- **Visual Atmosphere:** Hemisphere sky/ground fill + shadow-casting directional sun, exponential fog horizon, road/landmark props, particle trails, and clean corner HUD.

\`\`\`javascript
// Modular Delta-Time Player + Damped Camera Core (Three.js)
const state = { mode: 'idle', vel: new THREE.Vector3(), grounded: true, stamina: 100 };

function updatePlayer(dt, input, obstacles, camera, target) {
  const safeDt = Math.min(dt, 0.05);
  const speed = input.sprint && state.stamina > 5 ? 14 : 8.5;
  state.mode = input.moveLen > 0.1 ? (input.sprint ? 'sprint' : 'move') : state.grounded ? 'idle' : 'jump';

  target.position.x += input.dirX * speed * safeDt;
  target.position.z += input.dirZ * speed * safeDt;
  // Ground snap & AABB push-out
  target.position.y = Math.max(0, getTerrainHeight(target.position.x, target.position.z));
  resolveAABBCollisions(target, obstacles);

  // Smooth damped follow camera (no snap)
  const desiredCam = target.position.clone().add(new THREE.Vector3(0, 5.2, 11.5));
  camera.position.lerp(desiredCam, 1 - Math.exp(-7 * safeDt));
  camera.lookAt(target.position.x, target.position.y + 1.4, target.position.z);
}
\`\`\`

Open **AI 3D Game Studio** to play and iterate on the full playable 3D build live!`
    );
  }

  // MODE 2: AI Video Studio Storyboard in Chat (3-6 shots, never 1 static slide)
  const asksVideoStoryboard =
    !/\b(what is|who made|history of|explain)\b/i.test(q) &&
    /\b(create|make|generate|direct|write|plan)\b.*\b(video|animation|animated scene|storyboard|reel|short|trailer|cutscene|scene)\b/i.test(q);
  if (asksVideoStoryboard) {
    const cleanTopic = rawQuery.replace(/^(?:please\s+)?(?:create|make|generate|direct|write|plan)\s+(?:a|an|the)?\s*/i, '').trim() || 'Cinematic Scene';
    const isHindi = language === 'Hindi' || language === 'Hinglish' || /\b(hindi|hinglish|mein|ka|ki)\b/i.test(q);
    return finishReply(
      `### Multi-Scene Video Storyboard — ${cleanTopic}

1. **Shot 1 (0–4s) · Wide Establishing Orbit**
   - **Action & Environment:** Sweeping arrival reveal introducing the hero subject of *${cleanTopic}* inside a richly lit landmark setting.
   - **Lighting & Palette:** Golden-sky directional rim light, cool atmospheric haze, crisp foreground silhouettes.
   - **Audio / Voiceover:** ${isHindi ? `"Safar ki shuruat hoti hai — ${cleanTopic} ek naye drishya me jeevant ho uthta hai."` : `"Opening wide across the world as ${cleanTopic} steps into motion."`}
2. **Shot 2 (4–8s) · Smooth Tracking Push**
   - **Action & Environment:** Subject accelerates forward past roadside/environmental landmarks as camera tracks alongside at eye level.
   - **Lighting & Palette:** Dynamic contrast, subtle lens bloom on practical lights, brisk motion flow.
   - **Audio / Voiceover:** ${isHindi ? `"Raftar tez hoti hai aur har mod par nayi detail samne aati hai."` : `"Momentum builds frame by frame as the tracking camera locks onto the action."`}
3. **Shot 3 (8–12s) · Low-Angle Dolly Close-Up**
   - **Action & Environment:** Tight heroic angle highlighting expression, texture, particles, and decisive turning beat.
   - **Lighting & Palette:** Deep shadows with warm key light and subtle embers/rain reflections.
   - **Audio / Voiceover:** ${isHindi ? `"Asli focus ab details aur turning point par aata hai."` : `"Closing in for the decisive turning beat where every detail shines."`}
4. **Shot 4 (12–16s) · Sweeping Aerial Finale**
   - **Action & Environment:** Smooth crane rise revealing the full scale of the world as the sequence resolves cleanly.
   - **Lighting & Palette:** Balanced twilight gradient, subtle ambient swells, crisp title-safe framing.
   - **Audio / Voiceover:** ${isHindi ? `"Oonchai se aakhiri nazara — ek yaadgar finale ke saath."` : `"Rising overhead into a clean aerial reveal to close the story."`}

Open **Video Studio** to render all 4–6 shots with voiceover and export!`
    );
  }

  // Rich multi-domain knowledge base (scored match)
  const topicAns = findBestKnowledgeTopic(q, language);
  if (topicAns) {
    return finishReply(topicAns);
  }

  // Code generation requests
  const codeAns = tryGenerateCodeResponse(rawQuery);
  if (codeAns) {
    return finishReply(codeAns);
  }

  // Friendly brainstorming & ideas
  if (/\b(ideas?|brainstorm|plan|roadmap|title|youtube)\b/i.test(q)) {
    const subject = rawQuery.replace(/\b(give me|ideas for|brainstorm|make a|plan for|tips for)\b/gi, '').trim() || 'your idea';
    return finishReply(
      `Here are 3 concrete directions for **${subject}**:

1. **Hook Early:** Lead with a clear problem or striking visual in the first 5 seconds.
2. **Focus on One Core Feature:** Make the primary mechanic or takeaway unmistakable before adding extras.
3. **Iterate with Real Feedback:** Ship a minimal pass, test it, and polish the highest-impact detail next.`
    );
  }

  // Direct conversational / comparison / how-to handler
  const conversational = tryHandleFriendlyConversation(rawQuery, language);
  if (conversational) {
    return finishReply(conversational);
  }

  // Clean offline fallback without patronizing filler phrases
  const cleanPhrase = rawQuery.replace(/[?!.]+$/, '').trim();
  if (language === 'Hinglish' || /\b(kya|kaise|kyu|kaun|batao|samjhao|hindi|hinglish)\b/i.test(q)) {
    return finishReply(`Offline mode me **"${cleanPhrase}"** ka full live lookup available nahi hai. Kripya apna sawal thoda detail me likhein (jaise maths calculation, code error, ya specific concept), ya live AI connection check karein taaki main turant exact jawab de sakun.`);
  }
  return finishReply(`Live lookup isn't reachable right now for **"${cleanPhrase}"**. Share specific details, code, or numbers you're working with—or retry once connected—and I'll give you a precise answer.`);
}
