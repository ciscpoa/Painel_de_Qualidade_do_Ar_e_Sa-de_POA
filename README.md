# Painel de Qualidade do Ar e Saúde de Porto Alegre

Painel público do CISC, Centro de Informação em Saúde e Clima. A página tem duas partes:

- **Como está o ar**, para toda a população. Diz em poucas palavras como está o ar em cada bairro, o que
  fazer, a melhor hora para sair e os próximos dias.
- **Dados e métodos**, para quem quer conferir. Mostra o índice de cada estação, a previsão para 48 horas com
  margem, o calor, o sinal de fumaça visto por satélite, de onde o ar veio, onde agir primeiro, os testes e as regras.

**Endereço:** https://ciscpoa.github.io/Painel_de_Qualidade_do_Ar_e_Saude_POA/

As duas partes usam as mesmas contas, e cada estação tem um número só. A leitura parada, ou alta demais sem que
nada a confirme, fica fora da conta. O painel mostra qual foi, há quantos dias e por quê.

O painel está em fase de teste. A linha `robots` no começo do `docs/index.html` pede aos buscadores
que não o mostrem. Apague essa linha quando ele for divulgado.

## Como funciona

O GitHub Actions roda os coletores, grava os dados em arquivos e publica a pasta `docs/` no GitHub
Pages. Não há servidor nem banco de dados. Se uma fonte sair do ar, o painel segue com o último dado
bom e mostra o horário dele.

| Arquivo | O que faz | Quando |
| --- | --- | --- |
| `atualizar_ar.py` | Estações da Helper, boletim da Fepam, previsão do CAMS, vento, caminho do ar e reserva do calor | A cada rodada |
| `atualizar_satelite.py` | Sinal de fumaça, NO₂ e SO₂ do Sentinel-5P, queimadas do INPE | A cada rodada, só quando há dado novo |
| `atualizar_mapa_anual.py` | MP2,5 de longo prazo do SatPM, moradores e calor do chão por região, e os testes com um ano de leituras | Uma vez por mês, ou à mão |
| `ar/` | As contas e a leitura de cada fonte | |
| `docs/` | A página. `simples.js` e `simples.css` fazem a primeira parte. `app.js` e `estilo.css` fazem as contas e a parte de dados. As duas estão no `index.html` | |
| `docs/dados/` | Os arquivos que a página lê | |
| `dados/` | O histórico, em CSV que abre no Excel. `horario/` tem o ano inteiro hora a hora, `diario.csv` o índice de cada dia, `fepam.csv` os boletins da Fepam e `verificacao_regra.csv` o que entrou e saiu da verificação | |
| `tests/` | Testes das contas, rodam antes de cada publicação | |
| `notebooks/` | O mapa de satélite passo a passo, para Colab ou VS Code | |

## A primeira página

Entrou em 29/12/2026, a pedido do CISC, para a população entender melhor. Os textos e os desenhos ficam em
`docs/simples.js`, que precisa ser carregado antes do `app.js`:

- `BAIRROS` liga os 94 bairros às 17 regiões. No bairro vale a estação da região. Sem estação, vale a média das
  outras, e a frase diz que o ar *deve estar* assim.
- `EFEITO` diz o que cada faixa faz na saúde, pelo Quadro 2 da orientação do Ministério do Meio Ambiente.
- `RUA` tem os limites de *Pode*, *Com cuidado* e *Evite*. `JANELA` e `MASCARA` seguem só o ar.
- `FALA` tem os conselhos da Nota Técnica nº 103/2026 em palavras do dia a dia, por público e por faixa.

Os estudos que apoiam a escrita e a comparação com a página anterior estão na própria página, em *Como a primeira
página foi escrita*. O bairro, o público e o tamanho da letra ficam só no aparelho da pessoa.

Ao mudar um arquivo `.css` ou `.js`, troque o número depois de `?v=` no `docs/index.html`. Sem isso, o navegador
de quem já visitou pode usar o arquivo antigo por alguns minutos.

