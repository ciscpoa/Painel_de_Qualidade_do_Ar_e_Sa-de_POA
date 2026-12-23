"""Satélite do dia: fumaça, NO2 e SO2 do Sentinel-5P e queimadas do INPE.

Roda junto com a coleta das estações, mas só trabalha quando pode haver dado novo. Se ficar dias sem
rodar, ele mesmo busca os dias que faltam.

    python atualizar_satelite.py --precisa    diz se há o que buscar agora (não usa o rasterio)
    python atualizar_satelite.py              busca e grava docs/dados/satelite_diario.json
"""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
import csv
from datetime import date, datetime, timedelta, timezone
import io
import sys

from ar import queimadas, rede
from ar.config import FUSO, PASTA_HISTORICO, PASTA_PAGINA

SAIDA = PASTA_PAGINA / "satelite_diario.json"
PASTA = PASTA_HISTORICO / "satelite"
DIAS = PASTA / "sentinela.csv"
SO2 = PASTA / "so2.csv"
CAMPOS = ("data", "aerossol", "hora", "passagens", "passagens_no2", "fechado")
JANELA = 30              # dias da média de NO2 e do gráfico de fumaça
HORA_PRIMEIRA, HORA_ULTIMA = 14, 20      # quando os arquivos de hoje aparecem no acervo
HORAS_ENTRE_QUEIMADAS = 3


def le_dias() -> dict[str, dict]:
    if not DIAS.exists():
        return {}
    with DIAS.open(encoding="utf-8", newline="") as f:
        return {x["data"]: x for x in csv.DictReader(f)}


def dias_do_sentinela(agora: datetime) -> list[date]:
    prontos = {d for d, x in le_dias().items() if x["fechado"] == "1"}
    hoje = agora.date()
    return [d for d in (hoje - timedelta(days=i) for i in range(JANELA + 1))
            if d.isoformat() not in prontos and (d < hoje or agora.hour >= HORA_PRIMEIRA)]


def _le_so2() -> dict[str, str]:
    """As linhas do arquivo, por dia. O dia sem céu limpo também tem linha, com o valor em branco."""
    return {l[:10]: l for l in SO2.read_text(encoding="utf-8").splitlines()[1:]} if SO2.exists() else {}


def dias_do_so2(agora: datetime) -> list[date]:
    """Os dias terminados que ainda não foram lidos."""
    prontos, ultimo = _le_so2(), agora.date() - timedelta(days=agora.hour < HORA_ULTIMA)
    return [d for d in (ultimo - timedelta(days=i) for i in range(JANELA)) if d.isoformat() not in prontos]


def hora_das_queimadas(agora: datetime) -> bool:
    ultima = ((rede.le_json(SAIDA) or {}).get("queimadas") or {}).get("em")
    return not ultima or agora.replace(tzinfo=None) - datetime.fromisoformat(ultima) >= timedelta(hours=HORAS_ENTRE_QUEIMADAS, minutes=-15)


def _arquivo_no2(mes: str):
    return PASTA / "no2" / f"{mes}.csv"


def _le_no2(mes: str) -> list[list[str]]:
    a = _arquivo_no2(mes)
    return [l.split(",") for l in a.read_text(encoding="utf-8").splitlines()[1:]] if a.exists() else []


