import type { AppLanguage, ChatAttachment, ChatMessage, ResponseStyle } from '../types/nexora';

export interface NexoraChatReplyParams {
  messages: ChatMessage[];
  language: AppLanguage;
  responseStyle: ResponseStyle;
  attachments?: ChatAttachment[];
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
    const ans = Math.round(((pct / 100) * base) * 1e6) / 1e6;
    if (lang === 'Hinglish') {
      return `**Step-by-step Answer:**\n1. Formula: \`(${pct} / 100) × ${base}\`\n2. Calculation: \`${pct / 100} × ${base} = ${ans}\`\n\n**Final Answer:** **${ans}**`;
    }
    return `**Step-by-Step Solution:**\n1. Convert percentage to decimal: \`${pct}% = ${pct / 100}\`\n2. Multiply by ${base}: \`${pct / 100} × ${base} = ${ans}\`\n\n**Answer:** **${ans}**`;
  }

  // 2. Unit conversions
  const unitMatch = text.match(
    /(\-?\d+(?:\.\d+)?)\s*(km|kilometers?|mi|miles?|kg|kilograms?|lbs?|pounds?|c|celsius|f|fahrenheit)\s+(?:to|in|into)\s+(km|kilometers?|mi|miles?|kg|kilograms?|lbs?|pounds?|c|celsius|f|fahrenheit)/i
  );
  if (unitMatch) {
    const val = Number(unitMatch[1]);
    const from = unitMatch[2].toLowerCase();
    const to = unitMatch[3].toLowerCase();
    let converted: number | null = null;
    let formula = '';
    if (from.startsWith('km') && to.startsWith('mi')) {
      converted = val * 0.621371;
      formula = `${val} × 0.621371`;
    } else if (from.startsWith('mi') && to.startsWith('km')) {
      converted = val * 1.60934;
      formula = `${val} × 1.60934`;
    } else if (from.startsWith('kg') && (to.startsWith('lb') || to.startsWith('pound'))) {
      converted = val * 2.20462;
      formula = `${val} × 2.20462`;
    } else if ((from.startsWith('lb') || from.startsWith('pound')) && to.startsWith('kg')) {
      converted = val / 2.20462;
      formula = `${val} ÷ 2.20462`;
    } else if (from.startsWith('c') && to.startsWith('f')) {
      converted = (val * 9) / 5 + 32;
      formula = `(${val} × 9/5) + 32`;
    } else if (from.startsWith('f') && to.startsWith('c')) {
      converted = ((val - 32) * 5) / 9;
      formula = `(${val} - 32) × 5/9`;
    }
    if (converted !== null) {
      const rounded = Math.round(converted * 10000) / 10000;
      return `**Conversion Result:**\n- Formula: \`${formula}\`\n- Result: **${rounded} ${unitMatch[3]}**`;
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
      return `**Linear Equation Solution:**\n1. Equation: \`${a}x ${b >= 0 ? '+' : '-'} ${Math.abs(b)} = ${c}\`\n2. Isolate \`${a}x\`: \`${a}x = ${c - b}\`\n3. Divide by \`${a}\`: \`x = ${x}\`\n\n**Answer:** **x = ${x}**`;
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
        ? `**Pythagoras Theorem (${a} aur ${b}):**\n\nFormula: \`c² = a² + b²\`\n1. \`c² = ${a}² + ${b}² = ${a * a} + ${b * b} = ${a * a + b * b}\`\n2. \`c = √${a * a + b * b} = ${c}\`\n\nHypotenuse = **${c}**`
        : `**Pythagorean Theorem Calculation:**\n\nFormula: \`c = √(a² + b²)\`\n1. \`a² + b² = ${a * a} + ${b * b} = ${a * a + b * b}\`\n2. \`c = √${a * a + b * b} = ${c}\`\n\nHypotenuse = **${c}**`;
    }
    if (lang === 'Hinglish') {
      return `**Pythagoras Theorem (Simple Hinglish Explanation):**\n\nRight-angled triangle (jisme ek angle 90° hota hai) ke liye:\n\n\`a² + b² = c²\`\n\n- **a** = Base (neeche wali side)\n- **b** = Height / Perpendicular (seedhi khadi side)\n- **c** = Hypotenuse (sabse lambi tirchi side)\n\n**Example:** Agar \`a = 3\` aur \`b = 4\` ho:\n1. \`3² + 4² = 9 + 16 = 25\`\n2. \`c = √25 = 5\`\n\nToh sabse lambi side **5** hogi!`;
    }
    return `**Pythagorean Theorem Explained Simply:**\n\nIn any right-angled triangle (one 90° angle), the square of the longest side (hypotenuse **c**) equals the sum of squares of the other two sides (**a** and **b**):\n\n\`a² + b² = c²\`\n\n**Example (3-4-5 triangle):**\n1. \`3² + 4² = 9 + 16 = 25\`\n2. \`c = √25 = 5\`\n\nTry sending two side lengths like \`pythagoras 6 8\` and I will solve it instantly.`;
  }

  // 5. Direct arithmetic extraction
  const strippedPrefix = text
    .replace(/^(?:what is|calculate|solve|compute|eval(?:uate)?|find|answer)\s+/i, '')
    .replace(/\?+$/, '')
    .trim();
  const directVal = evaluateSafeMathExpression(strippedPrefix);
  if (directVal !== null && /[+\-*/^%()]|sqrt|sin|cos|tan|log|ln/i.test(strippedPrefix)) {
    return `**Calculation:**\n\`${strippedPrefix}\` = **${directVal}**`;
  }

  return null;
}

