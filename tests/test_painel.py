"""Confere as contas do painel sem internet."""
import datetime as dt
import io
import json
import sqlite3
import struct
import sys
import types
import zipfile

import numpy as np
import pytest

import ar
import atualizar_ar
from ar import calor, caminho, fepam, helper, historico, iqar, queimadas, regioes, smamus, testes_do_ano, vento
from ar.config import ESTACOES, PASTA_PAGINA
from ar.mapa import Mapa
from ar.verificacao import Verificacao


def test_indice_do_mma():
    assert iqar.indice("o3", 100) == 40 and iqar.indice("o3", 101) == 41 and iqar.indice("o3", 145) == 100
    assert iqar.indice("mp25", 15.4) == 40 and iqar.indice("mp25", 15.5) == 41
    assert iqar.faixa(80) == 2 and iqar.faixa(81) == 3


def test_indice_vira_concentracao_e_volta():
    for pol in ("mp25", "mp10", "o3", "no2"):
        for i in (0, 12, 40, 55, 80, 97, 120, 180):
            assert abs(iqar.indice(pol, iqar.concentracao(pol, i)) - i) <= 2


def resposta(valor=20, hora="2026-12-22T18:00:00.000Z"):
    tipos = ("pm2.5", "pm10", "o3", "no2", "so2", "co", "iqa_final")
    return {"body": [{"station_id": c["helper"], "name": c["nome"], "latitude": str(c["lat"]), "longitude": str(c["lon"]),
                      "readings": [{"sensor_type": t, "value": valor, "created_at": hora} for t in tipos]} for c in ESTACOES.values()]}


def test_helper_em_hora_local():
    r = helper.interpreta(resposta())
    assert set(r) == set(ESTACOES)
    linhas = helper.linhas(r)
    assert linhas[("2026-12-22T15:00", "amrigs")]["mp25"] == 20


def test_helper_com_formato_novo_avisa():
    with pytest.raises(ValueError):
        helper.interpreta({"erro": "fora do ar"})


def test_historico_soma_sem_trocar_o_que_ja_existe(tmp_path):
    k = ("2026-12-22T15:00", "amrigs")
    assert historico.junta({k: {"mp25": 20, "o3": 30}}, "helper", True, tmp_path) == 2
    assert historico.junta({k: {"mp25": 99, "no2": 5}}, "smamus", False, tmp_path) == 1
    x = historico.le("2026-12-22T00:00", "2026-12-22T23:00", tmp_path)[k]
    assert x["mp25"] == 20 and x["no2"] == 5 and x["fonte"] == "helper+smamus"


def test_indice_do_dia_sem_a_leitura_em_verificacao(tmp_path):
    ver = Verificacao([{"estacoes": ["amrigs"], "poluente": "so2", "desde": "2026-03-17"}])
    historico.junta({(f"2026-12-21T{h:02d}:00", "amrigs"): {"mp25": 10, "o3": 22, "so2": 90, "iqar": 90} for h in range(24)}, "helper", True, tmp_path)
    d = historico.atualiza_diario("2026-12-21T00:00", "2026-12-21T23:00", ver, tmp_path)[("2026-12-21", "amrigs")]
    assert (d["publicado"], d["conferido"], d["horas"]) == (90, 22, 24)


def test_indice_publicado_quando_um_poluente_atrasa(monkeypatch):
    """Às 12h12 de 23/12/2026 a rede publicou 13 na Unidade Móvel, porque o MP2,5 das 11h ainda não tinha chegado."""
    hora = "2026-12-23T11:00"
    monkeypatch.setattr(atualizar_ar.historico, "le", lambda i, f: {(hora, "movel"): {"iqar": 13}, (hora, "upa"): {"iqar": 20}})
    e = [{"id": "movel", "hora": hora, "pol": {"mp25": 33, "so2": 13}}, {"id": "upa", "hora": hora, "pol": {"mp25": 6, "so2": 20}},
         {"id": "amrigs", "hora": hora, "pol": {"o3": 9}}, {"id": "restinga", "hora": None, "pol": {}, "pub": None}]
    atualizar_ar.publicado(e)
    assert [x["pub"] for x in e] == [33, 20, 9, None]


