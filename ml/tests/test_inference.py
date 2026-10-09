import pytest
import json
from unittest.mock import patch, MagicMock

from ml.inference.schemas import QuestionGenerationInput, QuestionGenerationOutput
from ml.inference.qwen_model import QwenInterviewModel
from ml.inference.prompts import QUESTION_GENERATION_SYSTEM_PROMPT

def test_question_generation_input_schema():
    data = {
        "interview_type": "technical",
        "job_role": "Backend Engineer",
        "difficulty": "hard",
        "topics": ["Python", "Databases"]
    }
    input_obj = QuestionGenerationInput(**data)
    assert input_obj.interview_type == "technical"
    assert input_obj.difficulty == "hard"
    assert "Python" in input_obj.topics
    assert input_obj.resume_context is None

def test_question_generation_output_schema():
    data = {
        "question": "Explain how indexes work in PostgreSQL.",
        "question_type": "technical",
        "difficulty": "hard",
        "topic": "Databases",
        "expected_criteria": ["B-trees", "scan performance"]
    }
    output_obj = QuestionGenerationOutput(**data)
    assert output_obj.question_type == "technical"

def test_missing_required_fields_schema():
    with pytest.raises(ValueError):
        QuestionGenerationInput(interview_type="technical") # missing job_role
    
    with pytest.raises(ValueError):
        QuestionGenerationOutput(question="Hello?") # missing others

class MockTokenizer:
    eos_token_id = 1
    def apply_chat_template(self, messages, tokenize, add_generation_prompt):
        return "mocked_prompt"
    
    def __call__(self, text, return_tensors):
        mock_inputs = MagicMock()
        mock_inputs.to.return_value = MagicMock(input_ids=[[1, 2, 3]])
        return mock_inputs
        
    def batch_decode(self, generated_ids, skip_special_tokens):
        # We simulate the model returning a JSON string
        return ['{"question": "test?", "question_type": "tech", "difficulty": "easy", "topic": "test", "expected_criteria": ["ans"]}']

class MockModel:
    device = "cpu"
    def generate(self, **kwargs):
        return [[1, 2, 3, 4, 5]] # 4, 5 are generated

@patch.object(QwenInterviewModel, '_load_model')
def test_valid_model_output(mock_load_model):
    model = QwenInterviewModel("test-path")
    model.tokenizer = MockTokenizer()
    model.model = MockModel()
    model._is_loaded = True
    
    input_data = QuestionGenerationInput(interview_type="technical", job_role="Dev")
    output = model.generate_question(input_data)
    
    assert output.question == "test?"
    assert output.topic == "test"
    assert len(output.expected_criteria) == 1

@patch.object(QwenInterviewModel, '_load_model')
def test_invalid_model_output_json(mock_load_model):
    class BadTokenizer(MockTokenizer):
        def batch_decode(self, generated_ids, skip_special_tokens):
            return ["I'm sorry, I can't do that."]
            
    model = QwenInterviewModel("test-path")
    model.tokenizer = BadTokenizer()
    model.model = MockModel()
    model._is_loaded = True
    
    input_data = QuestionGenerationInput(interview_type="technical", job_role="Dev")
    
    with pytest.raises(ValueError, match="Failed to parse JSON"):
        model.generate_question(input_data)

@patch('builtins.__import__')
def test_model_loading_failure(mock_import):
    # Mock import to simulate import error
    mock_import.side_effect = Exception("Download failed")
    
    model = QwenInterviewModel("test-path")
    with pytest.raises(RuntimeError, match="Model loading failed: Download failed"):
        model._load_model()



def test_clean_json_output_robust():
    model = QwenInterviewModel()
    
    # Test markdown wrapper
    raw1 = "```json\n{\"test\": 1}\n```"
    assert model._clean_json_output(raw1) == "{\"test\": 1}"
    
    # Test conversational wrapper
    raw2 = "Sure, here is the generated question:\n{\"test\": 2}\nGood luck!"
    assert model._clean_json_output(raw2) == "{\"test\": 2}"
    
    # Test embedded json
    raw3 = "Some garbage { \"a\": 1, \"b\": { \"c\": 2 } } more garbage"
    assert model._clean_json_output(raw3) == "{ \"a\": 1, \"b\": { \"c\": 2 } }"

@patch.object(QwenInterviewModel, '_load_model')
def test_input_length_handling(mock_load_model):
    # Test that overly long inputs don't crash or get passed fully to tokenizer
    class SpyTokenizer(MockTokenizer):
        def apply_chat_template(self, messages, tokenize, add_generation_prompt):
            # Inspect what is being passed
            self.last_user_prompt = messages[1]['content']
            return "mocked_prompt"
            
    model = QwenInterviewModel("test-path")
    model.tokenizer = SpyTokenizer()
    model.model = MockModel()
    model._is_loaded = True
    
    # Huge resume context
    huge_resume = "word " * 10000 
    # 10 previous questions
    prev_qs = ["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8", "q9", "q10"]
    
    input_data = QuestionGenerationInput(
        interview_type="technical", 
        job_role="Dev",
        resume_context=huge_resume,
        previous_questions=prev_qs
    )
    model.generate_question(input_data)
    
    last_prompt = model.tokenizer.last_user_prompt
    
    # Verify truncation
    assert "word" in last_prompt
    # Resume shouldn't be fully included (truncated to 2000 chars)
    assert len(last_prompt) < 3000 
    
    # Verify only last 5 previous questions were included
    assert "q1\"" not in last_prompt
    assert "q6\"" in last_prompt

