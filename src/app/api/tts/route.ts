import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || "",
});

export async function POST(req: NextRequest) {
  try {
    const { text } = await req.json();

    if (!text || typeof text !== "string") {
      return NextResponse.json(
        { error: "Text is required" },
        { status: 400 }
      );
    }

    // If no API key, signal the frontend to use Web Speech API
    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json({ useBrowserTTS: true });
    }

    const mp3 = await openai.audio.speech.create({
      model: "tts-1",
      voice: "onyx", // Deep, authoritative voice fitting a government assistant
      input: text,
      speed: 1.0,
    });

    const buffer = Buffer.from(await mp3.arrayBuffer());

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": buffer.length.toString(),
      },
    });
  } catch (error: unknown) {
    console.error("TTS API error:", error);
    return NextResponse.json({ useBrowserTTS: true });
  }
}
