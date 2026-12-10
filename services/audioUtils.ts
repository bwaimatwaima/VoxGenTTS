const createWorker = () => {
  const workerCode = `
    const SAMPLE_RATE = 24000;
    const TARGET_RMS = 0.18;
    
    const normalizePCM = (pcmData) => {
      if (pcmData.length === 0) return { normalized: pcmData, gain: 1.0 };
      let sumSquares = 0;
      let maxPeak = 0;
      for (let i = 0; i < pcmData.length; i++) {
        const val = pcmData[i] / 32768;
        sumSquares += val * val;
        maxPeak = Math.max(maxPeak, Math.abs(val));
      }
      const rms = Math.sqrt(sumSquares / pcmData.length);
      const gainFromRMS = TARGET_RMS / (rms || 0.001);
      const gainFromPeak = 0.98 / (maxPeak || 0.001);
      const gain = Math.min(gainFromRMS, gainFromPeak, 4.0);
      const normalized = new Int16Array(pcmData.length);
      for (let i = 0; i < pcmData.length; i++) {
        normalized[i] = Math.max(-32768, Math.min(32767, Math.round(pcmData[i] * gain)));
      }
      return { normalized, gain };
    };

    const createWavHeader = (dataLength) => {
      const buffer = new ArrayBuffer(44);
      const view = new DataView(buffer);
      const writeString = (offset, string) => {
        for (let i = 0; i < string.length; i++) view.setUint8(offset + i, string.charCodeAt(i));
      };
      writeString(0, 'RIFF');
      view.setUint32(4, 36 + dataLength, true);
      writeString(8, 'WAVE');
      writeString(12, 'fmt ');
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, 1, true);
      view.setUint32(24, SAMPLE_RATE, true);
      view.setUint32(28, SAMPLE_RATE * 2, true);
      view.setUint16(32, 2, true);
      view.setUint16(34, 16, true);
      writeString(36, 'data');
      view.setUint32(40, dataLength, true);
      return buffer;
    };

    self.onmessage = (e) => {
      const { type, requestId, payload } = e.data;
      if (type === 'ENCODE_PCM') {
        try {
          const binaryString = atob(payload.base64Data);
          const byteLength = binaryString.length - (binaryString.length % 2);
          const pcmBuffer = new Uint8Array(byteLength);
          for (let i = 0; i < byteLength; i++) pcmBuffer[i] = binaryString.charCodeAt(i);
          const rawPCM = new Int16Array(pcmBuffer.buffer);
          const { normalized, gain } = normalizePCM(rawPCM);
          const normalizedBytes = new Uint8Array(normalized.buffer);
          const wavBlob = new Blob([createWavHeader(normalizedBytes.length), normalizedBytes], { type: 'audio/wav' });
          self.postMessage({ type: 'ENCODE_SUCCESS', requestId, payload: { blob: wavBlob, gain } });
        } catch (err) {
          self.postMessage({ type: 'ENCODE_ERROR', requestId, error: err && err.message ? err.message : 'PCM encoding failed' });
        }
      }
    };
  `;
  const blob = new Blob([workerCode], { type: 'application/javascript' });
  const workerUrl = URL.createObjectURL(blob);
  const worker = new Worker(workerUrl);
  return { worker, workerUrl };
};

let sharedWorker: Worker | null = null;
let sharedWorkerUrl: string | null = null;
let nextWorkerRequestId = 1;
const pendingWorkerRequests = new Map<
  number,
  { resolve: (val: { blob: Blob; gain: number }) => void; reject: (err: Error) => void }
>();

const getWorker = () => {
  if (!sharedWorker) {
    const created = createWorker();
    sharedWorker = created.worker;
    sharedWorkerUrl = created.workerUrl;
    sharedWorker.onmessage = (e: MessageEvent) => {
      const { type, requestId, payload, error } = e.data ?? {};
      const pending = pendingWorkerRequests.get(requestId);
      if (!pending) return;
      pendingWorkerRequests.delete(requestId);
      if (type === 'ENCODE_SUCCESS') {
        pending.resolve({ blob: payload.blob, gain: payload.gain });
      } else {
        pending.reject(new Error(error || 'Audio encoding failed'));
      }
    };
    sharedWorker.onerror = (err) => {
      const failure = new Error(err.message || 'Audio worker encountered an error');
      pendingWorkerRequests.forEach(({ reject }) => reject(failure));
      pendingWorkerRequests.clear();
    };
  }
  return sharedWorker;
};

export const terminateAudioWorker = () => {
  if (sharedWorker) {
    sharedWorker.terminate();
    sharedWorker = null;
  }
  if (sharedWorkerUrl) {
    URL.revokeObjectURL(sharedWorkerUrl);
    sharedWorkerUrl = null;
  }
  pendingWorkerRequests.forEach(({ reject }) => reject(new Error('Audio worker terminated')));
  pendingWorkerRequests.clear();
};

export const getAudioDuration = async (blob: Blob): Promise<number> => {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    try {
        const arrayBuffer = await blob.arrayBuffer();
        const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
        return audioBuffer.duration;
    } catch (e) {
        console.error("Failed to decode audio data for duration measurement:", e);
        return 0; // Return 0 if decoding fails, preventing a crash.
    } finally {
        await audioContext.close().catch(() => {});
    }
};

