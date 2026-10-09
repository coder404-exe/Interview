# ML Data Pipeline (Phase 3)

This document describes the data pipeline constructed for Phase 3 (Resume Intelligence NER Model Preparation). 

## Directory Structure
The ML pipeline uses the following directories inside `ml/`:
- `data/raw/`: Original downloaded datasets.
- `data/interim/`: Normalized/mapped datasets (JSONL format).
- `data/processed/`: Deduplicated and split datasets (train/val/test).
- `data/external/`: Instructions for manual downloads if necessary.
- `models/resume_ner/`: Where the trained model artifacts will live.
- `training/`: Training configs (`config.yaml`) and Jupyter notebooks.
- `evaluation/`: Scripts for evaluating baseline heuristic vs future ML models.
- `experiments/`: Experiment tracking and logs.
- `tests/`: Unit tests for data pipelining.

## Pipeline Steps

### 1. Ingestion (`ml/data/ingest.py`)
Downloads the `yashpwr/resume-ner-training-data` dataset from Hugging Face. The original dataset contains varied NER annotations. This script standardizes the annotations to a canonical format and maps the labels using `ml/data/label_mapping.json`. 

### 2. Cleaning and Splitting (`ml/data/clean_and_split.py`)
Reads the interim data and:
1. Deduplicates based on MD5 hashing of normalized text.
2. Removes empty records or records lacking any entities.
3. Splits data deterministically into 70% Train, 15% Validation, and 15% Test.
4. Generates dataset statistics at `ml/data/processed/dataset_report.json` and a markdown summary at `docs/dataset-report.md`.

### 3. Tokenization Prep (`ml/preprocessing/tokenizer_prep.py`)
Handles token-to-word alignment necessary for transformer-based NER models. It aligns entity spans to tokenized labels and handles special tokens.

### 4. Baseline Evaluation (`ml/evaluation/evaluate_baseline.py`)
Uses the heuristic Phase 2 parser to evaluate accuracy on the test set.

## Next Steps (Phase 4)
- Upload datasets to Colab.
- Execute training via `ml/training/train_resume_ner.ipynb`.
- Copy best model back to `ml/models/resume_ner/`.
