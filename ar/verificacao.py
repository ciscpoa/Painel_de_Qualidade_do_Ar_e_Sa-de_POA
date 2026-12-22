"""Leituras em verificação, que ficam fora do índice conferido.

A lista fica em dados/verificacao.json e pode ser editada pela equipe. Quando a SMAMUS confirmar uma
leitura, preencha "ate" com a data em que ela voltou a valer, ou apague o item.
"""
from __future__ import annotations

from pathlib import Path

from . import rede
from .config import ESTACOES, PASTA_HISTORICO, POLUENTES


class Verificacao:
    def __init__(self, itens: list[dict]):
        self.itens = [i for i in itens if i.get("poluente") in POLUENTES and i.get("desde") and set(i.get("estacoes") or []) <= set(ESTACOES)]

    @classmethod
    def carrega(cls, pasta: Path = PASTA_HISTORICO) -> "Verificacao":
        return cls((rede.le_json(pasta / "verificacao.json") or {}).get("itens", []))

    def soma(self, itens: list[dict]) -> "Verificacao":
        """Acrescenta itens automáticos, sem repetir os que a equipe já registrou."""
        novos = [i for i in itens if not any(self.vale(e, i["poluente"], i["desde"]) for e in i["estacoes"])]
        return Verificacao(self.itens + novos)

    def vale(self, estacao: str, poluente: str, hora: str) -> bool:
        """A leitura desta hora está em verificação?"""
        return any(i["poluente"] == poluente and estacao in i["estacoes"] and i["desde"] <= hora
                   and (not i.get("ate") or hora[:len(i["ate"])] <= i["ate"]) for i in self.itens)

    def ativos(self, hora: str) -> list[dict]:
        """Itens que valem agora, no formato da página."""
        return [{"est": i["estacoes"], "pol": i["poluente"], "desde": i["desde"], "motivo": i.get("motivo", ""), "auto": bool(i.get("automatico"))}
                for i in self.itens if self.vale(i["estacoes"][0], i["poluente"], hora)]
