"""Leitura das seis estações de ar na API da Helper.

A resposta é a mesma usada pelo Painel de Sensação Térmica. Ela traz as estações de tempo, as de
nível de rio e as de ar. Nas de ar, os valores vêm com o rótulo de µg/m³, mas são o índice de cada
poluente, igual ao que a SMAMUS publica (conferido em 22/12/2026, hora a hora).
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
import math
import unicodedata

from . import rede
from .config import ESTACOES, FUSO, SENSOR_HELPER, URL_HELPER

LIMITES_POA = (-30.35, -29.85, -51.40, -50.95)


def _simples(texto: str) -> str:
    t = unicodedata.normalize("NFD", str(texto or "").lower())
    return "".join(c for c in t if unicodedata.category(c) != "Mn")


def _numero(v) -> float | None:
    try:
        n = float(str(v).strip().replace(",", "."))
    except (TypeError, ValueError):
        return None
    return n if math.isfinite(n) else None


def hora_local(texto) -> str | None:
    """Horário da API (UTC) para a hora cheia de Porto Alegre, como "2026-12-22T10:00"."""
    try:
        t = datetime.fromisoformat(str(texto).strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    if t.tzinfo is None:
        t = t.replace(tzinfo=timezone.utc)
    return (t.astimezone(FUSO) + timedelta(minutes=30)).strftime("%Y-%m-%dT%H:00")


def _acha(corpo: list, chave: str) -> dict | None:
    """Procura pelo identificador e, se ele mudar, pelo nome."""
    cfg = ESTACOES[chave]
    for e in corpo:
        if isinstance(e, dict) and e.get("station_id") == cfg["helper"]:
            return e
    for e in corpo:
        if isinstance(e, dict) and cfg["busca"] in _simples(e.get("name")) and any(
                SENSOR_HELPER.get(str(r.get("sensor_type")).lower()) for r in e.get("readings") or [] if isinstance(r, dict)):
            return e
    return None


def interpreta(resposta) -> dict[str, dict]:
    """Devolve, por estação, a posição e cada poluente com a hora e o índice."""
    corpo = resposta.get("body") if isinstance(resposta, dict) else resposta
    if not isinstance(corpo, list):
        raise ValueError("a resposta da Helper mudou de formato")
    saida = {}
    for chave, cfg in ESTACOES.items():
        e = _acha(corpo, chave)
        if not e:
            continue
        valores: dict[str, tuple[str, int]] = {}
        for r in e.get("readings") or []:
            if not isinstance(r, dict):
                continue
            canal = SENSOR_HELPER.get(str(r.get("sensor_type")).lower())
            v, h = _numero(r.get("value")), hora_local(r.get("created_at"))
            if not canal or v is None or h is None or not 0 <= v <= 400:
                continue
            if canal not in valores or h > valores[canal][0]:
                valores[canal] = (h, round(v))
        if not valores:
            continue
        lat, lon = _numero(e.get("latitude")), _numero(e.get("longitude"))
        dentro = lat is not None and lon is not None and LIMITES_POA[0] < lat < LIMITES_POA[1] and LIMITES_POA[2] < lon < LIMITES_POA[3]
        saida[chave] = {"lat": lat if dentro else cfg["lat"], "lon": lon if dentro else cfg["lon"], "valores": valores}
    if not saida:
        raise ValueError("a Helper não trouxe nenhuma das seis estações de ar")
    return saida


def coleta() -> dict[str, dict]:
    return interpreta(rede.pega(URL_HELPER).json())


def linhas(leituras: dict[str, dict]) -> dict[tuple[str, str], dict[str, int]]:
    """Organiza as leituras por hora e estação, prontas para o histórico."""
    r: dict[tuple[str, str], dict[str, int]] = {}
    for chave, e in leituras.items():
        for canal, (hora, v) in e["valores"].items():
            r.setdefault((hora, chave), {})[canal] = v
    return r
