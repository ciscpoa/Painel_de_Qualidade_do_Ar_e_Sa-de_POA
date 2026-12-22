"""MP2,5 de longo prazo do SatPM (V6.GL.03), recortado para Porto Alegre.

O SatPM junta satélite, modelo e estações do mundo todo e estima o MP2,5 perto do solo em células de
cerca de 1 km, por ano, desde 1998. O detalhe de verdade é mais grosso que a célula.
A leitura busca só o pedaço de Porto Alegre, sem baixar o arquivo inteiro.
"""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor

import numpy as np
import requests

from .mapa import Mapa

URL = "https://satpmdata.s3.amazonaws.com/V6GL03/CNNPM25/Annual/SA/V6GL03.CNNPM25.SA.{a}01-{a}12.nc"
PRIMEIRO_ANO = 1998
SUL, NORTE, OESTE, LESTE = -30.32, -29.90, -51.36, -50.98


def existe(ano: int) -> bool:
    try:
        return requests.head(URL.format(a=ano), timeout=30).status_code == 200
    except requests.RequestException:
        return False


def recorte(url: str) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Latitudes de sul para norte, longitudes de oeste para leste e a grade em µg/m³."""
    import fsspec
    import h5netcdf

    with fsspec.open(url, "rb", block_size=2**20) as f, h5netcdf.File(f, "r") as nc:
        nomes = {k.lower(): k for k in nc.variables}
        nla = next(nomes[k] for k in ("lat", "latitude", "y") if k in nomes)
        nlo = next(nomes[k] for k in ("lon", "longitude", "x") if k in nomes)
        la, lo = np.asarray(nc.variables[nla][:], float), np.asarray(nc.variables[nlo][:], float)
        v = next(v for k, v in nc.variables.items() if len(v.shape) >= 2 and len(la) in v.shape and len(lo) in v.shape and "uncert" not in k.lower())
        dims = list(v.dimensions)
        ea = dims.index(nla) if nla in dims else v.shape.index(len(la))
        eo = dims.index(nlo) if nlo in dims else next(i for i, n in enumerate(v.shape) if n == len(lo) and i != ea)
        i, j = np.where((la >= SUL) & (la <= NORTE))[0], np.where((lo >= OESTE) & (lo <= LESTE))[0]
        fatia: list = [0] * len(v.shape)
        fatia[ea], fatia[eo] = slice(i[0], i[-1] + 1), slice(j[0], j[-1] + 1)
        g = np.asarray(v[tuple(fatia)], float)
        g = g if ea < eo else g.T
        vazio = v.attrs.get("_FillValue", v.attrs.get("missing_value"))
        if vazio is not None:
            g[g == float(np.ravel(vazio)[0])] = np.nan
        g = g * float(np.ravel(v.attrs.get("scale_factor", 1))[0]) + float(np.ravel(v.attrs.get("add_offset", 0))[0])
    g[(g < 0) | (g > 2000)] = np.nan
    la, lo = la[i], lo[j]
    if la[0] > la[-1]:
        la, g = la[::-1], g[::-1]
    if lo[0] > lo[-1]:
        lo, g = lo[::-1], g[:, ::-1]
    return la, lo, g


def pesos(mapa: Mapa, la: np.ndarray, lo: np.ndarray) -> dict[int, np.ndarray]:
    """Quanto de cada célula cai em cada região, com 25 pontos por célula."""
    dy, dx, passos = abs(la[1] - la[0]), abs(lo[1] - lo[0]), (-.4, -.2, 0, .2, .4)
    lats = np.array([y + u * dy for y in la for _ in lo for u in passos for _ in passos])
    lons = np.array([x + v * dx for _ in la for x in lo for _ in passos for v in passos])
    px, py = mapa.xy(lats, lons)
    livre, saida = np.ones(px.size, bool), {}
    for r in mapa.regioes:
        d = mapa.dentro(r["n"], px, py) & livre
        livre &= ~d
        saida[r["n"]] = d.reshape(len(la), len(lo), 25).sum(2).astype(float)
    return saida


def media_peso(g: np.ndarray, w: np.ndarray) -> float | None:
    ok = np.isfinite(g) & (w > 0)
    return float((g[ok] * w[ok]).sum() / w[ok].sum()) if ok.any() else None


def monta(ultimo: int) -> dict:
    """Mapa com a média dos três últimos anos, série anual da cidade e média por região."""
    anos = list(range(PRIMEIRO_ANO, ultimo + 1))
    with ThreadPoolExecutor(4) as ex:
        grades = dict(zip(anos, ex.map(lambda a: recorte(URL.format(a=a)), anos)))
    la, lo, _ = grades[ultimo]
    w = pesos(Mapa.carrega(), la, lo)
    cidade = sum(w.values())
    mapa = np.nanmean([grades[a][2] for a in anos[-3:]], axis=0)
    mapa[cidade == 0] = np.nan
    r2 = lambda z: None if z is None or not np.isfinite(z) else round(float(z), 2)
    return {
        "pm25": {"rotulo": f"média de {anos[-3]} a {anos[-1]}", "lat": [round(float(z), 4) for z in la], "lon": [round(float(z), 4) for z in lo], "v": [[r2(z) for z in l] for l in mapa]},
        "serie": {"anos": anos, "v": [r2(media_peso(grades[a][2], cidade)) for a in anos]},
        "regioes": [{"n": n, "pm25": r2(media_peso(mapa, p))} for n, p in w.items()],
    }


def no_ponto(sat: dict, lat: float, lon: float) -> float:
    """MP2,5 do mapa nas nove células em volta de um ponto."""
    p = sat["pm25"]
    la, lo, g = np.array(p["lat"]), np.array(p["lon"]), np.array([[np.nan if z is None else z for z in l] for l in p["v"]], float)
    i, j = int(np.abs(la - lat).argmin()), int(np.abs(lo - lon).argmin())
    return float(np.nanmean(g[max(0, i - 1):i + 2, max(0, j - 1):j + 2]))
