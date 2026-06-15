import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

// Shared GoogleGenAI reference (lazy-initialized to guard against missing API key crashes at startup)
let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is not configured in Secrets");
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Parse JSON payloads
  app.use(express.json());

  // API Route: Healthcheck
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // API Route: Analyze daily schedule with Gemini 3.5 Flash
  app.post("/api/analyze", async (req, res) => {
    try {
      const { schedule, generalNotes } = req.body;

      if (!schedule || !Array.isArray(schedule)) {
        return res.status(400).json({ error: "Invalid schedule format inside body." });
      }

      // Check if API key is present
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
        return res.status(400).json({
          error: "To activate AI-driven schedule analysis, please add your GEMINI_API_KEY in the Secrets panel."
        });
      }

      const client = getAiClient();

      const totalTasks = schedule.length;
      const completedTasks = schedule.filter(t => t.completed).length;
      const incompleteTasks = schedule.filter(t => !t.completed);

      // Construct a highly descriptive prompt for the productivity analysis
      const scheduleString = schedule.map((t, index) => {
        return `${index + 1}. [${t.startTime} - ${t.endTime}] "${t.title}"
   - Status: ${t.completed ? "COMPLETED" : "NOT COMPLETED"}
   - Priority: ${t.priority || "Normal"}
   - Category/Type: ${t.category || "General"}
   - Reason for Not Doing: ${t.completed ? "N/A" : (t.reason || "No reason given")}
   - Notes: ${t.notes || "None"}`;
      }).join("\n");

      const systemPrompt = `You are a world-class, empathetic, and tactical personal productivity coach specializing in helping users recognize and stop wasting time.
Your tone is positive, deeply encouraging, yet strictly honest and action-oriented. Avoid verbose filler, cliches, or marketing fluff.
You will analyze the user's daily record, identify specific focus bottlenecks, classify wasted time, and provide high-value micro-habits for tomorrow.`;

      const prompt = `Please analyze tomorrow's pre-arranged list or today's compiled schedule log.
Here is the data for today's logs:
Total tasks scheduled: ${totalTasks}
Successfully completed: ${completedTasks}
Unfinished tasks: ${totalTasks - completedTasks}

Detailed Schedule:
${scheduleString}

User's general feelings/reflections: "${generalNotes || "None"}"

Respond with JSON that fits this format:
{
  "score": <number from 0 to 100 capturing today's overall time investment score (consider completion, priority alignment, and proactive reasons)>,
  "keyBottleneck": "<single concise phrase identifying the primary reason time was lost today or the main risk in their tomorrow's plan>",
  "analysis": "<beautifully formatted markdown string detailing what went right, what patterns led to wasted time, and dynamic schedule feedback>",
  "recommendations": [
    "<recommendation 1: highly specific and ultra-tactical habit change to try tomorrow based on their reasons for failure>",
    "<recommendation 2: another tiny adjustment related to time boundaries or priority management>",
    "<recommendation 3: a mental block buster or routine check>"
  ]
}

Ensure the response is raw JSON starting with '{' and ending with '}'. Do not enclose it in markdown blocks like \`\`\`json.`;

      const response = await client.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          temperature: 0.7,
        },
      });

      const responseText = response.text || "{}";
      const cleaned = responseText.replace(/^```json/, "").replace(/```$/, "").trim();
      const analysisResult = JSON.parse(cleaned);

      res.json(analysisResult);
    } catch (error: any) {
      console.error("Gemini analysis error:", error);
      res.status(500).json({
        error: "An error occurred during Gemini schedule analysis.",
        details: error.message
      });
    }
  });

  // Enable Vite-integrated environment for development, or serve standard build in production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Development Server Mode with Vite middleware active.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Production Server Mode serving static built assets.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