## Atualização de hora em hora

A agenda do próprio GitHub atrasa e pula horários. Por isso o painel usa o mesmo disparo externo do Painel
de Sensação Térmica, ligado em 23/12/2026. No cron-job.org, a tarefa *Painel Qualidade do Ar - uma vez por
hora* chama a atualização no minuto 12 de cada hora, 24 horas por dia. A agenda do GitHub fica como reserva.

Para conferir, abra **Actions**. Deve aparecer uma rodada nova por hora, com o rótulo *Manually run*. Se o
painel ficar horas sem atualizar, ele mesmo avisa na faixa amarela do topo. Nesse caso, veja no cron-job.org
o histórico da tarefa:

- **401:** o token venceu ou foi trocado. Ele é o mesmo do Painel de Sensação Térmica, então os dois param
  juntos. Gere o token de novo no [GitHub](https://github.com/settings/personal-access-tokens) e troque o
  valor no cabeçalho `Authorization` das tarefas dos dois painéis.
- **403 ou 404:** o token perdeu o acesso a este repositório. Inclua de novo em *Repository access*, com a
  permissão **Actions: Read and write**.

Para criar a tarefa do zero, copie a das estações do Painel de Sensação Térmica e troque o endereço para
`https://api.github.com/repos/ciscpoa/Painel_de_Qualidade_do_Ar_e_Saude_POA/actions/workflows/atualizar_painel.yml/dispatches`
e o horário para o minuto 12. O corpo e os cabeçalhos são os mesmos. No servidor do CISC, o GitHub CLI no
cron (`12 * * * *`) faz a mesma coisa:
`gh workflow run atualizar_painel.yml -R ciscpoa/Painel_de_Qualidade_do_Ar_e_Saude_POA`.

Nunca grave o token no repositório. Para atualizar à mão, abra **Actions**, escolha *Atualizar painel de
qualidade do ar* e clique em **Run workflow**.

## O que falta antes de divulgar

| Passo | Com quem | Por quê |
| --- | --- | --- |
| Verificar os sensores | SMAMUS e empresa que opera a rede | Evita alerta errado no próximo inverno. O ideal é deixar cada compacta ao lado da de referência por algumas semanas |
| Receber a API da SMAMUS | SMAMUS | Hoje só o índice é público. Com a concentração de cada hora, a previsão fica mais precisa |
| Aprovar os cuidados, os conselhos em linguagem simples, os limites das placas e o critério de calor com ar | Vigilância em Saúde | Dá respaldo para a orientação que vai para a população e para a rede |
| Testar a primeira página com moradores | CISC | Mostra se as frases e os desenhos são entendidos por quem não é da área |
| Enviar o logo do VIGIAR, se houver | CISC | Não achamos um logo oficial. O nome vai escrito, e há um lugar marcado no rodapé |
| Perguntar sobre a Unidade Móvel | SMAMUS | O MP2,5 dela subiu de 4 para 17 µg/m³ em fevereiro de 2026. Falta saber se foi conserto, calibração ou troca de lugar |
| Pedir os dados por hora da Fepam | Fepam | A estação do Menino Deus serve de referência para corrigir as compactas e mostra se o SO₂ alto é real. Hoje só há um boletim por dia |
| Pedir a contagem diária de atendimentos respiratórios | Vigilância em Saúde | Permite mostrar a saúde ao lado do ar e do calor e achar limites próprios de Porto Alegre. São só números por dia, sem nomes |
| Escolher onde medir fora das seis regiões | SMAMUS e Saúde | Na nota do painel, Sul, Centro Sul, Norte e Cristal vêm primeiro. Sul, Centro Sul e Cristal são vizinhas. A Unidade Móvel pode fazer campanhas nesses pontos |

## Leituras em verificação

O índice que o painel mostra deixa de fora as leituras que não merecem confiança. Quem decide é uma regra
automática, em `ar/regra.py`, refeita do zero a cada rodada com todas as leituras guardadas. A equipe manda
mais que ela.

**Entra na lista** a leitura que:

- **parou**, e repete o mesmo valor por muitas horas. Em zero, 24 horas nas partículas e no O₃ e 48 no NO₂.
  Em outro valor, 72 horas no MP2,5, 120 no MP10, 36 no O₃ e 48 no NO₂. O SO₂ e o CO não contam, porque em
  dia limpo eles ficam em zero de verdade.
- **é impossível**, com o MP2,5 acima do MP10 da mesma estação em 5 horas ou mais do dia. O MP10 já inclui o MP2,5.
- **discorda** por 7 dias seguidos. Cada dia é comparado com o boletim da Fepam, quando ele traz aquele
  poluente, e com a Unidade Móvel nos outros dias. Discordar é dar mais que o dobro, ou menos da metade, com
  mais de 20 pontos do índice de diferença no maior valor do dia.

As cinco compactas são do mesmo tipo e já erraram juntas. Quando duas discordam do mesmo lado, as cinco entram.

**Fica fora da conta** só a leitura parada, ou a alta demais que tenha prova contra ela. A prova é a Fepam, com
três boletins ou mais em 14 dias, ou o satélite no caso do SO₂, quando ele vê menos de um terço do que as
compactas fariam esperar na média de 7 dias. Sem prova a leitura conta, com o aviso "pode estar alto", para o
painel não esconder ar ruim. A baixa demais conta com o aviso "pode estar baixo", porque tirá-la só baixaria o número.

**Sai da lista** depois de 14 dias de acordo, ou quando a SMAMUS confirmar. A que parou sai na hora em que volta a
variar. A que discordar de novo dentro de um ano volta no mesmo dia, e fica fora da conta se já tinha ficado.

### O que a equipe pode mudar

Tudo fica em `dados/verificacao.json`, que pode ser editado direto no GitHub:

- **Os prazos e os limites**, na parte `"regra"`.
- **Pôr uma leitura na lista.** Copie um item e troque as estações, o poluente, a data e o motivo. Com
  `"efeito": "fora"` ela sai da conta. Com `"efeito": "aviso"` ela conta, e a página mostra o texto de `"rotulo"`
  ao lado. Ela sai pela mesma regra, ou no dia escrito em `"ate"`.
- **Confirmar uma leitura.** Quando a SMAMUS disser que ela está certa, crie um item como este. A regra não mexe
  mais nela a partir da data:

```json
{"estacoes": ["saocarlos"], "poluente": "so2", "efeito": "confirmada", "desde": "2026-12-22"}
```

A mudança aparece no painel em poucos minutos e refaz os últimos 35 dias. Para refazer o calendário do ano
inteiro, abra **Actions** e rode *Mapa anual e testes*, que também roda sozinho no dia 5 de cada mês.

O diário fica em `dados/verificacao_regra.csv`, com o que entrou, quando saiu e se foi a regra ou a equipe. Os dois
números de cada dia continuam em `dados/diario.csv`, na coluna `publicado` (com todas as leituras) e na coluna
`conferido` (o que o painel mostra).

Nomes usados nos arquivos: `amrigs`, `movel` (Unidade Móvel), `upa` (UPA Moacyr Scliar), `restinga`,
`rodoviaria`, `saocarlos`. Poluentes: `mp25`, `mp10`, `o3`, `no2`, `so2`, `co`.

## Fontes

| Informação | Fonte | Observação |
| --- | --- | --- |
| Estações de ar | API da Helper | Os números vêm com o rótulo de µg/m³, mas são o índice de cada poluente, igual ao que a SMAMUS publica (conferido hora a hora em 22/12/2026) |
| Horas que faltam | Consulta pública em qualidadedoarpoa.com | Só preenche buracos dos últimos seis dias, para a previsão não parar. Para desligar, crie a variável `COMPLETAR_COM_SMAMUS` com o valor `nao` em Settings, Secrets and variables, Actions, Variables |
| Boletim da Fepam | Estação do Menino Deus, em ww3.fepam.rs.gov.br | Um número por dia. Só a página do dia é lida, porque o site fecha a robôs os endereços dos dias antigos. O histórico cresce um dia por vez |
| Previsão do ar | CAMS global, do Copernicus, via Open-Meteo (CC BY 4.0) | Grade de cerca de 45 km. Uso não comercial |
| Vento e caminho do ar | ECMWF, via Open-Meteo (CC BY 4.0) | O caminho pede vento em 182 pontos, por isso é refeito a cada seis horas. Contornos do Natural Earth, em `docs/dados/america.json` |
| Vento do último ano | Arquivo histórico do Open-Meteo (CC BY 4.0) | Só para o teste mensal de vento e poluente |
| Calor, chuva, sol e rajadas | Painel de Sensação Térmica do CISC | Lido na hora em que a página abre |
| Fumaça, NO₂ e SO₂ | Sentinel-5P, do Copernicus, pelo acervo público na AWS (`meeo-s5p`) | Sem cadastro. O SO₂ não aparece na página, só serve de prova para a regra da verificação. Contém dados modificados do Copernicus Sentinel |
| Queimadas | Programa Queimadas, do INPE | Arquivo diário da América do Sul |
| MP2,5 de longo prazo | SatPM V6.GL.03, Universidade de Washington em St. Louis (CC BY 4.0) | Médias anuais desde 1998, células de cerca de 1 km |
| Moradores por região | Censo 2022, do IBGE | Soma de 2.744 setores, cada um na região onde fica o centro dele. O total bate com o oficial, 1.332.845 |
| Calor do chão | MODIS no satélite Aqua, da NASA (MYD11A2), pelo Planetary Computer | Média dos três últimos verões, no começo da tarde, pontos de 1 km. É a temperatura de ruas, telhados e plantas, e não a do ar |

Quando a API da SMAMUS sair, o lugar dela é o `ar/smamus.py`. Se ela trouxer a concentração de cada
hora, a conversão aproximada do índice para µg/m³ pode sair.

## Regras

- **Índice:** IQAr do Ministério do Meio Ambiente (orientação técnica de janeiro de 2025, Resolução Conama nº 506/2024).
- **Previsão:** regra da Agência Europeia do Ambiente. Cada estação corrige o CAMS na mesma hora do dia, com ao menos 3 dos 4 dias anteriores. Vale por 48 horas. No ozônio vale a razão entre as médias dos dias. A média das razões de cada dia, usada até 23/12/2026, dava alarme falso quando o CAMS previa ozônio perto de zero. A previsão das partículas parte da última leitura e volta à regra ao longo de um dia.
- **Margem da previsão:** faixa que cobriu oito de cada dez dias do último ano.
- **Dado mínimo:** 2/3 das horas na média de 24 horas e 3/4 na de 8 horas (guia técnico do MMA, 2026).
- **O que fazer:** Nota Técnica nº 103/2026 do Ministério da Saúde. A partir do nível 3, o conselho do Protocolo de Calor vem primeiro. A região e o público escolhidos ficam só no aparelho da pessoa.
- **Melhor horário:** das 6h às 22h, o pior fator decide a hora. Os limites estão na página, em Sobre os dados, e no `docs/app.js`, em `PERFIL` e `avaliaHora`.
- **Vento que espalha:** altura da camada em que o ar se mistura vezes o vento, na média do dia. Abaixo de 720 m²/s espalha pouco, a partir de 1.540 espalha bem. São os quintos do último ano.
- **Caminho do ar:** segue para trás, por três dias, o vento a 850 hPa em uma grade de 3 graus. Mostra o lado de onde o ar veio. O lugar pode errar em centenas de quilômetros.
- **Prioridade das regiões:** cada medida vira a posição da região entre as 17. Para agir, a média de MP2,5 do satélite, calor do chão e número de crianças de até 4 anos e pessoas de 60 ou mais. Para a próxima estação, a média entre essa nota e a distância da estação mais próxima. Os pesos são uma sugestão, a equipe define.
- **Regiões sem estação:** média das estações com leitura.
- **Sinal de fumaça:** índice de aerossol (340 e 380 nm) do Sentinel-5P, média na caixa de 29,6° a 30,5° S e 50,7° a 51,7° O. Nos dias com duas passagens vale a menor, porque na borda da faixa o índice sobe cerca de 2 pontos sem fumaça. Abaixo de 1, sem sinal. De 1 a 2, fraco. A partir de 2, claro. Em 2024 o pico foi 4,8, em 11/09. Em 120 dias de agosto a dezembro de 2026 nenhum dia passou de 2.
- **Fumaça prevista:** partículas em toda a coluna de ar pelo CAMS (profundidade óptica), na média do dia. O painel avisa a partir de 0,5.
- **Queimadas:** cada quadrado de 5 km com fogo conta uma vez por dia. Um ponto que aparece em 5 ou mais dias do mês é tratado como indústria e sai da conta perto de Porto Alegre.
- **Calor e ar juntos:** calor nível 3 ou mais e ar fora da faixa Boa. É uma sugestão, a equipe define.

## O que os testes mostraram

O `atualizar_mapa_anual.py` refaz estes testes todo mês e grava em `docs/dados/validacao.json`. Estes
são os números do ano até 22/12/2026.

| Pergunta | Resultado |
| --- | --- |
| A média das outras estações acerta uma região sem estação? | Erra 7,1 pontos do índice e acerta a faixa em 92% das horas. Quando o ar piora em um lugar só, percebe em 12% das horas |
| O mapa de satélite melhora essa conta? | Não. No MP2,5 a média simples erra 1,17 µg/m³ e a corrigida pelo satélite erra 1,21. Dar mais peso à estação mais perto erra 1,12, quase o mesmo |
| A correção da previsão funciona? | Sim. No dia seguinte, o erro do ozônio cai de 28,2 para 7,5 µg/m³ e o do MP2,5 cai de 4,7 para 2,8 |
| O maior índice do dia sai certo? | O de hoje erra 2,1 pontos e acerta a faixa em 92% dos dias. O de amanhã erra 5,7 pontos e acerta em 79% |
| O ar piora quando o vento espalha pouco? | Sim. Desde 24/02/2026, a Unidade Móvel passou de 40 no índice em 98% dos dias do quinto mais parado e em 40% dos dias do quinto mais ventilado |
| Algum poluente sobe com vento de um lado? | O SO₂, com vento noroeste, fica 42% acima do normal (15 dias). Nos outros nenhum lado se destaca |
| O aviso de fumaça prevista dispara à toa? | Não. No último ano nenhum dia chegou a 0,5 (o maior foi 0,42). Entre 15/08 e 30/09/2024 foram 28 dias de 47 |
| Satélite e estações compactas concordam no MP2,5? | Não. O satélite dá 12,4 µg/m³ (média de 2022 a 2024) e as compactas mediram 5,7 no último ano. A Unidade Móvel mediu 15,4. Vale confirmar com a comparação lado a lado |
| A regra da verificação acerta sozinha? | Sim. Com todas as leituras, o ano até 23/12/2026 teria 169 dias com ar Ruim ou pior. Com a regra, sem nenhuma marca da equipe, são 5, os mesmos da lista feita à mão, e só um dia muda de faixa. Refeita dia a dia, sem ver o futuro, deixaria 11, porque levou três semanas para ter prova contra o SO₂ das compactas. Em O₃, NO₂, CO e MP10 só marcou sensor parado |
| O satélite serve de prova para o SO₂? | Sim, para a cidade toda. Em 191 dias em que as compactas fariam esperar mais de 0,6 unidade Dobson, ele viu 0,11 em média, e o esperado era 1,35. Não enxerga um pico ao lado de uma estação só |
| Nosso número combina com o da Fepam? | Em 22/12/2026 a Fepam deu 47, a Unidade Móvel 38 e as compactas de 13 a 22. A comparação começou nesse dia e fica em `dados/fepam.csv` |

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
