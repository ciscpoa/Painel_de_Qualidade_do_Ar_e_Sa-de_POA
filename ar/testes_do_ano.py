"""Mede quanto o painel erra, com um ano de leituras públicas.

São quatro testes, que alimentam a parte "Quanto dá para confiar" e a parte de satélite:
  regioes    esconde uma estação por vez e estima o índice conferido dela pela média das outras
  fundo      o mesmo, só para o MP2,5 das compactas, com e sem o mapa de satélite
  previsao   erro do CAMS para o dia seguinte, com e sem a correção pelas estações
  aod        o que o CAMS mostrou nos dias de fumaça de 2024 e no último ano
"""
from __future__ import annotations

from datetime import date, datetime, timedelta
import math
import time

import numpy as np

from . import historico, iqar, rede, satpm, smamus
from .config import ESTACOES, HORAS_ZERO_SEGUIDAS, LAT_CAMS, LON_CAMS, POLUENTES, URL_CAMS
from .verificacao import Verificacao

COMPACTAS = [e for e, c in ESTACOES.items() if c["tipo"] == "compacta"]
JANELA = {"o3": (8, 3 / 4), "mp25": (24, 2 / 3)}


def le_ano(fim: date, guarda: bool = True) -> tuple[str, dict[str, dict[str, np.ndarray]]]:
    """Índices de um ano, hora a hora, sem o canal que ficou parado em zero. O que faltava no histórico fica guardado em dados/horario/."""
    ini = fim - timedelta(days=365)
    linhas: dict = {}
    a = ini
    while a <= fim:
        b = min(fim, a + timedelta(days=29))
        linhas.update(smamus.consulta(a, b))
        a = b + timedelta(days=1)
        time.sleep(1)
    if guarda:
        print(f"Histórico por hora: {historico.junta(linhas, 'smamus', substitui=False)} valores que faltavam.")
    n = (fim - ini).days * 24 + 24
    t0 = f"{ini.isoformat()}T00:00"
    pos = {historico.somar_horas(t0, i): i for i in range(n)}
    v = {e: {p: np.full(n, np.nan) for p in POLUENTES} for e in ESTACOES}
    for (hora, est), x in linhas.items():
        if hora in pos:
            for p in POLUENTES:
                if x.get(p) is not None:
                    v[est][p][pos[hora]] = x[p]
    for canais in v.values():
        for p, minimo in HORAS_ZERO_SEGUIDAS.items():
            z, q = canais[p], 0
            for h in range(n + 1):
                if h < n and z[h] == 0:
                    q += 1
                    continue
                if q >= minimo:
                    z[h - q:h] = np.nan
                q = 0
    return t0, v


def conferido(t0: str, v: dict, ver: Verificacao) -> dict[str, dict[str, np.ndarray]]:
    """Cópia sem as leituras em verificação."""
    n = len(next(iter(v.values()))["o3"])
    horas = [historico.somar_horas(t0, i) for i in range(n)]
    return {e: {p: np.where([ver.vale(e, p, h) for h in horas], np.nan, z) for p, z in c.items()} for e, c in v.items()}


def _maximo(*series: np.ndarray) -> np.ndarray:
    a = np.array(series)
    return np.where(np.isfinite(a).any(0), np.nanmax(np.where(np.isfinite(a), a, -1), axis=0), np.nan)


def testa_regioes(t0: str, c: dict) -> dict:
    """Uma estação escondida por vez. Só entram horas com três ou mais das outras."""
    base = {e: np.isfinite(np.array([s["mp25"], s["mp10"], s["o3"]])).any(0) for e, s in c.items()}
    ind = np.array([np.where(base[e], _maximo(*s.values()), np.nan) for e, s in c.items()])
    faixa = lambda x: np.digitize(x, [40.5, 80.5, 120.5, 200.5])
    erros, iguais, fora, pegou = [], [], 0, 0
    for i in range(len(ind)):
        o = np.delete(ind, i, 0)
        ok = np.isfinite(ind[i]) & (np.isfinite(o).sum(0) >= 3)
        est, real = np.rint(np.nanmean(o[:, ok], axis=0)), ind[i][ok]
        erros.append(np.abs(est - real))
        iguais.append(faixa(est) == faixa(real))
        ruim = faixa(real) > 0
        fora += int(ruim.sum())
        pegou += int((faixa(est[ruim]) > 0).sum())
    e, g = np.concatenate(erros), np.concatenate(iguais)
    return {"de": t0[:10], "ate": historico.somar_horas(t0, ind.shape[1] - 1)[:10], "n": int(e.size), "erro": round(float(e.mean()), 1), "mesma": round(100 * float(g.mean()), 1),
            "horas_fora": fora, "pega": round(100 * pegou / fora) if fora else None}


def _conc(p: str, z: np.ndarray) -> np.ndarray:
    return np.array([np.nan if not np.isfinite(i) else iqar.concentracao(p, int(i)) for i in z], float)


