import { Client } from "@gradio/client";

export class GradioService {
  private static client: any = null;
  private static currentUrl: string | null = null;

  /**
   * Establishes a connection to the Gradio API at the given URL.
   * Will reuse the connection if the URL is the same.
   * @param url The full URL of the Gradio application.
   */
  static async connect(url: string): Promise<void> {
    if (this.client && this.currentUrl === url) {
      // Already connected to the correct URL
      return;
    }
    
    try {
      // Attempt to connect to the new URL
      this.client = await Client.connect(url);
      this.currentUrl = url;
    } catch (error) {
        this.client = null;
        this.currentUrl = null;
        throw new Error(`Failed to connect to Gradio: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Retrieves the active client instance, throwing an error if not connected.
   */
  private static async getClient() {
    if (!this.client) {
      throw new Error("Gradio client is not connected. Please set a valid API URL and connect.");
    }
    return this.client;
  }
  
  // Helper to extract URL from various Gradio response formats
  private static extractUrl(result: any): string {
    // Format 1: { data: [{ url: "..." }] }
    if (result?.data?.[0]?.url) {
      return result.data[0].url;
    }
    
    // Format 2: { data: ["url_string"] }
    if (result?.data?.[0] && typeof result.data[0] === 'string') {
      return result.data[0];
    }
    
    // Format 3: { data: { url: "..." } }
    if (result?.data?.url) {
      return result.data.url;
    }
    
    console.error("Unexpected Gradio response format:", result);
    throw new Error("Could not extract audio URL from response");
  }


  static async cloneVoice(
    text: string,
    audioFile: File | Blob,
    transcript: string,
    useFastMode: boolean = true
  ): Promise<string> {
    const client = await this.getClient();
    try {
        const result = await client.predict("/voice_clone", {
        text,
        reference_audio: audioFile,
        ref_transcript: transcript,
        use_fast_mode: useFastMode,
        });
        return this.extractUrl(result);
    } catch (error) {
        throw new Error(`Voice cloning failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  static async customVoice(
    text: string,
    voiceName: string,
    instruction: string
  ): Promise<string> {
    const client = await this.getClient();
    try {
        const result = await client.predict("/custom_voice", {
        text,
        voice_name: voiceName,
        instruction,
        });
        return this.extractUrl(result);
    } catch (error) {
        throw new Error(`Custom voice generation failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  static async designVoice(
    text: string,
    voiceDescription: string
  ): Promise<string> {
    const client = await this.getClient();
    try {
        const result = await client.predict("/voice_design", {
        text,
        voice_description: voiceDescription,
        });
        return this.extractUrl(result);
    } catch (error) {
        throw new Error(`Voice design failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  static async generateVoicePreview(voiceDescription: string, text: string): Promise<string> {
    const client = await this.getClient();
    const previewText = text.trim() ? text.trim().substring(0, 250) : "Hello, this is a voice preview sample.";
    
    try {
      const result = await client.predict("/voice_design", {
        text: previewText,
        voice_description: voiceDescription,
      });
      
      return this.extractUrl(result);
    } catch (error) {
      throw new Error(`Preview generation failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  static async generatePresetVoicePreview(voiceName: string, text: string): Promise<string> {
    const client = await this.getClient();
    const previewText = text.trim() ? text.trim().substring(0, 250) : "Hello, this is a voice preview sample.";
    
    try {
      const result = await client.predict("/custom_voice", {
        text: previewText,
        voice_name: voiceName,
        instruction: "", // Raw preview without style instructions
      });
      
      return this.extractUrl(result);
    } catch (error) {
      throw new Error(`Preview generation failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}