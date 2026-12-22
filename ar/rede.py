"""Pedidos à internet com nova tentativa e gravação segura de arquivos."""
from __future__ import annotations

import json
import os
from pathlib import Path
import tempfile
import time
from typing import Any

import requests

from .config import CABECALHOS


def pega(url: str, params: dict | None = None, tentativas: int = 3, espera: float = 4, timeout: int = 45) -> requests.Response:
    """GET com nova tentativa. Erros 4xx não se repetem, porque não mudam sozinhos."""
    for n in range(tentativas):
        try:
            r = requests.get(url, params=params, headers=CABECALHOS, timeout=timeout)
            if r.status_code < 500 and r.status_code != 429:
                r.raise_for_status()
                return r
            erro: Exception = requests.HTTPError(f"HTTP {r.status_code}")
        except requests.HTTPError:
            raise
        except requests.RequestException as e:
            erro = e
        if n + 1 < tentativas:
            time.sleep(espera * (n + 1))
    raise erro


def le_json(caminho: Path) -> Any:
    try:
        return json.loads(caminho.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None


def grava(caminho: Path, texto: str) -> None:
    """Grava em um arquivo temporário e troca de uma vez, para a página nunca ler um arquivo pela metade."""
    caminho.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=caminho.parent, suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="") as f:
            f.write(texto)
        os.chmod(tmp, 0o644)
        os.replace(tmp, caminho)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)


def grava_json(caminho: Path, dados: Any) -> None:
    grava(caminho, json.dumps(dados, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n")
