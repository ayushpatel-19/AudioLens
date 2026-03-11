import mongoose from "mongoose";

const TranscriptSchema = new mongoose.Schema({
  fileName: { type: String, required: true },
  transcript: { type: String, required: true },
  summary: { type: String, required: true },
  sentiment: {
    type: String,
    enum: ["positive", "negative", "neutral"],
    required: true,
  },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("Transcript", TranscriptSchema);