def test_verificacao_termina_na_data():
    v = Verificacao([{"estacoes": ["upa"], "poluente": "so2", "desde": "2026-03-17", "ate": "2026-12-01"}])
    assert v.vale("upa", "so2", "2026-12-01T23:00") and not v.vale("upa", "so2", "2026-12-02T00:00") and not v.vale("upa", "so2", "2026-03-16T23:00")


def test_leitura_com_aviso_continua_no_indice():
    v = Verificacao([{"estacoes": ["movel"], "poluente": "mp25", "efeito": "aviso", "rotulo": "em observação", "desde": "2026-02-10"},
                     {"estacoes": ["upa"], "poluente": "so2", "efeito": "fora", "desde": "2026-03-17"},
                     {"estacoes": ["amrigs"], "poluente": "so2", "efeito": "confirmada", "desde": "2026-03-17"}])
    assert not v.vale("movel", "mp25", "2026-12-23T10:00") and v.vale("upa", "so2", "2026-12-23T10:00") and not v.vale("amrigs", "so2", "2026-12-23T10:00")
    assert [i["estacoes"] for i in v.ativos("2026-12-23T10:00")] == [["movel"], ["upa"]]


def test_so2_do_satelite_so_dos_dias_terminados(monkeypatch, tmp_path):
    import atualizar_satelite as sat
    monkeypatch.setattr(sat, "SO2", tmp_path / "so2.csv")
    as_ = lambda hora: dt.datetime(2026, 12, 23, hora, tzinfo=sat.FUSO)
    sat.SO2.write_text("data,so2_du,passagens\n2026-12-22,,0\n", encoding="utf-8")         # dia nublado, já lido
    assert [d.day for d in sat.dias_do_so2(as_(15))[:2]] == [21, 20] and [d.day for d in sat.dias_do_so2(as_(20))[:2]] == [23, 21]
    # O dia que falhou fica aberto para a próxima rodada.
    lido = {21: (0.1234, 1), 20: (None, 0)}
    falso = types.SimpleNamespace(so2=None, em_paralelo=lambda f, dias: {d: lido.get(d.day, RuntimeError("sem rede")) for d in dias})
    monkeypatch.setitem(sys.modules, "ar.sentinela", falso)
    monkeypatch.setattr(ar, "sentinela", falso, raising=False)
    sat.atualiza_so2(as_(15))
    assert sat.SO2.read_text(encoding="utf-8") == "data,so2_du,passagens\n2026-12-20,,0\n2026-12-21,0.123,1\n2026-12-22,,0\n" and sat.dias_do_so2(as_(15))[0].day == 19
    monkeypatch.setattr(atualizar_ar.regra, "SATELITE", sat.SO2)
    assert atualizar_ar.regra.le_so2() == {"2026-12-21": 0.123}


def test_so2_em_dobson_e_sem_trecho_nublado(monkeypatch):
    sentinela = pytest.importorskip("ar.sentinela", exc_type=ImportError)
    limpo, nublado = np.full((10, 10), 446.15e-6), np.full((10, 10), np.nan)
    nublado[:2] = 9e-3
    monkeypatch.setattr(sentinela, "passagens", lambda *a: {"1": [(None, limpo, None, None), (None, nublado, None, None)]})
    assert sentinela.so2(None) == (1.0, 1)
    monkeypatch.setattr(sentinela, "passagens", lambda *a: {"1": [(None, nublado, None, None)]})
    assert sentinela.so2(None) == (None, 0)


