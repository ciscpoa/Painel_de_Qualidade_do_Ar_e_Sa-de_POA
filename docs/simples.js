"use strict";
/* Primeira página, para toda a população.
   Usa as mesmas contas de app.js e só muda a forma de mostrar. Este arquivo carrega antes de app.js e só declara
   dados e funções. Quem chama é app.js, em desenha(), preparaCampos() e nos botões do fim. */

/* ---------- Desenhos ----------
   Pictogramas próprios, no estilo de placa de rua. Quadro de 64 por 64. "p" é traço, "c" é círculo cheio [x, y, raio]. */
const ICO = {
  todos: { p: ["M20 50V44a12 12 0 0 1 24 0V50", "M5 46V42a9 9 0 0 1 9-9", "M59 46V42a9 9 0 0 0-9-9"], c: [[32, 20, 7], [14, 23, 5], [50, 23, 5]] },
  idade: { p: ["M17 38V49L12 59M17 49L22 59M10 42H24", "M42 23C36 28 37 34 39 40L36 59M39 40L45 48V59M41 27L52 36M52 34V59"], c: [[17, 29, 5.5], [44, 13, 6]] },
  pulmao: { p: ["M32 7V25M32 25L23 32M32 25L41 32", "M25 17C15 18 7 33 7 47C7 56 14 57 20 53C25 50 25 47 25 41V17", "M39 17C49 18 57 33 57 47C57 56 50 57 44 53C39 50 39 47 39 41V17"] },
  capacete: { p: ["M11 41V38a21 21 0 0 1 42 0V41", "M5 47H59", "M25 19V32M39 19V32"] },
  corre: { p: ["M39 21L31 36L42 41L39 54", "M31 36L25 47L12 48", "M39 21L47 30L55 26", "M39 21L28 20L21 29"], c: [[44, 10, 6]] },
  escola: { p: ["M8 57V32L32 18L56 32V57Z", "M26 57V43H38V57", "M32 18V6L43 9.500L32 13"] },
  anda: { p: ["M34 22L31 39L39 47L41 59", "M31 39L27 49L19 58", "M34 22L43 31L49 31", "M34 22L25 29L22 38"], c: [[36, 10, 6]] },
  balanco: { p: ["M9 58L18 9H46L55 58", "M26 9V40M38 9V40M23 40H41"] },
  peso: { p: ["M15 22V42M49 22V42M7 27V37M57 27V37M15 32H49"] },
  janela: { p: ["M11 8H53V51H11Z", "M32 8V51M11 29H53", "M6 57H58"] },
  mascara: { p: ["M15 24Q32 13 49 24V38Q48 50 32 54Q16 50 15 38Z", "M23 31H41M23 39H41", "M15 26C5 26 5 41 15 41M49 26C59 26 59 41 49 41"] },
  sol: { p: ["M32 5V11M32 53V59M5 32H11M53 32H59M13 13L17 17M47 47L51 51M51 13L47 17M17 47L13 51"], c: [[32, 32, 11]] },
  calor: { p: ["M25 37V13a7 7 0 0 1 14 0V37a12.500 12.500 0 1 1-14 0Z", "M32 23V44"], c: [[32, 47, 6]] },
  chuva: { p: ["M19 38a11 11 0 0 1 1-22a15 15 0 0 1 28 4a9 9 0 0 1-2 18Z", "M22 47L19 54M33 47L30 54M44 47L41 54"] },
  temporal: { p: ["M19 35a11 11 0 0 1 1-22a15 15 0 0 1 28 4a9 9 0 0 1-2 18Z", "M34 38L26 49H37L29 60"] },
  vento: { p: ["M6 24H38a7 7 0 1 0-7-7", "M6 34H50a7 7 0 1 1-7 7", "M6 44H28a6 6 0 1 1-6 6"] },
  ar: { p: ["M19 36a11 11 0 0 1 1-22a15 15 0 0 1 28 4a9 9 0 0 1-2 18Z"], c: [[18, 49, 3], [31, 46, 3], [43, 51, 3], [30, 57, 3]] },
  frio: { p: ["M32 6V58M10 19L54 45M54 19L10 45", "M25 11L32 17L39 11M25 53L32 47L39 53"] },
  tosse: { p: ["M36 41C34 50 28 52 24 52V58M9 58V45C4 38 5 12 24 10C36 9 39 18 38 25L42 32L37 34", "M47 33H58M46 41L56 46M46 25L56 20"], c: [[28, 24, 3]] },
  olho: { p: ["M5 30Q32 6 59 30Q32 54 5 30Z", "M20 52L18 59M32 55V61M44 52L46 59"], c: [[32, 30, 7.500]] },
  cabeca: { p: ["M32 21a18 18 0 1 0 .1 0Z", "M23 39H28M36 39H41M26 49Q32 45 38 49", "M32 4V12M14 9L19 16M50 9L45 16"] },
  coracao: { p: ["M32 56C14 43 7 33 7 23a12.500 12.500 0 0 1 25-3a12.500 12.500 0 0 1 25 3C57 33 50 43 32 56Z", "M15 32H24L28 25L35 41L39 32H49"] },
  onibus: { p: ["M7 47V17a6 6 0 0 1 6-6H51a6 6 0 0 1 6 6V47Z", "M7 31H57M24 11V31M41 11V31", "M14 40H19M45 40H50"], c: [[19, 52, 5.500], [45, 52, 5.500]] },
  fabrica: { p: ["M8 57V33L22 41V33L36 41V20H47V57Z", "M4 57H60", "M41 13C41 6 49 10 50 4", "M17 49H22M29 49H34"] },
  fogo: { p: ["M33 5C37 18 51 24 51 40a19 19 0 0 1-38 0C13 31 19 27 21 18C26 22 28 25 28 30C34 24 35 14 33 5Z", "M32 58C25 54 25 46 32 40C39 46 39 54 32 58"] },
  cigarro: { p: ["M5 42H43V52H5Z", "M17 42V52", "M50 42V52M57 42V52", "M53 33C53 24 44 26 44 18C44 13 48 12 48 7"] },
  estacao: { p: ["M32 58V31M22 58H42", "M21 14H43V31H21Z", "M13 13Q8 22 13 32M51 13Q56 22 51 32", "M28 22H36"] },
  confere: { p: ["M27 8a19 19 0 1 0 .1 0Z", "M41 41L57 57", "M18 27L25 34L37 20"] },
  preve: { p: ["M9 14H55V56H9Z", "M9 26H55M21 7V18M43 7V18", "M17 47L27 38L35 43L47 33"] },
  aprox: { p: ["M32 6a26 26 0 1 0 .1 0Z", "M19 27Q25.500 20 32 27T45 27M19 40Q25.500 33 32 40T45 40"] },
  pino: { p: ["M32 59C19 43 13 34 13 25a19 19 0 0 1 38 0C51 34 45 43 32 59Z"], c: [[32, 25, 6.500]] },
  som: { p: ["M8 24H18L33 11V53L18 40H8Z", "M42 23Q48 32 42 41M50 14Q62 32 50 50"] },
  fone: { p: ["M17 7H26L31 21L23 27C26 34 31 39 38 42L44 34L57 39V47C57 53 53 57 47 57C25 55 9 39 7 17C7 11 11 7 17 7Z"] },
  unidade: { p: ["M9 57V24L32 8L55 24V57Z", "M32 27V45M23 36H41"] },
  manda: { p: ["M6 31L58 7L43 57L30 38Z", "M30 38L58 7"] },
  copia: { p: ["M20 20H54V56H20Z", "M44 20V8H10V44H20"] },
  seta: { p: ["M10 32H53M36 15L53 32L36 49"] },
  sobe: { p: ["M14 46L46 18M24 17H47V40"] },
  desce: { p: ["M14 18L46 46M24 47H47V24"] },
  igual: { p: ["M10 32H53M40 19L53 32L40 45"] },
  ok: { p: ["M10 34L25 49L54 17"], w: 8 },
  cuidado: { p: ["M32 11V37"], c: [[32, 51, 5]], w: 8.500 },
  nao: { p: ["M15 15L49 49M49 15L15 49"], w: 8 },
  relogio: { p: ["M32 6a26 26 0 1 0 .1 0Z", "M32 17V33L43 39"] }
};
function ico(nome, classe) {
  const d = ICO[nome], s = sv("svg", { viewBox: "0 0 64 64", class: "ico" + (classe ? " " + classe : ""), "aria-hidden": "true" }); if (!d) return s;
  s.append(sv("path", { d: d.p.join(""), "stroke-width": d.w || 4.6 }), ...(d.c || []).map(([x, y, r]) => sv("circle", { cx: x, cy: y, r }))); return s;
}
/* Um rosto por faixa. A cor vem da faixa e a boca diz o mesmo sem depender da cor. Na pior faixa ele usa máscara. */
const BOCA = { 0: "M33 67H67", 1: "M27 57Q50 86 73 57", 2: "M31 67H69", 3: "M30 73Q50 55 70 73", 4: "M29 76Q50 52 71 76" };
function rosto(n, classe) {
  const s = sv("svg", { viewBox: "0 0 100 100", class: "rosto f" + n + (classe ? " " + classe : ""), "aria-hidden": "true" });
  s.append(sv("circle", { cx: 50, cy: 50, r: 47, class: "r-cara" }), sv("ellipse", { cx: 34, cy: 40, rx: 5.6, ry: 7.4, class: "r-olho" }), sv("ellipse", { cx: 66, cy: 40, rx: 5.6, ry: 7.4, class: "r-olho" }));
  if (n >= 4) s.append(sv("path", { d: "M22 29L39 22M78 29L61 22", class: "r-traco" }));
  if (n === 5) s.append(sv("path", { d: "M25 58Q50 47 75 58V72Q73 86 50 91Q27 86 25 72Z", class: "r-mascara" }), sv("path", { d: "M25 60L5 51M75 60L95 51M36 67H64M36 76H64", class: "r-traco fino" }));
  else s.append(sv("path", { d: BOCA[n], class: "r-traco" })); return s;
}

