"use client";

import { useMemo } from "react";

export default function ParticleField() {
  const particles = useMemo(() => {
    return Array.from({ length: 60 }, (_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      animDuration: `${6 + Math.random() * 10}s`,
      animDelay: `${Math.random() * 10}s`,
      size: `${1 + Math.random() * 2}px`,
      color:
        Math.random() > 0.5
          ? "rgba(0, 230, 138, 0.6)"
          : "rgba(0, 184, 255, 0.4)",
    }));
  }, []);

  return (
    <div className="particle-field">
      {particles.map((p) => (
        <div
          key={p.id}
          className="particle"
          style={{
            left: p.left,
            width: p.size,
            height: p.size,
            background: p.color,
            animationDuration: p.animDuration,
            animationDelay: p.animDelay,
          }}
        />
      ))}
    </div>
  );
}
