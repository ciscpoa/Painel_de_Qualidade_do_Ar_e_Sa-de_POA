"""Regra automática da verificação: que leitura entra, quando sai e quando fica fora da conta.

Entra sozinha a leitura que
  para          repete o mesmo valor por muitas horas
  é impossível  o MP2,5 passa do MP10 da mesma estação, que já o inclui, em 5 horas ou mais do dia
  discorda      fica longe da referência por 7 dias seguidos. A referência é a Fepam, no dia em que o boletim traz
                aquele poluente, e a Unidade Móvel nos outros dias. Longe é mais que o dobro, ou menos da metade,
                com mais de 20 pontos do índice de diferença no maior valor do dia

Sai sozinha depois de 14 dias de acordo. A que parou sai na hora em que volta a andar. A que já esteve na lista no
último ano volta no primeiro dia em que discordar de novo.

As cinco compactas são do mesmo tipo e já erraram juntas. Por isso elas também são olhadas em grupo: quando duas ou mais
discordam do mesmo lado, a leitura das cinco entra, e o grupo só sai depois de 14 dias sem nenhuma em desacordo.

A leitura alta demais só fica fora da conta com prova: a Fepam ou o satélite também discordam dela, ou ela já tinha
ficado fora antes. Sem prova ela conta, com aviso, para o painel não esconder ar ruim. A baixa demais também conta,
com aviso, porque tirá-la só baixaria o número.

A equipe manda mais que a regra. O que está em dados/verificacao.json entra na hora, e a leitura confirmada não volta
para a lista. A conta é refeita do zero a cada rodada, com todas as leituras guardadas, então não há estado escondido.
"""
from __future__ import annotations

from collections import defaultdict
from collections.abc import Callable
import csv
from datetime import date, timedelta
import io
from itertools import groupby

from . import fepam, historico, iqar, rede
from .config import ESTACOES, HORAS_REPETIDAS, HORAS_ZERO_SEGUIDAS, PASTA_HISTORICO, POLUENTES, REFERENCIA
from .verificacao import Verificacao

# A equipe pode trocar estes números em dados/verificacao.json, na parte "regra".
PADRAO = {"dias_para_entrar": 7, "dias_para_sair": 14, "pontos": 20, "vezes": 2, "horas_impossiveis": 5, "dias_de_memoria": 365}
HORAS_DE_ACORDO = 16        # 2/3 do dia, o mínimo do guia do MMA, para o dia contar como de acordo
HORAS_DE_DESACORDO = 6
FOLGA_MP = 1.0              # µg/m³, porque o índice é arredondado
# SO2 na coluna de ar: 1 µg/m³ em uma camada misturada de 800 m dá 0,028 unidade Dobson.
DU_POR_UGM3, DU_MINIMO = 0.028, 0.6
COMPACTAS = [e for e, c in ESTACOES.items() if c["tipo"] == "compacta"]
DIARIO, SATELITE = PASTA_HISTORICO / "verificacao_regra.csv", PASTA_HISTORICO / "satelite" / "so2.csv"
ROTULO = {"alto": "pode estar alto", "baixo": "pode estar baixo", "impossivel": "em observação"}

Canal = dict[str, int]                              # hora -> índice
Prova = Callable[[str], tuple[int, str | None]]     # dia -> (-1 desmente, 0 não sabe, 1 confirma) e quem disse


def dia_mais(d: str, n: int) -> str:
    return (date.fromisoformat(d) + timedelta(days=n)).isoformat()


def dias_entre(a: str, b: str) -> int:
    return (date.fromisoformat(b) - date.fromisoformat(a)).days


def ultimos(d: str, n: int) -> list[str]:
    return [dia_mais(d, -k) for k in range(n)]


# ---------------------------------------------------------------- as comparações de cada dia
def paradas(canal: Canal, pol: str) -> list[tuple[str, str | None]]:
    """Trechos em que a leitura repete o mesmo valor por horas demais. Trechos colados viram um só."""
    horas, saida, i = list(canal), [], 0
    while i < len(horas):
        j = i
        while j + 1 < len(horas) and canal[horas[j + 1]] == canal[horas[i]]:
            j += 1
        minimo = (HORAS_ZERO_SEGUIDAS if canal[horas[i]] == 0 else HORAS_REPETIDAS).get(pol)
        if minimo and j - i + 1 >= minimo:
            if saida and saida[-1][1] == i - 1:
                saida[-1][1] = j
            else:
                saida.append([i, j])
        i = j + 1
    return [(horas[a], None if b == len(horas) - 1 else horas[b]) for a, b in saida]


