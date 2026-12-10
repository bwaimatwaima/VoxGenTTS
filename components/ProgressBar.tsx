import React from 'react';
import { motion } from 'framer-motion';

interface ProgressBarProps {
  progress: number;
  showPercentage?: boolean;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ 
  progress, 
  showPercentage = true 
}) => {
  return (
    <div className="absolute inset-0 w-full h-full overflow-hidden">
      <motion.div
        className="h-full bg-indigo-500"
        initial={{ width: '0%' }}
        animate={{ width: `${progress}%` }}
        transition={{ duration: 0.3, ease: "linear" }}
      />
    </div>
  );
};

export default ProgressBar;