"""Confere a regra que põe e tira leituras da verificação, com uma rede inventada."""
import datetime as dt

import pytest

from ar import regra
from ar.config import ESTACOES
from ar.verificacao import Verificacao

INICIO = dt.date(2026, 6, 1)
NORMAL = {"mp25": 12, "mp10": 20, "o3": 15, "no2": 5, "so2": 6, "co": 2}
COMPACTAS = regra.COMPACTAS


def dia(n: int) -> str:
    return (INICIO + dt.timedelta(days=n)).isoformat()


def rede(dias: int, *mudancas, horas_hoje: int = 24) -> dict:
    """Leituras de todas as estações. Cada mudança é (estações, poluente, primeiro dia, último dia, valor)."""
    linhas = {}
    for d in range(dias):
        for h in range(horas_hoje if d == dias - 1 else 24):
            for e in ESTACOES:
                linhas[f"{dia(d)}T{h:02d}:00", e] = {p: v + h % 3 for p, v in NORMAL.items()}
    for estacoes, pol, a, b, valor in mudancas:
        for (hora, e), x in linhas.items():
            if e in estacoes and dia(a) <= hora[:10] <= dia(b):
                x[pol] = None if valor is None else valor + int(hora[11:13]) % 3
    return linhas


def roda(linhas: dict, manual: list[dict] = (), **mais) -> list[tuple]:
    agora = max(h for h, _ in linhas)
    v = regra.aplica(linhas, agora, Verificacao(list(manual)), **mais)
    return sorted((i["poluente"], i["estacoes"][0], i["tipo"], i["efeito"], i["desde"], i["ate"]) for i in v.itens)


def test_rede_de_acordo_nao_tem_ninguem_na_lista():
    assert roda(rede(30)) == []


def test_leitura_que_repete_o_mesmo_valor():
    canal = {f"{dia(h // 24)}T{h % 24:02d}:00": v for h, v in enumerate([4, 5, 3, 4] * 3 + [1] * 60 + [0] * 50)}
    # Ficou presa em 1 e depois em 0. É a mesma parada, que ainda não acabou.
    assert regra.paradas(canal, "no2") == [(f"{dia(0)}T12:00", None)]
    horas = list(canal)
    assert regra.paradas({**canal, horas[-1]: 7}, "no2") == [(f"{dia(0)}T12:00", horas[-2])]
    # Em dia limpo o SO2 fica em zero de verdade, e a média de 24 horas do MP10 anda devagar.
    assert regra.paradas(canal, "so2") == [] and regra.paradas(canal, "mp10") == [(horas[72], None)]
    assert regra.paradas({h: 4 for h in horas[:47]}, "no2") == [] and regra.paradas({h: 4 for h in horas[:48]}, "no2") == [(horas[0], None)]


def test_alta_demais_entra_no_setimo_dia_e_sem_prova_so_avisa():
    muda = ("rodoviaria",), "mp10", 3, 40, 90
    assert roda(rede(9, muda)) == []
    assert roda(rede(10, muda)) == [("mp10", "rodoviaria", "alto", "aviso", dia(3), None)]
    # Um dia de acordo no meio recomeça a conta.
    assert roda(rede(12, muda, (("rodoviaria",), "mp10", 6, 6, 20))) == []


def test_alta_demais_so_fica_fora_quando_o_satelite_nao_confirma():
    muda = COMPACTAS, "so2", 3, 40, 60
    dentro = lambda ef: [("so2", e, "alto", ef, dia(3), None) for e in sorted(COMPACTAS)]
    assert roda(rede(12, muda), so2={dia(n): 0.05 for n in range(12)}) == dentro("fora")
    assert roda(rede(12, muda), so2={dia(n): 1.6 for n in range(12)}) == dentro("aviso")
    assert roda(rede(12, muda), so2={dia(1): 0.05}) == dentro("aviso")          # uma passagem só não prova nada