def lado(nosso: float, deles: float, r: dict) -> int:
    """1 se a leitura está alta demais frente à referência, -1 se está baixa demais, 0 se combina."""
    if abs(nosso - deles) <= r["pontos"]:
        return 0
    return 1 if nosso > r["vezes"] * deles else -1 if deles > r["vezes"] * nosso else 0


def com_a_movel(nossa: Canal, dela: Canal, r: dict) -> dict[str, dict]:
    """O maior valor do dia nas horas em que as duas estações mediram."""
    dias: dict[str, list] = {}
    for hora, v in nossa.items():
        w = dela.get(hora)
        if w is not None:
            x = dias.setdefault(hora[:10], [v, w, 0])
            x[0], x[1], x[2] = max(x[0], v), max(x[1], w), x[2] + 1
    return {d: {"lado": lado(v, w, r), "nosso": v, "deles": w, "horas": n, "quem": REFERENCIA} for d, (v, w, n) in dias.items()}


def com_a_fepam(canais: dict, boletins: list[dict], r: dict) -> dict[tuple[str, str], dict[str, dict]]:
    """Cada boletim ao lado das estações, no poluente que a Fepam apontou no dia."""
    do_dia = {b["data"] for b in boletins}
    linhas: dict = defaultdict(dict)
    for (est, pol), c in canais.items():
        for hora, v in c.items():
            if hora[:10] in do_dia:
                linhas[hora, est][pol] = v
    saida: dict = defaultdict(dict)
    for b in fepam.compara(boletins, linhas, list(ESTACOES)):
        for est, v in b["est"].items():
            saida[est, b["p"]][b["d"]] = {"lado": lado(v, b["i"], r), "nosso": v, "deles": b["i"], "horas": 24, "quem": "fepam"}
    return saida


def impossiveis(mp25: Canal, mp10: Canal, r: dict) -> dict[str, dict]:
    """Os dias em que o MP2,5 passou do MP10 da mesma estação em horas demais."""
    dias: dict[str, list] = {}
    for hora, v in mp25.items():
        w = mp10.get(hora)
        if w is not None:
            x = dias.setdefault(hora[:10], [0, 0])
            x[0] += iqar.concentracao("mp25", v) > iqar.concentracao("mp10", w) + FOLGA_MP
            x[1] += 1
    return {d: {"lado": int(q >= r["horas_impossiveis"]), "horas": n} for d, (q, n) in dias.items()}


def em_grupo(tabelas: list[dict[str, dict]], hoje: str) -> dict[str, dict]:
    """O dia do grupo das compactas: em desacordo quando duas ou mais estão do mesmo lado, de acordo quando nenhuma está.

    Com uma só em desacordo o dia não conta para o grupo. Essa estação é tratada sozinha.
    """
    saida = {}
    for d in sorted({d for t in tabelas for d in t}):
        v = [t[d]["lado"] for t in tabelas if d in t and serve(t[d], d, hoje)]
        for sinal in (1, -1):
            if v.count(sinal) >= 2:
                saida[d] = {"lado": sinal, "horas": 24}
        if len(v) >= 3 and not any(v):
            saida[d] = {"lado": 0, "horas": 24}
    return saida


def serve(c: dict, d: str, hoje: str) -> bool:
    """O dia tem horas comparadas suficientes? Hoje ainda não terminou e serve com qualquer número delas."""
    return d >= hoje or c["horas"] >= (HORAS_DE_DESACORDO if c["lado"] else HORAS_DE_ACORDO)


# ---------------------------------------------------------------- as provas
def prova_do_satelite(canais: dict, so2: dict[str, float]) -> Prova:
    """O satélite vê, em 7 dias, o SO2 que a média das compactas faria esperar sobre a cidade?"""
    soma: dict[str, list] = defaultdict(lambda: [0.0, 0])
    for e in COMPACTAS:
        for hora, v in canais[e, "so2"].items():
            x = soma[hora[:10]]
            x[0] += iqar.concentracao("so2", v)
            x[1] += 1

    def responde(d: str) -> tuple[int, str | None]:
        j = [q for q in ultimos(d, 7) if q in so2 and q in soma]
        if len(j) < 3:
            return 0, None
        esperado, visto = DU_POR_UGM3 * sum(soma[q][0] / soma[q][1] for q in j) / len(j), sum(so2[q] for q in j) / len(j)
        if esperado >= DU_MINIMO and visto < esperado / 3:
            return -1, "satelite"
        return (1, "satelite") if visto >= max(DU_MINIMO, esperado) / 2 else (0, None)
    return responde


