"""Contas no mapa das 17 regiões: em qual cada estação está e a que distância as outras ficam."""
from __future__ import annotations

import re

import numpy as np

from . import rede
from .config import PASTA_PAGINA

KM_POR_GRAU = 111.2
ALCANCE_KM = 2     # alcance de cada estação informado pela SMAMUS


class Mapa:
    def __init__(self, dados: dict):
        self.w, self.h = dados["w"], dados["h"]
        self.lon0, self.lat1, self.kx, self.ky = dados["proj"]
        self.regioes = dados["regioes"]
        self._pol = {r["n"]: [np.array(re.findall(r"-?\d+\.?\d*", p), float).reshape(-1, 2) for p in r["d"].split("M")[1:]] for r in self.regioes}

    @classmethod
    def carrega(cls) -> "Mapa":
        return cls(rede.le_json(PASTA_PAGINA / "mapa.json"))

    def xy(self, lat, lon):
        return (np.asarray(lon) - self.lon0) * self.kx, (self.lat1 - np.asarray(lat)) * self.ky

    def dentro(self, n: int, x, y):
        """Regra par-ímpar, que respeita ilhas e buracos."""
        x, y = np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(y, float))
        r = np.zeros(x.shape, bool)
        for p in self._pol[n]:
            x1, y1, x2, y2 = p[:, 0], p[:, 1], np.roll(p[:, 0], -1), np.roll(p[:, 1], -1)
            cruza = (y1[:, None] > y) != (y2[:, None] > y)
            with np.errstate(divide="ignore", invalid="ignore"):
                r ^= (cruza & (x < (x2 - x1)[:, None] * (y - y1[:, None]) / (y2 - y1)[:, None] + x1[:, None])).sum(0) % 2 == 1
        return r

    def regiao(self, lat: float, lon: float) -> dict | None:
        x, y = self.xy(lat, lon)
        return next((r for r in self.regioes if self.dentro(r["n"], x, y)[0]), None)

    def distancias(self, pontos: list[tuple[float, float]], passo: float = 5) -> tuple[dict[int, float], int]:
        """Distância média de cada região até a estação mais próxima, em km, e quanto da cidade está no alcance."""
        gx, gy = (g.ravel() for g in np.meshgrid(np.arange(passo / 2, self.w, passo), np.arange(passo / 2, self.h, passo)))
        km = KM_POR_GRAU / self.ky
        est = np.array([self.xy(*p) for p in pontos], float)
        perto = np.hypot(gx[:, None] - est[:, 0], gy[:, None] - est[:, 1]).min(1) * km
        media, total, coberto = {}, 0, 0
        for r in self.regioes:
            m = self.dentro(r["n"], gx, gy)
            media[r["n"]] = round(float(perto[m].mean()), 1)
            total += int(m.sum())
            coberto += int((perto[m] <= ALCANCE_KM).sum())
        return media, round(100 * coberto / total)
