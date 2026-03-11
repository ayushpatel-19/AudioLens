import { spawn } from "child_process";
import path from "path";
import Transcript from "../models/Transcript.js";

const pythonBin = "C:/Users/91798/AppData/Local/Programs/Python/Python312/python.exe";

const scriptPath = process.env.PYTHON_SCRIPT || "python/transcribe.py";

export const uploadAndProcess = async (req, res, next) => {
  try {
    if (!req.file) {
      res.status(400);
      throw new Error("Audio file is required (.mp3 or .wav)");
    }

    const absScript = path.resolve(scriptPath);
    const absAudio = path.resolve(req.file.path);
    console.log("🐍 Using Python:", pythonBin); // ADD THIS
    const py = spawn(pythonBin, [absScript, "--audio", absAudio]);

    let out = "";
    let err = "";

    py.stdout.on("data", (d) => {
      out += d.toString();
    });

    py.stderr.on("data", (d) => {
      err += d.toString();
    });

    py.on("close", async (code) => {
      if (code !== 0) {
        console.error("❌ Python process exited with code:", code);
        console.error("📄 Python stderr:", err || "No stderr");
        console.error("📄 Python stdout:", out || "No stdout");

        res.status(500);
        return next(
          new Error(
            `Whisper/Transformers process failed: ${err || "Unknown Python error"}`
          )
        );
      }

      let result;
      try {
        result = JSON.parse(out);
      } catch (e) {
        console.error("❌ JSON parse failed. stdout:", out);
        console.error("📄 stderr:", err);

        res.status(500);
        return next(new Error("Invalid NLP result from Python"));
      }

      try {
        const doc = await Transcript.create({
          fileName: req.file.originalname,
          transcript: result.transcript,
          summary: result.summary,
          sentiment: result.sentiment,
        });

        res.json(doc);
      } catch (dbErr) {
        console.error("❌ Database save failed:", dbErr.message);
        res.status(500);
        return next(new Error("Failed to save transcript to database"));
      }
    });
  } catch (e) {
    next(e);
  }
};

export const getHistory = async (_req, res, next) => {
  try {
    const items = await Transcript.find().sort({ createdAt: -1 }).lean();
    res.json(items);
  } catch (e) {
    next(e);
  }
};
