const BOT_TOKEN = Bun.env.BOT_TOKEN;
const CHAT_ID = Bun.env.CHAT_ID;
const PORT = parseInt(Bun.env.PORT || "3000", 10);

if (!BOT_TOKEN || !CHAT_ID) {
  console.error("Missing required environment variables: BOT_TOKEN and CHAT_ID");
  process.exit(1);
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

async function sendTelegramMessage(text: string): Promise<boolean> {
  const url = `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: CHAT_ID,
      text: text,
    }),
  });

  return response.ok;
}

async function notifyError(error: string): Promise<void> {
  const errorMessage = `⚠️ Ошибка сервера\n\n${error}`;
  try {
    await sendTelegramMessage(errorMessage);
  } catch {
    console.error("Failed to send error notification to Telegram");
  }
}

const server = Bun.serve({
  port: PORT,
  async fetch(req) {
    // Handle CORS preflight
    if (req.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders,
      });
    }

    // Only accept POST requests
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    try {
      const body = await req.json();
      const { contact_type, contact_text } = body;

      // Validate required fields
      if (!contact_type || !contact_text) {
        return new Response(
          JSON.stringify({ error: "Missing required fields: contact_type and contact_text" }),
          {
            status: 400,
            headers: { "Content-Type": "application/json", ...corsHeaders },
          }
        );
      }

      // Format and send message
      const message = `Получена новая заявка\n\nТип контакта: ${contact_type}\nКонтакт: ${contact_text}`;

      const success = await sendTelegramMessage(message);

      if (!success) {
        const errorMsg = "Failed to send message to Telegram";
        await notifyError(errorMsg);
        return new Response(JSON.stringify({ error: errorMsg }), {
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Unknown error";
      console.error("Server error:", errorMsg);
      await notifyError(errorMsg);

      return new Response(JSON.stringify({ error: "Internal server error" }), {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }
  },
});

console.log(`Server running on http://localhost:${server.port}`);
