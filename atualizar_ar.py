"""Atualiza as estações, a previsão do ar e a reserva do calor. Roda de hora em hora no GitHub Actions.

Grava docs/dados/ar.json, que a página lê, e guarda as leituras em dados/. Se uma fonte falhar, as
outras seguem e a página fica com o último dado bom daquela fonte, com o horário dele à mostra.
"""
from __future__ import annotations

from datetime import datetime, timedelta
import os
import sys

from ar import caminho, cams, calor, fepam, helper, historico, rede, regra, smamus, vento
from ar.config import (ESTACOES, FUSO, HORAS_LEITURA_ANTIGA, HORAS_NA_PAGINA, PASTA_HISTORICO, PASTA_PAGINA, POLUENTES, URL_HELPER)
from ar.mapa import Mapa
from ar.verificacao import Verificacao

SAIDA = PASTA_PAGINA / "ar.json"
ANO = PASTA_PAGINA / "ano.json"
LISTA = PASTA_HISTORICO / "verificacao.json"
DIAS_NO_ANO = 366
DIAS_REFEITOS = 35          # a regra da verificação pode mudar o que valia nos dias anteriores
HORAS_DO_CAMINHO = 5.5      # o caminho do ar é refeito na sexta hora


def aviso(texto: str) -> None:
    print(f"::warning::{texto}" if os.environ.get("GITHUB_ACTIONS") else f"AVISO: {texto}")


def tenta(nome: str, funcao):
    try:
        return funcao()
    except Exception as e:  # noqa: BLE001 - uma fonte com problema não pode derrubar as outras
        aviso(f"{nome}: {type(e).__name__}: {e}")
        return None


def completa_faltas(agora: datetime) -> None:
    """Preenche horas perdidas dos últimos seis dias com a consulta pública da SMAMUS."""
    if os.environ.get("COMPLETAR_COM_SMAMUS", "").strip().lower() in ("nao", "não", "false", "0"):
        return
    fim = (agora - timedelta(hours=3)).strftime("%Y-%m-%dT%H:00")
    inicio = (agora - timedelta(days=6)).strftime("%Y-%m-%dT00:00")
    faltam = historico.faltas(inicio, fim)
    if not faltam:
        print("Histórico completo nos últimos seis dias.")
        return
    linhas = smamus.consulta(datetime.fromisoformat(faltam[0]).date(), agora.date())
    n = historico.junta(linhas, "smamus", substitui=False)
    print(f"Faltavam {len(faltam)} horas em alguma estação. A consulta pública da SMAMUS preencheu {n} valores.")


def monta_estacoes(sers: dict, inicio: str, posicoes: dict, mapa: Mapa) -> tuple[list[dict], dict[int, float], int]:
    """Situação de cada estação, com a última leitura de cada poluente."""
    saida = []
    for chave, cfg in ESTACOES.items():
        lat, lon = posicoes.get(chave, (cfg["lat"], cfg["lon"]))
        x, y = mapa.xy(lat, lon)
        reg = mapa.regiao(lat, lon)
        ultima = {p: max((i for i, v in enumerate(sers[chave][p]) if v is not None), default=None) for p in POLUENTES}
        fim = max((i for i in ultima.values() if i is not None), default=None)
        e = {k: cfg[k] for k in ("nome", "bairro", "tipo", "prep", "lado")}
        e.update(id=chave, lat=round(lat, 6), lon=round(lon, 6), x=round(float(x) / mapa.w * 100, 2), y=round(float(y) / mapa.h * 100, 2),
                 regiao=reg["nome"] if reg else None, n=reg["n"] if reg else None, hora=None, pol={}, pub=None)
        if fim is not None:
            e["hora"] = historico.somar_horas(inicio, fim)
            # Vale a leitura de cada poluente que não ficou para trás das outras da mesma estação.
            e["pol"] = {p: sers[chave][p][i] for p, i in ultima.items() if i is not None and fim - i < HORAS_LEITURA_ANTIGA}
        saida.append(e)
    dist, cobertura = mapa.distancias([(e["lat"], e["lon"]) for e in saida])
    return saida, dist, cobertura


def publicado(estacoes: list[dict]) -> None:
    """Acrescenta o índice que a rede publica na última leitura da estação.

    No começo da hora a rede já publica o índice, às vezes sem um poluente que ainda não chegou. Para o número
    não cair à toa, vale também a leitura anterior desse poluente, a mesma que a página mostra.
    """
    horas = [e["hora"] for e in estacoes if e["hora"]]
    if not horas:
        return
    linhas = historico.le(min(horas), max(horas))
    for e in estacoes:
        if e["hora"]:
            iqar = linhas.get((e["hora"], e["id"]), {}).get("iqar")
            e["pub"] = max((v for v in (iqar, *e["pol"].values()) if v is not None), default=None)


def grava_ano(diario: dict, hoje: str) -> None:
    """Índice de cada dia do último ano, por estação, com todas as leituras (pub) e sem as que ficaram fora da conta (conf)."""
    d0 = datetime.fromisoformat(hoje).date() - timedelta(days=DIAS_NO_ANO - 1)
    dias = [(d0 + timedelta(days=i)).isoformat() for i in range(DIAS_NO_ANO)]
    rede.grava_json(ANO, {"d0": dias[0], "n": len(dias), **{
        curto: {e: [diario.get((d, e), {}).get(campo) for d in dias] for e in ESTACOES} for curto, campo in (("pub", "publicado"), ("conf", "conferido"))}})


def busca_boletim(agora: datetime) -> None:
    """O boletim da Fepam sai no dia seguinte. Só busca enquanto o de ontem não chegou."""
    if max((b["data"] for b in fepam.le()), default="") < (agora - timedelta(days=1)).strftime("%Y-%m-%d"):
        novos = tenta("Boletim da Fepam", fepam.coleta)
        if novos and fepam.guarda(novos):
            print(f"Fepam: boletim de {novos[0]['data']}, índice {novos[0]['indice']} por {novos[0]['poluente']}.")


