import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Settings2, 
  Volume2, 
  Wand2, 
  LayoutGrid,
  Mic2,
  Users,
  Save,
  Download,
  Upload,
  Zap,
  Radio,
  Activity,
  Music,
  Quote,
  PlayCircle,
  PauseCircle,
  Cpu,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  HardDrive,
  Clock,
  ServerOff,
  ArrowRight,
  LogOut
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { GradioService } from './services/gradioService';
import { VOICES, DEFAULT_STUDIO_INSTRUCTIONS, PRESET_VOICE_PROFILES } from './constants';
import { VoiceMode, VoiceGenerationResult, PresetVoiceName, ToastMessage, ProjectState, AudioSegment, AnalysisResult, StudioVoiceInstructions } from './types';
import {
  improveVoiceDescription,
  generateSampleText,
  analyzeScript,
  generateProductionPipeline,
  quotaManager,
  buildStudioStylePrompt,
} from './services/geminiService';
import { getStorageQuota, persistentCache } from './services/storageService';
import {
  concatenateWavBlobs,
  validateAudioBlob,
  compressAudioDynamics,
  generateHash,
  terminateAudioWorker,
  getAudioDuration,
} from './services/audioUtils';
import { useStagedProgress } from './hooks/useStagedProgress';
import HistoryItem from './components/HistoryItem';
import ConfigPanel from './components/ConfigPanel';
import NeuralForge from './components/NeuralForge';
import AnalysisPanel from './components/AnalysisPanel';
import SkeletonSegment from './components/SkeletonSegment';
import LandingPage from './components/LandingPage';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type QuotaStatus = ReturnType<typeof quotaManager.getStatus>;

const VALID_MODES: VoiceMode[] = ['studio', 'design', 'clone', 'preset'];
const VALID_PRESET_VOICES = new Set<string>(PRESET_VOICE_PROFILES.map(p => p.id));

