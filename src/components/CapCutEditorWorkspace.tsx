import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Captions,
  CopyPlus,
  Download,
  Film,
  FlipHorizontal2,
  Image as ImageIcon,
  Loader2,
  Mic,
  Music,
  Pause,
  Play,
  Plus,
  Redo2,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Square,
  Sticker,
  Trash2,
  Type as TypeIcon,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { blobToBase64, generateAiCaptions } from '../utils/apiClient';
import { formatDurationMMSS } from '../utils/nexoraLogic';
import {
  extractWaveformFromSamples,
  getNleCanvasDimensions,
  renderNleCompositeFrame,
  synthesizeStudioAudioTrack,
} from '../utils/nleMediaEngine';
import {
  calculateAudioGainAtTime,
  createDefaultNleProject,
  createSampleClip,
  exportCaptionsToSrt,
  getClipEffectiveDuration,
  getTotalProjectDuration,
  NLE_CAPTION_PRESETS,
  NLE_FILTER_PRESETS,
  reorderClip,
  splitAudioAtTime,
  splitClipAtTime,
  splitScriptIntoTimedCaptions,
  STICKER_PALETTE,
  STUDIO_BEAT_PRESETS,
  type NleAspectRatio,
  type NleAudioTrack,
  type NleCaption,
  type NleCaptionStyle,
  type NleClip,
  type NleFilterPreset,
  type NleOverlay,
  type NleProject,
  type NleTransitionType,
  type StudioBeatPresetId,
} from '../utils/videoNleLogic';

type InspectorTab = 'clip' | 'filters' | 'captions' | 'text' | 'audio';