def testa_fundo(c: dict, sat: dict) -> dict:
    """Vale a pena usar o mapa de satélite para estimar o MP2,5 de uma região? Erro médio em µg/m³."""
    km = lambda a, b: math.hypot((ESTACOES[a]["lat"] - ESTACOES[b]["lat"]) * 110.9, (ESTACOES[a]["lon"] - ESTACOES[b]["lon"]) * 96.3)
    x = np.array([_conc("mp25", c[e]["mp25"]) for e in COMPACTAS])
    f = np.array([satpm.no_ponto(sat, ESTACOES[e]["lat"], ESTACOES[e]["lon"]) for e in COMPACTAS])
    erro: dict[str, list] = {"media": [], "distancia": [], "fundo": [], "fundo_distancia": []}
    for i, e in enumerate(COMPACTAS):
        o = [k for k in range(len(COMPACTAS)) if k != i]
        ok = np.isfinite(x[i]) & (np.isfinite(x[o]).sum(0) >= 3)
        if not ok.any():
            continue
        z, real = x[o][:, ok], x[i][ok]
        w = np.array([1 / km(e, COMPACTAS[k]) ** 2 for k in o])[:, None] * np.isfinite(z)
        r = z / f[o][:, None]
        est = {"media": np.nanmean(z, 0), "distancia": np.nansum(z * w, 0) / w.sum(0), "fundo": f[i] * np.nanmean(r, 0), "fundo_distancia": f[i] * np.nansum(r * w, 0) / w.sum(0)}
        for k, q in est.items():
            erro[k].append(np.abs(q - real))
    return {k: round(float(np.concatenate(q).mean()), 2) for k, q in erro.items()} | {"n": int(sum(map(len, erro["media"])))}


def _cams(ini: str, fim: str, variaveis: str) -> dict:
    h = rede.pega(URL_CAMS, params={"latitude": LAT_CAMS, "longitude": LON_CAMS, "hourly": variaveis, "timezone": "America/Sao_Paulo", "start_date": ini, "end_date": fim}, timeout=120).json()["hourly"]
    return {k: (v if k == "time" else np.array([np.nan if x is None else x for x in v], float)) for k, v in h.items()}


def testa_previsao(t0: str, c: dict) -> dict:
    """Regra europeia, sempre prevendo o dia seguinte com os quatro dias antes de hoje."""
    n = len(next(iter(c.values()))["o3"])
    m = _cams(t0[:10], historico.somar_horas(t0, n - 1)[:10], "pm2_5,ozone")
    pos = {t: i for i, t in enumerate(m["time"])}
    idx = [pos.get(historico.somar_horas(t0, i)) for i in range(n)]
    saida = {}
    for p, campo in (("o3", "ozone"), ("mp25", "pm2_5")):
        larg, minimo = JANELA[p]
        bruto = np.array([np.nan if i is None else m[campo][i] for i in idx], float)
        mod = np.full(n, np.nan)
        for h in range(larg - 1, n):
            z = bruto[h - larg + 1:h + 1]
            ok = np.isfinite(z)
            if ok.sum() >= larg * minimo:
                mod[h] = z[ok].mean()
        cru, aju = [], []
        for e in ESTACOES:
            o = _conc(p, c[e][p])
            for h in range(24 * 5, n):
                ant = [k for k in (h - 24 * d for d in range(2, 6)) if np.isfinite(o[k]) and np.isfinite(mod[k]) and mod[k] > 0]
                if len(ant) < 3 or not np.isfinite(o[h]) or not np.isfinite(mod[h]):
                    continue
                f = mod[h] * np.mean([o[k] / mod[k] for k in ant]) if p == "o3" else max(0.0, mod[h] + np.mean([o[k] - mod[k] for k in ant]))
                cru.append(abs(mod[h] - o[h]))
                aju.append(abs(f - o[h]))
        if cru:
            saida[p] = {"cams": round(float(np.mean(cru)), 1), "ajustado": round(float(np.mean(aju)), 1), "n": len(cru)}
    return saida


def olha_aod(fim: date) -> dict:
    """Profundidade óptica média por dia, no último ano e na fumaça de 2024. Serve para conferir o limite de 0,5."""
    def por_dia(a: str, b: str) -> dict[str, float]:
        h = _cams(a, b, "aerosol_optical_depth")
        d: dict[str, list] = {}
        for t, x in zip(h["time"], h["aerosol_optical_depth"]):
            if np.isfinite(x):
                d.setdefault(t[:10], []).append(x)
        return {k: round(float(np.mean(q)), 2) for k, q in d.items() if len(q) >= 12}
    ano = por_dia((fim - timedelta(days=364)).isoformat(), fim.isoformat())
    q = np.array(list(ano.values()))
    return {"ano": {"mediana": round(float(np.median(q)), 2), "p95": round(float(np.percentile(q, 95)), 2), "maior": round(float(q.max()), 2), "dias_acima_de_05": sorted(d for d, x in ano.items() if x >= .5)},
            "fumaca_2024": por_dia("2024-08-15", "2024-09-30")}


def semanas(t0: str, v: dict) -> dict:
    """Médias por semana dos dois canais em verificação, contra o resto da rede."""
    n = len(v["movel"]["o3"])
    def por_semana(z: np.ndarray) -> list:
        return [None if np.isfinite(z[i:i + 168]).sum() < 24 else round(float(np.nanmean(z[i:i + 168])), 1) for i in range(0, n, 168)]
    def media(p: str, trata=lambda z: z) -> np.ndarray:
        a = np.array([trata(v[e][p]) for e in COMPACTAS])
        return np.where(np.isfinite(a).any(0), np.nanmean(np.where(np.isfinite(a).any(0), a, 0), axis=0), np.nan)
    conc = lambda z: _conc("mp25", z)
    return {"so2_comp": por_semana(media("so2")), "so2_movel": por_semana(v["movel"]["so2"]), "mp25_comp": por_semana(media("mp25", conc)), "mp25_movel": por_semana(conc(v["movel"]["mp25"]))}


def pontos(v: dict, sat: dict) -> list[dict]:
    """MP2,5 médio do ano na estação e no mapa de satélite, no mesmo ponto."""
    saida = []
    for e, cfg in ESTACOES.items():
        z = _conc("mp25", v[e]["mp25"])
        if np.isfinite(z).sum() > 24 * 60:
            saida.append({"id": e, "sat": round(satpm.no_ponto(sat, cfg["lat"], cfg["lon"]), 1), "med": round(float(np.nanmean(z)), 1)})
    return saida