def prova_da_fepam(tabela: dict[str, dict]) -> Prova:
    """Os boletins dos últimos 14 dias, quando há três ou mais do mesmo lado."""
    def responde(d: str) -> tuple[int, str | None]:
        v = [tabela[q]["lado"] for q in ultimos(d, 14) if tabela.get(q, {}).get("quem") == "fepam"]
        contra, a_favor = sum(x > 0 for x in v), sum(x == 0 for x in v)
        return (-1, "fepam") if contra >= 3 and contra > a_favor else (1, "fepam") if a_favor >= 3 and a_favor > contra else (0, None)
    return responde


def prova_do_grupo(provas: list[Prova]) -> Prova:
    """O que duas ou mais estações do grupo dizem."""
    def responde(d: str) -> tuple[int, str | None]:
        v = [p(d) for p in provas]
        return next(((s, next(q for x, q in v if x == s)) for s in (-1, 1) if sum(x == s for x, _ in v) >= 2), (0, None))
    return responde


# ---------------------------------------------------------------- entrar e sair
def periodos(tabela: dict[str, dict], dias: list[str], r: dict, entrar: int, prova: Prova, marcas: list[dict] = ()) -> list[dict]:
    """Anda dia a dia pela comparação e devolve cada período em verificação.

    A tabela traz, por dia, o lado (1 alto, 0 de acordo, -1 baixo) e o número de horas comparadas. Dia sem comparação não
    conta para entrar nem para sair. O último dia ainda não terminou: serve para entrar, e não para sair.
    """
    saida: list[dict] = []
    antes: dict[int, dict] = {}                 # o último período de cada lado
    atual: dict | None = None
    seguidos: list[str] = []                    # dias seguidos em desacordo, do mesmo lado
    hoje = dias[-1]

    def abre(desde: str, sinal: int, **mais) -> dict:
        saida.append({"desde": desde, "ate": None, "lado": sinal, "acordo": 0, "prova": None, "de_antes": False, **mais})
        return saida[-1]

    def fecha(p: dict, ate: str) -> None:
        p["ate"] = ate
        antes[p["lado"] or (1 if p["efeito"] == "fora" else -1)] = p

    def decide(sinal: int, d: str, passado: dict | None = None) -> dict:
        """Fora da conta só a alta demais, e com prova."""
        disse, quem = prova(d) if sinal > 0 else (0, None)
        if disse < 0:
            return {"efeito": "fora", "prova": quem, "de_antes": False}
        if disse == 0 and sinal > 0 and passado and passado["efeito"] == "fora":
            return {"efeito": "fora", "prova": passado["prova"], "de_antes": True}
        return {"efeito": "aviso"}

    for d in dias:
        valem = [i for i in marcas if i["desde"][:10] <= d and (not i.get("ate") or d <= i["ate"][:10])]
        confirmada = any(i.get("efeito") == "confirmada" for i in valem)
        marca = next((i for i in valem if (i["desde"][:10] == d or d == dias[0]) and i.get("efeito") != "confirmada"), None)
        if atual and (marca or confirmada):
            fecha(atual, dia_mais(d, -1))
            atual = None
        if confirmada:
            seguidos, antes = [], {}
            continue
        if marca:
            atual, seguidos = abre(marca["desde"], 0, efeito=marca.get("efeito", "fora"), marca=marca), []
        fim = atual and atual.get("marca", {}).get("ate")
        if fim:                                 # a equipe já disse o último dia
            if d >= fim[:10]:
                fecha(atual, fim)
                atual = None
            continue

        c = tabela.get(d)
        if c is None or not serve(c, d, hoje):
            continue
        if not c["lado"]:
            if d < hoje:
                seguidos = []
                if atual:
                    atual["acordo"] += 1
                    if atual["acordo"] >= r["dias_para_sair"]:
                        fecha(atual, d)
                        atual = None
            continue

        if atual and atual["lado"] in (0, c["lado"]):
            atual["lado"], atual["acordo"], seguidos = c["lado"], 0, []
            novo = decide(c["lado"], d)
            if novo.get("prova") and (atual["efeito"] == "fora" or "marca" not in atual):
                atual.update(novo)              # com a marca da equipe o efeito já era este, e só a prova fica anotada
            continue
        passado = antes.get(c["lado"])
        if not atual and passado and dias_entre(passado["ate"][:10], d) <= r["dias_de_memoria"]:
            atual, seguidos = abre(d, c["lado"], voltou=True, **decide(c["lado"], d, passado)), []
            continue
        if seguidos and (tabela[seguidos[-1]]["lado"] != c["lado"] or dias_entre(seguidos[-1], d) > r["dias_para_entrar"]):
            seguidos = []
        seguidos.append(d)
        if atual:                               # trocou de lado: continua em verificação até completar os dias
            atual["acordo"] = 0
        if len(seguidos) >= entrar:
            if atual:
                fecha(atual, dia_mais(seguidos[0], -1))
            atual, seguidos = abre(seguidos[0], c["lado"], **decide(c["lado"], d)), []
    if atual and atual.get("marca", {}).get("ate"):
        atual["ate"] = atual["marca"]["ate"]    # o último dia, que a equipe escreveu, ainda não chegou
    return saida