/* O céu de Porto Alegre no alto da página, com os morros, a Usina do Gasômetro, a ponte e o Guaíba.
   A névoa cresce com a faixa do índice. É um desenho do índice, não uma foto do céu, e o texto da página avisa isso. */
function cena() {
  const predios = (l, y) => l.map(([x, w, h]) => `<rect x="${x}" y="${y - h}" width="${w}" height="${h + 2}"/>`).join(""), janelas = l => l.map(([x, w, h]) => { let s = ""; for (let i = x + 5; i < x + w - 5; i += 8) for (let j = 200 - h + 8; j < 190; j += 13) s += `<rect x="${i}" y="${j}" width="3.6" height="6"/>`; return s; }).join("");
  const fundo = [[452, 20, 44], [476, 24, 62], [540, 18, 74], [604, 22, 82], [650, 20, 56], [838, 22, 66], [882, 18, 84], [934, 24, 72], [990, 20, 52], [1040, 22, 60]], frente = [[462, 26, 34], [492, 18, 58], [514, 28, 42], [560, 20, 66], [584, 26, 48], [626, 20, 70], [668, 22, 40], [828, 26, 38], [858, 20, 62], [900, 26, 50], [952, 18, 64], [974, 28, 40], [1010, 20, 54]];
  const arvores = [[24, 9], [50, 7], [402, 8], [420, 10], [440, 8], [694, 6], [822, 7], [1052, 9], [1072, 12], [1094, 8], [1118, 11], [1146, 9], [1172, 12], [1206, 8], [1232, 11], [1262, 9], [1290, 12], [1322, 9], [1352, 11], [1384, 8], [1412, 12]].map(([x, r]) => `<circle cx="${x}" cy="${201 - r * .8}" r="${r}"/>`).join("");
  const brilho = [[70, 216, 60], [210, 232, 90], [380, 219, 44], [520, 240, 100], [640, 222, 54], [768, 236, 84], [900, 218, 60], [1010, 244, 110], [1240, 222, 70], [1340, 240, 60]].map(([x, y, w]) => `<path d="M${x} ${y}h${w}"/>`).join("");
  const s = sv("svg", { viewBox: "0 0 1440 260", preserveAspectRatio: "xMidYMax slice", focusable: "false" });
  s.innerHTML = `<defs><linearGradient id="nev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--nevoa)" stop-opacity="0"/><stop offset=".45" stop-color="var(--nevoa)" stop-opacity=".85"/><stop offset="1" stop-color="var(--nevoa)"/></linearGradient></defs>
  <path class="morro longe" d="M0 202V146C90 118 180 116 270 137C360 158 430 94 548 82C650 72 706 111 800 118C892 125 950 76 1060 69C1172 62 1236 109 1326 117C1386 122 1422 115 1440 111V202Z"/>
  <rect class="nev n1" x="0" y="40" width="1440" height="162"/>
  <path class="morro perto" d="M0 202V170C120 148 214 159 326 167C436 175 506 139 616 141C726 143 806 171 908 167C1008 163 1098 131 1210 139C1310 146 1378 163 1440 159V202Z"/>
  <rect class="nev n2" x="0" y="50" width="1440" height="152"/>
  <g class="predio dois">${predios(fundo, 200)}</g>
  <g class="predio">${predios(frente, 200)}</g><g class="luz">${janelas(frente)}</g>
  <g class="usina"><path d="M803 202L805.500 50H814.500L817 202Z"/><path d="M704 202V160H716V152H782V160H796V202Z"/></g>
  <path class="faixa" d="M804.900 62H815.100V69H804.800ZM804.600 78H815.400V85H804.500Z"/>
  <g class="arco">${[714, 731, 748, 765, 780].map(x => `<path d="M${x} 196V179a5.500 5.500 0 0 1 11 0V196Z" transform="translate(-4 0)"/>`).join("")}</g>
  <g class="ponte"><path d="M0 184H190V190H0ZM292 184H452V190H292ZM190 158H292V164H190Z"/><path d="M180 202V118H189V202ZM199 202V118H208V202ZM274 202V118H283V202ZM293 202V118H302V202ZM180 124H208V130H180ZM274 124H302V130H274Z"/><path d="M40 190H48V202H40ZM90 190H98V202H90ZM140 190H148V202H140ZM342 190H350V202H342ZM392 190H400V202H392Z"/></g>
  <g class="mato">${arvores}</g>
  <rect class="nev n3" x="0" y="96" width="1440" height="106"/>
  <rect class="agua" x="0" y="200" width="1440" height="62"/><g class="brilho">${brilho}</g>
  <g class="barco"><path class="vela" d="M1130 214V166L1158 214ZM1126 214V178L1106 214Z"/><path class="casco" d="M1100 218H1164L1154 230H1110Z"/></g>`;
  return s;
}

/* ---------- Bairros ----------
   Bairro para região do Orçamento Participativo, pela lista da Prefeitura (prefeitura.poa.br/smgov/orcamento-participativo).
   Os números são os mesmos do mapa. */
