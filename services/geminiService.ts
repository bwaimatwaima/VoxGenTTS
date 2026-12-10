import { Voice, AnalysisResult, StudioVoiceInstructions } from '../types';
import { pcmToWav, createSilentWav, generateHash, fileToBase64 } from './audioUtils';
import { persistentCache } from "./storageService";

export const buildStudioStylePrompt = (instructions?: StudioVoiceInstructions): string => {
  if (!instructions) return '';
  const parts: string[] = [];
  if (instructions.accent) parts.push(`Accent: ${instructions.accent}`);
  if (instructions.speed) parts.push(`Pace: ${instructions.speed}`);
  if (instructions.tone) parts.push(`Tone: ${instructions.tone}`);
  if (instructions.delivery) parts.push(`Delivery: ${instructions.delivery}`);
  if (instructions.pitch) parts.push(`Pitch: ${instructions.pitch}`);
  if (instructions.cadence) parts.push(`Cadence: ${instructions.cadence}`);
  if (instructions.custom.trim()) parts.push(instructions.custom.trim());
  return parts.join('. ');
};

const MAX_RETRIES = 3;

class HttpError extends Error {
    status: number;
    constructor(message: string, status: number) {
        super(message);
        this.status = status;
    }
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new HttpError(data?.error || `Request failed (${response.status})`, response.status);
    }
    return data as T;
}

class QuotaManager {
    private requestsThisMinute = 0;
    private tokensThisMinute = 0;
    private requestsToday = 0;
    private minuteResetTime = Date.now() + 60000;
    private dayResetTime = Date.now() + 86400000;
    private pendingRequests = 0;
    
    // Limits can be adjusted based on API tier
    private limits = {
        rpm: 15, // Requests per minute
        rpd: 1500, // Requests per day
        tpm: 100000 // Tokens per minute (estimate)
    };

    private clampTokens(tokens: number): number {
        return Math.max(1, Math.min(Math.ceil(tokens), Math.floor(this.limits.tpm * 0.5)));
    }

    async acquireSlot(rawEstimatedTokens = 300): Promise<number> {
        const estimatedTokens = this.clampTokens(rawEstimatedTokens);
        while (!this.canMakeRequest(estimatedTokens)) {
            const waitTime = this.minuteResetTime - Date.now();
            await new Promise(r => setTimeout(r, Math.max(50, waitTime) + 50));
        }
        // Reserve the slot immediately to prevent race conditions.
        this.pendingRequests++;
        this.tokensThisMinute += estimatedTokens;
        return estimatedTokens;
    }

    releaseSlot(estimatedTokens: number, succeeded: boolean, actualTokens?: number) {
        this.checkReset();
        this.pendingRequests = Math.max(0, this.pendingRequests - 1);
        if (succeeded) {
            this.requestsThisMinute++;
            this.requestsToday++;
            const used = actualTokens !== undefined ? this.clampTokens(actualTokens) : estimatedTokens;
            this.tokensThisMinute = Math.max(0, this.tokensThisMinute + (used - estimatedTokens));
        } else {
            // Refund reserved tokens when a request fails before completing
            this.tokensThisMinute = Math.max(0, this.tokensThisMinute - estimatedTokens);
        }
    }

    async withQuota<T>(rawEstimatedTokens: number, fn: () => Promise<T>): Promise<T> {
        const reserved = await this.acquireSlot(rawEstimatedTokens);
        try {
            const result = await fn();
            this.releaseSlot(reserved, true, reserved);
            return result;
        } catch (err) {
            this.releaseSlot(reserved, false);
            throw err;
        }
    }
    
    private canMakeRequest(estimatedTokens = 300): boolean {
        this.checkReset();
        return (
            (this.requestsThisMinute + this.pendingRequests) < this.limits.rpm &&
            this.requestsToday < this.limits.rpd &&
            this.tokensThisMinute + estimatedTokens <= this.limits.tpm
        );
    }

    private checkReset() {
        const now = Date.now();
        if (now >= this.minuteResetTime) {
            this.requestsThisMinute = 0;
            this.tokensThisMinute = 0;
            this.minuteResetTime = now + 60000;
        }
        if (now >= this.dayResetTime) {
            this.requestsToday = 0;
            this.dayResetTime = now + 86400000;
        }
    }