def une(l: list[dict]) -> list[dict]:
    """Junta os períodos que se tocam, os da própria estação e os do grupo das compactas."""
    saida: list[dict] = []
    for p in sorted(l, key=lambda p: p["desde"]):
        q = next((q for q in saida if q["efeito"] == p["efeito"] and (not q["ate"] or p["desde"][:10] <= dia_mais(q["ate"][:10], 1))), None)
        if q is None:
            saida.append(dict(p))
            continue
        abertos = [x["acordo"] for x in (q, p) if not x["ate"]]
        q["acordo"] = min(abertos) if abertos else q["acordo"]
        q["ate"] = None if abertos else max(q["ate"], p["ate"])
        q["lado"] = q["lado"] or p["lado"]
        if p["prova"] and (not q["prova"] or (q["de_antes"] and not p["de_antes"])):
            q["prova"], q["de_antes"] = p["prova"], p["de_antes"]
        if "marca" in p:
            q.setdefault("marca", p["marca"])
    return saida


def sem_as_confirmadas(p: dict, marcas: list[dict]) -> dict | None:
    """O período do grupo, até a véspera do dia em que a leitura desta estação foi confirmada."""
    for i in marcas:
        if i.get("efeito") == "confirmada" and (not p["ate"] or i["desde"][:10] <= p["ate"][:10]) and (not i.get("ate") or i["ate"][:10] >= p["desde"][:10]):
            if i["desde"][:10] <= p["desde"][:10]:
                return None
            p = {**p, "ate": dia_mais(i["desde"][:10], -1)}
    return p