def test_sai_depois_de_14_dias_de_acordo_e_volta_no_mesmo_dia():
    so2 = {dia(n): 0.0 for n in range(60)}
    muda = COMPACTAS, "so2", 0, 9, 60
    assert {x[5] for x in roda(rede(24, muda), so2=so2)} == {None}              # hoje é o 14º dia e ainda não terminou
    assert {x[4:] for x in roda(rede(25, muda), so2=so2)} == {(dia(0), dia(23))}
    # Voltou a subir: entra no mesmo dia, com poucas horas de leitura, e fica fora pela prova de antes.
    r = roda(rede(31, muda, (COMPACTAS, "so2", 30, 30, 60), horas_hoje=2), so2=so2)
    assert {x[2:] for x in r} == {("alto", "fora", dia(0), dia(23)), ("alto", "fora", dia(30), None)}


def test_baixa_demais_conta_com_aviso():
    r = regra.aplica(rede(10, (["movel"], "mp25", 0, 9, 55), (["movel"], "mp10", 0, 9, 60)), f"{dia(9)}T23:00")
    assert {(i["estacoes"][0], i["tipo"], i["rotulo"]) for i in r.itens} == {(e, "baixo", "pode estar baixo") for e in COMPACTAS}
    assert not any(r.vale(e, "mp25", f"{dia(9)}T10:00") for e in ESTACOES)


def test_duas_compactas_puxam_o_grupo_e_uma_so_nao():
    so2 = {dia(n): 0.0 for n in range(12)}
    alta = lambda *quem: roda(rede(12, (quem, "so2", 2, 11, 90)), so2=so2)
    assert [x[1] for x in alta("upa", "restinga")] == sorted(COMPACTAS)
    assert [x[1] for x in alta("upa")] == ["upa"]


def test_mp25_maior_que_mp10_na_mesma_estacao():
    # Índice 30 de MP2,5 é 11 µg/m³, e índice 5 de MP10 é 6 µg/m³.
    r = roda(rede(20, (["movel"], "mp25", 2, 3, 30), (["movel"], "mp10", 2, 3, 5)))
    assert r == [("mp25", "movel", "impossivel", "aviso", dia(2), dia(17))]


def test_a_equipe_manda_mais_que_a_regra():
    marca = {"estacoes": ["upa"], "poluente": "o3", "efeito": "fora", "desde": dia(2)}
    assert roda(rede(10), [marca]) == [("o3", "upa", "marcado", "fora", dia(2), None)]
    assert roda(rede(30), [marca]) == [("o3", "upa", "marcado", "fora", dia(2), dia(15))]      # sai pela mesma regra
    assert roda(rede(30), [{**marca, "ate": dia(25)}]) == [("o3", "upa", "marcado", "fora", dia(2), dia(25))]
    # A SMAMUS confirmou a UPA: ela sai na véspera, não volta, e as outras seguem na lista.
    so2, muda = {dia(n): 0.0 for n in range(30)}, (COMPACTAS, "so2", 0, 29, 60)
    r = roda(rede(30, muda), [{"estacoes": ["upa"], "poluente": "so2", "efeito": "confirmada", "desde": dia(20)}], so2=so2)
    assert {x[1]: x[5] for x in r} == {e: dia(19) if e == "upa" else None for e in COMPACTAS}
    # Uma marca mais antiga que as leituras guardadas também vale.
    assert roda(rede(5), [{**marca, "desde": "2026-01-10"}]) == [("o3", "upa", "marcado", "fora", "2026-01-10", None)]


def boletim(n: int, valor: int, pol: str = "mp10") -> dict:
    return {"data": dia(n), "estacao": "CETE", "indice": valor, "poluente": pol, "classificacao": ""}


def test_boletim_da_fepam_desempata():
    muda = ("rodoviaria",), "mp10", 0, 9, 90
    # A Fepam também deu alto: quem está baixo são as outras. As compactas recebem o aviso juntas e nada sai da conta.
    assert roda(rede(10, muda), boletins=[boletim(n, 80) for n in range(10)]) == [("mp10", e, "baixo", "aviso", dia(0), None) for e in sorted(ESTACOES)]
    # A Fepam deu baixo: a leitura fica fora, com prova.
    assert roda(rede(10, muda), boletins=[boletim(n, 22) for n in range(10)]) == [("mp10", "rodoviaria", "alto", "fora", dia(0), None)]
    # A Unidade Móvel só é comparada com a Fepam.
    assert roda(rede(10, (["movel"], "mp10", 0, 9, 90)), boletins=[boletim(n, 22) for n in range(10)]) == [("mp10", "movel", "alto", "fora", dia(0), None)]


