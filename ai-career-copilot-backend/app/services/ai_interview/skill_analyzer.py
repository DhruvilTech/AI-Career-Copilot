from __future__ import annotations
from typing import Dict, List, Tuple
import difflib

from .interview_engine import TECHNICAL_QUESTIONS

# Extended map with synonyms and related terms to improve accuracy
KEYWORD_MAP: Dict[str, List[str]] = {
    "q1": ["blocking", "non-blocking", "event loop", "callback", "async", "thread", "concurrency", "await", "promise", "synchronous"],
    "q2": ["resource", "endpoint", "graphql", "rest", "http", "query", "mutation", "stateless", "json", "xml", "api"],
    "q3": ["scalable", "load balancer", "cache", "horizontal", "vertical", "microservice", "sharding", "distributed", "replication", "cdn"],
    "q4": ["index", "b-tree", "lookup", "query", "performance", "primary key", "foreign key", "scan", "optimize", "hash"],
    "q5": ["caching", "bundle", "minify", "lazy loading", "cdn", "compression", "gzip", "tree shaking", "webpack", "image optimization"],
    "q6": ["model", "view", "controller", "separation of concerns", "mvc", "data", "ui", "logic", "architecture"],
    "q7": ["jwt", "oauth", "session", "token", "authentication", "authorization", "roles", "rbac", "cookie", "bcrypt", "hash"],
    "q8": ["sql", "nosql", "relational", "document", "schema", "join", "acid", "base", "mongo", "postgres", "table", "collection"],
    "q9": ["pipeline", "ci", "cd", "deployment", "github actions", "jenkins", "gitlab", "automate", "test", "build", "docker"],
    "q10": ["testing", "refactor", "code review", "linting", "modular", "solid", "dry", "unit test", "integration", "coverage"],
    "q11": ["container", "image", "vm", "virtual machine", "docker", "isolate", "lightweight", "kernel", "os", "kubernetes"],
    "q12": ["monolith", "independent", "service", "deploy", "scale", "complexity", "network", "latency", "failure", "module"]
}

def analyze_skill_for_answer(question_id: str, transcript: str) -> Dict[str, object]:
    transcript_lower = transcript.lower()
    words = [w for w in transcript_lower.replace(",", "").replace(".", "").split() if w]
    
    # Cap length factor around 100-120 words for a more detailed answer
    length_factor = min(1.0, len(words) / 100.0)

    keywords = KEYWORD_MAP.get(question_id, [])
    
    # Advanced matching: fuzzy matching for slight mishears or variations by Speech-to-Text
    matched_keywords = set()
    for kw in keywords:
        # direct substring match
        if kw in transcript_lower:
            matched_keywords.add(kw)
        else:
            # check token matching if exact string wasn't found
            kw_tokens = kw.split()
            if len(kw_tokens) == 1:
                matches = difflib.get_close_matches(kw, words, n=1, cutoff=0.8)
                if matches:
                    matched_keywords.add(kw)
    
    matched_list = list(matched_keywords)
    keyword_coverage = len(matched_keywords) / max(1, len(keywords))

    # Skill score: weights: 75% coverage, 25% length
    base_score = (keyword_coverage * 0.75 + length_factor * 0.25) * 100
    
    # Give a small boost for very long descriptive answers
    if len(words) > 120 and keyword_coverage > 0.4:
        base_score += 10
        
    skill_score = int(max(0, min(100, base_score)))

    strong_areas = matched_list
    weak_areas = [kw for kw in keywords if kw not in matched_keywords]

    question_text = next(
        (q["question"] for q in TECHNICAL_QUESTIONS if q["id"] == question_id),
        "",
    )

    return {
        "question_id": question_id,
        "question": question_text,
        "skill_score": skill_score,
        "strong_areas": strong_areas,
        "weak_areas": weak_areas,
        "keyword_coverage": round(keyword_coverage, 2),
        "answer_length_words": len(words),
    }

def aggregate_skill_results(per_question_results: List[Dict[str, object]]) -> Tuple[int, List[str], List[str]]:
    if not per_question_results:
        return 0, [], []

    total_score = 0
    strong: List[str] = []
    weak: List[str] = []

    for res in per_question_results:
        total_score += int(res.get("skill_score", 0))
        strong.extend(res.get("strong_areas", []))
        weak.extend(res.get("weak_areas", []))

    avg_skill = int(total_score / len(per_question_results))

    def dedup(items: List[str]) -> List[str]:
        seen = set()
        out = []
        for item in items:
            if item not in seen:
                seen.add(item)
                out.append(item)
        return out

    return avg_skill, dedup(strong), dedup(weak)