const isValidImportedUrl = (url: unknown): url is string => {
  if (typeof url !== 'string') return false;
  if (url.startsWith('indexeddb:')) return url.length > 10;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

const revokeUrlSafe = (url?: string | null) => {
  if (url && url.startsWith('blob:')) {
    URL.revokeObjectURL(url);
  }
};

const App: React.FC = () => {
  const [showApp, setShowApp] = useState(false);
  const [activeMode, setActiveMode] = useState<VoiceMode>('studio');
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isCompiling, setIsCompiling] = useState(false);
  const [compilationProgress, setCompilationProgress] = useState(0);
  const [history, setHistory] = useState<VoiceGenerationResult[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const importInputRef = useRef<HTMLInputElement>(null);
  const [playingItemId, setPlayingItemId] = useState<string | null>(null);
  const [playingSegmentId, setPlayingSegmentId] = useState<string | null>(null);
  const segmentAudioRef = useRef<HTMLAudioElement | null>(null);
  const { progress, start: startProgress, complete: completeProgress, reset: resetProgress } = useStagedProgress();

  // Studio State
  const [audioChunks, setAudioChunks] = useState<AudioSegment[]>([]);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [metrics, setMetrics] = useState({ completed: 0, total: 0, cached: 0, retries: 0, kbReceived: 0 });
  const [selectedStudioVoice, setSelectedStudioVoice] = useState(VOICES[0]);
  const [quotaStatus, setQuotaStatus] = useState<QuotaStatus | null>(null);
  const [pipelineError, setPipelineError] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  // Project State
  const [projectName, setProjectName] = useState('UNTITLED');
  const [isEditingProjectName, setIsEditingProjectName] = useState(false);
  const projectNameInputRef = useRef<HTMLInputElement>(null);

  // API State
  const [gradioUrl, setGradioUrl] = useState('');
  const [apiStatus, setApiStatus] = useState<'connected' | 'error' | 'connecting' | 'idle'>('idle');
  const [showConfig, setShowConfig] = useState(false);

  // Mode specific fields
  const [cloneFile, setCloneFile] = useState<File | null>(null);
  const [cloneTranscript, setCloneTranscript] = useState('');
  const [useFastMode, setUseFastMode] = useState(true);
  const [presetVoice, setPresetVoice] = useState<PresetVoiceName>('serena');
  const [styleInstruction, setStyleInstruction] = useState('');
  const [voiceDescription, setVoiceDescription] = useState('');
  const [studioInstructions, setStudioInstructions] = useState<StudioVoiceInstructions>({ ...DEFAULT_STUDIO_INSTRUCTIONS });
  const [isOptimizingStudioInstructions, setIsOptimizingStudioInstructions] = useState(false);

  const historyRef = useRef(history);
  historyRef.current = history;
  const audioChunksRef = useRef(audioChunks);
  audioChunksRef.current = audioChunks;
  const loadingRef = useRef(loading);
  loadingRef.current = loading;

  const stopSegmentAudio = useCallback(() => {
    if (segmentAudioRef.current) {
      segmentAudioRef.current.pause();
      segmentAudioRef.current.onended = null;
      segmentAudioRef.current.onpause = null;
      segmentAudioRef.current = null;
    }
    setPlayingSegmentId(null);
  }, []);

  const handleToggleSegmentAudio = useCallback((chunk: AudioSegment) => {
    if (playingSegmentId === chunk.id && segmentAudioRef.current) {
      stopSegmentAudio();
      return;
    }
    stopSegmentAudio();
    const audio = new Audio(chunk.url);
    segmentAudioRef.current = audio;
    setPlayingSegmentId(chunk.id);
    audio.onended = () => {
      if (segmentAudioRef.current === audio) {
        segmentAudioRef.current = null;
        setPlayingSegmentId(null);
      }
    };
    audio.play().catch((err) => {
      console.error("Segment playback failed:", err);
      if (segmentAudioRef.current === audio) {
        segmentAudioRef.current = null;
        setPlayingSegmentId(null);
      }
    });
  }, [playingSegmentId, stopSegmentAudio]);

  const addToast = useCallback((message: string, type: ToastMessage['type'] = 'info') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(current => current.filter(t => t.id !== id)), 4000);
  }, []);
  
  // Polling for quota and storage status
  useEffect(() => {
    const interval = setInterval(() => {
      setQuotaStatus(quotaManager.getStatus());
      getStorageQuota().then(({ percent }) => {
        if (percent > 85) {
          setStorageWarning(`Storage is ${percent.toFixed(0)}% full. Clear history to free space.`);
        } else {
          setStorageWarning(null);
        }
      });
    }, 2000);
    return () => clearInterval(interval);
  }, []);
  
  // Resource cleanup on unmount
  useEffect(() => {
    return () => {
      stopSegmentAudio();
      historyRef.current.forEach(item => revokeUrlSafe(item.url));
      audioChunksRef.current.forEach(chunk => revokeUrlSafe(chunk.url));
      terminateAudioWorker();
    };
  }, [stopSegmentAudio]);

  const handleConnect = useCallback(async (url: string) => {
    const trimmed = url.trim();
    if (!trimmed.startsWith('https://')) {
      addToast("Gradio URL must start with https://", "error");
      return;
    }
    setApiStatus('connecting');
    try {
      await GradioService.connect(trimmed);
      setGradioUrl(trimmed);
      setApiStatus('connected');
      localStorage.setItem('last_gradio_url', trimmed);
      addToast("System Online", "success");
      setShowConfig(false);
    } catch {
      setApiStatus('error');
      addToast("Connection Refused", "error");
    }
  }, [addToast]);

  // Restore state from localStorage on initial mount (without unsolicited external connections)
  useEffect(() => {
    const savedUrl = localStorage.getItem('last_gradio_url');
    if (savedUrl && savedUrl.startsWith('https://')) setGradioUrl(savedUrl);
    
    const savedHistory = localStorage.getItem('vox_history');
    if (savedHistory) {
      try {
        const parsed = JSON.parse(savedHistory);
        if (Array.isArray(parsed)) {
          setHistory(parsed.filter(item => item && isValidImportedUrl(item.url)));
        }
      } catch {
        localStorage.removeItem('vox_history');
      }
    }
  }, []);

  // Only attempt auto-connect when entering a Gradio-backed mode with a previously saved URL
  useEffect(() => {
    if (showApp && activeMode !== 'studio' && gradioUrl && apiStatus === 'idle') {
      handleConnect(gradioUrl);
    }
  }, [showApp, activeMode, gradioUrl, apiStatus, handleConnect]);

  useEffect(() => { localStorage.setItem('vox_history', JSON.stringify(history)); }, [history]);
  
  useEffect(() => {
    if (isEditingProjectName && projectNameInputRef.current) {
        projectNameInputRef.current.focus();
        projectNameInputRef.current.select();
    }
  }, [isEditingProjectName]);

  const handleAnalyze = async () => {
    if (!text.trim()) return;
    setIsAnalyzing(true);
    try {
      const result = await analyzeScript(text, VOICES);
      setAnalysis(result);
      const found = VOICES.find(v => v.name === result.recommendedVoice);
      if (found) setSelectedStudioVoice(found);
      setShowAnalysis(true);
      addToast("Insights Generated", "success");
    } catch (err: any) { 
      addToast("Analysis failed: " + err.message, "error");
    }
    finally { setIsAnalyzing(false); }
  };

  const handleStudioGenerate = async () => {
    if (!text.trim()) return;
    stopSegmentAudio();
    setLoading(true);
    setPipelineError(null);
    audioChunks.forEach(chunk => revokeUrlSafe(chunk.url)); // Cleanup old chunks
    setAudioChunks([]);
    setMetrics({ completed: 0, total: 0, cached: 0, retries: 0, kbReceived: 0 });
    const compiledStyle = buildStudioStylePrompt(studioInstructions);
    try {
      const results = await generateProductionPipeline(text, selectedStudioVoice.name, setMetrics, compiledStyle);
      const finalSegments: AudioSegment[] = await Promise.all(results.map(async (res) => {
        const duration = await getAudioDuration(res.blob);
        const validation = await validateAudioBlob(res.blob);
        return { ...res, url: URL.createObjectURL(res.blob), duration, validation };
      }));
      setAudioChunks(finalSegments);
      addToast("Studio Production Complete", "success");

      if (finalSegments.length > 0) {
        try {
          const masterBlob = await concatenateWavBlobs(finalSegments.map(s => s.blob));
          const masterHash = await generateHash(text, selectedStudioVoice.name, compiledStyle);
          await persistentCache.set(masterHash, masterBlob);

          const result: VoiceGenerationResult = {
            id: Math.random().toString(36).substring(2, 9),
            url: `indexeddb:${masterHash}`,
            timestamp: Date.now(),
            mode: 'studio',
            text: text,
            metadata: compiledStyle
              ? `STUDIO // ${selectedStudioVoice.name} · ${compiledStyle.substring(0, 32)}`
              : `STUDIO // ${selectedStudioVoice.name}`
          };
          setHistory(prev => [result, ...prev]);
          addToast("Master track saved to library", "info");
        } catch (compileError) {
          console.error("Failed to compile and save master to library:", compileError);
          addToast("Could not save to library", "error");
        }
      }

    } catch (err: any) {
        addToast("Production failed", "error");
        let errorMessage = err.message || "An unknown error occurred during production.";
        if (err.message?.toLowerCase().includes('quota') || err.message?.toLowerCase().includes('limit')) {
            errorMessage = "API rate limit reached. Please wait for the quota to reset.";
        }
        setPipelineError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async () => {
    if (activeMode === 'studio') { return handleStudioGenerate(); }
    if (!text.trim()) { addToast("Script buffer empty", "error"); return; }
    if (apiStatus !== 'connected') { addToast("Host disconnected", "error"); setShowConfig(true); return; }
    
    setLoading(true);
    startProgress();
    addToast("Synthesis Started", "info");
    try {
      let url = '';
      let metadata = '';
      if (activeMode === 'preset') {
        url = await GradioService.customVoice(text, presetVoice, styleInstruction);
        metadata = `${presetVoice.toUpperCase()} // ${styleInstruction || 'RAW'}`;
      } else if (activeMode === 'design') {
        if (!voiceDescription) throw new Error("Missing parameters");
        url = await GradioService.designVoice(text, voiceDescription);
        metadata = `DESIGN // ${voiceDescription.substring(0, 15)}...`;
      } else {
        if (!cloneFile) throw new Error("No source audio");
        url = await GradioService.cloneVoice(text, cloneFile, cloneTranscript, useFastMode);
        metadata = `CLONE // ${cloneFile.name}`;
      }
      const result: VoiceGenerationResult = {
        id: Math.random().toString(36).substring(2, 9), url, timestamp: Date.now(), mode: activeMode, text, metadata
      };
      setHistory(prev => [result, ...prev]);
      completeProgress();
      addToast("Synthesis Complete", "success");
    } catch (err: any) {
      resetProgress();
      addToast(err.message || "Synthesis Failed", "error");
    } finally {
      setLoading(false);
      setTimeout(() => {
          if (!loadingRef.current) resetProgress();
      }, 1000);
    }
  };

  const handleCompileMaster = async () => {
    if (audioChunks.length === 0) return;
    setIsCompiling(true);
    setCompilationProgress(0);
    try {
      const masterBlob = await concatenateWavBlobs(
        audioChunks.map(c => c.blob),
        setCompilationProgress
      );
      const compressed = await compressAudioDynamics(masterBlob);
      const url = URL.createObjectURL(compressed);
      const a = document.createElement('a');
      a.href = url;
      a.download = `production_${selectedStudioVoice.name.toLowerCase()}_${Date.now()}.wav`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 100);
      addToast("Master Compiled", "success");
    } catch (err: any) {
      addToast("Mastering failed", "error");
      setPipelineError(`Compilation failed: ${err.message || 'Unknown error'}`);
    } finally {
      setIsCompiling(false);
      setCompilationProgress(0);
    }
  };
  
  const handleSaveProject = () => {
    const projectState: ProjectState = {
        version: 1,
        projectName,
        activeMode,
        text,
        history,
        presetVoice,
        styleInstruction,
        voiceDescription,
        cloneTranscript,
        useFastMode,
        gradioUrl,
        studioInstructions,
    };
    const blob = new Blob([JSON.stringify(projectState, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectName.toLowerCase().replace(/\s/g, '_')}.vox`;
    a.click();
    URL.revokeObjectURL(url);
    addToast("Project Saved", "success");
  };

  const handleLoadProject = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const result = e.target?.result as string;
            const project: Partial<ProjectState> = JSON.parse(result);
            if (project.version !== 1 || typeof project.projectName !== 'string' || !project.projectName.trim()) {
                throw new Error("Invalid project file format.");
            }
            const nextMode: VoiceMode =
              typeof project.activeMode === 'string' && VALID_MODES.includes(project.activeMode as VoiceMode)
                ? (project.activeMode as VoiceMode)
                : 'studio';
            const nextPreset: PresetVoiceName =
              typeof project.presetVoice === 'string' && VALID_PRESET_VOICES.has(project.presetVoice)
                ? (project.presetVoice as PresetVoiceName)
                : 'serena';
            const nextGradioUrl =
              typeof project.gradioUrl === 'string' && project.gradioUrl.startsWith('https://')
                ? project.gradioUrl
                : '';
            const safeHistory: VoiceGenerationResult[] = Array.isArray(project.history)
              ? project.history
                  .filter(
                    (item): item is VoiceGenerationResult =>
                      Boolean(item) &&
                      typeof item.id === 'string' &&
                      isValidImportedUrl(item.url) &&
                      typeof item.timestamp === 'number' &&
                      typeof item.mode === 'string' &&
                      VALID_MODES.includes(item.mode as VoiceMode) &&
                      typeof item.text === 'string' &&
                      typeof item.metadata === 'string'
                  )
                  .slice(0, 200)
              : [];

            setProjectName(project.projectName.trim().slice(0, 64));
            setActiveMode(nextMode);
            setText(typeof project.text === 'string' ? project.text : '');
            setHistory(safeHistory);
            setPresetVoice(nextPreset);
            setStyleInstruction(typeof project.styleInstruction === 'string' ? project.styleInstruction : '');
            setVoiceDescription(typeof project.voiceDescription === 'string' ? project.voiceDescription : '');
            setCloneTranscript(typeof project.cloneTranscript === 'string' ? project.cloneTranscript : '');
            setUseFastMode(typeof project.useFastMode === 'boolean' ? project.useFastMode : true);
            setGradioUrl(nextGradioUrl);
            if (nextGradioUrl !== gradioUrl) {
              setApiStatus('idle');
            }
            if (project.studioInstructions && typeof project.studioInstructions === 'object') {
              const si = project.studioInstructions;
              setStudioInstructions({
                accent: typeof si.accent === 'string' ? si.accent : '',
                speed: typeof si.speed === 'string' ? si.speed : '',
                tone: typeof si.tone === 'string' ? si.tone : '',
                delivery: typeof si.delivery === 'string' ? si.delivery : '',
                pitch: typeof si.pitch === 'string' ? si.pitch : '',
                cadence: typeof si.cadence === 'string' ? si.cadence : '',
                custom: typeof si.custom === 'string' ? si.custom : '',
              });
            }
            addToast("Project Loaded", "success");
        } catch {
            addToast("Failed to load project", "error");
        }
    };
    reader.readAsText(file);
    if (importInputRef.current) importInputRef.current.value = "";
  };
  
  const handleProjectNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
        setIsEditingProjectName(false);
    }
  };

  const handleDeleteHistoryItem = (id: string) => {
    const itemToDelete = history.find(i => i.id === id);
    if (playingItemId === id) {
      setPlayingItemId(null);
    }
    if (itemToDelete) {
      revokeUrlSafe(itemToDelete.url);
      if (itemToDelete.url.startsWith('indexeddb:')) {
        const hash = itemToDelete.url.substring(10);
        const stillReferenced = history.some(i => i.id !== id && i.url === itemToDelete.url);
        if (!stillReferenced) {
          persistentCache.delete(hash).catch(console.error);
        }
      }
    }
    setHistory(prev => prev.filter(i => i.id !== id));
  };

  if (!showApp) {
    return <LandingPage onGetStarted={() => setShowApp(true)} />;
  }

  return (
    <div className="flex h-screen bg-[#09090b] text-white overflow-hidden font-sans">
      <AnimatePresence>
        {showAnalysis && analysis && (
          <AnalysisPanel
            analysis={analysis}
            onClose={() => setShowAnalysis(false)}
            onApplyInstructions={(instructions) => {
              setStudioInstructions(prev => ({ ...prev, custom: instructions }));
              addToast("AI voice directions applied to Neural Studio", "success");
            }}
          />
        )}
      </AnimatePresence>
      <div className="fixed bottom-8 right-8 z-[100] flex flex-col gap-2 items-end">
        <AnimatePresence>
          {toasts.map(t => (
            <motion.div key={t.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className={cn("px-4 py-3 min-w-[200px] border-l-4 bg-[#18181b] shadow-2xl flex items-center gap-3 text-xs font-bold font-grotesk", t.type === 'error' ? "border-red-500" : t.type === 'success' ? "border-emerald-500" : "border-indigo-500")}>
              {t.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <nav className="w-20 flex-shrink-0 border-r border-[#27272a] bg-[#0c0c0e] flex flex-col items-center py-6 gap-6 z-20">
        <div className="w-10 h-10 bg-white text-black flex items-center justify-center font-black text-xl rounded-sm">VG</div>
        <div className="flex-1 flex flex-col gap-5 w-full px-2">
          {[
            { id: 'studio', icon: Cpu, label: 'Neural Studio' },
            { id: 'design', icon: LayoutGrid, label: 'Voice Design' },
            { id: 'clone', icon: Mic2, label: 'Voice Clone' },
            { id: 'preset', icon: Users, label: 'Custom Voice' }
          ].map((mode) => (
            <button key={mode.id} onClick={() => setActiveMode(mode.id as VoiceMode)} className={cn("group relative w-full aspect-square flex flex-col items-center justify-center gap-1 rounded-sm transition-all text-center p-1", activeMode === mode.id ? "bg-[#27272a] text-white" : "text-[#71717a] hover:bg-[#18181b] hover:text-white")}>
              <mode.icon size={20} strokeWidth={activeMode === mode.id ? 2.5 : 2} />
              <span className="text-[9px] uppercase font-bold tracking-wider leading-tight">{mode.label}</span>
              {activeMode === mode.id && <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-8 bg-indigo-500" />}
            </button>
          ))}
        </div>
        <div className="mt-auto flex flex-col gap-4 w-full px-2 pb-2">
           <div className="w-full h-[1px] bg-[#27272a]" />
           <button onClick={handleSaveProject} className="text-[#71717a] hover:text-white flex flex-col items-center gap-1">
             <Save size={18} />
             <span className="text-[8px] uppercase font-bold">Save</span>
           </button>
           <button onClick={() => importInputRef.current?.click()} className="text-[#71717a] hover:text-white flex flex-col items-center gap-1">
             <Upload size={18} />
             <span className="text-[8px] uppercase font-bold">Load</span>
           </button>
           <div className="w-full h-[1px] bg-[#27272a]" />
           <button onClick={() => setShowApp(false)} className="text-[#71717a] hover:text-red-400 flex flex-col items-center gap-1 transition-colors">
             <LogOut size={18} />
             <span className="text-[8px] uppercase font-bold">Exit</span>
           </button>
        </div>
      </nav>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 border-b border-[#27272a] bg-[#09090b] flex items-center justify-between px-6 shrink-0 relative overflow-hidden">
          <div className="flex items-center gap-4">
            {isEditingProjectName ? (
              <input ref={projectNameInputRef} value={projectName} onChange={(e) => setProjectName(e.target.value)} onBlur={() => setIsEditingProjectName(false)} onKeyDown={handleProjectNameKeyDown} className="font-grotesk font-bold text-xl tracking-tight text-white bg-[#18181b] outline-none border border-indigo-500 px-2 rounded-sm" />
            ) : (
                <h1 onClick={() => setIsEditingProjectName(true)} className="font-grotesk font-bold text-xl tracking-tight text-white cursor-pointer">VOXGEN AI <span className="text-indigo-500">// {projectName}</span></h1>
            )}
            
            {activeMode === 'studio' && <button onClick={handleAnalyze} disabled={isAnalyzing || !text.trim()} className="flex items-center gap-2 px-3 py-1.5 bg-[#18181b] border border-[#27272a] rounded-sm text-[10px] font-bold uppercase hover:bg-white/5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                {isAnalyzing ? <Loader2 size={12} className="animate-spin" /> : <Zap size={12} className="text-amber-400" />} AI Insights
              </button>}
          </div>
          <div className="flex items-center gap-4">
            {activeMode === 'studio' && quotaStatus && (
                <div className="flex items-center gap-2 text-[10px] font-mono">
                    <span className="px-2 py-1 bg-[#18181b] border border-[#27272a] text-emerald-400">RPM: {quotaStatus.rpm}</span>
                    <span className="px-2 py-1 bg-[#18181b] border border-[#27272a] text-sky-400">RPD: {quotaStatus.rpd}</span>
                    <span className="text-[#52525b]">Reset: {quotaStatus.minuteReset}s</span>
                </div>
            )}
            <button type="button" onClick={() => setShowConfig(!showConfig)} className="flex items-center gap-3 px-4 py-2 hover:bg-[#18181b] rounded-sm">
              <div className="flex flex-col items-end">
                  <span className="text-[10px] font-bold text-[#71717a] uppercase">Gradio Bridge</span>
                  <div className="flex items-center gap-2">
                    <div className={cn(
                      "w-2 h-2 rounded-full",
                      apiStatus === 'connected' ? "bg-emerald-500" :
                      apiStatus === 'connecting' ? "bg-amber-400 animate-pulse" :
                      apiStatus === 'error' ? "bg-red-500" : "bg-[#52525b]"
                    )} />
                    <span className={cn(
                      "text-xs font-mono",
                      apiStatus === 'connected' ? "text-emerald-500" :
                      apiStatus === 'connecting' ? "text-amber-400" :
                      apiStatus === 'error' ? "text-red-500" : "text-[#71717a]"
                    )}>
                      {apiStatus === 'connected' ? 'ONLINE' :
                       apiStatus === 'connecting' ? 'LINKING...' :
                       apiStatus === 'error' ? 'OFFLINE' : 'NOT LINKED'}
                    </span>
                  </div>
              </div>
              <Settings2 size={18} className="text-[#71717a]" />
            </button>
          </div>
        </header>

        <AnimatePresence>
          {showConfig && <div className="absolute top-14 left-20 right-0 z-50 bg-[#09090b] border-b border-[#27272a]">
            <ConfigPanel initialUrl={gradioUrl} onConnect={handleConnect} apiStatus={apiStatus} />
          </div>}
        </AnimatePresence>

        <div className="flex-1 flex overflow-hidden">
          <main className="flex-1 overflow-y-auto border-r border-[#27272a] bg-[#09090b] p-8">
            <div className="max-w-3xl mx-auto space-y-8">
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase text-[#71717a]">Script Buffer</label>
                  <button onClick={() => generateSampleText("science").then(setText).catch((err: any) => {
                      addToast("Failed to generate sample text: " + err.message, "error");
                  })} className="text-xs font-bold text-indigo-500 flex items-center gap-2"><Wand2 size={14} /> Generator</button>
                </div>
                <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="ENTER SCRIPT..." className="w-full h-48 bg-[#18181b] border border-[#27272a] p-6 text-lg font-medium text-white outline-none focus:border-indigo-500 resize-none" />
              </section>

              {apiStatus !== 'connected' && apiStatus !== 'connecting' && activeMode !== 'studio' && (
                <div className="p-4 bg-amber-500/10 border border-amber-500/20">
                  <div className="flex items-start gap-4">
                    <ServerOff className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-bold text-amber-400">
                        {apiStatus === 'error' ? 'Gradio Server Offline' : 'Gradio Server Not Connected'}
                      </p>
                      <p className="text-xs text-amber-400/70 mt-1">
                        Connect a Gradio endpoint to use Voice Design, Clone, or Custom Voice—or use the Gemini-powered Neural Studio right away.
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-4">
                        <button
                          type="button"
                          onClick={() => setShowConfig(true)}
                          className="text-xs font-bold text-white hover:text-indigo-300 underline underline-offset-4"
                        >
                          Configure Endpoint
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveMode('studio')}
                          className="text-xs font-bold text-amber-400 hover:text-amber-300 flex items-center gap-2"
                        >
                          Switch to Neural Studio <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {text.length > 20000 && activeMode === 'studio' && (
                <div className="p-4 bg-amber-500/10 border border-amber-500/20">
                  <div className="flex items-start gap-3">
                    <Clock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-bold text-amber-400">Long-Form Generation</p>
                      <p className="text-xs text-amber-400/70 mt-1">
                        ~{Math.ceil(text.length / 1200)} segments • Est. {Math.ceil((text.length / 1200) / 15)} min generation time
                      </p>
                      <p className="text-xs text-amber-400/70 mt-2">
                        Tip: Keep this tab open. Segments save automatically and survive page refresh.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {pipelineError && (
                <div className="p-4 bg-red-500/5 border border-red-500/20">
                    <div className="flex items-start gap-4">
                        <AlertTriangle className="w-5 h-5 shrink-0 text-red-400 mt-0.5" />
                        <div className="flex-1">
                            <p className="text-sm font-bold text-red-400">Production Error</p>
                            <p className="text-xs text-red-400/70 mt-1">{pipelineError}</p>
                            {pipelineError.includes('quota') && (
                                <p className="text-xs text-red-400/70 mt-2">API limit reached. Quota resets in {quotaStatus?.minuteReset}s. Cached segments will continue working.</p>
                            )}
                            <button onClick={() => setPipelineError(null)} className="mt-3 text-xs font-bold text-red-400 hover:text-red-300">Dismiss</button>
                        </div>
                    </div>
                </div>
              )}

              {loading && (
                <section className="bg-indigo-500/5 p-6 border border-indigo-500/10 space-y-4">
                  {activeMode === 'studio' ? (
                     <>
                      <div className="flex justify-between items-end">
                        <div className="space-y-1">
                          <p className="text-[10px] font-black text-indigo-400 uppercase flex items-center gap-2"><Activity size={12} /> Neural Throughput: {metrics.kbReceived.toFixed(1)} KB</p>
                          <p className="text-[11px] font-bold text-[#71717a]">{metrics.completed} / {metrics.total} segments generated</p>
                        </div>
                        <span className="text-2xl font-black">{Math.round((metrics.completed / metrics.total) * 100 || 0)}%</span>
                      </div>
                      <div className="w-full bg-[#18181b] h-1.5 rounded-full overflow-hidden">
                        <div className="h-full bg-indigo-500 transition-all duration-700" style={{ width: `${(metrics.completed / metrics.total) * 100}%` }} />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between items-end">
                        <div className="space-y-1">
                          <p className="text-[10px] font-black text-indigo-400 uppercase flex items-center gap-2"><Activity size={12} /> Synthesis in Progress</p>
                          <p className="text-[11px] font-bold text-[#71717a]">Generating voice via Gradio endpoint...</p>
                        </div>
                        <span className="text-2xl font-black">{Math.round(progress)}%</span>
                      </div>
                      <div className="w-full bg-[#18181b] h-1.5 rounded-full overflow-hidden">
                        <div className="h-full bg-indigo-500 transition-all duration-700" style={{ width: `${progress}%` }} />
                      </div>
                    </>
                  )}
                </section>
              )}

              <NeuralForge
                activeMode={activeMode}
                text={text}
                presetVoice={presetVoice} setPresetVoice={setPresetVoice}
                styleInstruction={styleInstruction} setStyleInstruction={setStyleInstruction}
                voiceDescription={voiceDescription} setVoiceDescription={setVoiceDescription}
                cloneFile={cloneFile} setCloneFile={setCloneFile}
                cloneTranscript={cloneTranscript} setCloneTranscript={setCloneTranscript}
                useFastMode={useFastMode} setUseFastMode={setUseFastMode}
                optimizePrompt={() => improveVoiceDescription(voiceDescription).then(setVoiceDescription).catch((err: any) => {
                  addToast("Prompt refinement failed: " + err.message, "error");
                })} 
                handleGenerate={handleGenerate}
                loading={loading} progress={progress} cn={cn} addToast={addToast}
                studioVoice={selectedStudioVoice} setStudioVoice={setSelectedStudioVoice}
                studioInstructions={studioInstructions} setStudioInstructions={setStudioInstructions}
                isOptimizingStudioInstructions={isOptimizingStudioInstructions}
                optimizeStudioInstructions={() => {
                  const seed = studioInstructions.custom.trim() || buildStudioStylePrompt(studioInstructions);
                  if (!seed) return;
                  setIsOptimizingStudioInstructions(true);
                  improveVoiceDescription(seed)
                    .then((refined) => setStudioInstructions(prev => ({ ...prev, custom: refined })))
                    .catch((err: any) => addToast("Direction refinement failed: " + err.message, "error"))
                    .finally(() => setIsOptimizingStudioInstructions(false));
                }}
                isCompiling={isCompiling} onMaster={handleCompileMaster}
                compilationProgress={compilationProgress}
                hasAudioChunks={audioChunks.length > 0}
                studioProgress={metrics.total > 0 ? Math.round((metrics.completed / metrics.total) * 100) : 0}
              />

              {(activeMode === 'studio' && (audioChunks.length > 0 || loading)) && (
                <section className="space-y-4 pt-4 border-t border-[#27272a]">
                  <h2 className="text-xs font-bold uppercase text-[#71717a]">Validation Report</h2>
                  <div className="grid gap-3">
                    {audioChunks.map((chunk, idx) => (
                      <div key={chunk.id} className="flex items-center justify-between p-4 bg-[#18181b] border border-[#27272a] group">
                        <div className="flex items-center gap-4 min-w-0">
                          <div className={cn("w-10 h-10 flex items-center justify-center shrink-0", chunk.validation?.status === 'pass' ? "text-emerald-500 bg-emerald-500/10" : "text-amber-500 bg-amber-500/10")}>
                            {chunk.isDialogue ? <Quote size={18} /> : <Music size={18} />}
                          </div>
                          <div className="truncate">
                            <div className="flex items-center gap-2 mb-1">
                                <span className="text-[10px] font-bold text-[#71717a]">SEGMENT {idx + 1}</span>
                                {chunk.status === 'failed' ? <AlertTriangle size={10} className="text-red-500" /> : chunk.validation?.status === 'pass' ? <CheckCircle2 size={10} className="text-emerald-500" /> : <AlertTriangle size={10} className="text-amber-500" />}
                                {chunk.status === 'cached' && <span className="text-[8px] bg-indigo-500/20 text-indigo-400 px-1.5 py-0.5 rounded font-black uppercase">Cached</span>}
                            </div>
                            <p className="text-sm italic text-[#a1a1aa] truncate">"{chunk.textSnippet}"</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-[10px] font-mono text-[#52525b]">{chunk.duration.toFixed(1)}s</span>
                          <button
                            type="button"
                            onClick={() => handleToggleSegmentAudio(chunk)}
                            aria-label={playingSegmentId === chunk.id ? `Stop segment ${idx + 1}` : `Play segment ${idx + 1}`}
                            className={cn("p-2 hover:bg-white/5 transition-colors", playingSegmentId === chunk.id && "text-indigo-400")}
                          >
                            {playingSegmentId === chunk.id ? <PauseCircle size={18} /> : <PlayCircle size={18} />}
                          </button>
                          <a href={chunk.url} download={`seg_${idx+1}.wav`} className="p-2 hover:bg-white/5 transition-colors"><Download size={18} /></a>
                        </div>
                      </div>
                    ))}
                    {loading && Array.from({ length: Math.max(0, metrics.total - audioChunks.length) }).map((_, i) => (
                      <SkeletonSegment key={`skeleton-${i}`} />
                    ))}
                  </div>

                  {audioChunks.length > 0 && (
                    <div className="mt-8">
                      <h2 className="text-xs font-bold uppercase text-[#71717a] mb-3">Text Coverage Log</h2>
                      <div className="p-4 bg-[#18181b] border border-[#27272a] text-sm text-[#a1a1aa] whitespace-pre-wrap font-mono rounded-sm">
                        {(() => {
                          const coveredText = audioChunks
                            .filter(c => c.status !== 'failed')
                            .map(c => c.textSnippet)
                            .join(' ');
                          const originalClean = text.replace(/\s+/g, ' ').trim();
                          const coveredClean = coveredText.replace(/\s+/g, ' ').trim();
                          const isFullyCovered = originalClean === coveredClean;
                          const percentage = originalClean.length > 0 
                            ? Math.min(100, Math.round((coveredClean.length / originalClean.length) * 100))
                            : 0;

                          return (
                            <div className="space-y-3">
                              <div className="flex items-center justify-between border-b border-[#27272a] pb-3">
                                <span className="font-bold text-white flex items-center gap-2">
                                  Coverage: {percentage}%
                                </span>
                                {isFullyCovered ? (
                                  <span className="text-emerald-500 flex items-center gap-1 text-xs font-bold"><CheckCircle2 size={14} /> ALL TEXT COVERED</span>
                                ) : (
                                  <span className="text-amber-500 flex items-center gap-1 text-xs font-bold"><AlertTriangle size={14} /> PARTIAL COVERAGE</span>
                                )}
                              </div>
                              <div className="max-h-48 overflow-y-auto pr-2 no-scrollbar leading-relaxed">
                                {audioChunks.map((chunk, idx) => (
                                  <span key={idx} className={chunk.status === 'failed' ? 'text-red-500 line-through decoration-red-500/50' : 'text-emerald-400/90'}>
                                    {chunk.textSnippet}{' '}
                                  </span>
                                ))}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  )}
                </section>
              )}
            </div>
          </main>

          <aside className="w-[400px] bg-[#0c0c0e] flex flex-col">
            <div className="h-14 flex items-center justify-between px-6 border-b border-[#27272a] bg-[#09090b]">
              <span className="text-xs font-bold uppercase text-white flex items-center gap-2"><Radio size={14} className="text-indigo-500"/> Library</span>
              <span className="text-[10px] font-mono text-[#52525b]">{history.length} ITEMS</span>
            </div>
            {storageWarning && (
                <div className="p-3 bg-amber-500/10 text-amber-400 text-xs font-bold flex items-center gap-3 border-b border-amber-500/20">
                    <HardDrive size={16} />
                    <span>{storageWarning}</span>
                </div>
            )}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {history.length === 0 ? <div className="h-64 flex flex-col items-center justify-center text-[#3f3f46] gap-4"><Volume2 size={24} /><span className="text-xs font-mono uppercase">Vault Empty</span></div> :
                history.map((item, idx) => <HistoryItem key={item.id} item={item} index={idx} isPlaying={playingItemId === item.id} onPlay={() => setPlayingItemId(item.id)} onPause={() => setPlayingItemId(null)} onDelete={handleDeleteHistoryItem} />)
              }
            </div>
          </aside>
        </div>
      </div>
      <input type="file" ref={importInputRef} onChange={handleLoadProject} className="hidden" accept=".vox" />
    </div>
  );
};

export default App;