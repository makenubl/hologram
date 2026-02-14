"use client";

interface VoiceWavesProps {
  active: boolean;
  color?: string;
}

export default function VoiceWaves({
  active,
  color = "var(--accent)",
}: VoiceWavesProps) {
  if (!active) return null;

  return (
    <div className="voice-waves">
      {Array.from({ length: 12 }, (_, i) => (
        <div
          key={i}
          className="voice-wave-bar"
          style={{
            background: color,
            animationDelay: `${i * 0.08}s`,
            animationDuration: `${0.4 + Math.random() * 0.6}s`,
          }}
        />
      ))}
    </div>
  );
}
