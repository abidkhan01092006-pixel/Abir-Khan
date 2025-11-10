
import { GoogleGenAI, GenerateContentResponse, Modality } from "@google/genai";
import { GroundingSource } from '../types';

if (!process.env.API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

interface GeminiResponse {
  text: string;
  sources: GroundingSource[];
}

// Unified chat function
export async function runChatQuery(
  prompt: string,
  systemInstruction: string,
  model: string,
  tools?: any[],
  thinkingBudget?: number
): Promise<GeminiResponse> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  try {
    const config: any = { systemInstruction };
    if (tools) {
      config.tools = tools;
    }
    if (thinkingBudget) {
      config.thinkingConfig = { thinkingBudget };
    }

    const response: GenerateContentResponse = await ai.models.generateContent({
      model: model,
      contents: prompt,
      config: config,
    });

    const text = response.text;
    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];

    const sources: GroundingSource[] = groundingChunks
      .filter(chunk => chunk.web && chunk.web.uri && chunk.web.title)
      .map(chunk => ({
        uri: chunk.web.uri,
        title: chunk.web.title,
      }));

    return { text, sources };
  } catch (error) {
    console.error("Error calling Gemini API:", error);
    if (error instanceof Error) {
        return { text: `An error occurred: ${error.message}. Please try again.`, sources: [] };
    }
    return { text: "An unknown error occurred. Please try again.", sources: [] };
  }
}

// Image Generation
export async function generateImage(prompt: string, aspectRatio: string): Promise<string> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateImages({
        model: 'imagen-4.0-generate-001',
        prompt: prompt,
        config: {
          numberOfImages: 1,
          outputMimeType: 'image/jpeg',
          aspectRatio: aspectRatio as "1:1" | "3:4" | "4:3" | "9:16" | "16:9",
        },
    });
    return response.generatedImages[0].image.imageBytes;
}

// Image Analysis
export async function analyzeImage(prompt: string, imageBase64: string, mimeType: string): Promise<string> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const imagePart = {
        inlineData: { data: imageBase64, mimeType },
    };
    const textPart = { text: prompt };
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: { parts: [imagePart, textPart] },
    });
    return response.text;
}

// Image Editing
export async function editImage(prompt: string, imageBase64: string, mimeType: string): Promise<string> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const imagePart = {
        inlineData: { data: imageBase64, mimeType },
    };
    const textPart = { text: prompt };
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts: [imagePart, textPart] },
        config: {
            responseModalities: [Modality.IMAGE],
        },
    });
    for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
            return part.inlineData.data;
        }
    }
    throw new Error("No image was generated.");
}

// Video Generation
export async function generateVideo(prompt: string, aspectRatio: "16:9" | "9:16", image?: { imageBytes: string, mimeType: string }): Promise<any> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        prompt,
        ...(image && {image}),
        config: {
            numberOfVideos: 1,
            resolution: '720p',
            aspectRatio,
        }
    });
    return operation;
}

export async function getVideosOperationStatus(operation: any): Promise<any> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    return await ai.operations.getVideosOperation({ operation: operation });
}