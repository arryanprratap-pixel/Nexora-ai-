import React, { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  FileText,
  Image as ImageIcon,
  Layers,
  Loader2,
  Package,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { generateEbookCoverArt, generateKindleBook } from '../utils/apiClient';
import { saveEbookToHistory } from '../utils/creationHistory';
import { EBOOK_GEN_COST_TENTHS, formatCredits } from '../utils/creditsConfig';
import {
  BOOK_COVER_THEMES,
  BOOK_GENRES,
  computeKdpPaperbackDimensions,
  computeTargetBookStructure,
  normalizeBookProject,
  PAPERBACK_PAPER_TYPES,
  PAPERBACK_TRIM_SIZES,
  stripHtmlTags,
} from '../utils/ebookBuilder';
import {
  renderKindleEbookCoverDataUrl,
  renderPaperbackCoverPdfBlob,
  renderPaperbackWrapCoverDataUrl,
} from '../utils/ebookCoverRenderer';
import {
  buildBookDocxBlob,
  buildBookHtmlString,
  buildBookInteriorPdfBlob,
  buildBookMarkdownString,
  buildBookTextString,
  buildCompleteKdpBundleZipBlob,
  buildEpubBlob,
  buildKdpCopySheetText,
} from '../utils/ebookExporters';
import type {
  AppLanguage,
  BookCoverTheme,
  BookFormatMode,
  BookGenre,
  GeneratedBookProject,
  PaperbackPaperType,
  PaperbackTrimSize,
} from '../types/nexora';

const EBOOK_STORAGE_KEY = 'nexora_ebooks_v1';

const BOOK_STARTERS: Array<{
  id: string;
  label: string;
  prompt: string;
  genre: BookGenre;
  theme: BookCoverTheme;
  pages: number;
}> = [
  {
    id: 'focus',
    label: 'Deep Focus & AI Guide',
    prompt: 'Practical handbook on building deep focus habits, calm creative systems, and digital clarity in an age of constant distraction',
    genre: 'Self-Help & Mindset',
    theme: 'Minimalist Serif',
    pages: 100,
  },
  {
    id: 'cyber',
    label: 'Cyberpunk Thriller Novel',
    prompt: 'Fast-paced cyberpunk detective thriller set in Neo-Mumbai 2094 where a memory archivist uncovers a corporate skyline conspiracy',
    genre: 'Sci-Fi & Cyberpunk',
    theme: 'Cyberpunk Neon',
    pages: 120,
  },
  {
    id: 'startup',
    label: 'Solopreneur Playbook',
    prompt: 'Step-by-step playbook for launching profitable digital products, micro-SaaS businesses, and independent creative income streams',
    genre: 'Business & Entrepreneurship',
    theme: 'Editorial Noir',
    pages: 80,
  },
  {
    id: 'story',
    label: 'Mystic Mountain Adventure',
    prompt: 'Inspiring Himalayan adventure story about a young cartographer searching for a forgotten brass compass and ancient valley',
    genre: 'Fantasy & Adventure',
    theme: 'Golden Horizon',
    pages: 100,
  },
];

function loadSavedBooks(): GeneratedBookProject[] {
  try {
    const raw = localStorage.getItem(EBOOK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? (parsed as GeneratedBookProject[]).slice(0, 10).map(normalizeBookProject)
      : [];
  } catch {
    return [];
  }
}

function persistBooks(items: GeneratedBookProject[]): void {
  const shrink = (b: GeneratedBookProject) => ({
    ...b,
    renderedPaperbackWrapDataUrl:
      b.renderedPaperbackWrapDataUrl && b.renderedPaperbackWrapDataUrl.length > 180000
        ? undefined
        : b.renderedPaperbackWrapDataUrl,
    renderedEbookCoverDataUrl:
      b.renderedEbookCoverDataUrl && b.renderedEbookCoverDataUrl.length > 180000
        ? undefined
        : b.renderedEbookCoverDataUrl,
  });

  for (const maxCount of [8, 4, 2, 1]) {
    try {
      const compact = items.slice(0, maxCount).map(shrink);
      localStorage.setItem(EBOOK_STORAGE_KEY, JSON.stringify(compact));
      return;
    } catch {
      // Retry with fewer cached manuscripts if localStorage quota is tight
    }
  }
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function triggerDataUrlDownload(dataUrl: string, fileName: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function slugifyTitle(title: string): string {
  return (
    (title || 'nexora-book')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'nexora-book'
  );
}

interface KindleBookStudioViewProps {
  language?: AppLanguage;
  defaultAuthorName?: string;
  isUnlimited?: boolean;
}

type StudioTab = 'manuscript' | 'cover' | 'export' | 'publish';

export const KindleBookStudioView: React.FC<KindleBookStudioViewProps> = ({
  language = 'English',
  defaultAuthorName = 'A. R. Sterling',
  isUnlimited = false,
}) => {
  const [prompt, setPrompt] = useState(BOOK_STARTERS[0].prompt);
  const [formatMode, setFormatMode] = useState<BookFormatMode>('ebook_and_paperback');
  const [genre, setGenre] = useState<BookGenre | 'Auto'>('Auto');
  const [targetPagesInput, setTargetPagesInput] = useState<string>('100');
  const [penName, setPenName] = useState(defaultAuthorName || 'A. R. Sterling');
  const [trimSize, setTrimSize] = useState<PaperbackTrimSize>('6x9');
  const [paperType, setPaperType] = useState<PaperbackPaperType>('cream');
  const [coverTheme, setCoverTheme] = useState<BookCoverTheme>('Editorial Noir');
  const [marketplace, setMarketplace] = useState<'Amazon.com' | 'Amazon.in' | 'Amazon.co.uk'>('Amazon.com');

  const [isGenerating, setIsGenerating] = useState(false);
  const [isRenderingCover, setIsRenderingCover] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [books, setBooks] = useState<GeneratedBookProject[]>(loadSavedBooks);
  const [activeBook, setActiveBook] = useState<GeneratedBookProject | null>(
    () => loadSavedBooks()[0] || null
  );
  const [activeTab, setActiveTab] = useState<StudioTab>('manuscript');
  const [selectedChapterIdx, setSelectedChapterIdx] = useState<number>(0);
  const [coverPreviewMode, setCoverPreviewMode] = useState<'kindle' | 'paperback'>('kindle');
  const [descViewMode, setDescViewMode] = useState<'html' | 'preview'>('html');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const parsedTargetPages = useMemo(() => {
    const num = Number(targetPagesInput);
    if (!Number.isFinite(num) || num <= 0) return 100;
    return Math.max(10, Math.min(600, Math.round(num)));
  }, [targetPagesInput]);

  const plannedStructure = useMemo(
    () => computeTargetBookStructure(parsedTargetPages, trimSize),
    [parsedTargetPages, trimSize]
  );

  const costLabel = useMemo(
    () => (isUnlimited ? 'Unlimited' : `${formatCredits(EBOOK_GEN_COST_TENTHS)} Cr`),
    [isUnlimited]
  );

  const updateActiveBook = (updater: (prev: GeneratedBookProject) => GeneratedBookProject) => {
    setActiveBook((prev) => {
      if (!prev) return prev;
      const next = normalizeBookProject({ ...updater(prev), updatedAt: Date.now() });
      setBooks((list) => {
        const updatedList = [next, ...list.filter((b) => b.id !== next.id)].slice(0, 10);
        persistBooks(updatedList);
        return updatedList;
      });
      saveEbookToHistory(next);
      return next;
    });
  };

  // Re-composite Kindle front cover + full Paperback wrap whenever needed
  const compositeBookCovers = async (book: GeneratedBookProject): Promise<GeneratedBookProject> => {
    const kindleDataUrl = await renderKindleEbookCoverDataUrl(book, 0.5);
    const wrapRes = await renderPaperbackWrapCoverDataUrl(book, 120);
    return {
      ...book,
      renderedEbookCoverDataUrl: kindleDataUrl || book.renderedEbookCoverDataUrl,
      renderedPaperbackWrapDataUrl: wrapRes.pngDataUrl || book.renderedPaperbackWrapDataUrl,
    };
  };

  useEffect(() => {
    if (!activeBook) return;
    if (activeBook.renderedEbookCoverDataUrl && activeBook.renderedPaperbackWrapDataUrl) return;
    let cancelled = false;
    void compositeBookCovers(activeBook).then((updated) => {
      if (!cancelled) {
        setActiveBook(updated);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeBook?.id]);

  const handleCopyText = async (key: string, value: string) => {
    if (!value) return;
    let copiedOk = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        copiedOk = true;
      }
    } catch {
      copiedOk = false;
    }
    if (!copiedOk && typeof document !== 'undefined') {
      try {
        const el = document.createElement('textarea');
        el.value = value;
        el.setAttribute('readonly', 'true');
        el.className = 'fixed -left-[9999px] top-0 opacity-0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      } catch {
        // Best-effort clipboard fallback
      }
    }
    setCopiedField(key);
    setTimeout(() => setCopiedField((prev) => (prev === key ? null : prev)), 1500);
  };

  const handleGenerateBook = async () => {
    if (!prompt.trim() || isGenerating) return;
    setIsGenerating(true);
    setError(null);

    try {
      const { book } = await generateKindleBook({
        prompt: prompt.trim(),
        formatMode,
        genre,
        language,
        targetPages: parsedTargetPages,
        penName: penName.trim() || 'A. R. Sterling',
        trimSize,
        paperType,
        coverTheme,
        primaryMarketplace: marketplace,
      });

      const normalized = normalizeBookProject(book);

      // Generate cover illustration automatically as part of creation
      let bookWithArt = normalized;
      try {
        const coverRes = await generateEbookCoverArt({
          prompt: normalized.coverArtPrompt,
          title: normalized.kdp.title,
          theme: normalized.coverTheme,
        });
        if (coverRes.coverArtUrl) {
          bookWithArt = { ...bookWithArt, coverArtUrl: coverRes.coverArtUrl };
        }
      } catch {
        // Canvas editorial foil cover remains crisp even offline
      }

      const finalBook = await compositeBookCovers(bookWithArt);
      setActiveBook(finalBook);
      setSelectedChapterIdx(0);
      setActiveTab('manuscript');
      setBooks((prev) => {
        const next = [finalBook, ...prev.filter((b) => b.id !== finalBook.id)].slice(0, 10);
        persistBooks(next);
        return next;
      });
      saveEbookToHistory(finalBook);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate your book.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRegenerateCoverArt = async () => {
    if (!activeBook || isRenderingCover) return;
    setIsRenderingCover(true);
    setError(null);
    try {
      const res = await generateEbookCoverArt({
        prompt: activeBook.coverArtPrompt,
        title: activeBook.kdp.title,
        theme: activeBook.coverTheme,
        seed: Date.now(),
      });
      const updatedWithArt: GeneratedBookProject = {
        ...activeBook,
        coverArtUrl: res.coverArtUrl || activeBook.coverArtUrl,
      };
      const composited = await compositeBookCovers(updatedWithArt);
      updateActiveBook(() => composited);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not refresh cover art.');
    } finally {
      setIsRenderingCover(false);
    }
  };

  const handleCoverThemeChange = async (nextTheme: BookCoverTheme) => {
    if (!activeBook) return;
    const draft = { ...activeBook, coverTheme: nextTheme };
    const composited = await compositeBookCovers(draft);
    updateActiveBook(() => composited);
  };

  const handleUpdateKdpMetadata = async (patch: Partial<GeneratedBookProject['kdp']>) => {
    if (!activeBook) return;
    const totalWords = activeBook.chapters.reduce((acc, c) => acc + c.wordCount, 0) + 250;
    const nextTrim = patch.trimSize || activeBook.kdp.trimSize;
    const nextPaper = patch.paperType || activeBook.kdp.paperType;
    const nextBleed = patch.bleed !== undefined ? patch.bleed : activeBook.kdp.bleed;
    const dims = computeKdpPaperbackDimensions(totalWords, nextTrim, nextPaper, nextBleed);
    const merged: GeneratedBookProject = {
      ...activeBook,
      kdp: {
        ...activeBook.kdp,
        ...patch,
        ...dims,
        descriptionPlain: patch.descriptionHtml
          ? stripHtmlTags(patch.descriptionHtml)
          : activeBook.kdp.descriptionPlain,
      },
    };
    const composited = await compositeBookCovers(merged);
    updateActiveBook(() => composited);
  };

  const handleDeleteBook = (id: string) => {
    const next = books.filter((b) => b.id !== id);
    setBooks(next);
    persistBooks(next);
    if (activeBook?.id === id) {
      setActiveBook(next[0] || null);
      setSelectedChapterIdx(0);
    }
  };

  const handleDownloadFormat = async (
    fmt: 'epub' | 'pdf' | 'docx' | 'html' | 'md' | 'txt' | 'zip' | 'cover_png' | 'thumb_jpg' | 'wrap_png' | 'wrap_pdf'
  ) => {
    if (!activeBook) return;
    const slug = slugifyTitle(activeBook.kdp.title);

    switch (fmt) {
      case 'epub':
        triggerBlobDownload(buildEpubBlob(activeBook), `${slug}-kindle.epub`);
        break;
      case 'pdf':
        triggerBlobDownload(
          buildBookInteriorPdfBlob(activeBook),
          `${slug}-interior-${activeBook.kdp.trimSize}.pdf`
        );
        break;
      case 'docx':
        triggerBlobDownload(buildBookDocxBlob(activeBook), `${slug}-manuscript.docx`);
        break;
      case 'html':
        triggerBlobDownload(
          new Blob([buildBookHtmlString(activeBook)], { type: 'text/html;charset=utf-8' }),
          `${slug}-ebook.html`
        );
        break;
      case 'md':
        triggerBlobDownload(
          new Blob([buildBookMarkdownString(activeBook)], { type: 'text/markdown;charset=utf-8' }),
          `${slug}.md`
        );
        break;
      case 'txt':
        triggerBlobDownload(
          new Blob([buildBookTextString(activeBook)], { type: 'text/plain;charset=utf-8' }),
          `${slug}.txt`
        );
        break;
      case 'zip':
        triggerBlobDownload(buildCompleteKdpBundleZipBlob(activeBook), `${slug}-amazon-kdp-bundle.zip`);
        break;
      case 'cover_png': {
        const hiRes = await renderKindleEbookCoverDataUrl(activeBook, 1.0);
        triggerDataUrlDownload(hiRes || activeBook.renderedEbookCoverDataUrl || '', `${slug}-kindle-cover-1600x2560.png`);
        break;
      }
      case 'thumb_jpg': {
        const coverUrl = await renderKindleEbookCoverDataUrl(activeBook, 0.625);
        triggerDataUrlDownload(coverUrl, `${slug}-kindle-thumbnail.png`);
        break;
      }
      case 'wrap_png': {
        const wrap = await renderPaperbackWrapCoverDataUrl(activeBook, 150);
        if (wrap.pngDataUrl) {
          triggerDataUrlDownload(wrap.pngDataUrl, `${slug}-paperback-wrap-${activeBook.kdp.trimSize}.png`);
        }
        break;
      }
      case 'wrap_pdf': {
        const pdfBlob = await renderPaperbackCoverPdfBlob(activeBook);
        triggerBlobDownload(pdfBlob, `${slug}-paperback-cover-${activeBook.kdp.trimSize}.pdf`);
        break;
      }
    }
  };

  const activeChapter = activeBook?.chapters[selectedChapterIdx] || activeBook?.chapters[0] || null;
  const totalBookWords = useMemo(
    () => (activeBook ? activeBook.chapters.reduce((sum, ch) => sum + ch.wordCount, 0) : 0),
    [activeBook]
  );

  const trimSpecMeta = useMemo(() => {
    if (!activeBook) return null;
    const trim = PAPERBACK_TRIM_SIZES.find((t) => t.id === activeBook.kdp.trimSize) || PAPERBACK_TRIM_SIZES[2];
    const paper = PAPERBACK_PAPER_TYPES.find((p) => p.id === activeBook.kdp.paperType) || PAPERBACK_PAPER_TYPES[0];
    return { trim, paper };
  }, [activeBook]);

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Clean Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Kindle &amp; Book Studio
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Write full-length Kindle eBooks and KDP Paperbacks to your exact page target, generate covers, export every format, and copy complete KDP metadata.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>{isUnlimited ? 'Unlimited Credits' : `${formatCredits(EBOOK_GEN_COST_TENTHS)} Credits per book`}</span>
            <span aria-hidden="true">·</span>
            <span>EPUB · PDF · DOCX · KDP Ready</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Left Panel: Book Architect & Saved Books */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-[#101726]">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="ebook-prompt-input"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Book Idea, Genre, or Story Brief
                  </label>
                  <span className="text-xs font-medium text-indigo-600 dark:text-cyan-400 tabular-nums">
                    {costLabel}
                  </span>
                </div>
                <textarea
                  id="ebook-prompt-input"
                  rows={4}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe your eBook or paperback topic, target reader, tone, or story plot..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-[#0B101B] dark:text-slate-100"
                />

                {/* Starter Prompts */}
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {BOOK_STARTERS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setPrompt(s.prompt);
                        setGenre(s.genre);
                        setCoverTheme(s.theme);
                        setTargetPagesInput(String(s.pages));
                      }}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-500/60 hover:text-indigo-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-cyan-300 whitespace-nowrap"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Format Mode */}
              <div>
                <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Publishing Format
                </span>
                <div
                  role="group"
                  aria-label="Publishing Format"
                  className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-[#0B101B]"
                >
                  {[
                    { id: 'ebook_and_paperback' as const, label: 'Both KDP' },
                    { id: 'kindle_ebook' as const, label: 'Kindle eBook' },
                    { id: 'paperback' as const, label: 'Paperback' },
                  ].map((item) => {
                    const selected = formatMode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setFormatMode(item.id)}
                        className={`rounded-lg py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          selected
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Genre & Exact Target Page Count */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="ebook-genre"
                    className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1"
                  >
                    Genre / Category
                  </label>
                  <select
                    id="ebook-genre"
                    value={genre}
                    onChange={(e) => setGenre(e.target.value as BookGenre | 'Auto')}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-[#0B101B] dark:text-slate-100"
                  >
                    <option value="Auto">Auto (Match Brief)</option>
                    {BOOK_GENRES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ebook-target-pages"
                    className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1"
                  >
                    Target Number of Pages
                  </label>
                  <input
                    id="ebook-target-pages"
                    type="number"
                    min={10}
                    max={600}
                    step={1}
                    value={targetPagesInput}
                    onChange={(e) => setTargetPagesInput(e.target.value)}
                    onBlur={() => setTargetPagesInput(String(parsedTargetPages))}
                    placeholder="e.g. 50, 100, 200"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-[#0B101B] dark:text-slate-100 tabular-nums"
                  />
                </div>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums -mt-1">
                Auto-planned: ~{plannedStructure.targetWordCount.toLocaleString()} words · {plannedStructure.autoChapterCount} chapters ({plannedStructure.wordsPerPage} words/page at {trimSize}&quot;)
              </p>

              {/* Author & Marketplace */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="ebook-author"
                    className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1"
                  >
                    Author / Pen Name
                  </label>
                  <input
                    id="ebook-author"
                    type="text"
                    value={penName}
                    onChange={(e) => setPenName(e.target.value)}
                    placeholder="Author name on cover"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-[#0B101B] dark:text-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ebook-marketplace"
                    className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1"
                  >
                    Amazon KDP Marketplace
                  </label>
                  <select
                    id="ebook-marketplace"
                    value={marketplace}
                    onChange={(e) =>
                      setMarketplace(e.target.value as 'Amazon.com' | 'Amazon.in' | 'Amazon.co.uk')
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-[#0B101B] dark:text-slate-100"
                  >
                    <option value="Amazon.com">Amazon.com (Global USD)</option>
                    <option value="Amazon.in">Amazon.in (India INR)</option>
                    <option value="Amazon.co.uk">Amazon.co.uk (UK GBP)</option>
                  </select>
                </div>
              </div>

              {/* Paperback Trim & Cover Theme */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="ebook-trim"
                    className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1"
                  >
                    Paperback Trim Size
                  </label>
                  <select
                    id="ebook-trim"
                    value={trimSize}
                    onChange={(e) => setTrimSize(e.target.value as PaperbackTrimSize)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-[#0B101B] dark:text-slate-100"
                  >
                    {PAPERBACK_TRIM_SIZES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ebook-theme"
                    className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1"
                  >
                    Cover Design Style
                  </label>
                  <select
                    id="ebook-theme"
                    value={coverTheme}
                    onChange={(e) => setCoverTheme(e.target.value as BookCoverTheme)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-[#0B101B] dark:text-slate-100"
                  >
                    {BOOK_COVER_THEMES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300"
                >
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={isGenerating || !prompt.trim()}
                onClick={handleGenerateBook}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-60 whitespace-nowrap"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Writing {parsedTargetPages}-Page Book &amp; KDP Kit...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>
                      Generate {parsedTargetPages}-Page Book · {costLabel}
                    </span>
                  </>
                )}
              </button>
            </div>

            {/* Saved Books Shelf */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#101726]">
              <h2 className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-3 tabular-nums">
                Saved Books ({books.length})
              </h2>
              {books.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Generated Kindle eBooks and Paperbacks appear here for editing, format export, and Amazon KDP publishing.
                </p>
              ) : (
                <ul className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {books.map((item) => {
                    const selected = activeBook?.id === item.id;
                    return (
                      <li key={item.id} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveBook(item);
                            setSelectedChapterIdx(0);
                          }}
                          className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors ${
                            selected
                              ? 'border-indigo-500 bg-indigo-500/10'
                              : 'border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#0B101B] dark:hover:bg-slate-900'
                          }`}
                        >
                          <BookMarked className="h-4 w-4 shrink-0 text-indigo-500 dark:text-cyan-400" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                              {item.kdp.title}
                            </p>
                            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                              {item.genre} · ~{item.kdp.estimatedPageCount} pages · {item.chapters.length} ch
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBook(item.id)}
                          aria-label={`Delete ${item.kdp.title}`}
                          className="rounded-lg p-2 text-slate-400 hover:bg-red-500/10 hover:text-red-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Right Panel: Active Book Studio Workbench */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#101726]">
              {!activeBook ? (
                <div className="py-16 text-center">
                  <BookOpen className="mx-auto h-10 w-10 text-slate-400 dark:text-slate-600" />
                  <h2 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
                    No Book Selected Yet
                  </h2>
                  <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
                    Enter your book brief and exact target number of pages on the left to generate full-length prose chapters, title options, Kindle &amp; Paperback covers, EPUB/PDF/DOCX exports, and ready-to-paste Amazon KDP details.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Top Book Header + Quick Publish CTA */}
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                    <div className="min-w-0 flex-1">
                      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white truncate">
                        {activeBook.kdp.title}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {activeBook.genre} · {activeBook.chapters.length} chapters · {totalBookWords.toLocaleString()} words · ~{activeBook.kdp.estimatedPageCount} pages ({activeBook.kdp.trimSize}&quot;) · {activeBook.kdp.penName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('publish')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Publish to Amazon KDP</span>
                    </button>
                  </div>

                  {/* Studio Sub-Tabs */}
                  <div
                    role="tablist"
                    aria-label="Book workspace views"
                    className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-[#0B101B]"
                  >
                    {[
                      { id: 'manuscript' as const, label: 'Manuscript & Titles', icon: FileText },
                      { id: 'cover' as const, label: 'Cover & Thumbnail', icon: ImageIcon },
                      { id: 'export' as const, label: 'Export Formats', icon: Download },
                      { id: 'publish' as const, label: 'Publish to Amazon KDP', icon: Send },
                    ].map((tab) => {
                      const Icon = tab.icon;
                      const selected = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={selected}
                          onClick={() => setActiveTab(tab.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            selected
                              ? 'bg-indigo-600 text-white'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span>{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* TAB 1: MANUSCRIPT & TITLE IDEAS */}
                  {activeTab === 'manuscript' && (
                    <div className="space-y-4">
                      {/* Title + Subtitle Editor & AI Title Ideas */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="active-book-title"
                            className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1"
                          >
                            Book Title
                          </label>
                          <input
                            id="active-book-title"
                            type="text"
                            value={activeBook.kdp.title}
                            onChange={(e) => void handleUpdateKdpMetadata({ title: e.target.value })}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-[#0B101B] dark:text-white"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="active-book-subtitle"
                            className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1"
                          >
                            Book Subtitle
                          </label>
                          <input
                            id="active-book-subtitle"
                            type="text"
                            value={activeBook.kdp.subtitle}
                            onChange={(e) => void handleUpdateKdpMetadata({ subtitle: e.target.value })}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-[#0B101B] dark:text-white"
                          />
                        </div>
                      </div>

                      {activeBook.titleIdeas.length > 0 && (
                        <div>
                          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                            Alternative Title &amp; Subtitle Ideas (Click to Apply)
                          </p>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {activeBook.titleIdeas.map((idea, idx) => {
                              const isCurrent = idea.title === activeBook.kdp.title;
                              return (
                                <button
                                  key={`${idea.title}_${idx}`}
                                  type="button"
                                  onClick={() =>
                                    void handleUpdateKdpMetadata({
                                      title: idea.title,
                                      subtitle: idea.subtitle,
                                    })
                                  }
                                  className={`rounded-xl border p-2.5 text-left transition-colors ${
                                    isCurrent
                                      ? 'border-indigo-500 bg-indigo-500/10'
                                      : 'border-slate-200 bg-slate-50 hover:border-indigo-400 dark:border-slate-800 dark:bg-[#0B101B]'
                                  }`}
                                >
                                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                    {idea.title}
                                  </p>
                                  {idea.subtitle && (
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                      {idea.subtitle}
                                    </p>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Chapter Navigator + Inline Prose Editor */}
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-12 pt-1">
                        <div className="md:col-span-4 space-y-1.5 max-h-96 overflow-y-auto pr-1">
                          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 tabular-nums">
                            Chapters ({activeBook.chapters.length})
                          </p>
                          {activeBook.chapters.map((ch, idx) => {
                            const selected = idx === selectedChapterIdx;
                            return (
                              <button
                                key={ch.id}
                                type="button"
                                onClick={() => setSelectedChapterIdx(idx)}
                                className={`w-full rounded-xl border px-3 py-2 text-left transition-colors ${
                                  selected
                                    ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:text-cyan-300'
                                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#0B101B] dark:text-slate-300'
                                }`}
                              >
                                <p className="text-xs font-semibold truncate">
                                  Ch {ch.number}. {ch.title}
                                </p>
                                <p className="text-[11px] opacity-75 tabular-nums">{ch.wordCount.toLocaleString()} words</p>
                              </button>
                            );
                          })}
                        </div>

                        {activeChapter && (
                          <div className="md:col-span-8 space-y-2.5">
                            <div>
                              <label
                                htmlFor="active-chapter-title"
                                className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1"
                              >
                                Chapter {activeChapter.number} Title
                              </label>
                              <input
                                id="active-chapter-title"
                                type="text"
                                value={activeChapter.title}
                                onChange={(e) => {
                                  const nextTitle = e.target.value;
                                  updateActiveBook((prev) => ({
                                    ...prev,
                                    chapters: prev.chapters.map((c, idx) =>
                                      idx === selectedChapterIdx ? { ...c, title: nextTitle } : c
                                    ),
                                  }));
                                }}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-[#0B101B] dark:text-white"
                              />
                            </div>
                            <div>
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <label
                                  htmlFor="active-chapter-content"
                                  className="block text-xs font-medium text-slate-500 dark:text-slate-400"
                                >
                                  Chapter Manuscript Text
                                </label>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                  {activeChapter.wordCount.toLocaleString()} words
                                </span>
                              </div>
                              <textarea
                                id="active-chapter-content"
                                rows={14}
                                value={activeChapter.content}
                                onChange={(e) => {
                                  const nextText = e.target.value;
                                  const words = nextText.split(/\s+/).filter(Boolean).length;
                                  updateActiveBook((prev) => {
                                    const nextChapters = prev.chapters.map((c, idx) =>
                                      idx === selectedChapterIdx
                                        ? { ...c, content: nextText, wordCount: words }
                                        : c
                                    );
                                    const total =
                                      nextChapters.reduce((acc, c) => acc + c.wordCount, 0) + 250;
                                    const dims = computeKdpPaperbackDimensions(
                                      total,
                                      prev.kdp.trimSize,
                                      prev.kdp.paperType,
                                      prev.kdp.bleed
                                    );
                                    return {
                                      ...prev,
                                      targetWordCount: total,
                                      chapters: nextChapters,
                                      kdp: { ...prev.kdp, ...dims },
                                    };
                                  });
                                }}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-[#0B101B] dark:text-slate-200"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 2: KINDLE COVER & PAPERBACK WRAP STUDIO */}
                  {activeTab === 'cover' && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div
                          role="group"
                          aria-label="Cover preview mode"
                          className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-[#0B101B]"
                        >
                          <button
                            type="button"
                            aria-pressed={coverPreviewMode === 'kindle'}
                            onClick={() => setCoverPreviewMode('kindle')}
                            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                              coverPreviewMode === 'kindle'
                                ? 'bg-indigo-600 text-white'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            Kindle eBook (1600×2560)
                          </button>
                          <button
                            type="button"
                            aria-pressed={coverPreviewMode === 'paperback'}
                            onClick={() => setCoverPreviewMode('paperback')}
                            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                              coverPreviewMode === 'paperback'
                                ? 'bg-indigo-600 text-white'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            Paperback Full Wrap ({activeBook.kdp.coverWrapWidthInches}&quot; × {activeBook.kdp.coverWrapHeightInches}&quot;)
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={isRenderingCover}
                          onClick={handleRegenerateCoverArt}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
                        >
                          {isRenderingCover ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3.5 w-3.5" />
                          )}
                          <span>Regenerate AI Cover Art</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-5 md:grid-cols-12 items-start">
                        <div className="md:col-span-6 flex justify-center rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#0B101B]">
                          {coverPreviewMode === 'kindle' ? (
                            activeBook.renderedEbookCoverDataUrl ? (
                              <img
                                src={activeBook.renderedEbookCoverDataUrl}
                                alt={`${activeBook.kdp.title} Kindle eBook Cover`}
                                referrerPolicy="no-referrer"
                                className="max-h-96 w-auto rounded-lg shadow-md object-contain"
                              />
                            ) : (
                              <div className="flex h-72 w-48 items-center justify-center rounded-lg border border-dashed border-slate-300 text-xs text-slate-500 dark:border-slate-700">
                                Rendering 1600×2560 cover...
                              </div>
                            )
                          ) : activeBook.renderedPaperbackWrapDataUrl ? (
                            <img
                              src={activeBook.renderedPaperbackWrapDataUrl}
                              alt={`${activeBook.kdp.title} Paperback Full Wrap`}
                              referrerPolicy="no-referrer"
                              className="max-h-96 w-full rounded-lg shadow-md object-contain"
                            />
                          ) : (
                            <div className="flex h-64 w-full items-center justify-center rounded-lg border border-dashed border-slate-300 text-xs text-slate-500 dark:border-slate-700">
                              Rendering Paperback Front + Spine + Back...
                            </div>
                          )}
                        </div>

                        <div className="md:col-span-6 space-y-3">
                          <div>
                            <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                              Cover Typography Theme
                            </span>
                            <div className="grid grid-cols-2 gap-1.5">
                              {BOOK_COVER_THEMES.map((t) => (
                                <button
                                  key={t}
                                  type="button"
                                  onClick={() => void handleCoverThemeChange(t)}
                                  className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                                    activeBook.coverTheme === t
                                      ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:text-cyan-300'
                                      : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-[#0B101B] dark:text-slate-300'
                                  }`}
                                >
                                  {t}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label
                                htmlFor="cover-trim-select"
                                className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                              >
                                Paperback Trim
                              </label>
                              <select
                                id="cover-trim-select"
                                value={activeBook.kdp.trimSize}
                                onChange={(e) =>
                                  void handleUpdateKdpMetadata({
                                    trimSize: e.target.value as PaperbackTrimSize,
                                  })
                                }
                                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-[#0B101B] dark:text-white"
                              >
                                {PAPERBACK_TRIM_SIZES.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.id}&quot;
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label
                                htmlFor="cover-paper-select"
                                className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                              >
                                Paper Type
                              </label>
                              <select
                                id="cover-paper-select"
                                value={activeBook.kdp.paperType}
                                onChange={(e) =>
                                  void handleUpdateKdpMetadata({
                                    paperType: e.target.value as PaperbackPaperType,
                                  })
                                }
                                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-[#0B101B] dark:text-white"
                              >
                                {PAPERBACK_PAPER_TYPES.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.id.toUpperCase()}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            Calculated KDP Spine: {activeBook.kdp.spineWidthInches}&quot; · Full Wrap: {activeBook.kdp.coverWrapWidthInches}&quot; × {activeBook.kdp.coverWrapHeightInches}&quot; ({activeBook.kdp.estimatedPageCount} pages)
                          </p>

                          <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                            <button
                              type="button"
                              onClick={() => void handleDownloadFormat('cover_png')}
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 whitespace-nowrap"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>Kindle Cover (PNG)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDownloadFormat('thumb_jpg')}
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>Thumbnail (1000px)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDownloadFormat('wrap_png')}
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
                            >
                              <Layers className="h-3.5 w-3.5" />
                              <span>Paperback Wrap (PNG)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDownloadFormat('wrap_pdf')}
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              <span>Paperback Cover (PDF)</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 3: DOWNLOAD IN EVERY FORMAT */}
                  {activeTab === 'export' && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3">
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            Complete Amazon KDP Publishing Bundle (.ZIP)
                          </p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300">
                            Includes EPUB 3, Print Interior PDF (~{activeBook.kdp.estimatedPageCount} pages), DOCX, HTML, Markdown, TXT, Covers, and KDP Copy Sheet.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDownloadFormat('zip')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 whitespace-nowrap shrink-0"
                        >
                          <FileArchive className="h-3.5 w-3.5" />
                          <span>Download All (.ZIP)</span>
                        </button>
                      </div>

                      <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                        {[
                          {
                            fmt: 'epub' as const,
                            name: 'EPUB 3 eBook Package (.epub)',
                            desc: 'Amazon KDP recommended Kindle eBook upload format with interactive TOC & embedded cover',
                          },
                          {
                            fmt: 'pdf' as const,
                            name: `Print-Ready Interior PDF (${activeBook.kdp.trimSize}" · ~${activeBook.kdp.estimatedPageCount} pages)`,
                            desc: 'Formatted at exact KDP Paperback trim dimensions with title page, copyright, TOC & page numbers',
                          },
                          {
                            fmt: 'wrap_pdf' as const,
                            name: `Paperback Full-Wrap Cover PDF (${activeBook.kdp.coverWrapWidthInches}" × ${activeBook.kdp.coverWrapHeightInches}")`,
                            desc: 'Back blurb + Spine + Front Cover + KDP ISBN Barcode zone ready for Paperback upload',
                          },
                          {
                            fmt: 'docx' as const,
                            name: 'Microsoft Word Manuscript (.docx)',
                            desc: 'Editable OpenXML Word manuscript for Kindle Create, Google Docs, or final proofing',
                          },
                          {
                            fmt: 'html' as const,
                            name: 'Web & Kindle Create HTML (.html)',
                            desc: 'Clean styled single-file HTML5 eBook with embedded cover illustration',
                          },
                          {
                            fmt: 'md' as const,
                            name: 'Markdown Source (.md)',
                            desc: 'Clean portable Markdown manuscript for Pandoc, Notion, or Git workflows',
                          },
                          {
                            fmt: 'txt' as const,
                            name: 'Plain Text Manuscript (.txt)',
                            desc: 'Universal plain-text archive for universal compatibility',
                          },
                        ].map((row) => (
                          <div
                            key={row.fmt}
                            className="flex items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-[#0B101B]"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                                {row.name}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {row.desc}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleDownloadFormat(row.fmt)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap shrink-0"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>Download</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* TAB 4: PUBLISH TO AMAZON KDP (COMPLETE READY-TO-PASTE KDP KIT + AUTHOR CHECKLIST) */}
                  {activeTab === 'publish' && trimSpecMeta && (
                    <div className="space-y-4">
                      {/* 1. Sign in directly to Amazon KDP */}
                      <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 space-y-3">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                            Step 1 · Sign In to Amazon KDP &amp; Start Your Title
                          </h3>
                          <p className="mt-1 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                            Amazon KDP does not offer a public third-party API for automatic one-click publishing, so all details below are pre-written for instant one-click copy. After signing in on KDP, you only choose your <strong>AI-Generated Content Disclosure</strong> and <strong>Pricing / Royalties</strong> manually.
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <a
                            href="https://kdp.amazon.com/en_US/bookshelf"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
                          >
                            <span>Sign In to Amazon KDP</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                          <a
                            href="https://kdp.amazon.com/en_US/title-setup/kindle/new/details"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                          >
                            <span>New Kindle eBook</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                          <a
                            href="https://kdp.amazon.com/en_US/title-setup/paperback/new/details"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                          >
                            <span>New Paperback Title</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => void handleDownloadFormat('zip')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 whitespace-nowrap"
                          >
                            <Package className="h-3.5 w-3.5" />
                            <span>Download Complete Upload Kit (.ZIP)</span>
                          </button>
                        </div>
                      </div>

                      {/* 2. Complete Pre-Written KDP Details (1-Click Copy on Every Field) */}
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4 dark:border-slate-800 dark:bg-[#0B101B]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                            Step 2 · Complete Ready-to-Paste Amazon KDP Metadata
                          </h3>
                          <button
                            type="button"
                            onClick={() => void handleCopyText('kdp_all', buildKdpCopySheetText(activeBook))}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                          >
                            {copiedField === 'kdp_all' ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            <span>{copiedField === 'kdp_all' ? 'Copied Complete Sheet' : 'Copy Full KDP Sheet'}</span>
                          </button>
                        </div>

                        {/* Core Title & Author Fields */}
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                          {[
                            { key: 'title', label: 'Book Title', value: activeBook.kdp.title },
                            { key: 'subtitle', label: 'Subtitle', value: activeBook.kdp.subtitle || 'Complete Unabridged Edition' },
                            { key: 'author_first', label: 'Author First Name', value: activeBook.kdp.authorFirstName },
                            { key: 'author_last', label: 'Author Last Name', value: activeBook.kdp.authorLastName },
                            { key: 'series', label: 'Series Name & Number', value: activeBook.kdp.seriesName ? `${activeBook.kdp.seriesName} (Book ${activeBook.kdp.seriesNumber || '1'})` : 'Standalone Edition' },
                            { key: 'edition', label: 'Edition & Language', value: `Edition ${activeBook.kdp.editionNumber || '1'} · ${activeBook.kdp.language}` },
                            { key: 'marketplace', label: 'Primary Marketplace', value: activeBook.kdp.primaryMarketplace },
                            { key: 'rights', label: 'Publishing Rights', value: 'I own the copyright and hold the necessary publishing rights' },
                          ].map((field) => (
                            <div
                              key={field.key}
                              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-[#101726]"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">{field.label}</p>
                                <p className="truncate font-medium text-slate-900 dark:text-white">{field.value}</p>
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleCopyText(field.key, field.value)}
                                aria-label={`Copy ${field.label}`}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white shrink-0 whitespace-nowrap"
                              >
                                {copiedField === field.key ? (
                                  <>
                                    <Check className="h-3 w-3 text-emerald-500" />
                                    <span>Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                            </div>
                          ))}
                        </div>

                        {/* KDP Description (HTML + Visual Preview + 1-Click Copy) */}
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              KDP Book Description (Clean HTML with Hook, Bullets &amp; CTA)
                            </span>
                            <div className="flex items-center gap-2">
                              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
                                <button
                                  type="button"
                                  onClick={() => setDescViewMode('html')}
                                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                                    descViewMode === 'html'
                                      ? 'bg-indigo-600 text-white'
                                      : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  HTML Source
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDescViewMode('preview')}
                                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                                    descViewMode === 'preview'
                                      ? 'bg-indigo-600 text-white'
                                      : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  Amazon Preview
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleCopyText('desc', activeBook.kdp.descriptionHtml)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-indigo-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-cyan-400 dark:hover:bg-slate-800 whitespace-nowrap"
                              >
                                {copiedField === 'desc' ? (
                                  <Check className="h-3 w-3 text-emerald-500" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                                <span>{copiedField === 'desc' ? 'Copied HTML' : 'Copy Description HTML'}</span>
                              </button>
                            </div>
                          </div>

                          {descViewMode === 'html' ? (
                            <textarea
                              rows={5}
                              value={activeBook.kdp.descriptionHtml}
                              onChange={(e) => void handleUpdateKdpMetadata({ descriptionHtml: e.target.value })}
                              aria-label="KDP Book Description HTML"
                              className="w-full rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-[11px] text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-[#101726] dark:text-slate-200"
                            />
                          ) : (
                            <div className="rounded-lg border border-slate-200 bg-white p-3.5 text-xs text-slate-800 space-y-2 dark:border-slate-800 dark:bg-[#101726] dark:text-slate-200">
                              {stripHtmlTags(activeBook.kdp.descriptionHtml)
                                .split('\n\n')
                                .map((block, idx) => (
                                  <p key={idx} className="whitespace-pre-line leading-relaxed">
                                    {block}
                                  </p>
                                ))}
                            </div>
                          )}
                        </div>

                        {/* Exact BISAC Categories */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              Exact Amazon BISAC Categories
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyText('bisac_all', activeBook.kdp.bisacCategories.join('\n'))
                              }
                              className="text-[11px] font-medium text-indigo-600 dark:text-cyan-400 whitespace-nowrap"
                            >
                              {copiedField === 'bisac_all' ? 'Copied Both' : 'Copy Both Categories'}
                            </button>
                          </div>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {activeBook.kdp.bisacCategories.slice(0, 2).map((cat, idx) => (
                              <div
                                key={`${cat}_${idx}`}
                                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-800 dark:bg-[#101726]"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                    BISAC Category {idx + 1}
                                  </p>
                                  <p className="truncate font-medium text-slate-900 dark:text-white">{cat}</p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => void handleCopyText(`bisac_${idx}`, cat)}
                                  aria-label={`Copy BISAC Category ${idx + 1}`}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white shrink-0"
                                >
                                  {copiedField === `bisac_${idx}` ? (
                                    <Check className="h-3 w-3 text-emerald-500" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                  <span>{copiedField === `bisac_${idx}` ? 'Copied' : 'Copy'}</span>
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* 7 KDP Keywords */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              7 Backend Search Keywords (Amazon SEO · Max 50 chars each)
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopyText('kw_all', activeBook.kdp.keywords.join(', '))}
                              className="text-[11px] font-medium text-indigo-600 dark:text-cyan-400 whitespace-nowrap"
                            >
                              {copiedField === 'kw_all' ? 'Copied All 7' : 'Copy All 7'}
                            </button>
                          </div>
                          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                            {activeBook.kdp.keywords.map((kw, idx) => (
                              <div
                                key={`${kw}_${idx}`}
                                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-[#101726]"
                              >
                                <div className="min-w-0 flex-1">
                                  <span className="truncate block text-slate-800 dark:text-slate-200 font-medium">
                                    {kw}
                                  </span>
                                  <span className="text-[10px] text-slate-400 tabular-nums">
                                    Box {idx + 1} · {kw.length}/50 chars
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => void handleCopyText(`kw_${idx}`, kw)}
                                  aria-label={`Copy keyword ${idx + 1}`}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 shrink-0"
                                >
                                  {copiedField === `kw_${idx}` ? (
                                    <Check className="h-3 w-3 text-emerald-500" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                  <span>{copiedField === `kw_${idx}` ? 'Copied' : 'Copy'}</span>
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Recommended Paperback Trim Size, Bleed, Interior Paper & Spine Specs */}
                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                            Recommended KDP Paperback Print Settings
                          </span>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                            {[
                              {
                                key: 'trim_spec',
                                label: 'Recommended Trim Size',
                                value: trimSpecMeta.trim.label,
                              },
                              {
                                key: 'bleed_spec',
                                label: 'Bleed Settings',
                                value: activeBook.kdp.bleed
                                  ? 'Bleed (PDF only) · 0.125" outer margin'
                                  : 'No Bleed',
                              },
                              {
                                key: 'paper_spec',
                                label: 'Interior Paper Type',
                                value: trimSpecMeta.paper.label,
                              },
                              {
                                key: 'wrap_spec',
                                label: 'Pages · Spine · Full Wrap Size',
                                value: `${activeBook.kdp.estimatedPageCount} pages · ${activeBook.kdp.spineWidthInches}" spine · ${activeBook.kdp.coverWrapWidthInches}" × ${activeBook.kdp.coverWrapHeightInches}"`,
                              },
                            ].map((spec) => (
                              <div
                                key={spec.key}
                                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-[#101726]"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{spec.label}</p>
                                  <p className="truncate font-medium text-slate-900 dark:text-white tabular-nums">
                                    {spec.value}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => void handleCopyText(spec.key, spec.value)}
                                  aria-label={`Copy ${spec.label}`}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white shrink-0"
                                >
                                  {copiedField === spec.key ? (
                                    <Check className="h-3 w-3 text-emerald-500" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                  <span>{copiedField === spec.key ? 'Copied' : 'Copy'}</span>
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* 3. Explicit Ready vs Manual Author Checklist on KDP */}
                      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-[#0B101B]">
                        <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                          Step 3 · Pre-Publish Status &amp; Final Manual Choices on Amazon KDP
                        </h3>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                          <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3 space-y-1.5">
                            <p className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Already Filled &amp; Prepared</span>
                            </p>
                            <ul className="space-y-1 text-[11px] text-slate-700 dark:text-slate-300 list-disc pl-4">
                              <li>Book Title, Subtitle, Series &amp; Author Names</li>
                              <li>Clean HTML Book Description (Hook + Bullets + CTA)</li>
                              <li>7 SEO Backend Keywords &amp; 2 Exact BISAC Categories</li>
                              <li>Trim Size, Bleed, Paper Type &amp; Full-Wrap Cover PDF</li>
                              <li>EPUB 3 eBook &amp; ~{activeBook.kdp.estimatedPageCount}-Page Interior PDF</li>
                            </ul>
                          </div>

                          <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-3 space-y-1.5">
                            <p className="font-semibold text-amber-700 dark:text-amber-300">
                              Select Manually Inside Amazon KDP
                            </p>
                            <ul className="space-y-1.5 text-[11px] text-slate-700 dark:text-slate-300 list-disc pl-4">
                              <li>
                                <strong>AI-Generated Content Disclosure:</strong> Answer Amazon&apos;s AI text/cover question honestly in KDP&apos;s Content step.
                              </li>
                              <li>
                                <strong>Pricing &amp; Royalties (35% / 70%):</strong> Choose your list price, territories, and optional KDP Select in KDP&apos;s Rights &amp; Pricing step.
                              </li>
                            </ul>
                          </div>
                        </div>

                        <div className="pt-1 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {[
                            { id: 'signedInKdp', label: '1. Signed in to Amazon KDP' },
                            { id: 'copiedDetails', label: '2. Pasted Title, HTML Blurb, BISAC & 7 Keywords' },
                            { id: 'uploadedManuscriptAndCover', label: '3. Uploaded EPUB/PDF & Cover Artwork' },
                            { id: 'setAiDisclosureAndPricing', label: '4. Selected AI Disclosure & Pricing on KDP' },
                          ].map((chk) => {
                            const checked = Boolean(activeBook.publishChecklist?.[chk.id]);
                            return (
                              <label
                                key={chk.id}
                                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-[#101726] dark:text-slate-200 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) =>
                                    updateActiveBook((prev) => ({
                                      ...prev,
                                      publishChecklist: {
                                        ...(prev.publishChecklist || {}),
                                        [chk.id]: e.target.checked,
                                      },
                                    }))
                                  }
                                  className="rounded border-slate-300 accent-indigo-600"
                                />
                                <span>{chk.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
