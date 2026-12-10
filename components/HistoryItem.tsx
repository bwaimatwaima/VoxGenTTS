import React, { useRef, useEffect } from 'react';
import { Play, Pause, Download, Trash2 } from 'lucide-react';
import { VoiceGenerationResult } from '../types';
import { motion } from 'framer-motion';
import { persistentCache } from '../services/storageService';

interface HistoryItemProps {
  item: VoiceGenerationResult;
  onDelete: (id: string) => void;
  index: number;
  isPlaying: boolean;
  onPlay: () => void;
  onPause: () => void;
}

const isSafeAudioUrl = (url: string): boolean => {
  if (url.startsWith('indexeddb:') || url.startsWith('blob:')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

const buildDownloadFilename = (item: VoiceGenerationResult): string => {
  const parts = item.metadata.split('//');
  const rawLabel = (parts.length > 1 ? parts[1] : item.metadata || item.id).trim();
  const safeLabel = rawLabel.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || item.id;
  return `${item.mode}_${safeLabel}.wav`;
};

const HistoryItem: React.FC<HistoryItemProps> = ({ item, onDelete, isPlaying, onPlay, onPause }) => {
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    let objectUrl: string | null = null;
    let cancelled = false;

    const resolveAndSetSrc = async () => {
      try {
        if (!isSafeAudioUrl(item.url)) {
          console.error(`Blocked unsafe audio URL for item ${item.id}`);
          return;
        }
        if (item.url.startsWith('indexeddb:')) {
          const hash = item.url.substring(10);
          const blob = await persistentCache.get(hash);
          if (cancelled) return;
          if (blob) {
            objectUrl = URL.createObjectURL(blob);
            audio.src = objectUrl;
          } else {
            console.error(`Audio data for ${item.id} not found in cache.`);
          }
        } else {
          audio.src = item.url;
        }
      } catch (e) {
        console.error("Failed to resolve audio source:", e);
      }
    };

    resolveAndSetSrc();

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [item.id, item.url]);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) {
      if (isPlaying) {
        audio.play().catch(e => {
          console.error("Playback failed:", e);
          onPause(); // Reset state if play fails
        });
      } else {
        audio.pause();
        if (audio.currentTime > 0) {
          audio.currentTime = 0;
        }
      }
    }
  }, [isPlaying, onPause]);

  const togglePlay = () => {
    if (isPlaying) {
      onPause();
    } else {
      onPlay();
    }
  };

  const safeHref = isSafeAudioUrl(item.url) && !item.url.startsWith('indexeddb:') ? item.url : '#';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      layout
      className="group bg-[#18181b] border border-[#27272a] hover:border-[#3f3f46] transition-colors p-4 relative overflow-hidden flex flex-col"
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono text-indigo-400 uppercase tracking-wider">{item.mode}</span>
          <span className="text-[10px] font-mono text-[#52525b]">{new Date(item.timestamp).toLocaleTimeString()}</span>
        </div>

        <p className="text-sm font-medium text-white truncate w-full pt-1" title={item.text}>
          {item.text}
        </p>

        <div className="flex items-center gap-2 mt-2">
          <div className="px-1.5 py-0.5 bg-[#27272a] text-[9px] font-mono text-[#a1a1aa] rounded-sm truncate max-w-[200px]">
            {item.metadata}
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-[#27272a]">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
          className={`w-10 h-10 shrink-0 flex items-center justify-center border transition-all ${
            isPlaying
              ? 'bg-indigo-600 border-indigo-600 text-white'
              : 'bg-[#09090b] border-[#27272a] text-white hover:border-indigo-500'
          }`}
        >
          {isPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
        </button>
        <a
          href={safeHref}
          download={safeHref !== '#' ? buildDownloadFilename(item) : undefined}
          aria-label="Download audio"
          onClick={async (e) => {
            if (item.url.startsWith('indexeddb:')) {
              e.preventDefault();
              const hash = item.url.substring(10);
              const blob = await persistentCache.get(hash);
              if (blob) {
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = buildDownloadFilename(item);
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
              }
            } else if (safeHref === '#') {
              e.preventDefault();
            }
          }}
          className="w-10 h-10 flex items-center justify-center bg-[#09090b] border border-[#27272a] hover:bg-white hover:text-black hover:border-white text-white transition-colors"
        >
          <Download size={14} />
        </a>
        <div className="flex-1" /> {/* Spacer */}
        <button
          type="button"
          onClick={() => onDelete(item.id)}
          aria-label="Delete item"
          className="w-10 h-10 flex items-center justify-center bg-[#09090b] border border-[#27272a] hover:border-red-500 hover:text-red-500 text-[#71717a] transition-colors"
        >
          <Trash2 size={14} />
        </button>
      </div>

      <audio
        ref={audioRef}
        onEnded={onPause}
        preload="metadata"
      />

      {/* Active Indicator Strip */}
      {isPlaying && (
        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500 animate-pulse" />
      )}
    </motion.div>
  );
};

export default HistoryItem;