    getStatus() {
        this.checkReset();
        return {
            rpm: `${this.requestsThisMinute}/${this.limits.rpm}`,
            rpd: `${this.requestsToday}/${this.limits.rpd}`,
            tpm: `${this.tokensThisMinute}/${this.limits.tpm}`,
            minuteReset: Math.max(0, Math.ceil((this.minuteResetTime - Date.now()) / 1000)),
            dayReset: Math.max(0, Math.ceil((this.dayResetTime - Date.now()) / 3600000))
        };
    }
}

class RequestQueue {
    private queue: Array<{
        fn: () => Promise<any>,
        priority: number,
        resolve: Function,
        reject: Function
    }> = [];
    private running = 0;
    private maxConcurrent = 4; // Increased concurrency managed by queue

    async add<T>(fn: () => Promise<T>, priority = 0): Promise<T> {
        return new Promise((resolve, reject) => {
            this.queue.push({ fn, priority, resolve, reject });
            this.queue.sort((a, b) => b.priority - a.priority);
            this.process();
        });
    }

    private async process() {
        if (this.running >= this.maxConcurrent || this.queue.length === 0) return;

        this.running++;
        const task = this.queue.shift()!;

        try {
            const result = await task.fn();
            task.resolve(result);
        } catch (error) {
            task.reject(error);
        } finally {
            this.running--;
            this.process();
        }
    }
}


export const quotaManager = new QuotaManager();
const requestQueue = new RequestQueue();