def test_painel_segue_se_a_regra_falhar(monkeypatch):
    def quebra(fim):
        raise RuntimeError("teste")
    monkeypatch.setattr(atualizar_ar.regra, "lista", quebra)
    antes = {"verificacao": [{"pol": "so2"}], "fora": [{"e": "upa", "p": "so2", "de": "2026-12-20", "ate": None}]}
    ver, lista = atualizar_ar.verifica(antes, "2026-12-17T00:00", "2026-12-23T15:00")
    assert ver.vale("upa", "so2", "2026-12-23T15:00") and lista["verificacao"] == antes["verificacao"] and lista["regra"]["dias_para_sair"] == 14


def test_estacoes_nas_regioes_certas():
    m = Mapa.carrega()
    r = {e: m.regiao(c["lat"], c["lon"])["nome"] for e, c in ESTACOES.items()}
    assert r == {"amrigs": "Partenon", "movel": "Leste", "upa": "Noroeste", "restinga": "Restinga", "rodoviaria": "Centro", "saocarlos": "Lomba do Pinheiro"}
    assert m.regiao(-30.5, -51.0) is None


CAB = "id,lat,lon,data_hora_gmt,satelite,municipio,estado,pais,municipio_id,estado_id,pais_id,numero_dias_sem_chuva,precipitacao,risco_fogo,bioma,frp\n"


def test_queimadas_junta_deteccoes_do_mesmo_lugar(tmp_path, monkeypatch):
    monkeypatch.setattr(queimadas, "RESUMO", tmp_path / "q.csv")
    monkeypatch.setattr(queimadas, "PERTO", tmp_path / "p.csv")
    fabrica = "a,-29.86,-51.38,{d} 04:23:00,NOAA-20,TRIUNFO,RIO GRANDE DO SUL,Brasil,1,43,33,1,0,0.1,Pampa,2\n" * 3
    fogo = "d,-30.10,-51.02,{d} 17:23:00,NOAA-21,VIAMÃO,RIO GRANDE DO SUL,Brasil,1,43,33,1,0,0.1,Pampa,2\n"
    longe = "c,-17,-63,{d} 00:10:00,GOES-19,,,Bolívia,,,,,,,,9\n"
    dias = [dt.date(2026, 12, 22) - dt.timedelta(i) for i in range(8)]
    r = {d: queimadas.interpreta(CAB + (fabrica + longe + (fogo if i == 1 else "")).format(d=d)) for i, d in enumerate(dias)}
    assert (r[dias[1]]["rs"], r[dias[1]]["brasil"], r[dias[1]]["america_sul"]) == (2, 2, 3)
    queimadas.guarda(r, set(dias[1:]))
    p = queimadas.para_pagina()
    # O ponto que aparece todo dia é indústria, e não queimada.
    assert p["fixos"] == 1 and [x["perto"] for x in p["dias"]][-2:] == [1, 0] and p["perto"][0]["m"] == "Viamão"
    assert queimadas.pendentes(dias[0], 8) == [dias[0]]


def test_smamus_no_formato_da_consulta():
    t = int(dt.datetime(2026, 12, 22, 18, 0, 9, tzinfo=dt.timezone.utc).timestamp())
    r = smamus.interpreta({"amrigs_iqa": [{"TimeStamp": t, "iqa_pm25": 11, "iqa_pm10": 8, "iqa_o3": 21, "iqa_no2": 3, "iqa_so2": 30, "iqa_co": None, "iqa_final": 30}]})
    x = r[("2026-12-22T15:00", "amrigs")]
    assert x["mp25"] == 11 and x["iqar"] == 30 and x.get("co") is None


def test_mapa_do_sentinela_na_ordem_certa():
    sentinela = pytest.importorskip("ar.sentinela", exc_type=ImportError)
    lat, lon = sentinela.grade_no2()
    assert np.all(np.diff(lat) > 0) and np.all(np.diff(lon) > 0) and lat[0] > -30.31 and lon[-1] < -50.99


