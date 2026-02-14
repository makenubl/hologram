import { NextRequest, NextResponse } from "next/server";

const API_URL = "https://api.liveavatar.com";

export async function POST(req: NextRequest) {
  const apiKey = process.env.LIVEAVATAR_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: "LIVEAVATAR_API_KEY is not configured" },
      { status: 500 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const avatarId =
      body.avatar_id || process.env.LIVEAVATAR_AVATAR_ID || undefined;
    const voiceId = body.voice_id || process.env.LIVEAVATAR_VOICE_ID || undefined;
    const contextId =
      body.context_id || process.env.LIVEAVATAR_CONTEXT_ID || undefined;
    const isSandbox = process.env.LIVEAVATAR_SANDBOX === "true";

    // Build session token request
    const persona: Record<string, unknown> = { language: "en" };
    if (voiceId) persona.voice_id = voiceId;
    if (contextId) persona.context_id = contextId;

    const payload: Record<string, unknown> = {
      mode: "FULL",
      is_sandbox: isSandbox,
      avatar_persona: persona,
    };

    if (avatarId) payload.avatar_id = avatarId;

    console.log("[LiveAvatar] Creating session token with:", JSON.stringify(payload));

    const res = await fetch(`${API_URL}/v1/sessions/token`, {
      method: "POST",
      headers: {
        "X-API-KEY": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errorText = await res.text();
      console.error("[LiveAvatar] Token error:", res.status, errorText);
      return NextResponse.json(
        { error: "Failed to create session token", details: errorText },
        { status: res.status }
      );
    }

    const data = await res.json();
    console.log("[LiveAvatar] Full API response:", JSON.stringify(data));

    // The API may nest data under a "data" key
    const tokenData = data.data || data;
    const sessionToken = tokenData.session_token || tokenData.token || tokenData.access_token;
    const sessionId = tokenData.session_id || tokenData.id;

    if (!sessionToken) {
      console.error("[LiveAvatar] No session_token found in response:", JSON.stringify(data));
      return NextResponse.json(
        { error: "No session token in API response", raw: data },
        { status: 500 }
      );
    }

    console.log("[LiveAvatar] Session created:", sessionId);

    return NextResponse.json({
      session_token: sessionToken,
      session_id: sessionId,
    });
  } catch (error: unknown) {
    console.error("[LiveAvatar] Token route error:", error);
    const msg = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
