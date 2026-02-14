"use client";

import { useEffect, useRef, useState, useCallback } from "react";

/**
 * Configuration for the D-ID Agent embed.
 * These values are read from Next.js public env vars (NEXT_PUBLIC_*).
 */
export function useDIDConfig() {
  const agentId = process.env.NEXT_PUBLIC_DID_AGENT_ID || "";
  const clientKey = process.env.NEXT_PUBLIC_DID_CLIENT_KEY || "";
  const isConfigured = Boolean(agentId && clientKey);

  return { agentId, clientKey, isConfigured };
}

/**
 * Manages the avatar mode selection.
 * If D-ID is configured → real human avatar
 * If not → canvas hologram fallback
 */
export type AvatarMode = "did" | "canvas";

export function useAvatarMode(): AvatarMode {
  const { isConfigured } = useDIDConfig();
  return isConfigured ? "did" : "canvas";
}
