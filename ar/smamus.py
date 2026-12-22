"""Consulta pública da SMAMUS, usada só para completar horas que faltaram na coleta da Helper.

A Helper entrega apenas a última leitura. Se uma rodada da automação atrasa, a hora se perde e a
previsão ajustada fica sem base. A página pública Evolução Histórica guarda hora a hora, com os
mesmos números. Cada chamada traz as seis estações de uma vez.
Para desligar, crie a variável do repositório COMPLETAR_COM_SMAMUS com o valor "nao".
"""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from . import rede
from .config import CAMPO_SMAMUS, ESTACOES, FUSO, URL_SMAMUS

NOMES = {cfg["smamus"]: chave for chave, cfg in ESTACOES.items()}


def interpreta(resposta) -> dict[tuple[str, str], dict[str, int]]:
    if not isinstance(resposta, dict):
        raise ValueError("a consulta da SMAMUS mudou de formato")
    saida: dict[tuple[str, str], dict[str, int]] = {}
    for tag, registros in resposta.items():
        chave = NOMES.get(tag[:-4]) if tag.endswith("_iqa") else None
        if not chave or not isinstance(registros, list):
            continue
        for x in registros:
            try:
                t = datetime.fromtimestamp(round(float(x["TimeStamp"]) / 3600) * 3600, timezone.utc).astimezone(FUSO)
            except (KeyError, TypeError, ValueError):
                continue
            linha = {}
            for canal, campo in [*CAMPO_SMAMUS.items(), ("iqar", "iqa_final")]:
                try:
                    v = float(x.get(campo))
                except (TypeError, ValueError):
                    continue
                if 0 <= v <= 400:
                    linha[canal] = round(v)
            if linha:
                saida[(t.strftime("%Y-%m-%dT%H:00"), chave)] = linha
    if not saida:
        raise ValueError("a consulta da SMAMUS não trouxe leituras")
    return saida


def consulta(inicio: date, fim: date) -> dict[tuple[str, str], dict[str, int]]:
    """Leituras de todas as estações, do dia inicial ao final."""
    r = rede.pega(URL_SMAMUS, params={"tag": "amrigs_iqa", "startDate": inicio.isoformat(),
                                      "endDate": (fim + timedelta(days=1)).isoformat(), "selectedElement": "iqa_final"}, timeout=90)
    return interpreta(r.json())
