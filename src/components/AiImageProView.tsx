import React, { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { generateAiImagePro } from '../utils/apiClient';
import { saveImageToHistory } from '../utils/creationHistory';
import { AI_IMAGE_PRO_COST_TENTHS, formatCredits } from '../utils/creditsConfig';
import { resolveImageExportSize } from '../utils/nexoraLogic';
import type { ReferenceImageInput } from '../types/nexora';

const PRO_STORAGE_KEY = 'nexora_image_pro_v1';

const PRO_STYLES = [
  'Photorealistic',
  'Cinematic 3D',
  'Anime & Manga',
  'Concept Art',
  'Digital Oil Painting',
  'Studio Product',
  'Cyberpunk Neon',
  'Architectural',
] as const;

const ASPECT_RATIOS: Array<{ id: '1:1' | '16:9' | '9:16' | '4:3'; dims: string }> = [
  { id: '1:1', dims: '1024×1024' },
  { id: '16:9', dims: '1280×720' },
  { id: '9:16', dims: '720×1280' },
  { id: '4:3', dims: '1024×768' },
];

const QUICK_PROMPTS = [
  'Nordic glass cabin overlooking misty pine fjords at blue hour, warm interior glow',
  'Matte obsidian mechanical chronograph watch resting on wet basalt stone, studio rim light',
  'Rain-soaked neon street market in Neo-Tokyo with steaming ramen stall, 35mm documentary',
  'Sunlit terracotta courtyard garden with olive trees and dramatic afternoon shadows',
];

interface ProImageRecord {
  id: string;
  title: string;
  prompt: string;
  refinedPrompt: string;
  style: string;
  aspectRatio: '1:1' | '16:9' | '9:16' | '4:3';
  imageUrl: string;
  model: string;
  providerLabel: string;
  seed: number;
  artDirectionNotes: string;
  createdAt: number;
}

function loadSavedProImages(): ProImageRecord[] {
  try {
    const raw = localStorage.getItem(PRO_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 8) : [];
  } catch {
    return [];
  }
}

function persistProImages(items: ProImageRecord[]): void {
  try {
    localStorage.setItem(PRO_STORAGE_KEY, JSON.stringify(items.slice(0, 6)));
  } catch {
    // Ignore storage quota limits on large base64 data URLs
  }
}

async function readResizedReference(file: File): Promise<ReferenceImageInput> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Failed to read "${file.name}".`));
    reader.readAsDataURL(file);
  });

  const resized = await new Promise<{ dataUrl: string; mimeType: string }>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxEdge = 1024;
      const scale = Math.min(1, maxEdge / Math.max(img.width || 1, img.height || 1));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl, mimeType: file.type || 'image/jpeg' });
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      resolve({
        dataUrl: canvas.toDataURL(outMime, 0.9),
        mimeType: outMime,
      });
    };
    img.onerror = () => resolve({ dataUrl, mimeType: file.type || 'image/jpeg' });
    img.src = dataUrl;
  });

  const commaIdx = resized.dataUrl.indexOf(',');
  const dataBase64 = commaIdx >= 0 ? resized.dataUrl.slice(commaIdx + 1) : resized.dataUrl;

  return {
    id: `pro_ref_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: file.name || 'reference.png',
    mimeType: resized.mimeType,
    dataBase64,
    previewUrl: resized.dataUrl,
  };
}

async function exportImageAsPngDataUrl(
  imageUrl: string,
  aspectRatio: '1:1' | '16:9' | '9:16' | '4:3'
): Promise<string> {
  if (imageUrl.startsWith('data:image/png')) {
    return imageUrl;
  }
  const [w, h] = resolveImageExportSize(aspectRatio);
  return new Promise<string>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(imageUrl);
          return;
        }
        ctx.fillStyle = '#090D16';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(imageUrl);
      }
    };
    img.onerror = () => resolve(imageUrl);
    img.src = imageUrl;
  });
}

interface AiImageProViewProps {
  isUnlimited?: boolean;
  onOpenInEditor?: (payload: { title: string; imageUrl: string }) => void;
}

