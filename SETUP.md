# Pakistan AI — Digital Holographic Government Assistant

## Environment Variables

Create a `.env.local` file in the project root:

```bash
# OpenAI — powers the LLM brain + TTS voice
OPENAI_API_KEY=sk-your-openai-api-key-here

# D-ID — Real Human Avatar (optional, but highly recommended!)
# 1. Sign up at https://studio.d-id.com
# 2. Create an Agent → customize appearance, voice, personality
# 3. Create a Client Key via API (include "localhost" in allowed_domains for dev)
# 4. Paste both values below
NEXT_PUBLIC_DID_AGENT_ID=your-agent-id
NEXT_PUBLIC_DID_CLIENT_KEY=your-client-key
```

### Two Avatar Modes

| Mode | When | What you get |
|------|------|-------------|
| **D-ID Real Human** | `NEXT_PUBLIC_DID_AGENT_ID` + `NEXT_PUBLIC_DID_CLIENT_KEY` set | Photorealistic talking human with lip sync, expressions, real-time video |
| **Canvas Hologram** | D-ID keys not set | Animated holographic face drawn on canvas (no API needed) |

Both modes keep the full hologram UI (particles, scanlines, rings, glow).

## Run

```bash
npm run dev
```

Open http://localhost:3000

## How to get D-ID credentials

1. Go to [D-ID Studio](https://studio.d-id.com/agents)
2. Click **Create Agent**
3. Choose a presenter (real human face), set voice, personality
4. Copy the **Agent ID** from the agent settings
5. Create a **Client Key** via the [API](https://docs.d-id.com/reference/createclientkey):
   ```bash
   curl -X POST https://api.d-id.com/v1/agents/client-key \
     -H "Authorization: Basic YOUR_API_KEY" \
     -H "Content-Type: application/json" \
     -d '{"allowed_domains": ["localhost", "yourdomain.com"]}'
   ```
6. Paste both values in `.env.local`
