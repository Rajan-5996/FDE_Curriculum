"""Loaders for `intent.config` and `worker.config` (TOML files in this folder)."""

import tomllib
from dataclasses import dataclass, field
from pathlib import Path

CONFIG_DIR = Path(__file__).resolve().parent
PACKAGE_DIR = CONFIG_DIR.parents[1]


def _read(name: str) -> dict:
    with open(CONFIG_DIR / name, "rb") as f:
        return tomllib.load(f)


@dataclass(frozen=True)
class IntentConfig:
    model_dir: Path
    onnx: str
    intra_op_threads: int
    max_concurrency: int
    question: str
    min_confidence: float
    fallback_intent: str
    intents: dict[str, str]
    skills: dict[str, str]


@dataclass(frozen=True)
class WorkerConfig:
    model_name: str
    max_tokens: int
    temperature: float
    request_timeout_seconds: float
    keep_recent_messages: int
    compress_after_messages: int
    summary_max_tokens: int
    recursion_limit: int
    intent_notes: dict[str, str] = field(default_factory=dict)


def load_intent_config() -> IntentConfig:
    raw = _read("intent.config")
    config = IntentConfig(
        model_dir=PACKAGE_DIR / raw["model"]["path"],
        onnx=raw["model"]["onnx"],
        intra_op_threads=int(raw["model"].get("intra_op_threads", 4)),
        max_concurrency=int(raw["runtime"]["max_concurrency"]),
        question=raw["routing"]["question"],
        min_confidence=float(raw["routing"]["min_confidence"]),
        fallback_intent=raw["routing"]["fallback_intent"],
        intents=dict(raw["intents"]),
        skills=dict(raw.get("skills", {})),
    )
    if config.fallback_intent not in config.intents:
        raise ValueError(f"fallback_intent {config.fallback_intent!r} is not in [intents]")
    unknown = set(config.skills) - set(config.intents)
    if unknown:
        raise ValueError(f"[skills] lists unknown intents: {sorted(unknown)}")
    return config


def load_worker_config() -> WorkerConfig:
    raw = _read("worker.config")
    gen = raw["generation"]
    return WorkerConfig(
        model_name=raw["model"]["name"],
        max_tokens=int(gen["max_tokens"]),
        temperature=float(gen["temperature"]),
        request_timeout_seconds=float(gen["request_timeout_seconds"]),
        keep_recent_messages=int(raw["context"]["keep_recent_messages"]),
        compress_after_messages=int(raw["context"]["compress_after_messages"]),
        summary_max_tokens=int(raw["context"]["summary_max_tokens"]),
        recursion_limit=int(raw["agent"]["recursion_limit"]),
        intent_notes=dict(raw.get("intent_notes", {})),
    )


@dataclass(frozen=True)
class ToolRegistryConfig:
    tools: dict[str, list[str]]
    approval_tools: dict[str, str] = field(default_factory=dict) 


def load_tool_registry_config(intents: set[str] | None = None) -> ToolRegistryConfig:
    raw = _read("tool_registry.config")
    config = ToolRegistryConfig(
        tools={k: list(v) for k, v in raw.get("tools", {}).items()},
        approval_tools={k: str(v) for k, v in raw.get("approval", {}).items()},
    )
    if intents is not None and (unknown := set(config.tools) - intents):
        raise ValueError(f"tool_registry.config lists unknown intents: {sorted(unknown)}")
    offered = {name for names in config.tools.values() for name in names}
    if wrong := {t: r for t, r in config.approval_tools.items() if r not in ("admin", "user")}:
        raise ValueError(f"tool_registry.config [approval] roles must be 'admin' or 'user': {wrong}")
    if unused := set(config.approval_tools) - offered:
        raise ValueError(
            f"tool_registry.config [approval] lists tools no intent offers (typo?): {sorted(unused)}"
        )
    return config
