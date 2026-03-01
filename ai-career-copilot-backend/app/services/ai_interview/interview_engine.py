from typing import List, Dict


TECHNICAL_QUESTIONS: List[Dict[str, str]] = [
    {
        "id": "q1",
        "question": "Can you explain the difference between synchronous and asynchronous programming?",
    },
    {
        "id": "q2",
        "question": "What is REST and how does it differ from GraphQL?",
    },
    {
        "id": "q3",
        "question": "How would you design a scalable API for a high-traffic application?",
    },
    {
        "id": "q4",
        "question": "Explain the concept of database indexing and when to use it.",
    },
    {
        "id": "q5",
        "question": "What are common techniques to optimize web application performance?",
    },
    {
        "id": "q6",
        "question": "Can you describe the MVC pattern and where you have used it?",
    },
    {
        "id": "q7",
        "question": "How do you handle authentication and authorization in web applications?",
    },
    {
        "id": "q8",
        "question": "What is the difference between SQL and NoSQL databases?",
    },
    {
        "id": "q9",
        "question": "Explain the concept of CI/CD and tools you have used for it.",
    },
    {
        "id": "q10",
        "question": "How do you ensure code quality and maintainability in large projects?",
    },
    # Additional questions to improve capability
    {
        "id": "q11",
        "question": "Can you explain what Docker is and how it differs from traditional virtual machines?",
    },
    {
        "id": "q12",
        "question": "What are microservices, and what are their main advantages and disadvantages?",
    }
]


def get_all_questions() -> List[Dict[str, str]]:
    return TECHNICAL_QUESTIONS


def get_question_by_index(index: int) -> Dict[str, str] | None:
    if 0 <= index < len(TECHNICAL_QUESTIONS):
        return TECHNICAL_QUESTIONS[index]
    return None


def get_total_questions() -> int:
    return len(TECHNICAL_QUESTIONS)
