"""Laya decision model (ONNX): scores the options of a multiple-choice question.

Input format follows the model authors' `build_sequence` (convaiinnovations/laya, rl_common.py):
    [CLS] choice question: {question} [SEP] [MASK] opt0 [MASK] opt1 ... [SEP] {state} [SEP]
and the model returns one logit per [MASK] marker.
"""

import asyncio
import json
import math
from dataclasses import dataclass

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

from module_10.agent.config import IntentConfig


@dataclass(frozen=True)
class Choice:
    label: str
    confidence: float
    probabilities: dict[str, float]


class LayaModel:
    def __init__(self, config: IntentConfig) -> None:
        folder = config.model_dir
        raw = json.loads((folder / "config.json").read_text(encoding="utf-8"))
        laya = raw["laya"]
        self.max_len: int = laya["max_len"]
        self.head_max_len: int = laya["head_max_len"]
        self.max_option_tokens: int = laya["max_option_tokens"]
        self.temperature: float = laya["temperature"][laya["qtypes"]["choice"]]
        self.qtype: int = laya["qtypes"]["choice"]
        self.cls_id, self.sep_id, self.mask_id = raw["cls_token_id"], raw["sep_token_id"], raw["mask_token_id"]

        self.tokenizer = Tokenizer.from_file(str(folder / "tokenizer.json"))
        self.mask_token = self.tokenizer.id_to_token(self.mask_id)

        options = ort.SessionOptions()
        options.intra_op_num_threads = config.intra_op_threads
        self.session = ort.InferenceSession(
            str(folder / config.onnx), options, providers=["CPUExecutionProvider"]
        )
        self._slots = asyncio.Semaphore(config.max_concurrency)

    def _encode(self, text: str) -> list[int]:
        return self.tokenizer.encode(text, add_special_tokens=False).ids

    def _build(self, state: str, question: str, options: list[str]) -> tuple[list[int], list[int]]:
        mask = self.mask_token
        head = self._encode(f"choice question: {question.replace(mask, ' ')}")
        option_ids = [
            [self.mask_id] + self._encode(" " + text.replace(mask, " "))[: self.max_option_tokens]
            for text in options
        ]
        budget = self.head_max_len - sum(len(o) for o in option_ids)
        if budget < 16:
            per = max(4, (self.head_max_len - 16) // max(1, len(option_ids)))
            option_ids = [o[:per] for o in option_ids]
            budget = self.head_max_len - sum(len(o) for o in option_ids)
        head = head[: max(8, budget)]

        ids = [self.cls_id] + head + [self.sep_id]
        markers = []
        for option in option_ids:
            markers.append(len(ids))
            ids.extend(option)
        ids.append(self.sep_id)
        room = max(0, self.max_len - len(ids) - 1)
        ids = ids + self._encode(state.replace(mask, " "))[:room] + [self.sep_id]
        return ids[: self.max_len], [m for m in markers if m < self.max_len]

    def _choose(self, state: str, question: str, options: dict[str, str]) -> Choice:
        labels = list(options)
        texts = [f"{name}: {desc}" if desc else name for name, desc in options.items()]
        ids, markers = self._build(state, question, texts)
        if len(markers) != len(labels):
            raise ValueError("options do not fit in the model's head budget")

        logits = self.session.run(
            ["logits"],
            {
                "input_ids": np.array([ids], dtype=np.int64),
                "attention_mask": np.ones((1, len(ids)), dtype=np.int64),
                "marker_pos": np.array([markers], dtype=np.int64),
                "marker_mask": np.ones((1, len(markers)), dtype=bool),
                "qtype": np.array([self.qtype], dtype=np.int64),
            },
        )[0][0][: len(labels)]

        z = logits / self.temperature
        p = np.exp(z - z.max())
        p = p / p.sum()
        k = len(labels)
        entropy = float(-(p * np.log(np.clip(p, 1e-12, 1))).sum())
        confidence = 1.0 if k < 2 else 1 - entropy / math.log(k)
        return Choice(
            label=labels[int(p.argmax())],
            confidence=round(confidence, 4),
            probabilities={name: round(float(v), 4) for name, v in zip(labels, p)},
        )

    async def choose(self, state: str, question: str, options: dict[str, str]) -> Choice:
        async with self._slots:
            return await asyncio.to_thread(self._choose, state, question, options)