const BAIRROS = {
  1: "Anchieta|Navegantes|Farrapos|Humaitá|São Geraldo",
  2: "Boa Vista|Cristo Redentor|Higienópolis|Jardim Europa|Jardim Floresta|Jardim Lindóia|Jardim São Pedro|Passo D'Areia|Santa Maria Goretti|São João|São Sebastião|Vila Ipiranga",
  3: "Bom Jesus|Chácara das Pedras|Jardim Carvalho|Jardim do Salso|Jardim Sabará|Morro Santana|Três Figueiras|Vila Jardim",
  4: "Agronomia|Lomba do Pinheiro", 5: "Sarandi|Santa Rosa de Lima", 6: "Mário Quintana",
  7: "Coronel Aparício Borges|Partenon|Santo Antônio|São José|Vila João Pessoa", 8: "Pitinga|Restinga", 9: "Belém Velho|Cascata|Glória", 10: "Medianeira|Santa Tereza", 11: "Cristal",
  12: "Camaquã|Campo Novo|Cavalhada|Nonoai|Teresópolis|Vila Nova", 13: "Belém Novo|Boa Vista do Sul|Chapéu do Sol|Extrema|Lageado|Lami|Ponta Grossa|São Caetano",
  14: "Costa e Silva|Jardim Itu|Jardim Leopoldina|Parque Santa Fé|Passo das Pedras|Rubem Berta",
  15: "Aberta dos Morros|Espírito Santo|Guarujá|Hípica|Ipanema|Jardim Isabel|Pedra Redonda|Serraria|Sétimo Céu|Tristeza|Vila Assunção|Vila Conceição",
  16: "Auxiliadora|Azenha|Bela Vista|Bom Fim|Centro Histórico|Cidade Baixa|Farroupilha|Floresta|Independência|Jardim Botânico|Menino Deus|Moinhos de Vento|Mont'Serrat|Petrópolis|Praia de Belas|Rio Branco|Santa Cecília|Santana",
  17: "Arquipélago (ilhas)" };
const listaBairros = () => Object.entries(BAIRROS).flatMap(([n, t]) => t.split("|").map(nome => ({ nome, n: +n }))).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
const regiaoDoBairro = nome => (listaBairros().find(b => b.nome === nome) || { n: null }).n;

/* ---------- O ar em uma frase ---------- */
const COMO = { 1: "bom", 2: "moderado", 3: "ruim", 4: "muito ruim", 5: "péssimo" };
/* Efeito de cada faixa. Resumo do Quadro 2 da orientação técnica do MMA (jan/2025), que a NT 103/2026 repete. */
const EFEITO = {
  1: "Ele não traz risco para a maioria das pessoas.",
  2: "A maioria não sente nada. Crianças, idosos e quem tem doença do pulmão ou do coração podem ter tosse e cansaço.",
  3: "Qualquer pessoa pode ter tosse, cansaço e ardor nos olhos, no nariz e na garganta.",
  4: "Qualquer pessoa pode piorar e sentir falta de ar.",
  5: "Há risco sério para todos, do pulmão ao coração." };
/* Na cidade toda vale a estação com o ar pior. No bairro vale a estação da região ou, sem ela, a média das outras. */
function situacao() {
  const l = porConf(); if (!l.length) return { n: 0 };
  if (lugar == null) {
    const top = l[0], c = categoria(top.conf), iguais = l.filter(e => categoria(e.conf).n === c.n).length, tudo = iguais === l.length;
    return { n: c.n, i: top.conf, est: top, medido: true, frase: `O ar está ${COMO[c.n]} em${tudo ? "" : " parte de"} Porto Alegre`,
      fonte: tudo && c.n === 1 ? `É o número mais alto da cidade, medido ${em(top)}.` : `O pior número é o ${em(top).replace(/^(no|na) /, m => m === "no " ? "do " : "da ")}, no bairro ${top.bairro}.` };
  }
  const e = estDaRegiao(lugar), i = e ? e.conf : estimado(); if (i == null) return { n: 0 };
  const c = categoria(i), onde = bairro ? `no bairro ${bairro.replace(/ \(.*/, "")}` : `na região ${(MAPA.regioes.find(r => r.n === lugar) || {}).nome}`;
  return { n: c.n, i, est: e, medido: !!e, frase: `O ar ${e ? "está" : "deve estar"} ${COMO[c.n]} ${onde}`,
    fonte: e ? `Medido ${em(e)}, na sua região.` : `É uma estimativa, pela média das estações. A mais perto fica a cerca de ${nf(distDe(lugar), 0)} km.` };
}
/* O ar deve mudar para uma faixa pior ainda hoje? */
function pioraHoje(s) {
  const r = maior(Array.from({ length: Math.max(0, 23 - +AGORA.slice(11, 13)) }, (_, k) => arNoLugar(lugar, somaHoras(AGORA, k + 1)))); return s.n && r != null && categoria(r).n > s.n ? categoria(r).n : 0;
}
let bairro = null, letra = 0;

function montaCeu() {
  const s = situacao(), cx = $("#inicio"), noite = false; cx.className = "ceu f" + s.n + (noite ? " noite" : "");
  if (!$("#ceu-arte").firstChild) $("#ceu-arte").append(cena());
  $("#ceu-rosto").replaceChildren(rosto(s.n)); $("#sel-bairro").value = bairro || "";
  const velha = ULTIMA && horasEntre(ULTIMA, AGORA) > HORAS_VELHA;
  $("#ceu-quando").textContent = !s.n ? "Agora" : ULTIMA ? (ULTIMA.slice(0, 10) === hojeISO() ? `Hoje, ${as(ULTIMA)}` : `${maius(quandoDia(ULTIMA))}, ${as(ULTIMA)}`) : "";
  $("#ceu-frase").textContent = s.n ? s.frase : "Sem medição do ar agora";
  $("#ceu-apoio").textContent = s.n ? EFEITO[s.n] : ULTIMA ? `As estações não mandam dados desde ${horaMin(ULTIMA)} de ${ddmm(ULTIMA)}. ${velha ? "Esta página volta sozinha quando elas voltarem." : ""}` : "As estações não mandaram dados.";
  const avisos = [], p = pioraHoje(s), u = ultimaFumaca(), q = calorHoje();
  if (q && q.nivel >= 3) avisos.push(["calor", `Calor forte hoje, com sensação de até ${nf(q.sensacao.max)} °C. Cuide disso primeiro.`]);
  if (p) avisos.push(["ar", `O ar pode ficar ${COMO[p]} até a noite.`]);
  if (u && nivelFumaca(u.v) && horasEntre(u.d + "T00:00", hojeISO() + "T00:00") <= 48) avisos.push(["fogo", `O satélite viu fumaça ou poeira sobre a cidade ${quandoDia(u.d)}.`]);
  $("#ceu-avisos").replaceChildren(...avisos.map(([i, t]) => el("li", {}, ico(i), el("span", {}, t)))); $("#ceu-avisos").hidden = !avisos.length;
  montaEscala(s);
}
/* A escala com as cinco faixas em palavras. O número sempre vem com uma frase dizendo o que é. */
function montaEscala(s) {
  const c = s.n ? CAT[s.n - 1] : null;
  $("#escala").replaceChildren(el("div", { class: "esc-faixas" }, CAT.map(k => el("span", { class: "f" + k.n + (c && k.n === c.n ? " aqui" : "") }, el("i"), el("b", {}, maius(COMO[k.n])))), c && el("span", { class: "esc-pino f" + c.n, style: `left:${posicao(s.i, 5)}%` }, String(s.i))));
  $("#escala-texto").replaceChildren(...(c ? [el("strong", {}, `Índice do ar, ${s.i}.`), ` Quanto menor, melhor. ${s.n === 1 ? "Até 40 o ar é bom." : s.n === 5 ? "Acima de 200 o ar é péssimo." : `De ${c.de} a ${c.ate} o ar é ${COMO[s.n]}.`} ${s.fonte}`, talvezAlto(s.est || {}) ? " Este número está sendo conferido e pode estar alto." : ""] : ["O índice vai de 0 a 400. Quanto menor, melhor."]));
}

/* ---------- O que fazer agora ---------- */
const QUEM = {
  todas: ["todos", "Todas as pessoas"], idade: ["idade", "Criança, idoso ou gestante"], doenca: ["pulmao", "Asma, pulmão ou coração"],
  trabalho: ["capacete", "Trabalho na rua"], exercicio: ["corre", "Exercício"], escola: ["escola", "Escola e creche"] };
/* As duas primeiras placas mudam com o público. O terceiro valor diz quando cada uma pede cuidado e quando manda evitar. s é a
   sensação térmica, ar é a faixa do índice. No ar segue a NT 103/2026: na faixa Ruim a população geral faz exercício mais leve e os
   grupos sensíveis adiam, e a partir da Muito ruim todos evitam. */
