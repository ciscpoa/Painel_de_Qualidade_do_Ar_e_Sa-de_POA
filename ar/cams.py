"""Previsão do modelo CAMS global (Copernicus), pelo Open-Meteo."""
from __future__ import annotations

import math

from . import rede
from .config import LAT_CAMS, LON_CAMS, URL_CAMS

VARIAVEIS = {"mp25": "pm2_5", "mp10": "pm10", "o3": "ozone", "no2": "nitrogen_dioxide", "aod": "aerosol_optical_depth"}


def interpreta(resposta: dict) -> dict:
    h = (resposta or {}).get("hourly") or {}
    horas = h.get("time") or []
    saida = {"hora": horas}
    for nome, campo in VARIAVEIS.items():
        v = h.get(campo) or [None] * len(horas)
        saida[nome] = [round(x, 2 if nome == "aod" else 1) if isinstance(x, (int, float)) and math.isfinite(x) and x >= 0 else None for x in v]
    if len(horas) < 144 or any(len(saida[n]) != len(horas) for n in VARIAVEIS) or sum(x is not None for x in saida["o3"]) < 120:
        raise ValueError("a previsão do CAMS veio incompleta")
    return saida


def coleta() -> dict:
    """Cinco dias passados, para comparar com as estações, e cinco de previsão. Horas de Porto Alegre."""
    return interpreta(rede.pega(URL_CAMS, params={
        "latitude": LAT_CAMS, "longitude": LON_CAMS, "hourly": ",".join(VARIAVEIS.values()),
        "timezone": "America/Sao_Paulo", "past_days": 5, "forecast_days": 5}).json())
