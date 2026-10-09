import json
from pathlib import Path
import pytest
from ml.data.clean_and_split import clean_and_deduplicate, hash_text
from ml.data.ingest import standardize_labels

def test_hash_text():
    text1 = "This is a resume"
    text2 = "This  is a   resume"
    assert hash_text(text1) == hash_text(text2)

def test_clean_and_deduplicate():
    records = [
        {"text": "", "entities": []}, # Empty
        {"text": "Python developer", "entities": []}, # No entities
        {"text": "Java developer", "entities": [{"label": "SKILL", "start": 0, "end": 4}]},
        {"text": "Java developer", "entities": [{"label": "SKILL", "start": 0, "end": 4}]} # Duplicate
    ]
    
    cleaned, stats = clean_and_deduplicate(records)
    assert len(cleaned) == 1
    assert stats["removed_empty"] == 1
    assert stats["removed_no_entities"] == 1
    assert stats["removed_duplicates"] == 1
    assert stats["retained"] == 1

def test_standardize_labels():
    mapping = {"Skills": "SKILL", "University": "EDUCATION"}
    entities = [
        {"label": "Skills", "text": "Python"},
        {"label": "Unknown", "text": "Something"},
        {"label": "University", "text": "MIT"}
    ]
    norm = standardize_labels(entities, mapping)
    
    assert norm[0]["label"] == "SKILL"
    assert norm[1]["label"] == "Unknown"
    assert norm[2]["label"] == "EDUCATION"