export const compressAudioDynamics = async (blob: Blob): Promise<Blob> => {
  const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
    const offlineContext = new OfflineAudioContext(1, audioBuffer.length, 24000);
    const source = offlineContext.createBufferSource();
    source.buffer = audioBuffer;
    const compressor = offlineContext.createDynamicsCompressor();
    compressor.threshold.value = -24;
    compressor.knee.value = 12;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.05;
    const makeupGain = offlineContext.createGain();
    makeupGain.gain.value = 1.2;
    source.connect(compressor);
    compressor.connect(makeupGain);
    makeupGain.connect(offlineContext.destination);
    source.start(0);
    const renderedBuffer = await offlineContext.startRendering();
    const pcmData = renderedBuffer.getChannelData(0);
    const int16Data = new Int16Array(pcmData.length);
    for (let i = 0; i < pcmData.length; i++) {
      int16Data[i] = Math.max(-32768, Math.min(32767, Math.round(pcmData[i] * 32768)));
    }
    const header = createWavHeader(int16Data.length * 2, 24000);
    return new Blob([header, int16Data], { type: 'audio/wav' });
  } finally {
    await audioContext.close().catch(() => {});
  }
};

export const validateAudioBlob = async (blob: Blob): Promise<any> => {
  const buffer = await blob.arrayBuffer();
  if (buffer.byteLength < 44) return { status: 'silent', peakLevel: 0, rmsLevel: 0 };
  const pcmData = new Int16Array(buffer.slice(44));
  let sumSquares = 0;
  let maxPeak = 0;
  for (let i = 0; i < pcmData.length; i++) {
    const val = Math.abs(pcmData[i]) / 32768;
    sumSquares += val * val;
    if (val > maxPeak) maxPeak = val;
  }
  const rms = Math.sqrt(sumSquares / pcmData.length);
  let status: 'pass' | 'silent' | 'quiet' | 'clipped' = 'pass';
  if (rms < 0.002) status = 'silent';
  else if (rms < 0.08) status = 'quiet';
  else if (maxPeak > 0.98) status = 'clipped';
  return { status, peakLevel: maxPeak, rmsLevel: rms, suggestedGain: rms < 0.08 ? (0.15 / (rms || 0.001)) : 1.0 };
};

export const pcmToWav = (base64Data: string): Promise<{ blob: Blob, gain: number }> => {
  return new Promise((resolve, reject) => {
    const worker = getWorker();
    const requestId = nextWorkerRequestId++;
    pendingWorkerRequests.set(requestId, { resolve, reject });
    worker.postMessage({ type: 'ENCODE_PCM', requestId, payload: { base64Data } });
  });
};

export const createSilentWav = (durationSeconds: number): Blob => {
  const numSamples = Math.floor(durationSeconds * 24000);
  const pcmData = new Int16Array(numSamples);
  const header = createWavHeader(pcmData.length * 2, 24000);
  return new Blob([header, pcmData], { type: 'audio/wav' });
};

const createWavHeader = (dataLength: number, sampleRate: number): ArrayBuffer => {
    const buffer = new ArrayBuffer(44);
    const view = new DataView(buffer);
    const writeString = (offset: number, str: string) => {
        for (let i = 0; i < str.length; i++) {
            view.setUint8(offset + i, str.charCodeAt(i));
        }
    };
    writeString(0, 'RIFF');
    view.setUint32(4, 36 + dataLength, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true); // Byte rate
    view.setUint16(32, 2, true); // Block align
    view.setUint16(34, 16, true); // Bits per sample
    writeString(36, 'data');
    view.setUint32(40, dataLength, true);
    return buffer;
};

export const concatenateWavBlobs = async (
    blobs: Blob[],
    onProgress?: (percent: number) => void
): Promise<Blob> => {
    const SAMPLE_RATE = 24000;
    
    // First pass: calculate total size to pre-allocate memory.
    let totalPCMLength = 0;
    const sizes: number[] = [];
    for (const b of blobs) {
        const size = b.size > 44 ? b.size - 44 : 0;
        sizes.push(size);
        totalPCMLength += size;
    }
    
    // Allocate the final buffer once to be memory-efficient.
    const finalPCM = new Uint8Array(totalPCMLength);
    let offset = 0;
    
    // Second pass: read each blob and copy its data into the final buffer.
    for (let i = 0; i < blobs.length; i++) {
        if (sizes[i] > 0) {
            const buffer = await blobs[i].arrayBuffer();
            finalPCM.set(new Uint8Array(buffer, 44), offset);
            offset += sizes[i];
        }
        
        // Report progress periodically to avoid overwhelming the main thread.
        if (onProgress && (i + 1) % 10 === 0) {
            onProgress(Math.min(100, Math.round(((i + 1) / blobs.length) * 100)));
        }
    }
    if (onProgress) onProgress(100); // Ensure 100% is reported at the end.

    const header = createWavHeader(totalPCMLength, SAMPLE_RATE);
    return new Blob([header, finalPCM], { type: 'audio/wav' });
};

export const fileToBase64 = (file: File): Promise<{ mimeType: string; data: string }> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      const [header, data] = result.split(',');
      const mimeType = header.match(/:(.*?);/)?.[1] || 'application/octet-stream';
      resolve({ mimeType, data });
    };
    reader.onerror = error => reject(error);
  });
};

export const generateHash = async (text: string, voiceName: string, styleInstruction = ''): Promise<string> => {
  const msgUint8 = new TextEncoder().encode(`${text}::${voiceName}::${styleInstruction.trim()}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
};