from __future__ import annotations
from typing import Dict, List

# Added more filler words to improve analysis accuracy
FILLER_WORDS = {
    "um", "uh", "like", "basically", "actually", "you know", "sort of", 
    "kind of", "i mean", "right", "literally", "anyway", "so yeah", "hmm"
}

def _count_filler_words(transcript: str) -> int:
    lowered = transcript.lower()
    count = 0
    # count multi-word and single-word fillers
    for filler in FILLER_WORDS:
        count += lowered.count(filler)
    return count

def analyze_confidence(
    transcript: str,
    speech_duration_seconds: float,
    total_time_seconds: float,
    pause_timestamps: List[float],
) -> Dict[str, float | int]:
    words = [w for w in transcript.strip().split() if w]
    word_count = len(words)
    fillers = _count_filler_words(transcript)
    pauses = len(pause_timestamps)

    if speech_duration_seconds <= 0:
        wpm = 0.0
    else:
        wpm = (word_count / speech_duration_seconds) * 60.0

    # Ideal WPM is generally 130-160 for English conversational speech
    if wpm == 0:
        fluency_score = 0
    else:
        if wpm < 100:
            # Penalize slow speaking heavily
            fluency_score = max(20, int((wpm / 100) * 70))
        elif 100 <= wpm <= 160:
            fluency_score = min(100, int(70 + ((wpm - 100) / 60) * 30))
        else:
            # Speaking too fast is also penalized
            fluency_score = max(50, 100 - int(((wpm - 160) / 100) * 50))

    # Pause penalty - make it logarithmic instead of linear so many pauses scales down penalty growth
    if pauses == 0:
        pause_penalty = 0
    else:
        pause_penalty = min(35, int(10 + pauses * 2.5))

    # Filler words impact - scaled based on transcript length (e.g. fillers per 100 words)
    filler_ratio = fillers / max(1, word_count) * 100
    filler_penalty = min(40, int(filler_ratio * 4))

    base_confidence = 90
    confidence_score = max(
        0, min(100, base_confidence - pause_penalty - filler_penalty)
    )

    # If speaking smoothly and confidently but maybe taking a few pauses, boost a bit
    if word_count > 50 and filler_ratio < 2.0 and fluency_score > 70:
        confidence_score = min(100, confidence_score + 10)

    communication_rating = int((confidence_score * 0.5) + (fluency_score * 0.5))

    return {
        "confidence_score": int(confidence_score),
        "fluency_score": int(fluency_score),
        "communication_rating": int(communication_rating),
        "word_count": word_count,
        "wpm": round(wpm, 2),
        "pause_count": pauses,
        "filler_count": fillers,
    }
