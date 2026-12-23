"""Boletim diário da Fepam para Porto Alegre, que vem de outra rede e serve de comparação.

Só a página do dia é lida. O robots.txt do site fecha os endereços com "?", que levam aos dias antigos, então o
histórico vai se formando aqui, um boletim por dia, em dados/fepam.csv.
"""
from __future__ import annotations

import csv
import html as h
import io
from pathlib import Path
import re

from . import rede
from .config import PASTA_HISTORICO, URL_FEPAM

ARQUIVO = PASTA_HISTORICO / "fepam.csv"
CAMPOS = ("data", "estacao", "indice", "poluente", "classificacao")
# A ordem importa: "MP2,5" e "MP10" antes de "CO", que também aparece dentro de outras palavras.
POLUENTE = (("mp25", r"2[,.]5"), ("mp10", r"MP\s*10|PI\s*10|10\s*MICR"), ("o3", r"O\s*3|OZ[OÔ]NIO"), ("no2", r"NO\s*2|NITROG"), ("so2", r"SO\s*2|ENXOFRE"), ("co", r"\bCO\b|CARBONO"))


def _texto(pedaco: str) -> str:
    return " ".join(h.unescape(re.sub(r"<[^>]*>", " ", pedaco)).split())


def interpreta(pagina: str) -> list[dict]:
    """As linhas de Porto Alegre no boletim. Cada linha tem estação, poluentes, poluente crítico, índice e classificação."""
    data = re.search(r"Data:\s*(\d{2})/(\d{2})/(\d{4})", _texto(pagina), re.I)
    if not data:
        raise ValueError("o boletim veio sem a data")
    dia = "-".join(reversed(data.groups()))
    saida = []
    for linha in re.split(r"<tr\b", pagina, flags=re.I)[1:]:
        celulas = [_texto("<" + re.split(r"</t(?:d|h|r|able)\b", c, maxsplit=1, flags=re.I)[0]) for c in re.split(r"<(?=t[dh]\b)", linha, flags=re.I)[1:]]
        if not celulas or not re.match(r"PORTO\s+ALEGRE", celulas[0], re.I):
            continue
        i = next((k for k, c in enumerate(celulas) if k > 1 and re.fullmatch(r"\d{1,3}", c)), None)
        if i is None:
            continue
        critico = (re.findall(r"\(([^()]*)\)", celulas[i - 1]) or [celulas[i - 1]])[-1]
        pol = next((p for p, padrao in POLUENTE if re.search(padrao, critico, re.I)), None) or next((p for p, padrao in POLUENTE if re.search(padrao, celulas[i - 1], re.I)), None)
        if pol and int(celulas[i]) <= 400:
            nome = celulas[0].split("/", 1)[-1].strip()
            saida.append({"data": dia, "estacao": nome, "indice": int(celulas[i]), "poluente": pol, "classificacao": (celulas[i + 1] if i + 1 < len(celulas) else "").capitalize()})
    if not saida:
        raise ValueError(f"o boletim de {dia} veio sem índice para Porto Alegre")
    return saida


def le(arquivo: Path = ARQUIVO) -> list[dict]:
    if not arquivo.exists():
        return []
    with arquivo.open(encoding="utf-8", newline="") as f:
        return [{**x, "indice": int(x["indice"])} for x in csv.DictReader(f)]


def guarda(novos: list[dict], arquivo: Path = ARQUIVO) -> int:
    """Soma os boletins que faltam. Se a Fepam corrigir um dia, vale o valor mais novo."""
    antes = le(arquivo)
    todos = {(x["data"], x["estacao"]): x for x in (*antes, *novos)}
    linhas = [todos[k] for k in sorted(todos)]
    if linhas != antes:
        txt = io.StringIO()
        w = csv.DictWriter(txt, CAMPOS, lineterminator="\n")
        w.writeheader()
        w.writerows(linhas)
        rede.grava(arquivo, txt.getvalue())
    return len(linhas) - len(antes)


def coleta() -> list[dict]:
    r = rede.pega(URL_FEPAM)
    if "charset" not in r.headers.get("content-type", "").lower():
        r.encoding = r.apparent_encoding
    return interpreta(r.text)


def compara(boletins: list[dict], linhas: dict, estacoes: list[str]) -> list[dict]:
    """O boletim ao lado do que as nossas estações deram no mesmo dia, para o mesmo poluente.

    Nas médias de 24 horas vale a última leitura do dia, que é a média do dia inteiro. Nos outros vale o pico.
    """
    saida = []
    for b in boletins:
        nossas = {}
        for e in estacoes:
            v = [q for q in (linhas.get((f"{b['data']}T{hora:02d}:00", e), {}).get(b["poluente"]) for hora in range(24)) if q is not None]
            if len(v) >= 18:
                nossas[e] = v[-1] if b["poluente"] in ("mp25", "mp10", "so2") else max(v)
        saida.append({"d": b["data"], "e": b["estacao"], "i": b["indice"], "p": b["poluente"], "est": nossas})
    return saida
