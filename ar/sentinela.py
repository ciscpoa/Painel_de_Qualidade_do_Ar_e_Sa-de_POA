"""Sentinel-5P (Copernicus) sobre Porto Alegre, pelo acervo público da AWS, sem cadastro.

O satélite passa uma ou duas vezes por dia, entre 13h e 15h30. Usamos três medidas:
  AER_AI  índice de aerossol no ultravioleta. Fumaça de queimada e poeira dão valor positivo.
  NO2     dióxido de nitrogênio na coluna de ar, de escapamento e indústria. Entra na média de 30 dias.
  SO2     dióxido de enxofre na coluna de ar. Não aparece na página: serve de prova para a regra da verificação (ar/regra.py).
As três olham a coluna de ar inteira, e não o ar na altura da rua.

O acervo (Registry of Open Data on AWS, balde meeo-s5p) guarda cada trecho de 5 minutos da órbita já
em grade de latitude e longitude. O trecho certo é achado pelo cabeçalho, sem baixar o arquivo todo.
"""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
import re
import warnings

import numpy as np
import rasterio
from rasterio.errors import NotGeoreferencedWarning
from rasterio.windows import from_bounds
import requests

from .config import FUSO

warnings.simplefilter("ignore", NotGeoreferencedWarning)
ACERVO = "https://meeo-s5p.s3.amazonaws.com/"
PRODUTOS = {"fumaca": ("L2__AER_AI", "PRODUCT_aerosol_index_340_380"), "no2": ("L2__NO2___", "PRODUCT_nitrogendioxide_tropospheric_column"),
            "so2": ("L2__SO2___", "PRODUCT_sulfurdioxide_total_vertical_column")}
HORAS_UTC = ("16", "17", "18")                    # passagens sobre Porto Alegre
CAIXA_FUMACA = (-51.7, -30.5, -50.7, -29.6)       # oeste, sul, leste, norte
CAIXA_NO2 = (-51.36, -30.30, -51.00, -29.92)
PASSO_NO2 = 0.02
QA_MINIMO = {"fumaca": 0, "no2": 75, "so2": 50}   # o guia de cada produto pede qualidade acima de 0,75 no NO2 e de 0,5 no SO2
COBERTURA_MINIMA = 0.5
COBERTURA_SO2 = 0.3
UMOL_POR_DU = 446.15                              # 1 unidade Dobson em µmol/m²
SEM_DADO = -9999.0
_sessao = requests.Session()


def _pega(chave: str, bytes_: str | None = None) -> bytes:
    for n in range(3):
        try:
            r = _sessao.get(ACERVO + chave, headers={"Range": f"bytes={bytes_}"} if bytes_ else {}, timeout=90)
            r.raise_for_status()
            return r.content
        except requests.RequestException:
            if n == 2:
                raise
    raise RuntimeError("inalcançável")


def _lista(prefixo: str) -> list[str]:
    r = _sessao.get(ACERVO, params={"list-type": "2", "prefix": prefixo, "max-keys": "1000"}, timeout=60)
    r.raise_for_status()
    return re.findall(r"<Key>([^<]+\.tif)</Key>", r.text)


def _limites(chave: str):
    with rasterio.MemoryFile(_pega(chave, "0-65535")) as m, m.open() as r:
        return tuple(r.bounds)