const GERAL = { s: [32, 38], ar: [3, 4] }, LEVE = { s: [28, 34], ar: [2, 4] }, PESADO = { s: [28, 34], ar: [2, 3] };
const RUA = {
  todas: [["anda", "Passear na rua", GERAL], ["corre", "Fazer exercício na rua", LEVE]], idade: [["anda", "Passear na rua", LEVE], ["corre", "Correr e brincar na rua", PESADO]],
  doenca: [["anda", "Passear na rua", LEVE], ["corre", "Fazer exercício na rua", PESADO]], trabalho: [["capacete", "Trabalhar na rua", LEVE], ["peso", "Fazer esforço pesado", PESADO]],
  exercicio: [["anda", "Caminhar leve", { s: [32, 38], ar: [2, 4] }], ["corre", "Treinar forte", PESADO]], escola: [["balanco", "Recreio no pátio", LEVE], ["corre", "Educação física na rua", PESADO]] };
const SELO = [["ok", "Pode", 1], ["cuidado", "Com cuidado", 2], ["nao", "Evite", 4]];
/* A conta é a do melhor horário, para a hora de agora. Sem previsão do tempo, decide só o ar. */
function naRua(P) {
  const r = avaliaHora(AGORA, P); if (r) return r;
  const s = situacao(); return s.n ? { n: s.n >= P.ar[1] ? 2 : s.n >= P.ar[0] ? 1 : 0, por: s.n >= P.ar[0] ? ["ar"] : [], soAr: true } : null;
}
/* Janela e máscara seguem só o ar. NT 103/2026 e infográfico do VIGIAR, do Ministério da Saúde. */
const JANELA = { 1: ["ok", "Pode abrir", 1, "o ar de fora está bom"], 2: ["ok", "Pode abrir", 1, "longe de rua movimentada"], 3: ["cuidado", "Feche nas horas piores", 2, "e areje quando melhorar"], 4: ["nao", "Deixe fechadas", 4, "sem deixar a casa abafada"], 5: ["nao", "Deixe fechadas", 4, "sem deixar a casa abafada"] };
const MASCARA = { 1: ["ok", "Não precisa", 1, "com o ar de agora"], 2: ["ok", "Não precisa", 1, "com o ar de agora"], 3: ["cuidado", "Não resolve", 2, "melhor ficar menos na rua"], 4: ["cuidado", "PFF2 ou N95", 4, "se precisar sair"], 5: ["cuidado", "PFF2 ou N95", 4, "se precisar sair"] };
function placas() {
  const s = situacao(), l = RUA[perfil].map(([i, t, q]) => { const r = naRua(q); return r && { i, t, selo: SELO[r.n], pe: (r.por.length ? "por causa " + junta([...new Set(r.por)].map(f => FATOR[f][1])) : r.soAr ? "olhando só o ar" : "nada atrapalha agora") + (r.soAr ? ". Falta o dado do calor" : ""), r }; }).filter(Boolean);
  /* Com calor forte e ar aceitável, a janela segue o conselho da OMS para manter a casa fresca. */
  const q = calorHoje(), J = q && q.nivel >= 3 && s.n < 3 ? ["cuidado", "Abra quando esfriar", 2, "feche e faça sombra nas horas quentes"] : JANELA[s.n];
  if (s.n) l.push({ i: "janela", t: "Janelas de casa", selo: J, pe: J[3] }, { i: "mascara", t: "Máscara", selo: MASCARA[s.n], pe: MASCARA[s.n][3] });
  return l;
}
/* Os conselhos da NT 103/2026 em palavras do dia a dia, por público e por faixa. A versão completa está em "Orientação por faixa".
   O sinal ~ marca o conselho para quem vai para a rua e sai quando a placa já manda evitar a rua. O sinal ^ marca o conselho sobre
   exercício e sai também quando o melhor é esperar a hora boa do dia.
   A equipe da DVS precisa aprovar estes textos antes de o painel ser divulgado. */
const FALA = {
  todas: { 2: ["Prefira ruas e horários com menos carros.", "Se tiver tosse ou cansaço, diminua o ritmo."], 3: ["^Faça exercício mais leve, por menos tempo e com pausas.", "Fique longe de trânsito e de fumaça."], 4: ["Fique em lugar fechado o quanto puder.", "Se precisar sair, use máscara PFF2 ou N95 bem ajustada."], 5: ["Saia só se não tiver outro jeito, e por pouco tempo.", "Na rua, use máscara PFF2 ou N95 bem ajustada."] },
  idade: { 2: ["~Na rua, prefira atividade curta e leve, com pausas.", "Se usa remédio, deixe à mão."], 3: ["Deixe o exercício e a brincadeira de correr para outro dia, ou faça em lugar fechado.", "Fique longe de trânsito e de fumaça."], 4: ["Não faça atividade na rua, nem brincadeira.", "Se o ar de casa estiver ruim, peça ajuda para ir a outro lugar."], 5: ["Fique em lugar com ar melhor e não saia para a rua.", "Quem depende de cuidado deve chamar a família ou a equipe de saúde."] },
  doenca: { 1: ["Siga o seu tratamento. Sentiu algo diferente? Procure a unidade de saúde, mesmo com o ar bom."], 2: ["~Na rua, prefira atividade curta e leve, com pausas.", "Deixe os remédios à mão e siga o tratamento."], 3: ["Deixe o exercício para outro dia, ou faça em lugar fechado.", "Fique longe de trânsito e de fumaça."], 4: ["Não faça atividade na rua.", "Siga o tratamento. Se o ar de casa estiver ruim, peça ajuda para ir a outro lugar."], 5: ["Fique em lugar com ar melhor e não saia para a rua.", "Quem depende de cuidado deve chamar a família ou a equipe de saúde."] },
  trabalho: { 1: ["Trabalhe com água por perto e faça pausas."], 2: ["Faça as pausas longe do trânsito e da fumaça.", "Se tiver tosse ou cansaço, diminua o esforço."], 3: ["Fique menos tempo exposto e descanse em lugar protegido.", "A máscara não substitui ficar menos tempo na rua."], 4: ["Mude a tarefa ou o horário e descanse em lugar protegido.", "Se a tarefa não puder esperar, use máscara PFF2 ou N95."], 5: ["Adie ou pare o trabalho na rua.", "Se não der para adiar, fique pouco tempo e use máscara PFF2 ou N95."] },
  exercicio: { 2: ["^Escolha horário e lugar com menos carros.", "Se tiver tosse ou cansaço, diminua o ritmo."], 3: ["^Treine mais leve, por menos tempo e com pausas.", "Não force, nem de máscara."], 4: ["Troque o treino na rua por um lugar fechado."], 5: ["Não faça exercício na rua."] },
  escola: { 2: ["~No pátio, faça atividades mais curtas e leves, com pausas."], 3: ["Deixe jogos e competições para outro dia.", "~No pátio, só atividades calmas e curtas."], 4: ["Leve as atividades para dentro ou deixe para outro dia."], 5: ["Cancele o que for ao ar livre.", "Combine com a gestão se haverá aula presencial."] } };
