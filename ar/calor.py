"""Níveis de calor do Painel de Sensação Térmica do CISC.

A página busca esses dados na hora em que abre. O que fica guardado aqui é só a reserva.
"""
from __future__ import annotations

from . import rede
from .config import URL_CALOR

FAIXAS = (("extremo por calor", 5), ("muito forte por calor", 4), ("forte por calor", 3), ("moderado por calor", 2))


def nivel_utci(texto: str) -> int:
    t = (texto or "").lower()
    return next((n for trecho, n in FAIXAS if trecho in t), 1 if t.startswith("sem estresse") else 0)


def dias(j: dict) -> dict:
    d = [{"data": x["data"], "nivel": x["nivel"], "sensacao": {"max": (x.get("sensacao") or {}).get("max")}, "janela": x.get("janela"), "publico": x.get("publico")}
         for x in j.get("dias") or [] if 1 <= (x.get("nivel") or 0) <= 5]
    if not d:
        raise ValueError("sem os dias de calor")
    return {"gerado_em": j.get("gerado_em"), "dias": d}


def regioes(j: dict) -> dict:
    r = {}
    for f in j["territorios"]["features"]:
        q = f["properties"]
        if isinstance(q.get("utci_c"), (int, float)):
            r[str(q["NUM"])] = {"u": q["utci_c"], "f": q.get("faixa_utci"), "c": nivel_utci(q.get("faixa_utci")), "e": q.get("estacao_referencia"), "k": q.get("distancia_estacao_km")}
    if len(r) < 10:
        raise ValueError("sem o calor por região")
    return {"quando": j["atualizado_em"][:16], "r": r}


def coleta() -> tuple[dict, dict]:
    return dias(rede.pega(URL_CALOR + "previsao.json").json()), regioes(rede.pega(URL_CALOR + "estacoes.json").json())
