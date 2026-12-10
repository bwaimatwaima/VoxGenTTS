import React from 'react';
import { motion } from 'framer-motion';
import { X, Mic, BarChart2, BookOpen } from 'lucide-react';
import { AnalysisResult } from '../types';

interface AnalysisPanelProps {
  analysis: AnalysisResult;
  onClose: () => void;
  onApplyInstructions?: (instructions: string) => void;
}

const AnalysisPanel: React.FC<AnalysisPanelProps> = ({ analysis, onClose, onApplyInstructions }) => {
  const combinedDirection = [
    analysis.toneAnalysis,
    analysis.pacingAdvice,
    analysis.readingInstructions,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100] p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-2xl bg-[#0c0c0e] border border-[#27272a] shadow-2xl relative"
      >
        <div className="flex items-center justify-between p-6 border-b border-[#27272a] bg-[#09090b]">
          <h2 className="font-grotesk font-bold text-xl text-white">AI Script Analysis</h2>
          <button onClick={onClose} className="text-[#71717a] hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>
        
        <div className="p-8 space-y-6">
          <div className="bg-[#18181b] p-4 border border-[#27272a]">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 bg-indigo-500/10 text-indigo-400 flex items-center justify-center shrink-0">
                <Mic size={18} />
              </div>
              <div>
                <h3 className="text-xs font-bold uppercase text-[#71717a]">Recommended Voice Profile</h3>
                <p className="font-bold text-lg text-white">{analysis.recommendedVoice}</p>
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="bg-[#18181b] p-4 border border-[#27272a]">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
                  <BarChart2 size={18} />
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase text-[#71717a]">Tone Analysis</h3>
                  <p className="text-sm text-[#a1a1aa]">{analysis.toneAnalysis}</p>
                </div>
              </div>
            </div>
            <div className="bg-[#18181b] p-4 border border-[#27272a]">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0">
                  <BookOpen size={18} />
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase text-[#71717a]">Pacing & Delivery Notes</h3>
                  <p className="text-sm text-[#a1a1aa]">{analysis.pacingAdvice}</p>
                </div>
              </div>
            </div>
          </div>
          
          <div className="bg-[#18181b] p-4 border border-[#27272a]">
            <h3 className="text-xs font-bold uppercase text-[#71717a] mb-2">Detailed Reading Instructions</h3>
            <p className="text-sm text-[#a1a1aa] whitespace-pre-wrap">{analysis.readingInstructions}</p>
          </div>

          {onApplyInstructions && (
            <div className="flex justify-end pt-2">
              <button
                onClick={() => {
                  onApplyInstructions(combinedDirection);
                  onClose();
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold uppercase tracking-wider transition-colors"
              >
                Apply to Voice Instructions
              </button>
            </div>
          )}
        </div>

      </motion.div>
    </div>
  );
};

export default AnalysisPanel;