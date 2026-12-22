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
    audience: dict[str, str] = field(default_factory=dict)  # intent -> "user" | "admin" | "any"

    def audience_of(self, intent: str) -> str:
        return self.audience.get(intent, "user")

    def intents_for(self, role: str) -> dict[str, str]:
        """The intents a caller with this role may be routed to."""
        return {k: v for k, v in self.intents.items() if self.audience_of(k) in (role, "any")}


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
        audience={k: str(v) for k, v in raw.get("audience", {}).items()},
    )
    if config.fallback_intent not in config.intents:
        raise ValueError(f"fallback_intent {config.fallback_intent!r} is not in [intents]")
    unknown = set(config.skills) - set(config.intents)
    if unknown:
        raise ValueError(f"[skills] lists unknown intents: {sorted(unknown)}")
    if unknown := set(config.audience) - set(config.intents):
        raise ValueError(f"[audience] lists unknown intents: {sorted(unknown)}")
    if wrong := {k: v for k, v in config.audience.items() if v not in ("user", "admin", "any")}:
        raise ValueError(f"[audience] roles must be 'user', 'admin' or 'any': {wrong}")
    if config.audience_of(config.fallback_intent) != "any":
        raise ValueError("the fallback intent must be for 'any' role (add it to [audience])")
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
    access: dict[str, str] = field(default_factory=dict)  # tool -> "admin" | "user"

    def role_of(self, tool: str) -> str:
        return self.access.get(tool, "user")


def load_tool_registry_config(intents: set[str] | None = None) -> ToolRegistryConfig:
    raw = _read("tool_registry.config")
    config = ToolRegistryConfig(
        tools={k: list(v) for k, v in raw.get("tools", {}).items()},
        approval_tools={k: str(v) for k, v in raw.get("approval", {}).items()},
        access={k: str(v) for k, v in raw.get("access", {}).items()},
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


def check_tool_access(intent_config: IntentConfig, registry: ToolRegistryConfig) -> None:
    """An intent for customers may not offer an admin tool, and an admin intent may not offer a customer tool."""
    if wrong := {t: r for t, r in registry.access.items() if r not in ("admin", "user")}:
        raise ValueError(f"tool_registry.config [access] roles must be 'admin' or 'user': {wrong}")
    offered = {t for names in registry.tools.values() for t in names}
    if unused := set(registry.access) - offered:
        raise ValueError(f"tool_registry.config [access] lists tools no intent offers (typo?): {sorted(unused)}")
    for intent, names in registry.tools.items():
        audience = intent_config.audience_of(intent)
        for tool in names:
            role = registry.role_of(tool)
            if audience == "user" and role == "admin":
                raise ValueError(f"intent {intent!r} is for customers but offers the admin tool {tool!r}")
            if audience == "admin" and role != "admin":
                raise ValueError(f"intent {intent!r} is for admins but offers {tool!r}, which is not marked admin in [access]")
            if audience == "any" and role == "admin":
                raise ValueError(f"intent {intent!r} is for any role but offers the admin tool {tool!r}")

