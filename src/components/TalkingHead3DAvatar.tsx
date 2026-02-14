"use client";

// ═══════════════════════════════════════════════════════════════════
// TALKINGHEAD 3D AVATAR COMPONENT
// Wraps the met4citizen/TalkingHead library in a React component.
// Loads TalkingHead from CDN using dynamic import with full URLs.
// The import map is injected in layout.tsx before Next.js scripts.
// ═══════════════════════════════════════════════════════════════════

import {
  useEffect,
  useRef,
  useImperativeHandle,
  forwardRef,
  useState,
  useCallback,
} from "react";

export interface TalkingHeadHandle {
  speakAudio: (audio: AudioBuffer, words?: string[], wtimes?: number[], wdurations?: number[]) => void;
  speakText: (text: string) => void;
  stopSpeaking: () => void;
  setMood: (mood: string) => void;
  isSpeaking: () => boolean;
  getInstance: () => unknown;
}

interface TalkingHead3DAvatarProps {
  state?: string;
  onSpeakEnd?: () => void;
  onLoaded?: () => void;
  onProgress?: (pct: number) => void;
}

const AVATAR_URL =
  "https://models.readyplayer.me/64bfa15f0e72c63d7c3934a6.glb?morphTargets=ARKit,Oculus+Visemes,mouthOpen,mouthSmile,eyesClosed,eyesLookUp,eyesLookDown&textureSizeLimit=1024&textureFormat=png";

const TH_CDN_URL =
  "https://cdn.jsdelivr.net/gh/met4citizen/TalkingHead@1.7/modules/talkinghead.mjs";

// ── Loader: import TalkingHead from CDN using the import map ──
// The import map is injected in layout.tsx via a script file that runs
// before Next.js hydration. This ensures bare specifiers like "three"
// resolve correctly.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _thClassPromise: Promise<any> | null = null;

function loadTalkingHeadClass() {
  if (_thClassPromise) return _thClassPromise;

  _thClassPromise = (async () => {
    // Dynamic import from CDN — the import map in the page resolves
    // bare "three" specifiers used internally by TalkingHead.
    // webpackIgnore prevents Next.js bundler from processing this import.
    const mod = await import(
      /* webpackIgnore: true */
      TH_CDN_URL
    );
    return mod.TalkingHead;
  })();

  return _thClassPromise;
}

const TalkingHead3DAvatar = forwardRef<TalkingHeadHandle, TalkingHead3DAvatarProps>(
  function TalkingHead3DAvatar({ state, onSpeakEnd, onLoaded, onProgress }, ref) {
    const containerRef = useRef<HTMLDivElement>(null);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const headRef = useRef<any>(null);
    const loadedRef = useRef(false);
    const [loading, setLoading] = useState(true);
    const [loadProgress, setLoadProgress] = useState(0);
    const [error, setError] = useState<string | null>(null);

    useImperativeHandle(ref, () => ({
      speakAudio: (audio, words, wtimes, wdurations) => {
        if (!headRef.current) return;
        const obj: Record<string, unknown> = { audio };
        if (words) obj.words = words;
        if (wtimes) obj.wtimes = wtimes;
        if (wdurations) obj.wdurations = wdurations;
        headRef.current.speakAudio(obj);
      },
      speakText: (text) => headRef.current?.speakText(text),
      stopSpeaking: () => headRef.current?.stopSpeaking(),
      setMood: (mood) => headRef.current?.setMood(mood),
      isSpeaking: () => headRef.current?.isSpeaking ?? false,
      getInstance: () => headRef.current,
    }));

    // Map app state → avatar mood
    useEffect(() => {
      if (!headRef.current || !loadedRef.current) return;
      const moods: Record<string, string> = {
        listening: "concerned",
        thinking: "worried",
        idle: "neutral",
      };
      if (state && moods[state]) headRef.current.setMood(moods[state]);
    }, [state]);

    // Detect when TalkingHead finishes speaking
    useEffect(() => {
      if (!onSpeakEnd) return;
      let wasSpeaking = false;
      const iv = setInterval(() => {
        if (!headRef.current) return;
        const now = headRef.current.isSpeaking;
        if (wasSpeaking && !now) onSpeakEnd();
        wasSpeaking = now;
      }, 250);
      return () => clearInterval(iv);
    }, [onSpeakEnd]);

    // ── Init ──
    const initTalkingHead = useCallback(async () => {
      if (!containerRef.current || loadedRef.current) return;
      try {
        setLoadProgress(2);
        const TalkingHead = await loadTalkingHeadClass();
        setLoadProgress(15);

        const head = new TalkingHead(containerRef.current, {
          ttsEndpoint: null,
          lipsyncModules: ["en"],
          cameraView: "upper",
          cameraRotateEnable: false,
          cameraPanEnable: false,
          cameraZoomEnable: false,
          avatarMood: "neutral",
          lightAmbientColor: 0x94d8e0,
          lightAmbientIntensity: 2.5,
          lightDirectColor: 0xffffff,
          lightDirectIntensity: 1.5,
          lightDirectPhi: 1,
          lightDirectTheta: 2,
          lightSpotIntensity: 0,
        });
        headRef.current = head;

        setLoadProgress(20);
        await head.showAvatar(
          {
            url: AVATAR_URL,
            body: "F",
            avatarMood: "neutral",
            lipsyncLang: "en",
          },
          (ev: ProgressEvent) => {
            if (ev.lengthComputable) {
              const pct = 20 + Math.round((ev.loaded / ev.total) * 80);
              setLoadProgress(Math.min(100, pct));
              onProgress?.(Math.min(100, pct));
            }
          }
        );

        loadedRef.current = true;
        setLoading(false);
        setLoadProgress(100);
        onLoaded?.();

        const onVis = () => {
          if (document.visibilityState === "visible") head.start();
          else head.stop();
        };
        document.addEventListener("visibilitychange", onVis);
        return () => document.removeEventListener("visibilitychange", onVis);
      } catch (err) {
        console.error("TalkingHead init error:", err);
        setError(err instanceof Error ? err.message : "Failed to load 3D avatar");
        setLoading(false);
      }
    }, [onLoaded, onProgress]);

    useEffect(() => {
      initTalkingHead();
    }, [initTalkingHead]);

    return (
      <div className="talkinghead-container">
        <div
          ref={containerRef}
          className="talkinghead-canvas"
          style={{
            width: "100%",
            height: "100%",
            opacity: loading ? 0 : 1,
            transition: "opacity 0.8s ease",
          }}
        />

        {loading && !error && (
          <div className="talkinghead-loading">
            <div className="talkinghead-spinner" />
            <p>Loading Avatar… {loadProgress}%</p>
          </div>
        )}

        {error && (
          <div className="talkinghead-error">
            <p>⚠ {error}</p>
            <button
              onClick={() => {
                setError(null);
                setLoading(true);
                loadedRef.current = false;
                _thClassPromise = null;
                initTalkingHead();
              }}
            >
              Retry
            </button>
          </div>
        )}

        <div className="talkinghead-holo-overlay" />
      </div>
    );
  }
);

export default TalkingHead3DAvatar;
