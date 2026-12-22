"""Focos de queimada do Programa Queimadas do INPE, dos arquivos diários da América do Sul.

Vários satélites veem o mesmo fogo muitas vezes no dia. Aqui cada quadrado de 5 km com fogo conta uma
vez por dia. Por isso os números não são iguais aos totais oficiais do INPE, que usam um só satélite
de referência. Servem para comparar um dia com o outro. Os dias seguem o horário de Greenwich.
"""
from __future__ import annotations

import csv
from datetime import date, timedelta
import io
import math
import unicodedata

from . import rede
from .config import PASTA_HISTORICO, URL_INPE

CENTRO = (-30.06, -51.18)          # Porto Alegre
RAIO_KM = 100
LADO = 0.05                        # quadrado de cerca de 5 km
# Ponto que aparece em muitos dias do mês costuma ser chaminé ou forno de indústria, e não queimada.
DIAS_PONTO_FIXO, JANELA_PONTO_FIXO = 5, 30
RESUMO = PASTA_HISTORICO / "satelite" / "queimadas.csv"
PERTO = PASTA_HISTORICO / "satelite" / "focos_perto.csv"
CAMPOS_RESUMO = ("data", "rs", "brasil", "america_sul", "fechado")
CAMPOS_PERTO = ("data", "lat", "lon", "municipio", "km", "deteccoes", "ultima_gmt")


def _simples(t: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", (t or "").strip().lower()) if unicodedata.category(c) != "Mn")


def _nome(t: str | None) -> str:
    """CAXIAS DO SUL vira Caxias do Sul."""
    return " ".join(p if p in ("da", "das", "de", "do", "dos", "e") else p.capitalize() for p in (t or "").lower().split())


def distancia(lat: float, lon: float) -> float:
    dy, dx = (lat - CENTRO[0]) * 110.9, (lon - CENTRO[1]) * 111.3 * math.cos(math.radians(CENTRO[0]))
    return math.hypot(dx, dy)


def interpreta(texto: str) -> dict:
    """Conta os quadrados com fogo e lista os que estão perto de Porto Alegre."""
    leitor = csv.DictReader(io.StringIO(texto.lstrip("\ufeff")))
    nomes = {_simples(c): c for c in leitor.fieldnames or []}
    falta = [c for c in ("lat", "lon", "pais") if c not in nomes]
    if falta:
        raise ValueError(f"o arquivo do INPE mudou, sem as colunas {falta}")
    rs, brasil, america, perto = set(), set(), set(), {}
    for x in leitor:
        try:
            lat, lon = float(x[nomes["lat"]]), float(x[nomes["lon"]])
        except (TypeError, ValueError):
            continue
        q = (math.floor(lat / LADO), math.floor(lon / LADO))
        america.add(q)
        if _simples(x[nomes["pais"]]) == "brasil":
            brasil.add(q)
            if _simples(x.get(nomes.get("estado", ""), "")) == "rio grande do sul":
                rs.add(q)
        km = distancia(lat, lon)
        if km <= RAIO_KM:
            p = perto.setdefault(q, {"lat": round(lat, 3), "lon": round(lon, 3), "municipio": _nome(x.get(nomes.get("municipio", ""))), "km": round(km), "deteccoes": 0, "ultima_gmt": ""})
            p["deteccoes"] += 1
            p["ultima_gmt"] = max(p["ultima_gmt"], (x.get(nomes.get("data_hora_gmt", "")) or "")[:16])
    return {"rs": len(rs), "brasil": len(brasil), "america_sul": len(america), "perto": sorted(perto.values(), key=lambda p: p["km"])}


def _le(arq) -> list[dict]:
    if not arq.exists():
        return []
    with arq.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def _grava(arq, campos, linhas) -> None:
    t = io.StringIO()
    w = csv.DictWriter(t, campos, lineterminator="\n", extrasaction="ignore")
    w.writeheader()
    w.writerows(linhas)
    rede.grava(arq, t.getvalue())


def pendentes(hoje_gmt: date, dias: int = 31) -> list[date]:
    """Dias que ainda não têm o arquivo final. O de ontem fecha hoje às 9h05, no horário de Brasília."""
    fechados = {x["data"] for x in _le(RESUMO) if x["fechado"] == "1"}
    return [d for d in (hoje_gmt - timedelta(days=i) for i in range(dias)) if d.isoformat() not in fechados]


def baixa(dia: date) -> dict:
    r = rede.pega(f"{URL_INPE}America_Sul/focos_diario_{dia:%Y%m%d}.csv", timeout=120, tentativas=2)
    r.encoding = "utf-8"
    return interpreta(r.text)


def guarda(resultados: dict[date, dict], fechados: set[date]) -> None:
    resumo = {x["data"]: x for x in _le(RESUMO)}
    perto = [x for x in _le(PERTO) if date.fromisoformat(x["data"]) not in resultados]
    for d, r in resultados.items():
        resumo[d.isoformat()] = {"data": d.isoformat(), **{c: r[c] for c in ("rs", "brasil", "america_sul")}, "fechado": int(d in fechados)}
        perto += [{"data": d.isoformat(), **p} for p in r["perto"]]
    _grava(RESUMO, CAMPOS_RESUMO, [resumo[d] for d in sorted(resumo)])
    _grava(PERTO, CAMPOS_PERTO, sorted(perto, key=lambda x: (x["data"], int(x["km"]))))


def para_pagina(dias: int = 30) -> dict | None:
    """Resumo dos últimos dias, sem os pontos fixos."""
    resumo = _le(RESUMO)[-dias:]
    if not resumo:
        return None
    ultimo = date.fromisoformat(resumo[-1]["data"])
    corte = (ultimo - timedelta(days=JANELA_PONTO_FIXO)).isoformat()
    perto = _le(PERTO)
    vezes: dict[tuple, set] = {}
    chave = lambda x: (math.floor(float(x["lat"]) / LADO), math.floor(float(x["lon"]) / LADO))
    for x in perto:
        if x["data"] > corte:
            vezes.setdefault(chave(x), set()).add(x["data"])
    fixos = {q for q, d in vezes.items() if len(d) >= DIAS_PONTO_FIXO}
    queimadas = [x for x in perto if chave(x) not in fixos]
    conta: dict[str, int] = {}
    for x in queimadas:
        conta[x["data"]] = conta.get(x["data"], 0) + 1
    recente = (ultimo - timedelta(days=1)).isoformat()
    return {
        "dias": [{"d": x["data"], "perto": conta.get(x["data"], 0), "rs": int(x["rs"]), "br": int(x["brasil"]), "as": int(x["america_sul"]), "f": int(x["fechado"])} for x in resumo],
        "perto": [{"d": x["data"], "m": x["municipio"], "km": int(x["km"]), "lat": float(x["lat"]), "lon": float(x["lon"])} for x in sorted(queimadas, key=lambda x: int(x["km"])) if x["data"] >= recente][:5],
        "raio": RAIO_KM, "fixos": len(fixos),
    }