def _recorta(conteudo: bytes, caixa) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Valores do recorte com a latitude e a longitude do centro de cada célula."""
    with rasterio.MemoryFile(conteudo) as m, m.open() as r:
        j = from_bounds(*caixa, transform=r.transform).round_offsets().round_lengths()
        a = r.read(1, window=j, boundless=True, fill_value=SEM_DADO).astype(float)
        t = r.window_transform(j)
        a[(a <= SEM_DADO) | ~np.isfinite(a) | (np.abs(a) > 1e20)] = np.nan
        lin, col = np.indices(a.shape)
        return a, t.f + (lin + .5) * t.e, t.c + (col + .5) * t.a


def passagens(dia: date, produto: str, caixa) -> dict[str, list[tuple[datetime, np.ndarray, np.ndarray, np.ndarray]]]:
    """Trechos do dia que cobrem a caixa, por órbita."""
    nome, variavel = PRODUTOS[produto]
    pasta = f"COGT/NRTI/{nome}/{dia:%Y/%m/%d}/S5P_NRTI_{nome}_{dia:%Y%m%d}T"
    todas = [k for h in HORAS_UTC for k in _lista(pasta + h)]
    alvo = [k for k in todas if k.endswith(f"{variavel}_4326.tif")]
    saida: dict[str, list] = {}
    for k in alvo:
        o, s, l, n = _limites(k)
        # Perto do polo a grade dá a volta ao mundo; esses trechos não servem.
        if l - o > 120 or o > caixa[2] or l < caixa[0] or s > caixa[3] or n < caixa[1]:
            continue
        a, lat, lon = _recorta(_pega(k), caixa)
        if QA_MINIMO[produto]:
            q = k.replace(variavel, "PRODUCT_qa_value")
            if q in todas:
                qa, _, _ = _recorta(_pega(q), caixa)
                if np.nanmax(qa, initial=0) <= 1:
                    qa = qa * 100
                if qa.shape == a.shape:
                    a = np.where(qa > QA_MINIMO[produto], a, np.nan)
        p = re.search(r"_(\d{8}T\d{6})_\d{8}T\d{6}_(\d{5})_", k)
        if np.isfinite(a).any():
            saida.setdefault(p.group(2), []).append((datetime.strptime(p.group(1), "%Y%m%dT%H%M%S").replace(tzinfo=timezone.utc), a, lat, lon))
    return saida


def fumaca(dia: date) -> dict | None:
    """Índice de aerossol médio sobre a cidade e o entorno.

    Nos dias com duas passagens vale a menor. Na borda da faixa o índice fica cerca de 2 pontos mais alto
    sem fumaça nenhuma. Fumaça de verdade aparece nas duas.
    """
    r = []
    for orbita, trechos in passagens(dia, "fumaca", CAIXA_FUMACA).items():
        v = np.concatenate([a.ravel() for _, a, _, _ in trechos])
        cheio = max(np.isfinite(a).mean() for _, a, _, _ in trechos)
        if cheio >= COBERTURA_MINIMA:
            r.append({"v": round(float(np.nanmean(v)), 2), "hora": (min(t for t, *_ in trechos) + timedelta(minutes=3)).astimezone(FUSO).strftime("%Y-%m-%dT%H:%M"), "orbita": orbita})
    if not r:
        return None
    menor = min(r, key=lambda x: x["v"])
    return {"dia": dia.isoformat(), "v": menor["v"], "hora": menor["hora"], "passagens": len(r)}


def grade_no2() -> tuple[np.ndarray, np.ndarray]:
    o, s, l, n = CAIXA_NO2
    return np.round(np.arange(s + PASSO_NO2 / 2, n, PASSO_NO2), 3), np.round(np.arange(o + PASSO_NO2 / 2, l, PASSO_NO2), 3)


def no2(dia: date) -> list[list[int | None]]:
    """NO2 de cada passagem na grade fixa da cidade, em µmol/m², com o vizinho mais próximo."""
    glat, glon = grade_no2()
    yy, xx = np.meshgrid(glat, glon, indexing="ij")
    folga = 0.05
    caixa = (CAIXA_NO2[0] - folga, CAIXA_NO2[1] - folga, CAIXA_NO2[2] + folga, CAIXA_NO2[3] + folga)
    saida = []
    for trechos in passagens(dia, "no2", caixa).values():
        g = np.full(yy.shape, np.nan)
        for _, a, lat, lon in trechos:
            i = np.rint((lat[0, 0] - yy) / abs(lat[1, 0] - lat[0, 0])).astype(int).clip(0, a.shape[0] - 1)
            j = np.rint((xx - lon[0, 0]) / (lon[0, 1] - lon[0, 0])).astype(int).clip(0, a.shape[1] - 1)
            g = np.where(np.isfinite(g), g, a[i, j])
        if np.isfinite(g).mean() >= .2:
            saida.append([None if not np.isfinite(v) else int(round(v * 1e6)) for v in g.ravel()])
    return saida


def so2(dia: date) -> tuple[float | None, int]:
    """SO2 médio sobre a cidade, em unidades Dobson, e em quantos trechos havia céu limpo para medir."""
    bons = [a[np.isfinite(a)] for trechos in passagens(dia, "so2", CAIXA_NO2).values() for _, a, _, _ in trechos if np.isfinite(a).mean() >= COBERTURA_SO2]
    return (round(float(np.concatenate(bons).mean()) * 1e6 / UMOL_POR_DU, 3) if bons else None), len(bons)


def em_paralelo(funcao, dias: list[date], fios: int = 8) -> dict[date, object]:
    def uma(d):
        try:
            return funcao(d)
        except Exception as e:  # noqa: BLE001 - um dia com problema não pode derrubar os outros
            print(f"  {d}: {type(e).__name__}: {e}")
            return e
    with ThreadPoolExecutor(fios) as ex:
        return dict(zip(dias, ex.map(uma, dias)))