export const AiImageProView: React.FC<AiImageProViewProps> = ({
  isUnlimited = false,
  onOpenInEditor,
}) => {
  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');
  const [style, setStyle] = useState<string>(PRO_STYLES[0]);
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '16:9' | '9:16' | '4:3'>('1:1');
  const [enhancePrompt, setEnhancePrompt] = useState(true);
  const [seedInput, setSeedInput] = useState('');
  const [referenceImage, setReferenceImage] = useState<ReferenceImageInput | null>(null);
  const [gallery, setGallery] = useState<ProImageRecord[]>(loadSavedProImages);
  const [selectedId, setSelectedId] = useState<string>(() => loadSavedProImages()[0]?.id || '');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeItem = gallery.find((g) => g.id === selectedId) || gallery[0] || null;
  const costLabel = `${formatCredits(AI_IMAGE_PRO_COST_TENTHS)} Cr`;

  const handleFileSelected = async (file?: File | null) => {
    if (!file || !file.type.startsWith('image/')) return;
    setError(null);
    try {
      const processed = await readResizedReference(file);
      setReferenceImage(processed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reference image.');
    }
  };

  const runGeneration = async (overridePrompt?: string) => {
    const cleanPrompt = (overridePrompt ?? prompt).trim();
    if ((!cleanPrompt && !referenceImage) || isGenerating) return;

    setIsGenerating(true);
    setError(null);

    try {
      const parsedSeed = seedInput.trim() ? Number(seedInput.trim()) : undefined;
      const res = await generateAiImagePro({
        prompt: cleanPrompt,
        style,
        aspectRatio,
        negativePrompt: negativePrompt.trim() || undefined,
        enhancePrompt,
        seed: Number.isFinite(parsedSeed) && (parsedSeed as number) >= 0 ? parsedSeed : undefined,
        referenceImage: referenceImage
          ? {
              name: referenceImage.name,
              mimeType: referenceImage.mimeType,
              dataBase64: referenceImage.dataBase64,
            }
          : undefined,
      });

      const created: ProImageRecord = {
        id: `imgpro_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: res.title || cleanPrompt.slice(0, 48) || 'AI Generated Artwork',
        prompt: cleanPrompt || 'Reference-guided AI image',
        refinedPrompt: res.refinedPrompt || cleanPrompt,
        style,
        aspectRatio: res.aspectRatio || aspectRatio,
        imageUrl: res.imageUrl,
        model: res.model,
        providerLabel: res.providerLabel,
        seed: res.seed,
        artDirectionNotes: res.artDirectionNotes,
        createdAt: Date.now(),
      };

      const nextGallery = [created, ...gallery].slice(0, 8);
      setGallery(nextGallery);
      setSelectedId(created.id);
      persistProImages(nextGallery);

      saveImageToHistory({
        id: created.id,
        prompt: created.prompt,
        style: created.style,
        aspectRatio: created.aspectRatio,
        title: created.title,
        svgMarkup: res.svgMarkup || '',
        imageUrl: created.imageUrl,
        mode: 'pixel',
        palette: res.palette || [],
        artDirectionNotes: created.artDirectionNotes,
        createdAt: created.createdAt,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI image generation failed. Credits refunded.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runGeneration();
  };

  const handleDownloadPng = async (item: ProImageRecord) => {
    const pngDataUrl = await exportImageAsPngDataUrl(item.imageUrl, item.aspectRatio);
    const link = document.createElement('a');
    const safeSlug = item.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'nexora-ai-image';
    link.href = pngDataUrl;
    link.download = `${safeSlug}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleCopyRefinedPrompt = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDeleteGalleryItem = (id: string) => {
    const next = gallery.filter((item) => item.id !== id);
    setGallery(next);
    persistProImages(next);
    if (selectedId === id) {
      setSelectedId(next[0]?.id || '');
    }
  };

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              AI Image Studio Pro
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Generate high-resolution AI artwork from text prompts and optional image references.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>{isUnlimited ? 'Unlimited Owner Mode' : `${formatCredits(AI_IMAGE_PRO_COST_TENTHS)} Credits per generation`}</span>
            <span aria-hidden="true">·</span>
            <span>Auto Refund on Failure</span>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Controls */}
          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#101726] lg:col-span-5"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="image-pro-prompt"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Image Prompt
                </label>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {isUnlimited ? 'Unlimited' : `${costLabel} / gen`}
                </span>
              </div>
              <textarea
                id="image-pro-prompt"
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe subject, environment, lighting, camera framing, and colors..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((sample, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPrompt(sample)}
                    className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    Preset {idx + 1}
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Reference Photo */}
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Reference Image (Optional)
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    void handleFileSelected(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{referenceImage ? 'Replace Photo' : 'Attach Photo'}</span>
                </button>
              </div>
              {referenceImage && (
                <div className="mt-2 flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src={referenceImage.previewUrl}
                      alt={referenceImage.name}
                      referrerPolicy="no-referrer"
                      className="h-11 w-11 shrink-0 rounded-lg object-cover"
                    />
                    <span className="truncate text-xs text-slate-700 dark:text-slate-200">
                      {referenceImage.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReferenceImage(null)}
                    aria-label="Remove reference image"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/10 hover:text-red-500"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Style Presets */}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Visual Style
              </label>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                {PRO_STYLES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setStyle(item)}
                    className={`rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors whitespace-nowrap truncate ${
                      style === item
                        ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:border-cyan-400 dark:text-cyan-300'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            {/* Aspect Ratio */}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Aspect Ratio
              </label>
              <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                {ASPECT_RATIOS.map((ratio) => (
                  <button
                    key={ratio.id}
                    type="button"
                    onClick={() => setAspectRatio(ratio.id)}
                    className={`rounded-lg border px-2 py-2 text-center text-xs font-medium transition-colors tabular-nums ${
                      aspectRatio === ratio.id
                        ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:border-cyan-400 dark:text-cyan-300'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {ratio.id}
                  </button>
                ))}
              </div>
            </div>

            {/* Negative Prompt + Seed */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="image-pro-negative"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Avoid / Negative Prompt
                </label>
                <input
                  id="image-pro-negative"
                  type="text"
                  value={negativePrompt}
                  onChange={(e) => setNegativePrompt(e.target.value)}
                  placeholder="blurry, watermark, text, extra limbs"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="image-pro-seed"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Seed (Optional)
                </label>
                <input
                  id="image-pro-seed"
                  type="number"
                  min={0}
                  value={seedInput}
                  onChange={(e) => setSeedInput(e.target.value)}
                  placeholder="Auto"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white tabular-nums"
                />
              </div>
            </div>

            {/* Enhance Toggle */}
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900/70">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                AI Prompt Director (adds lighting &amp; lens details)
              </span>
              <input
                type="checkbox"
                checked={enhancePrompt}
                onChange={(e) => setEnhancePrompt(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
            </label>

            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={(!prompt.trim() && !referenceImage) || isGenerating}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-45"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Generating AI Image...</span>
                </>
              ) : (
                <>
                  <Wand2 className="h-4 w-4" />
                  <span>
                    {isUnlimited ? 'Generate AI Image' : `Generate AI Image · ${costLabel}`}
                  </span>
                </>
              )}
            </button>
          </form>

          {/* Right Output Viewport + Session Gallery */}
          <div className="flex flex-col gap-5 lg:col-span-7">
            <div className="flex flex-1 flex-col rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#101726]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                <div className="min-w-0">
                  <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {activeItem ? activeItem.title : 'AI Generation Canvas'}
                  </h2>
                  {activeItem && (
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {activeItem.aspectRatio} · {activeItem.providerLabel} · Seed {activeItem.seed}
                    </p>
                  )}
                </div>

                {activeItem && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isGenerating}
                      onClick={() => void runGeneration(activeItem.prompt)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>{isUnlimited ? 'Regenerate' : `Regenerate · ${costLabel}`}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownloadPng(activeItem)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download PNG</span>
                    </button>
                    {onOpenInEditor && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenInEditor({
                            title: activeItem.title,
                            imageUrl: activeItem.imageUrl,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 whitespace-nowrap"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span>Edit in Studio</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-1 flex-col justify-center">
                {isGenerating ? (
                  <div className="flex min-h-[360px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-6 text-center dark:border-slate-800 dark:bg-[#090D16]">
                    <Loader2 className="h-8 w-8 animate-spin text-indigo-600 dark:text-cyan-400" />
                    <p className="mt-3 text-sm font-medium text-slate-900 dark:text-white">
                      Synthesizing your AI image...
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {style} · {aspectRatio}
                    </p>
                  </div>
                ) : activeItem ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-950 dark:border-slate-800">
                      <img
                        src={activeItem.imageUrl}
                        alt={activeItem.title}
                        referrerPolicy="no-referrer"
                        className="max-h-[460px] w-full object-contain"
                      />
                    </div>
                    <div className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900/70">
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="font-medium text-slate-700 dark:text-slate-200">
                          {activeItem.refinedPrompt}
                        </p>
                        {activeItem.artDirectionNotes && (
                          <p className="text-slate-500 dark:text-slate-400">
                            {activeItem.artDirectionNotes}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyRefinedPrompt(activeItem.refinedPrompt)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 shrink-0"
                      >
                        {copiedPrompt ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-500" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy Prompt</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex min-h-[360px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center dark:border-slate-800 dark:bg-[#090D16]">
                    <ImageIcon className="h-10 w-10 text-slate-400 dark:text-slate-600" />
                    <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
                      Ready to generate your AI image
                    </p>
                    <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                      Enter a prompt on the left and click Generate AI Image. Each generation costs{' '}
                      {formatCredits(AI_IMAGE_PRO_COST_TENTHS)} credits and automatically refunds if the request fails.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {gallery.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#101726]">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-display text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Recent Pro Generations ({gallery.length})
                  </h3>
                  <span className="flex items-center gap-1 text-[11px] text-slate-400">
                    <Sparkles className="h-3 w-3" />
                    <span>Click any render to inspect or download</span>
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {gallery.map((item) => {
                    const isSelected = activeItem?.id === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`group relative overflow-hidden rounded-xl border transition-colors ${
                          isSelected
                            ? 'border-indigo-500 ring-1 ring-indigo-500 dark:border-cyan-400 dark:ring-cyan-400'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedId(item.id)}
                          className="block w-full text-left"
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="aspect-square w-full bg-slate-950 object-cover"
                          />
                          <div className="px-2 py-1.5">
                            <p className="truncate text-[11px] font-medium text-slate-800 dark:text-slate-100">
                              {item.title}
                            </p>
                            <p className="truncate text-[10px] text-slate-400">
                              {item.style} · {item.aspectRatio}
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteGalleryItem(item.id)}
                          aria-label={`Remove ${item.title}`}
                          className="absolute top-1.5 right-1.5 rounded-md bg-slate-950/75 p-1 text-slate-300 opacity-0 transition-opacity hover:text-red-400 group-hover:opacity-100 focus-visible:opacity-100"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
