"use client";

import { useState, useCallback, useRef } from "react";

export function useTextToSpeech() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  // Amplitude for avatar animation (0-1)
  const [amplitude, setAmplitude] = useState(0);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number>(0);

  const monitorAmplitude = useCallback(
    (analyser: AnalyserNode) => {
      const data = new Uint8Array(analyser.fftSize);
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        setAmplitude(Math.min(rms * 3, 1));
        animFrameRef.current = requestAnimationFrame(tick);
      };
      tick();
    },
    []
  );

  const speak = useCallback(
    async (text: string) => {
      // Stop any current speech
      stop();

      setIsSpeaking(true);

      try {
        // Try server TTS first
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        });

        const contentType = res.headers.get("content-type") || "";

        if (contentType.includes("audio/mpeg")) {
          // OpenAI TTS — play the audio blob
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          audioRef.current = audio;

          // Web Audio API for amplitude
          const ctx = new AudioContext();
          const source = ctx.createMediaElementSource(audio);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          analyser.connect(ctx.destination);
          analyserRef.current = analyser;

          audio.onplay = () => monitorAmplitude(analyser);
          audio.onended = () => {
            setIsSpeaking(false);
            setAmplitude(0);
            cancelAnimationFrame(animFrameRef.current);
            URL.revokeObjectURL(url);
            ctx.close();
          };

          await audio.play();
          return;
        }
      } catch {
        // Fall through to browser TTS
      }

      // Fallback: Browser Web Speech API
      if ("speechSynthesis" in window) {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 0.95;
        utterance.pitch = 0.9;
        utterance.lang = "en-US";
        utteranceRef.current = utterance;

        // Simple amplitude simulation for browser TTS
        let simInterval: ReturnType<typeof setInterval>;
        utterance.onstart = () => {
          simInterval = setInterval(() => {
            setAmplitude(0.3 + Math.random() * 0.5);
          }, 100);
        };
        utterance.onend = () => {
          clearInterval(simInterval);
          setIsSpeaking(false);
          setAmplitude(0);
        };
        utterance.onerror = () => {
          clearInterval(simInterval);
          setIsSpeaking(false);
          setAmplitude(0);
        };

        window.speechSynthesis.speak(utterance);
      } else {
        setIsSpeaking(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [monitorAmplitude]
  );

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    cancelAnimationFrame(animFrameRef.current);
    setIsSpeaking(false);
    setAmplitude(0);
  }, []);

  return { isSpeaking, amplitude, speak, stop };
}