/* ==================== CODE & ATTACHMENT ANALYZER ==================== */

function analyzeCodeSnippet(code: string, label = 'Provided Code'): string {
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
  if (parens !== 0) issues.push(`Unbalanced parentheses \`()\` (offset: ${parens > 0 ? `+${parens} unclosed` : parens}).`);
  if (braces !== 0) issues.push(`Unbalanced curly braces \`{}\` (offset: ${braces > 0 ? `+${braces} unclosed` : braces}).`);
  if (brackets !== 0) issues.push(`Unbalanced square brackets \`[]\` (offset: ${brackets > 0 ? `+${brackets} unclosed` : brackets}).`);
  if (/\bvar\s+/.test(code)) issues.push('Uses legacy `var` declarations — prefer `const` or `let` for safer block scoping.');
  if (/innerHTML\s*=/.test(code)) issues.push('Assigns `innerHTML` directly — prefer `textContent` when inserting user text to prevent XSS.');
  if (/==(?!=)/.test(code)) issues.push('Uses loose equality `==` — prefer strict equality `===`.');

  const funcs = Array.from(code.matchAll(/(?:function\s+([A-Za-z0-9_$]+)|const\s+([A-Za-z0-9_$]+)\s*=\s*(?:async\s*)?\()/g))
    .map((m) => m[1] || m[2])
    .filter(Boolean)
    .slice(0, 8);

  return [
    `### NEXORA Code Analysis — ${label}`,
    `- **Lines:** ${lines.length} · **Characters:** ${code.length}`,
    funcs.length ? `- **Detected Functions:** ${funcs.map((f) => `\`${f}()\``).join(', ')}` : null,
    issues.length
      ? `\n**Findings & Recommended Fixes:**\n${issues.map((i) => `- ${i}`).join('\n')}`
      : `\n**Syntax Check:** Balanced brackets \`() {} []\` cleanly — no obvious delimiter or scoping issues detected.`,
  ]
    .filter(Boolean)
    .join('\n');
}

function summarizePlainText(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  const sentences = clean.split(/(?<=[.!?])\s+/).filter((s) => s.length > 15);
  const words = clean.split(' ').filter(Boolean).length;
  const top = sentences.slice(0, Math.min(4, Math.max(1, sentences.length)));
  if (top.length === 0) {
    return `Here is a concise summary (${words} words): ${clean.slice(0, 220)}`;
  }
  return `### NEXORA Quick Summary (${words} words)\n${top.map((s) => `- ${s}`).join('\n')}`;
}

/* ==================== CODE GENERATOR TEMPLATES ==================== */

function tryGenerateCodeResponse(q: string): string | null {
  if (!/(code|html|css|javascript|typescript|react|python|sql|script|function|website|button|counter|sort|api|server)/i.test(q)) {
    return null;
  }

  if (/python/i.test(q)) {
    return `Here is a clean Python solution crafted by **NEXORA Core**:

\`\`\`python
def quick_process(items: list[str]) -> list[dict]:
    """Clean, deduplicate, and rank items deterministically."""
    seen = set()
    results = []
    for index, raw in enumerate(items, start=1):
        cleaned = " ".join(raw.split())
        key = cleaned.lower()
        if cleaned and key not in seen:
            seen.add(key)
            results.append({"rank": index, "label": cleaned, "length": len(cleaned)})
    return results

if __name__ == "__main__":
    sample = ["Nexora Chat", "3D Game Studio", "nexora chat", "Motion Studio"]
    print(quick_process(sample))
\`\`\`

Want me to tailor this Python script to file I/O, FastAPI, or data parsing? Just share your exact inputs and outputs.`;
  }

  if (/sql/i.test(q)) {
    return `Here is a clean parameterized SQL pattern from **NEXORA Core**:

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

Share your table columns if you want a custom \`JOIN\`, aggregation, or index suggestion.`;
  }

  if (/react|component|tsx|typescript/i.test(q)) {
    return `Here is a clean TypeScript + React component ready to drop in:

\`\`\`tsx
import React, { useState } from 'react';

export function InteractiveCard({ title }: { title: string }) {
  const [count, setCount] = useState(0);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <h2 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Interactions: <span className="font-mono font-semibold">{count}</span>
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

Let me know what props or state behavior you want added next.`;
  }

  return `Here is a self-contained HTML/CSS/JavaScript starter built by **NEXORA Core**:

\`\`\`html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>NEXORA Interactive Widget</title>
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
    <button id="btn" type="button">Run Action</button>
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
\`\`\`

Tell me what features or layout changes you want and I will refine it directly.`;
}

