"""Download the models in `MODELS` into `src/module_10/models/<name>/`.

Every file in the Hugging Face repo's `onnx_folder` is downloaded as the provider ships it,
plus `tokenizer.json` and `config.json` from the repo root when that folder lacks them.
Complete models are skipped. Downloads are staged in a temp folder and moved into place
only when complete.

Usage:
    uv run python -m module_10.scripts.download_models [--only <name>] [--force]
"""

import argparse
import json
import os
import shutil
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path

from huggingface_hub import HfApi, hf_hub_download

from module_10.scripts.model_specs import MODELS, ModelSpec

MODELS_DIR = Path(__file__).resolve().parents[1] / "models"
MANIFEST = MODELS_DIR / "manifest.json"
ROOT_FALLBACK = ("tokenizer.json", "config.json")
DEFAULT_ENDPOINT = "https://huggingface.co"


@dataclass(frozen=True)
class Plan:
    """The resolved revision and the (path in repo, path in model folder) pairs to fetch."""

    revision: str
    files: list[tuple[str, str]]


def resolve_plan(api: HfApi, spec: ModelSpec, recorded: str | None, force: bool) -> Plan:
    """Work out which files make up the model, at which revision."""
    revision = spec.revision or (None if force else recorded) or api.model_info(spec.repo).sha
    repo_files = sorted(api.list_repo_files(spec.repo, revision=revision))
    prefix = f"{spec.onnx_folder}/" if spec.onnx_folder else ""
    files = [
        (path, path.removeprefix(prefix))
        for path in repo_files
        if path.startswith(prefix) and (prefix or "/" not in path)
    ]
    if not any(local.endswith(".onnx") for _, local in files):
        raise FileNotFoundError(f"no .onnx file in {spec.repo}/{prefix}@{revision[:8]}")
    present = {local for _, local in files}
    files += [(name, name) for name in ROOT_FALLBACK if name not in present and name in repo_files]
    return Plan(revision, files)


def missing(folder: Path, plan: Plan) -> list[str]:
    """Return the planned files that `folder` lacks or has empty."""
    return [
        local
        for _, local in plan.files
        if not (folder / local).is_file() or (folder / local).stat().st_size == 0
    ]


def fetch(spec: ModelSpec, plan: Plan, staged: Path, cache: Path, endpoint: str) -> None:
    """Download the planned files from Hugging Face into `staged`."""
    cache.mkdir(parents=True, exist_ok=True)
    for source, local in plan.files:
        print(f"  {spec.repo}/{source}", flush=True)
        fetched = hf_hub_download(
            spec.repo, source, revision=plan.revision, local_dir=cache, endpoint=endpoint
        )
        (staged / local).parent.mkdir(parents=True, exist_ok=True)
        shutil.move(fetched, staged / local)


def install(spec: ModelSpec, folder: Path, plan: Plan, reuse: bool, endpoint: str) -> None:
    """Build the model folder in a temp folder, then swap it in as `folder`.

    With `reuse`, files already in `folder` are copied over instead of re-downloaded.
    """
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=MODELS_DIR, prefix=f".{spec.name}-") as tmp:
        cache, staged = Path(tmp) / "cache", Path(tmp) / spec.name
        staged.mkdir()
        todo = plan
        if reuse:
            absent = set(missing(folder, plan))
            for _, local in plan.files:
                if local not in absent:
                    (staged / local).parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(folder / local, staged / local)
            todo = Plan(plan.revision, [pair for pair in plan.files if pair[1] in absent])
        fetch(spec, todo, staged, cache, endpoint)
        if still_missing := missing(staged, plan):
            raise ValueError(f"download incomplete: {', '.join(still_missing)}")
        if folder.exists():
            shutil.rmtree(folder)
        shutil.move(staged, folder)


def load_manifest() -> dict[str, dict[str, object]]:
    """Return the existing manifest entries keyed by model name."""
    if not MANIFEST.is_file():
        return {}
    return {entry["name"]: entry for entry in json.loads(MANIFEST.read_text())}


def manifest_entry(spec: ModelSpec, folder: Path, plan: Plan) -> dict[str, object]:
    """Describe one installed model: source, revision, files, and total size."""
    paths = [path for path in folder.rglob("*") if path.is_file()]
    return {
        "name": spec.name,
        "repo": spec.repo,
        "revision": plan.revision,
        "files": [local for _, local in plan.files],
        "size_mb": round(sum(path.stat().st_size for path in paths) / 1e6, 1),
    }


def main() -> int:
    """Download missing models; return a non-zero exit code if any model failed."""
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--only", choices=[spec.name for spec in MODELS], action="append")
    parser.add_argument("--force", action="store_true", help="re-download even if present")
    args = parser.parse_args()

    endpoint = os.environ.get("HF_ENDPOINT", DEFAULT_ENDPOINT).rstrip("/")
    api = HfApi(endpoint=endpoint)
    manifest = load_manifest()
    failed = []
    for spec in MODELS:
        if args.only and spec.name not in args.only:
            continue
        folder = MODELS_DIR / spec.name
        try:
            recorded = manifest.get(spec.name, {}).get("revision")
            recorded = recorded if isinstance(recorded, str) else None
            plan = resolve_plan(api, spec, recorded, args.force)
            absent = missing(folder, plan)
            if absent or args.force:
                print(f"[get]  {spec.name}: {'missing ' + ', '.join(absent) if absent else 'forced'}")
                install(spec, folder, plan, reuse=not args.force, endpoint=endpoint)
                print(f"[done] {spec.name}")
            else:
                print(f"[skip] {spec.name}: complete")
            manifest[spec.name] = manifest_entry(spec, folder, plan)
        except Exception as error:  # noqa: BLE001
            print(f"[fail] {spec.name}: {error}", file=sys.stderr)
            failed.append(spec.name)

    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    ordered = [manifest[spec.name] for spec in MODELS if spec.name in manifest]
    MANIFEST.write_text(json.dumps(ordered, indent=2) + "\n")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
