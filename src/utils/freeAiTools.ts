import type {
  DirectAiEngineId,
  StudioCreationMode,
  VideoAspectRatio,
  VideoFormatType,
} from '../types/nexora';

export type FreeAiToolCategory = 'video' | 'app';

export interface FreeAiToolEntry {
  id: DirectAiEngineId;
  name: string;
  shortLabel: string;
  categories: FreeAiToolCategory[];
  tagline: string;
  studioModelId: string;
  defaultVideoFormat: Exclude<VideoFormatType, 'auto'>;
  defaultAspectRatio: VideoAspectRatio;
  defaultAppMode: StudioCreationMode;
  starterPrompt: string;
}

export const FREE_AI_TOOLS: FreeAiToolEntry[] = [
  {
    id: 'meta_ai',
    name: 'Meta AI',
    shortLabel: 'Meta AI',
    categories: ['video', 'app'],
    tagline: 'Built-in Llama 3.3 cinema & interactive builder',
    studioModelId: 'meta-ai',
    defaultVideoFormat: 'cinematic_story',
    defaultAspectRatio: '16:9',
    defaultAppMode: 'game',
    starterPrompt:
      'Build an ultra-realistic 3D neon street racing game with rain reflections, turbo boost, and dynamic chase camera',
  },
  {
    id: 'yt_ai',
    name: 'YT AI Studio',
    shortLabel: 'YT AI',
    categories: ['video'],
    tagline: 'Built-in vertical 9:16 Shorts & viral reel director',
    studioModelId: 'meta-ai',
    defaultVideoFormat: 'shorts',
    defaultAspectRatio: '9:16',
    defaultAppMode: 'game',
    starterPrompt:
      'Create a high-energy 9:16 dance stage reel with volumetric spotlights, laser beams, and synced beat captions',
  },
  {
    id: 'google_vids',
    name: 'Google Vids',
    shortLabel: 'Google Vids',
    categories: ['video', 'app'],
    tagline: 'Built-in widescreen AI presentation deck & interactive web studio',
    studioModelId: 'google-vids',
    defaultVideoFormat: 'presentation_slideshow',
    defaultAspectRatio: '16:9',
    defaultAppMode: 'webapp',
    starterPrompt:
      'Create an interactive executive presentation deck web app with animated KPI slides, charts, and speaker notes',
  },
  {
    id: 'zsky_ai',
    name: 'ZSky AI',
    shortLabel: 'ZSky AI',
    categories: ['video', 'app'],
    tagline: 'Built-in ZSky motion scenes & full-stack app generator',
    studioModelId: 'zsky-ai',
    defaultVideoFormat: '2d_motion',
    defaultAspectRatio: '16:9',
    defaultAppMode: 'webapp',
    starterPrompt:
      'Build a sleek modern SaaS dashboard web app with interactive charts, dark mode, and live filtering',
  },
];

export function getFreeAiToolsByCategory(category: FreeAiToolCategory): FreeAiToolEntry[] {
  return FREE_AI_TOOLS.filter((tool) => tool.categories.includes(category));
}
