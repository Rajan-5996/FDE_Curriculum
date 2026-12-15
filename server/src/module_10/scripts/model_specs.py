"""The models `download_models.py` installs into `src/module_10/models/<name>/`."""

from dataclasses import dataclass


@dataclass(frozen=True)
class ModelSpec:
    """A model's folder name and where to fetch its ONNX files from.

    `onnx_folder` is the folder in the Hugging Face repo holding the ONNX files
    (`""` means the repo root). `revision` is a commit sha; `None` follows the latest `main`.
    """

    name: str
    repo: str
    onnx_folder: str = "onnx"
    revision: str | None = None


MODELS = (
    ModelSpec(
        name="laya-multilingual",
        repo="onnx-community/laya-multilingual-ONNX",
        revision="46b77bbf5642fec5f14e540570228a8cbe8ab81f",
    ),
    ModelSpec(
        name="qwen",
        repo="onnx-community/Qwen3-8B-ONNX",
        onnx_folder="onnxruntime/cpu_and_mobile/cpu-int4-kld-block-128",
    ),
)
