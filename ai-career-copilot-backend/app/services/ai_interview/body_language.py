from __future__ import annotations
from typing import Dict

def analyze_body_language(
    face_visible: bool,
    head_movement_level: float,
    eyes_closed: bool = False
) -> Dict[str, float | int | bool]:
    # Face visibility is critical
    visibility_score = 95 if face_visible else 20

    # Fine-tuned head movement thresholds based on natural conversational movement
    if head_movement_level < 0.02:
        # Too little movement (robotic/frozen)
        movement_score = 40
    elif 0.02 <= head_movement_level <= 0.15:
        # Subtle, attentive movement
        movement_score = 95
    elif 0.15 < head_movement_level <= 0.4:
        # Moderate movement (expressive)
        movement_score = 80
    elif 0.4 < head_movement_level <= 0.8:
        # High movement (squinting, moving around a lot)
        movement_score = 50
    else:
        # Chaotic movement
        movement_score = 25

    # More heavily weighted towards visibility being a prerequisite
    if not face_visible:
        body_language_score = 20
    else:
        body_language_score = int((visibility_score * 0.4) + (movement_score * 0.6))
        
    # Eyes closed penalty
    if eyes_closed and face_visible:
        body_language_score = max(10, body_language_score - 30)

    return {
        "face_visible": face_visible,
        "head_movement_level": round(head_movement_level, 3),
        "eyes_closed": eyes_closed,
        "visibility_score": visibility_score,
        "movement_score": movement_score,
        "body_language_score": body_language_score,
    }