def test_o_que_vai_para_a_pagina():
    so2, fim = {dia(n): 0.0 for n in range(40)}, f"{dia(39)}T23:00"
    linhas = rede(40, (COMPACTAS, "so2", 0, 9, 60), (COMPACTAS, "so2", 38, 39, 60), (["upa"], "so2", 37, 37, 60), (["amrigs"], "o3", 0, 9, 70))
    p = regra.para_pagina(regra.aplica(linhas, fim, so2=so2), fim, f"{dia(33)}T00:00")
    v, = p["verificacao"]
    assert v["est"] == COMPACTAS and v["fora"] and v["tipo"] == "alto" and v["desde"] == dia(37) and v["desdes"]["amrigs"] == dia(38) and v["no_ano"] == 24 + 3
    assert v["motivo"] == "Nos últimos 7 dias marcaram até 62, e a Unidade Móvel, até 8. Já tinham ficado fora antes, e o satélite não confirmou aquela alta."
    assert p["saiu"] == [{"est": "amrigs", "pol": "o3", "ate": dia(23)}] and {x["de"] for x in p["fora"]} == {dia(37), dia(38)}
    # Se a regra falhar, a rodada seguinte usa as mesmas horas fora da conta.
    antiga = regra.da_pagina(p)
    assert antiga.vale("upa", "so2", f"{dia(37)}T05:00") and not antiga.vale("amrigs", "so2", f"{dia(37)}T05:00")


def test_leitura_fora_da_conta_nao_aparece_tambem_com_aviso():
    # O MP2,5 das compactas está baixo há dias e o da UPA parou: ele aparece uma vez só, como parado.
    linhas = rede(12, (["movel"], "mp25", 0, 11, 55), (["movel"], "mp10", 0, 11, 60))
    for (hora, e), x in linhas.items():
        if e == "upa" and hora >= f"{dia(8)}T00:00":
            x["mp25"] = 9
    fim = f"{dia(11)}T23:00"
    p = regra.para_pagina(regra.aplica(linhas, fim), fim, f"{dia(5)}T00:00")
    assert [(v["tipo"], v["fora"], v["est"]) for v in p["verificacao"] if v["pol"] == "mp25"] == [("parado", True, ["upa"]), ("baixo", False, [e for e in COMPACTAS if e != "upa"])]
    assert p["verificacao"][0]["motivo"] == "Ficou parada em 9, sem variar, desde as 0h desse dia." and "ate" not in p["verificacao"][0]
    # Com o último dia já escrito pela equipe, a página diz quando a leitura volta.
    marca = {"estacoes": ["upa"], "poluente": "o3", "efeito": "fora", "desde": dia(2), "ate": dia(20)}
    assert regra.para_pagina(regra.aplica(rede(12), fim, Verificacao([marca])), fim, f"{dia(5)}T00:00")["verificacao"][0]["ate"] == dia(20)


@pytest.mark.parametrize("erro", [{"poluente": "so3"}, {"estacoes": ["centro"]}, {"estacoes": []}, {"desde": "17/03/2026"}, {"ate": "logo"}, {"efeito": "sair"}, {"desde": None}])
def test_item_com_erro_na_lista_da_equipe_fica_de_fora(erro):
    bom = {"estacoes": ["upa"], "poluente": "so2", "efeito": "fora", "desde": dia(0), "ate": None}
    v = Verificacao([bom, {**bom, **erro}], {"dias_para_sair": 10, "pontos": "muitos", "vezes": 0})
    assert v.itens == [bom] and len(v.recusados) == 1 and v.regra == {"dias_para_sair": 10}
