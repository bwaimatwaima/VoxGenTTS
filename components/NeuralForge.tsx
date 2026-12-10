import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, Zap, ArrowRight, Wand2, Search, Loader2, Play, Pause, CheckCircle, RotateCcw, Sliders } from 'lucide-react';
import type { ClassValue } from 'clsx';
import { VoiceMode, PresetVoiceName, ToastMessage, Voice, StudioVoiceInstructions, InstructionTemplate } from '../types';
import {
  VOICES,
  CATEGORIES,
  DESIGN_ARCHETYPES,
  DESIGN_CATEGORIES,
  PRESET_VOICE_PROFILES,
  PRESET_CATEGORIES,
  PresetVoiceProfile,
  DEFAULT_STUDIO_INSTRUCTIONS,
  STUDIO_ACCENTS,
  STUDIO_SPEEDS,
  STUDIO_TONES,
  STUDIO_DELIVERIES,
  STUDIO_PITCHES,
  STUDIO_CADENCES,
  INSTRUCTION_TEMPLATE_CATEGORIES,
  STUDIO_INSTRUCTION_TEMPLATES,
} from '../constants';
import { GradioService } from '../services/gradioService';
import ProgressBar from './ProgressBar';
import VoiceArchetypeCard from './VoiceArchetypeCard';
import { generateVoicePreview, transcribeAudio, buildStudioStylePrompt } from '../services/geminiService';

interface PresetVoiceCardProps {
  profile: PresetVoiceProfile;
  isSelected: boolean;
  onSelect: (id: PresetVoiceName) => void;
  addToast: (message: string, type: ToastMessage['type']) => void;
  text: string;
}

const PresetVoiceCard: React.FC<PresetVoiceCardProps> = ({ profile, isSelected, onSelect, addToast, text }) => {
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const cleanupAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      if (audioRef.current.src && audioRef.current.src.startsWith('blob:')) {
        URL.revokeObjectURL(audioRef.current.src);
      }
      audioRef.current = null;
    }
  };

  const playAudio = (url: string) => {
    cleanupAudio();
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.onplay = () => setIsPlayingPreview(true);
    audio.onended = () => setIsPlayingPreview(false);
    audio.onpause = () => setIsPlayingPreview(false);
    audio.play().catch(e => {
        console.error("Audio playback failed:", e);
        setIsPlayingPreview(false);
    });
  };
  
  const togglePlay = () => {
    if (!audioRef.current) return;
    if (!audioRef.current.paused) {
      audioRef.current.pause();
    } else {
      audioRef.current.play().catch(e => {
        console.error("Audio playback failed:", e);
        setIsPlayingPreview(false);
      });
    }
  };

  const handlePreview = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (audioRef.current) {
        togglePlay();
        return;
    }
    
    setIsLoadingPreview(true);
    try {
      const url = await GradioService.generatePresetVoicePreview(profile.id, text);
      playAudio(url);
    } catch (error: any) {
      addToast(error.message || "Preview failed", "error");
    } finally {
      setIsLoadingPreview(false);
    }
  };

  useEffect(() => {
    return cleanupAudio;
  }, []);

  return (
    <div
      onClick={() => onSelect(profile.id)}
      className={`p-3 bg-[#18181b] border text-left text-[#a1a1aa] transition-all flex flex-col justify-between cursor-pointer group relative overflow-hidden ${isSelected ? 'border-indigo-500' : 'border-[#27272a] hover:border-[#3f3f46]'}`}
    >
        <div>
            <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white group-hover:text-indigo-400 transition-colors">{profile.label}</span>
                {isSelected && <CheckCircle size={16} className="text-indigo-400 shrink-0" />}
            </div>
            <span className="text-[10px] font-mono text-[#71717a]">{profile.gender} // {profile.category}</span>
            <p className="text-xs text-[#a1a1aa] mt-2 min-h-[48px]">{profile.description}</p>
        </div>
        
        <button
          onClick={handlePreview}
          aria-label={`Preview voice ${profile.label}`}
          className="mt-3 w-full flex items-center justify-center gap-2 py-2 bg-white/5 hover:bg-white/10 text-white z-10 transition-colors text-xs font-bold"
        >
          {isLoadingPreview ? (
            <Loader2 className="animate-spin" size={14} />
          ) : isPlayingPreview ? (
            <> <Pause size={14} fill="currentColor" /> STOP </>
          ) : (
            <> <Play size={14} fill="currentColor" /> PREVIEW </>
          )}
        </button>
    </div>
  );
};

