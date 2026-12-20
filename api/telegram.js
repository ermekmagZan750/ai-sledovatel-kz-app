async function safeFetch(url, options, label) {
  let lastError;

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      console.log(`${label}: attempt ${attempt}`);

      const response = await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(25000)
      });

      console.log(`${label}: HTTP ${response.status}`);
      return response;
    } catch (error) {
      lastError = error;
      console.error(`${label} failed:`, error);
    }
  }

  throw lastError;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).send("Bot is running");
  }

  let stage = "start";

  try {
    const message = req.body?.message;
    const chatId = message?.chat?.id;
    const userText = message?.text;

    if (!chatId || !userText) {
      return res.status(200).send("OK");
    }

    stage = "OpenAI request";

    const response = await safeFetch(
      "https://api.openai.com/v1/responses",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: "gpt-4.1-mini",
          input: userText
        })
      },
      "OpenAI"
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("OpenAI API error:", data);
      throw new Error("OpenAI API returned an error");
    }

    const answer =
      data.output?.flatMap(x => x.content || [])
        .find(x => x.type === "output_text")?.text
      || "Кешіріңіз, жауап бере алмадым.";

    stage = "Telegram sendMessage";

    const telegramResponse = await safeFetch(
      `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          chat_id: chatId,
          text: answer.slice(0, 4000)
        })
      },
      "Telegram"
    );

    const telegramData = await telegramResponse.json();

    if (!telegramResponse.ok || !telegramData.ok) {
      console.error("Telegram API error:", telegramData);
      throw new Error("Telegram API returned an error");
    }

    console.log("Message sent successfully");
    return res.status(200).send("OK");

  } catch (error) {
    console.error("FAILED AT:", stage);
    console.error(error);
    return res.status(200).send("OK");
  }
}
