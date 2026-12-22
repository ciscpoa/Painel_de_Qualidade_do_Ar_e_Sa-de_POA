"""Índice de Qualidade do Ar (IQAr), pela orientação técnica do MMA (jan/2025) e Resolução Conama 506/2024."""
from __future__ import annotations

import math

# Fim de cada faixa do índice: Boa, Moderada, Ruim, Muito ruim, Péssima.
NOMES = ("Boa", "Moderada", "Ruim", "Muito ruim", "Péssima")
FAIXAS = ((0, 40), (41, 80), (81, 120), (121, 200), (201, 400))
# Fim de cada faixa em concentração: µg/m³, com CO em ppm.
LIMITES = {
    "mp25": (15, 50, 75, 125, 300), "mp10": (45, 100, 150, 250, 600), "o3": (100, 130, 160, 200, 800),
    "no2": (200, 240, 320, 1130, 3750), "so2": (40, 50, 125, 800, 2620), "co": (9, 11, 13, 15, 50),
}


def faixa(indice: float) -> int:
    """Número da faixa, de 1 (Boa) a 5 (Péssima)."""
    return next((i + 1 for i, (_, ate) in enumerate(FAIXAS) if indice <= ate), 5)


def indice(poluente: str, concentracao: float | None) -> int | None:
    """Concentração para índice."""
    if concentracao is None or not math.isfinite(concentracao):
        return None
    passo = 0.1 if poluente == "co" else 1
    c = round(math.floor(concentracao / passo + 0.5) * passo, 1)     # arredonda como a página, 0,5 sobe
    for i, fim in enumerate(LIMITES[poluente]):
        if c <= fim:
            inicio = round(LIMITES[poluente][i - 1] + passo, 1) if i else 0
            de, ate = FAIXAS[i]
            return math.floor(de + (ate - de) / (fim - inicio) * (c - inicio) + 0.5)
    return 400


def concentracao(poluente: str, valor: float | None) -> float | None:
    """Conta inversa, do índice para a concentração. É aproximada, porque o índice é arredondado."""
    if valor is None or not math.isfinite(valor) or valor < 0:
        return None
    k = faixa(valor) - 1
    passo = 0.1 if poluente == "co" else 1
    inicio = LIMITES[poluente][k - 1] + passo if k else 0
    de, ate = FAIXAS[k]
    return inicio + (min(valor, ate) - de) / (ate - de) * (LIMITES[poluente][k] - inicio)