def aplica(linhas: dict, agora: str, manual: Verificacao | None = None, boletins: list[dict] = (), so2: dict[str, float] | None = None) -> Verificacao:
    """A lista completa, com o que a equipe marcou e o que a regra achou, desde a primeira leitura guardada."""
    manual = manual or Verificacao([])
    r = {**PADRAO, **manual.regra}
    canais: dict[tuple[str, str], Canal] = {(e, p): {} for e in ESTACOES for p in POLUENTES}
    for (hora, est), x in sorted(linhas.items()):
        if hora <= agora:
            for p in POLUENTES:
                if x.get(p) is not None:
                    canais[est, p][hora] = x[p]
    inicio = min((next(iter(c)) for c in canais.values() if c), default=agora)[:10]
    dias = [dia_mais(inicio, k) for k in range(dias_entre(inicio, agora[:10]) + 1)]
    itens: list[dict] = []

    def guarda(est: str, pol: str, tipo: str, p: dict, **mais) -> None:
        marca = p.get("marca") or {}
        rotulo = marca.get("rotulo") or ("em verificação" if p["efeito"] == "fora" else ROTULO.get(tipo, "em observação"))
        itens.append({"estacoes": [est], "poluente": pol, "tipo": tipo, "efeito": p["efeito"], "rotulo": rotulo, "desde": p["desde"], "ate": p["ate"],
                      "motivo": marca.get("motivo", ""), "automatico": not marca, "acordo": p["acordo"], "prova": p.get("prova"), "de_antes": p.get("de_antes", False),
                      "voltou": p.get("voltou", False), **mais})

    # 1. Leitura parada. As horas dela não servem para comparar.
    for (est, pol), c in canais.items():
        for de, ate in paradas(c, pol):
            horas = [h for h in c if de <= h and (ate is None or h <= ate)]
            guarda(est, pol, "parado", {"efeito": "fora", "desde": de, "ate": ate, "acordo": 0}, valores=[v for v, _ in groupby(c[h] for h in horas)])
            for hora in horas:
                del c[hora]

    # 2. MP2,5 maior que o MP10. É só aviso, porque não dá para saber qual dos dois errou.
    for est in ESTACOES:
        t = impossiveis(canais[est, "mp25"], canais[est, "mp10"], r)
        for p in periodos(t, dias, r, 1, lambda d: (0, None)):
            guarda(est, "mp25", "impossivel", p, ultima=max(d for d, x in t.items() if x["lado"] and d <= (p["ate"] or agora)))

    # 3. Desacordo com a Fepam ou com a Unidade Móvel, e o que a equipe marcou.
    boletim, satelite = com_a_fepam(canais, list(boletins), r), prova_do_satelite(canais, so2 or {})
    for pol in POLUENTES:
        tab = {e: {**(com_a_movel(canais[e, pol], canais[REFERENCIA, pol], r) if e != REFERENCIA else {}), **boletim.get((e, pol), {})} for e in ESTACOES}
        da_fepam = {e: prova_da_fepam(t) for e, t in tab.items()}
        com_satelite = lambda f: (lambda d: f(d) if f(d)[0] else satelite(d)) if pol == "so2" else f
        grupo = periodos(em_grupo([tab[e] for e in COMPACTAS], dias[-1]), dias, r, r["dias_para_entrar"], com_satelite(prova_do_grupo([da_fepam[e] for e in COMPACTAS])))
        for e, t in tab.items():
            marcas = manual.de(e, pol)
            proprios = periodos(t, dias, r, r["dias_para_entrar"], com_satelite(da_fepam[e]), marcas)
            for p in une(proprios + [q for q in (sem_as_confirmadas(p, marcas) for p in grupo if e in COMPACTAS) if q]):
                semana = [t[q] for q in ultimos(min(p["ate"] or agora, agora)[:10], 7) if q in t]
                guarda(e, pol, {1: "alto", -1: "baixo", 0: "marcado"}[p["lado"]], p, nosso=max((x["nosso"] for x in semana), default=None),
                       deles=max((x["deles"] for x in semana), default=None), quem=sorted({x["quem"] for x in semana}))
    return Verificacao(itens, r)


def lista(agora: str) -> Verificacao:
    """A lista com tudo o que está guardado em dados/."""
    return aplica(historico.le(historico.primeira_hora(), agora), agora, Verificacao.carrega(), fepam.le(), le_so2())


# ---------------------------------------------------------------- o que vai para a página e para o diário
def _data(d: str) -> str:
    return f"{d[8:10]}/{d[5:7]}/{d[:4]}"


def _motivo(g: list[dict]) -> str:
    i, varias = g[0], len(g) > 1
    if i["tipo"] == "parado":
        return f"Ficou parada em {' e depois em '.join(str(v) for v in i['valores'])}, sem variar, desde as {int(i['desde'][11:13])}h desse dia."
    if i["tipo"] == "impossivel":
        return f"Passa do MP10 da mesma estação em parte das horas, o que não é possível, porque o MP10 já inclui o MP2,5. A última vez foi em {_data(max(x['ultima'] for x in g))}."
    partes = [next((x["motivo"] for x in g if x["motivo"]), "")]
    n = [x for x in g if x["nosso"] is not None]
    if n:
        quem = sorted({q for x in n for q in x["quem"]}, reverse=True)
        nomes = " e ".join({REFERENCIA: "a Unidade Móvel", "fepam": "a Fepam"}[q] for q in quem)
        partes.append(f"Nos últimos 7 dias {'marcaram' if varias else 'marcou'} até {max(x['nosso'] for x in n)}, e {nomes}, até {max(x['deles'] for x in n)}.")
    p = next((x for x in g if x["prova"] and not x["de_antes"]), None) or next((x for x in g if x["prova"]), None)
    if p:
        quem = {"satelite": "o satélite", "fepam": "a Fepam"}[p["prova"]]
        partes.append(f"{'Já tinham' if varias else 'Já tinha'} ficado fora antes, e {quem} não confirmou aquela alta." if p["de_antes"] else f"{quem[0].upper()}{quem[1:]} não confirmou a alta.")
    return " ".join(p for p in partes if p)


