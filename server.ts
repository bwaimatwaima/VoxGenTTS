import express from "express";
import type { Request, Response, NextFunction } from "express";
import path from "path";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const SUPPORTED_TTS_VOICES = ["Puck", "Charon", "Kore", "Fenrir", "Zephyr"];

function resolveTtsVoice(voiceName: string): string {
  if (SUPPORTED_TTS_VOICES.includes(voiceName)) {
    return voiceName;
  }
  const index =
    voiceName.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0) %
    SUPPORTED_TTS_VOICES.length;
  return SUPPORTED_TTS_VOICES[index];
}

function extractPcmFromWavOrRaw(base64Data: string): string {
  const buf = Buffer.from(base64Data, "base64");
  if (
    buf.length >= 44 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WAVE"
  ) {
    let offset = 12;
    while (offset + 8 <= buf.length) {
      const chunkId = buf.subarray(offset, offset + 4).toString("ascii");
      const chunkSize = buf.readUInt32LE(offset + 4);
      if (chunkId === "data") {
        const dataStart = offset + 8;
        const dataEnd = Math.min(buf.length, dataStart + chunkSize);
        return buf.subarray(dataStart, dataEnd).toString("base64");
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }
    return buf.subarray(44).toString("base64");
  }
  return base64Data;
}

function ensureApiKey(res: Response): boolean {
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({
      error:
        "Gemini API key is not configured. Please check Settings > Secrets.",
    });
    return false;
  }
  return true;
}