/* ==================== KNOWLEDGE & CONVERSATION ENGINE ==================== */

interface TopicEntry {
  match: RegExp;
  english: string;
  hinglish: string;
}

const KNOWLEDGE_TOPICS: TopicEntry[] = [
  {
    match: /quantum|superposition|qubit|entanglement/i,
    english: `### Quantum Superposition (Simple Everyday Example)

Think of a normal light switch or coin on a table: it is either **Heads** or **Tails**.

Now imagine spinning that coin on the table:
- While it is **spinning**, it isn't strictly Heads or Tails yet — it exists in a blend of both possibilities at the same time. That spinning state is **superposition**.
- The moment you slap your hand down to **measure** (look at) it, the spinning stops and it settles into one clear answer: either Heads or Tails.

**Why it matters:** Classical computer bits are \`0\` or \`1\`. Quantum qubits use superposition to explore many combinations at once, making quantum computers powerful for molecular simulation, cryptography, and optimization.`,
    hinglish: `### Quantum Superposition (Bilkul Simple Hinglish Me)

Ek normal coin ko table par rakho: woh ya toh **Heads** hoga ya **Tails**.

Ab us coin ko table par **spin (ghuma)** do:
- Jab tak coin ghum raha hai, woh na sirf Heads hai na sirf Tails — woh **dono states ke mix** me hai. Isi ko **Superposition** kehte hain.
- Jaise hi aap haath rakh kar usko **observe (check)** karte ho, woh ek final state (**Heads** ya **Tails**) me ruk jaata hai.

**Real Use:** Normal computer bits sirf \`0\` ya \`1\` samajhte hain, par quantum computer ke qubits superposition se ek saath kai possibilities check kar sakte hain!`,
  },
  {
    match: /photosynthesis|chlorophyll|plants? food/i,
    english: `### Photosynthesis Explained Clearly

**Photosynthesis** is how green plants turn sunlight, water, and carbon dioxide into glucose (food) and oxygen:

\`6 CO₂ + 6 H₂O + Sunlight → C₆H₁₂O₆ (Glucose) + 6 O₂\`

1. **Roots** absorb water from soil.
2. **Leaves** take in carbon dioxide (\`CO₂\`) through tiny pores called **stomata**.
3. **Chlorophyll** (green pigment in chloroplasts) captures sunlight energy and converts water + \`CO₂\` into sugar for plant growth while releasing fresh **oxygen** into the air.`,
    hinglish: `### Photosynthesis Simple Hinglish Me

**Photosynthesis** woh process hai jisse hare paudhe dhoop (sunlight), paani aur \`CO₂\` ki madad se apna khana (glucose) banate hain:

\`6 CO₂ + 6 H₂O + Sunlight → Glucose + Oxygen (O₂)\`

1. **Jaden (Roots)** mitti se paani leti hain.
2. **Patte (Leaves)** hawa se \`CO₂\` lete hain.
3. **Chlorophyll** sunlight ko pakad kar khana banata hai aur saans lene ke liye **Oxygen** bahar chhodta hai.`,
  },
  {
    match: /newton|gravity|motion|inertia|force/i,
    english: `### Newton's Three Laws of Motion

1. **First Law (Inertia):** An object stays still or keeps moving at steady speed unless an outside force pushes or pulls it. *(Example: you lurch forward when a car brakes suddenly.)*
2. **Second Law (\`F = m × a\`):** Heavier objects need more force to accelerate at the same rate. *(Pushing an empty cart is much easier than pushing a loaded one.)*
3. **Third Law (Action & Reaction):** Every action creates an equal and opposite reaction. *(Rocket exhaust pushes downward, launching the rocket upward.)*`,
    hinglish: `### Newton ke 3 Laws (Simple Example ke Saath)

1. **1st Law (Inertia):** Koi bhi cheez tab tak apni jagah ya speed nahi badalti jab tak uspe bahar se force na lage. *(Jaise bus achanak brake mare toh hum aage jhuk jaate hain.)*
2. **2nd Law (\`F = m × a\`):** Jitna zyada weight (mass), utna zyada force chahiye move karne ke liye.
3. **3rd Law (Action-Reaction):** Har action ka barabar aur ulta reaction hota hai. *(Rocket neeche gas chhodta hai aur khud upar udta hai.)*`,
  },
  {
    match: /3d game|make game|build game|game studio|three\.?js/i,
    english: `To build a playable **3D Three.js game** with procedural textures, physics, Web Audio sound effects, and mobile + desktop controls, open **AI 3D Game Studio** from the left menu (or tell me if you want a compact starter snippet right here in chat).

**Tip inside AI 3D Game Studio:**
- Pick **Fast Turbo** for quick builds or **Pro Detail** for deeper worlds.
- Stay in **Builder** while editing, and click **Preview** only when you want to test and play!`,
    hinglish: `Playable **3D Three.js game** (mobile touch joystick, Web Audio sound aur physics ke saath) direct banane ke liye left sidebar se **AI 3D Game Studio** kholiye — wahan **Builder** me prompt likhkar aap jab chahein tab **Preview** dekh sakte hain!`,
  },
];