const ESPERA = { trabalho: "Deixe o esforço pesado", exercicio: "Deixe o treino", escola: "Deixe a educação física", idade: "Deixe a brincadeira e o exercício" };
/* Até três conselhos. Primeiro o que está pedindo cuidado agora, depois o do ar para o público escolhido. */
function conselhos() {
  const s = situacao(), l = [], P = PERFIL[perfil], q = calorHoje(), pl = placas().filter(x => x.r), r = pl[0] ? pl[0].r : {}, por = new Set(pl.flatMap(x => x.r.por)), forte = !!q && q.nivel >= 3;
  /* O exercício está para evitar, mas não por causa do ar? Então o conselho é esperar a melhor hora, se houver uma. */
  const espera = !!pl[1] && pl[1].r.n === 2 && !pl[1].r.por.includes("ar"), fica = r.n === 2, hoje = respostaHoras().find(h => h.n === 0), temHora = !!hoje && !/nenhum/.test(hoje.forte);
  const doAr = (FALA[perfil][s.n] || []).filter(t => !(t[0] === "~" && fica) && !(t[0] === "^" && (fica || espera))).map(t => t.replace(/^[~^]/, ""));
  if (forte) l.push(...[...(q.publico || [])].sort((x, y) => P.calor ? P.calor.test(y) - P.calor.test(x) : 0).slice(0, s.n >= 3 ? 2 : 3).map(t => ["calor", t]));
  if (s.n >= 3) l.push(...doAr.map(t => ["ar", t]));
  if (espera && !forte) l.push(["relogio", `${ESPERA[perfil] || "Deixe o exercício"} para ${temHora ? `a melhor hora do dia, logo abaixo${s.n === 3 ? ", e faça mais leve" : ""}` : "outro dia"}.`]);
  if (por.has("temporal")) l.push(["temporal", "Vem temporal. Espere passar em lugar fechado."]); else if (por.has("chuva") || por.has("toró")) l.push(["chuva", "Tem chuva nesta hora. Leve guarda-chuva."]);
  if (por.has("ventania") || por.has("vento")) l.push(["vento", "Vento forte. Fique longe de árvores e placas."]);
  if (por.has("sol")) l.push(["sol", r.uv >= 8 ? "Sol muito forte. Evite ficar nele e use sombra, chapéu e protetor." : "Sol forte. Procure a sombra e use chapéu e protetor."]);
  if (por.has("calor") && !forte) l.push(["calor", "Beba água mesmo sem sede e descanse na sombra."]);
  if (s.n === 2) l.unshift(...doAr.slice(0, 1).map(t => ["ar", t])), l.push(...doAr.slice(1).map(t => ["ar", t]));
  if (s.n === 1) l.push(...(doAr.length ? doAr : ["Prefira ruas com menos carros. O ar perto do trânsito é pior."]).map(t => [perfil === "doenca" ? "pulmao" : "ar", t]));
  return l.slice(0, forte && s.n >= 3 ? 4 : 3);
}
function montaFazer() {
  $$("#quem button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.quem === perfil)));
  const l = placas(), q = calorHoje(), forte = q && q.nivel >= 3;
  $("#fazer-quando").textContent = `Vale para agora, ${as(AGORA)}${bairro ? `, no bairro ${bairro.replace(/ \(.*/, "")}` : ", na cidade toda"}.`;
  $("#placas").replaceChildren(...l.map(x => el("li", { class: "placa f" + x.selo[2] }, el("p", { class: "pl-selo" }, ico(x.selo[0]), el("span", {}, x.selo[1])), el("div", { class: "pl-corpo" }, ico(x.i, "grande"), el("div", {}, el("h3", {}, x.t), x.pe && el("p", {}, x.pe))))));
  if (!l.length) $("#placas").replaceChildren(el("li", { class: "vazia" }, "Sem dados suficientes agora."));
  $("#conselhos").replaceChildren(...conselhos().map(([i, t]) => el("li", {}, ico(i), el("span", {}, t))));
  /* O calor só ganha uma faixa própria a partir do nível 3. Antes disso ele já aparece nas placas e nos próximos dias. */
  $("#calor-hoje").hidden = !forte; if (forte) {
    const max = typeof q.sensacao.max === "number" ? `${nf(q.sensacao.max)} °C` : null; $("#calor-hoje").className = `calor-hoje forte f${q.nivel}`;
    $("#calor-hoje").replaceChildren(ico("calor"), el("p", {}, el("strong", {}, "Calor forte hoje. Cuide disso primeiro."), `${max ? ` A sensação chega a ${max}${q.janela ? `, com o pior das ${janelaDe(q)}` : ""}.` : ""} É o nível ${q.nivel} do Protocolo de Calor. `, ligacao(PAINEL_CALOR, "Ver o painel de calor")));
  }
}

/* ---------- Melhor hora para sair ---------- */
function montaMelhor() {
  const cx = $("#melhor"), dias = diasDasHoras().map(n => ({ n, d: somaDias(hojeISO(), n) })).map(x => ({ ...x, l: horasDoDia(x.d), m: melhorDoDia(horasDoDia(x.d)) })).filter(x => x.m); cx.hidden = !dias.length; if (!dias.length) return;
  $("#melhor-dias").replaceChildren(...dias.map(({ n, d, l, m }) => {
    const segs = []; l.forEach(x => { const k = x.r ? x.r.n + (x.r.por[0] || "") : x.foi ? "foi" : "sem", u = segs[segs.length - 1]; if (u && u.k === k) u.q++; else segs.push({ k, q: 1, x }); });
    return el("li", {}, el("div", { class: "mel-dia" }, el("b", {}, nomeDoDia(n)), el("small", {}, `${minus(semana(d))}, ${ddmm(d)}`)),
      el("div", { class: "mel-resp" }, el("strong", {}, m.n === 2 ? "Nenhuma hora é boa" : maius(m.txt)), el("span", {}, m.n === 0 ? "sem nada que atrapalhe" : `${m.n === 1 ? "com cuidado, " : ""}por causa ${m.por}`)),
      el("div", { class: "mel-tira" }, el("div", { class: "tira", role: "img", "aria-label": `${nomeDoDia(n)}, das ${H0}h às ${H1 + 1}h. ${segs.filter(s => s.x.r).map(s => `Das ${s.x.h}h às ${s.x.h + s.q}h, ${SITUA[s.x.r.n].toLowerCase()}${s.x.r.por[0] ? ", " + FATOR[s.x.r.por[0]][0] : ""}`).join(". ")}.` },
        segs.map(({ q, x }) => el("span", { class: x.r ? "f" + COR_HORA[x.r.n] : x.foi ? "foi" : "sem", style: `grid-column:span ${q}` }, x.r ? el("span", { class: "ti" }, ico(x.r.n ? DESENHO[x.r.por[0]] : "ok"), el("b", {}, SITUA[x.r.n])) : el("span", { class: "ti" }, el("b", {}, x.foi ? "já passou" : "")))) ),
        el("div", { class: "tira-eixo", "aria-hidden": "true" }, Array.from({ length: H1 - H0 + 1 }, (_, k) => el("span", {}, k % 3 ? "" : `${H0 + k}h`)))));
  }));
}
const DESENHO = { temporal: "temporal", chuva: "chuva", "toró": "chuva", vento: "vento", ventania: "vento", calor: "calor", frio: "frio", sol: "sol", ar: "ar" };

/* ---------- Próximos dias ---------- */
function montaSemana() {
  const base = previsao ? previsao.dias : [0, 1, 2, 3, 4].map(n => ({ data: somaDias(hojeISO(), n), n, tend: null }));
  $("#semana").replaceChildren(...base.map(d => {
    const a = d.n < 2 ? arDoDia(lugar, d.n) : null, q = calorDoDia(d.data), t = d.tend && validos([d.tend.o3, d.tend.mp25]), rumo = !t || !t.length ? null : t.includes(1) ? [3, "pode piorar"] : t.includes(-1) ? [1, "pode melhorar"] : [2, "parecido com hoje"];
    return el("li", { class: a ? "f" + a.f : "semfaixa" }, el("p", { class: "sem-dia" }, el("b", {}, d.n === 0 ? "Hoje" : d.n === 1 ? "Amanhã" : semana(d.data)), el("small", {}, ddmm(d.data))),
      el("div", { class: "sem-ar" }, rosto(a ? a.f : rumo ? rumo[0] : 0, a ? "" : "vazado"), el("p", {}, el("b", {}, a ? `Ar ${COMO[a.f]}` : rumo ? maius(rumo[1]) : "Ainda sem previsão"))),
      el("p", { class: "sem-calor" + (q ? " f" + q.nivel : "") }, ico("calor"), q && typeof q.sensacao.max === "number" ? el("span", {}, el("small", {}, "Calor até "), el("b", {}, `${nf(q.sensacao.max)} °C`)) : el("span", {}, "sem dado")));
  }));
  const M = VALID && VALID.margem; $("#semana-nota").textContent = !previsao ? "A previsão do ar não chegou. Ela volta sozinha." : `${M ? `A previsão de amanhã acerta em cerca de ${nf(M.faixa_amanha / 10)} de cada 10 dias. ` : ""}Depois disso, só dá para comparar com hoje.`;
}

/* ---------- O ar em cada região ---------- */
function montaRegioes() {
  const est = estimado(), fE = est == null ? 0 : categoria(est).n, s = sv("svg", { viewBox: `0 0 ${MAPA.w} ${MAPA.h}`, role: "group", "aria-label": "Mapa das 17 regiões de Porto Alegre" }), d = sv("defs"), ps = sv("pattern", { id: "risco3", class: "f" + fE, patternUnits: "userSpaceOnUse", width: 12, height: 12, patternTransform: "rotate(45)" });
  ps.append(sv("rect", { width: 12, height: 12, class: "pf" }), sv("line", { x1: 0, x2: 0, y1: 0, y2: 12, class: "pl" })); d.append(ps); s.append(d);
  MAPA.regioes.forEach(r => {
    const e = estDaRegiao(r.n), n = e ? categoria(e.conf).n : fE, p = sv("path", { d: r.d, class: `rg ${e ? "med f" + n : ""}${regSimples === r.n ? " sel" : ""}`, tabindex: 0, role: "button", "data-rs": r.n, "aria-pressed": String(regSimples === r.n), "aria-label": `${r.nome}. ${n ? `Ar ${COMO[n]}, ${e ? "medido" : "estimado"}` : "sem dado"}`, ...(!e && fE ? { style: "fill:url(#risco3)" } : {}) });
    const abre = () => { regSimples = r.n; montaRegioes(); document.querySelector(`[data-rs="${r.n}"]`)?.focus({ preventScroll: true }); }; p.addEventListener("click", abre); p.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); abre(); } });
    p.addEventListener("pointermove", ev => { if (ev.pointerType === "mouse") mostraDica(ev.clientX, ev.clientY, el("div", { class: "t" }, r.nome), el("div", {}, n ? `Ar ${COMO[n]}, ${e ? "medido" : "estimado"}` : "Sem dado")); }); p.addEventListener("pointerleave", escondeDica); s.append(p);
  });
  const sel = s.querySelector(".sel"); if (sel) s.append(sel);
  $("#mapa-simples").replaceChildren(s, el("span", { class: "rio", "aria-hidden": "true" }, "Guaíba"), ...EST.map(e => el("span", { class: "ms-est", style: `left:${e.x}%;top:${e.y}%`, "aria-hidden": "true" }, rosto(e.viva ? categoria(e.conf).n : 0))));
  const r = MAPA.regioes.find(x => x.n === regSimples), e = r && estDaRegiao(r.n), i = r && (e ? e.conf : est), nomes = r && BAIRROS[r.n].split("|");
  if (!r) $("#ms-cartao").replaceChildren(ico("pino"), el("p", {}, "Toque em uma região do mapa para ver o ar e os bairros dela.")); else $("#ms-cartao").replaceChildren(...[rosto(i == null ? 0 : categoria(i).n), el("div", {}, el("h3", {}, `Região ${r.nome}`), el("p", {}, i == null ? "Sem medição agora." : el("strong", {}, `Ar ${COMO[categoria(i).n]}. `), i == null ? "" : e ? `Medido ${em(e)}.` : "Estimado pela média das estações."), el("p", { class: "bairros" }, nomes.length > 1 ? `Bairros ${junta(nomes)}.` : ""))]);
  const g = [5, 4, 3, 2, 1, 0].map(n => [n, EST.filter(e => (e.viva ? categoria(e.conf).n : 0) === n).map(e => e.bairro).sort((a, b) => a.localeCompare(b, "pt-BR"))]).filter(x => x[1].length);
  $("#ms-lista").replaceChildren(...g.map(([n, l]) => el("li", {}, rosto(n), el("div", {}, el("b", {}, n ? `Ar ${COMO[n]}` : "Sem leitura agora"), el("span", {}, junta(l))))), fE && el("li", {}, rosto(fE, "vazado"), el("div", {}, el("b", {}, `Nas outras regiões, deve estar ${COMO[fE]}`), el("span", {}, "Estimado pela média das estações."))) || "");
}
let regSimples = null;

