"""Quanto o vento espalha a poluição em cada um dos próximos dias, pela previsão do ECMWF no Open-Meteo.

A conta é o índice de ventilação: a altura da camada em que o ar se mistura vezes o vento a 10 metros, na média do
dia. Com camada baixa e vento fraco a poluição fica perto do chão. Os limites são os quintos do ano de 23/12/2025 a
22/12/2026. Desde 24/02/2026, quando o MP2,5 da Unidade Móvel mudou de patamar, ela passou de 40 no índice em 98% dos
dias do primeiro quinto e em 40% dos dias do último.
"""
from __future__ import annotations

from . import rede
from .config import LAT_CAMS, LON_CAMS, URL_TEMPO

POUCO, BEM = 720, 1540      # m²/s
HORAS_MINIMAS = 18


def por_dia(h: dict) -> list[dict]:
    """Média do dia e classe: 1 espalha pouco, 2 fica no meio, 3 espalha bem."""
    dias: dict[str, list[float]] = {}
    for hora, altura, vento in zip(h.get("time") or [], h.get("boundary_layer_height") or [], h.get("wind_speed_10m") or []):
        if altura is not None and vento is not None:
            dias.setdefault(hora[:10], []).append(altura * vento)
    saida = [{"d": d, "v": round(sum(q) / len(q))} for d, q in sorted(dias.items()) if len(q) >= HORAS_MINIMAS]
    if not saida:
        raise ValueError("a previsão de vento veio vazia")
    return [{**x, "n": 1 if x["v"] < POUCO else 3 if x["v"] >= BEM else 2} for x in saida]


def coleta() -> list[dict]:
    return por_dia(rede.pega(URL_TEMPO, params={
        "latitude": LAT_CAMS, "longitude": LON_CAMS, "hourly": "boundary_layer_height,wind_speed_10m", "models": "ecmwf_ifs",
        "wind_speed_unit": "ms", "timezone": "America/Sao_Paulo", "forecast_days": 5}).json()["hourly"])