def atualiza_sentinela(agora: datetime) -> None:
    from ar import sentinela       # só aqui, porque precisa do rasterio

    alvo = dias_do_sentinela(agora)
    if not alvo:
        print("Sentinel-5P: nada novo para buscar.")
        return
    fumaca, no2 = sentinela.em_paralelo(sentinela.fumaca, alvo), sentinela.em_paralelo(sentinela.no2, alvo)
    dias = le_dias()
    linhas_no2: dict[str, list] = {}
    for d in alvo:
        f, n = fumaca[d], no2[d]
        if isinstance(f, Exception) or isinstance(n, Exception):
            continue            # fica aberto para a próxima rodada
        fechado = d < agora.date() or agora.hour >= HORA_ULTIMA
        dias[d.isoformat()] = {"data": d.isoformat(), "aerossol": f["v"] if f else "", "hora": f["hora"][11:] if f else "", "passagens": f["passagens"] if f else 0,
                               "passagens_no2": len(n), "fechado": int(fechado)}
        linhas_no2[d.isoformat()] = [[d.isoformat(), " ".join("-" if v is None else str(v) for v in p)] for p in n]
    for mes in sorted({d[:7] for d in linhas_no2}):
        ficam = [l for l in _le_no2(mes) if l[0] not in linhas_no2]
        todas = sorted(ficam + [l for d, ls in linhas_no2.items() if d[:7] == mes for l in ls])
        rede.grava(_arquivo_no2(mes), "data,umol_m2_por_celula\n" + "".join(",".join(l) + "\n" for l in todas))
    t = io.StringIO()
    w = csv.DictWriter(t, CAMPOS, lineterminator="\n")
    w.writeheader()
    w.writerows(dias[d] for d in sorted(dias))
    rede.grava(DIAS, t.getvalue())
    print(f"Sentinel-5P: {len(alvo)} dia(s) consultado(s), {sum(isinstance(v, dict) for v in fumaca.values())} com o índice de fumaça.")


def atualiza_so2(agora: datetime) -> None:
    """Guarda o SO2 do satélite, que a regra da verificação compara com o das estações compactas."""
    alvo = dias_do_so2(agora)
    if not alvo:
        return
    from ar import sentinela

    r = {d.isoformat(): v for d, v in sentinela.em_paralelo(sentinela.so2, alvo).items() if not isinstance(v, Exception)}
    linhas = _le_so2() | {d: f"{d},{'' if v is None else f'{v:.3f}'},{n}" for d, (v, n) in r.items()}
    rede.grava(SO2, "data,so2_du,passagens\n" + "".join(linhas[d] + "\n" for d in sorted(linhas)))
    print(f"SO2 do satélite: {len(r)} de {len(alvo)} dia(s) lido(s), {sum(v is not None for v, _ in r.values())} com céu limpo.")


def atualiza_queimadas(agora: datetime) -> bool:
    hoje_gmt = agora.astimezone(timezone.utc).date()
    # O arquivo de um dia fica pronto às 9h05 do dia seguinte.
    fechados = {d for d in (hoje_gmt - timedelta(days=i) for i in range(1, 40)) if agora.replace(tzinfo=None) >= datetime(d.year, d.month, d.day) + timedelta(days=1, hours=9, minutes=30)}

    def um(d):
        try:
            return queimadas.baixa(d)
        except Exception as e:  # noqa: BLE001
            print(f"  INPE {d}: {type(e).__name__}: {e}")
            return None
    alvo = queimadas.pendentes(hoje_gmt)
    with ThreadPoolExecutor(4) as ex:
        r = {d: x for d, x in zip(alvo, ex.map(um, alvo)) if x}
    if r:
        queimadas.guarda(r, fechados)
    print(f"INPE: {len(r)} de {len(alvo)} dia(s) lido(s).")
    return bool(r)


def dias_da_media(hoje: date) -> list[str]:
    """Os últimos 30 dias, do mais novo ao mais antigo. No começo de março eles passam por três meses."""
    return [(hoje - timedelta(days=i)).isoformat() for i in range(JANELA)]


