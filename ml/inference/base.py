from abc import ABC, abstractmethod
from .schemas import QuestionGenerationInput, QuestionGenerationOutput

class InterviewModel(ABC):
    @abstractmethod
    def generate_question(self, context: QuestionGenerationInput) -> QuestionGenerationOutput:
        pass
