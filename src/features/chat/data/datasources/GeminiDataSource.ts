import { GoogleGenerativeAI, HarmBlockThreshold, HarmCategory } from '@google/generative-ai';
import { File } from 'expo-file-system';
import { Message } from '../../domain/entities/Message';

const TRANSCRIPTION_PROMPT =
  'Transcribe el audio en español. Devuelve solo el texto transcrito, sin comillas ni explicaciones.';

export class GeminiDataSource {
  private genAI: GoogleGenerativeAI;

  constructor() {
    const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY!;
    this.genAI = new GoogleGenerativeAI(apiKey);
  }

  async generateResponse(
    userMessage: string,
    history: Message[]
  ): Promise<string> {
    const model = this.genAI.getGenerativeModel({
      model: 'gemini-3-flash-preview',
      safetySettings: [{
        category: HarmCategory.HARM_CATEGORY_HARASSMENT,
        threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
      }],
    });

    // Convertir nuestras entidades al formato que Gemini entiende
    const geminiHistory = history.map(msg => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.content }],
    }));

    const chat = model.startChat({
      history: geminiHistory,
      generationConfig: { maxOutputTokens: 1000 },
    });

    const result = await chat.sendMessage(userMessage);
    return result.response.text();
  }

  async transcribeAudio(audioUri: string): Promise<string> {
    const model = this.genAI.getGenerativeModel({
      model: 'gemini-3-flash-preview',
    });

    const base64Audio = await new File(audioUri).base64();
    const mimeType = audioUri.toLowerCase().endsWith('.webm')
      ? 'audio/webm'
      : 'audio/mp4';

    const result = await model.generateContent([
      { text: TRANSCRIPTION_PROMPT },
      {
        inlineData: {
          data: base64Audio,
          mimeType,
        },
      },
    ]);

    return result.response.text().trim();
  }
}
