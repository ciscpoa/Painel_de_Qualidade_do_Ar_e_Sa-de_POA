"""O que muda devagar em cada região: quem mora lá e quanto o chão esquenta no verão.

População: setores do Censo 2022 (IBGE). Cada setor entra na região onde fica o centro dele.
Calor: temperatura da superfície de dia no verão, do MODIS no satélite Aqua, que passa perto das 13h30, em
composições de 8 dias com pontos de 1 km (produto MYD11A2). É o calor do chão e dos telhados, e não o do ar.
"""
from __future__ import annotations

import csv
import io
import re
import sqlite3
import struct
import tempfile
from xml.etree import ElementTree
import zipfile

import numpy as np

from . import rede
from .mapa import Mapa

CENSO = "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios/"
MALHA = CENSO + "malha_com_atributos/setores/gpkg/UF/RS/RS_setores_CD2022.gpkg"
IDADES = CENSO + "Agregados_por_Setor_csv/Agregados_por_setores_demografia_BR.zip"
DICIONARIO = CENSO + "dicionario_de_dados_agregados_por_setores_censitarios_20261113.xlsx"
MUNICIPIO = "4314902"
FAIXAS = {"c4": "0 a 4 anos", "c9": "5 a 9 anos", "i60": "60 a 69 anos", "i70": "70 anos ou mais"}

STAC = "https://planetarycomputer.microsoft.com/api/stac/v1/search"
FICHA = "https://planetarycomputer.microsoft.com/api/sas/v1/token/"
VEROES = 3


