"use client";

import { useEffect, useState, useRef } from "react";

export interface MeetingData {
  title: string;
  date: string;
  time: string;
  attendees: string[];
  location?: string;
}

interface MeetingCreatorProps {
  meeting: MeetingData;
  onComplete?: (meeting: MeetingData) => void;
  onDismiss?: () => void;
}

type AnimPhase =
  | "enter"
  | "title"
  | "date"
  | "time"
  | "attendees"
  | "confirm"
  | "success"
  | "exit";

const PHASE_TIMING: Record<AnimPhase, number> = {
  enter: 600,
  title: 1200,
  date: 900,
  time: 900,
  attendees: 1400,
  confirm: 800,
  success: 2200,
  exit: 500,
};

export default function MeetingCreator({
  meeting,
  onComplete,
  onDismiss,
}: MeetingCreatorProps) {
  const [phase, setPhase] = useState<AnimPhase>("enter");
  const [typedTitle, setTypedTitle] = useState("");
  const [typedDate, setTypedDate] = useState("");
  const [typedTime, setTypedTime] = useState("");
  const [visibleAttendees, setVisibleAttendees] = useState<string[]>([]);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dismissed = useRef(false);

  // Typing animation helper
  useEffect(() => {
    if (phase === "title") {
      let i = 0;
      const interval = setInterval(() => {
        i++;
        setTypedTitle(meeting.title.slice(0, i));
        if (i >= meeting.title.length) clearInterval(interval);
      }, 40);
      return () => clearInterval(interval);
    }
    if (phase === "date") {
      let i = 0;
      const interval = setInterval(() => {
        i++;
        setTypedDate(meeting.date.slice(0, i));
        if (i >= meeting.date.length) clearInterval(interval);
      }, 50);
      return () => clearInterval(interval);
    }
    if (phase === "time") {
      let i = 0;
      const interval = setInterval(() => {
        i++;
        setTypedTime(meeting.time.slice(0, i));
        if (i >= meeting.time.length) clearInterval(interval);
      }, 60);
      return () => clearInterval(interval);
    }
    if (phase === "attendees") {
      meeting.attendees.forEach((_, idx) => {
        setTimeout(() => {
          setVisibleAttendees((prev) => [...prev, meeting.attendees[idx]]);
        }, idx * 300);
      });
    }
  }, [phase, meeting]);

  // Phase progression
  useEffect(() => {
    const phases: AnimPhase[] = [
      "enter",
      "title",
      "date",
      "time",
      "attendees",
      "confirm",
      "success",
      "exit",
    ];
    const currentIdx = phases.indexOf(phase);
    if (currentIdx < phases.length - 1) {
      timerRef.current = setTimeout(() => {
        const next = phases[currentIdx + 1];
        setPhase(next);
        if (next === "success") {
          onComplete?.(meeting);
        }
        if (next === "exit" && !dismissed.current) {
          dismissed.current = true;
          setTimeout(() => onDismiss?.(), 500);
        }
      }, PHASE_TIMING[phase]);
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const getInitials = (name: string) =>
    name
      .split(" ")
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);

  const colors = ["#00d97e", "#60a5fa", "#f472b6", "#facc15", "#a78bfa", "#fb923c"];

  return (
    <div className={`mc-overlay ${phase === "exit" ? "mc-exit" : ""}`}>
      <div className={`mc-card ${phase === "enter" ? "mc-card-enter" : "mc-card-visible"}`}>
        {/* Header */}
        <div className="mc-header">
          <div className="mc-icon-wrap">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </div>
          <span className="mc-header-text">Creating Meeting</span>
          <div className="mc-progress">
            {["title", "date", "time", "attendees", "confirm"].map((p, i) => (
              <div
                key={p}
                className={`mc-progress-dot ${
                  ["title", "date", "time", "attendees", "confirm", "success", "exit"].indexOf(phase) >= i
                    ? "active"
                    : ""
                }`}
              />
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="mc-body">
          {/* Title field */}
          <div
            className={`mc-field ${
              ["title", "date", "time", "attendees", "confirm", "success", "exit"].includes(phase)
                ? "mc-field-visible"
                : ""
            }`}
          >
            <label className="mc-label">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
              Title
            </label>
            <div className="mc-value">
              {typedTitle}
              {phase === "title" && <span className="mc-cursor" />}
            </div>
          </div>

          {/* Date field */}
          <div
            className={`mc-field ${
              ["date", "time", "attendees", "confirm", "success", "exit"].includes(phase)
                ? "mc-field-visible"
                : ""
            }`}
          >
            <label className="mc-label">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              Date
            </label>
            <div className="mc-value">
              {typedDate}
              {phase === "date" && <span className="mc-cursor" />}
            </div>
          </div>

          {/* Time field */}
          <div
            className={`mc-field ${
              ["time", "attendees", "confirm", "success", "exit"].includes(phase)
                ? "mc-field-visible"
                : ""
            }`}
          >
            <label className="mc-label">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              Time
            </label>
            <div className="mc-value">
              {typedTime}
              {phase === "time" && <span className="mc-cursor" />}
            </div>
          </div>

          {/* Attendees */}
          <div
            className={`mc-field ${
              ["attendees", "confirm", "success", "exit"].includes(phase)
                ? "mc-field-visible"
                : ""
            }`}
          >
            <label className="mc-label">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              Attendees
            </label>
            <div className="mc-attendees">
              {visibleAttendees.map((name, idx) => (
                <div
                  key={name}
                  className="mc-attendee-pill"
                  style={{ animationDelay: `${idx * 100}ms` }}
                >
                  <div
                    className="mc-avatar-circle"
                    style={{ background: colors[idx % colors.length] }}
                  >
                    {getInitials(name)}
                  </div>
                  <span>{name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Success state */}
        {(phase === "confirm" || phase === "success" || phase === "exit") && (
          <div
            className={`mc-success ${
              phase === "success" || phase === "exit" ? "mc-success-visible" : ""
            }`}
          >
            <div className="mc-checkmark-ring">
              <svg
                className="mc-checkmark-svg"
                width="40"
                height="40"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <span className="mc-success-text">Meeting Scheduled!</span>
            <div className="mc-confetti">
              {Array.from({ length: 12 }).map((_, i) => (
                <div
                  key={i}
                  className="mc-confetti-piece"
                  style={{
                    left: `${10 + Math.random() * 80}%`,
                    animationDelay: `${Math.random() * 0.5}s`,
                    background: colors[i % colors.length],
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
