# Painel de Qualidade do Ar e Saúde de Porto Alegre

Painel público do CISC, Centro de Informação em Saúde e Clima. Mostra o índice de qualidade do ar de
cada estação, a previsão para 48 horas, o calor por região, o sinal de fumaça visto por satélite e o
que fazer em cada faixa.

**Endereço:** https://ciscpoa.github.io/Painel_de_Qualidade_do_Ar_e_Sa-de_POA/

A página é uma só para todos. Quem quiser mais detalhe escolhe *Conferido* ou *Publicado* na lista das
estações e no calendário do último ano, e abre *Ver a análise destas leituras* em Quanto dá para confiar.

O painel está em fase de teste. A linha `robots` no começo do `docs/index.html` pede aos buscadores
que não o mostrem. Apague essa linha quando ele for divulgado.

## Como funciona

O GitHub Actions roda os coletores, grava os dados em arquivos e publica a pasta `docs/` no GitHub
Pages. Não há servidor nem banco de dados. Se uma fonte sair do ar, o painel segue com o último dado
bom e mostra o horário dele.

| Arquivo | O que faz | Quando |
| --- | --- | --- |
| `atualizar_ar.py` | Estações da Helper, previsão do CAMS e reserva do calor | A cada rodada |
| `atualizar_satelite.py` | Sinal de fumaça e NO₂ do Sentinel-5P, queimadas do INPE | A cada rodada, só quando há dado novo |
| `atualizar_mapa_anual.py` | MP2,5 de longo prazo do SatPM e os testes com um ano de leituras | Uma vez por mês, ou à mão |
| `ar/` | As contas e a leitura de cada fonte | |
| `docs/` | A página, `index.html`, `estilo.css` e `app.js` | |
| `docs/dados/` | Os arquivos que a página lê | |
| `dados/` | O histórico, em CSV que abre no Excel | |
| `tests/` | Testes das contas, rodam antes de cada publicação | |
| `notebooks/` | O mapa de satélite passo a passo, para Colab ou VS Code | |

## Deixar o painel sempre em dia

A agenda do próprio GitHub atrasa e pula horários. No Painel de Sensação Térmica ela disparou só 2 a 3
vezes por dia. A solução é a mesma daquele painel, um disparo externo.

