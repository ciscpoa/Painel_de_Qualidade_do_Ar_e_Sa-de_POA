"""Guarda as leituras hora a hora e o maior índice de cada dia.

dados/horario/AAAA-MM.csv   uma linha por hora e estação, com o índice de cada poluente
dados/diario.csv            maior índice do dia por estação, publicado e conferido
"""
from __future__ import annotations

import csv
from datetime import date, datetime, timedelta
import io
from pathlib import Path

from . import rede
from .config import ESTACOES, HORAS_ZERO_SEGUIDAS, PASTA_HISTORICO, POLUENTES
from .verificacao import Verificacao

CANAIS = (*POLUENTES, "iqar")
Linhas = dict[tuple[str, str], dict[str, int]]


def somar_horas(hora: str, n: int) -> str:
    return (datetime.fromisoformat(hora) + timedelta(hours=n)).strftime("%Y-%m-%dT%H:00")


def _arquivo(mes: str, pasta: Path) -> Path:
    return pasta / "horario" / f"{mes}.csv"


def le(inicio: str, fim: str, pasta: Path = PASTA_HISTORICO) -> dict[tuple[str, str], dict]:
    """Lê o histórico entre duas horas, com as pontas incluídas."""
    saida: dict[tuple[str, str], dict] = {}
    mes = date.fromisoformat(inicio[:7] + "-01")
    while mes.isoformat()[:7] <= fim[:7]:
        arq = _arquivo(mes.isoformat()[:7], pasta)
        if arq.exists():
            with arq.open(encoding="utf-8", newline="") as f:
                for x in csv.DictReader(f):
                    if inicio <= x["hora"] <= fim and x["estacao"] in ESTACOES:
                        saida[(x["hora"], x["estacao"])] = {**{c: int(x[c]) for c in CANAIS if x.get(c) not in (None, "")}, "fonte": x.get("fonte") or ""}
        mes = (mes + timedelta(days=32)).replace(day=1)
    return saida


def junta(novas: Linhas, fonte: str, substitui: bool, pasta: Path = PASTA_HISTORICO) -> int:
    """Soma leituras ao histórico. Sem `substitui`, só preenche o que está vazio. Devolve quantos valores mudaram."""
    mudou = 0
    for mes in sorted({h[:7] for h, _ in novas}):
        atual = le(f"{mes}-01T00:00", f"{mes}-31T23:00", pasta)
        antes = mudou
        for (hora, est), valores in novas.items():
            if hora[:7] != mes or est not in ESTACOES:
                continue
            linha = atual.setdefault((hora, est), {"fonte": ""})
            entrou = 0
            for c, v in valores.items():
                if c in CANAIS and v is not None and linha.get(c) != v and (substitui or c not in linha):
                    linha[c] = int(v)
                    entrou += 1
            if entrou:
                fontes = [q for q in linha["fonte"].split("+") if q]
                linha["fonte"] = "+".join(fontes if fonte in fontes else [*fontes, fonte])
                mudou += entrou
        if mudou > antes:
            txt = io.StringIO()
            w = csv.writer(txt, lineterminator="\n")
            w.writerow(["hora", "estacao", *CANAIS, "fonte"])
            for (hora, est), x in sorted(atual.items()):
                w.writerow([hora, est, *(x.get(c, "") for c in CANAIS), x["fonte"]])
            rede.grava(_arquivo(mes, pasta), txt.getvalue())
    return mudou


def faltas(inicio: str, fim: str, pasta: Path = PASTA_HISTORICO) -> list[str]:
    """Horas do período em que alguma estação não tem nenhuma leitura dos quatro poluentes da previsão."""
    h, tem, saida = inicio, le(inicio, fim, pasta), []
    while h <= fim:
        if any(not any(c in tem.get((h, e), {}) for c in ("mp25", "mp10", "o3", "no2")) for e in ESTACOES):
            saida.append(h)
        h = somar_horas(h, 1)
    return saida


def series(inicio: str, n: int, pasta: Path = PASTA_HISTORICO) -> dict[str, dict[str, list[int | None]]]:
    """Histórico em listas, uma por estação e poluente, para a página."""
    horas = [somar_horas(inicio, i) for i in range(n)]
    tem = le(horas[0], horas[-1], pasta)
    return {e: {p: [tem.get((h, e), {}).get(p) for h in horas] for p in POLUENTES} for e in ESTACOES}


def parados(sers: dict[str, dict[str, list]], inicio: str) -> list[dict]:
    """Canais em zero há muitas horas seguidas, até a última leitura. Sensor parado não é ar limpo."""
    saida = []
    for est, canais in sers.items():
        for pol, minimo in HORAS_ZERO_SEGUIDAS.items():
            v = canais[pol]
            com = [i for i, x in enumerate(v) if x is not None]
            q = 0
            for i in reversed(com):
                if v[i] != 0:
                    break
                q += 1
            if q >= minimo:
                desde = somar_horas(inicio, com[-q])
                saida.append({"estacoes": [est], "poluente": pol, "desde": desde, "ate": None,
                              "motivo": f"Índice parado em zero desde as {int(desde[11:13])}h desse dia.", "automatico": True})
    return saida


def le_diario(pasta: Path = PASTA_HISTORICO) -> dict[tuple[str, str], dict]:
    arq = pasta / "diario.csv"
    if not arq.exists():
        return {}
    n = lambda t: int(t) if t not in (None, "") else None
    with arq.open(encoding="utf-8", newline="") as f:
        return {(x["data"], x["estacao"]): {"publicado": n(x["publicado"]), "conferido": n(x["conferido"]), "horas": n(x["horas"]) or 0} for x in csv.DictReader(f)}


def atualiza_diario(inicio: str, fim: str, ver: Verificacao, pasta: Path = PASTA_HISTORICO) -> dict[tuple[str, str], dict]:
    """Refaz o maior índice dos dias do período. Um dia só é trocado por outro com o mesmo número de horas ou mais."""
    dias = le_diario(pasta)
    novo: dict[tuple[str, str], dict] = {}
    for (hora, est), x in le(inicio, fim, pasta).items():
        d = novo.setdefault((hora[:10], est), {"publicado": None, "conferido": None, "horas": 0})
        todos = [x[p] for p in POLUENTES if p in x]
        bons = [x[p] for p in POLUENTES if p in x and not ver.vale(est, p, hora)]
        pub = x.get("iqar", max(todos, default=None))
        d["publicado"] = max((v for v in (d["publicado"], pub) if v is not None), default=None)
        d["conferido"] = max([v for v in (d["conferido"], *bons) if v is not None], default=None)
        d["horas"] += bool(todos)
    for k, d in novo.items():
        if d["horas"] >= dias.get(k, {"horas": 0})["horas"]:
            dias[k] = d
    txt = io.StringIO()
    w = csv.writer(txt, lineterminator="\n")
    w.writerow(["data", "estacao", "publicado", "conferido", "horas"])
    vazio = lambda v: "" if v is None else v
    for (dia, est), d in sorted(dias.items()):
        w.writerow([dia, est, vazio(d["publicado"]), vazio(d["conferido"]), d["horas"]])
    rede.grava(pasta / "diario.csv", txt.getvalue())
    return dias
