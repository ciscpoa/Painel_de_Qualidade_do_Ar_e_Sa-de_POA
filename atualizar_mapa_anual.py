"""Mapa de MP2,5 de longo prazo e testes com um ano de leituras. Roda uma vez por mês.

As leituras do ano ficam guardadas hora a hora em dados/horario/, e o índice de cada dia é refeito com a lista
de verificação que está valendo.

    python atualizar_mapa_anual.py            refaz os testes e, se saiu um ano novo do SatPM, o mapa
    python atualizar_mapa_anual.py --mapa     refaz o mapa mesmo sem ano novo
    python atualizar_mapa_anual.py --regioes  só confere a população e o calor do chão das regiões
"""
from __future__ import annotations

from datetime import datetime, timedelta
from functools import cache
import sys
import warnings

from ar import historico, rede, regioes, satpm, testes_do_ano as t
from ar.config import FUSO, PASTA_PAGINA
from ar.mapa import Mapa
from ar.verificacao import Verificacao

warnings.simplefilter("ignore", RuntimeWarning)
MAPA, TESTES, REGIOES = PASTA_PAGINA / "satelite.json", PASTA_PAGINA / "validacao.json", PASTA_PAGINA / "regioes.json"


def atualiza_regioes(hoje) -> int:
    """População do Censo, que se busca uma vez, e calor do chão, refeito quando termina um verão."""
    antes = rede.le_json(REGIOES) or {"regioes": []}
    linhas, mapa, falhas = {x["n"]: dict(x) for x in antes["regioes"]}, Mapa.carrega(), 0
    for r in mapa.regioes:
        linhas.setdefault(r["n"], {"n": r["n"]})
    if not all("pop" in x for x in linhas.values()):
        try:
            for n, x in regioes.populacao(mapa).items():
                linhas[n].update(x)
        except Exception as e:  # noqa: BLE001 - sem o Censo o resto da rodada continua
            print(f"::warning::Censo: {type(e).__name__}: {e}")
            falhas += 1
    verao = hoje.year if hoje.month >= 4 else hoje.year - 1
    if antes.get("verao") != verao:
        try:
            antes["calor"], c = regioes.calor(mapa, verao)
            antes["verao"] = verao
            for n, x in c.items():
                linhas[n].update(x)
        except Exception as e:  # noqa: BLE001 - idem, e a próxima rodada tenta de novo
            print(f"::warning::calor do chão: {type(e).__name__}: {e}")
            falhas += 1
    novo = {**antes, "regioes": [linhas[n] for n in sorted(linhas)]}
    if any(len(x) > 1 for x in novo["regioes"]) and novo != rede.le_json(REGIOES):
        rede.grava_json(REGIOES, {**novo, "gerado": hoje.isoformat()})
    for x in novo["regioes"]:
        print(x)
    return falhas


def main() -> int:
    hoje = datetime.now(FUSO).date()
    sat, falhas = rede.le_json(MAPA), atualiza_regioes(hoje)
    if "--regioes" in sys.argv:
        return 1 if falhas else 0
    ultimo = sat["serie"]["anos"][-1] if sat else 2024
    if sat is None or "--mapa" in sys.argv or satpm.existe(ultimo + 1):
        ultimo += satpm.existe(ultimo + 1)
        sat = {"gerado": hoje.isoformat(), **satpm.monta(ultimo)}
        rede.grava_json(MAPA, sat)
    print(f"SatPM: {sat['pm25']['rotulo']}, cidade em {sat['serie']['v'][-1]} µg/m³ em {ultimo}.")

    fim = hoje - timedelta(days=1)
    t0, ano = t.le_ano(fim)
    ver = Verificacao.carrega()
    historico.atualiza_diario(t0, f"{fim.isoformat()}T23:00", ver)
    conf = t.conferido(t0, ano, ver)
    n = len(ano["movel"]["o3"])
    cams = cache(lambda: t.le_cams(t0, n))
    antes = rede.le_json(TESTES) or {}
    novo = {**antes, "gerado": hoje.isoformat(), "d0": t0[:10]}
    for nome, conta in (("semanas", lambda: t.semanas(t0, ano)), ("regioes", lambda: t.testa_regioes(t0, conf)), ("fundo", lambda: t.testa_fundo(conf, sat)),
                        ("pontos", lambda: t.pontos(ano, sat)), ("previsao", lambda: t.testa_previsao(conf, cams())),
                        ("margem", lambda: t.testa_margem(conf, cams())), ("ventos", lambda: t.por_vento(ano, *t._vento(t0, n))), ("aod", lambda: t.olha_aod(fim))):
        try:
            novo[nome] = conta()
            if nome != "semanas":
                print(f"{nome}: {novo[nome]}")
        except Exception as e:  # noqa: BLE001 - um teste com problema não apaga os outros
            print(f"::warning::{nome}: {type(e).__name__}: {e}")
            falhas += 1
    rede.grava_json(TESTES, novo)
    return 1 if falhas else 0


if __name__ == "__main__":
    sys.exit(main())
