import os
import argparse
import json
import sys
from pathlib import Path

os.environ["TRANSFORMERS_NO_TF"] = "1"

import whisper
from transformers import pipeline

parser = argparse.ArgumentParser()
parser.add_argument('--audio', required=True, help='Path to .wav or .mp3')
args = parser.parse_args()

audio_path = Path(args.audio)
if not audio_path.exists():
    sys.stderr.write("Audio file not found\n")
    print(json.dumps({"error": "Audio file not found"}))
    sys.exit(2)

try:
    model = whisper.load_model("base")
    result = model.transcribe(str(audio_path), fp16=False)
    transcript = result.get("text", "").strip()
    if not transcript:
        raise RuntimeError("Empty transcript from Whisper")

    summarizer = pipeline("summarization", model="facebook/bart-large-cnn")

    def summarize_long(text, max_chunk_chars=1800):
        """Split long text into chunks, summarize each, then combine."""
        text = text.strip()
        chunks, start = [], 0

        while start < len(text):
            end = min(start + max_chunk_chars, len(text))
            if end < len(text):
                while end > start and text[end - 1] not in ".!?\n ":
                    end -= 1
                if end == start: 
                    end = min(start + max_chunk_chars, len(text))
            chunks.append(text[start:end])
            start = end

        summaries = [
            summarizer(c, max_length=130, min_length=30, do_sample=False)[0]["summary_text"]
            for c in chunks
        ]
        combined = " ".join(summaries)

        final = summarizer(combined, max_length=150, min_length=40, do_sample=False)
        return final[0]["summary_text"]

    summary = summarize_long(transcript)

    sentiment_pipe = pipeline(
        "sentiment-analysis",
        model="distilbert-base-uncased-finetuned-sst-2-english"
    )
    sent = sentiment_pipe(transcript[:4000])[0]["label"].lower()
    sentiment = (
        "positive" if sent == "positive" else
        "negative" if sent == "negative" else
        "neutral"
    )

    print(json.dumps({
        "transcript": transcript,
        "summary": summary,
        "sentiment": sentiment
    }))
    sys.exit(0)

except Exception as e:
    sys.stderr.write(str(e) + "\n")
    print(json.dumps({"error": str(e)}))
    sys.exit(1)
