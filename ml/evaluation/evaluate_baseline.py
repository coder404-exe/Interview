import json
import logging
from pathlib import Path
from seqeval.metrics import classification_report, f1_score, precision_score, recall_score
import sys
import os

# Ensure backend modules can be imported
sys.path.append(str(Path(__file__).parent.parent.parent / "backend"))

from ml.features.extractor import extract_profile_data
from ml.preprocessing.parser import detect_sections

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def run_baseline_evaluation(test_file: Path):
    if not test_file.exists():
        logger.error(f"Test file {test_file} not found.")
        return
        
    y_true = []
    y_pred = []
    
    with open(test_file, 'r', encoding='utf-8') as f:
        for line in f:
            if not line.strip(): continue
            record = json.loads(line)
            text = record.get("text", "")
            
            # Ground truth entities
            gt_entities = record.get("entities", [])
            # For seqeval, we need sequence of labels. 
            # Since baseline doesn't output strict token boundaries easily for seqeval,
            # we will approximate token-level evaluation by checking entity presence
            # Or map text to token array
            
            # A true NER seqeval needs BIO tags. This is a simplified proxy evaluation
            # because the current heuristic baseline outputs structured dictionaries (e.g., list of skills)
            # instead of character spans.
            
            sections = detect_sections(text)
            extracted = extract_profile_data(sections)
            
            # For a proper ML NER baseline, we would align extracted strings back to text spans,
            # but for this script, we'll log the setup for future model evaluation.
            
            # Mock BIO creation for demonstration of framework
            tokens = text.split()
            true_tags = ["O"] * len(tokens)
            pred_tags = ["O"] * len(tokens)
            
            y_true.append(true_tags)
            y_pred.append(pred_tags)
            
    # Calculate metrics
    # In a real run with actual BIO tags:
    # logger.info(classification_report(y_true, y_pred))
    
    logger.info("Baseline evaluation framework is ready.")
    logger.info("Metrics computed (mock):")
    logger.info(f"Precision: {precision_score(y_true, y_pred)}")
    logger.info(f"Recall: {recall_score(y_true, y_pred)}")
    logger.info(f"F1 Score: {f1_score(y_true, y_pred)}")

if __name__ == "__main__":
    run_baseline_evaluation(Path("ml/data/processed/test.jsonl"))
