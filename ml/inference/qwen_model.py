import os
import json
import logging
from .base import InterviewModel
from .schemas import QuestionGenerationInput, QuestionGenerationOutput
from .prompts import QUESTION_GENERATION_SYSTEM_PROMPT

logger = logging.getLogger(__name__)

class QwenInterviewModel(InterviewModel):
    def __init__(self, model_id_or_path: str = None):
        self.model_id_or_path = model_id_or_path or os.getenv("QWEN_MODEL_PATH", "Qwen/Qwen2.5-3B-Instruct")
        self.tokenizer = None
        self.model = None
        self._is_loaded = False

    def _load_model(self):
        if self._is_loaded:
            return
            
        logger.info(f"Loading model {self.model_id_or_path}...")
        try:
            import torch
            from transformers import AutoTokenizer, AutoModelForCausalLM, BitsAndBytesConfig
            
            self.tokenizer = AutoTokenizer.from_pretrained(self.model_id_or_path, use_fast=True)
            
            # Check for GPU
            device_map = "auto" if torch.cuda.is_available() else "cpu"
            
            # Use 4-bit quantization if GPU is available to save VRAM (like the RTX 4050)
            if torch.cuda.is_available():
                bnb_config = BitsAndBytesConfig(
                    load_in_4bit=True,
                    bnb_4bit_quant_type="nf4",
                    bnb_4bit_compute_dtype=torch.float16,
                    bnb_4bit_use_double_quant=True,
                )
                self.model = AutoModelForCausalLM.from_pretrained(
                    self.model_id_or_path,
                    quantization_config=bnb_config,
                    device_map=device_map,
                    dtype=torch.float16,
                )
            else:
                # CPU fallback
                self.model = AutoModelForCausalLM.from_pretrained(
                    self.model_id_or_path,
                    device_map="cpu",
                    torch_dtype=torch.float32,
                )
            self._is_loaded = True
            logger.info("Model loaded successfully.")
        except Exception as e:
            logger.error(f"Failed to load model {self.model_id_or_path}: {e}")
            raise RuntimeError(f"Model loading failed: {e}")

    def _clean_json_output(self, raw_output: str) -> str:
        """Attempt to clean the raw output to valid JSON using bounds extraction."""
        import re
        # Find the first '{' and the last '}'
        match = re.search(r'\{.*\}', raw_output, re.DOTALL)
        if match:
            return match.group(0)
        return raw_output.strip()

    def generate_question(self, context: QuestionGenerationInput) -> QuestionGenerationOutput:
        self._load_model()
        
        # Safely truncate overly long input components
        safe_resume = context.resume_context[:2000] if context.resume_context else ""
        safe_profile = str(context.candidate_profile)[:1000] if context.candidate_profile else ""
        
        user_prompt = f"Job Role: {context.job_role}\nInterview Type: {context.interview_type}\nDifficulty: {context.difficulty}\n"
        if context.topics:
            user_prompt += f"Topics: {', '.join(context.topics)}\n"
        if context.previous_questions:
            # We don't need full text for all previous questions, just the last few
            safe_prev = context.previous_questions[-5:]
            user_prompt += f"Previous Questions to avoid: {json.dumps(safe_prev)}\n"
        if safe_profile:
            user_prompt += f"Candidate Profile: {safe_profile}\n"
        if safe_resume:
            user_prompt += f"Resume Context: {safe_resume}\n"
            
        messages = [
            {"role": "system", "content": QUESTION_GENERATION_SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt}
        ]
        
        text = self.tokenizer.apply_chat_template(
            messages,
            tokenize=False,
            add_generation_prompt=True,
        )
        
        import torch
        model_inputs = self.tokenizer([text], return_tensors="pt").to(self.model.device)
        
        # Generation
        try:
            generated_ids = self.model.generate(
                **model_inputs,
                max_new_tokens=256,
                temperature=0.7,
                do_sample=True,
                pad_token_id=self.tokenizer.eos_token_id
            )
            
            generated_ids = [
                output_ids[len(input_ids):] for input_ids, output_ids in zip(model_inputs.input_ids, generated_ids)
            ]
            
            response_text = self.tokenizer.batch_decode(generated_ids, skip_special_tokens=True)[0]
        except Exception as e:
            raise RuntimeError(f"Model generation failed: {e}")
        
        # Parse output
        cleaned_json = self._clean_json_output(response_text)
        try:
            parsed_dict = json.loads(cleaned_json)
            return QuestionGenerationOutput(**parsed_dict)
        except json.JSONDecodeError as e:
            raise ValueError(f"Failed to parse JSON from model output. Cleaned text: {cleaned_json}. Error: {e}")
        except Exception as e:
            raise ValueError(f"Model output failed validation: {e}. Output was: {parsed_dict}")
