"""Leituras em verificação.

A lista fica em dados/verificacao.json e pode ser editada pela equipe. O item com "efeito": "fora" sai do índice
conferido. O item com "efeito": "aviso" continua no índice, e a página só avisa que a leitura está em dúvida.
Quando a SMAMUS confirmar uma leitura, preencha "ate" com o último dia em verificação, ou apague o item.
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

    @staticmethod
    def _no_periodo(i: dict, hora: str) -> bool:
        return i["desde"] <= hora and (not i.get("ate") or hora[:len(i["ate"])] <= i["ate"])

    def vale(self, estacao: str, poluente: str, hora: str) -> bool:
        """A leitura desta hora fica fora do índice conferido?"""
        return any(i["poluente"] == poluente and estacao in i["estacoes"] and i.get("efeito") != "aviso" and self._no_periodo(i, hora) for i in self.itens)

    def ativos(self, hora: str) -> list[dict]:
        """Itens que valem agora, no formato da página."""
        return [{"est": i["estacoes"], "pol": i["poluente"], "desde": i["desde"], "motivo": i.get("motivo", ""), "auto": bool(i.get("automatico")),
                 "fora": i.get("efeito") != "aviso", "rotulo": i.get("rotulo") or "em verificação"} for i in self.itens if self._no_periodo(i, hora)]
