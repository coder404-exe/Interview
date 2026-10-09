import os
import torch

from datasets import load_from_disk
from transformers import (
    AutoTokenizer,
    AutoModelForCausalLM,
    BitsAndBytesConfig,
    TrainingArguments,
    Trainer,
    DataCollatorForLanguageModeling,
)
from peft import (
    LoraConfig,
    get_peft_model,
    prepare_model_for_kbit_training,
)


# ============================================================
# CONFIG
# ============================================================

MODEL_NAME = "Qwen/Qwen2.5-3B-Instruct"

DATASET_PATH = r".\ml\resume-ner-training-data\resume-ner-training-data"

OUTPUT_DIR = r".\ml\models\qwen-resume-lora"

MAX_LENGTH = 2048

EPOCHS = 3
LEARNING_RATE = 2e-4

BATCH_SIZE = 1
GRADIENT_ACCUMULATION_STEPS = 8

SEED = 42


# ============================================================
# GPU
# ============================================================

os.environ["PYTORCH_CUDA_ALLOC_CONF"] = "expandable_segments:True"

if not torch.cuda.is_available():
    raise RuntimeError("CUDA GPU not detected.")

print("=" * 60)
print("GPU")
print("=" * 60)

print("GPU:", torch.cuda.get_device_name(0))
print(
    "VRAM:",
    round(torch.cuda.get_device_properties(0).total_memory / 1024**3, 2),
    "GB",
)


# ============================================================
# DATASET
# ============================================================

print("\n" + "=" * 60)
print("DATASET")
print("=" * 60)

dataset = load_from_disk(DATASET_PATH)

dataset = dataset["train"]

print("Total examples:", len(dataset))


# ============================================================
# TRAIN / VALIDATION SPLIT
# ============================================================

split = dataset.train_test_split(
    test_size=0.05,
    seed=SEED,
)

train_dataset = split["train"]
eval_dataset = split["test"]

print("Training:", len(train_dataset))
print("Validation:", len(eval_dataset))


# ============================================================
# TOKENIZER
# ============================================================

print("\nLoading tokenizer...")

tokenizer = AutoTokenizer.from_pretrained(
    MODEL_NAME,
    use_fast=True,
)

if tokenizer.pad_token is None:
    tokenizer.pad_token = tokenizer.eos_token


# ============================================================
# FORMAT CHAT DATA
# ============================================================

def format_example(example):

    text = tokenizer.apply_chat_template(
        example["messages"],
        tokenize=False,
        add_generation_prompt=False,
    )

    return {"text": text}


print("Formatting dataset...")

train_dataset = train_dataset.map(
    format_example,
    remove_columns=train_dataset.column_names,
)

eval_dataset = eval_dataset.map(
    format_example,
    remove_columns=eval_dataset.column_names,
)


# ============================================================
# TOKENIZE
# ============================================================

def tokenize_function(example):

    return tokenizer(
        example["text"],
        truncation=True,
        max_length=MAX_LENGTH,
        padding=False,
    )


print("Tokenizing training data...")

train_dataset = train_dataset.map(
    tokenize_function,
    batched=True,
    remove_columns=["text"],
)

print("Tokenizing validation data...")

eval_dataset = eval_dataset.map(
    tokenize_function,
    batched=True,
    remove_columns=["text"],
)

print("Tokenization complete.")


# ============================================================
# 4-BIT QLORA
# ============================================================

print("\n" + "=" * 60)
print("LOADING QWEN IN 4-BIT")
print("=" * 60)

bnb_config = BitsAndBytesConfig(
    load_in_4bit=True,
    bnb_4bit_quant_type="nf4",
    bnb_4bit_compute_dtype=torch.float16,
    bnb_4bit_use_double_quant=True,
)

model = AutoModelForCausalLM.from_pretrained(
    MODEL_NAME,
    quantization_config=bnb_config,
    device_map={"": 0},
    dtype=torch.float16,
)

model.config.use_cache = False

model = prepare_model_for_kbit_training(model)


# ============================================================
# LoRA
# ============================================================

print("\nSetting up LoRA...")

lora_config = LoraConfig(
    r=16,
    lora_alpha=32,
    lora_dropout=0.05,
    bias="none",
    task_type="CAUSAL_LM",
    target_modules=[
        "q_proj",
        "k_proj",
        "v_proj",
        "o_proj",
        "gate_proj",
        "up_proj",
        "down_proj",
    ],
)

model = get_peft_model(
    model,
    lora_config,
)

model.print_trainable_parameters()


# ============================================================
# TRAINING ARGUMENTS
# ============================================================

training_args = TrainingArguments(

    output_dir=OUTPUT_DIR,

    num_train_epochs=EPOCHS,

    per_device_train_batch_size=BATCH_SIZE,
    per_device_eval_batch_size=1,

    gradient_accumulation_steps=GRADIENT_ACCUMULATION_STEPS,

    learning_rate=LEARNING_RATE,
    weight_decay=0.01,
    warmup_steps=500, 
    fp16=True,

    gradient_checkpointing=True,

    optim="paged_adamw_8bit",

    logging_steps=10,

    eval_strategy="epoch",
    save_strategy="epoch",

    save_total_limit=2,

    load_best_model_at_end=True,

    metric_for_best_model="eval_loss",
    greater_is_better=False,

    report_to="none",

    seed=SEED,

    dataloader_num_workers=0,

    remove_unused_columns=False,
)


# ============================================================
# DATA COLLATOR
# ============================================================

data_collator = DataCollatorForLanguageModeling(
    tokenizer=tokenizer,
    mlm=False,
)


# ============================================================
# TRAINER
# ============================================================

trainer = Trainer(
    model=model,
    args=training_args,
    train_dataset=train_dataset,
    eval_dataset=eval_dataset,
    data_collator=data_collator,
)


# ============================================================
# TRAIN
# ============================================================

print("\n" + "=" * 60)
print("🚀 READY TO START TRAINING")
print("=" * 60)

trainer.train()


# ============================================================
# SAVE
# ============================================================

print("\nSaving model...")

trainer.save_model(OUTPUT_DIR)
tokenizer.save_pretrained(OUTPUT_DIR)

print("\n" + "=" * 60)
print("✅ TRAINING COMPLETE")
print("=" * 60)

print("Model saved to:")
print(OUTPUT_DIR)