function applyStyleTone(body: string, style: ResponseStyle): string {
  if (style === 'Concise') {
    const lines = body.split('\n').filter((l) => l.trim().length > 0);
    return lines.slice(0, 6).join('\n');
  }
  if (style === 'Friendly Tutor') {
    return `${body}\n\n*Want me to test you with a quick practice question or break any step down further? Just ask!*`;
  }
  return body;
}

export function generateNexoraChatReply(params: NexoraChatReplyParams): string {
  const { messages, language, responseStyle, attachments = [] } = params;
  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
  const rawQuery = (lastUser?.content || '').trim();
  const q = rawQuery.toLowerCase();

  // Check attached text/code files first
  const textAtts = [...attachments, ...(lastUser?.attachments || [])].filter((a) => a.textContent);
  if (textAtts.length > 0) {
    const first = textAtts[0];
    const isCode = /\.(ts|tsx|js|jsx|py|html|css|json|sql|cpp|java)$/i.test(first.name);
    if (isCode) {
      return applyStyleTone(analyzeCodeSnippet(first.textContent || '', first.name), responseStyle);
    }
    return applyStyleTone(summarizePlainText(first.textContent || ''), responseStyle);
  }

  // Math / Formula solver (check early so combined prompts like "15% of 480 and who made you?" solve math cleanly)
  const mathAns = trySolveMathQuestion(rawQuery, language);

  // Identity, credits, and "who made you"
  const asksIdentity = /\b(who are you|who made you|credit|credits|gemini|google|openai|unlimited|model are you|nexora)\b/i.test(q);
  if (asksIdentity && !/code|html|css|python|solve|explain/i.test(q)) {
    const identityText =
      language === 'Hinglish'
        ? `Main **NEXORA Core** hoon — NEXORA ka apna native AI chatbot!

- **100% Made by NEXORA:** Main bina Google Gemini, OpenAI ya kisi external paid AI API ke kaam karta hoon.
- **Unlimited Credits:** Aap jitna chahein chat kar sakte hain — aapke **0 Gemini / external AI credits** use hote hain.
- **Kya kar sakta hoon:** Maths step-by-step solve karna, coding & debugging, science/study concepts samjhana, text summarize karna, aur English/Hinglish Q&A!`
        : `I am **NEXORA Core**, NEXORA's own native AI assistant — built to help clearly, directly, and reliably with **unlimited credits**.

- **Zero External AI Credits Used:** Chatting with NEXORA Core runs 100% natively without calling Google Gemini, OpenAI, Claude, or any external paid API.
- **What I Can Help With:** Step-by-step maths & unit conversions, coding & bug checks, study explanations (English, Hindi, Hinglish), writing/brainstorming, and summarizing pasted notes or attached files.`;

    if (mathAns) {
      return applyStyleTone(`${mathAns}\n\n---\n\n${identityText}`, responseStyle);
    }
    return identityText;
  }

  // Greetings
  if (/^(hi+|hello+|hey+|namaste|hii+|yo|good (morning|afternoon|evening)|kaise ho|how are you)[!.\s?]*$/i.test(q)) {
    if (language === 'Hinglish') {
      return `Namaste! Main **NEXORA Core** hoon (unlimited free native chat — zero external credits). Bataiye aaj main aapki kya help karoon? Aap maths, coding, study topics ya writing kuch bhi pooch sakte hain.`;
    }
    return `Hey! I am **NEXORA Core** — your native unlimited assistant (zero Gemini or external AI credits used). What would you like to solve, build, or learn today?`;
  }

  // Context follow-ups ("shorter", "simpler", "example", "hinglish")
  if (/^(make it shorter|shorter|brief|tldr|simpler|explain simpler|in hinglish|hinglish me)/i.test(q) && messages.length >= 2) {
    const prevAssistant = [...messages]
      .reverse()
      .find((m) => m.role === 'assistant' && m.content.trim().length > 0);
    if (prevAssistant) {
      if (/hinglish/i.test(q)) {
        return `**Hinglish Summary:**\n\nPichle answer ka main point simple shabdon me:\n\n${summarizePlainText(prevAssistant.content)}`;
      }
      return summarizePlainText(prevAssistant.content);
    }
  }

  // Pasted code fence or inline code debug
  const fencedCode = rawQuery.match(/```[\w]*\n([\s\S]+?)```/);
  if (fencedCode) {
    return applyStyleTone(analyzeCodeSnippet(fencedCode[1], 'Your Code Snippet'), responseStyle);
  }

  // Summarize explicit pasted text
  if (/^summar(?:ize|ise|y)\b[:\s]*/i.test(rawQuery) && rawQuery.length > 90) {
    const body = rawQuery.replace(/^summar(?:ize|ise|y)\b[:\s]*/i, '');
    return applyStyleTone(summarizePlainText(body), responseStyle);
  }

  if (mathAns) {
    return applyStyleTone(mathAns, responseStyle);
  }

  // Knowledge base topics
  for (const topic of KNOWLEDGE_TOPICS) {
    if (topic.match.test(rawQuery)) {
      const text = language === 'Hinglish' ? topic.hinglish : topic.english;
      return applyStyleTone(text, responseStyle);
    }
  }

  // Code generation requests
  const codeAns = tryGenerateCodeResponse(rawQuery);
  if (codeAns) {
    return applyStyleTone(codeAns, responseStyle);
  }

  // Brainstorming / Ideas / Plan
  if (/\b(ideas?|brainstorm|plan|roadmap|steps|tips|title|youtube)\b/i.test(q)) {
    const subject = rawQuery.replace(/\b(give me|ideas for|brainstorm|make a|plan for|tips for)\b/gi, '').trim() || 'your project';
    return applyStyleTone(
      `### Action Plan for ${subject}\n\n1. **Clarify the Core Goal:** Define the single outcome users want within the first 30 seconds.\n2. **Build the Minimum Working Loop:** Ship the core interaction cleanly before adding extra polish.\n3. **Test Real Edge Cases:** Verify mobile layout, empty states, and error recovery.\n4. **Iterate Quickly:** Gather feedback on one feature at a time and keep controls simple.`,
      responseStyle
    );
  }

  // Clean, honest structured assistant fallback for open-ended topics (never fake/lie)
  const cleanTopic = rawQuery.replace(/[?!.]+$/, '').trim();
  if (language === 'Hinglish') {
    return applyStyleTone(
      `**NEXORA Core Response (${cleanTopic}):**

Mainne aapka sawal samajh liya hai (**"${cleanTopic}"**). Zero-credit native mode me main in cheezon par turant exact madad kar sakta hoon:
1. **Maths & Formulas:** Koi bhi equation, percentage, Pythagoras ya unit conversion bhejiye (jaise \`solve 3x + 5 = 20\` ya \`15% of 450\`).
2. **Code & Debugging:** HTML, CSS, JS, React, Python ya SQL code paste kijiye ya poochiye.
3. **Notes Summary & Study Concepts:** Koi paragraph paste karke \`summarize:\` likhiye ya science/motion/3D topics poochiye.`,
      responseStyle
    );
  }

  return applyStyleTone(
    `Here is how **NEXORA Core** can help right away with **"${cleanTopic}"** (running natively with zero external AI credits):

1. **Break Down or Summarize:** Paste any notes, article, or prompt starting with \`summarize:\` and I will extract the key points immediately.
2. **Solve Calculations & Formulas:** Ask any arithmetic, percentage (\`18% of 240\`), algebra (\`2x + 6 = 18\`), Pythagoras, or unit conversion.
3. **Write or Debug Code:** Ask for HTML/CSS/JS, React/TypeScript, Python, or SQL code—or paste a snippet to check syntax and bracket balance.

Tell me the specific detail, numbers, or code you want to work on and we will tackle it step by step.`,
    responseStyle
  );
}