def media_no2(agora: datetime) -> dict | None:
    """Média das passagens dos últimos 30 dias, na grade e por região."""
    import numpy as np
    from ar.mapa import Mapa
    from ar.sentinela import CAIXA_NO2, PASSO_NO2, grade_no2

    dias = dias_da_media(agora.date())
    linhas = [l for mes in sorted({d[:7] for d in dias}) for l in _le_no2(mes) if l[0] >= dias[-1]]
    glat, glon = grade_no2()
    grades = [np.array([np.nan if v == "-" else float(v) for v in l[1].split(" ")]) for l in linhas]
    grades = [g.reshape(len(glat), len(glon)) for g in grades if g.size == len(glat) * len(glon)]
    if len(grades) < 5:
        return None
    g = np.array(grades)
    n = np.isfinite(g).sum(0)
    with np.errstate(invalid="ignore"):
        m = np.where(n >= 4, np.nansum(g, 0) / np.maximum(n, 1), np.nan)
    # Médias por região em uma malha fina, com interpolação entre os centros das células.
    mapa = Mapa.carrega()
    o, s, l, no = CAIXA_NO2
    la, lo = (a.ravel() for a in np.meshgrid(np.arange(s + .02, no - .02, .004), np.arange(o + .02, l - .02, .004), indexing="ij"))
    fi, fj = (la - glat[0]) / PASSO_NO2, (lo - glon[0]) / PASSO_NO2
    i, j = fi.astype(int).clip(0, len(glat) - 2), fj.astype(int).clip(0, len(glon) - 2)
    a, b = fi - i, fj - j
    v = m[i, j] * (1 - a) * (1 - b) + m[i + 1, j] * a * (1 - b) + m[i, j + 1] * (1 - a) * b + m[i + 1, j + 1] * a * b
    x, y = mapa.xy(la, lo)
    regioes = []
    for r in mapa.regioes:
        z = v[mapa.dentro(r["n"], x, y)]
        z = z[np.isfinite(z)]
        regioes.append({"n": r["n"], "v": round(float(z.mean()), 1) if z.size else None})
    return {"de": linhas[0][0], "ate": linhas[-1][0], "passagens": len(grades), "lat": glat.tolist(), "lon": glon.tolist(),
            "v": [[None if not np.isfinite(q) else round(float(q), 1) for q in lin] for lin in m], "regioes": regioes}


def main() -> int:
    agora = datetime.now(FUSO)
    if "--precisa" in sys.argv:
        print("precisa=" + ("sim" if dias_do_sentinela(agora) or dias_do_so2(agora) or hora_das_queimadas(agora) else "nao"))
        return 0
    antes = rede.le_json(SAIDA) or {}
    carimbo = agora.strftime("%Y-%m-%dT%H:%M")
    problema = 0

    fogo = antes.get("queimadas")
    if hora_das_queimadas(agora):
        try:
            if atualiza_queimadas(agora):
                fogo = {"em": carimbo, **(queimadas.para_pagina(JANELA) or {})}
        except Exception as e:  # noqa: BLE001 - uma fonte não derruba a outra
            print(f"::warning::Queimadas do INPE: {type(e).__name__}: {e}")
            problema = 1

    gas = antes.get("no2")
    try:
        atualiza_sentinela(agora)
        gas = media_no2(agora) or gas
    except Exception as e:  # noqa: BLE001
        print(f"::warning::Sentinel-5P: {type(e).__name__}: {e}")
        problema = 1
    try:
        atualiza_so2(agora)
    except Exception as e:  # noqa: BLE001
        print(f"::warning::SO2 do satélite: {type(e).__name__}: {e}")
        problema = 1

    dias = le_dias()
    lista = [dias[d] for d in sorted(dias)][-JANELA - 1:]
    rede.grava_json(SAIDA, {
        "atualizado_em": carimbo,
        "fumaca": [{"d": x["data"], "v": float(x["aerossol"]) if x["aerossol"] != "" else None, "h": x["hora"] or None, "f": int(x["fechado"])} for x in lista],
        "no2": gas, "queimadas": fogo,
    })
    com = [x for x in lista if x["aerossol"] != ""]
    if com:
        print(f"Fumaça: último dia {com[-1]['data']}, índice {com[-1]['aerossol']}. NO2: {gas['passagens'] if gas else 0} passagens na média.")
    return problema


if __name__ == "__main__":
    sys.exit(main())
