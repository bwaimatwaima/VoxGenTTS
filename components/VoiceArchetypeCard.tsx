import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, Loader2 } from 'lucide-react';
import { GradioService } from '../services/gradioService';
import { ToastMessage } from '../types';

interface VoiceArchetype {
  id: string;
  label: string;
  value: string;
  category: string;
}

interface VoiceArchetypeCardProps {
  arch: VoiceArchetype;
  onSelectArchetype: (arch: VoiceArchetype) => void;
  addToast: (message: string, type: ToastMessage['type']) => void;
  text: string;
}

const VoiceArchetypeCard: React.FC<VoiceArchetypeCardProps> = ({ arch, onSelectArchetype, addToast, text }) => {
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const previewUrlRef = useRef<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const playAudio = (url: string) => {
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
    }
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
      const url = await GradioService.generateVoicePreview(arch.value, text);
      previewUrlRef.current = url;
      playAudio(url);
    } catch (error: any) {
      addToast(error.message || "Preview failed", "error");
    } finally {
      setIsLoadingPreview(false);
    }
  };

  // Cleanup audio and blob URL on component unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (previewUrlRef.current && previewUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  return (
    <div className="bg-[#18181b] border border-[#27272a] hover:border-indigo-500 transition-all flex items-center justify-between gap-1 group relative overflow-hidden">
      <button
        type="button"
        onClick={() => onSelectArchetype(arch)}
        className="flex-1 p-3 text-left text-[#a1a1aa] flex flex-col items-start min-w-0"
      >
        <span className="text-xs font-bold text-white group-hover:text-indigo-400 transition-colors truncate w-full">{arch.label}</span>
        <span className="text-[10px] font-mono text-[#71717a]">{arch.category}</span>
      </button>

      <button
        type="button"
        onClick={handlePreview}
        aria-label={`Preview voice ${arch.label}`}
        className="w-8 h-8 mr-2 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/10 text-white z-10 flex-shrink-0 transition-colors"
      >
        {isLoadingPreview ? (
          <Loader2 className="animate-spin" size={14} />
        ) : isPlayingPreview ? (
          <Pause size={14} fill="currentColor" />
        ) : (
          <Play size={14} fill="currentColor" />
        )}
      </button>
    </div>
  );
};

export default VoiceArchetypeCard;