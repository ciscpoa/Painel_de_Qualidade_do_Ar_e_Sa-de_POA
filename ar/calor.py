"""Níveis de calor do Painel de Sensação Térmica do CISC.

A página busca esses dados na hora em que abre. O que fica guardado aqui é só a reserva.
"""
from __future__ import annotations

from . import rede
from .config import URL_CALOR

# A página usa as horas de hoje e dos dois dias seguintes.
HORAS = 72
FAIXAS = (("extremo por calor", 5), ("muito forte por calor", 4), ("forte por calor", 3), ("moderado por calor", 2))


def nivel_utci(texto: str) -> int:
    t = (texto or "").lower()
    return next((n for trecho, n in FAIXAS if trecho in t), 1 if t.startswith("sem estresse") else 0)


def horas(j: dict) -> dict | None:
    """Sensação, sol, chuva e rajada de cada hora, para a conta do melhor horário. A chuva é a média dos dois modelos."""
    h = j.get("horario") or {}
    t = (h.get("tempo") or [])[:HORAS]
    if len(t) < 24 or not h.get("sensacao"):
        return None
    v = lambda k, i: (h.get(k) or [None] * len(t))[i]
    def media(i: int) -> float | None:
        q = [x for x in (v("chuva_ecmwf", i), v("chuva_gfs", i)) if x is not None]
        return round(sum(q) / len(q), 1) if q else None
    arred = lambda x, casas: None if x is None else round(x, casas) if casas else round(x)
    n = range(len(t))
    return {"t0": t[0], "s": [arred(v("sensacao", i), 1) for i in n], "uv": [arred(v("uv", i), 1) for i in n], "ch": [media(i) for i in n], "rj": [arred(v("rajadas", i), 0) for i in n]}


def dias(j: dict) -> dict:
    d = [{"data": x["data"], "nivel": x["nivel"], "sensacao": {"max": (x.get("sensacao") or {}).get("max")}, "janela": x.get("janela"), "publico": x.get("publico")}
         for x in j.get("dias") or [] if 1 <= (x.get("nivel") or 0) <= 5]
    if not d:
        raise ValueError("sem os dias de calor")
    return {"gerado_em": j.get("gerado_em"), "dias": d, "horas": horas(j)}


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
