import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link2, Info, ArrowUpRight, X } from 'lucide-react';

interface ConfigPanelProps {
  initialUrl: string;
  onConnect: (url: string) => void;
  apiStatus: 'connecting' | 'idle' | 'error' | 'connected';
}

const ConfigPanel: React.FC<ConfigPanelProps> = ({ initialUrl, onConnect, apiStatus }) => {
  const [url, setUrl] = useState(initialUrl);
  const [showInfo, setShowInfo] = useState(false);
  const infoRef = useRef<HTMLDivElement>(null);

  const colabUrl = "https://colab.research.google.com/drive/1i41flNrDzQpg3vCQsERAK8QO5wMA2oDe?usp=sharing";

  useEffect(() => {
    setUrl(initialUrl);
  }, [initialUrl]);

  useEffect(() => {
    if (!showInfo) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (infoRef.current && !infoRef.current.contains(event.target as Node)) {
        setShowInfo(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [showInfo]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConnect(url.trim());
  };

  return (
    <div className="max-w-4xl mx-auto py-6 px-6 relative">
      <form onSubmit={handleSubmit} className="flex gap-0">
        <div className="flex-1 flex items-center bg-[#18181b] border border-[#27272a] px-4">
          <Link2 className="text-[#52525b] mr-3 shrink-0" size={16} />
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://your-instance.gradio.live"
            className="w-full bg-transparent py-3 text-sm font-mono text-white outline-none placeholder:text-[#3f3f46]"
          />
          <div className="relative ml-2" ref={infoRef}>
            <button
              type="button"
              onClick={() => setShowInfo((prev) => !prev)}
              aria-expanded={showInfo}
              aria-label="How to get your Gradio API URL"
              className="text-[#52525b] hover:text-white transition-colors block p-1"
            >
              <Info size={16} />
            </button>
            <AnimatePresence>
              {showInfo && (
                <motion.div
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  className="absolute top-full right-0 mt-2 w-80 bg-[#18181b] border border-[#27272a] p-4 shadow-2xl z-20"
                >
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-bold text-sm text-white">How to Get Your API URL</h4>
                    <button
                      type="button"
                      onClick={() => setShowInfo(false)}
                      aria-label="Close instructions"
                      className="text-[#71717a] hover:text-white"
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <ol className="list-decimal list-inside text-xs text-[#a1a1aa] space-y-2 mb-4">
                    <li>Open the Google Colab notebook.</li>
                    <li>Click <code className="bg-[#27272a] text-white px-1 py-0.5 text-[10px] font-mono">Runtime</code> {'>'} <code className="bg-[#27272a] text-white px-1 py-0.5 text-[10px] font-mono">Run all</code>.</li>
                    <li>Scroll to the bottom to find the public URL. It will look like: <br/><code className="text-indigo-400 text-[10px]">https://....gradio.live</code></li>
                    <li>Copy the URL and paste it into the input field.</li>
                  </ol>
                  <a 
                    href={colabUrl}
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 w-full bg-white text-black py-2 text-xs font-bold uppercase hover:bg-indigo-500 hover:text-white transition-colors"
                  >
                    Open Google Colab <ArrowUpRight size={14} />
                  </a>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
        <button
          type="submit"
          disabled={apiStatus === 'connecting' || !url.trim()}
          className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 text-xs font-bold uppercase tracking-widest disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {apiStatus === 'connecting' ? 'Linking...' : 'Connect'}
        </button>
      </form>
      <p className="mt-3 text-[10px] text-[#52525b] font-mono uppercase">
        Endpoint: <span className="text-[#a1a1aa]">{url || 'Not configured (optional for Neural Studio)'}</span>
      </p>
    </div>
  );
};

export default ConfigPanel;