def test_media_de_30_dias_no_comeco_de_marco():
    # Em 1º de março a janela começa em janeiro. Fevereiro não pode ficar de fora.
    from atualizar_satelite import dias_da_media
    dias = dias_da_media(dt.date(2027, 3, 1))
    assert {d[:7] for d in dias} == {"2027-01", "2027-02", "2027-03"} and dias[-1] == "2027-01-31"


def test_horas_do_calor_para_o_melhor_horario():
    n = 120
    h = {"tempo": [f"2026-12-{23 + i // 24}T{i % 24:02d}:00" for i in range(n)], "sensacao": [30.04] * n, "uv": [None] + [5.0] * (n - 1), "rajadas": [41.6] * n, "chuva_ecmwf": [2.0] * n, "chuva_gfs": [None] + [1.0] * (n - 1)}
    r = calor.horas({"horario": h})
    assert r["t0"] == "2026-12-23T00:00" and len(r["s"]) == calor.HORAS and r["s"][0] == 30.0 and r["uv"][0] is None and r["rj"][0] == 42
    assert r["ch"][:2] == [2.0, 1.5]
    assert calor.horas({}) is None and calor.horas({"horario": {"tempo": h["tempo"][:5], "sensacao": [1] * 5}}) is None


def test_vento_que_espalha_por_dia():
    h = {"time": [f"2026-12-{23 + i // 24}T{i % 24:02d}:00" for i in range(72)], "boundary_layer_height": [200.0] * 24 + [1000.0] * 24 + [None] * 24, "wind_speed_10m": [2.0] * 24 + [3.0] * 48}
    assert vento.por_dia(h) == [{"d": "2026-12-23", "v": 400, "n": 1}, {"d": "2026-12-24", "v": 3000, "n": 3}]
    with pytest.raises(ValueError):
        vento.por_dia({})


def test_correcao_do_ozonio_nao_dispara_com_cams_quase_zero():
    """Em 20/05/2026 o CAMS previu 0,1 de ozônio às 5h. A média das razões de cada dia dava 35 vezes e a previsão ia ao teto."""
    o, m = np.full(24 * 6, 20.0), np.full(24 * 6, 25.0)
    m[24 * 2 + 5] = 0.1
    f = testes_do_ano._corrige("o3", o, m, range(1, 5))
    assert np.isnan(f[24 * 2]) and f[24 * 5 + 4] == pytest.approx(20) and f[24 * 5 + 5] == pytest.approx(25 * 80 / 75.1)
    assert testes_do_ano._corrige("mp25", o, m, range(1, 5))[24 * 5 + 5] == pytest.approx(25 + (80 - 75.1) / 4)


def test_margem_e_vento_por_poluente():
    n, rng = 24 * 60, np.random.default_rng(1)
    c = {e: {p: rng.integers(10, 30, n).astype(float) for p in ("mp25", "mp10", "o3", "no2", "so2", "co")} for e in ESTACOES}
    m = testes_do_ano.testa_margem(c, {p: np.full(n, 12.0) for p in ("o3", "mp25", "mp10", "no2")})
    assert m["n"] > 50 and m["hoje"][0] <= m["hoje"][1] and m["amanha"][0] <= m["amanha"][1]
    # Vento norte em dias alternados, com o SO2 no dobro nesses dias.
    norte = np.repeat(np.arange(60) % 2 == 0, 24)
    for e in ESTACOES:
        c[e]["so2"] = np.where(norte, 40.0, 20.0)
    r = testes_do_ano.por_vento(c, np.zeros(n), np.where(norte, -3.0, 3.0))
    assert r["dias"] == [30, 0, 0, 0, 30, 0, 0, 0] and r["rel"]["so2"][0] > 25 and r["rel"]["so2"][4] < -25 and r["rel"]["so2"][2] is None


