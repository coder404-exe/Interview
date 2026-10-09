import logging
from typing import Dict, List, Any
import os

logger = logging.getLogger(__name__)

class ResumeNERModel:
    """
    Interface for the future trained Hugging Face NER model.
    Currently acts as a boundary that falls back to heuristic extraction,
    ensuring Phase 2 code is untouched until the model is ready.
    """
    def __init__(self, model_path: str = None):
        self.model_path = model_path
        self.is_loaded = False
        
        if self.model_path and os.path.exists(self.model_path):
            self._load_model()
        else:
            logger.info("Custom NER model not found/loaded. Using fallback heuristic.")
            
    def _load_model(self):
        """Load transformer model pipeline here (Future Phase)"""
        # from transformers import pipeline
        # self.nlp = pipeline("ner", model=self.model_path, aggregation_strategy="simple")
        self.is_loaded = True
        logger.info(f"Loaded custom model from {self.model_path}")

    def predict(self, text: str) -> Dict[str, Any]:
        """
        Predict entities. If model not loaded, returns empty structure 
        which signals the caller to use heuristics.
        """
        if not self.is_loaded:
            return None
            
        # Example future implementation:
        # results = self.nlp(text)
        # Process results to match expected schema...
        
        return {
            "education": [],
            "experience": [],
            "projects": [],
            "skills": []
        }
