"""Mede quanto o painel erra, com um ano de leituras públicas.

São seis contas, que alimentam a previsão, a parte "Quanto dá para confiar" e a parte de satélite:
  regioes    esconde uma estação por vez e estima o índice conferido dela pela média das outras
  fundo      o mesmo, só para o MP2,5 das compactas, com e sem o mapa de satélite
  previsao   erro do CAMS para o dia seguinte, com e sem a correção pelas estações
  margem     de quanto o maior índice do dia fugiu do previsto, para a margem que a página mostra
  ventos     quanto cada poluente sobe ou desce conforme o lado de onde vem o vento
  aod        o que o CAMS mostrou nos dias de fumaça de 2024 e no último ano
"""
from __future__ import annotations

from datetime import date, datetime, timedelta
import math
import time

import numpy as np

from . import historico, iqar, rede, satpm, smamus
from .config import ESTACOES, HORAS_ZERO_SEGUIDAS, LAT_CAMS, LON_CAMS, POLUENTES, URL_CAMS, URL_TEMPO_PASSADO
from .verificacao import Verificacao

COMPACTAS = [e for e, c in ESTACOES.items() if c["tipo"] == "compacta"]
# Horas da média de cada poluente e a parte delas que precisa existir. O nome é o do CAMS no Open-Meteo.
JANELA = {"o3": ("ozone", 8, 3 / 4), "mp25": ("pm2_5", 24, 2 / 3), "mp10": ("pm10", 24, 2 / 3), "no2": ("nitrogen_dioxide", 1, 1)}
# Em quantas horas some a diferença entre a última leitura e a regra, nas partículas. É o mesmo número da página.
ANCORA = 24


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


def le_cams(t0: str, n: int) -> dict[str, np.ndarray]:
    """O CAMS do ano inteiro, já na média que cada poluente usa, alinhado hora a hora com as leituras."""
    m = _cams(t0[:10], historico.somar_horas(t0, n - 1)[:10], ",".join(campo for campo, *_ in JANELA.values()))
    pos = {t: i for i, t in enumerate(m["time"])}
    idx = [pos.get(historico.somar_horas(t0, i)) for i in range(n)]
    saida = {}
    for p, (campo, larg, parte) in JANELA.items():
        bruto = np.array([np.nan if i is None else m[campo][i] for i in idx], float)
        ok = np.isfinite(bruto)
        soma, conta = np.cumsum(np.r_[0, np.where(ok, bruto, 0)]), np.cumsum(np.r_[0, ok])
        z = np.full(n, np.nan)
        for h in range(larg - 1, n):
            tem = conta[h + 1] - conta[h + 1 - larg]
            if tem >= larg * parte and tem:
                z[h] = (soma[h + 1] - soma[h + 1 - larg]) / tem
        saida[p] = z
    return saida


def _corrige(p: str, o: np.ndarray, m: np.ndarray, atras: range) -> np.ndarray:
    """Regra europeia, igual à da página. Compara estação e CAMS na mesma hora dos dias em `atras` e pede ao menos três."""
    soma_o, soma_m, q = np.zeros(o.size), np.zeros(o.size), np.zeros(o.size)
    for d in atras:
        a, b = np.full(o.size, np.nan), np.full(o.size, np.nan)
        a[24 * d:], b[24 * d:] = o[:-24 * d], m[:-24 * d]
        ok = np.isfinite(a) & np.isfinite(b)
        soma_o[ok] += a[ok]
        soma_m[ok] += b[ok]
        q += ok
    with np.errstate(divide="ignore", invalid="ignore"):
        if p == "o3":
            return np.where((q >= 3) & (soma_m > 0), m * soma_o / soma_m, np.nan)
        return np.where(q >= 3, np.maximum(0, m + (soma_o - soma_m) / q), np.nan)


