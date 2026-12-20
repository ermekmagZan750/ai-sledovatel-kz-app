export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).send("Bot is running");
  }

  try {
    const message = req.body?.message;
    const chatId = message?.chat?.id;
    const userText = message?.text;

    if (!chatId || !userText) {
      return res.status(200).send("OK");
    }

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        input: userText
      })
    });

    const data = await response.json();

    const answer = data.output?.flatMap(x => x.content || [])
      .find(x => x.type === "output_text")?.text
      || "Кешіріңіз, жауап бере алмадым.";

    await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: answer.slice(0, 4000)
      })
    });

    return res.status(200).send("OK");
  } catch (error) {
    console.error(error);
    return res.status(500).send("Error");
  }
}
