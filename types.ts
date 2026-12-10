export type VoiceMode = 'clone' | 'preset' | 'design' | 'studio';

export interface Voice {
  name: string;
  gender: 'Male' | 'Female';
  category: string;
  description: string;
}

export interface AnalysisResult {
  recommendedVoice: string;
  toneAnalysis: string;
  pacingAdvice: string;
  readingInstructions: string;
}

export interface AudioSegment {
  id: string;
  url: string;
  blob: Blob;
  textSnippet: string;
  duration: number;
  hash: string;
  retryCount: number;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cached';
  isDialogue?: boolean;
  validation?: {
    status: 'pass' | 'silent' | 'quiet' | 'clipped';
    peakLevel: number;
    rmsLevel: number;
    suggestedGain?: number;
  };
}

export interface VoiceGenerationResult {
  id: string;
  url: string;
  timestamp: number;
  mode: VoiceMode;
  text: string;
  metadata: string;
}

export type PresetVoiceName = 'serena' | 'vivian' | 'ono_anna' | 'sohee' | 'aiden' | 'dylan' | 'eric' | 'ryan' | 'uncle_fu';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface StudioVoiceInstructions {
  accent: string;
  speed: string;
  tone: string;
  delivery: string;
  pitch: string;
  cadence: string;
  custom: string;
}

export interface InstructionTemplate {
  id: string;
  label: string;
  category: string;
  description: string;
  instructions: StudioVoiceInstructions;
}

export interface ProjectState {
  version: number;
  projectName: string;
  activeMode: VoiceMode;
  text: string;
  history: VoiceGenerationResult[];
  presetVoice: PresetVoiceName;
  styleInstruction: string;
  voiceDescription: string;
  cloneTranscript: string;
  useFastMode: boolean;
  gradioUrl: string;
  studioInstructions?: StudioVoiceInstructions;
}