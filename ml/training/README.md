# Training in Google Colab

This directory contains instructions and the notebook for training the Resume NER model in Google Colab.

## 1. Data Preparation
Before opening Colab, ensure you have generated the processed dataset locally:
```bash
python ml/data/ingest.py
python ml/data/clean_and_split.py
```
This produces `train.jsonl`, `validation.jsonl`, and `test.jsonl` in `ml/data/processed/`.

## 2. Sync to Colab
Upload the `ml/data/processed/` folder to your Google Drive, or compress it and upload directly to the Colab environment.
Ensure `ml/training/config.yaml` is also available.

## 3. Training
Open `ml/training/train_resume_ner.ipynb` in Google Colab.
- Set hardware accelerator to **GPU** (T4 or higher).
- Follow the notebook cells to install dependencies, load the datasets, initialize the `Trainer`, and execute training.

**IMPORTANT: Do not execute model training in the local environment unless you have a dedicated GPU and sufficient memory.**

## 4. Export
After training, copy the best model checkpoint back to the local repository under `ml/models/resume_ner/`. 
The `ResumeNERModel` wrapper in `ml/inference/resume_ner_model.py` will automatically pick it up.
