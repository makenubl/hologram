"use client";

// ═══════════════════════════════════════════════════════════════════
// VISEME-SYNCED TTS HOOK
// Replaces old useTextToSpeech — adds viseme frame generation
// and elapsed-time tracking for lip-sync with the avatar
// ═══════════════════════════════════════════════════════════════════

import { useState, useRef, useCallback } from "react";
import { textToVisemes, VisemeFrame } from "@/lib/visemeEngine";

export interface VisemeTTSState {
  isSpeaking: boolean;
  amplitude: number;
  visemeFrames: VisemeFrame[];
  speakingElapsed: number;
  speak: (text: string) => Promise<void>;
  stop: () => void;
}

export function useVisemeTTS(): VisemeTTSState {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [amplitude, setAmplitude] = useState(0);
  const [visemeFrames, setVisemeFrames] = useState<VisemeFrame[]>([]);
  const [speakingElapsed, setSpeakingElapsed] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number>(0);
  const startTimeRef = useRef(0);
  const synthUtterRef = useRef<SpeechSynthesisUtterance | null>(null);
  const isCancelledRef = useRef(false);

  // Track elapsed time + amplitude during speech
  const startTracking = useCallback((duration?: number) => {
    startTimeRef.current = performance.now();

    const tick = () => {
      if (isCancelledRef.current) return;
      const elapsed = (performance.now() - startTimeRef.current) / 1000;
      setSpeakingElapsed(elapsed);

      // Read amplitude from analyser if available
      if (analyserRef.current) {
        const data = new Uint8Array(analyserRef.current.fftSize);
        analyserRef.current.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        setAmplitude(Math.min(rms * 3, 1));
      }

      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const stopTracking = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    setAmplitude(0);
    setSpeakingElapsed(0);
  }, []);

  // ─── Stop everything ───
  const stop = useCallback(() => {
    isCancelledRef.current = true;
    stopTracking();

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    if (synthUtterRef.current) {
      window.speechSynthesis?.cancel();
      synthUtterRef.current = null;
    }

    setIsSpeaking(false);
    setVisemeFrames([]);
  }, [stopTracking]);

  // ─── Speak text ───
  const speak = useCallback(
    async (text: string) => {
      stop(); // stop any previous
      isCancelledRef.current = false;

      // Generate viseme frames from text
      const frames = textToVisemes(text);
      setVisemeFrames(frames);
      setIsSpeaking(true);

      // Try server TTS first (OpenAI)
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        });

        if (isCancelledRef.current) return;

        if (res.ok) {
          const contentType = res.headers.get("content-type") || "";
          if (contentType.includes("audio")) {
            // Got audio from server
            const blob = await res.blob();
            if (isCancelledRef.current) return;

            const url = URL.createObjectURL(blob);
            const audio = new Audio(url);
            audioRef.current = audio;

            // Set up Web Audio analyser for amplitude
            try {
              if (!audioCtxRef.current) {
                audioCtxRef.current = new AudioContext();
              }
              const ctx = audioCtxRef.current;
              const source = ctx.createMediaElementSource(audio);
              const analyser = ctx.createAnalyser();
              analyser.fftSize = 256;
              analyserRef.current = analyser;
              source.connect(analyser);
              analyser.connect(ctx.destination);
            } catch {
              // Web Audio failed — amplitude won't work but visemes still will
              analyserRef.current = null;
            }

            return new Promise<void>((resolve) => {
              audio.onplay = () => startTracking();
              audio.onended = () => {
                if (!isCancelledRef.current) {
                  setIsSpeaking(false);
                  stopTracking();
                }
                URL.revokeObjectURL(url);
                resolve();
              };
              audio.onerror = () => {
                // Fallback to browser TTS
                playBrowserTTS(text, frames);
                resolve();
              };
              audio.play().catch(() => {
                playBrowserTTS(text, frames);
                resolve();
              });
            });
          } else {
            // Server signalled browser TTS
            playBrowserTTS(text, frames);
            return;
          }
        }
      } catch {
        // Network error — fall through to browser TTS
      }

      if (!isCancelledRef.current) {
        playBrowserTTS(text, frames);
      }
    },
    [stop, startTracking, stopTracking]
  );

  // ─── Browser TTS fallback ───
  const playBrowserTTS = useCallback(
    (text: string, frames: VisemeFrame[]) => {
      if (!("speechSynthesis" in window)) {
        setIsSpeaking(false);
        return;
      }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1;
      utterance.pitch = 0.9;
      synthUtterRef.current = utterance;
      setVisemeFrames(frames);

      // Simple amplitude simulation for browser TTS
      let simRaf = 0;

      utterance.onstart = () => {
        startTimeRef.current = performance.now();
        const simTick = () => {
          if (isCancelledRef.current) return;
          const el = (performance.now() - startTimeRef.current) / 1000;
          setSpeakingElapsed(el);
          // Simulate amplitude from viseme openness
          const elMs = el * 1000; // convert to ms to match frame.time
          const frame = frames.find(
            (f) => elMs >= f.time && elMs < f.time + f.duration
          );
          const simAmp = frame ? frame.shape.openness * 0.7 + Math.random() * 0.1 : 0.05;
          setAmplitude(simAmp);
          simRaf = requestAnimationFrame(simTick);
        };
        simRaf = requestAnimationFrame(simTick);
      };

      utterance.onend = () => {
        cancelAnimationFrame(simRaf);
        if (!isCancelledRef.current) {
          setIsSpeaking(false);
          setAmplitude(0);
          setSpeakingElapsed(0);
          setVisemeFrames([]);
        }
      };

      speechSynthesis.speak(utterance);
    },
    []
  );

  return {
    isSpeaking,
    amplitude,
    visemeFrames,
    speakingElapsed,
    speak,
    stop,
  };
}