BOLETIM = """<html><body><table><tr><td><b>Data:</b> 22/12/2026<table border=1>
<TR><TH>Estação<TH>Poluentes Monitorados<TH>Poluente Crítico<TH>Índice IQAr<TH>Classificação</TR>
<TR><TD>CANOAS/PARQUE UNIVERSITÁRIO</TD><TD>SO<sub>2</sub>, MP10, O3, NO2, CO</TD><TD>PARTICULAS INALÁVEIS(MP10)</TD><TD>30</TD><TD>BOA</TD></TR>
<TR><TD><font size=2>PORTO&nbsp;ALEGRE/CETE</font></TD><TD>SO<sub>2</sub>, MP10, MP2,5, O3, NO2</TD><TD>PARTICULAS INAL&Aacute;VEIS MENORES QUE 2,5 MICRA(MP2,5)</TD><TD><b>47</b></TD><TD bgcolor=yellow>MODERADA</TD></TR>
</table></td></tr></table><a href="?dt=21/12/2026">21/12/2026</a></body></html>"""


def test_boletim_da_fepam(tmp_path):
    b = fepam.interpreta(BOLETIM)
    assert b == [{"data": "2026-12-22", "estacao": "CETE", "indice": 47, "poluente": "mp25", "classificacao": "Moderada"}]
    assert fepam.guarda(b, tmp_path / "f.csv") == 1 and fepam.guarda(b, tmp_path / "f.csv") == 0 and fepam.le(tmp_path / "f.csv") == b
    linhas = {(f"2026-12-22T{h:02d}:00", "movel"): {"mp25": 40 - (h == 23) * 2} for h in range(24)} | {("2026-12-22T10:00", "upa"): {"mp25": 13}}
    assert fepam.compara(b, linhas, ["movel", "upa"]) == [{"d": "2026-12-22", "e": "CETE", "i": 47, "p": "mp25", "est": {"movel": 38}}]
    with pytest.raises(ValueError):
        fepam.interpreta(BOLETIM.replace("47", "-"))


# ---------------------------------------------------------------- população e calor do chão por região
def _geometria(anel, multi=True):
    """Polígono no formato do GeoPackage, com o envelope que o IBGE usa."""
    p = np.array(anel + anel[:1], "<f8")
    pol = struct.pack("<BIII", 1, 3, 1, len(p)) + p.tobytes()
    corpo = struct.pack("<BII", 1, 6, 1) + pol if multi else pol
    return b"GP\x00\x03" + struct.pack("<i4d", 4674, p[:, 0].min(), p[:, 0].max(), p[:, 1].min(), p[:, 1].max()) + corpo


def test_censo_soma_os_setores_na_regiao_certa(tmp_path):
    mapa = Mapa.carrega()
    caixa = lambda la, lo, r=.002: [(lo - r, la - r), (lo + r, la - r), (lo + r, la + r), (lo - r, la + r)]
    assert regioes.centro(_geometria(caixa(-30.05, -51.2))) == pytest.approx((-30.05, -51.2))
    assert regioes.centro(_geometria([(0, 0), (6, 0), (0, 3)], multi=False)) == pytest.approx((1, 2))

    e, arq = ESTACOES["restinga"], tmp_path / "rs.gpkg"
    with sqlite3.connect(arq) as bd:
        bd.execute("CREATE TABLE gpkg_geometry_columns (table_name, column_name)")
        bd.execute("INSERT INTO gpkg_geometry_columns VALUES ('RS_setores', 'geom')")
        bd.execute("CREATE TABLE RS_setores (CD_SETOR, CD_MUN, v0001, geom)")
        bd.executemany("INSERT INTO RS_setores VALUES (?,?,?,?)", [
            ("431490200000001", "4314902", 300, _geometria(caixa(e["lat"], e["lon"]))),
            ("431490200000002", "4314902", 100, _geometria(caixa(e["lat"] + .003, e["lon"]))),
            ("430000000000001", "4300000", 999, _geometria(caixa(e["lat"], e["lon"])))])
    st = regioes.setores(str(arq))
    assert {k: v[0] for k, v in st.items()} == {"431490200000001": 300, "431490200000002": 100}

    cod = {"total": "V01006", "c4": "V01031", "c9": "V01032", "i60": "V01040", "i70": "V01041"}
    z = io.BytesIO()
    with zipfile.ZipFile(z, "w") as f:
        f.writestr("setores.csv", 'CD_setor;V01006;V01031;V01032;V01040;V01041\n431490200000001;300;30;15;45;60\n431490200000002;100;X;X;X;X\n350000000000001;1;1;1;1;1\n')
    ida = regioes.idades(z.getvalue(), set(st), cod)
    assert ida == {"431490200000001": {"total": 300, "c4": 30, "c9": 15, "i60": 45, "i70": 60}}
    s = regioes.soma(mapa, st, ida)
    n = mapa.regiao(e["lat"], e["lon"])["n"]
    assert s[n] == {"pop": 400, "c4": 40, "c9": 20, "i60": 60, "i70": 80} and sum(x["pop"] for x in s.values()) == 400