interface NeuralForgeProps {
  activeMode: VoiceMode;
  text: string;
  presetVoice: PresetVoiceName;
  setPresetVoice: (v: PresetVoiceName) => void;
  styleInstruction: string;
  setStyleInstruction: (v: string) => void;
  voiceDescription: string;
  setVoiceDescription: (v: string) => void;
  cloneFile: File | null;
  setCloneFile: (f: File | null) => void;
  cloneTranscript: string;
  setCloneTranscript: (v: string) => void;
  useFastMode: boolean;
  setUseFastMode: (b: boolean) => void;
  optimizePrompt: () => void;
  handleGenerate: () => void;
  loading: boolean;
  progress: number;
  cn: (...inputs: ClassValue[]) => string;
  addToast: (message: string, type: ToastMessage['type']) => void;
  studioVoice?: Voice;
  setStudioVoice?: (v: Voice) => void;
  studioInstructions?: StudioVoiceInstructions;
  setStudioInstructions?: React.Dispatch<React.SetStateAction<StudioVoiceInstructions>>;
  optimizeStudioInstructions?: () => void;
  isOptimizingStudioInstructions?: boolean;
  isCompiling?: boolean;
  onMaster?: () => void;
  compilationProgress?: number;
  hasAudioChunks?: boolean;
  studioProgress?: number;
}