def testa_previsao(c: dict, mod: dict) -> dict:
    """Erro médio em µg/m³, sempre prevendo o dia seguinte com os quatro dias antes de hoje."""
    saida = {}
    for p in ("o3", "mp25"):
        cru, aju = [], []
        for e in ESTACOES:
            o = _conc(p, c[e][p])
            f = _corrige(p, o, mod[p], range(2, 6))
            ok = np.isfinite(o) & np.isfinite(f)
            cru.append(np.abs(mod[p] - o)[ok])
            aju.append(np.abs(f - o)[ok])
        if sum(map(len, cru)):
            saida[p] = {"cams": round(float(np.concatenate(cru).mean()), 1), "ajustado": round(float(np.concatenate(aju).mean()), 1), "n": int(sum(map(len, cru)))}
    return saida


def testa_margem(c: dict, mod: dict) -> dict:
    """Refaz a previsão da página para hoje e para amanhã em cada dia do ano, às 7h, às 13h e às 19h.

    A margem vai do décimo ao nonagésimo percentil da diferença entre o maior índice medido e o previsto, ou seja,
    cobre oito de cada dez dias.
    """
    nd = len(next(iter(mod.values()))) // 24
    dia = lambda z: z[:nd * 24].reshape(nd, 24)
    tabela = {p: np.array([iqar.indice(p, k) for k in range(1500)], float) for p in JANELA}
    emindice = lambda p, z: np.where(np.isfinite(z), tabela[p][np.clip(np.floor(np.nan_to_num(z) + .5), 0, 1499).astype(int)], np.nan)
    maximo = lambda z, minimo: np.where(np.isfinite(z).sum(1) >= minimo, np.nanmax(np.where(np.isfinite(z), z, -1), axis=1), np.nan)
    ind = {e: {p: dia(c[e][p]) for p in POLUENTES} for e in ESTACOES}
    con = {e: {p: _conc(p, c[e][p]) for p in JANELA} for e in ESTACOES}
    prev = {n: {e: {p: dia(_corrige(p, con[e][p], mod[p], range(1 + n, 5 + n))) for p in JANELA} for e in ESTACOES} for n in (0, 1)}
    medido = {}
    for e in ESTACOES:
        base = np.isfinite(np.array([ind[e][p] for p in ("mp25", "mp10", "o3")])).any(0).sum(1) >= 18
        medido[e] = np.where(base, maximo(np.concatenate([ind[e][p] for p in POLUENTES], axis=1), 1), np.nan)
    erros: dict[int, list] = {0: [], 1: []}
    iguais: dict[int, list] = {0: [], 1: []}
    faixa = lambda x: np.digitize(x, [40.5, 80.5, 120.5, 200.5])
    for hora in (7, 13, 19):
        ult = hora - 1                              # a leitura mais nova costuma ser a da hora anterior
        ate = np.arange(24) <= ult
        for n in (0, 1):
            P, M = [], []
            for e in ESTACOES:
                s = {}
                for p in JANELA:
                    f = prev[n][e][p]
                    if p in ("mp25", "mp10"):       # as partículas partem da última leitura, como na página
                        dif = np.nan_to_num(dia(con[e][p])[:, ult] - prev[0][e][p][:, ult])
                        dif = np.r_[0, dif[:-1]] if n else dif
                        longe = np.arange(24) + 24 * n - ult
                        f = np.maximum(0, f + dif[:, None] * np.where(longe >= 0, np.exp(-longe / ANCORA), 0))
                    q = emindice(p, f)
                    s[p] = maximo(np.where(ate & np.isfinite(ind[e][p]), ind[e][p], q) if n == 0 else q, 16)
                junto = [*s.values(), *((maximo(np.where(ate, ind[e][p], np.nan), 1) for p in ("so2", "co")) if n == 0 else ())]
                P.append(np.where(np.isfinite(s["o3"]) & (np.isfinite(s["mp25"]) | np.isfinite(s["mp10"])), _maximo(*junto), np.nan))
                M.append(medido[e])
            P, M = np.array(P), np.array(M)
            ok = np.isfinite(P) & np.isfinite(M)
            usa = ok.sum(0) >= 3
            a, b = np.where(ok, P, -1).max(0)[usa], np.where(ok, M, -1).max(0)[usa]
            erros[n].append(b - a)
            iguais[n].append(faixa(a) == faixa(b))
    saida = {"n": int(len(erros[1][0]))}
    for n, nome in ((0, "hoje"), (1, "amanha")):
        e = np.concatenate(erros[n])
        saida[nome] = [int(round(q)) for q in np.quantile(e, [.1, .9])]
        saida[f"erro_{nome}"] = round(float(np.abs(e).mean()), 1)
        saida[f"faixa_{nome}"] = round(100 * float(np.concatenate(iguais[n]).mean()))
    return saida