def test_dicionario_do_ibge_diz_o_codigo_de_cada_idade():
    linhas = [("V01006", "Quantidade de moradores"), ("V01009", "Sexo masculino, 0 a 4 anos"), ("V01020", "Sexo feminino, 0 a 4 anos"), ("V01031", "0 a 4 anos"),
              ("V01032", "5 a 9 anos"), ("V01036", "50 a 54 anos"), ("V01040", "60 a 69 anos"), ("V01041", "70 anos ou mais"), ("V01317", "0 a 4 anos, cor ou raça branca")]
    ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
    textos = [t for par in linhas for t in par]
    z = io.BytesIO()
    with zipfile.ZipFile(z, "w") as f:
        f.writestr("xl/sharedStrings.xml", f"<sst {ns}>" + "".join(f"<si><t>{t}</t></si>" for t in textos) + "</sst>")
        f.writestr("xl/worksheets/sheet1.xml", f"<worksheet {ns}><sheetData>" + "".join(f'<row><c t="s"><v>{2 * k}</v></c><c t="s"><v>{2 * k + 1}</v></c></row>' for k in range(len(linhas))) + "</sheetData></worksheet>")
    assert regioes.codigos(z.getvalue()) == {"total": "V01006", "c4": "V01031", "c9": "V01032", "i60": "V01040", "i70": "V01041"}


# ---------------------------------------------------------------- caminho do ar
def test_caminho_do_ar_vai_contra_o_vento():
    areas = json.loads((PASTA_PAGINA / "america.json").read_text(encoding="utf-8"))["areas"]
    assert caminho.onde(-30.0, -51.6, areas) == "Rio Grande do Sul" and caminho.onde(-27.3, -50.4, areas) == "Santa Catarina"
    assert caminho.onde(-30.0, -45.0, areas) == "oceano" and caminho.onde(-17.0, -63.0, areas) == "Bolívia"
    horas = [f"{d:%Y-%m-%dT%H}:00" for d in (dt.datetime(2026, 12, 20) + dt.timedelta(hours=k) for k in range(120))]
    norte = np.zeros((2, 120, len(caminho.LATS), len(caminho.LONS)))
    norte[1] = -5.0                                   # vento de norte a 5 m/s: o ar vem do norte, 432 km por dia
    agora, amanha = caminho.monta(horas, norte, dt.datetime(2026, 12, 23, 14, 27), areas)
    assert agora["t"] == "2026-12-23T14:00" and amanha["t"] == "2026-12-24T12:00" and len(agora["p"]) == 25
    assert agora["p"][8][0] == pytest.approx(-30.03 + 432 / 111.195, abs=.06) and agora["p"][8][1] == -51.2
    assert agora["nomes"][0] == "Paraná" and len(agora["nomes"]) == 3
    norte[1] = -15.0                                  # sai da grade antes dos três dias
    assert len(caminho.monta(horas, norte, dt.datetime(2026, 12, 23, 14), areas)[0]["nomes"]) < 3