def ao_lado_da_fepam() -> list[dict]:
    b = fepam.le()[-60:]
    return fepam.compara(b, historico.le(f"{b[0]['data']}T00:00", f"{b[-1]['data']}T23:00"), list(ESTACOES)) if b else []


def verifica(antes: dict, inicio: str, fim: str) -> tuple[Verificacao, dict]:
    """Aplica a regra da verificação. Se ela falhar, o painel segue com a lista da rodada anterior."""
    if rede.le_json(LISTA) is None:
        aviso("dados/verificacao.json não abre. Falta ou sobra uma vírgula ou uma aspa? A regra segue sem as marcas da equipe.")
    for i, erro in Verificacao.carrega().recusados:
        aviso(f"dados/verificacao.json tem um item que não vale, {erro}: {i}")
    ver = tenta("Regra da verificação", lambda: regra.lista(fim))
    if ver is None:
        return regra.da_pagina(antes), {k: antes.get(k) or [] for k in ("verificacao", "saiu", "fora")} | {"regra": antes.get("regra") or regra.PADRAO}
    regra.grava_diario(ver)
    pagina = regra.para_pagina(ver, fim, inicio)
    for v in pagina["verificacao"]:
        print(f"Em verificação: {v['pol']} de {', '.join(v['est'])}, {'fora da conta' if v['fora'] else v['rotulo']}, desde {v['desde']}.")
    return ver, pagina


def caminho_do_ar(agora: datetime, antes: dict | None) -> dict | None:
    """O caminho muda devagar e pede vento em 182 pontos, então é refeito a cada seis horas."""
    if antes and datetime.fromisoformat(antes["buscado_em"]) > agora.replace(tzinfo=None) - timedelta(hours=HORAS_DO_CAMINHO):
        return antes
    novo = tenta("Caminho do ar, vento a 1.500 m pelo Open-Meteo", lambda: caminho.coleta(agora))
    return {"buscado_em": agora.strftime("%Y-%m-%dT%H:%M"), "chegadas": novo} if novo else antes


def main() -> int:
    agora = datetime.now(FUSO)
    antes = rede.le_json(SAIDA) or {}
    print(f"Atualização de {agora:%d/%m/%Y %H:%M}, hora de Porto Alegre")

    leituras = tenta("Estações, API da Helper", helper.coleta)
    if leituras:
        n = historico.junta(helper.linhas(leituras), "helper", substitui=True)
        print(f"Helper: {len(leituras)} estações, {n} valores novos.")
        for falta in sorted(set(ESTACOES) - set(leituras)):
            aviso(f"A Helper não trouxe a estação {ESTACOES[falta]['nome']}.")
    tenta("Horas que faltavam, consulta da SMAMUS", lambda: completa_faltas(agora))
    busca_boletim(agora)

    # Histórico da página: termina na hora atual e começa à meia-noite de seis dias antes.
    inicio = (agora - timedelta(hours=HORAS_NA_PAGINA - 24)).strftime("%Y-%m-%dT00:00")
    n_horas = int((agora.replace(tzinfo=None, minute=0, second=0, microsecond=0) - datetime.fromisoformat(inicio)).total_seconds() // 3600) + 1
    fim = historico.somar_horas(inicio, n_horas - 1)
    sers = historico.series(inicio, n_horas)
    ver, lista = verifica(antes, inicio, fim)

    posicoes = {k: (v["lat"], v["lon"]) for k, v in (leituras or {}).items()} or {e["id"]: (e["lat"], e["lon"]) for e in antes.get("estacoes", [])}
    estacoes, dist, cobertura = monta_estacoes(sers, inicio, posicoes, Mapa.carrega())
    publicado(estacoes)
    diario = historico.atualiza_diario((agora - timedelta(days=DIAS_REFEITOS)).strftime("%Y-%m-%dT00:00"), fim, ver)
    grava_ano(diario, agora.date().isoformat())

    previsao = tenta("Previsão do ar, CAMS pelo Open-Meteo", cams.coleta)
    quente = tenta("Calor, Painel de Sensação Térmica", calor.coleta)
    sopro = tenta("Vento que espalha o ar, ECMWF pelo Open-Meteo", vento.coleta)
    outra = tenta("Comparação com a Fepam", ao_lado_da_fepam)
    carimbo = agora.strftime("%Y-%m-%dT%H:%M")
    rede.grava_json(SAIDA, {
        "atualizado_em": carimbo,
        "helper_em": carimbo if leituras else antes.get("helper_em"),
        "fonte": URL_HELPER,
        "estacoes": estacoes,
        "distancias": dist, "cobertura": cobertura,
        **lista,
        "historico": {"t0": inicio, "n": n_horas, "series": sers},
        "cams": {"buscado_em": carimbo, **previsao} if previsao else antes.get("cams"),
        "fepam": outra if outra is not None else antes.get("fepam"),
        "vento": {"buscado_em": carimbo, "dias": sopro} if sopro else antes.get("vento"),
        "caminho": caminho_do_ar(agora, antes.get("caminho")),
        "calor": quente[0] if quente else antes.get("calor"),
        "calorReg": quente[1] if quente else antes.get("calorReg"),
    })
    for e in estacoes:
        print(f"  {e['nome']:22} {e['hora'] or 'sem leitura':17} publicado {e['pub']}  {e['pol']}")
    print("Previsão do CAMS atualizada." if previsao else "Previsão do CAMS mantida da rodada anterior.")
    if not leituras and not previsao:
        aviso("Nenhuma fonte de ar respondeu nesta rodada.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