def _vento(t0: str, n: int) -> tuple[np.ndarray, np.ndarray]:
    """Vento médio de cada hora do ano em componentes, em m/s, pela reanálise do Open-Meteo."""
    h = rede.pega(URL_TEMPO_PASSADO, params={"latitude": LAT_CAMS, "longitude": LON_CAMS, "hourly": "wind_speed_10m,wind_direction_10m", "wind_speed_unit": "ms", "timezone": "America/Sao_Paulo",
                                             "start_date": t0[:10], "end_date": historico.somar_horas(t0, n - 1)[:10]}, timeout=120).json()["hourly"]
    num = lambda k: np.array([np.nan if x is None else x for x in h[k]], float)
    v, d = num("wind_speed_10m"), np.radians(num("wind_direction_10m"))
    pos = {t: i for i, t in enumerate(h["time"])}
    idx = np.array([pos.get(historico.somar_horas(t0, i), -1) for i in range(n)])
    pega = lambda z: np.where(idx >= 0, z[idx], np.nan)
    return pega(-v * np.sin(d)), pega(-v * np.cos(d))


def por_vento(v: dict, u: np.ndarray, s: np.ndarray) -> dict:
    """Quanto cada poluente fica acima ou abaixo do normal, conforme o lado de onde veio o vento no dia.

    O normal é a média da própria estação nos 31 dias em volta, para a estação do ano e a troca de sensor não
    entrarem na conta. Só valem os dias em que o vento teve um lado definido.
    """
    nd = len(u) // 24
    dia = lambda z: z[:nd * 24].reshape(nd, 24)
    um, sm = np.nanmean(dia(u), 1), np.nanmean(dia(s), 1)
    firme = np.hypot(um, sm) / np.nanmean(np.hypot(dia(u), dia(s)), 1) >= .5
    lado = np.where(firme, np.round((np.degrees(np.arctan2(-um, -sm)) % 360) / 45).astype(int) % 8, -1)
    saida = {"dias": [int((lado == k).sum()) for k in range(8)], "rel": {}}
    for p in POLUENTES:
        rel = np.full((len(ESTACOES), nd), np.nan)
        for i, e in enumerate(ESTACOES):
            z = dia(v[e][p])
            q = np.isfinite(z).sum(1) >= 18
            # Nas médias de 24 horas, a última leitura do dia é a média do dia. Nos outros vale o pico.
            r = np.array([(np.nanmax(x) if p in ("o3", "no2", "co") else x[np.isfinite(x)][-1]) if bom else np.nan for x, bom in zip(z, q)])
            for d in range(nd):
                volta = r[max(0, d - 15):d + 16]
                if np.isfinite(r[d]) and np.isfinite(volta).sum() >= 15 and np.nanmean(volta) > 1:
                    rel[i, d] = r[d] / np.nanmean(volta)
        saida["rel"][p] = [None if np.isfinite(rel[:, lado == k]).any(0).sum() < 8 else round(100 * float(np.nanmean(rel[:, lado == k])) - 100) for k in range(8)]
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