# ---------------------------------------------------------------- população
def centro(b: bytes) -> tuple[float, float]:
    """Latitude e longitude do centro do maior polígono de uma geometria do GeoPackage."""
    if b[:2] != b"GP":
        raise ValueError("geometria em formato desconhecido")
    p, maior = 8 + (0, 32, 48, 48, 64)[(b[3] >> 1) & 7], (0.0, 0.0, 0.0)

    def cabeca(p):
        e = "<" if b[p] else ">"
        t = struct.unpack_from(e + "I", b, p + 1)[0]
        return e, t % 1000, 2 + (t // 1000 in (1, 2)) + 2 * (t // 1000 == 3), p + 5

    def poligono(p):
        nonlocal maior
        e, tipo, dim, p = cabeca(p)
        if tipo != 3:
            raise ValueError(f"geometria do tipo {tipo}")
        n, = struct.unpack_from(e + "I", b, p)
        p += 4
        for k in range(n):
            m, = struct.unpack_from(e + "I", b, p)
            q = np.frombuffer(b, e + "f8", m * dim, p + 4).reshape(m, dim)
            p += 4 + 8 * m * dim
            if k == 0:
                o = q[0, :2]
                x, y = (q[:, :2] - o).T
                c = x[:-1] * y[1:] - x[1:] * y[:-1]
                a = c.sum() / 2
                if abs(a) > maior[0]:
                    maior = (abs(a), o[1] + ((y[:-1] + y[1:]) * c).sum() / (6 * a), o[0] + ((x[:-1] + x[1:]) * c).sum() / (6 * a))
        return p

    e, tipo, _, q = cabeca(p)
    if tipo == 3:
        poligono(p)
    elif tipo == 6:
        n, = struct.unpack_from(e + "I", b, q)
        q += 4
        for _ in range(n):
            q = poligono(q)
    else:
        raise ValueError(f"geometria do tipo {tipo}")
    return maior[1], maior[2]


def setores(gpkg: str) -> dict[str, tuple[int, float, float]]:
    """Moradores e centro de cada setor de Porto Alegre."""
    with sqlite3.connect(gpkg) as bd:
        tabela, coluna = bd.execute("SELECT table_name, column_name FROM gpkg_geometry_columns").fetchone()
        linhas = bd.execute(f'SELECT CD_SETOR, v0001, "{coluna}" FROM "{tabela}" WHERE CD_MUN = ?', (MUNICIPIO,)).fetchall()
    return {re.sub(r"\D", "", str(s)): (int(float(v or 0)), *centro(g)) for s, v, g in linhas if g}


def codigos(xlsx: bytes) -> dict[str, str]:
    """Acha no dicionário do IBGE o código do total de moradores e de cada faixa de idade, sem separar por sexo."""
    ns = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
    achados: dict[str, str] = {}
    with zipfile.ZipFile(io.BytesIO(xlsx)) as z:
        textos = ["".join(t.text or "" for t in si.iter(ns + "t")) for si in ElementTree.fromstring(z.read("xl/sharedStrings.xml"))]
        for nome in z.namelist():
            if not re.fullmatch(r"xl/worksheets/sheet\d+\.xml", nome):
                continue
            for linha in ElementTree.fromstring(z.read(nome)).iter(ns + "row"):
                c = [textos[int(x.findtext(ns + "v"))] if x.get("t") == "s" and x.findtext(ns + "v") else "".join(t.text or "" for t in x.iter(ns + "t")) or x.findtext(ns + "v") or "" for x in linha.iter(ns + "c")]
                cod = next((x.strip().upper() for x in c if re.fullmatch(r"\s*V010[0-4]\d\s*", x, re.I)), None)
                if not cod or not 1006 <= int(cod[1:]) <= 1041:
                    continue
                texto = " ".join(x for x in c if x.strip().upper() != cod).lower()
                if re.search(r"masculino|feminino|homens|mulheres", texto):
                    continue
                for k, faixa in FAIXAS.items():
                    if re.search(r"(?<!\d)" + faixa, texto):
                        achados.setdefault(k, cod)
                if cod == "V01006":
                    achados["total"] = cod
    if set(achados) != {*FAIXAS, "total"}:
        raise ValueError(f"o dicionário do IBGE mudou: só achei {achados}")
    return achados


def idades(arquivo_zip: bytes, quais: set[str], cod: dict[str, str]) -> dict[str, dict[str, int]]:
    """Moradores por faixa de idade em cada setor pedido. Setor com poucos domicílios vem com X e fica de fora."""
    saida = {}
    with zipfile.ZipFile(io.BytesIO(arquivo_zip)) as z:
        nome = next(n for n in z.namelist() if n.lower().endswith(".csv"))
        with io.TextIOWrapper(z.open(nome), encoding="latin-1", newline="") as f:
            leitor = csv.reader(f, delimiter=";")
            cab = [c.strip().strip('"\ufeff').upper() for c in next(leitor)]
            i = {k: cab.index(c) for k, c in cod.items()}
            s = next(k for k, c in enumerate(cab) if c.endswith("CD_SETOR"))
            for linha in leitor:
                q = re.sub(r"\D", "", linha[s])
                if q in quais:
                    v = {k: linha[j].strip() for k, j in i.items()}
                    if all(x.isdigit() for x in v.values()):
                        saida[q] = {k: int(x) for k, x in v.items()}
    return saida


def soma(mapa: Mapa, st: dict[str, tuple[int, float, float]], ida: dict[str, dict[str, int]]) -> dict[int, dict]:
    """Junta os setores por região. A parte de cada idade vem dos setores com idade informada."""
    nomes = list(st)
    x, y = mapa.xy([st[s][1] for s in nomes], [st[s][2] for s in nomes])
    onde = np.zeros(len(nomes), int)
    for r in mapa.regioes:
        onde[(onde == 0) & mapa.dentro(r["n"], x, y)] = r["n"]
    # Setor cujo centro cai na água ou na divisa fica com a região do setor mais próximo.
    for k in np.where(onde == 0)[0]:
        d = np.hypot(x - x[k], y - y[k])
        d[onde == 0] = np.inf
        onde[k] = onde[int(d.argmin())]
    saida = {}
    for r in mapa.regioes:
        dela = [s for s, n in zip(nomes, onde) if n == r["n"]]
        com = [ida[s] for s in dela if s in ida]
        base, pop = sum(q["total"] for q in com) or 1, sum(st[s][0] for s in dela)
        saida[r["n"]] = {"pop": pop, **{k: round(pop * sum(q[k] for q in com) / base) for k in FAIXAS}}
    return saida


def populacao(mapa: Mapa) -> dict[int, dict]:
    with tempfile.NamedTemporaryFile(suffix=".gpkg") as f:
        f.write(rede.pega(MALHA, timeout=300).content)
        f.flush()
        st = setores(f.name)
    cod = codigos(rede.pega(DICIONARIO, timeout=120).content)
    ida = idades(rede.pega(IDADES, timeout=300).content, set(st), cod)
    print(f"Censo 2022: {len(st)} setores, {sum(v[0] for v in st.values())} moradores, {len(ida)} setores com idade. Códigos: {cod}")
    return soma(mapa, st, ida)


# ---------------------------------------------------------------- calor do chão
def grade(mapa: Mapa, passo: float = .005) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Pontos a cada 500 m, com a região de cada um."""
    lats = mapa.lat1 - np.arange(0, mapa.h / mapa.ky, passo)
    lons = mapa.lon0 + np.arange(0, mapa.w / mapa.kx, passo)
    lo, la = (g.ravel() for g in np.meshgrid(lons, lats))
    x, y = mapa.xy(la, lo)
    n = np.zeros(la.size, int)
    for r in mapa.regioes:
        n[(n == 0) & mapa.dentro(r["n"], x, y)] = r["n"]
    return la[n > 0], lo[n > 0], n[n > 0]


def calor(mapa: Mapa, ano: int) -> tuple[str, dict[int, dict]]:
    """Média dos últimos verões (dezembro a fevereiro), o último terminando em fevereiro do ano dado."""
    import rasterio
    from rasterio.warp import transform

    la, lo, n = grade(mapa)
    soma_, vezes = {k: np.zeros(la.size) for k in ("dia", "noite")}, {k: np.zeros(la.size) for k in ("dia", "noite")}
    ficha = None
    for a in range(ano - VEROES + 1, ano + 1):
        r = rede.pega(STAC, {"collections": "modis-11A2-061", "bbox": "-51.27,-30.27,-51.01,-29.93", "datetime": f"{a - 1}-12-01T00:00:00Z/{a}-02-28T00:00:00Z", "limit": 100}, timeout=90).json()
        for item in r["features"]:
            if not item["id"].startswith("MYD11A2"):
                continue
            for k, campo in (("dia", "LST_Day_1km"), ("noite", "LST_Night_1km")):
                url = item["assets"][campo]["href"]
                if ficha is None:
                    conta, balde = re.match(r"https://(\w+)\.blob\.core\.windows\.net/([\w-]+)/", url).groups()
                    ficha = rede.pega(f"{FICHA}{conta}/{balde}").json()["token"]
                with rasterio.MemoryFile(rede.pega(f"{url}?{ficha}", timeout=120).content) as m, m.open() as t:
                    xs, ys = transform("EPSG:4326", t.crs, lo.tolist(), la.tolist())
                    i, j = (np.array(q) for q in rasterio.transform.rowcol(t.transform, xs, ys))
                    ok = (i >= 0) & (i < t.height) & (j >= 0) & (j < t.width)
                    if not ok.any():
                        continue
                    v = np.zeros(la.size)
                    v[ok] = t.read(1)[i[ok], j[ok]]
                soma_[k] += np.where(v > 0, v * .02 - 273.15, 0)
                vezes[k] += v > 0
    if vezes["dia"].max() < 10:
        raise ValueError("poucas imagens de temperatura da superfície")
    med = {k: np.where(vezes[k] >= 5, soma_[k] / np.maximum(vezes[k], 1), np.nan) for k in soma_}
    print(f"Calor do chão: até {int(vezes['dia'].max())} imagens de dia e {int(vezes['noite'].max())} de noite")
    return f"verões de {ano - VEROES} a {ano}", {r["n"]: {k: round(float(np.nanmean(med[k][n == r["n"]])), 1) for k in med} for r in mapa.regioes}