/* ---------- De onde vem e como sabemos ---------- */
function montaComoSabemos() {
  const u = ultimaFumaca(), nov = u && horasEntre(u.d + "T00:00", hojeISO() + "T00:00") <= 96, V = VALID || {}, M = V.margem, T = V.regioes, n = vivas().length;
  $("#fumaca-agora").textContent = !nov ? "" : nivelFumaca(u.v) ? `O satélite viu fumaça ou poeira ${quandoDia(u.d)}.` : `O satélite passou ${quandoDia(u.d)} e não viu fumaça.`;
  $("#sab-mede").textContent = `${maius(ext(EST.length))} estações da SMAMUS medem o ar toda hora.${n < EST.length ? ` Agora ${ext(n)} estão funcionando.` : ""}`;
  $("#sab-preve").textContent = `Um modelo europeu, corrigido pelas nossas estações.${M ? ` Para amanhã, acerta em ${nf(M.faixa_amanha / 10)} de cada 10 dias.` : ""}`;
  $("#sab-limite").textContent = `Onde não há estação, é estimativa.${T ? ` Ela acerta em ${nf(Math.floor(T.mesma / 10))} de cada 10 horas, mas pode não ver um problema de um lugar só.` : ""}`;
}

/* ---------- Texto e imagem para mandar no WhatsApp ----------
   Dizem o mesmo que a primeira página, para o lugar e o público escolhidos. */