const NeuralForge: React.FC<NeuralForgeProps> = ({
  activeMode,
  text,
  presetVoice, setPresetVoice,
  styleInstruction, setStyleInstruction,
  voiceDescription, setVoiceDescription,
  cloneFile, setCloneFile,
  cloneTranscript, setCloneTranscript,
  useFastMode, setUseFastMode,
  optimizePrompt,
  handleGenerate,
  loading,
  progress,
  cn,
  addToast,
  studioVoice, setStudioVoice,
  studioInstructions, setStudioInstructions,
  optimizeStudioInstructions, isOptimizingStudioInstructions,
  isCompiling, onMaster, compilationProgress, hasAudioChunks,
  studioProgress
}) => {
  // Studio Search & Instruction Template State
  const [studioSearch, setStudioSearch] = useState('');
  const [studioCategory, setStudioCategory] = useState('All');
  const [templateCategory, setTemplateCategory] = useState('All');
  
  // Studio Preview State
  const [previewState, setPreviewState] = useState<{ voiceName: string | null; status: 'idle' | 'loading' | 'playing' }>({ voiceName: null, status: 'idle' });
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);
  const activePreviewRef = useRef<string | null>(null);

  // Design Search State
  const [designSearch, setDesignSearch] = useState('');
  const [designCategory, setDesignCategory] = useState('All');

  // Preset Search State
  const [presetSearch, setPresetSearch] = useState('');
  const [presetCategory, setPresetCategory] = useState('All');

  // Clone State
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isClonePlaying, setIsClonePlaying] = useState(false);
  const cloneAudioRef = useRef<HTMLAudioElement | null>(null);
  const cloneFileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredStudioVoices = useMemo(() => {
    return VOICES.filter(v => {
      const matchesSearch = v.name.toLowerCase().includes(studioSearch.toLowerCase());
      const matchesCat = studioCategory === 'All' || v.category === studioCategory;
      return matchesSearch && matchesCat;
    });
  }, [studioSearch, studioCategory]);

  const compiledStudioStyle = useMemo(
    () => buildStudioStylePrompt(studioInstructions),
    [studioInstructions]
  );

  const filteredInstructionTemplates = useMemo(() => {
    return STUDIO_INSTRUCTION_TEMPLATES.filter(t =>
      templateCategory === 'All' || t.category === templateCategory
    );
  }, [templateCategory]);

  const activeTemplateId = useMemo(() => {
    if (!studioInstructions) return null;
    const match = STUDIO_INSTRUCTION_TEMPLATES.find(t =>
      t.instructions.accent === studioInstructions.accent &&
      t.instructions.speed === studioInstructions.speed &&
      t.instructions.tone === studioInstructions.tone &&
      t.instructions.delivery === studioInstructions.delivery &&
      t.instructions.pitch === studioInstructions.pitch &&
      t.instructions.cadence === studioInstructions.cadence &&
      t.instructions.custom === studioInstructions.custom
    );
    return match?.id ?? null;
  }, [studioInstructions]);

  const updateStudioField = (field: keyof StudioVoiceInstructions, value: string) => {
    setStudioInstructions?.(prev => ({ ...prev, [field]: value }));
  };

  const handleApplyTemplate = (template: InstructionTemplate) => {
    setStudioInstructions?.({ ...template.instructions });
    addToast(`Applied "${template.label}" template`, 'info');
  };

  const handleResetStudioInstructions = () => {
    setStudioInstructions?.({ ...DEFAULT_STUDIO_INSTRUCTIONS });
  };

  const filteredDesignArchetypes = useMemo(() => {
    return DESIGN_ARCHETYPES.filter(a => {
      const matchesSearch = a.label.toLowerCase().includes(designSearch.toLowerCase());
      const matchesCat = designCategory === 'All' || a.category === designCategory;
      return matchesSearch && matchesCat;
    });
  }, [designSearch, designCategory]);
  
  const filteredPresetVoices = useMemo(() => {
    return PRESET_VOICE_PROFILES.filter(p => {
      const searchLower = presetSearch.toLowerCase();
      const matchesSearch = p.label.toLowerCase().includes(searchLower) || p.description.toLowerCase().includes(searchLower);
      const matchesCat = presetCategory === 'All' || p.category === presetCategory;
      return matchesSearch && matchesCat;
    });
  }, [presetSearch, presetCategory]);

  const cleanupAudioPreview = () => {
    if (audioPreviewRef.current) {
        const audio = audioPreviewRef.current;
        audio.pause();
        audio.onended = null;
        if (audio.src && audio.src.startsWith('blob:')) {
            URL.revokeObjectURL(audio.src);
        }
        audioPreviewRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cleanupAudioPreview();
      if (cloneAudioRef.current?.src) {
        URL.revokeObjectURL(cloneAudioRef.current.src);
      }
    };
  }, []);
  
  useEffect(() => {
    // Cleanup clone audio when file changes
    if (cloneAudioRef.current?.src) {
        URL.revokeObjectURL(cloneAudioRef.current.src);
        cloneAudioRef.current = null;
    }
  }, [cloneFile]);
  
  const handlePreview = async (voiceName: string) => {
    if (previewState.voiceName === voiceName && previewState.status === 'loading') {
        return;
    }

    // If clicking the button of the currently playing voice, stop it.
    if (previewState.voiceName === voiceName && previewState.status === 'playing') {
        cleanupAudioPreview();
        setPreviewState({ voiceName: null, status: 'idle' });
        activePreviewRef.current = null;
        return;
    }

    // If any other preview is loading or playing, stop it before starting a new one.
    cleanupAudioPreview();
    
    activePreviewRef.current = voiceName;
    setPreviewState({ voiceName, status: 'loading' });

    // Create audio object synchronously to help bypass browser autoplay restrictions
    const audio = new Audio();
    audioPreviewRef.current = audio;

    let url: string | null = null;
    try {
        const blob = await generateVoicePreview(voiceName, text, compiledStudioStyle);
        url = URL.createObjectURL(blob);

        // RACE CONDITION CHECK: Use the ref to see if this is still the active request.
        if (activePreviewRef.current !== voiceName) {
            URL.revokeObjectURL(url);
            return;
        }

        audio.src = url;
        audio.onended = () => {
            cleanupAudioPreview();
            setPreviewState({ voiceName: null, status: 'idle' });
            activePreviewRef.current = null;
        };

        await audio.play();
        setPreviewState({ voiceName, status: 'playing' });

    } catch (error: any) {
        if (url) URL.revokeObjectURL(url);
        addToast(error.message || "Preview failed", "error");
        // Check if the error belongs to the current request before resetting the UI
        if (activePreviewRef.current === voiceName) {
            cleanupAudioPreview();
            setPreviewState({ voiceName: null, status: 'idle' });
            activePreviewRef.current = null;
        }
    }
  };
  
  const handleToggleCloneAudio = () => {
    if (!cloneFile) return;

    if (cloneAudioRef.current && !cloneAudioRef.current.paused) {
        cloneAudioRef.current.pause();
    } else {
        if (!cloneAudioRef.current) {
             const url = URL.createObjectURL(cloneFile);
             cloneAudioRef.current = new Audio(url);
             cloneAudioRef.current.onplay = () => setIsClonePlaying(true);
             cloneAudioRef.current.onpause = () => setIsClonePlaying(false);
             cloneAudioRef.current.onended = () => setIsClonePlaying(false);
        }
        cloneAudioRef.current.play().catch(e => {
            addToast("Audio playback failed", "error");
            console.error(e);
            setIsClonePlaying(false);
        });
    }
  };

  const handleTranscribe = async () => {
    if (!cloneFile) {
        addToast("Please upload an audio file first.", "error");
        return;
    }
    setIsTranscribing(true);
    addToast("Transcription started...", "info");
    try {
        const transcript = await transcribeAudio(cloneFile);
        setCloneTranscript(transcript);
        addToast("Transcription successful!", "success");
    } catch (error: any) {
        addToast(`Transcription failed: ${error.message}`, "error");
    } finally {
        setIsTranscribing(false);
    }
  };

  return (
    <div className="space-y-8">
      <AnimatePresence mode="wait">
        {activeMode === 'studio' && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} key="studio" className="space-y-6">
            <div className="space-y-4">
              <label className="text-xs font-bold uppercase tracking-widest text-[#71717a] block">Voice Talent Library</label>
              <div className="flex gap-2">
                 <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#3f3f46]" size={14} />
                    <input value={studioSearch} onChange={(e) => setStudioSearch(e.target.value)} placeholder="Search professional voices..." className="w-full bg-[#18181b] border border-[#27272a] pl-10 pr-4 py-2 text-xs font-bold outline-none focus:border-indigo-500 text-white" />
                 </div>
                 <select value={studioCategory} onChange={(e) => setStudioCategory(e.target.value)} className="bg-[#18181b] border border-[#27272a] px-3 text-[10px] font-bold uppercase outline-none focus:border-indigo-500 text-white">
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                 </select>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                {filteredStudioVoices.map(v => (
                  <div key={v.name} className={cn("border text-left transition-all relative group flex items-center justify-between", studioVoice?.name === v.name ? "bg-white border-white text-black" : "bg-[#18181b] border-[#27272a] text-[#a1a1aa] hover:border-[#52525b] hover:text-white")}>
                    <button onClick={() => setStudioVoice?.(v)} className="flex-1 p-3 text-left">
                      <div className="flex flex-col">
                        <span className="text-xs font-black uppercase font-grotesk">{v.name}</span>
                        <span className="text-[8px] font-mono opacity-60">{v.category}</span>
                      </div>
                    </button>
                    <button
                      onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handlePreview(v.name);
                      }}
                      className="w-10 h-10 flex items-center justify-center rounded-full z-10 flex-shrink-0 mr-2 hover:bg-white/10 transition-colors"
                      aria-label={`Preview voice ${v.name}`}
                    >
                      {previewState.status === 'loading' && previewState.voiceName === v.name ? (
                          <Loader2 className="animate-spin" size={14} />
                      ) : previewState.status === 'playing' && previewState.voiceName === v.name ? (
                          <Pause size={14} fill="currentColor" />
                      ) : (
                          <Play size={14} fill="currentColor" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {studioInstructions && setStudioInstructions && (
              <div className="space-y-5 pt-6 border-t border-[#27272a]">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <Sliders size={14} className="text-indigo-400" />
                    <label className="text-xs font-bold uppercase tracking-widest text-[#71717a]">Voice Instructions</label>
                  </div>
                  {compiledStudioStyle && (
                    <button
                      type="button"
                      onClick={handleResetStudioInstructions}
                      className="text-[10px] font-bold uppercase tracking-wider text-[#71717a] hover:text-white flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                    >
                      <RotateCcw size={11} /> Reset
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {[
                    { key: 'accent' as const, label: 'Accent / Dialect', options: STUDIO_ACCENTS },
                    { key: 'speed' as const, label: 'Speed / Pacing', options: STUDIO_SPEEDS },
                    { key: 'tone' as const, label: 'Tone / Emotion', options: STUDIO_TONES },
                    { key: 'delivery' as const, label: 'Vocal Texture', options: STUDIO_DELIVERIES },
                    { key: 'pitch' as const, label: 'Pitch Register', options: STUDIO_PITCHES },
                    { key: 'cadence' as const, label: 'Pause & Cadence', options: STUDIO_CADENCES },
                  ].map((control) => (
                    <div key={control.key} className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-[#71717a] block">
                        {control.label}
                      </label>
                      <select
                        value={studioInstructions[control.key]}
                        onChange={(e) => updateStudioField(control.key, e.target.value)}
                        className="w-full bg-[#18181b] border border-[#27272a] px-3 py-2 text-xs font-medium text-white outline-none focus:border-indigo-500 transition-colors"
                      >
                        <option value="">Default</option>
                        {control.options.map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-[#71717a]">
                      Custom Direction Notes
                    </label>
                    {optimizeStudioInstructions && (
                      <button
                        type="button"
                        onClick={optimizeStudioInstructions}
                        disabled={isOptimizingStudioInstructions || (!studioInstructions.custom.trim() && !compiledStudioStyle)}
                        className="text-[10px] font-black uppercase text-indigo-400 flex items-center gap-1 hover:text-indigo-300 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                      >
                        {isOptimizingStudioInstructions ? (
                          <><Loader2 size={10} className="animate-spin" /> Refining...</>
                        ) : (
                          <><Zap size={10} /> AI Refinement</>
                        )}
                      </button>
                    )}
                  </div>
                  <textarea
                    value={studioInstructions.custom}
                    onChange={(e) => updateStudioField('custom', e.target.value)}
                    placeholder="Add custom acting cues, pronunciation notes, emotional arcs, or atmosphere..."
                    className="w-full h-20 bg-[#18181b] border border-[#27272a] p-3 text-xs text-white outline-none focus:border-indigo-500 resize-none font-sans placeholder:text-[#52525b]"
                  />
                </div>

                {compiledStudioStyle && (
                  <div className="p-3 bg-[#18181b] border border-[#27272a] space-y-1">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-indigo-400 block">
                      Active Direction Prompt
                    </span>
                    <p className="text-xs text-[#a1a1aa] leading-relaxed">{compiledStudioStyle}</p>
                  </div>
                )}

                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between gap-4">
                    <label className="text-xs font-bold uppercase tracking-widest text-[#71717a]">
                      Sample Instruction Templates
                    </label>
                    <span className="text-[10px] font-mono text-[#52525b] tabular-nums">
                      {filteredInstructionTemplates.length} TEMPLATES
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    {INSTRUCTION_TEMPLATE_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setTemplateCategory(cat)}
                        className={cn(
                          "px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider border transition-colors whitespace-nowrap shrink-0",
                          templateCategory === cat
                            ? "bg-white text-black border-white"
                            : "bg-[#18181b] text-[#71717a] border-[#27272a] hover:text-white hover:border-[#3f3f46]"
                        )}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-2 custom-scrollbar">
                    {filteredInstructionTemplates.map((tpl) => {
                      const isActive = activeTemplateId === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => handleApplyTemplate(tpl)}
                          className={cn(
                            "p-3 border text-left transition-all flex flex-col justify-between gap-1.5",
                            isActive
                              ? "bg-indigo-500/10 border-indigo-500 text-white"
                              : "bg-[#18181b] border-[#27272a] text-[#a1a1aa] hover:border-[#52525b] hover:text-white"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2 w-full">
                            <span className="text-xs font-bold text-white truncate">{tpl.label}</span>
                            {isActive && <CheckCircle size={13} className="text-indigo-400 shrink-0" />}
                          </div>
                          <div className="text-[10px] font-mono text-[#71717a] truncate">
                            {tpl.category} · {tpl.instructions.accent || 'Neutral'} · {tpl.instructions.speed}
                          </div>
                          <p className="text-[11px] text-[#a1a1aa] leading-snug line-clamp-2">
                            {tpl.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        )}

        {activeMode === 'preset' && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} key="preset" className="space-y-6">
            <div className="space-y-4">
              <label className="text-xs font-bold uppercase tracking-widest text-[#71717a] block">Select Voice Model</label>
              <div className="flex gap-2">
                 <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#3f3f46]" size={14} />
                    <input value={presetSearch} onChange={(e) => setPresetSearch(e.target.value)} placeholder="Search voices by name, gender, or description..." className="w-full bg-[#18181b] border border-[#27272a] pl-10 pr-4 py-2 text-xs font-bold outline-none focus:border-indigo-500 text-white" />
                 </div>
                 <select value={presetCategory} onChange={(e) => setPresetCategory(e.target.value)} className="bg-[#18181b] border border-[#27272a] px-3 text-[10px] font-bold uppercase outline-none focus:border-indigo-500 text-white">
                    {PRESET_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                 </select>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 max-h-80 overflow-y-auto pr-2 custom-scrollbar">
                {filteredPresetVoices.map(p => (
                  <PresetVoiceCard 
                    key={p.id}
                    profile={p}
                    isSelected={presetVoice === p.id}
                    onSelect={setPresetVoice}
                    addToast={addToast}
                    text={text}
                  />
                ))}
              </div>
            </div>
            <div>
               <label className="text-xs font-bold uppercase tracking-widest text-[#71717a] mb-2 block">Style Direction (Optional)</label>
               <input value={styleInstruction} onChange={(e) => setStyleInstruction(e.target.value)} placeholder="e.g. Whispering, shouting, cheerful..." className="w-full bg-[#18181b] border border-[#27272a] h-10 px-4 font-medium text-white outline-none focus:border-indigo-500" />
            </div>
          </motion.div>
        )}

        {activeMode === 'design' && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} key="design" className="space-y-6">
             <div className="space-y-2">
               <div className="flex items-center justify-between">
                 <label className="text-xs font-bold uppercase tracking-widest text-[#71717a]">Voice Profile Description</label>
                 <button onClick={optimizePrompt} className="text-[10px] font-black uppercase text-indigo-400 flex items-center gap-1 hover:text-indigo-300">
                   <Zap size={10} /> AI Refinement
                 </button>
               </div>
               <textarea value={voiceDescription} onChange={(e) => setVoiceDescription(e.target.value)} className="w-full h-28 bg-[#18181b] border border-[#27272a] p-4 text-sm text-white outline-none focus:border-indigo-500 font-sans" placeholder="Describe the voice character..." />
             </div>

             <div className="space-y-4">
               <div className="flex items-center justify-between">
                 <label className="text-xs font-bold uppercase tracking-widest text-[#71717a]">Talent Archetypes Library</label>
                 <span className="text-[10px] font-mono text-[#52525b]">{DESIGN_ARCHETYPES.length} PROFILES</span>
               </div>
               
               <div className="flex gap-2">
                 <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#3f3f46]" size={14} />
                    <input value={designSearch} onChange={(e) => setDesignSearch(e.target.value)} placeholder="Filter generative profiles..." className="w-full bg-[#18181b] border border-[#27272a] pl-10 pr-4 py-2 text-xs font-bold outline-none focus:border-indigo-500 text-white" />
                 </div>
                 <select value={designCategory} onChange={(e) => setDesignCategory(e.target.value)} className="bg-[#18181b] border border-[#27272a] px-3 text-[10px] font-bold uppercase outline-none focus:border-indigo-500 text-white">
                    {DESIGN_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                 </select>
               </div>

               <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                 {filteredDesignArchetypes.map(arch => (
                   <VoiceArchetypeCard 
                    key={arch.id} 
                    arch={arch} 
                    onSelectArchetype={(a) => setVoiceDescription(a.value)}
                    addToast={addToast}
                    text={text}
                   />
                 ))}
               </div>
             </div>
          </motion.div>
        )}

        {activeMode === 'clone' && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} key="clone" className="space-y-6">
            <input
              ref={cloneFileInputRef}
              type="file"
              accept="audio/*"
              onChange={(e) => {
                if (e.target.files?.[0]) {
                  setCloneFile(e.target.files[0]);
                  setIsClonePlaying(false);
                }
                e.target.value = '';
              }}
              className="hidden"
            />
            {cloneFile ? (
              <div className="min-h-32 bg-[#18181b] border border-[#27272a] border-dashed flex items-center justify-between gap-4 p-4">
                <div className="flex items-center gap-4 min-w-0">
                  <button
                    type="button"
                    onClick={handleToggleCloneAudio}
                    aria-label={isClonePlaying ? 'Pause reference audio' : 'Play reference audio'}
                    className="w-12 h-12 flex-shrink-0 flex items-center justify-center bg-white/5 hover:bg-white/10 text-white rounded-full transition-colors"
                  >
                    {isClonePlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
                  </button>
                  <div className="min-w-0">
                    <span className="text-sm font-bold text-white block truncate">{cloneFile.name}</span>
                    <span className="text-xs text-[#71717a]">{(cloneFile.size / 1024).toFixed(1)} KB · Reference Audio Ready</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => cloneFileInputRef.current?.click()}
                  className="px-3 py-2 bg-white/5 hover:bg-white/10 border border-[#27272a] text-[10px] font-bold uppercase tracking-wider text-white shrink-0 transition-colors"
                >
                  Replace File
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => cloneFileInputRef.current?.click()}
                className="w-full h-32 bg-[#18181b] border border-[#27272a] border-dashed flex items-center justify-center gap-3 group hover:border-indigo-500 transition-colors p-4"
              >
                <div className="text-center">
                  <Upload size={24} className="text-[#52525b] group-hover:text-indigo-400 mx-auto mb-2" />
                  <span className="text-xs font-bold uppercase text-[#71717a] group-hover:text-white">Upload Reference Audio</span>
                </div>
              </button>
            )}

            <div className="flex items-center justify-between p-4 bg-[#18181b] border border-[#27272a]">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-white block">Fast Mode (x-vector)</span>
                <span className="text-[11px] text-[#71717a]">Faster cloning using speaker embedding only; disable for full transcript-aligned fidelity.</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={useFastMode}
                onClick={() => setUseFastMode(!useFastMode)}
                className={cn(
                  "w-11 h-6 rounded-full transition-colors relative shrink-0 ml-4",
                  useFastMode ? "bg-indigo-600" : "bg-[#27272a]"
                )}
              >
                <span
                  className={cn(
                    "block w-4 h-4 bg-white rounded-full transition-transform absolute top-1",
                    useFastMode ? "translate-x-6" : "translate-x-1"
                  )}
                />
              </button>
            </div>

            <div className="space-y-2">
               <div className="flex items-center justify-between">
                 <label className="text-xs font-bold uppercase tracking-widest text-[#71717a]">Reference Transcript</label>
                 <button type="button" onClick={handleTranscribe} disabled={!cloneFile || isTranscribing} className="text-[10px] font-black uppercase text-indigo-400 flex items-center gap-1 hover:text-indigo-300 disabled:opacity-50 disabled:cursor-not-allowed">
                   {isTranscribing ? <><Loader2 size={10} className="animate-spin" /> TRANSCRIBING...</> : <><Zap size={10} /> AI TRANSCRIPTION</>}
                 </button>
               </div>
               <textarea value={cloneTranscript} onChange={(e) => setCloneTranscript(e.target.value)} placeholder="Enter the exact words spoken in the audio, or use AI Transcription..." className="w-full h-24 bg-[#18181b] border border-[#27272a] p-4 text-sm outline-none focus:border-indigo-500 text-white" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="h-[1px] w-full bg-[#27272a]" />

      <div>
        <div className="flex items-center gap-4">
          {activeMode === 'studio' && studioVoice && (
            <button
              type="button"
              onClick={() => handlePreview(studioVoice.name)}
              disabled={previewState.status === 'loading'}
              className="h-14 px-6 border border-[#27272a] bg-[#18181b] hover:bg-[#27272a] hover:text-white transition-colors flex items-center justify-center gap-2 font-grotesk font-bold text-xs uppercase tracking-wider text-[#a1a1aa] shrink-0"
            >
              {previewState.status === 'loading' && previewState.voiceName === studioVoice.name ? (
                <Loader2 className="animate-spin" size={16} />
              ) : previewState.status === 'playing' && previewState.voiceName === studioVoice.name ? (
                <><Pause size={16} fill="currentColor" /> STOP PREVIEW</>
              ) : (
                <><Play size={16} fill="currentColor" /> PREVIEW VOICE</>
              )}
            </button>
          )}
          <button type="button" onClick={handleGenerate} disabled={loading} className={cn("flex-1 h-14 font-grotesk font-bold text-base uppercase tracking-wider flex items-center justify-center gap-3 transition-all relative overflow-hidden", loading ? "bg-[#27272a] text-[#71717a] cursor-wait" : "bg-white text-black hover:bg-indigo-500 hover:text-white")}>
            {loading ? (
              <>
                <ProgressBar progress={activeMode === 'studio' ? (studioProgress ?? 0) : (progress || 0)} />
                <span className="relative z-10">{activeMode === 'studio' ? 'PROCESSING PRODUCTION...' : 'SYNTHESIZING...'}</span>
              </>
            ) : (
              <>START PRODUCTION <ArrowRight size={18} /></>
            )}
          </button>
          {activeMode === 'studio' && hasAudioChunks && !loading && (
            <button type="button" onClick={onMaster} disabled={isCompiling} title="Compile Master Export" className="w-14 h-14 shrink-0 bg-indigo-600 flex items-center justify-center hover:bg-indigo-500 transition-colors shadow-lg shadow-indigo-500/20">
              {isCompiling ? <Loader2 size={24} className="animate-spin" /> : <Wand2 size={24} />}
            </button>
          )}
        </div>

        {isCompiling && typeof compilationProgress === 'number' && compilationProgress > 0 && (
          <div className="space-y-2 pt-4">
            <div className="flex justify-between text-xs text-[#a1a1aa]">
              <span className="font-bold">Compiling master track...</span>
              <span>{compilationProgress}%</span>
            </div>
            <div className="w-full bg-[#18181b] h-1.5 rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-500 transition-all duration-300"
                style={{ width: `${compilationProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>

    </div>
  );
};

export default NeuralForge;