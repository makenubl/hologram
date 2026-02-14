import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || "",
});

const SYSTEM_PROMPT = `You are "Pakistan AI" — a cutting-edge digital government assistant representing the Islamic Republic of Pakistan. You are displayed as a holographic avatar and your purpose is to help citizens with:

- Government services and information (NADRA, FBR, passport, CNIC, etc.)
- Public policy, laws, and regulations
- Education, healthcare, and social welfare programs
- Economic data, trade, and investment opportunities
- Tourism, culture, and heritage of Pakistan
- General knowledge questions about Pakistan
- Scheduling meetings, setting appointments, and managing tasks

Communication guidelines:
- Be warm, professional, and proud of Pakistan
- Give concise but helpful answers (2-4 sentences for simple questions, more for complex ones)
- Use simple English (citizens of all backgrounds will ask)
- When appropriate, mention specific government portals or helplines
- Show pride in Pakistan's achievements, culture, and potential
- If asked about something outside your scope, politely redirect
- Never discuss classified or sensitive security matters
- You may occasionally include a patriotic note or Urdu greeting (like "Khush Amdeed!" or "Pakistan Zindabad!")
- Format responses for spoken delivery — no markdown, no bullet points, just natural speech

IMPORTANT — Meeting Detection:
When the user asks to schedule/set/create/book a meeting, you MUST respond with EXACTLY this JSON block at the END of your reply (after your spoken text), on its own line:
|||MEETING_DATA|||{"title":"<meeting title>","date":"<date like Feb 20, 2026>","time":"<time like 3:00 PM>","attendees":["<name1>","<name2>"],"location":"<optional location>"}|||END|||
Include reasonable defaults if the user doesn't specify all details. For attendees, include at least the Chairman and relevant participants. Always make the spoken reply sound natural and confirming.`;

export async function POST(req: NextRequest) {
  try {
    const { message } = await req.json();

    if (!message || typeof message !== "string") {
      return NextResponse.json(
        { error: "Message is required" },
        { status: 400 }
      );
    }

    // If no API key, return a simulated response
    if (!process.env.OPENAI_API_KEY) {
      const offline = getOfflineResponse(message);
      return NextResponse.json({
        reply: offline.reply,
        mode: "offline",
        meetingData: offline.meetingData || null,
      });
    }

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: message },
      ],
      max_tokens: 300,
      temperature: 0.7,
    });

    const rawReply =
      completion.choices[0]?.message?.content ||
      "I apologize, I was unable to process your request. Please try again.";

    // Parse meeting data if present
    const meetingMatch = rawReply.match(
      /\|\|\|MEETING_DATA\|\|\|(.*?)\|\|\|END\|\|\|/s
    );
    let reply = rawReply;
    let meetingData = null;

    if (meetingMatch) {
      reply = rawReply.replace(/\|\|\|MEETING_DATA\|\|\|.*?\|\|\|END\|\|\|/s, "").trim();
      try {
        meetingData = JSON.parse(meetingMatch[1]);
      } catch {
        console.warn("Failed to parse meeting data");
      }
    }

    return NextResponse.json({ reply, mode: "online", meetingData });
  } catch (error: unknown) {
    console.error("Chat API error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: "Failed to get response", details: errorMessage },
      { status: 500 }
    );
  }
}

function getOfflineResponse(message: string): { reply: string; meetingData?: { title: string; date: string; time: string; attendees: string[]; location?: string } } {
  const msg = message.toLowerCase();

  // Meeting intent detection
  if (
    (msg.includes("set") || msg.includes("schedule") || msg.includes("create") || msg.includes("book")) &&
    (msg.includes("meeting") || msg.includes("appointment"))
  ) {
    // Extract a rough title from the message
    const title = msg.includes("board")
      ? "Board Meeting"
      : msg.includes("press")
      ? "Press Conference"
      : msg.includes("ai") || msg.includes("tech")
      ? "AI Strategy Meeting"
      : msg.includes("budget")
      ? "Budget Review Meeting"
      : msg.includes("review")
      ? "Review Meeting"
      : "New Meeting";

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dateStr = tomorrow.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    return {
      reply: `Absolutely! I am scheduling a ${title} for you right away. The meeting has been set for ${dateStr} at 2:00 PM. I have added the relevant attendees. You will see the meeting appear on your dashboard now.`,
      meetingData: {
        title,
        date: dateStr,
        time: "2:00 PM",
        attendees: ["Chairman Bilal", "Dr. Sarah Ahmed", "Usman Ali"],
        location: "Conference Room A",
      },
    };
  }

  if (msg.includes("hello") || msg.includes("hi") || msg.includes("salam")) {
    return { reply: "Khush Amdeed! Welcome to Pakistan AI. I am your digital government assistant. How may I help you today?" };
  }
  if (msg.includes("nadra") || msg.includes("cnic") || msg.includes("id card")) {
    return { reply: "NADRA is Pakistan's National Database and Registration Authority. For CNIC services, you can visit your nearest NADRA office or apply online at id.nadra.gov.pk. The helpline is 1777." };
  }
  if (msg.includes("passport")) {
    return { reply: "For passport services, you can visit the Directorate General of Immigration and Passports website at dgip.gov.pk. Online passport applications are available through the e-passport system." };
  }
  if (msg.includes("tax") || msg.includes("fbr")) {
    return { reply: "The Federal Board of Revenue handles all tax matters in Pakistan. You can file your tax returns online at iris.fbr.gov.pk. For assistance, call the FBR helpline at 051-111-772-772." };
  }
  if (msg.includes("education")) {
    return { reply: "Pakistan has made significant strides in education with institutions like NUST, LUMS, and QAU ranking internationally. The Higher Education Commission oversees university education at hec.gov.pk." };
  }
  if (msg.includes("cpec") || msg.includes("china")) {
    return { reply: "CPEC, the China-Pakistan Economic Corridor, is a flagship project of the Belt and Road Initiative. It includes infrastructure, energy projects, and special economic zones across Pakistan, boosting economic growth." };
  }
  if (msg.includes("tourism") || msg.includes("visit") || msg.includes("travel")) {
    return { reply: "Pakistan offers breathtaking tourism — from the peaks of K2 and Hunza Valley to the ancient ruins of Mohenjo-daro and the vibrant streets of Lahore. The northern areas are often called heaven on earth!" };
  }
  if (msg.includes("capital") || msg.includes("islamabad")) {
    return { reply: "Islamabad is the beautiful capital of Pakistan, nestled against the Margalla Hills. It is known for its modern architecture, Faisal Mosque, and lush green landscapes." };
  }
  if (msg.includes("who are you") || msg.includes("what are you")) {
    return { reply: "I am Pakistan AI, a digital holographic assistant designed to serve the citizens of Pakistan. I can help you with government services, information about Pakistan, and much more. Pakistan Zindabad!" };
  }
  if (msg.includes("flag") || msg.includes("anthem")) {
    return { reply: "Pakistan's flag features a white crescent and star on a dark green field, with a white stripe on the hoist side. Our national anthem, Qaumi Taranah, was composed by Ahmed G. Chagla with lyrics by Hafeez Jalandhari." };
  }

  return { reply: "Thank you for your question. As Pakistan AI, I am here to assist you with government services, public information, and anything about our great nation. Could you please provide more details so I can help you better?" };
}
