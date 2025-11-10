import express from "express";
import axios from "axios";
import { configDotenv } from "dotenv";

configDotenv();
const router = express.Router();
const URL = "https://api.freepik.com/v1/ai/gemini-2-5-flash-image-preview";
const api_key = process.env.API_KEY;
// console.log(api_key);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function generateImage(prompt) {
  const { data } = await axios.post(
    URL,
    { prompt },
    {
      headers: {
        "x-freepik-api-key": api_key,
        "Content-Type": "application/json",
      },
    },
  );
  console.log(data);
  const taskId = data?.data?.task_id;
  if (!taskId) throw new Error("No task_id returned");

  for (let i = 0; i < 10; i++) {
    await sleep(3000);
    const res = await axios.get(`${URL}/${taskId}`, {
      headers: { "x-freepik-api-key": api_key },
    });

    const status = res.data.data.status;
    if (status === "COMPLETED") {
      const img = res.data.data.generated?.[0];
      return img;
    }
    if (status === "FAILED") throw new Error("Image generation failed");
  }

  throw new Error("Image generation timeout");
}

router.post("/generate-poster", async (req, res) => {
  try {
    const { event, name, anniversary_year, message, companyName, date } =
      req.body;

    if (!event) {
      return res.status(400).json({ error: "Event type is required." });
    }

    const eventType = event.toLowerCase();

    switch (eventType) {
      case "birthday":
        if (!name)
          return res
            .status(400)
            .json({ error: "Employee name is required for birthday posters." });
        break;

      case "anniversary":
        if (!name || !anniversary_year)
          return res.status(400).json({
            error:
              "Both employee name and anniversary_year are required for work anniversary posters.",
          });
        break;

      case "achievement":
        if (!name || !message)
          return res.status(400).json({
            error:
              "Employee name and achievement message are required for achievement posters.",
          });
        break;

      case "announcement":
        if (!companyName || !message)
          return res.status(400).json({
            error:
              "Company name and announcement message are required for announcement posters.",
          });
        break;

      case "festival":
      case "event":
        if (!companyName || !message)
          return res.status(400).json({
            error:
              "Company name and festival/event name are required for festival/event posters.",
          });
        break;

      default:
        return res.status(400).json({ error: `Unknown event type: ${event}` });
    }

    let prompt = "";

    switch (eventType) {
      case "birthday":
        prompt = `
Create a modern, square poster (1:1 ratio) to celebrate the birthday of ${name} from ${companyName || "our company"} on ${date || "today"}.
- Text: "Happy Birthday ${name}!"
- Subtext: "Best wishes from ${companyName || "the team"}"
- Dynamic, lively color palette (AI chosen)
- Include balloons, confetti, ribbons, sparkles
- Clean, cheerful, modern style suitable for a tech brand
${message ? `Extra message: "${message}"` : ""}
        `;
        break;

      case "anniversary":
        prompt = `
Create an elegant square poster (1:1 ratio) for ${name}'s ${anniversary_year}-year work anniversary at ${companyName || "our company"}.
- Text: "Celebrating ${anniversary_year} Years of Dedication & Excellence"
- Artistically highlight the number "${anniversary_year}"
- Dynamic sophisticated palette (gradients, metallic tones)
- Subtle celebration visuals like ribbons, sparkles
${message ? `Extra message: "${message}"` : ""}
        `;
        break;

      case "achievement":
        prompt = `
Design a bold square poster (1:1 ratio) to recognize ${name}'s achievement at ${companyName || "our company"}.
- Message: "${message}"
- Prominent display of ${name}'s name
- Dynamic success palette (gold, blue, or AI-selected)
- Abstract energy lines, light flares, or glow effects
- Professional and motivational layout
        `;
        break;

      case "announcement":
        prompt = `
Create a clean, tech-styled square poster (1:1 ratio) for ${companyName}'s announcement.
- Title: "${message?.split(".")[0] || "Exciting Announcement"}"
- Body: "${message}"
- Corporate dynamic colors (AI-generated)
- Minimal abstract shapes or gradient backgrounds
- Clear text hierarchy and readability
        `;
        break;

      case "festival":
      case "event":
        prompt = `
Create a vibrant, festive square digital poster (1:1 ratio) for ${companyName || "our company"} celebrating ${message || "a special occasion"}.
- Message: "Happy ${message} from ${companyName}"
- Dynamic cultural palette (AI-selected, no fixed colors)
- Decorative elements: lights, patterns, fireworks and your choice
- Joyful yet professional tone
        `;
        break;
    }

    const imageUrl = await generateImage(prompt);

    res.json({
      success: true,
      image: imageUrl,
      prompt,
    });
  } catch (err) {
    console.error("❌ Error generating poster:", err.message);
    res.status(500).json({ error: err.message });
  }
});

export default router;