function handleGeminiError(
  res: Response,
  error: unknown,
  fallbackMessage: string
) {
  const err = error as { status?: number; code?: number; message?: string };
  const rawMessage = err?.message || fallbackMessage;
  const status =
    typeof err?.status === "number" && err.status >= 400 && err.status < 600
      ? err.status
      : typeof err?.code === "number" && err.code >= 400 && err.code < 600
      ? err.code
      : 500;

  let message = rawMessage;
  if (
    rawMessage.includes("API_KEY_INVALID") ||
    rawMessage.includes("API key not valid") ||
    rawMessage.includes("PERMISSION_DENIED") ||
    status === 403
  ) {
    message =
      "Gemini API key is invalid or unauthorized. Please check Settings > Secrets.";
  } else if (rawMessage.includes("RESOURCE_EXHAUSTED") || status === 429) {
    message =
      "API quota limit reached. Please wait for the quota to reset or upgrade your key in Settings > Secrets.";
  }

  console.error(`[Gemini API Error] ${status}: ${rawMessage}`);
  res.status(status).json({ error: message });
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  const jsonSmall = express.json({ limit: "2mb" });
  const jsonTranscribe = express.json({ limit: "25mb" });

  app.post("/api/gemini/analyze", jsonSmall, async (req: Request, res: Response) => {
    if (!ensureApiKey(res)) return;
    const { text, voices } = req.body ?? {};
    if (typeof text !== "string" || !text.trim()) {
      res.status(400).json({ error: "Script text is required." });
      return;
    }
    if (text.length > 50000) {
      res.status(400).json({ error: "Script text exceeds the 50,000 character limit for analysis." });
      return;
    }
    if (!Array.isArray(voices) || voices.length === 0 || voices.length > 50) {
      res.status(400).json({ error: "A valid voices list is required." });
      return;
    }

    const validVoices = voices
      .filter(
        (v: unknown): v is { name: string; category: string } =>
          Boolean(v) &&
          typeof (v as { name?: unknown }).name === "string" &&
          typeof (v as { category?: unknown }).category === "string" &&
          (v as { name: string }).name.length <= 64 &&
          (v as { category: string }).category.length <= 64
      );
    if (validVoices.length === 0) {
      res.status(400).json({ error: "Voices list contains no valid entries." });
      return;
    }

    const voiceOptions = validVoices
      .map((v) => `${v.name} (${v.category})`)
      .join(", ");

    try {
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Analyze this script: "${text}"`,
        config: {
          systemInstruction: `Casting director. Recommend ONE voice from [${voiceOptions}]. Provide JSON with keys: recommendedVoice, toneAnalysis, pacingAdvice, and readingInstructions.`,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recommendedVoice: { type: Type.STRING },
              toneAnalysis: { type: Type.STRING },
              pacingAdvice: { type: Type.STRING },
              readingInstructions: { type: Type.STRING },
            },
            required: [
              "recommendedVoice",
              "toneAnalysis",
              "pacingAdvice",
              "readingInstructions",
            ],
          },
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      res.json(parsed);
    } catch (error) {
      handleGeminiError(res, error, "Script analysis failed.");
    }
  });

  app.post("/api/gemini/tts", jsonSmall, async (req: Request, res: Response) => {
    if (!ensureApiKey(res)) return;
    const { text, voiceName, styleInstruction } = req.body ?? {};
    if (typeof text !== "string" || !text.trim()) {
      res.status(400).json({ error: "Text is required for speech synthesis." });
      return;
    }
    if (text.length > 5000) {
      res.status(400).json({ error: "Segment text exceeds the 5,000 character limit." });
      return;
    }
    if (typeof voiceName !== "string" || !voiceName.trim() || voiceName.length > 64) {
      res.status(400).json({ error: "A valid voice name is required." });
      return;
    }
    if (styleInstruction !== undefined && (typeof styleInstruction !== "string" || styleInstruction.length > 1000)) {
      res.status(400).json({ error: "Style instruction must be a string under 1,000 characters." });
      return;
    }

    const actualVoiceName = resolveTtsVoice(voiceName);
    const cleanStyle = typeof styleInstruction === "string" ? styleInstruction.trim() : "";

    try {
      const response = await ttsAi.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [
              cleanStyle
                ? {
                    text,
                    speechMetadata: {
                      style: cleanStyle,
                    },
                  }
                : { text },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: actualVoiceName },
            },
          },
        },
      });

      const b64 =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!b64) {
        res.status(502).json({ error: "API returned an empty audio response." });
        return;
      }

      const pcmBase64 = extractPcmFromWavOrRaw(b64);
      const bytes = Math.round(pcmBase64.length * 0.75);
      res.json({ pcmBase64, bytes });
    } catch (error) {
      handleGeminiError(res, error, "Speech synthesis failed.");
    }
  });

  app.post(
    "/api/gemini/improve-description",
    jsonSmall,
    async (req: Request, res: Response) => {
      if (!ensureApiKey(res)) return;
      const { description } = req.body ?? {};
      if (typeof description !== "string" || !description.trim()) {
        res.status(400).json({ error: "A non-empty description is required." });
        return;
      }
      if (description.length > 1000) {
        res.status(400).json({ error: "Description exceeds the 1,000 character limit." });
        return;
      }

      try {
        const response = await ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: `Transform this basic voice description into a more technical and evocative one suitable for a voice design AI. Input: "${description}" Output should be concise (max 20 words).`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });

        res.json({ text: response.text?.trim() || description });
      } catch (error) {
        handleGeminiError(res, error, "Prompt refinement failed.");
      }
    }
  );

  app.post("/api/gemini/sample-text", jsonSmall, async (req: Request, res: Response) => {
    if (!ensureApiKey(res)) return;
    const rawTopic = typeof req.body?.topic === "string" ? req.body.topic.trim() : "";
    if (rawTopic.length > 100) {
      res.status(400).json({ error: "Topic exceeds the 100 character limit." });
      return;
    }
    const topic = rawTopic || "science";

    try {
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Write a single short sentence (max 10 words) for a text-to-speech test about: ${topic}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({
        text:
          response.text?.trim() ||
          "The quick brown fox jumps over the lazy dog.",
      });
    } catch (error) {
      handleGeminiError(res, error, "Sample text generation failed.");
    }
  });

  app.post("/api/gemini/transcribe", jsonTranscribe, async (req: Request, res: Response) => {
    if (!ensureApiKey(res)) return;
    const { mimeType, data } = req.body ?? {};
    if (
      typeof mimeType !== "string" ||
      mimeType.length > 128 ||
      (!mimeType.startsWith("audio/") &&
        !mimeType.startsWith("video/") &&
        mimeType !== "application/octet-stream")
    ) {
      res.status(400).json({ error: "Valid audio MIME type is required." });
      return;
    }
    if (typeof data !== "string" || !data.trim()) {
      res.status(400).json({ error: "Audio data is required." });
      return;
    }
    if (data.length > 26 * 1024 * 1024) {
      res.status(413).json({ error: "Audio file is too large to transcribe (max ~19MB)." });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: "gemini-3.5-transcribe",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data,
              },
            },
            { text: "Transcribe this audio precisely." },
          ],
        },
      });

      if (!response.text) {
        res
          .status(502)
          .json({ error: "Transcription returned an empty result." });
        return;
      }

      res.json({ text: response.text.trim() });
    } catch (error) {
      handleGeminiError(res, error, "Audio transcription failed.");
    }
  });

  app.use("/api", (_req: Request, res: Response) => {
    res.status(404).json({ error: "API route not found." });
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method === "GET") {
        res.sendFile(path.join(distPath, "index.html"));
        return;
      }
      next();
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