function formatPreciseTime(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${rem < 10 ? '0' : ''}${rem.toFixed(1)}`;
}

export const CapCutEditorWorkspace: React.FC = () => {
  const [project, setProject] = useState<NleProject>(() => createDefaultNleProject());
  const [undoStack, setUndoStack] = useState<NleProject[]>([]);
  const [redoStack, setRedoStack] = useState<NleProject[]>([]);

  const [playheadSec, setPlayheadSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [masterMuted, setMasterMuted] = useState(false);
  const [timelineZoom, setTimelineZoom] = useState(64); // px per second
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('clip');

  const [selectedClipId, setSelectedClipId] = useState<string>('clip_init_1');
  const [selectedCaptionId, setSelectedCaptionId] = useState<string>('cap_init_1');
  const [selectedOverlayId, setSelectedOverlayId] = useState<string>('ov_init_1');
  const [selectedAudioId, setSelectedAudioId] = useState<string>('');

  // AI CC / Script state
  const [ccScriptInput, setCcScriptInput] = useState(
    'Create dynamic reels in seconds. Trim your video clips cleanly, layer Studio music beats, and generate synced captions automatically.'
  );
  const [ccAudioSourceId, setCcAudioSourceId] = useState<string>('');
  const [ccLanguage, setCcLanguage] = useState('English');
  const [isGeneratingCc, setIsGeneratingCc] = useState(false);
  const [ccStatusMsg, setCcStatusMsg] = useState('');
  const [ccErrorMsg, setCcErrorMsg] = useState('');

  // Voiceover recording state
  const [isRecordingVo, setIsRecordingVo] = useState(false);
  const [voError, setVoError] = useState('');
  const [isExportingVideo, setIsExportingVideo] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportMessage, setExportMessage] = useState('');

  // Hidden DOM refs for media rendering and playback
  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoElementsRef = useRef<Map<string, HTMLVideoElement>>(new Map());
  const imageElementsRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const audioPlayersRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const blobUrlsRef = useRef<Set<string>>(new Set());
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voChunksRef = useRef<Blob[]>([]);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const projectRef = useRef(project);
  projectRef.current = project;
  const playheadRef = useRef(playheadSec);
  playheadRef.current = playheadSec;

  const totalDuration = useMemo(() => getTotalProjectDuration(project), [project]);

  const commitProject = useCallback((updater: (prev: NleProject) => NleProject) => {
    setProject((prev) => {
      const next = updater(prev);
      if (next === prev) return prev;
      setUndoStack((stack) => [...stack.slice(-24), prev]);
      setRedoStack([]);
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((stack) => {
      if (!stack.length) return stack;
      const previous = stack[stack.length - 1];
      setRedoStack((r) => [...r, projectRef.current]);
      setProject(previous);
      return stack.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((stack) => {
      if (!stack.length) return stack;
      const next = stack[stack.length - 1];
      setUndoStack((u) => [...u, projectRef.current]);
      setProject(next);
      return stack.slice(0, -1);
    });
  }, []);

  // Cleanup blob URLs and audio on unmount
  useEffect(() => {
    const urls = blobUrlsRef.current;
    const audios = audioPlayersRef.current;
    return () => {
      audios.forEach((a) => {
        a.pause();
        a.src = '';
      });
      audios.clear();
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  // Keep selected clip / caption / overlay valid
  const activeClip = useMemo(
    () => project.clips.find((c) => c.id === selectedClipId) || project.clips[0] || null,
    [project.clips, selectedClipId]
  );
  const activeCaption = useMemo(
    () => project.captions.find((c) => c.id === selectedCaptionId) || project.captions[0] || null,
    [project.captions, selectedCaptionId]
  );
  const activeOverlay = useMemo(
    () => project.overlays.find((o) => o.id === selectedOverlayId) || project.overlays[0] || null,
    [project.overlays, selectedOverlayId]
  );
  const activeAudio = useMemo(
    () => project.audioTracks.find((a) => a.id === selectedAudioId) || project.audioTracks[0] || null,
    [project.audioTracks, selectedAudioId]
  );

  // Sync video & image elements when project clips change
  useEffect(() => {
    const vMap = videoElementsRef.current;
    const iMap = imageElementsRef.current;
    for (const clip of project.clips) {
      if (clip.sourceType === 'video' && clip.mediaUrl && !vMap.has(clip.id)) {
        const video = document.createElement('video');
        video.src = clip.mediaUrl;
        video.crossOrigin = 'anonymous';
        video.playsInline = true;
        video.preload = 'auto';
        vMap.set(clip.id, video);
      } else if (clip.sourceType === 'image' && clip.mediaUrl && !iMap.has(clip.id)) {
        const img = new Image();
        img.src = clip.mediaUrl;
        iMap.set(clip.id, img);
      }
    }
  }, [project.clips]);

  // Sync audio HTMLAudioElements when audio tracks change
  useEffect(() => {
    const map = audioPlayersRef.current;
    const activeIds = new Set(project.audioTracks.map((t) => t.id));
    for (const [id, el] of map.entries()) {
      if (!activeIds.has(id)) {
        el.pause();
        el.src = '';
        map.delete(id);
      }
    }
    for (const track of project.audioTracks) {
      if (!map.has(track.id)) {
        const audio = new Audio(track.audioUrl);
        audio.preload = 'auto';
        map.set(track.id, audio);
      }
    }
  }, [project.audioTracks]);

  // Render single frame at playhead whenever paused state or project changes
  const drawCurrentFrame = useCallback(
    (timeSec: number) => {
      const canvas = stageCanvasRef.current;
      if (!canvas) return;
      const dims = getNleCanvasDimensions(projectRef.current.aspectRatio);
      if (canvas.width !== dims.width || canvas.height !== dims.height) {
        canvas.width = dims.width;
        canvas.height = dims.height;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      renderNleCompositeFrame(
        ctx,
        dims.width,
        dims.height,
        projectRef.current,
        timeSec,
        videoElementsRef.current,
        imageElementsRef.current
      );
    },
    []
  );

  // Sync hidden video elements when scrubbing while paused
  useEffect(() => {
    if (!isPlaying) {
      let cursor = 0;
      for (const clip of project.clips) {
        const dur = getClipEffectiveDuration(clip);
        const vEl = videoElementsRef.current.get(clip.id);
        if (vEl) {
          vEl.pause();
          if (playheadSec >= cursor && playheadSec <= cursor + dur) {
            const targetSrcTime = clip.trimStartSec + (playheadSec - cursor) * (clip.speed || 1);
            if (Math.abs(vEl.currentTime - targetSrcTime) > 0.08 && vEl.readyState >= 1) {
              vEl.currentTime = Math.min(clip.trimEndSec, targetSrcTime);
            }
          }
        }
        cursor += dur;
      }
      audioPlayersRef.current.forEach((a) => a.pause());
      drawCurrentFrame(playheadSec);
    }
  }, [isPlaying, playheadSec, project, drawCurrentFrame]);

  // Real-time playback loop + synced Audio Track A1
  useEffect(() => {
    if (!isPlaying || isExportingVideo) return;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      const curProj = projectRef.current;
      const dur = getTotalProjectDuration(curProj);
      let nextTime = playheadRef.current + dt;

      if (nextTime >= dur) {
        nextTime = 0;
        setPlayheadSec(0);
        setIsPlaying(false);
        audioPlayersRef.current.forEach((a) => a.pause());
        return;
      }

      playheadRef.current = nextTime;
      setPlayheadSec(nextTime);

      // Sync video elements
      let cursor = 0;
      for (const clip of curProj.clips) {
        const effDur = getClipEffectiveDuration(clip);
        const vEl = videoElementsRef.current.get(clip.id);
        if (vEl) {
          if (nextTime >= cursor && nextTime < cursor + effDur) {
            vEl.playbackRate = Math.max(0.25, Math.min(3, clip.speed || 1));
            vEl.muted = masterMuted || clip.muted;
            vEl.volume = Math.max(0, Math.min(1, clip.volume));
            const targetSrc = clip.trimStartSec + (nextTime - cursor) * (clip.speed || 1);
            if (Math.abs(vEl.currentTime - targetSrc) > 0.35 && vEl.readyState >= 1) {
              vEl.currentTime = targetSrc;
            }
            if (vEl.paused) {
              void vEl.play().catch(() => {});
            }
          } else if (!vEl.paused) {
            vEl.pause();
          }
        }
        cursor += effDur;
      }

      // Sync Track A1 audio tracks with fade envelope
      for (const track of curProj.audioTracks) {
        const aEl = audioPlayersRef.current.get(track.id);
        if (!aEl) continue;
        const inWindow = nextTime >= track.startSec && nextTime <= track.startSec + track.durationSec;
        if (inWindow && !masterMuted && !track.muted) {
          const desiredOffset = track.trimStartSec + (nextTime - track.startSec);
          if (Math.abs(aEl.currentTime - desiredOffset) > 0.3 && aEl.readyState >= 1) {
            aEl.currentTime = desiredOffset;
          }
          aEl.volume = Math.max(0, Math.min(1, calculateAudioGainAtTime(track, nextTime)));
          if (aEl.paused) {
            void aEl.play().catch(() => {});
          }
        } else if (!aEl.paused) {
          aEl.pause();
        }
      }

      drawCurrentFrame(nextTime);
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      audioPlayersRef.current.forEach((a) => a.pause());
    };
  }, [isPlaying, masterMuted, isExportingVideo, drawCurrentFrame]);

  // Add real local Video files
  const handleUploadVideos = async (files: FileList | null) => {
    if (!files || !files.length) return;
    const added: NleClip[] = [];
    for (const file of Array.from(files)) {
      const url = URL.createObjectURL(file);
      blobUrlsRef.current.add(url);
      const dur = await new Promise<number>((resolve) => {
        const v = document.createElement('video');
        v.preload = 'metadata';
        v.onloadedmetadata = () => resolve(Number.isFinite(v.duration) && v.duration > 0.3 ? v.duration : 6);
        v.onerror = () => resolve(6);
        v.src = url;
      });
      const cleanDur = Number(Math.min(120, Math.max(0.5, dur)).toFixed(2));
      added.push({
        id: `clip_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name.replace(/\.[^.]+$/, '').slice(0, 28) || 'Video Clip',
        sourceType: 'video',
        mediaUrl: url,
        durationSec: cleanDur,
        trimStartSec: 0,
        trimEndSec: cleanDur,
        sourceDurationSec: cleanDur,
        speed: 1,
        volume: 1,
        muted: false,
        flipH: false,
        scale: 1,
        filterPreset: 'normal',
        adjustments: { brightness: 100, contrast: 100, saturate: 100, blur: 0 },
        transitionIn: 'crossfade',
        accentColor: '#38BDF8',
      });
    }
    if (added.length) {
      commitProject((prev) => ({ ...prev, clips: [...prev.clips, ...added] }));
      setSelectedClipId(added[0].id);
      setInspectorTab('clip');
    }
  };

  // Add real local Image files
  const handleUploadImages = (files: FileList | null) => {
    if (!files || !files.length) return;
    const added: NleClip[] = Array.from(files).map((file) => {
      const url = URL.createObjectURL(file);
      blobUrlsRef.current.add(url);
      return {
        id: `img_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name.replace(/\.[^.]+$/, '').slice(0, 28) || 'Photo Clip',
        sourceType: 'image',
        mediaUrl: url,
        durationSec: 4,
        trimStartSec: 0,
        trimEndSec: 4,
        sourceDurationSec: 12,
        speed: 1,
        volume: 1,
        muted: false,
        flipH: false,
        scale: 1,
        filterPreset: 'normal',
        adjustments: { brightness: 100, contrast: 100, saturate: 100, blur: 0 },
        transitionIn: 'crossfade',
        accentColor: '#10B981',
      };
    });
    commitProject((prev) => ({ ...prev, clips: [...prev.clips, ...added] }));
    setSelectedClipId(added[0].id);
    setInspectorTab('clip');
  };

  // Add uploaded Audio file with real decoded waveform
  const handleUploadAudio = async (files: FileList | null) => {
    if (!files || !files.length) return;
    const file = files[0];
    const url = URL.createObjectURL(file);
    blobUrlsRef.current.add(url);

    let durationSec = 10;
    let waveform = Array.from({ length: 44 }, (_, i) => Number((0.25 + 0.55 * Math.abs(Math.sin(i * 0.45))).toFixed(2)));
    try {
      const arrBuf = await file.arrayBuffer();
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const decoded = await ctx.decodeAudioData(arrBuf.slice(0));
        durationSec = Number(Math.max(0.5, decoded.duration).toFixed(2));
        waveform = extractWaveformFromSamples(decoded.getChannelData(0), 48);
        void ctx.close().catch(() => {});
      }
    } catch {
      // Fallback to element metadata duration if decode fails
    }

    const track: NleAudioTrack = {
      id: `aud_${Date.now().toString(36)}`,
      name: file.name.replace(/\.[^.]+$/, '').slice(0, 28) || 'Uploaded Audio',
      kind: 'music',
      audioUrl: url,
      startSec: Number(playheadSec.toFixed(2)),
      trimStartSec: 0,
      durationSec,
      sourceDurationSec: durationSec,
      volume: 1,
      fadeInSec: 0.3,
      fadeOutSec: 0.5,
      muted: false,
      waveform,
    };
    commitProject((prev) => ({ ...prev, audioTracks: [...prev.audioTracks, track] }));
    setSelectedAudioId(track.id);
    setCcAudioSourceId(track.id);
    setInspectorTab('audio');
  };

  const handleAddStudioBeat = (beatId: StudioBeatPresetId) => {
    const synth = synthesizeStudioAudioTrack(beatId);
    blobUrlsRef.current.add(synth.audioUrl);
    const track: NleAudioTrack = {
      id: `beat_${Date.now().toString(36)}`,
      name: synth.name,
      kind: 'music',
      beatId,
      audioUrl: synth.audioUrl,
      startSec: 0,
      trimStartSec: 0,
      durationSec: Math.min(synth.durationSec, Math.max(4, totalDuration)),
      sourceDurationSec: synth.durationSec,
      volume: 0.85,
      fadeInSec: 0.3,
      fadeOutSec: 0.6,
      muted: false,
      waveform: synth.waveform,
    };
    commitProject((prev) => ({ ...prev, audioTracks: [...prev.audioTracks, track] }));
    setSelectedAudioId(track.id);
    setInspectorTab('audio');
  };

  // Live microphone Voiceover recording
  const handleToggleVoiceoverRecord = async () => {
    setVoError('');
    if (isRecordingVo && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecordingVo(false);
      return;
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setVoError('Microphone recording is not supported in this browser.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      voChunksRef.current = [];
      const recStartTimeline = playheadRef.current;
      const startedAt = Date.now();

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) voChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(voChunksRef.current, { type: mimeType || 'audio/webm' });
        const url = URL.createObjectURL(blob);
        blobUrlsRef.current.add(url);
        const recDuration = Math.max(0.8, Number(((Date.now() - startedAt) / 1000).toFixed(2)));
        let waveform = Array.from({ length: 36 }, (_, i) => Number((0.25 + 0.6 * Math.abs(Math.sin(i * 0.7))).toFixed(2)));
        try {
          const arrBuf = await blob.arrayBuffer();
          const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          if (AudioCtx) {
            const ctx = new AudioCtx();
            const decoded = await ctx.decodeAudioData(arrBuf);
            waveform = extractWaveformFromSamples(decoded.getChannelData(0), 40);
            void ctx.close().catch(() => {});
          }
        } catch {
          // keep fallback waveform
        }
        const voTrack: NleAudioTrack = {
          id: `vo_${Date.now().toString(36)}`,
          name: 'Mic Voiceover',
          kind: 'voiceover',
          audioUrl: url,
          startSec: Number(recStartTimeline.toFixed(2)),
          trimStartSec: 0,
          durationSec: recDuration,
          sourceDurationSec: recDuration,
          volume: 1.15,
          fadeInSec: 0.1,
          fadeOutSec: 0.2,
          muted: false,
          waveform,
        };
        commitProject((prev) => ({ ...prev, audioTracks: [...prev.audioTracks, voTrack] }));
        setSelectedAudioId(voTrack.id);
        setCcAudioSourceId(voTrack.id);
        setInspectorTab('audio');
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecordingVo(true);
    } catch (err) {
      setVoError(err instanceof Error ? err.message : 'Microphone access denied.');
      setIsRecordingVo(false);
    }
  };

  // Split active video or audio at playhead
  const handleSplitAtPlayhead = () => {
    setIsPlaying(false);
    if (inspectorTab === 'audio' && activeAudio) {
      const nextTracks = splitAudioAtTime(project.audioTracks, activeAudio.id, playheadSec);
      if (nextTracks !== project.audioTracks) {
        commitProject((prev) => ({ ...prev, audioTracks: nextTracks }));
        return;
      }
    }
    if (activeClip) {
      const nextClips = splitClipAtTime(project.clips, activeClip.id, playheadSec);
      if (nextClips !== project.clips) {
        commitProject((prev) => ({ ...prev, clips: nextClips }));
      }
    }
  };

  // AI Generate CC (Gemini audio transcribe / script sync)
  const handleGenerateAiCc = async (mode: 'audio' | 'script') => {
    setCcErrorMsg('');
    setCcStatusMsg('');
    setIsGeneratingCc(true);
    try {
      let audioBase64 = '';
      let audioMimeType = 'audio/webm';
      if (mode === 'audio') {
        const chosenAudio =
          project.audioTracks.find((a) => a.id === ccAudioSourceId) ||
          project.audioTracks.find((a) => a.kind === 'voiceover') ||
          project.audioTracks[0];
        if (!chosenAudio) {
          throw new Error('Add or record an audio/voiceover track on Track A1 first, or use Topic / Script AI CC.');
        }
        const blobResp = await fetch(chosenAudio.audioUrl);
        const blob = await blobResp.blob();
        audioBase64 = await blobToBase64(blob);
        audioMimeType = blob.type || 'audio/wav';
      }

      let captionInputs: Array<{ text: string; startSec: number; endSec: number }> = [];
      let usedLocalZeroCredit = false;
      try {
        const result = await generateAiCaptions({
          audioBase64: audioBase64 || undefined,
          audioMimeType: audioBase64 ? audioMimeType : undefined,
          topicOrScript: mode === 'script' ? ccScriptInput : ccScriptInput || project.title,
          durationSeconds: totalDuration,
          language: ccLanguage,
        });
        captionInputs = result.captions || [];
      } catch {
        usedLocalZeroCredit = true;
      }

      const style = activeCaption?.style || 'capcut-pop';
      const preset = NLE_CAPTION_PRESETS.find((p) => p.id === style) || NLE_CAPTION_PRESETS[0];

      let mapped: NleCaption[];
      if (captionInputs.length > 0) {
        mapped = captionInputs.map((c, idx) => ({
          id: `cap_ai_${Date.now().toString(36)}_${idx}`,
          text: c.text,
          startSec: c.startSec,
          endSec: c.endSec,
          style,
          position: 'bottom',
          fontSize: 38,
          highlightColor: preset.highlightColor,
        }));
      } else {
        usedLocalZeroCredit = true;
        const fallbackSource =
          ccScriptInput.trim() ||
          `${project.title}. ${project.clips.map((c) => c.name).join('. ')}.`;
        mapped = splitScriptIntoTimedCaptions(
          fallbackSource,
          0,
          Math.max(4, totalDuration),
          5,
          style
        );
      }

      if (!mapped.length) {
        throw new Error('Could not build captions. Enter a topic or script line first.');
      }

      commitProject((prev) => ({ ...prev, captions: mapped }));
      setSelectedCaptionId(mapped[0].id);
      setCcStatusMsg(
        usedLocalZeroCredit
          ? `Generated ${mapped.length} zero-credit synced CC cues locally.`
          : `Generated ${mapped.length} synced AI CC cues.`
      );
    } catch (err) {
      setCcErrorMsg(err instanceof Error ? err.message : 'Failed to generate AI captions.');
    } finally {
      setIsGeneratingCc(false);
    }
  };

  // Explicit offline script chunker (splits user's typed text locally)
  const handleAutoSplitScriptLocal = () => {
    setCcErrorMsg('');
    const cues = splitScriptIntoTimedCaptions(
      ccScriptInput,
      0,
      Math.max(4, totalDuration),
      5,
      activeCaption?.style || 'karaoke'
    );
    if (!cues.length) {
      setCcErrorMsg('Enter script text first to split into timed captions.');
      return;
    }
    commitProject((prev) => ({ ...prev, captions: cues }));
    setSelectedCaptionId(cues[0].id);
    setCcStatusMsg(`Created ${cues.length} timed captions from your script.`);
  };

  const handleDownloadSrt = () => {
    const srt = exportCaptionsToSrt(project.captions);
    if (!srt.trim()) return;
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'captions'}.srt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Real WebM Video + Audio Export
  const handleExportVideo = async () => {
    const canvas = stageCanvasRef.current;
    if (!canvas || isExportingVideo) return;
    setIsPlaying(false);
    setIsExportingVideo(true);
    setExportProgress(0);
    setExportMessage('Rendering video + audio mix...');

    try {
      const dims = getNleCanvasDimensions(project.aspectRatio);
      canvas.width = dims.width;
      canvas.height = dims.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D unavailable.');

      let combinedStream: MediaStream | null = null;
      const canvasStream = canvas.captureStream(30);
      combinedStream = new MediaStream(canvasStream.getVideoTracks());

      // Route AudioContext mix if audio tracks exist
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      let exportAudioCtx: AudioContext | null = null;
      const exportSources: AudioBufferSourceNode[] = [];
      try {
        if (AudioCtx && project.audioTracks.some((t) => !t.muted)) {
          exportAudioCtx = new AudioCtx();
          const dest = exportAudioCtx.createMediaStreamDestination();
          for (const tr of project.audioTracks) {
            if (tr.muted) continue;
            try {
              const resp = await fetch(tr.audioUrl);
              const buf = await resp.arrayBuffer();
              const decoded = await exportAudioCtx.decodeAudioData(buf);
              const src = exportAudioCtx.createBufferSource();
              src.buffer = decoded;
              const gain = exportAudioCtx.createGain();
              gain.gain.setValueAtTime(Math.max(0, Math.min(2, tr.volume)), exportAudioCtx.currentTime);
              src.connect(gain);
              gain.connect(dest);
              src.start(exportAudioCtx.currentTime + tr.startSec, tr.trimStartSec, tr.durationSec);
              exportSources.push(src);
            } catch {
              // Skip undecodable audio buffer cleanly
            }
          }
          dest.stream.getAudioTracks().forEach((track) => combinedStream?.addTrack(track));
        }

        const supportedMime =
          ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((m) =>
            MediaRecorder.isTypeSupported(m)
          ) || '';
        const recorder = supportedMime
          ? new MediaRecorder(combinedStream, { mimeType: supportedMime, videoBitsPerSecond: 3_500_000 })
          : new MediaRecorder(combinedStream);
        const chunks: Blob[] = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };

        const dur = getTotalProjectDuration(project);
        await new Promise<void>((resolve) => {
          recorder.onstop = () => resolve();
          recorder.start(200);
          const startWall = performance.now();

          const renderTick = () => {
            const elapsed = (performance.now() - startWall) / 1000;
            const clamped = Math.min(dur, elapsed);
            renderNleCompositeFrame(
              ctx,
              dims.width,
              dims.height,
              project,
              clamped,
              videoElementsRef.current,
              imageElementsRef.current
            );
            setExportProgress(Math.round((clamped / dur) * 100));
            if (elapsed < dur) {
              requestAnimationFrame(renderTick);
            } else if (recorder.state !== 'inactive') {
              recorder.stop();
            }
          };
          requestAnimationFrame(renderTick);
        });

        if (chunks.length === 0) {
          throw new Error('No video frames were captured during export.');
        }

        const finalMime = recorder.mimeType || supportedMime || 'video/webm';
        const ext = finalMime.includes('mp4') ? 'mp4' : 'webm';
        const finalBlob = new Blob(chunks, { type: finalMime });
        const dlUrl = URL.createObjectURL(finalBlob);
        const a = document.createElement('a');
        a.href = dlUrl;
        a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'nexora-capcut-edit'}.${ext}`;
        a.click();
        URL.revokeObjectURL(dlUrl);
        setExportMessage(`Exported .${ext} video successfully.`);
      } finally {
        combinedStream?.getTracks().forEach((t) => t.stop());
        exportSources.forEach((s) => {
          try {
            s.stop();
          } catch {
            // ignore
          }
        });
        if (exportAudioCtx) {
          void exportAudioCtx.close().catch(() => {});
        }
      }
    } catch (err) {
      setExportMessage(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setIsExportingVideo(false);
      drawCurrentFrame(playheadRef.current);
    }
  };

  // Compute clip timeline spans for rendering Track V1
  const clipTimelineSpans = useMemo(() => {
    let cursor = 0;
    return project.clips.map((clip, idx) => {
      const effDur = getClipEffectiveDuration(clip);
      const item = { clip, idx, start: cursor, dur: effDur };
      cursor += effDur;
      return item;
    });
  }, [project.clips]);

  const timelineWidthPx = Math.max(680, Math.ceil((totalDuration + 1.5) * timelineZoom));

  const updateActiveClip = (patch: Partial<NleClip>) => {
    if (!activeClip) return;
    commitProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => (c.id === activeClip.id ? { ...c, ...patch } : c)),
    }));
  };

  const handleRulerSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, e.clientX - rect.left);
    const t = Math.min(totalDuration, Number((x / timelineZoom).toFixed(2)));
    setPlayheadSec(t);
    setIsPlaying(false);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#090D16] text-slate-100 lg:overflow-hidden">
      {/* Hidden media pickers */}
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleUploadVideos(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          handleUploadImages(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          void handleUploadAudio(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Top Studio Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0E1420] px-4 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={project.title}
            onChange={(e) => setProject((p) => ({ ...p, title: e.target.value }))}
            aria-label="Video project title"
            className="w-44 rounded-lg border border-slate-800 bg-[#151D2E] px-2.5 py-1.5 text-xs font-semibold text-white focus:border-cyan-500 focus:outline-none sm:w-52"
          />

          {/* Aspect Ratio Switcher */}
          <div className="inline-flex rounded-lg border border-slate-800 bg-[#151D2E] p-0.5">
            {(['16:9', '9:16', '1:1'] as NleAspectRatio[]).map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => commitProject((p) => ({ ...p, aspectRatio: ratio }))}
                className={`rounded-md px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                  project.aspectRatio === ratio
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!undoStack.length}
              title="Undo"
              aria-label="Undo edit"
              className="rounded-lg border border-slate-800 bg-[#151D2E] p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!redoStack.length}
              title="Redo"
              aria-label="Redo edit"
              className="rounded-lg border border-slate-800 bg-[#151D2E] p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Media Add + Export Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => videoInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#151D2E] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/60 hover:text-white whitespace-nowrap"
          >
            <Film className="h-3.5 w-3.5 text-cyan-400" />
            <span>+ Video</span>
          </button>
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#151D2E] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-emerald-500/60 hover:text-white whitespace-nowrap"
          >
            <ImageIcon className="h-3.5 w-3.5 text-emerald-400" />
            <span>+ Photo</span>
          </button>
          <button
            type="button"
            onClick={() => audioInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#151D2E] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-500/60 hover:text-white whitespace-nowrap"
          >
            <Music className="h-3.5 w-3.5 text-amber-400" />
            <span>+ Audio</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const themes: Array<'neon-city' | 'sunset-ridge' | 'cyber-pulse' | 'studio-minimal'> = [
                'neon-city',
                'sunset-ridge',
                'cyber-pulse',
                'studio-minimal',
              ];
              const pick = themes[project.clips.length % themes.length];
              const sample = createSampleClip(pick, project.clips.length + 1);
              commitProject((prev) => ({ ...prev, clips: [...prev.clips, sample] }));
              setSelectedClipId(sample.id);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#151D2E] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Sample Clip</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadSrt}
            disabled={!project.captions.length}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#151D2E] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
          >
            <Captions className="h-3.5 w-3.5 text-indigo-400" />
            <span>.SRT</span>
          </button>

          <button
            type="button"
            onClick={handleExportVideo}
            disabled={isExportingVideo}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60 whitespace-nowrap"
          >
            {isExportingVideo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            <span>{isExportingVideo ? `Exporting ${exportProgress}%` : 'Export Video'}</span>
          </button>
        </div>
      </div>

      {/* Main Split: Preview Monitor (Left/Center) + Inspector Panel (Right) */}
      <div className="grid grid-cols-1 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_400px] lg:overflow-hidden">
        {/* Monitor Stage */}
        <div className="flex min-h-[260px] flex-col items-center justify-between bg-[#060911] p-3 lg:min-h-0">
          <div className="flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden">
            <canvas
              ref={stageCanvasRef}
              className="max-h-full max-w-full rounded-xl border border-slate-800 bg-black shadow-2xl"
              style={{
                aspectRatio:
                  project.aspectRatio === '9:16'
                    ? '9 / 16'
                    : project.aspectRatio === '1:1'
                      ? '1 / 1'
                      : '16 / 9',
              }}
            />
          </div>

          {/* Transport Bar */}
          <div className="mt-2.5 flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0E1420] px-3 py-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (playheadSec >= totalDuration - 0.05) setPlayheadSec(0);
                  setIsPlaying((p) => !p);
                }}
                aria-label={isPlaying ? 'Pause video' : 'Play video'}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 whitespace-nowrap"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={handleSplitAtPlayhead}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#151D2E] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/60 hover:text-white whitespace-nowrap"
              >
                <Scissors className="h-3.5 w-3.5 text-cyan-400" />
                <span>Split</span>
              </button>
              <button
                type="button"
                onClick={() => setMasterMuted((m) => !m)}
                aria-label={masterMuted ? 'Unmute master audio' : 'Mute master audio'}
                className="rounded-lg border border-slate-700 bg-[#151D2E] p-1.5 text-slate-300 hover:text-white"
              >
                {masterMuted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
            </div>

            <div className="font-mono text-xs tabular-nums text-slate-300">
              {formatPreciseTime(playheadSec)} <span className="text-slate-500">/</span>{' '}
              {formatPreciseTime(totalDuration)}
            </div>

            {exportMessage && (
              <span className="text-xs font-medium text-cyan-300">{exportMessage}</span>
            )}
          </div>
        </div>

        {/* Right Inspector Tabs & Controls */}
        <aside className="flex flex-col border-t border-slate-800 bg-[#0E1420] lg:min-h-0 lg:border-t-0 lg:border-l">
          <div className="grid grid-cols-5 gap-1 border-b border-slate-800 px-2 py-2">
            {(
              [
                { id: 'clip', label: 'Clip', icon: SlidersHorizontal },
                { id: 'filters', label: 'Filters', icon: Sparkles },
                { id: 'captions', label: 'CC & AI', icon: Captions },
                { id: 'text', label: 'Text', icon: Sticker },
                { id: 'audio', label: 'Audio', icon: Music },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = inspectorTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setInspectorTab(t.id)}
                  className={`inline-flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3.5 text-xs">
            {/* TAB 1: CLIP EDIT */}
            {inspectorTab === 'clip' && (
              <>
                {activeClip ? (
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-white">{activeClip.name}</p>
                        <p className="text-slate-400">
                          {activeClip.sourceType.toUpperCase()} · {getClipEffectiveDuration(activeClip).toFixed(1)}s
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            const idx = project.clips.findIndex((c) => c.id === activeClip.id);
                            if (idx > 0) {
                              commitProject((p) => ({ ...p, clips: reorderClip(p.clips, idx, idx - 1) }));
                            }
                          }}
                          title="Move Clip Left"
                          aria-label="Move clip left"
                          className="rounded-lg border border-slate-700 bg-[#151D2E] p-1.5 text-slate-300 hover:text-white"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const idx = project.clips.findIndex((c) => c.id === activeClip.id);
                            if (idx >= 0 && idx < project.clips.length - 1) {
                              commitProject((p) => ({ ...p, clips: reorderClip(p.clips, idx, idx + 1) }));
                            }
                          }}
                          title="Move Clip Right"
                          aria-label="Move clip right"
                          className="rounded-lg border border-slate-700 bg-[#151D2E] p-1.5 text-slate-300 hover:text-white"
                        >
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const copy: NleClip = {
                              ...activeClip,
                              id: `clip_dup_${Date.now().toString(36)}`,
                              name: `${activeClip.name} (Copy)`,
                            };
                            commitProject((p) => ({ ...p, clips: [...p.clips, copy] }));
                            setSelectedClipId(copy.id);
                          }}
                          title="Duplicate Clip"
                          aria-label="Duplicate clip"
                          className="rounded-lg border border-slate-700 bg-[#151D2E] p-1.5 text-slate-300 hover:text-white"
                        >
                          <CopyPlus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={project.clips.length <= 1}
                          onClick={() => {
                            commitProject((p) => ({
                              ...p,
                              clips: p.clips.filter((c) => c.id !== activeClip.id),
                            }));
                          }}
                          title="Delete Clip"
                          aria-label="Delete clip"
                          className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20 disabled:opacity-35"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Speed */}
                    <div>
                      <div className="mb-1 flex justify-between font-medium text-slate-300">
                        <span>Playback Speed</span>
                        <span className="tabular-nums text-cyan-300">{activeClip.speed.toFixed(2)}x</span>
                      </div>
                      <input
                        type="range"
                        min={0.25}
                        max={4}
                        step={0.05}
                        value={activeClip.speed}
                        onChange={(e) => updateActiveClip({ speed: Number(e.target.value) })}
                        className="w-full accent-cyan-500"
                      />
                    </div>

                    {/* Trim In & Trim Out */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="mb-1 block text-slate-400">Trim Start (s)</label>
                        <input
                          type="number"
                          min={0}
                          max={Math.max(0, activeClip.trimEndSec - 0.3)}
                          step={0.1}
                          value={activeClip.trimStartSec}
                          onChange={(e) => {
                            const val = Math.max(0, Math.min(activeClip.trimEndSec - 0.3, Number(e.target.value) || 0));
                            updateActiveClip({ trimStartSec: val });
                          }}
                          className="w-full rounded-lg border border-slate-700 bg-[#151D2E] px-2.5 py-1.5 text-white tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-slate-400">Trim End (s)</label>
                        <input
                          type="number"
                          min={activeClip.trimStartSec + 0.3}
                          max={Math.max(12, activeClip.sourceDurationSec)}
                          step={0.1}
                          value={activeClip.trimEndSec}
                          onChange={(e) => {
                            const val = Math.max(activeClip.trimStartSec + 0.3, Number(e.target.value) || 1);
                            updateActiveClip({ trimEndSec: val });
                          }}
                          className="w-full rounded-lg border border-slate-700 bg-[#151D2E] px-2.5 py-1.5 text-white tabular-nums"
                        />
                      </div>
                    </div>

                    {/* Transform + Transition */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => updateActiveClip({ flipH: !activeClip.flipH })}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 font-semibold ${
                          activeClip.flipH
                            ? 'border-cyan-500 bg-cyan-500/20 text-cyan-200'
                            : 'border-slate-700 bg-[#151D2E] text-slate-300'
                        }`}
                      >
                        <FlipHorizontal2 className="h-3.5 w-3.5" />
                        <span>Flip Mirror</span>
                      </button>

                      <select
                        value={activeClip.transitionIn}
                        onChange={(e) => updateActiveClip({ transitionIn: e.target.value as NleTransitionType })}
                        aria-label="Clip entry transition"
                        className="rounded-lg border border-slate-700 bg-[#151D2E] px-2.5 py-2 text-slate-100"
                      >
                        <option value="none">No Transition</option>
                        <option value="crossfade">Crossfade</option>
                        <option value="wipe-left">Wipe Left</option>
                        <option value="zoom-in">Zoom In</option>
                        <option value="flash">White Flash</option>
                      </select>
                    </div>

                    {/* Scale */}
                    <div>
                      <div className="mb-1 flex justify-between font-medium text-slate-300">
                        <span>Frame Zoom</span>
                        <span className="tabular-nums">{Math.round(activeClip.scale * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.6}
                        max={2}
                        step={0.05}
                        value={activeClip.scale}
                        onChange={(e) => updateActiveClip({ scale: Number(e.target.value) })}
                        className="w-full accent-cyan-500"
                      />
                    </div>

                    {/* Clip Audio Volume */}
                    <div>
                      <div className="mb-1 flex justify-between font-medium text-slate-300">
                        <span>Clip Audio Volume</span>
                        <span className="tabular-nums">{activeClip.muted ? 'Muted' : `${Math.round(activeClip.volume * 100)}%`}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={0}
                          max={2}
                          step={0.05}
                          value={activeClip.muted ? 0 : activeClip.volume}
                          onChange={(e) =>
                            updateActiveClip({ volume: Number(e.target.value), muted: Number(e.target.value) === 0 })
                          }
                          className="w-full accent-cyan-500"
                        />
                        <button
                          type="button"
                          onClick={() => updateActiveClip({ muted: !activeClip.muted })}
                          className="rounded-lg border border-slate-700 bg-[#151D2E] px-2 py-1 text-[11px] font-semibold text-slate-200"
                        >
                          {activeClip.muted ? 'Unmute' : 'Mute'}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-400">Select or add a video clip on Track V1 to edit.</p>
                )}
              </>
            )}

            {/* TAB 2: FILTERS & COLOR GRADING */}
            {inspectorTab === 'filters' && activeClip && (
              <div className="space-y-4">
                <div>
                  <p className="mb-2 font-semibold text-white">Filter Looks</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {NLE_FILTER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          updateActiveClip({
                            filterPreset: preset.id as NleFilterPreset,
                            adjustments: { ...preset.adjustments },
                          })
                        }
                        className={`rounded-lg border px-2 py-2 text-center font-semibold transition-colors ${
                          activeClip.filterPreset === preset.id
                            ? 'border-cyan-500 bg-cyan-500/20 text-cyan-200'
                            : 'border-slate-800 bg-[#151D2E] text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {(
                  [
                    { key: 'brightness', label: 'Brightness', min: 50, max: 150, unit: '%' },
                    { key: 'contrast', label: 'Contrast', min: 50, max: 150, unit: '%' },
                    { key: 'saturate', label: 'Saturation', min: 0, max: 200, unit: '%' },
                    { key: 'blur', label: 'Soft Blur', min: 0, max: 10, unit: 'px' },
                  ] as const
                ).map((slider) => (
                  <div key={slider.key}>
                    <div className="mb-1 flex justify-between text-slate-300">
                      <span>{slider.label}</span>
                      <span className="tabular-nums">
                        {activeClip.adjustments[slider.key]}
                        {slider.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={slider.min}
                      max={slider.max}
                      value={activeClip.adjustments[slider.key]}
                      onChange={(e) =>
                        updateActiveClip({
                          adjustments: {
                            ...activeClip.adjustments,
                            [slider.key]: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-cyan-500"
                    />
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    commitProject((prev) => ({
                      ...prev,
                      clips: prev.clips.map((c) => ({
                        ...c,
                        filterPreset: activeClip.filterPreset,
                        adjustments: { ...activeClip.adjustments },
                      })),
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#151D2E] py-2 font-semibold text-slate-200 hover:bg-slate-800"
                >
                  Apply Look to All Clips
                </button>
              </div>
            )}

            {/* TAB 3: CAPTIONS & AI GENERATE CC */}
            {inspectorTab === 'captions' && (
              <div className="space-y-4">
                {/* AI Generate CC Box */}
                <div className="space-y-2.5 rounded-xl border border-indigo-500/30 bg-indigo-950/20 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-indigo-200">AI Generate CC (Auto Captions)</span>
                    <select
                      value={ccLanguage}
                      onChange={(e) => setCcLanguage(e.target.value)}
                      aria-label="Caption language"
                      className="rounded-md border border-slate-700 bg-[#151D2E] px-2 py-1 text-[11px] text-slate-100"
                    >
                      <option value="English">English</option>
                      <option value="Hindi">Hindi</option>
                      <option value="Hinglish">Hinglish</option>
                    </select>
                  </div>

                  <textarea
                    rows={3}
                    value={ccScriptInput}
                    onChange={(e) => setCcScriptInput(e.target.value)}
                    placeholder="Type a video topic or paste spoken script for CC..."
                    aria-label="Script or topic for AI captions"
                    className="w-full rounded-lg border border-slate-700 bg-[#0E1420] p-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  />

                  {project.audioTracks.length > 0 && (
                    <select
                      value={ccAudioSourceId || project.audioTracks[0].id}
                      onChange={(e) => setCcAudioSourceId(e.target.value)}
                      aria-label="Audio track for AI transcription"
                      className="w-full rounded-lg border border-slate-700 bg-[#0E1420] px-2.5 py-1.5 text-xs text-slate-100"
                    >
                      {project.audioTracks.map((tr) => (
                        <option key={tr.id} value={tr.id}>
                          Audio Track: {tr.name} ({tr.durationSec.toFixed(1)}s)
                        </option>
                      ))}
                    </select>
                  )}

                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    <button
                      type="button"
                      disabled={isGeneratingCc}
                      onClick={() => void handleGenerateAiCc('script')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 py-2 font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                    >
                      {isGeneratingCc ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                      <span>AI Generate CC</span>
                    </button>
                    <button
                      type="button"
                      disabled={isGeneratingCc || !project.audioTracks.length}
                      onClick={() => void handleGenerateAiCc('audio')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-2 font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-40"
                    >
                      <Mic className="h-3.5 w-3.5" />
                      <span>From Audio Track</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleAutoSplitScriptLocal}
                    className="w-full rounded-lg border border-slate-700 bg-[#151D2E] py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-800"
                  >
                    Auto-Split Script into CC (Instant Sync)
                  </button>

                  {ccStatusMsg && <p className="text-[11px] font-medium text-emerald-300">{ccStatusMsg}</p>}
                  {ccErrorMsg && <p className="text-[11px] font-medium text-rose-300">{ccErrorMsg}</p>}
                </div>

                {/* Add / Edit Manual Caption */}
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">
                    Captions ({project.captions.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const newCap: NleCaption = {
                        id: `cap_${Date.now().toString(36)}`,
                        text: 'New Caption Line',
                        startSec: Number(playheadSec.toFixed(2)),
                        endSec: Number(Math.min(totalDuration + 3, playheadSec + 2.5).toFixed(2)),
                        style: activeCaption?.style || 'capcut-pop',
                        position: 'bottom',
                        fontSize: 38,
                        highlightColor: '#22D3EE',
                      };
                      commitProject((p) => ({ ...p, captions: [...p.captions, newCap] }));
                      setSelectedCaptionId(newCap.id);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-2.5 py-1.5 font-bold text-slate-950 hover:bg-cyan-400"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Caption</span>
                  </button>
                </div>

                {activeCaption && (
                  <div className="space-y-2.5 rounded-xl border border-slate-800 bg-[#151D2E] p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-cyan-300">Selected Cue</span>
                      <button
                        type="button"
                        onClick={() =>
                          commitProject((p) => ({
                            ...p,
                            captions: p.captions.filter((c) => c.id !== activeCaption.id),
                          }))
                        }
                        aria-label="Delete selected caption"
                        className="text-rose-400 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={activeCaption.text}
                      onChange={(e) =>
                        commitProject((p) => ({
                          ...p,
                          captions: p.captions.map((c) =>
                            c.id === activeCaption.id ? { ...c, text: e.target.value } : c
                          ),
                        }))
                      }
                      aria-label="Caption text"
                      className="w-full rounded-lg border border-slate-700 bg-[#0E1420] px-2.5 py-1.5 text-white"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-slate-400">Start (s)</label>
                        <input
                          type="number"
                          step={0.1}
                          min={0}
                          value={activeCaption.startSec}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            commitProject((p) => ({
                              ...p,
                              captions: p.captions.map((c) =>
                                c.id === activeCaption.id
                                  ? { ...c, startSec: val, endSec: Math.max(val + 0.3, c.endSec) }
                                  : c
                              ),
                            }));
                          }}
                          className="w-full rounded-lg border border-slate-700 bg-[#0E1420] px-2 py-1 text-white tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-slate-400">End (s)</label>
                        <input
                          type="number"
                          step={0.1}
                          min={0.3}
                          value={activeCaption.endSec}
                          onChange={(e) => {
                            const val = Math.max(activeCaption.startSec + 0.3, Number(e.target.value) || 0.5);
                            commitProject((p) => ({
                              ...p,
                              captions: p.captions.map((c) =>
                                c.id === activeCaption.id ? { ...c, endSec: val } : c
                              ),
                            }));
                          }}
                          className="w-full rounded-lg border border-slate-700 bg-[#0E1420] px-2 py-1 text-white tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={activeCaption.style}
                        onChange={(e) => {
                          const st = e.target.value as NleCaptionStyle;
                          const preset = NLE_CAPTION_PRESETS.find((x) => x.id === st);
                          commitProject((p) => ({
                            ...p,
                            captions: p.captions.map((c) =>
                              c.id === activeCaption.id
                                ? { ...c, style: st, highlightColor: preset?.highlightColor || c.highlightColor }
                                : c
                            ),
                          }));
                        }}
                        aria-label="Caption style"
                        className="rounded-lg border border-slate-700 bg-[#0E1420] px-2 py-1.5 text-slate-100"
                      >
                        {NLE_CAPTION_PRESETS.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.label}
                          </option>
                        ))}
                      </select>

                      <select
                        value={activeCaption.position}
                        onChange={(e) =>
                          commitProject((p) => ({
                            ...p,
                            captions: p.captions.map((c) =>
                              c.id === activeCaption.id
                                ? { ...c, position: e.target.value as NleCaption['position'] }
                                : c
                            ),
                          }))
                        }
                        aria-label="Caption vertical position"
                        className="rounded-lg border border-slate-700 bg-[#0E1420] px-2 py-1.5 text-slate-100"
                      >
                        <option value="bottom">Bottom</option>
                        <option value="center">Center</option>
                        <option value="top">Top</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: TEXT TITLES & STICKERS */}
            {inspectorTab === 'text' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">Text & Stickers</span>
                  <button
                    type="button"
                    onClick={() => {
                      const ov: NleOverlay = {
                        id: `ov_${Date.now().toString(36)}`,
                        kind: 'text',
                        content: 'TITLE TEXT',
                        startSec: Number(playheadSec.toFixed(2)),
                        endSec: Number((playheadSec + 3).toFixed(2)),
                        xPercent: 50,
                        yPercent: 22,
                        scale: 1,
                        color: '#FFFFFF',
                      };
                      commitProject((p) => ({ ...p, overlays: [...p.overlays, ov] }));
                      setSelectedOverlayId(ov.id);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-2.5 py-1.5 font-bold text-slate-950 hover:bg-cyan-400"
                  >
                    <TypeIcon className="h-3.5 w-3.5" />
                    <span>+ Text Title</span>
                  </button>
                </div>

                <div>
                  <p className="mb-1.5 text-slate-400">Quick Stickers</p>
                  <div className="flex flex-wrap gap-1.5">
                    {STICKER_PALETTE.map((stk) => (
                      <button
                        key={stk}
                        type="button"
                        onClick={() => {
                          const ov: NleOverlay = {
                            id: `stk_${Date.now().toString(36)}`,
                            kind: 'sticker',
                            content: stk,
                            startSec: Number(playheadSec.toFixed(2)),
                            endSec: Number((playheadSec + 3).toFixed(2)),
                            xPercent: 78,
                            yPercent: 22,
                            scale: 1,
                            color: '#FFFFFF',
                          };
                          commitProject((p) => ({ ...p, overlays: [...p.overlays, ov] }));
                          setSelectedOverlayId(ov.id);
                        }}
                        className="rounded-lg border border-slate-700 bg-[#151D2E] px-2.5 py-1.5 text-sm font-bold text-white hover:border-cyan-500"
                      >
                        {stk}
                      </button>
                    ))}
                  </div>
                </div>

                {activeOverlay && (
                  <div className="space-y-2.5 rounded-xl border border-slate-800 bg-[#151D2E] p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-cyan-300">Selected Overlay</span>
                      <button
                        type="button"
                        onClick={() =>
                          commitProject((p) => ({
                            ...p,
                            overlays: p.overlays.filter((o) => o.id !== activeOverlay.id),
                          }))
                        }
                        aria-label="Delete selected overlay"
                        className="text-rose-400 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={activeOverlay.content}
                      onChange={(e) =>
                        commitProject((p) => ({
                          ...p,
                          overlays: p.overlays.map((o) =>
                            o.id === activeOverlay.id ? { ...o, content: e.target.value } : o
                          ),
                        }))
                      }
                      aria-label="Overlay text or sticker"
                      className="w-full rounded-lg border border-slate-700 bg-[#0E1420] px-2.5 py-1.5 text-white"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-slate-400">X Position ({activeOverlay.xPercent}%)</label>
                        <input
                          type="range"
                          min={10}
                          max={90}
                          value={activeOverlay.xPercent}
                          onChange={(e) =>
                            commitProject((p) => ({
                              ...p,
                              overlays: p.overlays.map((o) =>
                                o.id === activeOverlay.id ? { ...o, xPercent: Number(e.target.value) } : o
                              ),
                            }))
                          }
                          className="w-full accent-cyan-500"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-slate-400">Y Position ({activeOverlay.yPercent}%)</label>
                        <input
                          type="range"
                          min={10}
                          max={90}
                          value={activeOverlay.yPercent}
                          onChange={(e) =>
                            commitProject((p) => ({
                              ...p,
                              overlays: p.overlays.map((o) =>
                                o.id === activeOverlay.id ? { ...o, yPercent: Number(e.target.value) } : o
                              ),
                            }))
                          }
                          className="w-full accent-cyan-500"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex-1">
                        <label className="mb-1 block text-slate-400">Scale ({activeOverlay.scale.toFixed(1)}x)</label>
                        <input
                          type="range"
                          min={0.5}
                          max={2.4}
                          step={0.1}
                          value={activeOverlay.scale}
                          onChange={(e) =>
                            commitProject((p) => ({
                              ...p,
                              overlays: p.overlays.map((o) =>
                                o.id === activeOverlay.id ? { ...o, scale: Number(e.target.value) } : o
                              ),
                            }))
                          }
                          className="w-full accent-cyan-500"
                        />
                      </div>
                      <input
                        type="color"
                        value={activeOverlay.color}
                        onChange={(e) =>
                          commitProject((p) => ({
                            ...p,
                            overlays: p.overlays.map((o) =>
                              o.id === activeOverlay.id ? { ...o, color: e.target.value } : o
                            ),
                          }))
                        }
                        aria-label="Overlay text color"
                        className="mt-4 h-8 w-10 cursor-pointer rounded border border-slate-700 bg-transparent"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: AUDIO, MUSIC & VOICEOVER */}
            {inspectorTab === 'audio' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => audioInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-2 font-semibold text-amber-200 hover:bg-amber-500/25"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload Audio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleVoiceoverRecord()}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 font-semibold ${
                      isRecordingVo
                        ? 'bg-rose-600 text-white'
                        : 'border border-cyan-500/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
                    }`}
                  >
                    {isRecordingVo ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                    <span>{isRecordingVo ? 'Stop Mic' : 'Record Voice'}</span>
                  </button>
                </div>
                {voError && <p className="text-[11px] text-rose-300">{voError}</p>}

                {/* Built-in Royalty-Free Synthesized Soundtracks */}
                <div>
                  <p className="mb-1.5 font-semibold text-white">Studio Soundtracks (Instant Add)</p>
                  <div className="grid grid-cols-1 gap-1.5">
                    {STUDIO_BEAT_PRESETS.map((beat) => (
                      <div
                        key={beat.id}
                        className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#151D2E] px-2.5 py-2"
                      >
                        <div>
                          <p className="font-semibold text-slate-100">{beat.name}</p>
                          <p className="text-[11px] text-slate-400">
                            {beat.category} · {beat.bpm} BPM · {beat.durationSec}s
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAddStudioBeat(beat.id)}
                          className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                        >
                          + Use
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {activeAudio && (
                  <div className="space-y-2.5 rounded-xl border border-slate-800 bg-[#151D2E] p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-amber-300">{activeAudio.name}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            commitProject((p) => ({
                              ...p,
                              audioTracks: p.audioTracks.map((a) =>
                                a.id === activeAudio.id ? { ...a, muted: !a.muted } : a
                              ),
                            }))
                          }
                          className="rounded border border-slate-700 px-2 py-0.5 text-[11px] text-slate-200"
                        >
                          {activeAudio.muted ? 'Unmute' : 'Mute'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            commitProject((p) => ({
                              ...p,
                              audioTracks: p.audioTracks.filter((a) => a.id !== activeAudio.id),
                            }))
                          }
                          aria-label="Delete selected audio track"
                          className="text-rose-400 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex justify-between text-slate-300">
                        <span>Volume</span>
                        <span className="tabular-nums">{Math.round(activeAudio.volume * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={2}
                        step={0.05}
                        value={activeAudio.volume}
                        onChange={(e) =>
                          commitProject((p) => ({
                            ...p,
                            audioTracks: p.audioTracks.map((a) =>
                              a.id === activeAudio.id ? { ...a, volume: Number(e.target.value) } : a
                            ),
                          }))
                        }
                        className="w-full accent-amber-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-slate-400">Fade In ({activeAudio.fadeInSec.toFixed(1)}s)</label>
                        <input
                          type="range"
                          min={0}
                          max={2.5}
                          step={0.1}
                          value={activeAudio.fadeInSec}
                          onChange={(e) =>
                            commitProject((p) => ({
                              ...p,
                              audioTracks: p.audioTracks.map((a) =>
                                a.id === activeAudio.id ? { ...a, fadeInSec: Number(e.target.value) } : a
                              ),
                            }))
                          }
                          className="w-full accent-amber-500"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-slate-400">Fade Out ({activeAudio.fadeOutSec.toFixed(1)}s)</label>
                        <input
                          type="range"
                          min={0}
                          max={2.5}
                          step={0.1}
                          value={activeAudio.fadeOutSec}
                          onChange={(e) =>
                            commitProject((p) => ({
                              ...p,
                              audioTracks: p.audioTracks.map((a) =>
                                a.id === activeAudio.id ? { ...a, fadeOutSec: Number(e.target.value) } : a
                              ),
                            }))
                          }
                          className="w-full accent-amber-500"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Bottom Multi-Track CapCut / VN Timeline */}
      <div className="border-t border-slate-800 bg-[#0B101B]">
        {/* Timeline Utility Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 px-4 py-1.5 text-xs">
          <div className="flex items-center gap-3 text-slate-400">
            <span className="font-semibold text-slate-200">Multi-Track Timeline</span>
            <span>{project.clips.length} Clips</span>
            <span aria-hidden="true">·</span>
            <span>{project.captions.length} CC</span>
            <span aria-hidden="true">·</span>
            <span>{project.audioTracks.length} Audio</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTimelineZoom((z) => Math.max(32, z - 16))}
              aria-label="Zoom out timeline"
              className="rounded border border-slate-800 bg-[#151D2E] p-1 text-slate-300 hover:text-white"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="w-12 text-center font-mono text-[11px] tabular-nums text-slate-400">
              {timelineZoom}px/s
            </span>
            <button
              type="button"
              onClick={() => setTimelineZoom((z) => Math.min(140, z + 16))}
              aria-label="Zoom in timeline"
              className="rounded border border-slate-800 bg-[#151D2E] p-1 text-slate-300 hover:text-white"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Scrollable Track Grid */}
        <div className="flex overflow-x-auto">
          {/* Left Track Labels */}
          <div className="sticky left-0 z-20 flex w-24 shrink-0 flex-col border-r border-slate-800 bg-[#0E1420] text-[11px] font-semibold text-slate-400 sm:w-28">
            <div className="flex h-7 items-center border-b border-slate-800 px-2.5 text-slate-500">Time</div>
            <div className="flex h-12 items-center border-b border-slate-800 px-2.5 text-cyan-300">V1 Video</div>
            <div className="flex h-9 items-center border-b border-slate-800 px-2.5 text-indigo-300">T1 Captions</div>
            <div className="flex h-8 items-center border-b border-slate-800 px-2.5 text-emerald-300">T2 Text/Fx</div>
            <div className="flex h-11 items-center px-2.5 text-amber-300">A1 Audio</div>
          </div>

          {/* Tracks & Playhead Canvas */}
          <div className="relative flex-1" style={{ minWidth: `${timelineWidthPx}px` }}>
            {/* Clickable Time Ruler */}
            <div
              onClick={handleRulerSeek}
              className="relative h-7 cursor-pointer border-b border-slate-800 bg-[#111827] select-none"
            >
              {Array.from({ length: Math.ceil(totalDuration) + 1 }, (_, sec) => (
                <div
                  key={sec}
                  className="absolute top-0 bottom-0 border-l border-slate-700/70 pl-1 font-mono text-[10px] tabular-nums text-slate-400"
                  style={{ left: `${sec * timelineZoom}px` }}
                >
                  {formatDurationMMSS(sec)}
                </div>
              ))}
            </div>

            {/* V1 Video Track */}
            <div className="relative h-12 border-b border-slate-800 bg-[#0D1320]">
              {clipTimelineSpans.map(({ clip, start, dur }) => {
                const isSel = activeClip?.id === clip.id;
                return (
                  <button
                    key={clip.id}
                    type="button"
                    onClick={() => {
                      setSelectedClipId(clip.id);
                      setInspectorTab('clip');
                    }}
                    style={{
                      left: `${start * timelineZoom}px`,
                      width: `${Math.max(46, dur * timelineZoom - 2)}px`,
                    }}
                    className={`absolute top-1.5 bottom-1.5 overflow-hidden rounded-lg border px-2 text-left transition-colors ${
                      isSel
                        ? 'border-cyan-400 bg-cyan-500/25 text-white'
                        : 'border-slate-700 bg-slate-800/85 text-slate-200 hover:border-cyan-500/60'
                    }`}
                  >
                    <div className="truncate text-[11px] font-semibold">{clip.name}</div>
                    <div className="truncate text-[10px] tabular-nums text-slate-300">
                      {dur.toFixed(1)}s · {clip.speed}x {clip.filterPreset !== 'normal' ? `· ${clip.filterPreset}` : ''}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* T1 Captions (CC) Track */}
            <div className="relative h-9 border-b border-slate-800 bg-[#0A0F1A]">
              {project.captions.map((cap) => {
                const isSel = activeCaption?.id === cap.id;
                const widthPx = Math.max(36, (cap.endSec - cap.startSec) * timelineZoom - 2);
                return (
                  <button
                    key={cap.id}
                    type="button"
                    onClick={() => {
                      setSelectedCaptionId(cap.id);
                      setPlayheadSec(cap.startSec);
                      setInspectorTab('captions');
                    }}
                    style={{
                      left: `${cap.startSec * timelineZoom}px`,
                      width: `${widthPx}px`,
                    }}
                    className={`absolute top-1 bottom-1 truncate rounded border px-2 text-left text-[11px] font-medium ${
                      isSel
                        ? 'border-indigo-400 bg-indigo-500/35 text-white'
                        : 'border-indigo-500/40 bg-indigo-950/60 text-indigo-200 hover:border-indigo-400'
                    }`}
                  >
                    {cap.text}
                  </button>
                );
              })}
            </div>

            {/* T2 Text & Stickers Track */}
            <div className="relative h-8 border-b border-slate-800 bg-[#0A0F1A]">
              {project.overlays.map((ov) => {
                const isSel = activeOverlay?.id === ov.id;
                const widthPx = Math.max(36, (ov.endSec - ov.startSec) * timelineZoom - 2);
                return (
                  <button
                    key={ov.id}
                    type="button"
                    onClick={() => {
                      setSelectedOverlayId(ov.id);
                      setPlayheadSec(ov.startSec);
                      setInspectorTab('text');
                    }}
                    style={{
                      left: `${ov.startSec * timelineZoom}px`,
                      width: `${widthPx}px`,
                    }}
                    className={`absolute top-1 bottom-1 truncate rounded border px-2 text-left text-[11px] font-medium ${
                      isSel
                        ? 'border-emerald-400 bg-emerald-500/30 text-white'
                        : 'border-emerald-500/40 bg-emerald-950/50 text-emerald-200 hover:border-emerald-400'
                    }`}
                  >
                    {ov.content}
                  </button>
                );
              })}
            </div>

            {/* A1 Audio Track with Waveform */}
            <div className="relative h-11 bg-[#090D16]">
              {project.audioTracks.map((tr) => {
                const isSel = activeAudio?.id === tr.id;
                const widthPx = Math.max(48, tr.durationSec * timelineZoom - 2);
                return (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => {
                      setSelectedAudioId(tr.id);
                      setInspectorTab('audio');
                    }}
                    style={{
                      left: `${tr.startSec * timelineZoom}px`,
                      width: `${widthPx}px`,
                    }}
                    className={`absolute top-1 bottom-1 flex flex-col justify-between overflow-hidden rounded border px-2 py-1 text-left ${
                      isSel
                        ? 'border-amber-400 bg-amber-500/25 text-white'
                        : 'border-amber-500/40 bg-amber-950/40 text-amber-200 hover:border-amber-400'
                    }`}
                  >
                    <span className="truncate text-[10px] font-semibold">
                      {tr.muted ? `${tr.name} (Muted)` : tr.name}
                    </span>
                    <div className="flex h-3 items-end gap-[2px] opacity-80">
                      {tr.waveform.slice(0, 32).map((peak, i) => (
                        <span
                          key={i}
                          className="flex-1 rounded-t bg-amber-400"
                          style={{ height: `${Math.round(peak * 100)}%` }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Playhead Needle */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 z-10 w-[2px] bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)]"
              style={{ left: `${playheadSec * timelineZoom}px` }}
            >
              <div className="-ml-[5px] h-2.5 w-3 rounded-b-sm bg-cyan-400" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