1. Abra o [token *fine-grained*](https://github.com/settings/personal-access-tokens) que já dispara o
   Painel de Sensação Térmica, na conta dona dos repositórios, e inclua este repositório em *Repository
   access*. A permissão é a mesma, **Actions: Read and write**. Não gere o token de novo, porque isso
   para o outro painel.
2. No mesmo agendador (cron-job.org ou o servidor do CISC), copie a tarefa das estações e troque duas
   coisas. O corpo e os cabeçalhos ficam iguais.
   - o endereço, para
     `https://api.github.com/repos/ciscpoa/Painel_de_Qualidade_do_Ar_e_Sa-de_POA/actions/workflows/atualizar_painel.yml/dispatches`
   - o horário, para **uma vez por hora, no minuto 12**

Para criar a tarefa do zero, o corpo do `POST` é `{"ref":"main"}` e os cabeçalhos são
`Authorization: Bearer TOKEN`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`
e `Content-Type: application/json`. No servidor do CISC, o mesmo pode ser feito com o GitHub CLI no cron
(`12 * * * *`): `gh workflow run atualizar_painel.yml -R ciscpoa/Painel_de_Qualidade_do_Ar_e_Sa-de_POA`.

Para conferir, abra **Actions**. Deve aparecer uma rodada nova por hora, com o rótulo *Manually run*.
Enquanto o disparo externo não existir, a agenda do GitHub fica como reserva e o painel pode passar
horas sem atualizar. Nesse caso ele mesmo avisa, na faixa amarela do topo.

Nunca grave o token no repositório. Para atualizar à mão, abra **Actions**, escolha *Atualizar painel de
qualidade do ar* e clique em **Run workflow**.

## O que falta antes de divulgar

| Passo | Com quem | Por quê |
| --- | --- | --- |
| Verificar os sensores | SMAMUS e empresa que opera a rede | Evita alerta errado no próximo inverno. O ideal é deixar cada compacta ao lado da de referência por algumas semanas |
| Receber a API da SMAMUS | SMAMUS | Hoje só o índice é público. Com a concentração de cada hora, a previsão fica mais precisa |
| Aprovar os cuidados e o critério de calor com ar | Vigilância em Saúde | Dá respaldo para a orientação que vai para a população e para a rede |
| Escolher onde medir fora das seis regiões | SMAMUS e Saúde | O Extremo Sul e o Sul são as regiões mais longe de uma estação. A Unidade Móvel pode fazer campanhas nesses pontos |

## Leituras em verificação

O índice conferido deixa de fora as leituras que não combinam com o resto da rede. A lista fica em
`dados/verificacao.json` e pode ser editada direto no GitHub.

- Para tirar uma leitura da lista, preencha `"ate"` com o último dia em que ela esteve errada, ou apague o item.
- Para incluir, copie um item e troque as estações, o poluente, a data e o motivo.
- Um sensor parado em zero entra sozinho e sai sozinho quando volta a medir.

Nomes usados nos arquivos: `amrigs`, `movel` (Unidade Móvel), `upa` (UPA Moacyr Scliar), `restinga`,
`rodoviaria`, `saocarlos`. Poluentes: `mp25`, `mp10`, `o3`, `no2`, `so2`, `co`.

## Fontes

| Informação | Fonte | Observação |
| --- | --- | --- |
| Estações de ar | API da Helper | Os números vêm com o rótulo de µg/m³, mas são o índice de cada poluente, igual ao que a SMAMUS publica (conferido hora a hora em 22/12/2026) |
| Horas que faltam | Consulta pública em qualidadedoarpoa.com | Só preenche buracos dos últimos seis dias, para a previsão não parar. Para desligar, crie a variável `COMPLETAR_COM_SMAMUS` com o valor `nao` em Settings, Secrets and variables, Actions, Variables |
| Previsão do ar | CAMS global, do Copernicus, via Open-Meteo (CC BY 4.0) | Grade de cerca de 45 km. Uso não comercial |
| Calor | Painel de Sensação Térmica do CISC | Lido na hora em que a página abre |
| Fumaça e NO₂ | Sentinel-5P, do Copernicus, pelo acervo público na AWS (`meeo-s5p`) | Sem cadastro. Contém dados modificados do Copernicus Sentinel |
| Queimadas | Programa Queimadas, do INPE | Arquivo diário da América do Sul |
| MP2,5 de longo prazo | SatPM V6.GL.03, Universidade de Washington em St. Louis (CC BY 4.0) | Médias anuais desde 1998, células de cerca de 1 km |

Quando a API da SMAMUS sair, o lugar dela é o `ar/smamus.py`. Se ela trouxer a concentração de cada
hora, a conversão aproximada do índice para µg/m³ pode sair.

## Regras

- **Índice:** IQAr do Ministério do Meio Ambiente (orientação técnica de janeiro de 2025, Resolução Conama nº 506/2024).
- **Previsão:** regra da Agência Europeia do Ambiente. Cada estação corrige o CAMS na mesma hora do dia, com ao menos 3 dos 4 dias anteriores. Vale por 48 horas.
- **Dado mínimo:** 2/3 das horas na média de 24 horas e 3/4 na de 8 horas (guia técnico do MMA, 2026).
- **O que fazer:** Nota Técnica nº 103/2026 do Ministério da Saúde.
- **Regiões sem estação:** média das estações com leitura.
- **Sinal de fumaça:** índice de aerossol (340 e 380 nm) do Sentinel-5P, média na caixa de 29,6° a 30,5° S e 50,7° a 51,7° O. Nos dias com duas passagens vale a menor, porque na borda da faixa o índice sobe cerca de 2 pontos sem fumaça. Abaixo de 1, sem sinal. De 1 a 2, fraco. A partir de 2, claro. Em 2024 o pico foi 4,8, em 11/09. Em 120 dias de agosto a dezembro de 2026 nenhum dia passou de 2.
- **Fumaça prevista:** partículas em toda a coluna de ar pelo CAMS (profundidade óptica), na média do dia. O painel avisa a partir de 0,5.
- **Queimadas:** cada quadrado de 5 km com fogo conta uma vez por dia. Um ponto que aparece em 5 ou mais dias do mês é tratado como indústria e sai da conta perto de Porto Alegre.
- **Calor e ar juntos:** calor nível 3 ou mais e ar fora da faixa Boa. É uma sugestão, a equipe define.

## O que os testes mostraram

O `atualizar_mapa_anual.py` refaz estes testes todo mês e grava em `docs/dados/validacao.json`. Estes
são os números do ano até 21/12/2026.

| Pergunta | Resultado |
| --- | --- |
| A média das outras estações acerta uma região sem estação? | Erra 3,6 pontos do índice e acerta a faixa em 97,5% das horas. Quando o ar piora em um lugar só, percebe em 16% das horas |
| O mapa de satélite melhora essa conta? | Não. No MP2,5 a média simples erra 1,18 µg/m³ e a corrigida pelo satélite erra 1,23. Dar mais peso à estação mais perto erra 1,12, quase o mesmo |
| A correção da previsão funciona? | Sim. No dia seguinte, o erro do ozônio cai de 28,2 para 8,8 µg/m³ e o do MP2,5 cai de 4,4 para 2,8 |
| O aviso de fumaça prevista dispara à toa? | Não. No último ano nenhum dia chegou a 0,5 (o maior foi 0,42). Entre 15/08 e 30/09/2024 foram 28 dias de 47 |
| Satélite e estações compactas concordam no MP2,5? | Não. O satélite dá 12,4 µg/m³ (média de 2022 a 2024) e as compactas mediram 5,7 no último ano. Vale confirmar com a comparação lado a lado |

## Rodar no computador

```bash
python -m venv .venv
.venv\Scripts\activate          # no Windows. No Linux e no Mac: source .venv/bin/activate
pip install -r requirements.txt -r requirements-satelite.txt
python atualizar_ar.py
python atualizar_satelite.py
python -m http.server 8000 --directory docs
```

Depois abra http://localhost:8000.
