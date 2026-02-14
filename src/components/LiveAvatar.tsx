"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import {
  LiveAvatarSession,
  SessionState,
  SessionEvent,
  AgentEventsEnum,
} from "@heygen/liveavatar-web-sdk";

export interface AvatarMessage {
  sender: "user" | "avatar";
  text: string;
  timestamp: number;
}

interface MeetingData {
  title: string;
  date: string;
  time: string;
  attendees: string[];
  location?: string;
}

interface LiveAvatarProps {
  onUserTranscript?: (text: string) => void;
  onAvatarTranscript?: (text: string) => void;
  onStatusChange?: (status: string) => void;
  onMessage?: (msg: AvatarMessage) => void;
  onMeetingData?: (data: MeetingData) => void;
}

export default function LiveAvatar({
  onUserTranscript,
  onAvatarTranscript,
  onStatusChange,
  onMessage,
  onMeetingData,
}: LiveAvatarProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const sessionRef = useRef<LiveAvatarSession | null>(null);
  const [status, setStatus] = useState<string>("idle");
  const [error, setError] = useState<string>("");
  const [isAvatarTalking, setIsAvatarTalking] = useState(false);
  const keepAliveRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const updateStatus = useCallback(
    (s: string) => {
      setStatus(s);
      onStatusChange?.(s);
    },
    [onStatusChange]
  );

  // Fetch session token from our backend
  const getSessionToken = useCallback(async (): Promise<string> => {
    const res = await fetch("/api/liveavatar/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Failed to get session token");
    }
    const data = await res.json();
    return data.session_token;
  }, []);

  // Send user text to OpenAI and get avatar to speak the response
  const handleUserMessage = useCallback(
    async (userText: string) => {
      if (!userText.trim()) return;

      onMessage?.({
        sender: "user",
        text: userText,
        timestamp: Date.now(),
      });

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: userText }),
        });

        if (!res.ok) throw new Error("Chat API failed");
        const data = await res.json();
        const reply = data.reply;

        if (reply && sessionRef.current) {
          // repeat() = avatar.speak_text — makes avatar say this text directly
          sessionRef.current.repeat(reply);

          onAvatarTranscript?.(reply);
          onMessage?.({
            sender: "avatar",
            text: reply,
            timestamp: Date.now(),
          });
        }

        // If the API returned structured meeting data, bubble it up
        if (data.meetingData) {
          onMeetingData?.(data.meetingData);
        }
      } catch (err) {
        console.error("[LiveAvatar] OpenAI chat error:", err);
      }
    },
    [onAvatarTranscript, onMessage, onMeetingData]
  );

  // Initialize and start the session
  const startSession = useCallback(async () => {
    if (sessionRef.current) return;

    try {
      updateStatus("connecting");
      setError("");

      const token = await getSessionToken();

      const session = new LiveAvatarSession(token, {
        voiceChat: true,
      });

      // --- Session lifecycle events ---
      session.on(SessionEvent.SESSION_STATE_CHANGED, (state: SessionState) => {
        console.log("[LiveAvatar] State:", state);
        switch (state) {
          case SessionState.CONNECTING:
            updateStatus("connecting");
            break;
          case SessionState.CONNECTED:
            updateStatus("connected");
            break;
          case SessionState.DISCONNECTING:
            updateStatus("disconnecting");
            break;
          case SessionState.DISCONNECTED:
            updateStatus("disconnected");
            break;
        }
      });

      session.on(SessionEvent.SESSION_STREAM_READY, () => {
        console.log("[LiveAvatar] Stream ready");
        updateStatus("live");
        if (videoRef.current) {
          session.attach(videoRef.current);
        }
      });

      session.on(SessionEvent.SESSION_DISCONNECTED, (reason) => {
        console.log("[LiveAvatar] Disconnected:", reason);
        updateStatus("disconnected");
        sessionRef.current = null;
      });

      // --- Agent events (transcriptions, speaking) ---
      session.on(AgentEventsEnum.USER_TRANSCRIPTION, (event) => {
        const text = (event as { text?: string }).text;
        if (text) {
          console.log("[LiveAvatar] User said:", text);
          onUserTranscript?.(text);
          // Send user speech to OpenAI and have avatar speak the response
          handleUserMessage(text);
        }
      });

      session.on(AgentEventsEnum.AVATAR_TRANSCRIPTION, (event) => {
        const text = (event as { text?: string }).text;
        if (text) {
          console.log("[LiveAvatar] Avatar said:", text);
          onAvatarTranscript?.(text);
        }
      });

      session.on(AgentEventsEnum.USER_SPEAK_STARTED, () => {
        console.log("[LiveAvatar] User speaking...");
      });

      session.on(AgentEventsEnum.USER_SPEAK_ENDED, () => {
        console.log("[LiveAvatar] User stopped speaking");
      });

      session.on(AgentEventsEnum.AVATAR_SPEAK_STARTED, () => {
        setIsAvatarTalking(true);
      });

      session.on(AgentEventsEnum.AVATAR_SPEAK_ENDED, () => {
        setIsAvatarTalking(false);
      });

      // Start the session
      sessionRef.current = session;
      await session.start();

      // Keep alive every 3 minutes
      keepAliveRef.current = setInterval(
        async () => {
          try {
            await session.keepAlive();
          } catch (e) {
            console.warn("[LiveAvatar] Keep alive failed:", e);
          }
        },
        3 * 60 * 1000
      );
    } catch (err: unknown) {
      console.error("[LiveAvatar] Start failed:", err);
      const msg = err instanceof Error ? err.message : "Failed to start avatar";
      setError(msg);
      updateStatus("error");
      sessionRef.current = null;
    }
  }, [
    getSessionToken,
    updateStatus,
    handleUserMessage,
    onUserTranscript,
    onAvatarTranscript,
  ]);

  // Stop session
  const stopSession = useCallback(async () => {
    if (keepAliveRef.current) {
      clearInterval(keepAliveRef.current);
      keepAliveRef.current = null;
    }
    if (sessionRef.current) {
      try {
        await sessionRef.current.stop();
      } catch (e) {
        console.warn("[LiveAvatar] Stop error:", e);
      }
      sessionRef.current = null;
    }
    updateStatus("idle");
  }, [updateStatus]);

  // Auto-start on mount
  useEffect(() => {
    startSession();
    return () => {
      if (keepAliveRef.current) clearInterval(keepAliveRef.current);
      if (sessionRef.current) {
        sessionRef.current.stop().catch(() => {});
        sessionRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="liveavatar-container">
      {/* Video element for the avatar stream */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className="liveavatar-video"
      />

      {/* Status overlay */}
      {status !== "live" && (
        <div className="liveavatar-loading">
          {status === "idle" && (
            <>
              <div className="liveavatar-spinner" />
              <p>Initializing avatar…</p>
            </>
          )}
          {(status === "connecting" || status === "connected") && (
            <>
              <div className="liveavatar-spinner" />
              <p>Connecting to avatar…</p>
            </>
          )}
          {status === "disconnecting" && (
            <>
              <div className="liveavatar-spinner" />
              <p>Ending session…</p>
            </>
          )}
          {status === "disconnected" && (
            <>
              <p>Session ended</p>
              <button className="liveavatar-start-btn" onClick={startSession}>
                Reconnect
              </button>
            </>
          )}
          {status === "error" && (
            <>
              <p className="liveavatar-error">{error}</p>
              <button className="liveavatar-start-btn" onClick={startSession}>
                Retry
              </button>
            </>
          )}
        </div>
      )}

      {/* Live controls */}
      {status === "live" && (
        <div className="liveavatar-controls">
          {isAvatarTalking && (
            <span className="liveavatar-speaking-badge">Speaking</span>
          )}
          <button
            className="liveavatar-stop-btn"
            onClick={stopSession}
            title="End session"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <rect x="4" y="4" width="16" height="16" rx="2" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
