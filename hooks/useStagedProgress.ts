import { useState, useEffect, useRef, useCallback } from 'react';

interface Stage {
  threshold: number; // Maximum progress for this stage
  duration: number;  // Time to reach threshold (ms)
}

// Define realistic stages for voice synthesis
const stages: Stage[] = [
    { threshold: 15, duration: 1000 },   // Fast start - "Loading model"
    { threshold: 35, duration: 2000 },   // "Processing text"
    { threshold: 60, duration: 4000 },   // "Generating audio"
    { threshold: 80, duration: 6000 },   // "Applying voice characteristics"
    { threshold: 95, duration: 30000 },  // Slow crawl - "Finalizing synthesis"
];

export function useStagedProgress() {
  const [progress, setProgress] = useState(0);
  const [isActive, setIsActive] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stageStartTimeRef = useRef<number>(0);
  const currentStageIndexRef = useRef<number>(0);

  const clearExistingInterval = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const start = useCallback(() => {
    clearExistingInterval();
    setProgress(0);
    currentStageIndexRef.current = 0;
    stageStartTimeRef.current = Date.now();
    setIsActive(true);
  }, []);

  const complete = useCallback(() => {
    clearExistingInterval();
    setProgress(100);
    setIsActive(false);
  }, []);

  const reset = useCallback(() => {
    clearExistingInterval();
    setProgress(0);
    currentStageIndexRef.current = 0;
    setIsActive(false);
  }, []);

  useEffect(() => {
    if (!isActive) {
      return;
    }

    intervalRef.current = setInterval(() => {
        const currentStage = stages[currentStageIndexRef.current];
        if (!currentStage) {
            clearExistingInterval();
            return;
        }

        const elapsedInStage = Date.now() - stageStartTimeRef.current;
        
        const stageStartProgress = currentStageIndexRef.current > 0 
            ? stages[currentStageIndexRef.current - 1].threshold 
            : 0;
            
        const stageProgressRange = currentStage.threshold - stageStartProgress;
        
        const progressInStage = (elapsedInStage / currentStage.duration) * stageProgressRange;

        let newProgress = stageStartProgress + progressInStage;

        if (newProgress >= currentStage.threshold) {
            newProgress = currentStage.threshold;
            if (currentStageIndexRef.current < stages.length - 1) {
                currentStageIndexRef.current++;
                stageStartTimeRef.current = Date.now();
            } else {
                 // Stick to the last threshold if we are at the final stage
                 newProgress = stages[stages.length-1].threshold;
                 clearExistingInterval();
            }
        }
        
        setProgress(Math.min(newProgress, 100));

    }, 50);

    return () => clearExistingInterval();
  }, [isActive]);

  return { progress, start, complete, reset };
}