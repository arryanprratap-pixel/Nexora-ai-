export type FreeAiToolCategory = 'video' | 'app';

export interface FreeAiToolEntry {
  id: 'meta_ai' | 'yt_ai' | 'google_vids' | 'zsky_ai' | 'google_flow';
  name: string;
  shortLabel: string;
  url: string;
  categories: FreeAiToolCategory[];
  tagline: string;
}

export const FREE_AI_TOOLS: FreeAiToolEntry[] = [
  {
    id: 'meta_ai',
    name: 'Meta AI',
    shortLabel: 'Meta AI',
    url: 'https://www.meta.ai/',
    categories: ['video', 'app'],
    tagline: 'Free AI video, reels & visual studio',
  },
  {
    id: 'yt_ai',
    name: 'YT AI Studio',
    shortLabel: 'YT AI',
    url: 'https://studio.youtube.com/',
    categories: ['video'],
    tagline: 'YouTube Dream Screen, Shorts & creator AI',
  },
  {
    id: 'google_vids',
    name: 'Google Vids',
    shortLabel: 'Google Vids',
    url: 'https://docs.google.com/videos/u/0',
    categories: ['video', 'app'],
    tagline: 'Free Google AI video & presentation creator',
  },
  {
    id: 'zsky_ai',
    name: 'ZSky AI',
    shortLabel: 'ZSky AI',
    url: 'https://zsky.ai/',
    categories: ['video', 'app'],
    tagline: 'Free AI video & app generator',
  },
  {
    id: 'google_flow',
    name: 'Google Flow',
    shortLabel: 'Google Flow',
    url: 'https://labs.google/fx/tools/flow',
    categories: ['video'],
    tagline: 'Google Labs AI filmmaking canvas',
  },
];

export function getFreeAiToolsByCategory(category: FreeAiToolCategory): FreeAiToolEntry[] {
  return FREE_AI_TOOLS.filter((tool) => tool.categories.includes(category));
}

export async function copyPromptForExternalTool(rawPrompt: string): Promise<boolean> {
  const clean = (rawPrompt || '').trim();
  if (!clean || typeof navigator === 'undefined') return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(clean);
      return true;
    }
  } catch {
    // Fall back to execCommand copy below
  }
  try {
    if (typeof document !== 'undefined') {
      const ta = document.createElement('textarea');
      ta.value = clean;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    }
  } catch {
    // Ignore clipboard restrictions
  }
  return false;
}
