"use client";

import { useEffect, useRef, useState, useCallback } from "react";

type DIDConnectionState =
  | "new"
  | "connecting"
  | "connected"
  | "disconnected"
  | "disconnecting"
  | "closed"
  | "fail"
  | "completed";

type DIDAgentActivity = "IDLE" | "TALKING" | "LOADING" | "BUFFERING";

interface DIDAgentsAPI {
  functions: {
    speak: (opts: { type: "text" | "audio"; input: string }) => Promise<void>;
    toggleMicState: (mute?: boolean) => void;
    toggleSpeakerState: (mute?: boolean) => void;
    interrupt: (source: "click" | "audio" | "text") => void;
    requestFullscreen: (enter?: boolean) => void;
  };
  events: {
    on: (
      event: string,
      cb: (data: { state?: string; error?: unknown }) => void
    ) => () => void;
  };
  configure: (opts: Record<string, unknown>) => void;
  showLoader: (text: string, style: "blurred" | "opaque") => void;
  hideLoader: () => void;
}

declare global {
  interface Window {
    DID_AGENTS_API?: DIDAgentsAPI;
  }
}

interface UseDIDAgentOptions {
  agentId: string;
  clientKey: string;
  targetElementId: string;
}

export function useDIDAgent({ agentId, clientKey, targetElementId }: UseDIDAgentOptions) {
  const [connectionState, setConnectionState] = useState<DIDConnectionState>("new");
  const [agentActivity, setAgentActivity] = useState<DIDAgentActivity>("IDLE");
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const apiRef = useRef<DIDAgentsAPI | null>(null);
  const cleanupRef = useRef<(() => void)[]>([]);
  const scriptAddedRef = useRef(false);

  // Load the D-ID embed script
  useEffect(() => {
    if (!agentId || !clientKey || scriptAddedRef.current) return;
    scriptAddedRef.current = true;

    // Remove any existing D-ID script
    const existing = document.querySelector('script[src*="agent.d-id.com"]');
    if (existing) existing.remove();

    const script = document.createElement("script");
    script.type = "module";
    script.src = "https://agent.d-id.com/v2/index.js";
    script.setAttribute("data-mode", "full");
    script.setAttribute("data-target-id", targetElementId);
    script.setAttribute("data-client-key", clientKey);
    script.setAttribute("data-agent-id", agentId);
    script.setAttribute("data-name", "did-agent");
    script.setAttribute("data-auto-connect", "true");
    script.setAttribute("data-monitor", "true");
    script.setAttribute("data-position", "right");

    document.body.appendChild(script);

    return () => {
      cleanupRef.current.forEach((fn) => fn());
      cleanupRef.current = [];
    };
  }, [agentId, clientKey, targetElementId]);

  // Poll for API readiness and set up events
  useEffect(() => {
    if (!agentId || !clientKey) return;

    const interval = setInterval(() => {
      if (window.DID_AGENTS_API) {
        clearInterval(interval);
        const api = window.DID_AGENTS_API;
        apiRef.current = api;
        setIsReady(true);

        // Subscribe to events
        const unsubs: (() => void)[] = [];

        unsubs.push(
          api.events.on("connection", ({ state }) => {
            if (state) setConnectionState(state as DIDConnectionState);
          })
        );

        unsubs.push(
          api.events.on("agentActivity", ({ state }) => {
            if (state) setAgentActivity(state as DIDAgentActivity);
          })
        );

        unsubs.push(
          api.events.on("error", ({ error: err }) => {
            console.error("D-ID Agent error:", err);
            setError(String(err));
          })
        );

        cleanupRef.current = unsubs;
      }
    }, 200);

    return () => clearInterval(interval);
  }, [agentId, clientKey]);

  const speak = useCallback(
    async (text: string) => {
      if (apiRef.current) {
        try {
          await apiRef.current.functions.speak({ type: "text", input: text });
        } catch (err) {
          console.error("D-ID speak error:", err);
        }
      }
    },
    []
  );

  const interrupt = useCallback(() => {
    if (apiRef.current) {
      apiRef.current.functions.interrupt("click");
    }
  }, []);

  const toggleMic = useCallback((mute?: boolean) => {
    if (apiRef.current) {
      apiRef.current.functions.toggleMicState(mute);
    }
  }, []);

  return {
    isReady,
    connectionState,
    agentActivity,
    error,
    speak,
    interrupt,
    toggleMic,
    isTalking: agentActivity === "TALKING",
    isConnected: connectionState === "connected",
    isLoading: agentActivity === "LOADING" || agentActivity === "BUFFERING",
  };
}