def para_pagina(v: Verificacao, agora: str, desde: str) -> dict:
    """O que vale agora, com as estações do mesmo caso juntas, o que saiu há pouco e as horas fora da conta desde a hora pedida."""
    ano, grupos, ativos = dia_mais(agora[:10], -364), {}, v.ativos(agora)
    fora_agora = {(i["estacoes"][0], i["poluente"]) for i in ativos if i["efeito"] == "fora"}
    for i in ativos:
        if i["efeito"] != "fora" and (i["estacoes"][0], i["poluente"]) in fora_agora:
            continue                            # a leitura já está fora da conta, e o aviso só confundiria
        grupos.setdefault((i["poluente"], i["efeito"], i["rotulo"], i["tipo"] in ("parado", "impossivel") and i["tipo"]), []).append(i)

    def no_ano(est: str, pol: str) -> int:
        """Dias do último ano em que a leitura esteve na lista."""
        dias = set()
        for i in v.de(est, pol):
            de, ate = max(i["desde"][:10], ano), min(i["ate"] or agora, agora)[:10]
            dias.update(dia_mais(de, k) for k in range(dias_entre(de, ate) + 1))
        return len(dias)

    lista = []
    for (pol, efeito, rotulo, _), g in grupos.items():
        desdes = {i["estacoes"][0]: i["desde"] for i in g}
        fim = {"ate": max(i["ate"] for i in g)} if all(i["ate"] for i in g) else {}         # a equipe já escreveu o último dia
        lista.append({"est": list(desdes), "pol": pol, "desde": min(desdes.values()), **({"desdes": desdes} if len(set(desdes.values())) > 1 else {}), **fim,
                      "motivo": _motivo(g), "auto": all(i["automatico"] for i in g), "fora": efeito == "fora", "rotulo": rotulo, "tipo": g[0]["tipo"],
                      "acordo": min(i["acordo"] for i in g), "voltou": any(i["voltou"] for i in g), "no_ano": max(no_ano(e, pol) for e in desdes)})
    dentro, saiu = {(i["estacoes"][0], i["poluente"]) for i in ativos}, {}
    for i in v.itens:
        k = i["estacoes"][0], i["poluente"]
        if i["ate"] and i["ate"][:10] >= dia_mais(agora[:10], -30) and k not in dentro:
            saiu[k] = max(saiu.get(k, ""), i["ate"][:10])
    return {"verificacao": sorted(lista, key=lambda x: (not x["fora"], x["desde"])), "saiu": [{"est": e, "pol": p, "ate": d} for (e, p), d in sorted(saiu.items(), key=lambda x: x[1])],
            "fora": [{"e": i["estacoes"][0], "p": i["poluente"], "de": i["desde"], "ate": i["ate"]} for i in v.itens if i["efeito"] == "fora" and (not i["ate"] or i["ate"] >= desde[:len(i["ate"])])],
            "regra": {k: v.regra[k] for k in ("dias_para_entrar", "dias_para_sair", "pontos")}}


def da_pagina(antes: dict) -> Verificacao:
    """A lista da rodada anterior, para o painel seguir se a regra falhar."""
    return Verificacao([{"estacoes": [x["e"]], "poluente": x["p"], "efeito": "fora", "desde": x["de"], "ate": x["ate"]} for x in antes.get("fora") or []])


def grava_diario(v: Verificacao) -> None:
    """Diário da verificação, para a equipe ver o que entrou, o que saiu e quando."""
    t = io.StringIO()
    w = csv.writer(t, lineterminator="\n")
    w.writerow(["estacao", "poluente", "entrou", "saiu", "caso", "na_conta", "quem_marcou"])
    for i in sorted(v.itens, key=lambda i: (i["desde"], i["poluente"], i["estacoes"])):
        w.writerow([i["estacoes"][0], i["poluente"], i["desde"], i["ate"] or "", i["tipo"], "fora" if i["efeito"] == "fora" else "conta, com aviso", "regra" if i["automatico"] else "equipe"])
    rede.grava(DIARIO, t.getvalue())


def le_so2() -> dict[str, float]:
    """SO2 na coluna de ar sobre a cidade, em unidades Dobson. Dia sem passagem boa fica de fora."""
    if not SATELITE.exists():
        return {}
    with SATELITE.open(encoding="utf-8", newline="") as f:
        return {x["data"]: float(x["so2_du"]) for x in csv.DictReader(f) if x["so2_du"]}
