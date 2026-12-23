"""Endereços, estações e regras usadas pela coleta."""
from __future__ import annotations

import os
from pathlib import Path
from zoneinfo import ZoneInfo

RAIZ = Path(__file__).resolve().parent.parent
PASTA_PAGINA = RAIZ / "docs" / "dados"      # o que o painel lê
PASTA_HISTORICO = RAIZ / "dados"            # o que fica guardado para análise
FUSO = ZoneInfo("America/Sao_Paulo")

# Nome genérico de propósito: os pedidos a serviços de fora não levam dado de quem mantém o painel.
CABECALHOS = {"User-Agent": "painel-qualidade-do-ar/1.0"}

# O hash identifica o contrato de Porto Alegre. É o mesmo do Painel de Sensação Térmica
# e pode ser trocado pela variável de ambiente HELPER_HASH.
HELPER_HASH = os.environ.get("HELPER_HASH") or "c3f68d707fe4be61a660dda49bcd3c9f4c1b09b7a7445ab1bee289f5a5bbbabd"
URL_HELPER = f"https://api.helpertecnologia.com.br/dashboard/weather-monitor/public/sensors/{HELPER_HASH}"
URL_SMAMUS = "https://qualidadedoarpoa.com/PoluentesDados.php"
URL_FEPAM = "https://ww3.fepam.rs.gov.br/qualidade/boletim_qualidade_ar.asp"
URL_CAMS = "https://air-quality-api.open-meteo.com/v1/air-quality"
URL_TEMPO = "https://api.open-meteo.com/v1/forecast"
URL_TEMPO_PASSADO = "https://archive-api.open-meteo.com/v1/archive"
URL_CALOR = "https://ciscpoa.github.io/Painel_Sensacao_Termica_POA/dados/"
URL_INPE = "https://dataserver-coids.inpe.br/queimadas/queimadas/focos/csv/diario/"

# Ponto da previsão do CAMS. A grade tem cerca de 45 km, então um ponto representa a cidade.
LAT_CAMS, LON_CAMS = -30.03, -51.23

POLUENTES = ("mp25", "mp10", "o3", "no2", "so2", "co")
SENSOR_HELPER = {"pm2.5": "mp25", "pm25": "mp25", "pm10": "mp10", "o3": "o3", "no2": "no2", "so2": "so2", "co": "co", "iqa_final": "iqar"}
CAMPO_SMAMUS = {"mp25": "iqa_pm25", "mp10": "iqa_pm10", "o3": "iqa_o3", "no2": "iqa_no2", "so2": "iqa_so2", "co": "iqa_co"}

# As seis estações de ar. A chave é o nome curto usado em todo o projeto.
#   helper: station_id na API da Helper     smamus: nome na consulta pública da SMAMUS
#   lado:   para que lado vai o rótulo no mapa     prep: "na AMRIGS", "no Hospital da Restinga"
ESTACOES = {
    "amrigs": dict(nome="AMRIGS", bairro="Partenon", tipo="compacta", prep="na", lado="e", lat=-30.0574856, lon=-51.1863119,
                   helper="091dec4c-86b0-4b24-87ea-f31cc1facf71", busca="amrigs", smamus="amrigs"),
    "movel": dict(nome="Unidade Móvel", bairro="Três Figueiras", tipo="móvel de referência", prep="na", lado="d", lat=-30.0380208, lon=-51.1734737,
                  helper="a858a7be-c1b8-4416-9b6d-debfd7f318a8", busca="unidade movel", smamus="emqarmovel"),
    "upa": dict(nome="UPA Moacyr Scliar", bairro="São Sebastião", tipo="compacta", prep="na", lado="d", lat=-30.0100548, lon=-51.1460975,
                helper="13933d9c-b996-4bc2-b455-a1ac6f303e9d", busca="moacyr", smamus="moacyrscliar"),
    "restinga": dict(nome="Hospital da Restinga", bairro="Restinga", tipo="compacta", prep="no", lado="d", lat=-30.1430875, lon=-51.1280261,
                     helper="55ec36f7-d4b3-4bd0-9299-9e49ddeae5ae", busca="restinga", smamus="restinga"),
    "rodoviaria": dict(nome="Rodoviária", bairro="Centro Histórico", tipo="compacta", prep="na", lado="e", lat=-30.0240364, lon=-51.2192891,
                       helper="aa75c934-d30c-464d-8025-edf2ea424756", busca="rodoviaria", smamus="rodoviaria"),
    "saocarlos": dict(nome="US São Carlos", bairro="Agronomia", tipo="compacta", prep="na", lado="d", lat=-30.0660820, lon=-51.1496449,
                      helper="2723c896-83b4-44c8-a193-8aa21bd535b0", busca="sao carlos", smamus="saocarlos"),
}

# Depois de quantas horas uma leitura deixa de valer como "agora".
HORAS_LEITURA_ANTIGA = 4
# Um canal parado em zero por este tempo é tratado como sensor sem dado. SO2 e CO ficam de fora,
# porque em dia limpo o índice deles é zero de verdade.
HORAS_ZERO_SEGUIDAS = {"mp25": 24, "mp10": 24, "o3": 24, "no2": 48}
# O mesmo para um valor qualquer que se repete. Cada limite é maior do que a repetição mais longa de um sensor bom no
# ano até 23/12/2026: 55 horas no MP2,5, 81 no MP10, 23 no O3 e 25 no NO2.
HORAS_REPETIDAS = {"mp25": 72, "mp10": 120, "o3": 36, "no2": 48}
# A estação com que as outras são comparadas.
REFERENCIA = "movel"
# Horas de histórico que vão para a página. A regra europeia usa os 4 dias anteriores.
HORAS_NA_PAGINA = 7 * 24
