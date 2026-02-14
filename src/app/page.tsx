"use client";

import { useState, useCallback, useEffect } from "react";
import dynamic from "next/dynamic";
import type { AvatarMessage } from "@/components/LiveAvatar";
import type { MeetingData } from "@/components/MeetingCreator";

const LiveAvatar = dynamic(() => import("@/components/LiveAvatar"), {
  ssr: false,
});
const MeetingCreator = dynamic(() => import("@/components/MeetingCreator"), {
  ssr: false,
});

function LiveClock() {
  const [time, setTime] = useState("");
  const [date, setDate] = useState("");
  useEffect(() => {
    const update = () => {
      const now = new Date();
      setTime(now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
      setDate(now.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }));
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="live-clock">
      <span className="clock-time">{time}</span>
      <span className="clock-date">{date}</span>
    </div>
  );
}

const mockTasks = [
  { id: 1, title: "Review PVARA annual report", due: "Feb 15", done: false },
  { id: 2, title: "Schedule meeting with AI team", due: "Feb 16", done: false },
  { id: 3, title: "Approve budget allocation Q1", due: "Feb 18", done: true },
  { id: 4, title: "Finalize partnership MOU", due: "Feb 20", done: false },
];

const initialMeetings = [
  { id: 1, title: "Board Meeting", time: "Today, 3:00 PM", urgent: true },
  { id: 2, title: "Press Conference", time: "Feb 14, 11:00 AM", urgent: false },
  { id: 3, title: "AI Strategy Review", time: "Feb 17, 2:00 PM", urgent: false },
];

export default function Home() {
  const [fileLines, setFileLines] = useState<string[]>([
    "// meeting_notes.txt",
    "// Chairman PVARA — Session Notes",
    "// ─────────────────────────────────",
    "",
    "Waiting for avatar session…",
  ]);
  const [actionItems, setActionItems] = useState<string[]>([]);
  const [ccText, setCcText] = useState("Listening…");
  const [avatarStatus, setAvatarStatus] = useState("idle");
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState<AvatarMessage[]>([]);
  const [meetings, setMeetings] = useState(initialMeetings);
  const [activeMeeting, setActiveMeeting] = useState<MeetingData | null>(null);
  const [nextMeetingId, setNextMeetingId] = useState(4);

  // Called when user speech is transcribed by LiveAvatar
  const handleUserTranscript = useCallback((text: string) => {
    setCcText(text);
    setFileLines((prev) => {
      const header = prev.slice(0, 4);
      const existing = prev.slice(4).filter((l) => l !== "Waiting for avatar session…");
      return [...header, ...existing, `[You] ${text}`];
    });
  }, []);

  // Called when avatar speaks (from OpenAI response)
  const handleAvatarTranscript = useCallback((text: string) => {
    setCcText(text);
    setFileLines((prev) => {
      const header = prev.slice(0, 4);
      const existing = prev.slice(4).filter((l) => l !== "Waiting for avatar session…");
      return [...header, ...existing, `[AI] ${text}`];
    });

    // Extract action items from avatar response
    const items = text
      .split(/\. |! |\? /)
      .filter((s) =>
        /\b(will|need to|should|must|assign|send|schedule|review|visit|contact|call|apply)\b/i.test(s)
      )
      .map((s) => s.trim())
      .filter(Boolean);
    if (items.length > 0) {
      setActionItems((prev) => [...prev, ...items]);
    }
  }, []);

  // Trigger visual meeting creation
  const triggerMeetingCreation = useCallback((data: MeetingData) => {
    setActiveMeeting(data);
  }, []);

  // When MeetingCreator finishes, add the meeting to the list
  const handleMeetingComplete = useCallback(
    (data: MeetingData) => {
      setMeetings((prev) => [
        { id: nextMeetingId, title: data.title, time: `${data.date}, ${data.time}`, urgent: true },
        ...prev,
      ]);
      setNextMeetingId((id) => id + 1);
      setActionItems((prev) => [...prev, `Meeting "${data.title}" scheduled for ${data.date} at ${data.time}`]);
    },
    [nextMeetingId]
  );

  // Message tracking
  const handleMessage = useCallback((msg: AvatarMessage) => {
    setMessages((prev) => [...prev, msg]);
  }, []);

  // Chat always works — not gated behind avatar connection
  const handleChatSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!chatInput.trim()) return;
      const text = chatInput.trim();
      setChatInput("");
      handleUserTranscript(text);

      fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.reply) handleAvatarTranscript(data.reply);
          if (data.meetingData) triggerMeetingCreation(data.meetingData);
        })
        .catch(console.error);
    },
    [chatInput, handleUserTranscript, handleAvatarTranscript, triggerMeetingCreation]
  );

  return (
    <div className="app-container">
      {/* Header */}
      <header className="top-bar">
        <div className="top-bar-brand">
          <div className="brand-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="12 2 2 7 12 12 22 7 12 2" />
              <polyline points="2 17 12 22 22 17" />
              <polyline points="2 12 12 17 22 12" />
            </svg>
          </div>
          <div className="brand-text">
            <span className="top-bar-title">PVARA</span>
            <span className="top-bar-subtitle">AI Command Center</span>
          </div>
        </div>
        <div className="top-bar-center">
          <div className={`status-pill ${avatarStatus === "live" ? "status-live" : avatarStatus === "connecting" || avatarStatus === "connected" ? "status-connecting" : avatarStatus === "error" ? "status-error" : ""}`}>
            <span className="status-pill-dot" />
            <span>{avatarStatus === "live" ? "LIVE" : avatarStatus === "connecting" || avatarStatus === "connected" ? "CONNECTING" : avatarStatus === "error" ? "ERROR" : "STANDBY"}</span>
          </div>
        </div>
        <div className="top-bar-right">
          <LiveClock />
        </div>
      </header>

      {/* Main 3-column area */}
      <main className="main-grid">
        {/* ── LEFT PANEL: File / Transcript ── */}
        <aside className="panel panel-left">
          <div className="panel-header">
            <div className="panel-icon blue">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
            </div>
            <span>Live Transcript</span>
          </div>
          <div className="file-editor">
            {fileLines.map((line, i) => (
              <div key={i} className="file-line">
                <span className="line-num">{i + 1}</span>
                <span className={
                  line.startsWith("//") ? "line-comment" :
                  line.startsWith("[You]") ? "line-text-user" :
                  line.startsWith("[AI]") ? "line-text-ai" :
                  "line-text"
                }>{line}</span>
              </div>
            ))}
          </div>
        </aside>

        {/* ── CENTER: Avatar + CC ── */}
        <section className="center-col">
          <div className="avatar-wrapper">
            <LiveAvatar
              onUserTranscript={handleUserTranscript}
              onAvatarTranscript={handleAvatarTranscript}
              onStatusChange={setAvatarStatus}
              onMessage={handleMessage}
              onMeetingData={triggerMeetingCreation}
            />
          </div>

          {/* Bottom: CC + Chat */}
          <div className="center-bottom">
            <div className="cc-bar">
              <span className="cc-badge">CC</span>
              <span className="cc-text">{ccText}</span>
            </div>
            <form className="chat-form" onSubmit={handleChatSubmit}>
              <input
                type="text"
                className="chat-input"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder='Type a message or say &quot;set a meeting&quot;…'
              />
              <button
                type="submit"
                className="chat-send-btn"
                disabled={!chatInput.trim()}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              </button>
            </form>
          </div>
        </section>

        {/* ── RIGHT PANEL: Tasks / Meetings / Actions ── */}
        <aside className="panel panel-right">
          {/* Tasks */}
          <div className="panel-section">
            <div className="panel-header">
              <div className="panel-icon green">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
              </div>
              <span>Tasks</span>
              <span className="badge">{mockTasks.filter((t) => !t.done).length}</span>
            </div>
            <ul className="task-list">
              {mockTasks.map((task) => (
                <li key={task.id} className={`task-item ${task.done ? "done" : ""}`}>
                  <span className={`task-check ${task.done ? "checked" : ""}`} />
                  <div className="task-body">
                    <span className="task-title">{task.title}</span>
                    <span className="task-due">Due {task.due}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Meetings */}
          <div className="panel-section">
            <div className="panel-header">
              <div className="panel-icon purple">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              </div>
              <span>Meetings</span>
              <span className="badge">{meetings.length}</span>
            </div>
            <ul className="meeting-list">
              {meetings.map((m) => (
                <li key={m.id} className={`meeting-item ${m.id >= 4 ? "meeting-new" : ""}`}>
                  {m.urgent && <span className="urgent-dot" />}
                  <div className="meeting-body">
                    <span className="meeting-title">{m.title}</span>
                    <span className="meeting-time">{m.time}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Action Items */}
          <div className="panel-section">
            <div className="panel-header">
              <div className="panel-icon orange">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
              </div>
              <span>Action Items</span>
              {actionItems.length > 0 && <span className="badge accent">{actionItems.length}</span>}
            </div>
            <ul className="action-list">
              {actionItems.length === 0 && (
                <li className="empty-state">Speak to generate action items…</li>
              )}
              {actionItems.map((item, idx) => (
                <li key={idx} className="action-item">
                  <span className="action-bullet">→</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </main>

      {/* Meeting Creator Overlay */}
      {activeMeeting && (
        <MeetingCreator
          meeting={activeMeeting}
          onComplete={handleMeetingComplete}
          onDismiss={() => setActiveMeeting(null)}
        />
      )}
    </div>
  );
}