export const splitScriptIntoChunks = (text: string, targetSize = 1200): string[] => {
    const MIN_CHUNK_SIZE = 150; // Avoid too many tiny chunks
    let sentences: string[] = [];
    
    // Use Intl.Segmenter for 100% lossless sentence splitting (preserves all punctuation and whitespace)
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
        const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
        sentences = Array.from(segmenter.segment(text)).map(s => s.segment);
    } else {
        // Fallback: split by sentence-ending punctuation, keeping whitespace
        sentences = text.match(/[^.!?]+[.!?]+["']?(?=\s|$)|.+/g) || [text];
    }

    // Ensure no single sentence exceeds targetSize (e.g., long URLs or missing punctuation)
    const safeSentences: string[] = [];
    for (const s of sentences) {
        if (s.length > targetSize) {
            let remaining = s;
            while (remaining.length > 0) {
                if (remaining.length <= targetSize) {
                    safeSentences.push(remaining);
                    break;
                }
                // Find last space within targetSize to avoid cutting words in half
                let splitIndex = remaining.lastIndexOf(' ', targetSize);
                if (splitIndex === -1 || splitIndex === 0) {
                    splitIndex = targetSize; // Force split if no space found
                }
                safeSentences.push(remaining.substring(0, splitIndex));
                remaining = remaining.substring(splitIndex).trimStart();
            }
        } else {
            safeSentences.push(s);
        }
    }

    const chunks: string[] = [];
    let current = "";
    for (const s of safeSentences) {
        if ((current + s).length > targetSize && current.length > MIN_CHUNK_SIZE) {
            chunks.push(current.trim());
            current = s;
        } else {
            current += s;
        }
    }
    if (current.trim()) {
        chunks.push(current.trim());
    }

    return chunks;
};

export const analyzeScript = (text: string, voices: Voice[]): Promise<AnalysisResult> => requestQueue.add(async () => {
  const estimatedTokens = Math.ceil(text.length / 4) + 200;
  return quotaManager.withQuota(estimatedTokens, () =>
    postJson<AnalysisResult>('/api/gemini/analyze', {
      text,
      voices: voices.map(v => ({ name: v.name, category: v.category })),
    })
  );
}, 10); // High priority for analysis

const generateWithRetry = (text: string, voiceName: string, styleInstruction = '', attempt = 1): Promise<{ blob: Blob, retries: number, bytes: number }> => requestQueue.add(async () => {
  try {
    const estimatedTokens = Math.ceil((text.length + styleInstruction.length) / 4) + 100;
    const { pcmBase64, bytes } = await quotaManager.withQuota(estimatedTokens, async () => {
      const res = await postJson<{ pcmBase64: string; bytes: number }>('/api/gemini/tts', {
        text,
        voiceName,
        styleInstruction: styleInstruction.trim() || undefined,
      });
      if (!res.pcmBase64) throw new Error("API returned an empty audio response.");
      return res;
    });
    
    const { blob } = await pcmToWav(pcmBase64);
    return { blob, retries: attempt - 1, bytes };
  } catch (error: any) {
    if (error instanceof HttpError && (error.status === 400 || error.status === 401 || error.status === 403)) {
      throw error;
    }
    if (attempt < MAX_RETRIES) {
      await new Promise(r => setTimeout(r, Math.pow(2, attempt) * 1000));
      return generateWithRetry(text, voiceName, styleInstruction, attempt + 1);
    }
    throw error;
  }
});

export const generateProductionPipeline = async (
  text: string, 
  voiceName: string, 
  onStatusUpdate: (metrics: { completed: number, total: number, cached: number, retries: number, kbReceived: number }) => void,
  styleInstruction = ''
): Promise<any[]> => {
  const chunks = splitScriptIntoChunks(text);
  const total = chunks.length;
  onStatusUpdate({ completed: 0, total, cached: 0, retries: 0, kbReceived: 0 }); // Initial update

  let completed = 0;
  let cachedCount = 0;
  let retryTotal = 0;
  let totalBytes = 0;
  
  const results = await Promise.all(chunks.map(async (chunkText, i) => {
    const hash = await generateHash(chunkText, voiceName, styleInstruction);
    const isDialogue = (chunkText.match(/"/g) || []).length >= 2;
    
    let finalBlob: Blob | null = await persistentCache.get(hash);
    let status: any = 'completed';
    let retriesUsed = 0;

    if (finalBlob) {
        status = 'cached';
        cachedCount++;
    } else {
      try {
        const res = await generateWithRetry(chunkText, voiceName, styleInstruction);
        finalBlob = res.blob;
        retryTotal += res.retries;
        retriesUsed = res.retries;
        totalBytes += res.bytes;
        await persistentCache.set(hash, finalBlob);
      } catch (error: any) {
        if (error.message?.includes("Requested entity was not found") || error.message?.toLowerCase().includes('quota')) {
          // Re-throw critical auth or quota errors to fail the entire pipeline.
          throw error;
        }
        // For other errors, log for debugging and create silent audio as a fallback.
        console.error(`Segment ${i} ("${chunkText.substring(0,30)}...") failed:`, error.message);
        finalBlob = createSilentWav(chunkText.length / 15);
        status = 'failed';
      }
    }
    
    completed++;
    onStatusUpdate({ completed, total, cached: cachedCount, retries: retryTotal, kbReceived: totalBytes / 1024 });

    return {
        id: Math.random().toString(36).substring(2, 11),
        blob: finalBlob!,
        textSnippet: chunkText,
        hash,
        status,
        retryCount: retriesUsed,
        isDialogue,
        index: i
    };
  }));

  return results.sort((a, b) => a.index - b.index);
};

export const generateVoicePreview = async (voiceName: string, text: string, styleInstruction = ''): Promise<Blob> => {
  const previewText = text.trim() ? text.trim().substring(0, 250) : "Hello and welcome to VoxGen AI.";
  const { blob } = await generateWithRetry(previewText, voiceName, styleInstruction);
  return blob;
};

export const improveVoiceDescription = (currentDescription: string) => requestQueue.add(async () => {
    const estimatedTokens = Math.ceil(currentDescription.length / 4) + 50;
    const { text } = await quotaManager.withQuota(estimatedTokens, () =>
      postJson<{ text: string }>('/api/gemini/improve-description', {
        description: currentDescription,
      })
    );
    return text || currentDescription;
}, 5);

export const generateSampleText = (topic: string) => requestQueue.add(async () => {
    const { text } = await quotaManager.withQuota(50, () =>
      postJson<{ text: string }>('/api/gemini/sample-text', {
        topic,
      })
    );
    return text || "The quick brown fox jumps over the lazy dog.";
}, 5);

export const transcribeAudio = (file: File): Promise<string> => requestQueue.add(async () => {
  const { mimeType, data } = await fileToBase64(file);
  const { text } = await quotaManager.withQuota(200, () =>
    postJson<{ text: string }>('/api/gemini/transcribe', {
      mimeType,
      data,
    })
  );
  if (!text) {
    throw new Error("Transcription returned an empty result.");
  }
  return text.trim();
}, 10); // High priority