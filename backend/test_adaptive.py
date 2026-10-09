
import json

from app.services.adaptive_service import (
    adaptive_interview_service
)

research = {
    "company": "Microsoft",
    "role": "Software Engineer",
    "jdStatus": "not_verified",

    "candidate_profile": {
        "name": "Arav",
        "skills": [
            "Python",
            "Java",
            "React",
            "SQL",
            "Machine Learning"
        ],
        "projects": [
            {
                "name": "AI Interview Preparation System",
                "technologies": [
                    "Python",
                    "React",
                    "RAG",
                    "Gemini"
                ]
            }
        ]
    },

    "suggestedQuestions": [
        {
            "question": "How does semantic retrieval work in your RAG project?",
            "category": "Project",
            "difficulty": "Medium"
        },
        {
            "question": "How would you detect a cycle in a linked list?",
            "category": "Coding",
            "difficulty": "Medium"
        }
    ]
}

history = []

state = {
    "stage": "introduction",
    "questionCount": 0
}


def run_test(label):

    print("\n" + "=" * 65)
    print(label)
    print("=" * 65)

    result = adaptive_interview_service.next_question(
        company="Microsoft",
        role="Software Engineer",
        duration=10,
        conversation_history=history,
        research=research,
        adaptive_state=state,
        remaining_seconds=540
    )

    print(json.dumps(
        result,
        indent=2,
        ensure_ascii=False
    ))

    history.append({
        "role": "model",
        "text": result["question"]
    })

    state["questionCount"] += 1

    return result


# TEST 1: Personalized opening

run_test("TEST 1: Personalized opening question")


# TEST 2: Candidate name mismatch

history.append({
    "role": "user",
    "text": (
        "Hello, my name is Vaibhav. "
        "I am an engineering student with experience "
        "in Python and machine learning."
    )
})

run_test("TEST 2: Resume name mismatch")


# TEST 3: Clarification

history.append({
    "role": "user",
    "text": (
        "Yes, Arav is the name on a sample resume. "
        "My actual name is Vaibhav. "
        "I have worked on a plant disease detection "
        "project using machine learning."
    )
})

state["stage"] = "core"

run_test("TEST 3: Sample resume clarification")


# TEST 4: Technical follow-up

history.append({
    "role": "user",
    "text": (
        "I used a convolutional neural network "
        "to classify plant leaf images. "
        "I resized the images and divided the "
        "dataset into training and testing sets."
    )
})

state["stage"] = "technical"

run_test("TEST 4: Adaptive technical follow-up")

print("\nAll four test requests completed.")
