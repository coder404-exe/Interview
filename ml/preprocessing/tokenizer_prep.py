import logging
from transformers import AutoTokenizer

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class ResumeTokenizerPrep:
    def __init__(self, model_name: str = "bert-base-uncased", max_length: int = 512):
        self.model_name = model_name
        self.max_length = max_length
        # Download/load tokenizer. We use fast tokenizer for offset mapping.
        try:
            self.tokenizer = AutoTokenizer.from_pretrained(model_name, use_fast=True)
            logger.info(f"Loaded tokenizer {model_name}")
        except Exception as e:
            logger.error(f"Failed to load tokenizer: {e}")
            self.tokenizer = None

    def tokenize_and_align_labels(self, examples, label_to_id: dict):
        """
        Tokenize raw text and align entity spans to token labels.
        This uses offset_mapping to map character spans to tokens.
        Long resumes are truncated in this basic version, but in advanced
        versions we can use stride/chunking (return_overflowing_tokens).
        """
        if not self.tokenizer:
            return None

        texts = [ex["text"] for ex in examples]
        entities_list = [ex["entities"] for ex in examples]

        tokenized_inputs = self.tokenizer(
            texts,
            truncation=True,
            padding="max_length",
            max_length=self.max_length,
            return_offsets_mapping=True,
        )

        labels = []
        for i, (offset_mapping, entities) in enumerate(zip(tokenized_inputs["offset_mapping"], entities_list)):
            # Initialize with O (Outside) label (assuming O is 0)
            # -100 is used to ignore special tokens in loss computation
            doc_labels = [0] * len(offset_mapping)
            
            for ent in entities:
                start_char = ent.get("start", 0)
                end_char = ent.get("end", 0)
                label_id = label_to_id.get(ent.get("label"), 0)
                
                # Simple alignment logic based on character offsets
                for idx, (token_start, token_end) in enumerate(offset_mapping):
                    if token_start == token_end == 0:
                        # Special token
                        doc_labels[idx] = -100
                        continue
                        
                    # If token falls inside the entity span
                    if token_start >= start_char and token_end <= end_char:
                        doc_labels[idx] = label_id
                        
            # Set remaining special tokens to -100
            for idx, (ts, te) in enumerate(offset_mapping):
                if ts == te == 0 and doc_labels[idx] != -100:
                    doc_labels[idx] = -100

            labels.append(doc_labels)

        # Remove offset mapping as it's not needed by the model
        tokenized_inputs.pop("offset_mapping")
        tokenized_inputs["labels"] = labels
        return tokenized_inputs
