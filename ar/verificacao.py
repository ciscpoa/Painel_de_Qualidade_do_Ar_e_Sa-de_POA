"""Leituras em verificação: a lista que a equipe edita e o que vale em cada hora.

A lista da equipe fica em dados/verificacao.json. O item com "efeito": "fora" sai da conta do índice. O item com
"efeito": "aviso" conta, e a página avisa que a leitura está em dúvida. O item com "efeito": "confirmada" diz que a
leitura está certa, e a regra automática (ar/regra.py) não mexe mais nela.
"""
from __future__ import annotations

from collections import defaultdict
from datetime import date
from pathlib import Path

from . import rede
from .config import ESTACOES, PASTA_HISTORICO, POLUENTES


EFEITOS = ("fora", "aviso", "confirmada")


def problema(i: dict) -> str | None:
    """O que está errado em um item escrito à mão. Um item com erro fica de fora, e a coleta avisa."""
    if i.get("poluente") not in POLUENTES:
        return f"poluente {i.get('poluente')!r} não existe"
    if not i.get("estacoes") or not set(i["estacoes"]) <= set(ESTACOES):
        return f"estação desconhecida em {i.get('estacoes')!r}"
    if i.get("efeito", "fora") not in EFEITOS:
        return f"efeito {i.get('efeito')!r} não existe"
    for k in ("desde", "ate"):
        if k == "desde" or i.get(k):
            try:
                date.fromisoformat(str(i.get(k))[:10])
            except ValueError:
                return f"data {i.get(k)!r} fora do formato AAAA-MM-DD"
    return None


class Verificacao:
    def __init__(self, itens: list[dict], regra: dict | None = None):
        self.recusados = [(i, p) for i in itens if (p := problema(i))]
        self.itens = [i for i in itens if not problema(i)]
        self.regra = {k: v for k, v in (regra or {}).items() if isinstance(v, (int, float)) and v > 0}
        self._por_leitura: dict[tuple[str, str], list[dict]] = defaultdict(list)
        for i in self.itens:
            for e in i["estacoes"]:
                self._por_leitura[e, i["poluente"]].append(i)

    @classmethod
    def carrega(cls, pasta: Path = PASTA_HISTORICO) -> "Verificacao":
        j = rede.le_json(pasta / "verificacao.json") or {}
        return cls(j.get("itens", []), j.get("regra"))

    def de(self, estacao: str, poluente: str) -> list[dict]:
        return self._por_leitura.get((estacao, poluente), [])

    @staticmethod
    def _no_periodo(i: dict, hora: str) -> bool:
        return i["desde"] <= hora and (not i.get("ate") or hora[:len(i["ate"])] <= i["ate"])

    def vale(self, estacao: str, poluente: str, hora: str) -> bool:
        """A leitura desta hora fica fora da conta?"""
        return any(i.get("efeito", "fora") == "fora" and self._no_periodo(i, hora) for i in self.de(estacao, poluente))

    def ativos(self, hora: str) -> list[dict]:
        """Itens que valem agora."""
        return [i for i in self.itens if i.get("efeito") != "confirmada" and self._no_periodo(i, hora)]
