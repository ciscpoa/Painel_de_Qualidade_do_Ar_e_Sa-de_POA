"""Por onde passou, nos três dias anteriores, o ar que chega a Porto Alegre.

É uma trajetória para trás com o vento a 850 hPa, perto de 1.500 metros de altura, que é por onde a fumaça das
queimadas viaja. O vento vem do Open-Meteo em uma grade de 3 graus, hora a hora, e cada passo de uma hora usa o vento
do meio do caminho. Serve para dizer de que lado o ar veio. O lugar exato pode errar em centenas de quilômetros.
"""
from __future__ import annotations

from datetime import datetime, timedelta

import numpy as np

from . import rede
from .config import LAT_CAMS, LON_CAMS, PASTA_PAGINA, URL_TEMPO

LATS, LONS = np.arange(-42, -5, 3.0), np.arange(-75, -35, 3.0)
HORAS = 72
METROS_POR_GRAU = 111_195
MODELOS = ("ecmwf_ifs025", "gfs_global")


def _no_ponto(c: np.ndarray, t: float, la: float, lo: float) -> np.ndarray | None:
    """Vento (leste, norte) interpolado no tempo e no espaço. Fora da grade não há resposta."""
    y, x = (la - LATS[0]) / (LATS[1] - LATS[0]), (lo - LONS[0]) / (LONS[1] - LONS[0])
    if not (0 <= y <= len(LATS) - 1 and 0 <= x <= len(LONS) - 1 and 0 <= t <= c.shape[1] - 1):
        return None
    k, i, j = min(int(t), c.shape[1] - 2), min(int(y), len(LATS) - 2), min(int(x), len(LONS) - 2)
    a, b, d = t - k, y - i, x - j
    pesos = np.multiply.outer(np.multiply.outer([1 - a, a], [1 - b, b]), [1 - d, d])
    v = (c[:, k:k + 2, i:i + 2, j:j + 2] * pesos).sum((1, 2, 3))
    return v if np.isfinite(v).all() else None


def para_tras(c: np.ndarray, t: int, horas: int = HORAS) -> list[tuple[float, float]]:
    """Posições hora a hora, da chegada para trás. Para na borda da grade."""
    la, lo = LAT_CAMS, LON_CAMS
    pontos = [(la, lo)]
    anda = lambda la, lo, v, s: (la - v[1] * s / METROS_POR_GRAU, lo - v[0] * s / (METROS_POR_GRAU * np.cos(np.radians(la))))
    for h in range(horas):
        v = _no_ponto(c, t - h, la, lo)
        meio = None if v is None else _no_ponto(c, t - h - .5, *anda(la, lo, v, 1800))
        if meio is None:
            break
        la, lo = (float(z) for z in anda(la, lo, meio, 3600))
        pontos.append((la, lo))
    return pontos


def onde(la: float, lo: float, areas: list[dict]) -> str:
    for a in areas:
        dentro = False
        for p in a["p"]:
            x, y = p[0::2], p[1::2]
            for k in range(len(x)):
                x1, y1, x2, y2 = x[k - 1], y[k - 1], x[k], y[k]
                if (y1 > la) != (y2 > la) and lo < (x2 - x1) * (la - y1) / (y2 - y1) + x1:
                    dentro = not dentro
        if dentro:
            return a["n"]
    return "oceano"


def _vento(modelo: str) -> tuple[list[str], np.ndarray]:
    la, lo = (g.ravel() for g in np.meshgrid(LATS, LONS, indexing="ij"))
    r = rede.pega(URL_TEMPO, {
        "latitude": ",".join(f"{x:g}" for x in la), "longitude": ",".join(f"{x:g}" for x in lo), "hourly": "wind_speed_850hPa,wind_direction_850hPa",
        "models": modelo, "wind_speed_unit": "ms", "timezone": "America/Sao_Paulo", "past_days": 3, "forecast_days": 2}, timeout=90).json()
    vazio = lambda q: np.array([np.nan if z is None else z for z in q], float)
    s = np.array([vazio(p["hourly"]["wind_speed_850hPa"]) for p in r])
    d = np.radians([vazio(p["hourly"]["wind_direction_850hPa"]) for p in r])
    forma = (len(LATS), len(LONS), -1)
    c = np.array([-s * np.sin(d), -s * np.cos(d)]).reshape(2, *forma)
    return r[0]["hourly"]["time"], np.moveaxis(c, -1, 1)


def monta(horas: list[str], c: np.ndarray, agora: datetime, areas: list[dict]) -> list[dict]:
    """O caminho do ar de agora e o do ar que chega amanhã ao meio-dia, com um ponto a cada 3 horas."""
    chegadas = [agora.strftime("%Y-%m-%dT%H:00"), (agora + timedelta(days=1)).strftime("%Y-%m-%dT12:00")]
    saida = []
    for t in chegadas:
        p = para_tras(c, horas.index(t))
        if len(p) > 24:
            saida.append({"t": t, "p": [[round(a, 1), round(b, 1)] for a, b in p[::3]], "nomes": [onde(*p[h], areas) for h in (24, 48, 72) if h < len(p)]})
    if not saida:
        raise ValueError("faltou vento para refazer o caminho do ar")
    return saida


def coleta(agora: datetime) -> list[dict]:
    areas = rede.le_json(PASTA_PAGINA / "america.json")["areas"]
    for n, modelo in enumerate(MODELOS):
        try:
            return monta(*_vento(modelo), agora, areas)
        except (ValueError, KeyError):
            if n == len(MODELOS) - 1:
                raise
    raise RuntimeError("inalcançável")