function resumoSimples() {
  const s = situacao(), l = placas(), q = calorHoje();
  return { s, l, dia: `${semana(hojeISO())}, ${ddmma(hojeISO())}`, medido: s.n && ULTIMA ? `Ar medido ${as(ULTIMA)}` : "", para: perfil === "todas" ? "" : QUEM[perfil][1], calor: q && q.nivel >= 3 && typeof q.sensacao.max === "number" ? nf(q.sensacao.max) : "", horas: respostaHoras(), conselhos: conselhos().map(c => c[1].replace(", logo abaixo", "")) };
}
function textoDoDia() {
  const r = resumoSimples(), sinal = { ok: "✅", cuidado: "⚠️", nao: "⛔" };
  return ["*Como está o ar em Porto Alegre*", `${r.dia}.${r.medido ? ` ${r.medido}.` : ""}`, "", r.s.n ? `*${r.s.frase}.* ${EFEITO[r.s.n]}` : "*Sem medição do ar agora.*", r.s.n ? `Índice ${r.s.i}. Quanto menor, melhor. Até 40 o ar é bom.` : 0, r.calor ? `*Calor forte hoje.* A sensação chega a ${r.calor} °C. Cuide disso primeiro.` : 0, "",
    r.l.length && `*Agora, ${as(AGORA)}${r.para ? `. ${r.para}` : ""}*`, ...r.l.map(x => `${sinal[x.selo[0]]} ${x.t}: ${leve(x.selo[1])}, ${x.pe}`), r.l.length && "", r.horas.length && "*Melhor hora para sair*", ...r.horas.map(h => `${h.nome}, ${h.forte}${h.fim}.`), r.horas.length && "",
    "*O que fazer*", ...r.conselhos.map(t => `• ${t}`), "", "Falta de ar forte ou dor no peito? Ligue 192, SAMU.", "", `Dados preliminares. ${ENDERECO}`].filter(x => x !== 0).join("\n").replace(/\n{3,}/g, "\n\n");
}
/* Passa um desenho da página para a imagem. As cores vêm do estilo, então são gravadas em cada traço antes. */
function gravaDesenho(orig, w, h) {
  const c = orig.cloneNode(true), o = [orig, ...orig.querySelectorAll("*")], n = [c, ...c.querySelectorAll("*")];
  o.forEach((e, i) => { const s = getComputedStyle(e), t = e.tagName; if (/^(svg|defs|linearGradient|g)$/.test(t)) { if (t === "g") n[i].setAttribute("opacity", s.opacity); return; } if (t === "stop") { n[i].setAttribute("stop-color", s.stopColor); n[i].setAttribute("stop-opacity", s.stopOpacity); return; } ["fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "opacity"].forEach(k => n[i].setAttribute(k, s.getPropertyValue(k).replace(/url\(.*#(\w+).*\)/, "url(#$1)"))); });
  c.setAttribute("width", w); c.setAttribute("height", h); c.setAttribute("xmlns", NS);
  return new Promise((ok, erro) => { const im = new Image(); im.onload = () => ok(im); im.onerror = erro; im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(c)); });
}
async function imagemDoDia() {
  const r = resumoSimples(), W = 1080, H = 1350, M = 56, T = '"IBM Plex Sans", system-ui, sans-serif', C = '"Public Sans", system-ui, sans-serif', c = el("canvas", { width: W, height: H }), g = c.getContext("2d");
  await Promise.all([`680 40px ${T}`, `700 40px ${C}`, `400 40px ${C}`].map(f => document.fonts.load(f, "Ação"))).catch(() => {});
  /* A imagem sai sempre no tema claro. A troca dura só a leitura das cores, sem aparecer na tela. */
  const raiz = document.documentElement, tema = raiz.dataset.theme, mesa = el("div", { class: `ceu f${r.s.n}`, style: "position:absolute;left:-9999px;width:1080px;height:400px" }), cores = {}, pedidos = []; let arte, cara, figs;
  raiz.dataset.theme = "light"; document.body.append(mesa);
  try {
    mesa.append(cena(), el("div", {}, rosto(r.s.n)), ...r.l.map(x => el("div", { class: "placa f" + x.selo[2] }, el("p", { class: "pl-selo" }, ico(x.selo[0])), el("div", { class: "pl-corpo" }, ico(x.i, "grande")))));
    const e = getComputedStyle(mesa); ["--a", "--b", "--ag", "--sl"].forEach(k => { cores[k] = e.getPropertyValue(k).trim(); });
    const sv_ = mesa.querySelectorAll("svg"); arte = gravaDesenho(sv_[0], 1440, 260); cara = gravaDesenho(sv_[1], 400, 400);
    figs = [...mesa.querySelectorAll(".placa")].map(p => { const z = getComputedStyle(p.querySelector(".pl-selo")), forte = z.backgroundColor, sobre = z.color; return Promise.all([...p.querySelectorAll("svg")].map((q, k) => gravaDesenho(q, k ? 300 : 120, k ? 300 : 120))).then(i => ({ i, forte, sobre })); });
  } finally { mesa.remove(); if (tema) raiz.dataset.theme = tema; else delete raiz.dataset.theme; }
  arte = await arte; cara = await cara; figs = await Promise.all(figs);
  const escreve = (t, x, y, f, cor, al = "left") => { g.font = f; g.fillStyle = cor; g.textAlign = al; g.fillText(t, x, y); g.textAlign = "left"; }, caixa = (x, y, w, h, rr, cor) => { g.fillStyle = cor; g.beginPath(); g.roundRect(x, y, w, h, rr); g.fill(); };
  const quebra = (t, w, f) => { g.font = f; const ls = []; let a = ""; t.split(" ").forEach(p => { const b = a ? a + " " + p : p; if (a && g.measureText(b).width > w) { ls.push(a); a = p; } else a = b; }); return a ? [...ls, a] : ls; };
  const tinta = "#17323c", titulo = "#0b3b4c", claro = "#49646d", ceuH = 622, calorao = r.calor ? `Hoje o calor é o maior risco, com sensação de até ${r.calor}\u00a0°C.` : "";
  const gr = g.createLinearGradient(0, 100, 0, ceuH); gr.addColorStop(0, cores["--a"]); gr.addColorStop(.8, cores["--b"]); g.fillStyle = gr; g.fillRect(0, 0, W, ceuH);
  if (r.s.n && cores["--sl"] !== "transparent") [[78, .14], [60, .28], [44, .9]].forEach(([q, o]) => { g.globalAlpha = o; g.fillStyle = cores["--sl"]; g.beginPath(); g.arc(W - 108, 204, q, 0, 7); g.fill(); g.globalAlpha = 1; });
  g.drawImage(arte, 0, ceuH - 196, W, 195); g.fillStyle = cores["--ag"]; g.fillRect(0, ceuH - 2, W, 26); g.fillStyle = "#eef4f5"; g.fillRect(0, ceuH + 24, W, H);
  /* Cabeçalho */
  g.fillStyle = "#0b3b4c"; g.fillRect(0, 0, W, 104); g.fillStyle = "#e76f51"; g.fillRect(0, 104, W, 6); const marca = $(".cabeca .marca"); if (marca && marca.complete && marca.naturalWidth) g.drawImage(marca, M, 12, 79, 80);
  escreve("Qualidade do Ar e Saúde", M + 100, 50, `680 34px ${T}`, "#f4ffff"); escreve("Porto Alegre, Programa VIGIAR", M + 100, 84, `400 25px ${C}`, "#cfe9ea"); escreve(r.dia, W - M, r.medido ? 50 : 66, `650 27px ${C}`, "#f4ffff", "right"); if (r.medido) escreve(r.medido, W - M, 84, `400 25px ${C}`, "#cfe9ea", "right");
  /* Rosto, frase e efeito */
  g.drawImage(cara, M, 162, 190, 190); const tx = M + 226, frase = r.s.n ? r.s.frase : "Sem medição do ar agora"; let tam = 70, ls;
  /* Duas linhas grandes, ou três menores, sem encostar no sol nem na cidade. */
  for (; tam > 40; tam -= 2) { ls = quebra(frase, W - tx - 196, `680 ${tam}px ${T}`); if (ls.length <= 2 || (tam <= 58 && ls.length <= 3)) break; }
  let y = 162 + tam * .8; ls.forEach(t => { escreve(t, tx, y, `680 ${tam}px ${T}`, titulo); y += tam * 1.05; }); y -= tam * 1.05 - 16;
  if (r.s.n) quebra(EFEITO[r.s.n], W - tx - M, `400 29px ${C}`).slice(0, 3).forEach(t => { y += 37; escreve(t, tx, y, `400 29px ${C}`, tinta); });
  if (calorao) { y += 6; quebra(calorao, W - tx - M, `750 29px ${C}`).slice(0, 2).forEach(t => { y += 37; escreve(t, tx, y, `750 29px ${C}`, "#8f1d14"); }); }
  /* Placas */
  const n = r.l.length, hP = 306, pw = n ? (W - M * 2 - 18 * (n - 1)) / n : 0; y = ceuH + 60; escreve(`O que fazer agora, ${as(AGORA)}${r.para ? `. ${r.para}` : ""}`, M, y + 24, `680 36px ${T}`, titulo); y += 46;
  r.l.forEach((x, k) => { const z = figs[k], px = M + k * (pw + 18), hS = 66; caixa(px, y, pw, hP, 24, z.forte); caixa(px + 4, y + hS, pw - 8, hP - hS - 4, [0, 0, 20, 20], "#fcffff"); g.drawImage(z.i[0], px + 14, y + 17, 32, 32);
    /* Uma linha até a letra 23, senão duas linhas menores. */
    const st = x.selo[1], cabe = (q, n) => { const u = quebra(st, pw - 64, `720 ${q}px ${T}`); return u.length <= n && u.every(t => g.measureText(t).width <= pw - 64); }; let q = 29; while (q > 23 && !cabe(q, 1)) q--; if (!cabe(q, 1)) { q = 25; while (q > 16 && !cabe(q, 2)) q--; }
    const sl = quebra(st, pw - 64, `720 ${q}px ${T}`); sl.forEach((t, i) => escreve(t, px + 56, y + (sl.length > 1 ? 30 + i * q * 1.02 : 43), `720 ${q}px ${T}`, z.sobre));
    g.drawImage(z.i[1], px + pw / 2 - 52, y + hS + 12, 104, 104); const tl = quebra(x.t, pw - 22, `680 25px ${T}`).slice(0, 2); tl.forEach((t, i) => escreve(t, px + pw / 2, y + hS + 146 + i * 28, `680 25px ${T}`, titulo, "center")); quebra(x.pe, pw - 20, `400 20px ${C}`).slice(0, 4 - tl.length).forEach((t, i) => escreve(t, px + pw / 2, y + hS + 148 + tl.length * 27 + i * 23, `400 20px ${C}`, claro, "center")); });
  y += hP + 54;
  /* Melhor hora e conselho */
  if (r.horas.length) { escreve("Melhor hora para sair", M, y, `680 36px ${T}`, titulo); y += 12; r.horas.forEach(h => { y += 40; escreve(`${h.nome}, `, M, y, `400 30px ${C}`, tinta); let x = M + g.measureText(`${h.nome}, `).width; escreve(h.forte, x, y, `750 30px ${C}`, tinta); x += g.measureText(h.forte).width; g.font = `400 30px ${C}`; const f = [h.fim, h.curto, ""].find(t => x + g.measureText(t + ".").width <= W - M || !t); escreve(f + ".", x, y, `400 30px ${C}`, tinta); }); y += 34; }
  const pe = H - 158; if (y + 40 < pe) r.conselhos.slice(0, 2).forEach(t => { const q = quebra(t, W - M * 2 - 34, `400 29px ${C}`); if (y + 38 * q.length > pe - 6) return; caixa(M + 4, y + 15, 14, 14, 7, "#e76f51"); q.forEach(u => { y += 36; escreve(u, M + 34, y - 5, `400 29px ${C}`, tinta); }); y += 6; });
  /* Rodapé */
  caixa(M, H - 146, W - M * 2, 62, 16, "#b91c1c"); escreve("Falta de ar forte ou dor no peito? Ligue 192, SAMU.", W / 2, H - 105, `700 31px ${C}`, "#fff", "center");
  escreve(ENDERECO.replace(/^https:\/\/|\/$/g, ""), M, H - 46, `700 24px ${C}`, "#00666d"); escreve("Dados preliminares. CISC, Vigilância em Saúde de Porto Alegre.", M, H - 17, `400 21px ${C}`, claro);
  return new Promise((ok, erro) => c.toBlob(b => b ? ok(b) : erro(new Error("sem imagem")), "image/png"));
}

/* ---------- Ouvir a página ---------- */
const falado = t => t.replace(/(\d+)h(\d+)/g, "$1 e $2").replace(/\b1h\b/g, "1 hora").replace(/(\d+)h\b/g, "$1 horas").replace(/°C/g, "graus").replace(/PFF2/g, "P F F 2").replace(/N95/g, "N 95").replace(/\bMP2,5\b/g, "partículas finas");
function textoFalado() {
  const s = situacao(), h = respostaHoras().slice(0, 1);
  return falado([s.n ? `${s.frase}. ${EFEITO[s.n]}` : "Sem medição do ar agora.", ...placas().map(x => `${x.t}: ${leve(x.selo[1])}, ${x.pe}.`), ...conselhos().map(c => c[1].replace(", logo abaixo", "")), ...h.map(x => `Melhor hora para sair ${x.nome.toLowerCase()}: ${x.forte}${x.fim}.`), "Falta de ar forte ou dor no peito? Ligue 1 9 2."].join(" "));
}
const leve = t => /^[A-Z]{2}/.test(t) ? t : minus(t);
const temVoz = () => { const v = window.speechSynthesis ? speechSynthesis.getVoices() : []; return !v.length || v.some(x => /^pt/i.test(x.lang)); };
function ouve() {
  const b = $("#ouvir"), rot = b.querySelector("span"), para = () => { rot.textContent = "Ouvir"; b.setAttribute("aria-pressed", "false"); };
  if (speechSynthesis.speaking) { speechSynthesis.cancel(); para(); return; }
  const f = new SpeechSynthesisUtterance(textoFalado()), v = speechSynthesis.getVoices().filter(x => /^pt/i.test(x.lang)); f.lang = "pt-BR"; f.rate = .95; f.voice = v.find(x => /br/i.test(x.lang)) || v[0] || null; f.onend = f.onerror = para;
  rot.textContent = "Parar"; b.setAttribute("aria-pressed", "true"); speechSynthesis.speak(f);
}

/* ---------- Partes da página, letra e botões ---------- */
/* A página tem duas partes. A primeira é para todos, a outra tem os números, os testes e as regras. */
let volta = 0;
function mostraParte(nome) {
  const era = document.body.dataset.parte; if (era === "simples" && nome === "dados") volta = scrollY; document.body.dataset.parte = nome; $("#simples").hidden = nome !== "simples"; $("#tecnico").hidden = nome !== "dados"; $$("[data-parte-de]").forEach(e => { e.hidden = e.dataset.parteDe !== nome; });
  $$(".partes a").forEach(a => { const aqui = a.dataset.vai === nome; if (aqui) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  if (era !== nome && era && AR) desenha();
}
const parteDe = t => t && $("#tecnico").contains(t) ? "dados" : "simples";
function peloEndereco() {
  const t = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1))); const vinha = document.body.dataset.parte; mostraParte(parteDe(t)); if (!t) { scrollTo({ top: vinha === "dados" ? volta : 0, behavior: "instant" }); return; }
  abreDobra(t.closest(".dobra"), true); if (t.id === "inicio" || t.id === "tecnico") scrollTo({ top: 0, behavior: "instant" }); else t.scrollIntoView({ behavior: "instant" });
}
const LETRAS = ["100%", "115%", "130%"];
function mudaLetra(n) { letra = n; document.documentElement.style.fontSize = n ? LETRAS[n] : ""; document.documentElement.style.setProperty("--zoom", [1, 1.12, 1.25][n]); $("#letra").setAttribute("aria-label", ["Aumentar a letra", "Aumentar mais a letra", "Voltar a letra ao normal"][n]); $("#letra").textContent = n === 2 ? "A−" : "A+"; }
function preparaSimples() {
  $("#sel-bairro").replaceChildren(el("option", { value: "" }, "Porto Alegre toda"), ...listaBairros().map(b => el("option", { value: b.nome }, b.nome)));
  if (bairro && regiaoDoBairro(bairro) == null) bairro = null; lugar = bairro ? regiaoDoBairro(bairro) : null; if (lugar != null) regSimples = lugar;
  $("#quem").replaceChildren(...Object.entries(QUEM).map(([k, [i, t]]) => el("button", { type: "button", "data-quem": k, onclick: () => { perfil = k; mudaEscolha(); } }, ico(i), el("span", {}, t))));
}
function ligaSimples() {
  $("#sel-bairro").addEventListener("change", ev => { bairro = ev.target.value || null; lugar = bairro ? regiaoDoBairro(bairro) : null; regSimples = lugar; mudaEscolha(); });
  $("#letra").addEventListener("click", () => { mudaLetra((letra + 1) % 3); lembra(); });
  const b = $("#ouvir"); b.hidden = !("speechSynthesis" in window) || !temVoz(); if ("speechSynthesis" in window) { speechSynthesis.addEventListener?.("voiceschanged", () => { b.hidden = !temVoz(); }); b.addEventListener("click", ouve); addEventListener("pagehide", () => speechSynthesis.cancel()); }
  $$("[data-ico]").forEach(e => e.prepend(ico(e.dataset.ico))); addEventListener("hashchange", peloEndereco); mudaLetra(letra);
}
function montaSimples() { [["céu", montaCeu], ["o que fazer", montaFazer], ["melhor hora", montaMelhor], ["semana", montaSemana], ["regiões", montaRegioes], ["como sabemos", montaComoSabemos]].forEach(q => seguro(...q)); }
