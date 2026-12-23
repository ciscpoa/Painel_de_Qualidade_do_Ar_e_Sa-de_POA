"use strict";
/* Página como veio do servidor, guardada antes de qualquer mudança. O botão "Guardar cópia" parte dela. */
const ORIGINAL = "<!doctype html>\n" + document.documentElement.outerHTML;
const CONGELADO = JSON.parse(document.getElementById("congelado").textContent);

/* ---------- Regras do índice (MMA, orientação técnica de jan/2025) ---------- */
const CAT = [
  { n: 1, nome: "Boa", ar: "Ar bom", de: 0, ate: 40 }, { n: 2, nome: "Moderada", ar: "Ar moderado", de: 41, ate: 80 }, { n: 3, nome: "Ruim", ar: "Ar ruim", de: 81, ate: 120 },
  { n: 4, nome: "Muito ruim", ar: "Ar muito ruim", de: 121, ate: 200 }, { n: 5, nome: "Péssima", ar: "Ar péssimo", de: 201, ate: 400 }];
const LIM = { mp25: [15, 50, 75, 125, 300], mp10: [45, 100, 150, 250, 600], o3: [100, 130, 160, 200, 800],
  no2: [200, 240, 320, 1130, 3750], so2: [40, 50, 125, 800, 2620], co: [9, 11, 13, 15, 50] };
const POL = {
  mp25: { nome: "MP2,5", desc: "partículas finas, de fumaça e escapamento" }, mp10: { nome: "MP10", desc: "partículas inaláveis, com poeira" },
  o3: { nome: "O₃", desc: "ozônio, que se forma com sol e calor" }, no2: { nome: "NO₂", desc: "dióxido de nitrogênio, de motores" },
  so2: { nome: "SO₂", desc: "dióxido de enxofre, de diesel e indústria" }, co: { nome: "CO", desc: "monóxido de carbono, de queima incompleta" } };
const ORDEM = ["mp25", "mp10", "o3", "no2", "so2", "co"];
const categoria = i => CAT.find(c => i <= c.ate) || CAT[4];
function subindice(pol, conc) {
  if (conc == null || !isFinite(conc)) return null;
  const c = pol === "co" ? Math.round(conc * 10) / 10 : Math.round(conc), passo = pol === "co" ? 0.1 : 1, L = LIM[pol];
  for (let i = 0; i < 5; i++) if (c <= L[i]) {
    const c0 = i ? L[i - 1] + passo : 0;
    return Math.round(CAT[i].de + (CAT[i].ate - CAT[i].de) / (L[i] - c0) * (c - c0));
  }
  return 400;
}
/* A rede publica o índice. Esta é a conta inversa, do índice para a concentração. */
function concDe(pol, i) {
  if (i == null) return null; const k = categoria(i).n - 1, c0 = k ? LIM[pol][k - 1] + 1 : 0;
  return c0 + (i - CAT[k].de) / (CAT[k].ate - CAT[k].de) * (LIM[pol][k] - c0);
}
/* Posição na régua, com todas as faixas do mesmo tamanho. */
function posicao(i, nf) { const c = categoria(i), k = c.n - 1, a = k ? CAT[k - 1].ate : 0; return Math.min(100, (k + (i - a) / (c.ate - a)) / nf * 100); }

/* ---------- Utilidades ---------- */
const $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s);
function el(tag, props, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v; else if (k === "style") e.style.cssText = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...filhos.flat().filter(f => f != null && f !== false)); return e;
}
const NS = "http://www.w3.org/2000/svg";
function sv(tag, props, texto) { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(props || {})) e.setAttribute(k, v); if (texto != null) e.textContent = texto; return e; }
const nf = (v, d = 0) => v == null ? "sem dado" : v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
const EXT = ["nenhuma", "uma", "duas", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez"], ext = n => EXT[n] || String(n), extM = n => ["nenhum", "um", "dois"][n] || ext(n);
const SEM = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"], MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const semana = iso => SEM[new Date(iso.slice(0, 10) + "T12:00:00Z").getUTCDay()];
const agoraISO = () => new Date().toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" }).replace(" ", "T").slice(0, 16);
const quandoISO = () => CONGELADO ? CONGELADO.quando : agoraISO(), hojeISO = () => quandoISO().slice(0, 10);
const ddmm = iso => iso.slice(8, 10) + "/" + iso.slice(5, 7), ddmma = iso => ddmm(iso) + "/" + iso.slice(0, 4);
const horaMin = iso => iso.slice(11, 16).replace(/^0/, "").replace(":", "h").replace(/h00$/, "h");
/* "das 16h" e "da 1h", "às 16h" e "à 0h30", "na terça" e "no sábado" */
const umaHora = iso => +iso.slice(11, 13) < 2, das = iso => (umaHora(iso) ? "da " : "das ") + horaMin(iso), as = iso => (umaHora(iso) ? "à " : "às ") + horaMin(iso);
const naSemana = iso => (/^(sáb|dom)/i.test(semana(iso)) ? "no " : "na ") + minus(semana(iso));
const junta = l => l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " e " + l[l.length - 1];
const minus = s => s.charAt(0).toLowerCase() + s.slice(1), maius = s => s.charAt(0).toUpperCase() + s.slice(1);
const validos = l => l.filter(x => x != null), media = l => l.reduce((a, b) => a + b, 0) / l.length, maior = l => { const v = validos(l); return v.length ? Math.max(...v) : null; };
const somaHoras = (iso, n) => new Date(Date.parse(iso + ":00Z") + n * 36e5).toISOString().slice(0, 16), somaDias = (d, n) => somaHoras(d + "T00:00", n * 24).slice(0, 10);
const horasEntre = (a, b) => (Date.parse(b.slice(0, 16) + ":00Z") - Date.parse(a.slice(0, 16) + ":00Z")) / 36e5;
/* "hoje", "ontem" ou "em 18/12" */
const quandoDia = d => d.slice(0, 10) === hojeISO() ? "hoje" : d.slice(0, 10) === somaDias(hojeISO(), -1) ? "ontem" : "em " + ddmm(d);
const dias_ = n => `${n} ${n === 1 ? "dia" : "dias"}`;
const ligacao = (u, t) => el("a", { href: u, target: "_blank", rel: "noopener noreferrer" }, t);
const PAINEL_CALOR = "https://ciscpoa.github.io/Painel_Sensacao_Termica_POA/";
const regua = document.createElement("canvas").getContext("2d"), mede = (txt, fonte) => { regua.font = `${fonte} "Public Sans", system-ui, sans-serif`; return regua.measureText(txt).width + 8; };

const dica = $("#dica");
function mostraDica(x, y, ...nos) {
  dica.replaceChildren(...nos.filter(Boolean)); dica.hidden = false;
  const r = dica.getBoundingClientRect();
  let l = x + 16, t = y + 16;
  if (l + r.width > innerWidth - 8) l = Math.max(8, x - r.width - 16);
  if (t + r.height > innerHeight - 8) t = Math.max(8, y - r.height - 16);
  dica.style.left = l + "px"; dica.style.top = t + "px";
}
const escondeDica = () => { dica.hidden = true; };
addEventListener("scroll", escondeDica, { passive: true });

/* ---------- Dados do painel ----------
   ar.json            estações, histórico de 7 dias, previsão do CAMS e reserva do calor (de hora em hora)
   ano.json           índice de cada dia do último ano
   satelite_diario    fumaça, NO₂ de 30 dias e queimadas (todo dia)
   satelite.json      MP2,5 de longo prazo por satélite     validacao.json   testes com um ano de dados
   regioes.json       moradores e calor do chão por região  america.json     contornos do mapa do caminho do ar */
let AR = null, MAPA = null, ANO = null, SAT = null, DIARIO = null, VALID = null, REG = null, AM = null;
let EST = [], HIST = null, POS = new Map(), HISTFIM = "", AGORA = "", ULTIMA = null;
let calor = { dias: [] }, calorReg = { quando: null, r: {} }, brutoAr = null, previsao = null;
let selecionada = null, noMapa = "ar", regiao = null, noSat = "mp25", poluente = "o3", estGraf = null, emTabela = false;

const HORAS_VELHA = 4, BASE = ["mp25", "mp10", "o3"];
/* A leitura está fora da conta nesta hora? Sem hora, vale agora. A regra que decide fica em ar/regra.py. */
const emVerif = (id, p, hora) => AR.fora.some(v => v.e === id && v.p === p && (hora ? v.de <= hora && (!v.ate || hora.slice(0, v.ate.length) <= v.ate) : !v.ate));
/* A leitura conta, mas está em dúvida. */
const emDuvida = (id, p) => AR.verificacao.find(v => v.fora === false && v.pol === p && v.est.includes(id)) || null;
function recebeAr(j) {
  if (!j || !Array.isArray(j.estacoes) || !j.historico || !Array.isArray(j.verificacao)) throw new Error("ar.json fora do formato");
  AR = j; HIST = j.historico; AR.fora = j.fora || j.verificacao.filter(v => v.fora !== false).flatMap(v => v.est.map(e => ({ e, p: v.pol, de: v.desde, ate: null }))); AGORA = quandoISO().slice(0, 13) + ":00";
  POS = new Map(Array.from({ length: HIST.n }, (_, i) => [somaHoras(HIST.t0, i), i])); HISTFIM = somaHoras(HIST.t0, HIST.n - 1);
  EST = j.estacoes.map(e => {
    const tem = ORDEM.filter(p => e.pol[p] != null), bons = tem.filter(p => !emVerif(e.id, p)), topo = l => l.length ? l.reduce((a, p) => e.pol[p] > e.pol[a] ? p : a) : null;
    /* Sem partícula nem ozônio o índice enganaria, porque são eles que definem a faixa quase sempre. */
    const qConf = bons.some(p => BASE.includes(p)) ? topo(bons) : null, qPub = topo(tem), nova = !!e.hora && horasEntre(e.hora, AGORA) <= HORAS_VELHA;
    return { ...e, qConf, qPub, conf: qConf && e.pol[qConf], pub: e.pub ?? (qPub ? e.pol[qPub] : null), nova, viva: nova && qConf != null };
  });
  ULTIMA = EST.filter(e => e.nova).map(e => e.hora).sort().pop() || EST.map(e => e.hora).filter(Boolean).sort().pop() || null;
}
const vivas = () => EST.filter(e => e.viva);
const porConf = () => vivas().sort((a, b) => b.conf - a.conf), estDe = id => EST.find(e => e.id === id), em = e => `${e.prep} ${e.nome}`, de = e => `${e.prep === "no" ? "do" : "da"} ${e.nome}`;
/* "conf" é o índice que o painel mostra, sem as leituras em verificação. "pub" é o da rede, com todas. */
const difere = e => e.pub != null && e.conf != null && e.pub > e.conf;
/* A leitura que ficou fora da conta mudaria a faixa da estação? Só nesse caso ela aparece na linha, com o valor. */
const retida = e => difere(e) && categoria(e.pub).n > categoria(e.conf).n;
/* A leitura que define o índice conta, mas pode estar alta demais? Quem vê o número precisa saber disso. */
const talvezAlto = e => AR.verificacao.some(v => v.fora === false && v.tipo === "alto" && v.pol === e.qConf && v.est.includes(e.id));
/* Partículas e ozônio definem a faixa quase sempre. Se faltar um deles nesta hora, o número é parcial. */
const faltando = e => [["mp25", "mp10"], ["o3"]].filter(g => !g.some(p => e.pol[p] != null && !emVerif(e.id, p))).map(g => POL[g[0]].nome);
const diasEmVerif = v => Math.round(horasEntre(v.desde.slice(0, 10) + "T00:00", hojeISO() + "T00:00") / 24), haDias = v => { const n = diasEmVerif(v); return n < 1 ? "desde hoje" : n < 2 ? "desde ontem" : `há ${n} dias`; };
const soCompactas = l => l.length > 3 && l.every(id => estDe(id) && estDe(id).tipo === "compacta"), todasCompactas = l => soCompactas(l) && l.length === EST.filter(e => e.tipo === "compacta").length;
/* "das cinco estações compactas", ou os nomes quando são poucas */
const deQuem = l => soCompactas(l) ? `${todasCompactas(l) ? "das" : "de"} ${ext(l.length)} estações compactas` : junta(l.filter(estDe).map(id => de(estDe(id)))), CASO = { parado: "parado ", alto: "alto demais ", baixo: "baixo demais " };
const estimado = () => { const v = vivas(); return v.length >= 3 ? Math.round(media(v.map(e => e.conf))) : null; };
const estDaRegiao = n => porConf().find(e => e.n === n) || null, distDe = n => AR.distancias[n];
const todas6 = () => vivas().length === EST.length ? `das ${ext(EST.length)} estações` : `das ${ext(vivas().length)} estações com leitura`;

/* ---------- 1. Agora ---------- */
const diasQuentes = () => calor.dias.filter(q => q.nivel >= 4 && q.data >= hojeISO());
function montaManchete() {
  const l = porConf(), n = l.length, q = diasQuentes(), tudo = n === EST.length, qh = calorHoje(), forte = !!qh && qh.nivel >= 3;
  const partes = [], titulo = $("#manchete");
  if (!n) {
    titulo.textContent = "Sem leitura recente das estações";
    partes.push(ULTIMA ? `A última leitura é ${das(ULTIMA)} de ${minus(semana(ULTIMA))}, ${ddmma(ULTIMA)}. O painel volta sozinho quando a rede enviar dados.` : "As estações não enviaram dados.");
  } else {
    const top = l[0], pior = categoria(top.conf), boas = l.filter(e => categoria(e.conf).n === 1).length, piores = l.filter(e => categoria(e.conf).n === pior.n).length;
    titulo.textContent = pior.n >= 3 ? `Ar ${pior.nome.toLowerCase()} ${piores === 1 ? em(top) : `em ${ext(piores)} ${todas6()}`}`
      : n === 1 ? (boas ? "Ar bom na única estação com leitura" : "A única estação com leitura está na faixa Moderada")
      : boas === n ? `Ar bom nas ${ext(n)} estações${tudo ? "" : " com leitura"}`
      : boas ? `Ar bom em ${ext(boas)} ${todas6()}` : `Nenhuma ${todas6()} está na faixa Boa`;
    /* A partir do nível 3 o calor entra no título, porque aí ele pesa tanto quanto o ar. */
    if (forte) titulo.textContent += `, com calor nível ${qh.nivel} hoje`;
    partes.push("O maior índice é ", el("strong", {}, String(top.conf)), `, ${em(top)}, na faixa ${pior.nome}, por ${POL[top.qConf].nome}.`);
    const dif = l.filter(e => difere(e) && categoria(e.pub).n !== categoria(e.conf).n).sort((a, b) => b.pub - a.pub), ps = [...new Set(dif.map(e => POL[e.qPub].nome))];
    if (talvezAlto(top)) partes.push(" Essa leitura está em verificação e pode estar alta.");
    if (dif.length) partes.push(dif.length === 1 ? ` Ficou fora da conta um ${ps[0]} de ${dif[0].pub} ${em(dif[0])}, que está em verificação.`
      : ` Ficou fora da conta o ${junta(ps)} ${junta(dif.map(e => `${de(e)} (${e.pub})`))}, que está em verificação.`);
    if (dif.length || talvezAlto(top)) partes.push(" ", el("a", { href: "#confianca" }, "Veja por quê"), ".");
  }
  const am = previsao && previsao.dias[1].pior, faixaAm = am && categoria(am.iqar), qual = d => d === hojeISO() ? "hoje" : d === somaDias(hojeISO(), 1) ? "amanhã" : `em ${ddmm(d)}`;
  if (am && faixaAm.n > 1) partes.push(" Para amanhã, a previsão é de faixa ", el("strong", {}, faixaAm.nome), `, com índice até ${am.iqar} ${em(am.est)}.`);
  if (q.length) partes.push(" O ", el("strong", {}, "calor"), ` fica no nível ${junta([...new Set(q.map(d => String(d.nivel)))])} ${junta(q.map(d => qual(d.data)))}.`);
  $("#manchete-apoio").replaceChildren(...partes);
  const atras = EST.filter(e => e.viva && e.hora !== ULTIMA), fora = EST.filter(e => !e.viva);
  $("#manchete-fonte").textContent = ULTIMA ? `Leitura ${das(ULTIMA)} de ${minus(semana(ULTIMA))}, ${ddmma(ULTIMA)}. Rede da SMAMUS, pela API da Helper.` + (atras.length ? ` ${junta(atras.map(e => `${e.nome} é ${das(e.hora)}`))}.` : "") + (n && fora.length ? ` Sem leitura recente ${junta(fora.map(em))}.` : "") : "";
  montaFaixaTopo();
}
function montaFaixaTopo() {
  const h = horasEntre(AR.atualizado_em, quandoISO()), t = $("#faixa-topo");
  if (CONGELADO) { $("#faixa-fase").textContent = `Cópia guardada em ${ddmma(CONGELADO.quando)} ${as(CONGELADO.quando)}.`; t.textContent = "Os números não mudam depois disso. O painel ao vivo fica em ciscpoa.github.io."; return; }
  t.textContent = h >= 3 ? `Atenção, a coleta automática está parada desde ${horaMin(AR.atualizado_em)} de ${ddmm(AR.atualizado_em)}.` : `Atualizado ${as(AR.atualizado_em)} de ${ddmma(AR.atualizado_em)}.`;
}
/* A linha do satélite na manchete só aparece com uma passagem de até 2 dias. */
function montaLinhaSat() {
  const u = ultimaFumaca(), p = $("#manchete-sat"); p.hidden = !u || horasEntre(u.d + "T00:00", hojeISO() + "T00:00") > 48; if (p.hidden) return;
  const n = nivelFumaca(u.v); p.replaceChildren(`O satélite que passou ${quandoDia(u.d)} ${as("0000-00-00T" + u.h)} `, ...(n ? ["viu ", el("strong", {}, n === 2 ? "sinal claro de fumaça ou poeira" : "sinal fraco de fumaça ou poeira"), " sobre a cidade. "] : ["não viu fumaça sobre a cidade. "]), el("a", { href: "#satelite" }, "Veja o satélite"), ".");
}
function escolhe(id) {
  document.body.classList.add("tocou");
  selecionada = id; $$("[data-est]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.est === id))); montaDetalhe();
}
/* O boletim da Fepam é de outra rede e vale para o dia inteiro, não para agora. Só aparece se tiver até 3 dias. */
const fepamNova = () => { const l = AR.fepam || [], b = l[l.length - 1]; return b && horasEntre(b.d + "T00:00", hojeISO() + "T00:00") <= 72 ? b : null; };
const acende = (id, liga) => document.querySelector(`.marc[data-est="${id}"]`)?.classList.toggle("aceso", liga);
function montaLista() {
  const com = porConf(), sem = EST.filter(e => !e.viva), max = com.length ? com[0].conf : 0, n = max <= 110 ? 3 : max <= 185 ? 4 : 5;
  $("#lista-ajuda").textContent = "Quanto maior o número, pior o ar.";
  $("#faixas-topo").replaceChildren(...CAT.slice(0, n).map(c => el("span", {}, el("b", {}, c.nome), `até ${c.ate}`)));
  $("#lista").replaceChildren(...com.map(e => {
    const i = e.conf, c = categoria(i), x = posicao(i, n), fora = retida(e), qual = fora && POL[e.qPub].nome, falta = faltando(e);
    return el("li", {}, el("button", { class: "est linha", type: "button", "data-est": e.id, "aria-pressed": String(e.id === selecionada), onclick: () => escolhe(e.id), onpointerenter: () => acende(e.id, true), onpointerleave: () => acende(e.id, false) },
      el("span", { class: "nome" }, el("b", {}, e.nome), el("small", {}, e.bairro, e.hora !== ULTIMA && `, ${as(e.hora)}`), fora && el("small", { class: "retida" }, `${qual} marcou ${e.pub}, em verificação`), talvezAlto(e) && el("small", { class: "retida" }, `o ${POL[e.qConf].nome} pode estar alto`), falta.length > 0 && el("small", { class: "retida" }, `faltou o ${junta(falta)} nesta hora`)),
      el("span", { class: "trilho" }, CAT.slice(0, n).map(k => el("i", { class: "f" + k.n })), el("span", { class: "ponto f" + c.n + (falta.length ? " parcial" : ""), style: `left:${x}%` }), el("span", { class: "num" + (x > 88 ? " esq" : ""), style: `left:${x}%` }, String(i)), el("span", { class: "vh" }, `, faixa ${c.nome}, definido pelo `)),
      el("span", { class: "quem" }, POL[e.qConf].nome)));
  }), ...sem.map(e => el("li", { class: "fora" }, el("div", { class: "nome" }, el("b", {}, e.nome), el("small", {}, e.bairro)), el("span", {}, !e.hora ? "sem leitura nos últimos 7 dias" : !e.nova ? `sem leitura desde ${horaMin(e.hora)} de ${ddmm(e.hora)}` : BASE.some(p => e.pol[p] != null) ? "sem índice confiável, as leituras estão em verificação" : "sem partículas nem ozônio agora"))));
  const vs = AR.verificacao.filter(v => v.fora !== false); $("#fora-conta").hidden = !vs.length;
  if (vs.length) $("#fora-conta").replaceChildren(el("strong", {}, "Fora da conta, em verificação: "), junta(vs.map(v => `${POL[v.pol].nome} ${deQuem(v.est)} (${CASO[v.tipo] || ""}${haDias(v)})`)), ". ", el("a", { href: "#confianca" }, "Veja por quê"), ".");
  const b = fepamNova(); $("#fepam").hidden = !b;
  if (b) $("#fepam").replaceChildren(el("span", { class: "chip f" + categoria(b.i).n }, `${categoria(b.i).nome}, ${b.i}`), el("span", {}, el("strong", {}, "Fepam, Menino Deus"), `, por ${POL[b.p].nome}, no boletim ${quandoDia(b.d) === "ontem" ? "de ontem" : `de ${ddmm(b.d)}`}. É outra rede, com um número por dia. `, el("a", { href: "#fepam-dias" }, "Compare com as nossas"), "."));
}
function montaDetalhe() {
  const e = estDe(selecionada), cx = $("#detalhe"); if (!e || !Object.keys(e.pol).length) { cx.replaceChildren(); return; }
  const i = e.conf, max = Math.max(...Object.values(e.pol)), n = max <= 72 ? 2 : max <= 110 ? 3 : max <= 185 ? 4 : 5, ver = ORDEM.filter(p => e.pol[p] != null && emVerif(e.id, p));
  cx.replaceChildren(
    el("div", { class: "topo" }, el("h3", {}, `Poluentes ${em(e)}`), i != null && el("span", { class: "chip f" + categoria(i).n }, `${categoria(i).nome}, ${i}`)),
    el("p", { class: "meta" }, `${e.bairro}, região ${e.regiao || "fora do mapa"}. Estação ${e.tipo}.` + (e.nova ? "" : ` Leitura antiga, ${das(e.hora)} de ${ddmm(e.hora)}.`)),
    el("ul", { class: "barras" }, ORDEM.map(p => { const v = e.pol[p]; return el("li", { class: v == null ? "falta" : ver.includes(p) ? "verif" : p === e.qConf ? "maior" : "" },
      el("span", { class: "rot" }, POL[p].nome), el("span", { class: "tr", style: `--ref:${100 / n}%` }, el("i", { style: `width:${v == null ? 0 : posicao(v, n)}%` })),
      el("span", { class: "val" }, v == null ? "" : String(v)), el("span", { class: "expl" }, v == null ? "sem leitura" : ver.includes(p) ? el("span", { class: "tarja" }, "em verificação") : emDuvida(e.id, p) ? el("span", { class: "tarja" }, emDuvida(e.id, p).rotulo) : POL[p].desc)); })),
    el("p", { class: "nota" }, "A linha tracejada marca 40, o fim da faixa Boa. O maior valor define o índice" + (ver.length ? `, sem contar ${junta(ver.map(p => POL[p].nome))}. ` : ". "), ver.length > 0 && el("a", { href: "#confianca" }, "Veja por quê"), ver.length > 0 && "."));
}

const FAIXA_CALOR = { 1: "sem estresse térmico", 2: "estresse moderado", 3: "estresse forte", 4: "estresse muito forte", 5: "estresse extremo" };
const calorDe = r => calorReg.r[r.n], nomeTempo = s => (s || "").toLowerCase().replace(/(^|[\s|])([a-zà-ú])/g, (m, a, b) => a + b.toUpperCase()).replace(/ \| /g, ", ").replace(/ D(a|o|as|os) /g, " d$1 ");
/* O calor da região vale por até 3 horas. Depois disso não é mais "agora". */
const calorAgora = () => !!calorReg.quando && horasEntre(calorReg.quando, quandoISO()) <= 3 && Object.keys(calorReg.r).length > 0;
const descCalor = q => FAIXA_CALOR[q.c] || minus(q.f || "sem faixa");
function montaMapa() {
  const m = MAPA, est = estimado(), s = sv("svg", { viewBox: `0 0 ${m.w} ${m.h}`, role: "group", "aria-label": "Mapa das 17 regiões de Porto Alegre" }), ar = noMapa === "ar", fE = est == null ? 0 : categoria(est).n;
  $$("#seg-mapa button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mapa === noMapa)));
  const risco = id => { const p = sv("pattern", { id, class: "f" + fE, patternUnits: "userSpaceOnUse", width: 9, height: 9, patternTransform: "rotate(45)" }); p.append(sv("rect", { width: 9, height: 9, class: "pf" }), sv("line", { x1: 0, x2: 0, y1: 0, y2: 9, class: "pl" })); return p; };
  const defs = sv("defs"); if (fE) defs.append(risco("risco")); s.append(defs);
  const diz = r => { const e = estDaRegiao(r.n), q = calorDe(r); return ar ? (e ? `Medido, índice ${e.conf}, ${categoria(e.conf).nome}` : est == null ? "Sem leitura" : `Estimado em ${est}, ${categoria(est).nome}`) : q ? `${nf(q.u, 1)} °C, ${descCalor(q)}` : "Sem dado"; };
  m.regioes.forEach(r => {
    const e = estDaRegiao(r.n), q = calorDe(r), nivel = ar ? (e ? categoria(e.conf).n : 0) : q ? q.c : 0;
    const p = sv("path", { d: r.d, class: `rg ${ar ? (e ? "med f" + nivel : "") : nivel ? "cal f" + nivel : ""}${regiao === r.n ? " sel" : ""}`, tabindex: 0, role: "button", "data-reg": r.n, "aria-pressed": String(regiao === r.n), "aria-label": `${r.nome}. ${diz(r)}`, ...(ar && !e && fE ? { style: "fill:url(#risco)" } : {}) });
    const abre = () => escolheRegiao(r.n);
    p.addEventListener("click", abre); p.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); abre(); } });
    p.addEventListener("pointermove", ev => { if (ev.pointerType === "mouse") mostraDica(ev.clientX, ev.clientY, el("div", { class: "t" }, r.nome), el("div", {}, diz(r))); });
    p.addEventListener("pointerleave", escondeDica); s.append(p);
  });
  const sel = s.querySelector(".sel"); if (sel) s.append(sel);
  const nos = ar ? EST.flatMap(e => {
    const c = e.viva ? categoria(e.conf) : null, b = el("button", { class: "marc" + (c ? " f" + c.n : " vazio"), type: "button", "data-est": e.id, "aria-pressed": String(e.id === selecionada), "aria-label": c ? `${e.nome}, índice ${e.conf}, faixa ${c.nome}` : `${e.nome}, sem leitura recente`, style: `left:${e.x}%;top:${e.y}%` }, c ? String(e.conf) : "?");
    const abre = () => { const r = b.getBoundingClientRect(); mostraDica(r.left + r.width / 2, r.top + r.height / 2, el("div", { class: "t" }, e.nome), c ? el("div", {}, el("strong", {}, `${e.conf}, ${c.nome}`)) : el("div", {}, "Sem leitura recente"), c && el("div", {}, `${POL[e.qConf].nome} define o índice${talvezAlto(e) ? " e pode estar alto" : ""}.`), c && difere(e) && el("div", {}, `${POL[e.qPub].nome} marcou ${e.pub}, em verificação.`)); };
    b.addEventListener("click", () => { escolhe(e.id); if (e.n) escolheRegiao(e.n); });
    b.addEventListener("pointerenter", abre); b.addEventListener("pointerleave", escondeDica); b.addEventListener("focus", abre); b.addEventListener("blur", escondeDica);
    return [b, el("span", { class: "marc-nome " + e.lado, style: `left:${e.x}%;top:${e.y}%`, "aria-hidden": "true" }, e.nome)];
  }) : m.regioes.filter(calorDe).map(r => el("span", { class: "rot-cal", "aria-hidden": "true", style: `left:${r.px}%;top:${r.py}%` }, nf(calorDe(r).u, 0) + "°"));
  $("#mapa").replaceChildren(s, el("span", { class: "rio", "aria-hidden": "true" }, "Guaíba"), ...nos);
  $("#mapa-titulo").textContent = ar ? "Ar por região" : "Calor por região";
  $("#mapa-ajuda").textContent = ar ? (ULTIMA ? `Índice ${as(ULTIMA)} de ${ddmm(ULTIMA)}` : "") : calorReg.quando ? `Sensação térmica (UTCI), ${as(calorReg.quando)} de ${ddmm(calorReg.quando)}` : "Sem dado de calor agora";
  const amostra = () => { const a = sv("svg", { viewBox: "0 0 22 15", "aria-hidden": "true" }); const d = sv("defs"); d.append(risco("risco2")); a.append(d, sv("rect", { width: 22, height: 15, fill: "url(#risco2)" })); return a; };
  const niveis = [...new Set(m.regioes.map(r => calorDe(r)?.c).filter(Boolean))].sort(), v = porConf();
  $("#mapa-leg").replaceChildren(...(ar ? [v.length > 0 && el("span", {}, el("i", { class: "q f" + categoria(v[v.length - 1].conf).n }), "Medido por uma estação"), fE > 0 && el("span", {}, amostra(), `Sem estação, estimado em ${est} pela média das outras`)].filter(Boolean)
    : niveis.map(n => el("span", {}, el("i", { class: "q f" + n }), maius(FAIXA_CALOR[n])))));
}
function escolheRegiao(n) { regiao = n; const foco = document.activeElement?.dataset?.reg; montaMapa(); if (foco) document.querySelector(`[data-reg="${foco}"]`)?.focus({ preventScroll: true }); montaCartao(); }
function montaCartao() {
  const r = MAPA.regioes.find(x => x.n === regiao); if (!r) { $("#cartao").replaceChildren(); return; }
  const e = estDaRegiao(r.n), i = e ? e.conf : estimado(), c = i == null ? null : categoria(i), q = calorDe(r), parada = !e && EST.find(x => x.n === r.n), sat = satDaRegiao(r.n), erro = VALID && VALID.regioes;
  $("#cartao").replaceChildren(el("h4", {}, r.nome), el("dl", {},
    el("dt", {}, "Ar"), el("dd", {}, c ? el("span", { class: "chip f" + c.n }, `${c.nome}, ${i}`) : "Sem leitura recente. ", e ? `Medido ${em(e)}.` : c ? `${parada ? `A estação ${parada.nome} está sem leitura recente. ` : ""}Estimado pela média das outras estações${erro ? `, com erro típico de ${nf(erro.erro)} pontos` : ""}. A mais próxima fica a ${nf(distDe(r.n), 1)} km, em média.` : ""),
    q && calorAgora() && el("dt", {}, "Calor"), q && calorAgora() && el("dd", {}, el("span", { class: "chip f" + q.c }, `${nf(q.u, 1)} °C`), `${maius(descCalor(q))}, pela estação de tempo ${nomeTempo(q.e)}${q.k ? `, a ${nf(q.k, 1)} km` : ""}.`),
    sat && el("dt", {}, "Satélite"), sat && el("dd", {}, sat)));
}
/* Lugar da região no mapa de longo prazo, para quem não tem estação por perto. */
function satDaRegiao(n) {
  const R = SAT && (SAT.regioes || []).filter(r => r.pm25 != null).sort((a, b) => b.pm25 - a.pm25), k = R ? R.findIndex(r => r.n === n) : -1; if (k < 0) return null;
  return `${k + 1}º lugar entre as ${R.length} regiões em MP2,5 de longo prazo, com ${nf(R[k].pm25, 1)} µg/m³.`;
}
function montaTabRegioes() {
  const est = estimado(), temCalor = calorAgora(), l = [...MAPA.regioes].sort((a, b) => (temCalor ? (calorDe(b)?.u ?? 0) - (calorDe(a)?.u ?? 0) : 0) || a.nome.localeCompare(b.nome));
  $("#tab-regioes").replaceChildren(el("table", { class: "regs" }, el("thead", {}, el("tr", {}, ["Região", "Ar agora", "Como foi obtido", temCalor && `Calor ${as(calorReg.quando)}`, "Estação de ar mais próxima"].filter(Boolean).map(t => el("th", {}, t)))),
    el("tbody", {}, l.map(r => { const e = estDaRegiao(r.n), i = e ? e.conf : est, q = calorDe(r); return el("tr", {}, el("td", {}, r.nome), el("td", {}, i == null ? "sem leitura" : el("span", { class: "chip f" + categoria(i).n }, `${categoria(i).nome}, ${i}`)), el("td", {}, e ? `Medido ${em(e)}` : i == null ? "" : "Estimado"),
      temCalor && el("td", {}, q ? el("span", { class: "chip f" + q.c }, `${nf(q.u, 1)} °C`) : "", q ? " " + descCalor(q) : "sem dado"), el("td", {}, e ? "na própria região" : `${nf(distDe(r.n), 1)} km, em média`)); }))));
}

/* ---------- 1b. O que fazer e melhor horário ---------- */
/* s: sensação térmica (UTCI) que pede cuidado e que pede para evitar. ar: a partir de que faixa do ar vale cada coisa.
   calor: qual conselho do Protocolo de Calor vem primeiro para esse público. O texto do ar vem da NT 103/2026. */
const PERFIL = {
  todas: { nome: "Todas as pessoas", s: [32, 38], ar: [3, 4] },
  idade: { nome: "Criança, pessoa idosa ou gestante", s: [28, 34], ar: [2, 3], calor: /crianças|idosos|frescos/i },
  doenca: { nome: "Quem tem doença respiratória ou do coração", s: [28, 34], ar: [2, 3], calor: /crônicas|frescos/i },
  trabalho: { nome: "Quem trabalha na rua", s: [28, 34], ar: [2, 4], calor: /trabalho/i, faz: {
    1: ["Siga a rotina de trabalho, com água e pausas."],
    2: ["Ajuste tarefas, horários e pausas para ficar menos tempo em lugar poluído.", "Se tiver tosse, irritação ou cansaço, diminua o esforço."],
    3: ["Reduza o tempo de exposição e faça as pausas em local protegido.", "A máscara não substitui a redução da exposição."],
    4: ["Reorganize as tarefas e faça as pausas em local protegido.", "Se a tarefa na rua for indispensável, considere máscara PFF2 ou N95."],
    5: ["Adie ou interrompa as tarefas na rua.", "Se for indispensável, fique o mínimo possível e use máscara PFF2 ou N95."] } },
  exercicio: { nome: "Quem faz exercício", s: [28, 34], ar: [2, 3], calor: /esforço|evite o sol|suspenda/i, faz: {
    1: ["Pode manter o exercício ao ar livre."],
    2: ["Escolha horários e lugares com menos poluição.", "Se tiver tosse, irritação ou cansaço, diminua o esforço."],
    3: ["Reduza o tempo e a intensidade e faça pausas.", "Evite esforço intenso, mesmo de máscara."],
    4: ["Evite exercício intenso ou longo ao ar livre e prefira ambientes internos."],
    5: ["Não faça exercício ao ar livre."] } },
  escola: { nome: "Escola ou grupo de crianças", s: [28, 34], ar: [2, 3], calor: /atividades|esforço|evite o sol|crianças/i, faz: {
    1: ["Mantenha o recreio e a educação física ao ar livre."],
    2: ["Faça atividades ao ar livre mais curtas e leves, com pausas em local protegido."],
    3: ["Ajuste as atividades ao ar livre e avalie adiar as de esforço intenso, como competições."],
    4: ["Passe as atividades para ambientes internos ou adie."],
    5: ["Suspenda as atividades ao ar livre que não forem essenciais.", "Avalie com a gestão a suspensão das aulas presenciais."] } } };
let perfil = "todas", lugar = null, diaCartao = null;
/* A escolha fica só no aparelho de quem usa. Não vai para o endereço da página nem para nenhum servidor. */
const GUARDA = "cisc-ar-escolha";
try { const g = JSON.parse(localStorage.getItem(GUARDA)); if (g && PERFIL[g.perfil]) { perfil = g.perfil; lugar = Number.isInteger(g.lugar) ? g.lugar : null; } } catch (e) { /* navegador sem memória local */ }
const lembra = () => { try { localStorage.setItem(GUARDA, JSON.stringify({ perfil, lugar })); } catch (e) { /* segue sem guardar */ } };
/* "09h às 15h" vira "9h às 15h" */
const janelaDe = q => (q.janela || "").replace(/\b0(?=\dh)/g, "");
const calorDoDia = d => calor.dias.find(q => q.data === d) || null, calorHoje = () => calorDoDia(hojeISO());

/* Índice em uma hora, sem as leituras em verificação. Vale o medido e, daqui para a frente, o previsto para a estação. */
function arNaEstacao(e, t) {
  if (BASE.some(p => medido(e.id, p, t) != null)) return maior(ORDEM.map(p => medido(e.id, p, t)));
  const i = previsao && previsao.ajustou && t >= AGORA ? previsao.iM.get(t) : null; if (i == null) return null;
  const v = PREV.map(p => subindice(p, previsao.ajus[e.id][p][i])); return v[0] == null || (v[1] == null && v[2] == null) ? null : maior(v);
}
const estacaoEm = n => n == null ? null : EST.find(e => e.n === n) || null;
/* Sem estação na região vale a média das outras, como no mapa. Na cidade toda vale a pior. */
function arNoLugar(n, t) {
  const e = estacaoEm(n), v = e ? arNaEstacao(e, t) : null; if (v != null) return v;
  const l = validos(EST.map(x => arNaEstacao(x, t))); return !l.length ? null : n == null ? Math.max(...l) : l.length >= 3 ? Math.round(media(l)) : null;
}
function arDoDia(n, dia) {
  const e = estacaoEm(n);
  if (dia === 0) {
    const v = n == null ? porConf()[0] : e && e.viva ? e : null, i = v ? v.conf : n == null ? null : estimado(); if (i == null) return null;
    const resto = maior(Array.from({ length: 23 - +AGORA.slice(11, 13) }, (_, k) => arNoLugar(n, somaHoras(AGORA, k + 1)))), sobe = resto != null && categoria(resto).n > categoria(i).n ? resto : null;
    return { i, f: categoria(sobe ?? i).n, txt: (n == null ? `Agora, ${em(v)}, o maior da cidade.` : v ? `Agora, medido ${em(v)}.` : "Agora, estimado pela média das estações.") + (v && talvezAlto(v) ? ` O ${POL[v.qConf].nome} de lá está em verificação e pode estar alto.` : "") + (sobe ? ` Pode chegar a ${sobe}, faixa ${categoria(sobe).nome}, até a noite.` : "") };
  }
  const D = previsao && previsao.dias[1], l = D ? D.todas : [], x = n == null ? D && D.pior : e && l.find(q => q.est.id === e.id), i = x ? x.iqar : n != null && l.length >= 3 ? Math.round(media(l.map(q => q.iqar))) : null;
  return i == null ? null : { i, f: categoria(i).n, txt: x ? `O maior do dia, previsto ${em(x.est)}.` : "O maior do dia, estimado pela média das estações." };
}
/* O calor vem primeiro a partir do nível 3, porque aí ele pesa mais que o ar. */
function blocosDoDia(dia) {
  const P = PERFIL[perfil], d = somaDias(hojeISO(), dia), q = calorDoDia(d), a = arDoDia(lugar, dia), forte = !!q && q.nivel >= 3, l = [];
  if (q) {
    const fim = q.janela && +(/(\d+)h$/.exec(q.janela) || [])[1], passou = dia === 0 && fim && +AGORA.slice(11, 13) >= fim, agora = dia === 0 && lugar != null && calorAgora() && calorReg.r[lugar];
    const dicas = [...(q.publico || [])]; if (P.calor) dicas.sort((x, y) => P.calor.test(y) - P.calor.test(x));
    l.push({ de: "calor", n: q.nivel, chip: `Calor nível ${q.nivel}`, txt: [typeof q.sensacao.max === "number" && `Sensação de até ${nf(q.sensacao.max)} °C`, forte && q.janela && (passou ? `o pior, das ${janelaDe(q)}, já passou` : `pior das ${janelaDe(q)}`)].filter(Boolean).join(", ") + "." + (agora ? ` Agora, ${nf(agora.u)} °C na região.` : ""), dicas: forte ? dicas : dicas.slice(0, 1) });
  }
  if (a) l.push({ de: "ar", n: a.f, chip: `${categoria(a.i).ar}, ${a.i}`, cor: categoria(a.i).n, txt: a.txt,
    dicas: a.f === 1 && forte ? ["O ar não pede cuidado extra."] : (P.faz || CUID)[a.f] instanceof Array ? P.faz[a.f] : CUID[a.f][perfil === "todas" ? "geral" : "sens"].slice(0, forte ? 2 : 3) });
  return forte ? l : l.reverse();
}
const diaDoCartao = () => diaCartao ?? (+AGORA.slice(11, 13) >= 20 ? 1 : 0);
function montaHoje() {
  const dia = diaDoCartao(), l = blocosDoDia(dia);
  $$("#seg-hoje button").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.dia === dia))); $("#sel-lugar").value = lugar ?? ""; $("#sel-perfil").value = perfil;
  $("#hoje-blocos").replaceChildren(...l.map(b => el("div", { class: "bloco" }, el("p", { class: "bl-topo" }, el("span", { class: "chip f" + (b.cor || b.n) }, b.chip), el("span", {}, b.txt)), el("ul", {}, b.dicas.map(t => el("li", {}, t))))),
    ...(l.some(b => b.de === "ar") ? [] : [el("p", { class: "ajuda" }, dia ? "Sem previsão do ar para amanhã." : "Sem leitura recente do ar.")]), ...(l.some(b => b.de === "calor") ? [] : [el("p", { class: "ajuda" }, "Sem previsão de calor para este dia.")]));
}

const H0 = 6, H1 = 21, SITUA = ["Bom", "Cuidado", "Evite"], COR_HORA = [1, 2, 4];
const FATOR = { temporal: ["temporal", "do temporal"], chuva: ["chuva", "da chuva"], toró: ["chuva forte", "da chuva forte"], vento: ["vento", "do vento"], ventania: ["vento forte", "do vento forte"], calor: ["calor", "do calor"], frio: ["frio", "do frio"], sol: ["sol forte", "do sol forte"], ar: ["ar", "do ar"] };
/* Junta calor, sol, chuva, vento e ar de uma hora. O pior deles decide. Os limites estão em "Sobre os dados". */
function avaliaHora(t) {
  const h = calor.horas, i = h ? horasEntre(h.t0, t) : -1; if (i < 0 || h.s[i] == null) return null;
  const P = PERFIL[perfil], q = [], poe = (f, v, a, b, forte = f) => { const n = v == null ? 0 : v >= b ? 2 : v >= a ? 1 : 0; if (n) q.push({ f: n === 2 ? forte : f, n }); }, s = h.s[i], ch = h.ch[i], rj = h.rj[i], uv = h.uv[i], ar = arNoLugar(lugar, t);
  if (ch >= .5 && rj >= 40) q.push({ f: "temporal", n: 2 }); else { poe("chuva", ch, .5, 10, "toró"); poe("vento", rj, 40, 60, "ventania"); }
  poe("calor", s, ...P.s); if (s < 0) q.push({ f: "frio", n: 1 }); poe("sol", uv, 6, 8); poe("ar", ar == null ? null : categoria(ar).n, ...P.ar);
  const n = Math.max(0, ...q.map(x => x.n)); return { n, soma: q.reduce((a, x) => a + x.n, 0), por: q.filter(x => x.n === n).map(x => x.f), s, ch, rj, uv, ar };
}
function horasDoDia(d) { return Array.from({ length: H1 - H0 + 1 }, (_, k) => { const t = somaHoras(d + "T00:00", H0 + k); return { h: H0 + k, t, foi: t < AGORA, r: t < AGORA ? null : avaliaHora(t) }; }); }
/* "antes das 7h", "das 8h às 11h" ou "a partir das 20h" */
const trecho = (a, b, prim) => a === prim && b === H1 ? (prim === H0 ? "em qualquer horário" : "em qualquer horário até a noite") : a === prim ? (prim === H0 ? `antes das ${b + 1}h` : `até as ${b + 1}h`) : b === H1 ? `a partir das ${a}h` : `das ${a}h às ${b + 1}h`;
/* Escolhe as horas com menos problema. Se nenhuma está livre, diz o que ainda pede cuidado. */
function melhorDoDia(l) {
  const v = l.filter(x => x.r); if (!v.length) return null;
  const peso = x => x.r.n * 100 + x.r.soma, min = Math.min(...v.map(peso)), bons = v.filter(x => peso(x) === min), n = bons[0].r.n, js = [];
  bons.forEach(x => { const u = js[js.length - 1]; if (u && u[1] === x.h - 1) u[1] = x.h; else js.push([x.h, x.h]); });
  const maiores = [...js].sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])).slice(0, 2).sort((a, b) => a[0] - b[0]);
  return { n, txt: maiores.map(j => trecho(...j, v[0].h)).join(" ou "), por: junta([...new Set(bons.flatMap(x => x.r.por))].map(f => FATOR[f][1])) };
}
const diasDasHoras = () => { const a = +AGORA.slice(11, 13) > H1 ? 1 : 0; return [a, a + 1]; }, nomeDoDia = n => n === 0 ? "Hoje" : n === 1 ? "Amanhã" : semana(somaDias(hojeISO(), n));
function respostaHoras(dias = diasDasHoras()) {
  return dias.map(n => { const m = melhorDoDia(horasDoDia(somaDias(hojeISO(), n))); return m && { n, nome: nomeDoDia(n), forte: m.n === 2 ? "nenhum horário é bom" : m.txt, fim: m.n ? `, ${m.n === 1 ? "com cuidado " : ""}por causa ${m.por}` : "", curto: m.n === 1 ? ", com cuidado" : "" }; }).filter(Boolean);
}
function montaHoras() {
  const cx = $("#horas"), dias = diasDasHoras().map(n => ({ n, d: somaDias(hojeISO(), n) })).map(x => ({ ...x, l: horasDoDia(x.d) })), tem = dias.filter(x => x.l.some(h => h.r)); cx.hidden = !tem.length; if (!tem.length) return;
  $("#horas-resp").replaceChildren(...respostaHoras().flatMap(x => [`${x.nome}, `, el("strong", {}, x.forte), `${x.fim}. `]));
  const curto = x => x.r ? `${SITUA[x.r.n]}${x.r.por.length ? ", " + junta(x.r.por.map(f => FATOR[f][0])) : ""}` : x.foi ? "Já passou" : "Sem dado";
  const linhasDica = x => [el("div", {}, el("strong", {}, curto(x))), ...(x.r ? [`Sensação de ${nf(x.r.s)} °C`, x.r.uv != null && `Índice UV ${nf(x.r.uv)}`, x.r.ch != null && (x.r.ch >= .1 ? `Chuva de ${nf(x.r.ch, 1)} mm` : "Sem chuva"), x.r.rj != null && `Rajadas de ${nf(x.r.rj)} km/h`, x.r.ar == null ? "Ar sem previsão" : `${categoria(x.r.ar).ar}, ${x.r.ar}`].filter(Boolean).map(t => el("div", {}, t)) : [])];
  $("#hrs").replaceChildren(...tem.flatMap(({ n, d, l }) => {
    const segs = []; l.forEach(x => { const k = x.r ? x.r.n + (x.r.por[0] || "") : x.foi ? "foi" : "sem", u = segs[segs.length - 1]; if (u && u.k === k) u.q++; else segs.push({ k, q: 1, x }); });
    const tr = el("div", { class: "trilha-h", tabindex: 0, role: "img", "aria-label": `${nomeDoDia(n)}, hora a hora, das ${H0}h às ${H1 + 1}h. Use as setas para percorrer ou abra a tabela.` }, segs.map(({ q, x }) => el("span", { class: x.r ? "f" + COR_HORA[x.r.n] : x.foi ? "foi" : "sem", style: `grid-column:span ${q}` }, x.r ? el("span", { class: x.r.n ? "tx" : "tx bom" }, el("b", {}, SITUA[x.r.n]), x.r.por[0] && el("small", {}, FATOR[x.r.por[0]][0])) : el("span", { class: "tx" }, el("small", {}, x.foi ? "já passou" : "sem dado")))));
    let at = l.findIndex(x => x.r);
    const vai = (i, px, py) => { at = i = Math.max(0, Math.min(l.length - 1, i)); const r = tr.getBoundingClientRect(); mostraDica(px ?? r.left + (i + .5) / l.length * r.width, py ?? r.top + 30, el("div", { class: "t" }, `${nomeDoDia(n)}, ${l[i].h}h`), ...linhasDica(l[i])); }, move = ev => { const r = tr.getBoundingClientRect(); vai(Math.floor((ev.clientX - r.left) / r.width * l.length), ev.clientX, ev.clientY); };
    tr.addEventListener("pointermove", move); tr.addEventListener("pointerdown", move); tr.addEventListener("pointerleave", escondeDica); tr.addEventListener("blur", escondeDica);
    tr.addEventListener("keydown", ev => { const q = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (q) { ev.preventDefault(); vai(at + q); } });
    return [el("div", { class: "dia" }, el("b", {}, nomeDoDia(n)), el("span", {}, n < 2 ? `${minus(semana(d))}, ${ddmm(d)}` : ddmm(d))), tr];
  }), el("span", { class: "vazia" }), el("div", { class: "eixo-h", "aria-hidden": "true" }, Array.from({ length: H1 - H0 + 1 }, (_, k) => el("span", {}, k % 2 ? "" : `${H0 + k}h`))));
  $("#horas-nota").textContent = `Junta calor, sol, chuva, vento e ar de cada hora${perfil === "todas" ? "" : `, para ${minus(PERFIL[perfil].nome)}`}${lugar == null ? "" : `, com o ar ${MAPA.regioes.find(r => r.n === lugar)?.nome ? `da região ${MAPA.regioes.find(r => r.n === lugar).nome}` : "da região"}`}.`;
  $("#tab-horas").replaceChildren(el("table", {}, el("thead", {}, el("tr", {}, ["Hora", "Situação", "Sensação", "UV", "Chuva", "Rajadas", "Ar"].map((t, i) => el("th", { class: i > 1 ? "n" : "" }, t)))),
    el("tbody", {}, tem.flatMap(({ n, l }) => l.filter(x => x.r).map(x => el("tr", {}, el("td", {}, `${nomeDoDia(n)}, ${x.h}h`), el("td", {}, el("span", { class: "chip f" + COR_HORA[x.r.n] }, curto(x))), el("td", { class: "n" }, `${nf(x.r.s)} °C`), el("td", { class: "n" }, x.r.uv == null ? "" : nf(x.r.uv)), el("td", { class: "n" }, x.r.ch == null ? "" : `${nf(x.r.ch, 1)} mm`), el("td", { class: "n" }, x.r.rj == null ? "" : `${nf(x.r.rj)} km/h`), el("td", { class: "n" }, x.r.ar == null ? "sem previsão" : String(x.r.ar))))))));
}

/* Texto e imagem com o resumo do dia, para mandar por mensagem. Seguem o lugar e o público escolhidos. */
const ENDERECO = "https://ciscpoa.github.io/Painel_de_Qualidade_do_Ar_e_Sa-de_POA/";
function resumoDoDia() {
  const dia = diaDoCartao(), d = somaDias(hojeISO(), dia), l = blocosDoDia(dia), reg = lugar == null ? null : MAPA.regioes.find(r => r.n === lugar);
  /* No resumo de amanhã o dia vai pelo nome, porque a mensagem pode ser lida só no dia seguinte. */
  return { dia, l, horas: dia ? respostaHoras([1]).map(h => ({ ...h, nome: semana(d) })) : respostaHoras(), titulo: "Ar e calor em Porto Alegre", quando: dia ? `Previsão para ${minus(semana(d))}, ${ddmma(d)}` : `${semana(d)}, ${ddmma(d)}, ${as(ULTIMA && horasEntre(ULTIMA, AGORA) <= HORAS_VELHA ? ULTIMA : AGORA)}`,
    para: [reg && `Região ${reg.nome}`, perfil !== "todas" && PERFIL[perfil].nome].filter(Boolean).join(". ") };
}
function textoDoDia() {
  const r = resumoDoDia();
  return [`*${r.titulo}*`, r.quando, r.para, "", ...r.l.map(b => `*${b.chip}.* ${b.txt}`), "", r.horas.length && "*Melhor horário para sair*", ...r.horas.map(h => `${h.nome}, ${h.forte}${h.fim}.`), r.horas.length && "", "*O que fazer*", ...r.l.flatMap(b => b.dicas).map(t => `• ${t}`), "", `Dados preliminares. ${ENDERECO}`].filter(x => x !== 0).join("\n").replace(/\n{3,}/g, "\n\n");
}
const TINTAS = { 1: ["#dcfce7", "#14532d", "#15803d"], 2: ["#fef3b0", "#633a0c", "#facc15"], 3: ["#ffe6cf", "#8a2f0c", "#f97316"], 4: ["#fee2e2", "#8f1616", "#c81e1e"], 5: ["#f0e4ff", "#581c87", "#6b21a8"] };
async function imagemDoDia() {
  const r = resumoDoDia(), W = 1080, H = 1350, M = 60, c = el("canvas", { width: W, height: H }), g = c.getContext("2d"), T = '"IBM Plex Sans", system-ui, sans-serif', C = '"Public Sans", system-ui, sans-serif';
  await Promise.all([`680 40px ${T}`, `700 40px ${C}`, `400 40px ${C}`].map(f => document.fonts.load(f, "Ação"))).catch(() => {});
  const escreve = (t, x, y, fonte, cor) => { g.font = fonte; g.fillStyle = cor; g.fillText(t, x, y); }, caixa = (x, y, w, h, rr, cor) => { g.fillStyle = cor; g.beginPath(); g.roundRect(x, y, w, h, rr); g.fill(); };
  const quebra = (t, w, fonte) => { g.font = fonte; const ls = []; let a = ""; t.split(" ").forEach(p => { const b = a ? a + " " + p : p; if (a && g.measureText(b).width > w) { ls.push(a); a = p; } else a = b; }); return a ? [...ls, a] : ls; };
  g.fillStyle = "#eef4f5"; g.fillRect(0, 0, W, H);
  const topo = r.para ? 236 : 200, gr = g.createLinearGradient(0, 0, W, topo); gr.addColorStop(0, "#082f3d"); gr.addColorStop(.5, "#0b3b4c"); gr.addColorStop(1, "#006d77"); g.fillStyle = gr; g.fillRect(0, 0, W, topo); g.fillStyle = "#e76f51"; g.fillRect(0, topo, W, 7);
  const marca = $(".cabecalho .marca"); if (marca && marca.complete && marca.naturalWidth) g.drawImage(marca, M, (topo - 118) / 2, 116, 118);
  escreve(r.titulo, M + 146, 96, `680 54px ${T}`, "#f4ffff"); escreve(r.quando, M + 146, 146, `400 33px ${C}`, "#d8eeee"); if (r.para) escreve(quebra(r.para, W - M * 2 - 146, `600 29px ${C}`)[0], M + 146, 192, `600 29px ${C}`, "#d8eeee");
  let y = topo + 43; const lw = (W - M * 2 - 24 * (r.l.length - 1)) / Math.max(1, r.l.length), linhasT = r.l.map(b => quebra(b.txt, lw - 62, `400 27px ${C}`).slice(0, 4)), at = 108 + 35 * Math.max(1, ...linhasT.map(q => q.length));
  r.l.forEach((b, i) => { const [f, t, k] = TINTAS[b.cor || b.n], x = M + i * (lw + 24); caixa(x, y, lw, at, 18, f); caixa(x, y, 12, at, [18, 0, 0, 18], k); escreve(b.chip, x + 36, y + 62, `680 ${r.l.length > 1 ? 45 : 54}px ${T}`, t); linhasT[i].forEach((s, n) => escreve(s, x + 36, y + 106 + n * 35, `400 27px ${C}`, t)); });
  y += at + 30;
  if (r.horas.length) {
    const cab = y + 22; escreve("Melhor horário para sair", M, cab + 14, `680 37px ${T}`, "#0b3b4c"); y = cab + 34;
    r.horas.forEach(h => {
      const hs = horasDoDia(somaDias(hojeISO(), h.n)), x0 = M, w = (W - M * 2) / hs.length; g.font = `400 31px ${C}`; escreve(`${h.nome}, `, x0, y + 36, `400 31px ${C}`, "#17323c"); let x = x0 + g.measureText(`${h.nome}, `).width; escreve(h.forte, x, y + 36, `750 31px ${C}`, "#17323c"); x += g.measureText(h.forte).width; g.font = `400 31px ${C}`; escreve([h.fim, h.curto, ""].find(f => x + g.measureText(f + ".").width <= W - M || !f) + ".", x, y + 36, `400 31px ${C}`, "#17323c");
      hs.forEach((q, i) => { g.fillStyle = q.r ? TINTAS[COR_HORA[q.r.n]][2] : "#d5e0e3"; g.fillRect(x0 + i * w, y + 52, w - 3, 35); });
      y += 100;
    });
    Array.from({ length: H1 - H0 + 1 }, (_, i) => i).filter(i => i % 3 === 0).forEach(i => escreve(`${H0 + i}h`, M + i * (W - M * 2) / (H1 - H0 + 1), y + 14, `400 24px ${C}`, "#49646d"));
    let x = M + 540; [["Bom", 1], ["Cuidado", 2], ["Evite", 4]].reverse().reduce((dir, [t, n]) => { g.font = `600 24px ${C}`; const w = g.measureText(t).width; x = dir - w; escreve(t, x, cab + 12, `600 24px ${C}`, "#49646d"); caixa(x - 34, cab - 8, 24, 20, 4, TINTAS[n][2]); return x - 58; }, W - M);
    y += 34;
  }
  const dicas = r.l.flatMap(b => b.dicas), pe = H - 106; let tam = 36, ls; for (; tam > 23; tam--) { ls = dicas.map(t => quebra(t, W - M * 2 - 34, `400 ${tam}px ${C}`)); if (y + 58 + ls.reduce((a, q) => a + q.length * tam * 1.3 + 10, 0) <= pe - 8) break; }
  escreve("O que fazer", M, y + 36, `680 37px ${T}`, "#0b3b4c"); y += 58;
  ls.forEach(q => { g.fillStyle = "#e76f51"; g.beginPath(); g.arc(M + 9, y + tam * .72, 6.5, 0, 7); g.fill(); q.forEach(s => { escreve(s, M + 34, y + tam, `400 ${tam}px ${C}`, "#17323c"); y += tam * 1.3; }); y += 10; });
  g.fillStyle = "#bdd0d3"; g.fillRect(M, pe, W - M * 2, 2); escreve("ciscpoa.github.io/Painel_de_Qualidade_do_Ar_e_Sa-de_POA", M, pe + 42, `700 27px ${C}`, "#00666d"); escreve("Dados preliminares. CISC, Diretoria de Vigilância em Saúde de Porto Alegre.", M, pe + 78, `400 24px ${C}`, "#49646d");
  return new Promise((ok, erro) => c.toBlob(b => b ? ok(b) : erro(new Error("sem imagem")), "image/png"));
}
/* Enquanto trabalha, o botão mostra o que está acontecendo e depois volta ao nome dele. */
async function comAviso(b, espera, feito, f) {
  const rotulo = b.dataset.rotulo || (b.dataset.rotulo = b.textContent); b.disabled = true; b.textContent = espera;
  try { b.textContent = await f() || feito; } catch (e) { b.textContent = e && e.name === "AbortError" ? rotulo : "Não deu certo, tente de novo"; if (!e || e.name !== "AbortError") console.warn(rotulo, e); }
  setTimeout(() => { b.textContent = rotulo; b.disabled = false; }, 2800);
}
async function mandaImagem() {
  const bl = await imagemDoDia(), nome = `Ar_e_calor_POA_${hojeISO()}.png`, arq = new File([bl], nome, { type: "image/png" });
  /* No celular abre a lista de aplicativos. No computador baixa o arquivo. */
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare && navigator.canShare({ files: [arq] })) { await navigator.share({ files: [arq] }); return "Pronto"; }
  const u = URL.createObjectURL(bl), a = el("a", { href: u, download: nome }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
}
async function copiaTexto() {
  const t = textoDoDia(); try { await navigator.clipboard.writeText(t); } catch (e) { const x = el("textarea", { class: "vh" }); x.value = t; document.body.append(x); x.select(); const ok = document.execCommand("copy"); x.remove(); if (!ok) throw e; }
}
function mudaEscolha() { lembra(); [["o que fazer", montaHoje], ["melhor horário", montaHoras]].forEach(q => seguro(...q)); }

/* ---------- 2. Próximos dias ---------- */
const URL_AR = "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=-30.03&longitude=-51.23&hourly=pm2_5,pm10,ozone,nitrogen_dioxide,aerosol_optical_depth&timezone=America%2FSao_Paulo&past_days=5&forecast_days=5";
const URL_CALOR = PAINEL_CALOR + "dados/previsao.json", URL_REG = PAINEL_CALOR + "dados/estacoes.json";
const PREV = ["o3", "mp25", "mp10", "no2"], JAN = { o3: 8, mp25: 24, mp10: 24, no2: 1 }, ANCORA = 24, HORAS_ANCORA = 8;

async function busca(url, ms) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { signal: c.signal, cache: "no-cache" }); if (!r.ok) throw new Error("HTTP " + r.status); return await r.json(); } finally { clearTimeout(t); }
}
const numeros = a => Array.isArray(a) ? a.map(v => typeof v === "number" && isFinite(v) && v >= 0 ? v : null) : null;
function confereAr(s) {
  if (!s || !Array.isArray(s.hora) || s.hora.length < 144 || PREV.some(p => !s[p] || s[p].length !== s.hora.length) || s.o3.filter(v => v != null).length < 120) throw new Error("previsão do ar fora do formato");
  return s;
}
const lerAr = j => { const h = j && j.hourly; return confereAr({ hora: h && h.time, mp25: numeros(h && h.pm2_5), mp10: numeros(h && h.pm10), o3: numeros(h && h.ozone), no2: numeros(h && h.nitrogen_dioxide), aod: numeros(h && h.aerosol_optical_depth), buscado_em: agoraISO() }); };
/* Sensação, sol, chuva e rajada de cada hora, para a conta do melhor horário. A chuva é a média dos dois modelos. */
function lerHoras(h) {
  const n = h && Array.isArray(h.tempo) && Array.isArray(h.sensacao) ? Math.min(72, h.tempo.length) : 0; if (n < 24 || horasEntre(h.tempo[0], h.tempo[n - 1]) !== n - 1) return null;
  const v = (k, i) => h[k] && typeof h[k][i] === "number" ? h[k][i] : null, lista = f => Array.from({ length: n }, (_, i) => f(i));
  return { t0: h.tempo[0], s: lista(i => v("sensacao", i)), uv: lista(i => v("uv", i)), rj: lista(i => v("rajadas", i)), ch: lista(i => { const q = validos([v("chuva_ecmwf", i), v("chuva_gfs", i)]); return q.length ? media(q) : null; }) };
}
function lerCalor(j) {
  const d = (j && Array.isArray(j.dias) ? j.dias : []).filter(x => x && /^\d{4}-\d\d-\d\d$/.test(x.data) && x.nivel >= 1 && x.nivel <= 5);
  if (!d.length) throw new Error("sem dias"); return { gerado_em: j.gerado_em, horas: lerHoras(j.horario), dias: d.map(x => ({ data: x.data, nivel: x.nivel, sensacao: { max: x.sensacao && x.sensacao.max }, janela: x.janela, publico: x.publico })) };
}
function lerReg(j) {
  const nivel = t => /extremo por calor/i.test(t) ? 5 : /muito forte por calor/i.test(t) ? 4 : /forte por calor/i.test(t) ? 3 : /moderado por calor/i.test(t) ? 2 : /^sem estresse/i.test(t) ? 1 : 0;
  const r = {}; j.territorios.features.forEach(f => { const q = f.properties; if (typeof q.utci_c === "number") r[q.NUM] = { u: q.utci_c, f: q.faixa_utci, c: nivel(q.faixa_utci || ""), e: q.estacao_referencia, k: q.distancia_estacao_km }; });
  if (Object.keys(r).length < 10) throw new Error("sem regiões"); return { quando: j.atualizado_em.slice(0, 16), r };
}

/* Horas em texto local ("2026-12-22T13:00"). Porto Alegre não tem horário de verão.
   Dado mínimo do guia do MMA (2026). Média de 24 h pede 2/3 das horas, a de 8 h pede 3/4. */
function movel(a, i, n) {
  if (n === 1) return a[i]; if (i - n + 1 < 0) return null;
  let s = 0, q = 0; for (let k = i - n + 1; k <= i; k++) if (a[k] != null) { s += a[k]; q++; }
  return q >= n * (n === 24 ? 2 / 3 : 3 / 4) ? s / q : null;
}
/* Só entra o que passou na conferência. */
const medido = (est, p, hora) => { const i = POS.get(hora); return i == null || emVerif(est, p, hora) ? null : HIST.series[est][p][i]; };

/* Regra da Agência Europeia do Ambiente. Compara estação e CAMS na mesma hora dos 4 dias
   anteriores e exige ao menos 3. No ozônio usa a razão, nos demais a diferença. A razão é entre as
   médias dos dias. A média das razões de cada dia dava alarme falso quando o CAMS previa ozônio quase zero. */
function fatores(est, p, mod, iM, base) {
  return Array.from({ length: 24 }, (_, h) => {
    let n = 0, O = 0, M = 0;
    for (let d = 1; d <= 4; d++) {
      const t = somaHoras(base + "T00:00", h - 24 * d), o = concDe(p, medido(est, p, t)), m = iM.has(t) ? mod[p][iM.get(t)] : null;
      if (o != null && m != null) { n++; O += o; M += m; }
    }
    return n < 3 ? null : p !== "o3" ? (O - M) / n : M > 0 ? O / M : null;
  });
}
const aplica = (p, m, f) => m == null || f == null ? null : p === "o3" ? m * f : Math.max(0, m + f);
/* SO₂ e CO não têm previsão na regra europeia. Entram no índice do dia só com o que já foi medido. */
const medidoSemPrev = (e, d) => Object.fromEntries(["so2", "co"].map(p => [p, maior(Array.from({ length: 24 }, (_, h) => medido(e.id, p, somaHoras(d + "T00:00", h))))]));

function calcula(s, agora) {
  const base = agora.slice(0, 10), iM = new Map(s.hora.map((t, i) => [t, i])), iA = iM.get(agora), i0 = iM.get(base + "T00:00");
  if (iA == null || i0 == null || !iM.has(somaHoras(agora, 24))) throw new Error("a previsão não cobre a hora atual");
  const mod = Object.fromEntries(PREV.map(p => [p, s[p].map((_, i) => movel(s[p], i, JAN[p]))])), ajus = {};
  EST.forEach(e => { ajus[e.id] = {}; PREV.forEach(p => {
    const f = fatores(e.id, p, mod, iM, base), regra = i => aplica(p, mod[p][i], f[+s.hora[i].slice(11, 13)]); let u = -1, dif = 0;
    /* A média de 24 horas das partículas não salta de uma hora para a outra. A previsão parte da última leitura e volta à regra aos poucos. */
    if (JAN[p] === 24) for (let i = iA; i > iA - HORAS_ANCORA && u < 0; i--) { const o = concDe(p, medido(e.id, p, s.hora[i])), r = o == null ? null : regra(i); if (r != null) { u = i; dif = o - r; } }
    ajus[e.id][p] = s.hora.map((t, i) => { if (i < i0 || i > iA + 48) return null; const r = regra(i); return r == null || u < 0 || i < u ? r : Math.max(0, r + dif * Math.exp((u - i) / ANCORA)); });
  }); });
  const horas = d => s.hora.flatMap((t, i) => t.startsWith(d) ? [i] : []);
  /* Índice do dia em cada estação, o maior valor hora a hora. A hora já medida vale mais que a prevista. */
  const doDia = (e, d) => {
    const ix = horas(d), val = (p, i) => medido(e.id, p, s.hora[i]) ?? subindice(p, ajus[e.id][p][i]), sub = {};
    PREV.forEach(p => { const v = validos(ix.map(i => val(p, i))); sub[p] = v.length >= 16 ? Math.max(...v) : null; });
    if (sub.o3 == null || (sub.mp25 == null && sub.mp10 == null)) return null;
    if (d === base) Object.assign(sub, medidoSemPrev(e, d));
    const quem = ORDEM.filter(p => sub[p] != null).reduce((a, p) => sub[p] > sub[a] ? p : a);
    return { est: e, sub, quem, iqar: sub[quem] };
  };
  const bruto = d => { const ix = horas(d), o = validos(ix.map(i => mod.o3[i])); return { o3: o.length >= 16 ? Math.max(...o) : null, mp25: ix.length === 24 ? mod.mp25[ix[23]] : null }; };
  const ref = bruto(base), tend = (a, b) => a == null || !b ? null : a / b > 1.2 ? 1 : a / b < .8 ? -1 : 0;
  const dias = [0, 1, 2, 3, 4].map(n => {
    const d = somaDias(base, n), r = n < 2 ? validos(EST.map(e => doDia(e, d))) : [], b = bruto(d);
    return { data: d, n, pior: r.length ? r.reduce((a, x) => x.iqar > a.iqar ? x : a) : null, todas: r, tend: n ? { o3: tend(b.o3, ref.o3), mp25: tend(b.mp25, ref.mp25) } : null };
  });
  const ajustou = !!dias[1].pior;
  if (!ajustou) EST.forEach(e => PREV.forEach(p => ajus[e.id][p].fill(null)));
  return { ...s, mod, ajus, dias, base, iA, i0, iM, ajustou };
}
/* Sem previsão, hoje ainda mostra o que já foi medido. */
function medidoNoDia(d) {
  const l = EST.map(e => { const sub = medidoSemPrev(e, d); PREV.forEach(p => { sub[p] = maior(Array.from({ length: 24 }, (_, h) => medido(e.id, p, somaHoras(d + "T00:00", h)))); }); if (!BASE.some(p => sub[p] != null)) return null; const quem = ORDEM.filter(p => sub[p] != null).reduce((a, p) => sub[p] > sub[a] ? p : a); return { est: e, quem, iqar: sub[quem] }; }).filter(Boolean);
  return l.length ? l.reduce((a, x) => x.iqar > a.iqar ? x : a) : null;
}

/* Margem que cobriu oito de cada dez dias do último ano. Hoje ela não desce abaixo do que já foi medido. */
function margemDe(n, i) {
  const M = VALID && VALID.margem, q = M && previsao && previsao.ajustou && (n === 0 ? M.hoje : n === 1 ? M.amanha : null); if (!q) return null;
  const a = Math.max(n ? 0 : (medidoNoDia(hojeISO()) || { iqar: 0 }).iqar, i + q[0]), b = i + q[1]; return b - a >= 4 ? [a, b] : null;
}
/* Quanto o vento espalha a poluição no dia, pela previsão do ECMWF. */
const SOPRO = { 1: "vento espalha pouco", 2: "vento espalha em parte", 3: "vento espalha bem" }, sopro = d => AR.vento && AR.vento.dias.find(x => x.d === d) || null;
const DIR = { "1": ["↑", "sobe", "sobem"], "0": ["→", "estável", "estáveis"], "-1": ["↓", "cai", "caem"] };
function celulaAr(d) {
  const k = d.pior || (d.data === hojeISO() ? medidoNoDia(d.data) : null), s = sopro(d.data), v = s && el("span", { class: "ln" }, SOPRO[s.n]);
  if (k) {
    const c = categoria(k.iqar), mg = d.pior && margemDe(d.n, k.iqar);
    return el("div", { class: "cel f" + c.n }, el("span", { class: "vh" }, "Ar: "), el("b", {}, c.nome), el("span", { class: "ln" }, `índice até\u00a0${k.iqar}, ${POL[k.quem].nome}`), mg && el("span", { class: "ln" }, `pode ir de ${mg[0]} a\u00a0${mg[1]}`), el("span", { class: "ln" }, d.pior ? em(k.est) : `medido até ${horaMin(ULTIMA)}`), v);
  }
  const t = d.tend, txt = (v, nome, j) => v == null ? null : `${DIR[v][0]} ${nome} ${DIR[v][j]}`;
  if (!t || (t.o3 == null && t.mp25 == null)) return el("div", { class: "cel tend" }, el("span", { class: "vh" }, "Ar: "), el("b", {}, previsao ? (d.n ? "Sem dado" : "Sem índice") : "Sem previsão"), el("span", { class: "ln" }, !previsao ? "a previsão não respondeu" : d.n ? "a previsão não chega a este dia" : "falta histórico das estações"), v);
  return el("div", { class: "cel tend" }, el("span", { class: "vh" }, "Ar, tendência: "), el("b", {}, txt(t.o3, "Ozônio", 1) || txt(t.mp25, "Partículas", 2)), t.o3 != null && t.mp25 != null && el("span", { class: "ln" }, txt(t.mp25, "Partículas", 2)), el("span", { class: "ln" }, "frente a hoje"), v);
}
const nomeDia = (d, i) => (i ? minus(semana(d)) : semana(d)) + ` (${ddmm(d)})`;
function montaDias() {
  const flag = [], hojeD = hojeISO(), dias = previsao ? previsao.dias : [0, 1, 2, 3, 4].map(n => ({ data: somaDias(hojeD, n), n, pior: null, tend: null }));
  $("#grade-dias").replaceChildren(el("li", { "aria-hidden": "true" }, el("span"), el("span", { class: "cab" }, "Ar"), el("span", { class: "cab" }, "Calor")),
    ...dias.map(d => {
      const q = calor.dias.find(c => c.data === d.data), cat = d.pior && categoria(d.pior.iqar), junto = !!(q && cat && q.nivel >= 3 && cat.n >= 2), hoje = d.data === hojeD;
      if (junto) flag.push({ d, q, cat });
      return el("li", {}, el("div", { class: "data" }, el("b", {}, hoje ? "Hoje" : semana(d.data)), el("span", {}, hoje ? `${minus(semana(d.data))}, ${ddmm(d.data)}` : ddmm(d.data))), celulaAr(d),
        el("div", { class: "cel" + (q ? " f" + q.nivel : " tend") }, el("span", { class: "vh" }, "Calor: "), el("b", {}, q ? "Nível " + q.nivel : "Sem dado"), el("span", { class: "ln" }, q && q.sensacao && typeof q.sensacao.max === "number" ? `sensação até ${nf(q.sensacao.max)}\u00a0°C` : "")),
        junto && el("div", { class: "juntou" }, "Calor e ar juntos"));
    }));
  const parados = dias.map(d => sopro(d.data)).filter(s => s && s.n === 1).map(s => s.d === hojeD ? "hoje" : s.d === somaDias(hojeD, 1) ? "amanhã" : `em ${ddmm(s.d)}`);
  $("#parado").hidden = !parados.length; $("#parado").replaceChildren(el("strong", {}, `Ar mais parado ${junta(parados)}.`), " Com pouco vento, a poluição se acumula perto do chão e as partículas finas costumam subir.");
  const cx = $("#juntos"), quentes = diasQuentes().filter(q => dias.some(d => d.data === q.data)); cx.hidden = false;
  if (!flag.length) {
    const so = quentes.length > 0 && [el("p", {}, `${junta(quentes.map((q, i) => nomeDia(q.data, i)))} ${quentes.length > 1 ? "estão" : "está"} em nível ${junta([...new Set(quentes.map(q => String(q.nivel)))])} no Protocolo de Calor. ${(quentes[0].publico || [])[0] || ""} Veja a orientação completa no `, ligacao(PAINEL_CALOR, "Painel de Sensação Térmica"), ".")];
    const ar = previsao && previsao.ajustou && calor.dias.length > 0 && el("p", {}, `Ar pior e calor forte não se juntam hoje nem amanhã. O aviso conjunto aparece com calor nível 3 ou mais e ar fora da faixa Boa no mesmo dia.`);
    if (!so && !ar) { cx.hidden = true; return; }
    cx.replaceChildren(...[el("h3", {}, so ? "O calor sozinho já pede cuidado" : "Sem calor e ar pior juntos por enquanto"), ...(so || []), ar].filter(Boolean)); return;
  }
  const pior = flag.reduce((a, b) => b.q.nivel * 10 + b.cat.n > a.q.nivel * 10 + a.cat.n ? b : a);
  cx.replaceChildren(el("h3", {}, "Calor forte e ar pior no mesmo dia"),
    el("p", {}, `${junta(flag.map((f, i) => nomeDia(f.d.data, i)))} ${flag.length > 1 ? "juntam" : "junta"} calor nível 3 ou mais e ar fora da faixa Boa, ${em(pior.d.pior.est)}.` + (pior.q.janela ? ` ${maius(naSemana(pior.d.data))}, o horário mais crítico do calor vai das ${janelaDe(pior.q)}.` : "")),
    el("dl", {}, el("div", {}, el("dt", {}, `Pelo calor, nível ${pior.q.nivel}`), el("dd", {}, (pior.q.publico || [])[0] || "Siga o Protocolo de Calor.")),
      el("div", {}, el("dt", {}, `Pelo ar, faixa ${pior.cat.nome}`), el("dd", {}, CUID[pior.cat.n].junto)),
      el("div", {}, el("dt", {}, "Janelas"), el("dd", {}, "Se precisar fechar a casa nas horas de mais poluição, garanta ventilação e um lugar fresco."))));
}

const GRAF = { o3: ["Ozônio (O₃)", "Média de 8 horas, em µg/m³."], mp25: ["MP2,5", "Média de 24 horas, em µg/m³."], mp10: ["MP10", "Média de 24 horas, em µg/m³."], no2: ["NO₂", "Valor de cada hora, em µg/m³."] };
function notaGrafico(p, e, med) {
  if (emVerif(e.id, p)) return `O ${POL[p].nome} ${de(e)} está em verificação e ficou fora da previsão.`;
  const s = previsao, d0 = somaHoras(s.base + "T00:00", -96), dias = [0, 1, 2, 3].map(n => somaHoras(d0, n * 24).slice(0, 10)), A = [], B = [];
  dias.forEach(d => { const ix = s.hora.flatMap((t, i) => t.startsWith(d) && med[i] != null && s.mod[p][i] != null ? [i] : []); if (ix.length < 12) return; const f = JAN[p] === 24 ? media : l => Math.max(...l); A.push(f(ix.map(i => med[i]))); B.push(f(ix.map(i => s.mod[p][i]))); });
  if (A.length < 3) return "Faltam dias com leitura para comparar a estação com o CAMS.";
  return `Nos 4 dias antes de ${ddmm(s.base)}, ${JAN[p] === 24 ? "a média ficou em" : "o pico do dia ficou, em média, em"} ${nf(media(A))} µg/m³ na estação e ${nf(media(B))} no CAMS.` + (s.ajustou ? " O ajuste corrige essa diferença com a média desses dias" + (JAN[p] === 24 ? " e parte da última leitura." : ", por isso a linha azul pode não emendar na última leitura.") : "");
}
function montaGrafico() {
  if (!previsao) { $("#caixa-graf").hidden = true; return; } $("#caixa-graf").hidden = false;
  const p = poluente, s = previsao, e = estDe(estGraf) || EST[0], box = $("#graf"), a0 = Math.max(0, s.i0 - 96), N = s.hora.length - a0;
  const med = s.hora.map(t => concDe(p, medido(e.id, p, t))), cams = s.mod[p], iFim = med.reduce((a, v, i) => v != null ? i : a, -1), ajus = s.ajus[e.id][p].map((v, i) => i >= iFim ? v : null);
  $("#graf-titulo").textContent = `${GRAF[p][0]} ${em(e)}`; $("#graf-ajuda").textContent = GRAF[p][1] + " O medido foi convertido do índice que a rede publica."; $("#graf-nota").textContent = notaGrafico(p, e, med);
  $("#graf-legenda").replaceChildren(...[[med, "med", "medido na estação"], [ajus, "ajus", "previsão ajustada, até 48 horas"], [cams, "hora", "CAMS sem ajuste"]].filter(q => validos(q[0]).length).map(q => el("span", {}, el("i", { class: q[1] }), q[2])));
  $$("#seg-pol button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.pol === p))); $("#sel-est").value = e.id;
  box.hidden = emTabela; $("#graf-legenda").hidden = emTabela; $("#graf-tabela").hidden = !emTabela;
  const bt = $("#btn-tabela"); bt.textContent = emTabela ? "Ver em gráfico" : "Ver em tabela"; bt.setAttribute("aria-pressed", String(emTabela));
  const quando = t => `${semana(t)}, ${ddmm(t)}, ${+t.slice(11, 13)}h`;
  if (emTabela) {
    $("#graf-tabela").replaceChildren(el("table", {}, el("thead", {}, el("tr", {}, el("th", {}, "Dia e hora"), el("th", { class: "n" }, "Medido"), el("th", { class: "n" }, "Ajustado"), el("th", { class: "n" }, "CAMS"), el("th", {}, "Faixa"))),
      el("tbody", {}, s.hora.slice(a0).map((t, k) => { const i = a0 + k, v = med[i] ?? ajus[i], q = z => z == null ? "" : nf(z, 1); return el("tr", {}, el("td", {}, quando(t)), el("td", { class: "n" }, q(med[i])), el("td", { class: "n" }, q(ajus[i])), el("td", { class: "n" }, q(cams[i])), el("td", {}, v == null ? "" : categoria(subindice(p, v)).nome)); }))));
    return;
  }
  if (!box.clientWidth) return;
  const W = Math.max(260, box.clientWidth), fino = W < 620, H = fino ? 280 : 340, m = { t: 26, r: 10, b: 30, l: 40 }, L = LIM[p];
  const todos = validos([...med, ...cams, ...ajus]), alto = Math.max(L[0] * 1.15, Math.max(...todos) * 1.14), passo = [5, 10, 20, 25, 50, 100, 200].find(q => alto / q <= 6) || 400, Y = Math.ceil(alto / passo) * passo;
  const x = i => m.l + (i - a0) / (N - 1) * (W - m.l - m.r), y = v => H - m.b - v / Y * (H - m.t - m.b);
  const svg = sv("svg", { viewBox: `0 0 ${W} ${H}`, height: H, tabindex: 0, role: "img", "aria-label": `${GRAF[p][0]} ${em(e)}, medido e previsto. Use as setas para percorrer as horas, ou veja em tabela.` });
  if (validos(ajus).length) { const xa = x(s.iA), xb = x(Math.min(s.hora.length - 1, s.iA + 48)); svg.append(sv("rect", { x: xa, y: m.t, width: xb - xa, height: H - m.t - m.b, fill: "var(--selecao)" })); if (!fino) svg.append(sv("text", { class: "ref", x: (xa + xb) / 2, y: m.t - 8, "text-anchor": "middle" }, "48 horas com ajuste")); }
  for (let v = 0; v <= Y; v += passo) svg.append(sv("line", { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: v ? "var(--grade)" : "var(--eixo)" }), sv("text", { class: "tick", x: m.l - 8, y: y(v) + 4.5, "text-anchor": "end" }, nf(v)));
  for (let i = a0; i < s.hora.length; i += 24) { const d = s.hora[i].slice(0, 10), b = Math.min(s.hora.length - 1, i + 24); if (i > a0) svg.append(sv("line", { x1: x(i), x2: x(i), y1: m.t, y2: H - m.b + 6, stroke: "var(--eixo)" })); svg.append(sv("text", { x: (x(i) + x(b)) / 2, y: H - 9, "text-anchor": "middle" }, fino ? d.slice(8) : W < 900 ? ddmm(d) : `${semana(d).slice(0, 3).toLowerCase()} ${ddmm(d)}`)); }
  const rot = [], postos = [], lims = L.slice(0, 2).map((v, k) => ({ v, k, lg: mede(`${CAT[k].nome} até ${v}`, "400 12.5px") })).filter(q => q.v < Y);
  const pisa = dir => lims.reduce((n, q) => n + [med, cams, ajus].reduce((c, a) => c + a.filter((v, i) => v != null && i >= a0 && Math.abs(y(v) - (y(q.v) - 10)) < 9 && (dir ? x(i) > W - m.r - 8 - q.lg : x(i) < m.l + 8 + q.lg)).length, 0), 0), dir = pisa(true) <= pisa(false);
  lims.forEach(({ v, k, lg }) => { svg.append(sv("line", { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: "var(--tinta2)", "stroke-width": 1.5, "stroke-dasharray": "6 4" })); rot.push(sv("text", { class: "ref", x: dir ? W - m.r - 4 : m.l + 6, y: y(v) - 6, "text-anchor": dir ? "end" : "start" }, `${CAT[k].nome} até ${v}`)); postos.push([dir ? W - m.r - 4 - lg / 2 : m.l + 6 + lg / 2, y(v) - 6, lg]); });
  svg.append(sv("line", { x1: x(s.iA), x2: x(s.iA), y1: m.t, y2: H - m.b, stroke: "var(--tinta2)", "stroke-width": 1.5 }));
  svg.append(sv("text", { class: "ref", x: x(s.iA) + (fino ? 0 : -6), y: m.t - 8, "text-anchor": fino ? "middle" : "end" }, CONGELADO ? `${+s.hora[s.iA].slice(11, 13)}h de ${ddmm(s.hora[s.iA])}` : "agora"));
  const traco = a => { let d = "", on = false; for (let i = a0; i < s.hora.length; i++) { const v = a[i]; if (v == null) { on = false; continue; } d += (on ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); on = true; } return d; };
  [[cams, "var(--contexto)", 1.5], [ajus, "var(--ajus)", 2.5], [med, "var(--med)", 2.5]].forEach(([a, cor, w]) => svg.append(sv("path", { d: traco(a), fill: "none", stroke: cor, "stroke-width": w, "stroke-linejoin": "round", "stroke-linecap": "round" })));
  /* Rótulo direto no ponto mais alto de cada linha. */
  [[med, "medido", "var(--med)"], [ajus, "ajustado", "var(--ajus)"], [cams, "CAMS", "var(--contexto)"]].forEach(([a, nome, cor]) => {
    let k = -1; for (let i = a0; i < s.hora.length; i++) if (a[i] != null && (k < 0 || a[i] > a[k])) k = i; if (k < 0) return;
    const texto = `${nome} ${nf(a[k])}`, larg = mede(texto, "750 14px"), tx = Math.min(W - m.r - larg / 2, Math.max(m.l + larg / 2, x(k))), livre = y(a[k]) - 10; let ty = livre;
    const bate = () => postos.find(q => Math.abs(q[0] - tx) < (q[2] + larg) / 2 && Math.abs(q[1] - ty) < 16), corta = () => lims.find(q => y(q.v) > ty - 14 && y(q.v) < ty + 5);
    for (let n = 0; n < 8; n++) { const q = bate(), c = corta(); if (!q && !c) break; ty = q ? q[1] - 16.5 : y(c.v) - 7; }
    svg.append(sv("circle", { cx: x(k), cy: y(a[k]), r: 4.5, fill: cor, stroke: "var(--superficie)", "stroke-width": 2 }));
    /* Se o rótulo só cabe longe do ponto, fica de fora. A legenda e a dica já dizem o valor. */
    if (livre - ty > 26 || ty < 12) return;
    postos.push([tx, ty, larg]); rot.push(sv("text", { class: "pico", x: tx, y: ty, "text-anchor": "middle" }, texto));
  });
  svg.append(...rot);
  const guia = sv("line", { y1: m.t, y2: H - m.b, stroke: "var(--tinta2)", visibility: "hidden" }); svg.append(guia);
  let atual = s.iA;
  const vai = (i, cx, cy) => {
    atual = i = Math.max(a0, Math.min(s.hora.length - 1, i)); guia.setAttribute("x1", x(i)); guia.setAttribute("x2", x(i)); guia.setAttribute("visibility", "visible");
    const r = svg.getBoundingClientRect(), v = med[i] ?? ajus[i] ?? cams[i], ln = (a, cl, nome) => a[i] != null && el("div", { class: "l" }, el("i", { class: cl }), el("strong", {}, nf(a[i], 1)), nome);
    mostraDica(cx ?? r.left + x(i), cy ?? r.top + y(v ?? 0), el("div", { class: "t" }, quando(s.hora[i])), ln(med, "med", "medido"), ln(ajus, "ajus", "ajustado"), ln(cams, "hora", "CAMS sem ajuste"));
  };
  const sai = () => { guia.setAttribute("visibility", "hidden"); escondeDica(); };
  const move = ev => { const r = svg.getBoundingClientRect(); vai(a0 + Math.round(((ev.clientX - r.left) * W / r.width - m.l) / (W - m.l - m.r) * (N - 1)), ev.clientX, ev.clientY); };
  svg.addEventListener("pointermove", move); svg.addEventListener("pointerdown", move); svg.addEventListener("pointerleave", sai); svg.addEventListener("blur", sai);
  svg.addEventListener("keydown", ev => { const q = { ArrowRight: 1, ArrowLeft: -1, PageDown: 24, PageUp: -24 }[ev.key]; if (q) { ev.preventDefault(); vai(atual + q); } });
  box.replaceChildren(svg);
}
function montaEstado() {
  const cx = $("#estado"), g = calor.gerado_em ? ` Calor do Painel de Sensação Térmica, previsão gerada em ${ddmm(calor.gerado_em)} ${as(calor.gerado_em)}.` : "";
  if (!previsao) { cx.replaceChildren(el("p", {}, el("strong", {}, "A previsão do ar não está disponível agora."), ` O painel tenta de novo a cada 10 minutos. O que já foi medido aparece normalmente.${g}`), !CONGELADO && el("button", { type: "button", onclick: () => recarrega(true) }, "Tentar agora")); return; }
  const de = somaHoras(previsao.base + "T00:00", -96), ate = somaHoras(previsao.base + "T00:00", -24), b = previsao.buscado_em;
  cx.replaceChildren(el("p", {}, el("strong", {}, previsao.ajustou ? "Previsão do CAMS ajustada pelas estações." : "Previsão sem ajuste local, só com a tendência."),
    (b ? ` Buscada ${as(b)} de ${ddmm(b)}` : "") + (previsao.ajustou ? ` e corrigida com as leituras de ${ddmm(de)} a ${ddmm(ate)}.` : `. A regra pede leituras em ao menos 3 dos 4 dias anteriores.`) + g));
}

/* ---------- 3. O que fazer (resumo da NT 103/2026, itens 4 a 6) ---------- */
const CUID = {
  1: { conc: "MP2,5 até 15 µg/m³", geral: ["Mantenha as atividades de sempre, inclusive ao ar livre.", "Prefira caminhos longe de trânsito pesado e de queima de lixo.", "Beba água ao longo do dia, respeitando restrição médica se houver."],
    sens: ["Mantenha o acompanhamento e os tratamentos.", "Se aparecer sintoma, procure orientação, mesmo com o ar bom."],
    rede: ["Acompanhar o índice e a previsão.", "Mapear as populações prioritárias e as UBS de cada área.", "Antecipar as orientações se houver previsão de piora."] },
  2: { junto: "Grupos sensíveis devem preferir atividades ao ar livre mais curtas e leves, com pausas em local protegido.", conc: "MP2,5 acima de 15 e até 50 µg/m³", geral: ["Escolha locais e horários com menos poluição para se exercitar e se deslocar.", "Se tiver tosse, irritação ou cansaço, diminua o esforço.", "Evite fontes de fumaça e poluição dentro de casa."],
    sens: ["Prefira atividades ao ar livre mais curtas e leves, com pausas em local protegido.", "Mantenha os remédios à mão e siga o plano de cuidados."],
    rede: ["Reforçar a comunicação sobre sintomas e onde buscar orientação.", "Preparar as equipes da atenção primária.", "Articular com educação, assistência social, meio ambiente e defesa civil."] },
  3: { junto: "Grupos sensíveis devem adiar o exercício ao ar livre, inclusive brincadeiras e educação física, ou levar para um local com ar melhor.", conc: "MP2,5 acima de 50 e até 75 µg/m³", geral: ["Reduza o tempo e a intensidade do exercício ao ar livre e faça pausas.", "Dê preferência a ambientes com ar melhor.", "A máscara não substitui a redução da exposição."],
    sens: ["Adie o exercício ao ar livre, inclusive brincadeiras e educação física, ou leve para um local com ar melhor.", "Fique menos tempo em áreas poluídas."],
    rede: ["Intensificar o monitoramento e organizar o acolhimento na atenção primária.", "Avaliar a capacidade das UBS e o estoque de medicamentos.", "Orientar escolas e eventos a ajustar as atividades ao ar livre.", "Avaliar o adiamento de atividades de esforço intenso, como competições."] },
  4: { junto: "Grupos sensíveis devem evitar atividades ao ar livre, inclusive brincadeiras e educação física.", conc: "MP2,5 acima de 75 e até 125 µg/m³", geral: ["Evite atividade intensa ou longa ao ar livre e prefira ambientes internos.", "Se o deslocamento for indispensável, considere máscara PFF2 ou N95."],
    sens: ["Evite atividades ao ar livre, inclusive brincadeiras e educação física.", "Mantenha os tratamentos e reforce o acompanhamento.", "Peça apoio para se deslocar se o ar dentro de casa estiver ruim."],
    rede: ["Ampliar o acompanhamento das pessoas mais suscetíveis e avaliar a capacidade das UBS.", "Orientar escolas e eventos a passar atividades para ambientes internos ou adiar.", "Adotar medidas de proteção no trabalho, junto com a Saúde do Trabalhador."] },
  5: { junto: "Ninguém deve fazer exercício ao ar livre. Limite os deslocamentos.", conc: "MP2,5 acima de 125 e até 300 µg/m³", geral: ["Evite qualquer exercício ao ar livre e limite os deslocamentos.", "Se sair for indispensável, fique o mínimo possível e use máscara PFF2 ou N95.", "Planeje alimentos e remédios.", "Casa fechada ou ar-condicionado não garantem proteção. Peça orientação sobre espaços de acolhimento."],
    sens: ["Fique em ambientes com ar melhor e evite atividades ao ar livre.", "Quem tem mobilidade reduzida ou depende de cuidado deve acionar a rede de apoio e a equipe de saúde."],
    rede: ["Reavaliar a capacidade das UBS e da urgência, os medicamentos e os encaminhamentos.", "Priorizar a atenção primária para pessoas vulneráveis.", "Suspender por um período as atividades não essenciais ao ar livre.", "Avaliar a suspensão de atividades presenciais e adiar ou interromper tarefas externas."] } };
let faixa = null;
const faixaAgora = () => vivas().length ? Math.max(...vivas().map(e => categoria(e.conf).n)) : 1;
function montaCuidados() {
  const f = faixa ?? faixaAgora(), c = CAT[f - 1], t = CUID[f], ul = l => el("ul", {}, l.map(x => el("li", {}, x)));
  $$("#regua button").forEach((b, i) => b.setAttribute("aria-pressed", String(i + 1 === f)));
  $("#cuid-nome").textContent = "Qualidade do ar " + c.nome.toLowerCase();
  $("#cuid-faixa").textContent = `Índice de ${c.de} a ${c.ate}. ${t.conc} na média de 24 horas.`;
  const q = calorHoje(), forte = !!q && q.nivel >= 3, cx = $("#cuid-calor"); cx.hidden = !forte;
  /* Com calor forte, o conselho dele vem antes. Sem isso a faixa Boa mandaria manter tudo ao ar livre num dia perigoso. */
  if (forte) cx.replaceChildren(el("h3", {}, `Hoje o calor vem primeiro, nível ${q.nivel}`), el("p", {}, `${typeof q.sensacao.max === "number" ? `A sensação chega a ${nf(q.sensacao.max)} °C` : "O calor é forte"}${q.janela ? `, com o pior das ${janelaDe(q)}` : ""}. Siga isto antes da orientação do ar.`), ul(q.publico || []), el("p", { class: "ajuda" }, "Protocolo de Calor de Porto Alegre. Veja mais no ", ligacao(PAINEL_CALOR, "Painel de Sensação Térmica"), "."));
  $("#colunas").replaceChildren(
    el("div", {}, el("h4", {}, "Toda a população"), ul(f === 1 && forte ? ["Pelo ar, dá para manter as atividades de sempre. O calor de hoje pede mais cuidado.", ...t.geral.slice(1)] : t.geral)),
    el("div", {}, el("h4", {}, "Grupos sensíveis"), el("p", { class: "quem" }, "Crianças, pessoas idosas, gestantes e quem tem doença respiratória ou do coração."), ul(t.sens)),
    el("div", {}, el("h4", {}, "Rede de saúde e gestão"), el("p", { class: "quem" }, "Atenção também a quem trabalha ao ar livre e a pessoas em situação de rua."), ul(t.rede)));
}
function montaRegua() {
  const v = vivas(), f = faixaAgora(), quais = v.filter(e => categoria(e.conf).n === f).map(em);
  $("#cuid-agora").textContent = !v.length ? "Escolha a faixa para ver a orientação." : f === 1 ? `Agora ${v.length === EST.length ? `as ${ext(v.length)} estações estão` : "as estações com leitura estão"} na faixa Boa. Escolha outra faixa para ver a orientação.` : `A faixa mais alta agora é ${CAT[f - 1].nome}, ${junta(quais)}. Escolha outra para ver a orientação.`;
  $("#regua").replaceChildren(...CAT.map(c => el("button", { type: "button", class: "f" + c.n, onclick: () => { faixa = c.n; montaCuidados(); } }, c.nome, el("small", {}, `${c.de} a ${c.ate}`))));
}
function montaTabelaFaixas() {
  const de = (p, i) => i === 0 ? `até ${nf(LIM[p][0])}` : `mais de ${nf(LIM[p][i - 1])} a ${nf(LIM[p][i])}`, H = { mp25: "24 h", mp10: "24 h", o3: "8 h", no2: "1 h", so2: "24 h", co: "8 h" };
  $("#tab-faixas").replaceChildren(el("table", {}, el("thead", {}, el("tr", {}, el("th", {}, "Faixa"), ORDEM.map(p => el("th", {}, `${POL[p].nome}, ${H[p]}`)))),
    el("tbody", {}, CAT.map((c, i) => el("tr", {}, el("td", {}, el("span", { class: "chip f" + c.n }, `${c.nome}, ${c.de} a ${c.ate}`)), ORDEM.map(p => el("td", {}, de(p, i))))))));
}

/* ---------- 4. Satélite ---------- */
/* Índice de aerossol do Sentinel-5P. Fumaça e poeira dão valor positivo. Os limites foram conferidos
   com a fumaça de agosto e setembro de 2024 e com 120 dias de 2026 sem fumaça. */
const nivelFumaca = v => v >= 2 ? 2 : v >= 1 ? 1 : 0;
const ultimaFumaca = () => DIARIO && DIARIO.fumaca ? [...DIARIO.fumaca].reverse().find(x => x.v != null) || null : null;
/* Gráfico simples de uma série por dia ou por ano, com dica e teclado. */
function serie(alvo, o) {
  const cx = $(alvo), W = Math.max(240, cx.clientWidth || cx.parentElement.clientWidth), H = o.alt || 190, N = o.v.length, vs = validos(o.v), refs = o.refs || [];
  const topo = Math.max(...vs, ...refs.map(r => r.v), o.max ?? -Infinity), base = o.min ?? 0, folga = (topo - base) * .1, passo = o.passo || [.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find(q => (topo + folga - base) / q <= 5) || 10000, Y = Math.ceil((topo + folga) / passo) * passo;
  const m = { t: 12, r: 8, b: 26, l: Math.max(26, mede(nf(Y, passo < 1 ? 1 : 0), "400 13px")) }, lar = (W - m.l - m.r) / N, x = i => m.l + (i + .5) * lar, y = v => H - m.b - (v - base) / (Y - base) * (H - m.t - m.b);
  const s = sv("svg", { viewBox: `0 0 ${W} ${H}`, height: H, tabindex: 0, role: "img", "aria-label": `${o.desc} Use as setas para percorrer.` });
  for (let v = base; v <= Y + 1e-9; v += passo) s.append(sv("line", { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: v === base ? "var(--eixo)" : "var(--grade)" }), sv("text", { class: "tick", x: m.l - 7, y: y(v) + 4.5, "text-anchor": "end" }, nf(v, passo < 1 ? 1 : 0)));
  let livre = 1e9; [...o.eixo].reverse().forEach(([i, t]) => { const lg = mede(t, "400 13px"), cxr = Math.min(W - m.r - lg / 2 + 4, Math.max(m.l + lg / 2 - 4, x(i))); if (cxr + lg / 2 > livre) return; livre = cxr - lg / 2 - 6; s.append(sv("text", { x: cxr, y: H - 7, "text-anchor": "middle" }, t)); });
  const larg = Math.min(24, Math.max(2, lar - 2));
  if (o.tipo === "coluna") o.v.forEach((v, i) => { if (v == null) return; const h = Math.max(v > 0 ? 1.5 : 0, y(base) - y(v)), r = Math.min(4, larg / 2, h); if (h) s.append(sv("path", { d: `M${x(i) - larg / 2} ${y(base)}v${-(h - r)}q0 ${-r} ${r} ${-r}h${larg - 2 * r}q${r} 0 ${r} ${r}v${h - r}z`, fill: o.parcial === i ? "var(--contexto)" : "var(--marca)" })); });
  refs.forEach(r => { s.append(sv("line", { x1: m.l, x2: W - m.r, y1: y(r.v), y2: y(r.v), stroke: "var(--tinta2)", "stroke-width": 1.5, "stroke-dasharray": "6 4" }), sv("text", { class: "ref", x: m.l + 4, y: y(r.v) - 5 }, r.t)); });
  if (o.tipo !== "coluna") {
    let d = "", on = false; o.v.forEach((v, i) => { if (v == null) { on = o.liga && on; return; } d += (on ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); on = true; });
    s.append(sv("path", { d, fill: "none", stroke: "var(--marca)", "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    o.v.forEach((v, i) => { if (v != null && (o.pontos || i === o.marca)) s.append(sv("circle", { cx: x(i), cy: y(v), r: i === o.marca ? 5 : 3, fill: "var(--marca)", stroke: "var(--superficie)", "stroke-width": i === o.marca ? 2 : 1 })); });
  }
  if (o.marca != null && o.v[o.marca] != null && o.rotulo) {
    /* O rótulo vai acima do ponto, ou abaixo se ali passar uma linha de limite. */
    const lg = mede(o.rotulo, "750 14px"), py = y(o.v[o.marca]), bate = q => refs.some(r => y(r.v) > q - 15 && y(r.v) < q + 5), cima = Math.max(12, py - 11), ty = bate(cima) && py + 22 < H - m.b ? py + 22 : cima;
    s.append(sv("text", { class: "pico", x: Math.min(W - m.r - lg / 2, Math.max(m.l + lg / 2, x(o.marca))), y: ty, "text-anchor": "middle" }, o.rotulo));
  }
  const guia = sv("line", { y1: m.t, y2: H - m.b, stroke: "var(--tinta2)", visibility: "hidden" }); s.append(guia); let at = N - 1;
  const vai = (i, px, py) => { at = i = Math.max(0, Math.min(N - 1, i)); guia.setAttribute("x1", x(i)); guia.setAttribute("x2", x(i)); guia.setAttribute("visibility", "visible"); const r = s.getBoundingClientRect(); mostraDica(px ?? r.left + x(i), py ?? r.top + 40, ...o.dica(i)); };
  const sai = () => { guia.setAttribute("visibility", "hidden"); escondeDica(); }, move = ev => { const r = s.getBoundingClientRect(); vai(Math.floor(((ev.clientX - r.left) * W / r.width - m.l) / lar), ev.clientX, ev.clientY); };
  s.addEventListener("pointermove", move); s.addEventListener("pointerdown", move); s.addEventListener("pointerleave", sai); s.addEventListener("blur", sai);
  s.addEventListener("keydown", ev => { const q = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (q) { ev.preventDefault(); vai(at + q); } });
  cx.replaceChildren(s);
}
const eixoDias = l => l.flatMap((d, i) => (l.length - 1 - i) % 5 === 0 ? [[i, ddmm(d)]] : []);
const TIPO_FUMACA = ["sem sinal de fumaça", "sinal fraco", "sinal claro"];
function montaFumaca() {
  const F = DIARIO && DIARIO.fumaca || [], u = ultimaFumaca(), cx = $("#fumaca"); cx.hidden = !u; if (!u) return;
  const n = nivelFumaca(u.v), qd = quandoDia(u.d), com = F.filter(x => x.v != null), fr = com.filter(x => nivelFumaca(x.v) === 1).length, cl = com.filter(x => nivelFumaca(x.v) === 2).length;
  $("#fum-titulo").textContent = n === 2 ? `Sinal claro de fumaça ou poeira ${qd}` : n === 1 ? `Sinal fraco de fumaça ou poeira ${qd}` : `Sem sinal de fumaça ${qd}`;
  $("#fum-apoio").textContent = `O índice de aerossol do Sentinel-5P ficou em ${nf(u.v, 1)} na passagem ${das("0000-00-00T" + u.h)}${u.d === hojeISO() ? "" : ` de ${ddmm(u.d)}`}. Fumaça e poeira começam a aparecer acima de 1. Nos últimos 30 dias, ${cl ? `${dias_(cl)} ${cl === 1 ? "teve" : "tiveram"} sinal claro` : "nenhum dia teve sinal claro"} e ${fr ? `${dias_(fr)} ${fr === 1 ? "teve" : "tiveram"} sinal fraco` : "nenhum teve sinal fraco"}. O satélite olha o ar inteiro, do chão até o alto. Para saber o que chega à rua, compare com o MP2,5 das estações.`;
  const prev = previsaoFumaca(); $("#fum-previsao").hidden = !prev; $("#fum-previsao").textContent = prev || "";
  serie("#g-fum", { v: F.map(x => x.v), min: -3, max: 2.4, passo: 1, pontos: true, liga: false, marca: F.indexOf(u), rotulo: nf(u.v, 1), refs: [{ v: 1, t: "sinal fraco a partir de 1" }, { v: 2, t: "sinal claro a partir de 2" }], eixo: eixoDias(F.map(x => x.d)), desc: "Índice de aerossol do Sentinel-5P sobre Porto Alegre, um valor por dia.",
    dica: i => [el("div", { class: "t" }, `${semana(F[i].d)}, ${ddmm(F[i].d)}`), F[i].v == null ? el("div", {}, "sem passagem com dado") : el("div", {}, el("strong", {}, nf(F[i].v, 1)), `, ${TIPO_FUMACA[nivelFumaca(F[i].v)]}`), F[i].h && el("div", {}, `${as("0000-00-00T" + F[i].h)}`)] });
  montaFogo();
}
/* A profundidade óptica do CAMS diz quanta partícula há na coluna de ar. No ano até 21/12/2026 nenhum dia chegou a 0,5,
   e na fumaça de agosto e setembro de 2024 foram 28 dias (validacao.json, "aod"). */
function previsaoFumaca() {
  const s = previsao; if (!s || !s.aod || !validos(s.aod).length) return null;
  const l = [1, 2, 3].map(n => { const d = somaDias(s.base, n), v = validos(s.hora.flatMap((t, i) => t.startsWith(d) ? [s.aod[i]] : [])); return { d, v: v.length >= 12 ? media(v) : null }; }).filter(x => x.v != null); if (l.length < 2) return null;
  const alto = l.filter(x => x.v >= .5);
  return alto.length ? `O modelo CAMS prevê muita partícula no ar ${junta(alto.map(x => `em ${ddmm(x.d)}`))}, o que pode ser fumaça ou poeira vinda de longe.` : `O modelo CAMS não prevê fumaça sobre a cidade até ${ddmm(l[l.length - 1].d)}.`;
}
function montaFogo() {
  const Q = DIARIO && DIARIO.queimadas, D = Q && Q.dias || [], tem = D.length > 0; ["#fogo-titulo", "#fogo", "#fogo-nota", "#caixa-fogo"].forEach(s => { $(s).hidden = !tem; }); if (!tem) return;
  const k = D.map(x => x.f).lastIndexOf(1), u = D[k >= 0 ? k : D.length - 1], item = (n, t) => el("div", {}, el("dd", {}, nf(n)), el("dt", {}, t));
  $("#fogo-titulo").textContent = `Queimadas detectadas pelo INPE ${quandoDia(u.d)}`;
  $("#fogo").replaceChildren(item(u.perto, `a até ${Q.raio} km de Porto Alegre`), item(u.rs, "no Rio Grande do Sul"), item(u.as, "na América do Sul"));
  const p = (Q.perto || [])[0];
  $("#fogo-nota").textContent = (p ? `A mais perto foi em ${p.m}, a ${p.km} km, ${quandoDia(p.d)}. ` : "") + "Cada área de 5 km com fogo conta uma vez por dia, por isso o número não é igual ao total oficial do INPE.";
  $("#g-fogo-t").textContent = "Áreas com fogo no Rio Grande do Sul, por dia";
  serie("#g-fogo", { v: D.map(x => x.rs), tipo: "coluna", alt: 150, eixo: eixoDias(D.map(x => x.d)), parcial: D[D.length - 1].f ? null : D.length - 1, desc: "Áreas com fogo no Rio Grande do Sul por dia.",
    dica: i => [el("div", { class: "t" }, `${semana(D[i].d)}, ${ddmm(D[i].d)}${D[i].f ? "" : ", dia ainda aberto"}`), el("div", {}, el("strong", {}, nf(D[i].rs)), " no Rio Grande do Sul"), el("div", {}, el("strong", {}, nf(D[i].as)), " na América do Sul")] });
}

/* Por onde passou, nos três dias anteriores, o ar que chega à cidade. Vem pronto da coleta, com um ponto a cada 3 horas. */
const UF = { "Rio Grande do Sul": "RS", "Santa Catarina": "SC", "Paraná": "PR", "São Paulo": "SP", "Rio de Janeiro": "RJ", "Espírito Santo": "ES", "Minas Gerais": "MG", "Mato Grosso do Sul": "MS", "Mato Grosso": "MT", "Goiás": "GO", "Distrito Federal": "", "Bahia": "BA", "Tocantins": "TO", "Rondônia": "RO", "Acre": "AC", "Amazonas": "AM", "Pará": "PA", "Maranhão": "MA", "Piauí": "PI", "Ceará": "CE", "Pernambuco": "PE", "Paraíba": "PB", "Alagoas": "AL", "Sergipe": "SE", "Rio Grande do Norte": "RN" };
const COM_O = ["Rio Grande do Sul", "Paraná", "Rio de Janeiro", "Espírito Santo", "Distrito Federal", "Tocantins", "Pará", "Amazonas", "Acre", "Maranhão", "Piauí", "Ceará", "Paraguai", "Uruguai", "Chile", "Peru", "oceano"], COM_A = ["Bahia", "Paraíba", "Argentina", "Bolívia"];
const sobre = n => `sobre ${COM_O.includes(n) ? "o " : COM_A.includes(n) ? "a " : ""}${n}`;
/* "Há um dia estava sobre o Paraguai", ou "um dia antes está sobre o Paraguai" quando o ar só chega amanhã. */
function esteve([a, b, c], amanha) {
  const d = n => { const t = `${extM(n)} ${n > 1 ? "dias" : "dia"}`; return amanha ? `${t} antes` : `há ${t}`; }, est = amanha ? "está" : "estava", um = d(1), fica = amanha ? "fica" : "ficou";
  if (a === b && b === c) return `nos três dias anteriores ${fica} ${sobre(a)}`;
  if (!b) return `${um} ${est} ${sobre(a)}`;
  if (!c) return a === b ? `nos dois dias anteriores ${fica} ${sobre(a)}` : `${um} ${est} ${sobre(a)} e ${d(2)} ${sobre(b)}`;
  return a === b ? `nos dois dias anteriores ${fica} ${sobre(a)} e ${d(3)} ${est} ${sobre(c)}` : b === c ? `${um} ${est} ${sobre(a)} e, antes disso, ${sobre(b)}` : `${um} ${est} ${sobre(a)}, ${d(2)} ${sobre(b)} e ${d(3)} ${sobre(c)}`;
}
const chegadasDoAr = () => { const C = AR.caminho; return C && C.chegadas && horasEntre(C.buscado_em, AGORA) <= 24 ? C.chegadas : []; };
const ladoDoAr = p => { const q = p[Math.min(8, p.length - 1)], g = Math.atan2((q[1] - p[0][1]) * Math.cos(p[0][0] * Math.PI / 180), q[0] - p[0][0]) * 180 / Math.PI; return LADOS[Math.round((g + 360) / 45) % 8]; };
function montaCaminho() {
  const L = chegadasDoAr(), a = L.find(c => c.t.slice(0, 10) === hojeISO()), m = L.find(c => c.t.slice(0, 10) === somaDias(hojeISO(), 1)), f = $("#fum-caminho"), cx = $("#vem");
  f.hidden = !a; if (a) f.textContent = `O ar que passa agora a 1.500 metros sobre a cidade veio do ${ladoDoAr(a.p)}. ${maius(esteve(a.nomes))}.`;
  cx.hidden = !AM || !L.length; if (cx.hidden || !$("#caixa-vem").open) return;
  /* Enquadra os caminhos com folga e deixa o mapa quadrado. */
  const pts = L.flatMap(c => c.p), k = Math.cos(25 * Math.PI / 180), [s0, s1, o0, o1] = [Math.min(...pts.map(p => p[0])) - 3, Math.max(...pts.map(p => p[0])) + 3, Math.min(...pts.map(p => p[1])) - 3, Math.max(...pts.map(p => p[1])) + 3];
  const lado = Math.max(s1 - s0, (o1 - o0) * k, 14), W = 480, e = W / lado, x0 = (o0 + o1) / 2 - lado / k / 2, y0 = (s0 + s1) / 2 + lado / 2, X = lo => (lo - x0) * k * e, Y = la => (y0 - la) * e, f1 = v => v.toFixed(1);
  const s = sv("svg", { viewBox: `0 0 ${W} ${W}`, role: "img", "aria-label": `Mapa do caminho do ar nos três dias anteriores. ${a ? `O de agora ${esteve(a.nomes)}.` : ""} ${m ? `O de amanhã, ${esteve(m.nomes, true)}.` : ""}` }), nomes = [];
  AM.areas.forEach(A => {
    s.append(sv("path", { class: "terra", d: A.p.map(p => { let d = ""; for (let i = 0; i < p.length; i += 2) d += (i ? "L" : "M") + f1(X(p[i])) + " " + f1(Y(p[i + 1])); return d + "Z"; }).join("") }));
    const p = A.p.reduce((x, y) => y.length > x.length ? y : x), xs = p.filter((_, i) => i % 2 === 0).map(X), ys = p.filter((_, i) => i % 2).map(Y), x = media([Math.max(0, Math.min(...xs)), Math.min(W, Math.max(...xs))]), y = media([Math.max(0, Math.min(...ys)), Math.min(W, Math.max(...ys))]), t = UF[A.n] ?? A.n;
    if (t && x > 24 && x < W - 24 && y > 16 && y < W - 8 && Math.max(...xs) - Math.min(...xs) > 30) nomes.push({ t, x, y, w: mede(t, "600 13px") / 2 + 4 });
  });
  const [la, lo] = (a || m).p[0], passos = [{ t: "Porto Alegre", x: X(lo) + 12, y: Y(la) + 5, dir: true }];
  if (a) [8, 16, 24].forEach((i, n) => { if (!a.p[i]) return; const dir = !m || !m.p[i] || a.p[i][1] >= m.p[i][1]; passos.push({ t: n ? `${n + 1} dias antes` : "1 dia antes", x: X(a.p[i][1]) + (dir ? 11 : -11), y: Y(a.p[i][0]) + 4.5, dir }); });
  passos.forEach(p => { const w = mede(p.t, "700 13.5px"); p.x0 = p.dir ? p.x : p.x - w; p.x1 = p.x0 + w; });
  nomes.forEach(n => { const dy = [0, 19, -19, 34, -34].find(d => !passos.some(p => n.x + n.w > p.x0 && n.x - n.w < p.x1 && Math.abs(n.y + d - p.y) < 17)); if (dy != null) s.append(sv("text", { class: "area", x: f1(n.x), y: f1(n.y + dy), "text-anchor": "middle" }, n.t)); });
  [[m, "vai"], [a, "veio"]].forEach(([c, cl]) => { if (!c) return;
    s.append(sv("path", { class: "trajeto " + cl, d: c.p.map((p, i) => (i ? "L" : "M") + f1(X(p[1])) + " " + f1(Y(p[0]))).join("") }));
    [8, 16, 24].forEach((i, n) => { if (!c.p[i]) return; const b = sv("circle", { class: "parada " + cl, cx: f1(X(c.p[i][1])), cy: f1(Y(c.p[i][0])), r: 5.5 }); b.addEventListener("pointermove", ev => mostraDica(ev.clientX, ev.clientY, el("div", { class: "t" }, cl === "veio" ? "Ar de agora" : "Ar de amanhã ao meio-dia"), el("div", {}, `${["Um dia", "Dois dias", "Três dias"][n]} antes, ${sobre(c.nomes[n])}`))); b.addEventListener("pointerleave", escondeDica); s.append(b); }); });
  s.append(sv("circle", { class: "casa", cx: f1(X(lo)), cy: f1(Y(la)), r: 7 }), ...passos.map(p => sv("text", { class: "passo", x: f1(p.x), y: f1(p.y), "text-anchor": p.dir ? "start" : "end" }, p.t)));
  $("#vem-mapa").replaceChildren(s);
  $("#vem-texto").replaceChildren(...[a && ["veio", "Ar de agora", a], m && ["vai", "Ar de amanhã ao meio-dia", m]].filter(Boolean).map(([cl, t, c]) => el("p", {}, el("i", { class: cl }), el("strong", {}, t + ". "), `Vem do ${ladoDoAr(c.p)}. ${maius(esteve(c.nomes, cl === "vai"))}.`)));
}

/* Mais poluição é sempre a cor que mais se afasta do fundo, escura no tema claro e clara no escuro. */
const RAMPAS = { claro: [[222, 236, 238], [135, 190, 194], [0, 109, 119], [11, 48, 62]], escuro: [[36, 70, 80], [48, 118, 128], [109, 198, 198], [226, 250, 248]] };
const rampa = () => RAMPAS[escuro() ? "escuro" : "claro"];
function corRampa(t) { const R = rampa(); t = Math.max(0, Math.min(1, t)) * 3; const i = Math.min(2, Math.floor(t)), f = t - i; return `rgb(${R[i].map((a, k) => Math.round(a + (R[i + 1][k] - a) * f)).join()})`; }
function montaSatMapa() {
  const N = DIARIO && DIARIO.no2, temMp = !!(SAT && SAT.pm25), temNo2 = !!(N && N.v), cx = $("#caixa-sat"); cx.hidden = !temMp && !temNo2; if (cx.hidden || !cx.open) return;
  if (noSat === "no2" && !temNo2) noSat = "mp25"; if (noSat === "mp25" && !temMp) noSat = "no2"; $("#seg-sat").hidden = !(temMp && temNo2);
  $$("#seg-sat button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.sat === noSat)));
  const mp = noSat === "mp25", p = mp ? SAT.pm25 : N, un = mp ? "µg/m³" : "µmol/m²", dec = mp ? 1 : 0, m = MAPA, [lon0, lat1, kx, ky] = m.proj;
  const v = validos(p.v.flat()).sort((a, b) => a - b), q = f => v[Math.floor(f * (v.length - 1))], lo = q(.02), hi = q(.98), dy = Math.abs(p.lat[1] - p.lat[0]), dx = Math.abs(p.lon[1] - p.lon[0]);
  const s = sv("svg", { viewBox: `0 0 ${m.w} ${m.h}`, role: "img", "aria-label": mp ? `MP2,5 estimado por satélite, ${p.rotulo}` : "NO₂ medido por satélite, média de 30 dias" }), defs = sv("defs"), clip = sv("clipPath", { id: "cidade" }); m.regioes.forEach(r => clip.append(sv("path", { d: r.d }))); defs.append(clip); s.append(defs);
  const g = sv("g", { "clip-path": "url(#cidade)" }); p.lat.forEach((la, a) => p.lon.forEach((lo2, b) => { const z = p.v[a][b]; if (z == null) return; const c = sv("rect", { x: ((lo2 - dx / 2 - lon0) * kx).toFixed(1), y: ((lat1 - la - dy / 2) * ky).toFixed(1), width: (dx * kx + .4).toFixed(1), height: (dy * ky + .4).toFixed(1), fill: corRampa((z - lo) / ((hi - lo) || 1)) }); c.addEventListener("pointermove", ev => mostraDica(ev.clientX, ev.clientY, el("div", {}, el("strong", {}, `${nf(z, dec)} ${un}`)))); c.addEventListener("pointerleave", escondeDica); g.append(c); })); s.append(g);
  m.regioes.forEach(r => s.append(sv("path", { d: r.d, class: "cont", "pointer-events": "none" })));
  $("#sat-mapa").replaceChildren(s, ...EST.map(e => el("span", { class: "sat-est", style: `left:${e.x}%;top:${e.y}%`, title: e.nome })));
  const R = (mp ? (SAT.regioes || []).map(r => ({ n: r.n, v: r.pm25 })) : (N.regioes || [])).filter(r => r.v != null).map(r => ({ ...r, nome: (m.regioes.find(z => z.n === r.n) || {}).nome })).filter(r => r.nome).sort((a, b) => b.v - a.v), mx = R.length ? R[0].v : 1;
  $("#sat-rot").textContent = mp ? "MP2,5 de longo prazo" : "NO₂ dos últimos 30 dias";
  $("#sat-ajuda").textContent = mp ? `SatPM, ${p.rotulo}, perto do solo. Mostra onde costuma ser pior, não o ar de agora.` : `Sentinel-5P, ${N.passagens} passagens de ${ddmm(N.de)} a ${ddmm(N.ate)}, no início da tarde. Vem de escapamento e indústria e está na coluna de ar.`;
  $("#sat-rampa").replaceChildren(nf(lo, dec), el("i", { style: `background:linear-gradient(90deg,${rampa().map(c => `rgb(${c})`).join()})` }), `${nf(hi, dec)} ${un}`, el("span", { class: "sat-leg" }, el("span", { class: "sat-est" }), "estação de ar"));
  $("#sat-reg-t").textContent = R.length > 1 ? `${R[0].nome} e ${R[1].nome} têm os maiores valores` : "Média por região";
  $("#sat-reg-a").textContent = `Média por região, em ${un}.` + (mp ? ` A diferença entre a maior e a menor é de ${nf(R[0].v - R[R.length - 1].v, 1)} µg/m³. O detalhe real é mais grosso que a célula de 1 km.` : " Cada medida do satélite cobre cerca de 5 km, então o mapa mostra o padrão geral.");
  $("#sat-reg").replaceChildren(...R.map(r => el("li", {}, el("span", {}, r.nome), el("i", { style: `width:${r.v / mx * 100}%` }), el("b", {}, nf(r.v, dec)))));
}
function montaSatExtra() {
  if (!$("#caixa-sat").open) return;
  const x = [], S = SAT && SAT.serie, V = VALID || {}, lado = $("#sat-longo"); lado.replaceChildren();
  if (S && S.v.length > 5) {
    const a = S.anos, v = S.v, k = v.length - 1, ini = media(v.slice(0, 5)), fim = media(v.slice(-5)), dif = (fim / ini - 1) * 100;
    lado.append(el("h3", {}, `Partículas finas ${dif > 5 ? "subiram" : dif < -5 ? "caíram" : "ficaram estáveis"} desde ${a[0]}`),
      el("p", {}, `A média da cidade passou de ${nf(ini, 1)} µg/m³ entre ${a[0]} e ${a[4]} para ${nf(fim, 1)} entre ${a[k - 4]} e ${a[k]}. A Organização Mundial da Saúde recomenda até 5.`), el("p", { class: "ajuda" }, "MP2,5 por ano, em µg/m³, SatPM"), el("div", { class: "graf-area", id: "g-longo" }));
  }
  const f = V.fundo;
  if (f) x.push(el("div", {}, el("h3", {}, "O mapa do satélite ajuda onde não há estação?"),
    el("p", {}, `Escondemos uma estação por vez, por um ano, e tentamos adivinhar o MP2,5 dela pelas outras. ${nf(f.media, 1) === nf(f.fundo, 1) ? `A média simples e a média corrigida pelo mapa de satélite erraram o mesmo tanto, ${nf(f.media, 1)} µg/m³.` : `A média simples errou ${nf(f.media, 1)} µg/m³ e a média corrigida pelo mapa de satélite errou ${nf(f.fundo, 1)}.`} ${f.fundo < f.media - .1 ? "O mapa ajuda." : "O mapa não melhora a conta, então as regiões sem estação seguem com a média simples."}`)));
  $("#sat-extra").replaceChildren(...x);
  if (S && S.v.length > 5) serie("#g-longo", { v: S.v, min: 0, marca: S.v.length - 1, rotulo: nf(S.v[S.v.length - 1], 1), refs: [{ v: 5, t: "OMS recomenda até 5" }], eixo: S.anos.flatMap((q, i) => q % 5 === 0 || i === S.anos.length - 1 ? [[i, String(q)]] : []), desc: "MP2,5 médio por ano em Porto Alegre, pelo SatPM.", dica: i => [el("div", { class: "t" }, String(S.anos[i])), el("div", {}, el("strong", {}, `${nf(S.v[i], 1)} µg/m³`))] });
}
function montaSatelite() {
  const tem = !!(ultimaFumaca() || (SAT && SAT.pm25) || (DIARIO && DIARIO.no2)); $("#satelite").hidden = $("#nav-sat").hidden = !tem; if (!tem) return;
  montaFumaca(); montaSatMapa(); montaSatExtra();
}

/* ---------- 5. O último ano ---------- */
const diaAno = d => somaDias(ANO.d0, d), idsAno = () => EST.map(e => e.id).filter(id => ANO.conf[id]);
let anoEst = "pior", anoDia = null;
const doAno = (d, tipo = "conf") => anoEst === "pior" ? idsAno().reduce((a, id) => { const v = ANO[tipo][id][d]; return v != null && (a == null || v > a.v) ? { v, e: estDe(id) } : a; }, null) : ANO[tipo][anoEst][d] == null ? null : { v: ANO[tipo][anoEst][d], e: estDe(anoEst) };
function contaAno(tipo) { const c = [0, 0, 0, 0, 0, 0]; for (let d = 0; d < ANO.n; d++) { const q = doAno(d, tipo); c[q ? categoria(q.v).n : 0]++; } return c; }
/* "26 a 28/06", ou "28/02 a 01/03" quando muda o mês */
const periodo = (a, b) => a === b ? ddmm(diaAno(a)) : diaAno(a).slice(5, 7) === diaAno(b).slice(5, 7) ? `${+diaAno(a).slice(8)} ${b - a === 1 ? "e" : "a"} ${ddmm(diaAno(b))}` : `${ddmm(diaAno(a))} a ${ddmm(diaAno(b))}`;
function montaAno() {
  const sec = $("#ano"); sec.hidden = !ANO; if (!ANO) return;
  const c = contaAno(), ruins = c[3] + c[4] + c[5], onde = anoEst === "pior" ? "No último ano" : `No último ano ${em(estDe(anoEst))}`;
  $("#t-ano").textContent = `${onde}, ${ruins ? `${dias_(ruins)} com ar Ruim ou pior` : "nenhum dia com ar Ruim"}`;
  $("#ano-apoio").textContent = `Cada quadrado é um dia, de ${ddmma(ANO.d0)} a ${ddmma(diaAno(ANO.n - 1))}. O índice é o maior do dia, sem as leituras em verificação.`;
  desenhaCal("#cal", "O maior índice de cada dia", [el("b", {}, dias_(ruins)), ` ${anoEst === "pior" ? "com alguma estação em" : "em"} Ruim ou pior e `, el("b", {}, dias_(c[2])), " em Moderada", c[0] ? `. ${maius(dias_(c[0]))} sem dado` : ""]);
  $("#leg-cal").replaceChildren(...[...CAT.map(c => ["cd" + c.n, c.nome]), ["cd0", "Sem dado"]].map(([k, t]) => { const s = sv("svg", { viewBox: "0 0 18 13", "aria-hidden": "true" }); s.append(sv("rect", { x: 1, y: 1, width: 16, height: 11, rx: 2, class: k })); return el("span", {}, s, t); }));
  montaEpisodios();
}
/* Episódio é quando metade das estações sai da faixa Boa no mesmo dia. Pico isolado é Ruim em uma só, com as outras boas. */
function montaEpisodios() {
  const ids = idsAno(), ep = [], picos = []; let topo = null;
  for (let d = 0; d < ANO.n; d++) {
    const v = ids.map(id => [id, ANO.conf[id][d]]).filter(q => q[1] != null), fora = v.filter(q => q[1] > 40);
    if (v.length >= 4 && fora.length * 2 >= v.length) { if (ep.length && ep[ep.length - 1][1] === d - 1) ep[ep.length - 1][1] = d; else ep.push([d, d]); fora.forEach(q => { if (!topo || q[1] > topo.v) topo = { v: q[1], d, id: q[0] }; }); }
    if (fora.length === 1 && fora[0][1] > 80 && v.length >= 4) picos.push({ d, id: fora[0][0], v: fora[0][1] });
  }
  const porEst = ids.map(id => [id, picos.filter(q => q.id === id)]).filter(q => q[1].length);
  $("#sobra").replaceChildren(
    el("div", {}, el("h3", {}, "Episódios que atingiram a cidade"), el("p", {}, ep.length ? `Em ${ep.length === 1 ? "uma ocasião" : `${ext(ep.length)} ocasiões`}, ao menos metade das estações saiu da faixa Boa no mesmo dia, em ${junta(ep.map(q => periodo(...q)))}. O maior índice foi ${topo.v}, em ${ddmm(diaAno(topo.d))}, ${em(estDe(topo.id))}.` : "Nenhum dia do último ano teve metade das estações fora da faixa Boa.")),
    picos.length > 0 && el("div", {}, el("h3", {}, "Picos de uma estação só"), el("p", {}, `${maius(dias_(picos.length))} em Ruim ou pior ${picos.length === 1 ? "veio" : "vieram"} de uma estação, com as outras na faixa Boa. ${porEst.map(([id, l]) => `${maius(em(estDe(id)))}, em ${junta(l.map(q => ddmm(diaAno(q.d))))}`).join(". ")}. Pode ser algo local ou do sensor.`)));
}
/* Rosa dos ventos de cada poluente. O círculo tracejado é o normal da estação e a pétala é o que se mediu com vento daquele lado. */
const LADOS = ["norte", "nordeste", "leste", "sudeste", "sul", "sudoeste", "oeste", "noroeste"], comSinal = v => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v) + "%";
function rosa(p, rel, dias) {
  const c = 100, R = 58, s = sv("svg", { viewBox: "0 0 200 200", role: "img", "aria-label": `${POL[p].nome} conforme o lado do vento. Os números estão na tabela abaixo.` }), xy = (r, g) => { const a = g * Math.PI / 180; return `${(c + r * Math.sin(a)).toFixed(1)} ${(c - r * Math.cos(a)).toFixed(1)}`; };
  rel.forEach((v, k) => { if (v == null) return; const r = Math.min(86, Math.max(6, R * (1 + v / 100))), q = sv("path", { d: `M${c} ${c}L${xy(r, k * 45 - 20)}A${r} ${r} 0 0 1 ${xy(r, k * 45 + 20)}Z`, class: v >= 15 ? "alta" : "" });
    q.addEventListener("pointermove", ev => mostraDica(ev.clientX, ev.clientY, el("div", { class: "t" }, `Vento ${LADOS[k]}, ${dias[k]} dias`), el("div", {}, el("strong", {}, comSinal(v)), ` de ${POL[p].nome} frente ao normal`))); q.addEventListener("pointerleave", escondeDica); s.append(q); });
  s.append(sv("circle", { cx: c, cy: c, r: R, class: "normal" }), ...[["N", 100, 12], ["L", 194, 105], ["S", 100, 197], ["O", 6, 105]].map(([t, x, y]) => sv("text", { x, y, "text-anchor": "middle" }, t))); return s;
}
function montaVentos() {
  const V = VALID && VALID.ventos, cx = $("#caixa-vem"); $("#ventos").hidden = !V; cx.hidden = !V && $("#vem").hidden; if (!V || !cx.open) return;
  const ps = ["so2", "no2", "mp25", "mp10", "o3"].filter(p => V.rel[p]);
  $("#rosas").replaceChildren(...ps.map(p => { const a = V.rel[p].map((v, k) => ({ v, k })).filter(q => q.v != null && q.v >= 15).sort((x, y) => y.v - x.v).slice(0, 2); return el("figure", {}, el("h4", {}, POL[p].nome), rosa(p, V.rel[p], V.dias), el("figcaption", {}, a.length ? `Sobe com vento ${junta(a.map(q => `${LADOS[q.k]} (${comSinal(q.v)})`))}` : "Nenhum lado se destaca")); }));
  $("#tab-ventos").replaceChildren(el("table", {}, el("thead", {}, el("tr", {}, el("th", {}, "Vento de"), el("th", { class: "n" }, "Dias"), ps.map(p => el("th", { class: "n" }, POL[p].nome)))), el("tbody", {}, LADOS.map((l, k) => el("tr", {}, el("td", {}, maius(l)), el("td", { class: "n" }, String(V.dias[k])), ps.map(p => el("td", { class: "n" }, V.rel[p][k] == null ? "poucos dias" : comSinal(V.rel[p][k]))))))));
}
function desenhaCal(alvo, titulo, resumo) {
  const cx = $(alvo), W = Math.max(280, cx.clientWidth || cx.parentElement.clientWidth), m = { l: W < 620 ? 0 : 34, t: 20 }, nc = Math.ceil(ANO.n / 7), cw = (W - m.l) / nc, ch = W < 620 ? 13 : 17, H = m.t + ch * 7 + 1, vao = cw < 9 ? .8 : 2, sem0 = new Date(ANO.d0 + "T12:00:00Z").getUTCDay();
  const s = sv("svg", { viewBox: `0 0 ${W} ${H}`, height: H, tabindex: 0, role: "img", "aria-label": `${titulo}. Um quadrado por dia. Use as setas para percorrer os dias.` });
  if (m.l) [0, 2, 4, 6].forEach(i => s.append(sv("text", { x: 0, y: m.t + ch * i + ch / 2 + 4.5 }, SEM[(sem0 + i) % 7].slice(0, 3).toLowerCase())));
  let ult = -1; for (let d = 0; d < ANO.n; d++) {
    const iso = diaAno(d), q = doAno(d), x = m.l + Math.floor(d / 7) * cw, y = m.t + (d % 7) * ch, mes = +iso.slice(5, 7) - 1;
    if (mes !== ult && +iso.slice(8) <= 7 && x < W - 26) { s.append(sv("text", { x, y: 12 }, MES[mes])); ult = mes; }
    s.append(sv("rect", { x: x + (q ? 0 : .5), y: y + (q ? 0 : .5), width: Math.max(1, cw - vao - (q ? 0 : 1)), height: ch - vao - (q ? 0 : 1), rx: Math.min(2, cw / 5), class: "cd" + (q ? categoria(q.v).n : 0) }));
  }
  const alvoR = sv("rect", { class: "alvo", width: cw - vao, height: ch - vao, rx: 2, visibility: "hidden" }); s.append(alvoR);
  const vai = (d, cxp, cyp) => {
    anoDia = d = Math.max(0, Math.min(ANO.n - 1, d)); const x = m.l + Math.floor(d / 7) * cw, y = m.t + (d % 7) * ch; alvoR.setAttribute("x", x); alvoR.setAttribute("y", y); alvoR.setAttribute("visibility", "visible");
    const r = s.getBoundingClientRect(), iso = diaAno(d), q = doAno(d), p = doAno(d, "pub"), onde = z => anoEst === "pior" ? `, ${em(z.e)}` : "";
    /* A leitura que ficou fora da conta só aparece no dia em que ela mudaria a faixa. */
    mostraDica(cxp ?? r.left + x * r.width / W, cyp ?? r.top + y, el("div", { class: "t" }, `${semana(iso)}, ${ddmma(iso)}`), el("div", {}, "Índice ", el("strong", {}, q ? `${q.v}, ${categoria(q.v).nome}` : "sem dado"), q ? onde(q) : ""),
      p && (!q || categoria(p.v).n > categoria(q.v).n) && el("div", {}, `Ficou fora da conta uma leitura de ${p.v}${onde(p)}, em verificação.`));
  };
  const sai = () => { alvoR.setAttribute("visibility", "hidden"); escondeDica(); };
  const move = ev => { const r = s.getBoundingClientRect(), px = (ev.clientX - r.left) * W / r.width - m.l, py = (ev.clientY - r.top) * H / r.height - m.t, d = Math.floor(px / cw) * 7 + Math.floor(py / ch); if (px < 0 || py < 0 || py >= ch * 7 || d >= ANO.n) sai(); else vai(d, ev.clientX, ev.clientY); };
  s.addEventListener("pointermove", move); s.addEventListener("pointerdown", move); s.addEventListener("pointerleave", sai); s.addEventListener("blur", sai);
  s.addEventListener("keydown", ev => { const q = { ArrowRight: 7, ArrowLeft: -7, ArrowDown: 1, ArrowUp: -1 }[ev.key]; if (q) { ev.preventDefault(); vai((anoDia ?? 0) + q); } });
  cx.replaceChildren(el("div", { class: "cal-topo" }, el("h3", {}, titulo), el("p", {}, resumo)), s);
}

/* ---------- 6. Quanto dá para confiar ---------- */
function linhas(alvo, a, b, dia, ref, un) {
  const cx = $(alvo), W = Math.max(260, cx.clientWidth || cx.parentElement.clientWidth - 40), H = 230, m = { t: 24, r: 8, b: 26, l: 30 }, N = a.v.length, alto = Math.max(...validos([...a.v, ...b.v]), ref ? ref.v : 0) * 1.12, d0 = VALID.d0, sem = i => somaDias(d0, i * 7);
  const passo = [5, 10, 20, 25, 40].find(q => alto / q <= 5) || 50, Y = Math.ceil(alto / passo) * passo, x = i => m.l + (i + .5) / N * (W - m.l - m.r), y = v => H - m.b - v / Y * (H - m.t - m.b);
  const s = sv("svg", { viewBox: `0 0 ${W} ${H}`, height: H, tabindex: 0, role: "img", "aria-label": `${a.nome} e ${b.nome}, média por semana. Use as setas para percorrer as semanas.` });
  for (let v = 0; v <= Y; v += passo) s.append(sv("line", { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: v ? "var(--grade)" : "var(--eixo)" }), sv("text", { class: "tick", x: m.l - 7, y: y(v) + 4.5, "text-anchor": "end" }, nf(v)));
  let ult = -1; for (let i = 0; i < N; i++) { const iso = sem(i), k = +iso.slice(5, 7) - 1; if (k !== ult) { if (ult >= 0 && k % 2 === 0) s.append(sv("text", { x: x(i), y: H - 7, "text-anchor": "middle" }, MES[k])); ult = k; } }
  if (ref) s.append(sv("line", { x1: m.l, x2: W - m.r, y1: y(ref.v), y2: y(ref.v), stroke: "var(--tinta2)", "stroke-width": 1.5, "stroke-dasharray": "6 4" }), sv("text", { class: "ref", x: W - m.r - 4, y: y(ref.v) - 6, "text-anchor": "end" }, ref.t));
  const nd = (Date.parse(dia) - Date.parse(d0)) / 864e5, xd = m.l + nd / 7 / N * (W - m.l - m.r);
  if (nd > 0) s.append(sv("line", { x1: xd, x2: xd, y1: m.t - 6, y2: H - m.b, stroke: "var(--tinta2)", "stroke-width": 1.5 }), sv("text", { class: "ref", x: xd, y: m.t - 11, "text-anchor": "middle" }, ddmm(dia)));
  const traco = v => { let d = "", on = false; v.forEach((q, i) => { if (q == null) { on = false; return; } d += (on ? "L" : "M") + x(i).toFixed(1) + " " + y(q).toFixed(1); on = true; }); return d; };
  [[b, "var(--ajus)"], [a, "var(--med)"]].forEach(([q, cor]) => {
    s.append(sv("path", { d: traco(q.v), fill: "none", stroke: cor, "stroke-width": 2.5, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    const k = q === a ? a.v.reduce((z, v, i) => v != null && v > (a.v[z] ?? -1) ? i : z, 0) : q.rot, lg = mede(q.nome, "750 14px"), xr = Math.min(W - m.r - lg / 2, Math.max(m.l + lg / 2, x(k)));
    let yr = q === a ? Math.max(14, y(q.v[k]) - 10) : y(Math.max(...validos(q.v.slice(Math.max(0, k - 5), k + 6)))) - 9;
    /* No celular o nome da linha encosta no texto do limite. Aí ele sobe um pouco. */
    if (ref && xr + lg / 2 > W - m.r - 4 - mede(ref.t, "400 12.5px") && Math.abs(yr - y(ref.v) + 6) < 16) yr = Math.max(14, y(ref.v) - 22);
    s.append(sv("text", { class: "pico", x: xr, y: yr, "text-anchor": "middle" }, q.nome));
  });
  const guia = sv("line", { y1: m.t, y2: H - m.b, stroke: "var(--tinta2)", visibility: "hidden" }); s.append(guia); let at = 0;
  const vai = (i, px, py) => { at = i = Math.max(0, Math.min(N - 1, i)); guia.setAttribute("x1", x(i)); guia.setAttribute("x2", x(i)); guia.setAttribute("visibility", "visible"); const r = s.getBoundingClientRect(), ln = (q, cl) => q.v[i] != null && el("div", { class: "l" }, el("i", { class: cl }), el("strong", {}, nf(q.v[i], 1) + (un ? " " + un : "")), minus(q.nome)); mostraDica(px ?? r.left + x(i), py ?? r.top + 60, el("div", { class: "t" }, `Semana de ${ddmma(sem(i))}`), ln(a, "med"), ln(b, "ajus")); };
  const sai = () => { guia.setAttribute("visibility", "hidden"); escondeDica(); }, move = ev => { const r = s.getBoundingClientRect(); vai(Math.floor(((ev.clientX - r.left) * W / r.width - m.l) / (W - m.l - m.r) * N), ev.clientX, ev.clientY); };
  s.addEventListener("pointermove", move); s.addEventListener("pointerdown", move); s.addEventListener("pointerleave", sai); s.addEventListener("blur", sai);
  s.addEventListener("keydown", ev => { const q = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (q) { ev.preventDefault(); vai(at + q); } });
  cx.replaceChildren(s);
}
/* Cada análise sai da página sozinha quando a leitura sai da lista de verificação. Os gráficos precisam da largura, por isso só com a caixa aberta. */
function montaAnalise() {
  const V = VALID || {}, S = V.semanas, tem = (p, id) => AR.verificacao.some(v => v.pol === p && v.est.includes(id)), cx = $("#caixa-verif");
  const so2 = !!S && EST.some(e => e.tipo === "compacta" && tem("so2", e.id)), mp25 = !!S && EST.some(e => tem("mp25", e.id));
  cx.hidden = !so2 && !mp25; $("#verif-so2").hidden = !so2; $("#verif-mp25").hidden = !mp25; if (cx.hidden || !cx.open) return;
  if (so2) linhas("#g-so2", { v: S.so2_comp, nome: "Média das compactas" }, { v: S.so2_movel, nome: "Unidade Móvel", rot: 30 }, "2026-03-17", { v: 80, t: "Ruim acima de 80" }, "");
  if (mp25) linhas("#g-mp25", { v: S.mp25_movel, nome: "Unidade Móvel" }, { v: S.mp25_comp, nome: "Média das compactas", rot: 40 }, "2026-02-10", null, "µg/m³");
  const P = (V.pontos || []).filter(e => e.sat != null && e.med != null && estDe(e.id)), comp = P.filter(e => estDe(e.id).tipo === "compacta");
  const temSat = comp.length > 2;
  $("#verif-sat").replaceChildren(...[
    el("div", {}, temSat && el("h3", {}, "Satélite e estações, lado a lado"),
      temSat && el("p", {}, `Nas compactas, o satélite dá ${nf(media(comp.map(e => e.sat)), 1)} µg/m³ de MP2,5 em média e as estações mediram ${nf(media(comp.map(e => e.med)), 1)} no último ano. Os anos comparados não são os mesmos, mas a diferença reforça que as compactas podem estar lendo baixo.`),
      el("p", {}, "A Unidade Móvel é a estação de referência da rede. O jeito mais seguro de tirar a dúvida é deixar as compactas ao lado dela, ou da estação da Fepam, por algumas semanas.")),
    temSat && el("div", { class: "rolagem" }, el("table", {}, el("thead", {}, el("tr", {}, el("th", {}, "MP2,5 em µg/m³"), el("th", { class: "n" }, `Satélite, ${SAT && SAT.pm25 ? SAT.pm25.rotulo : "longo prazo"}`), el("th", { class: "n" }, "Estação, último ano"))),
      el("tbody", {}, P.map(e => el("tr", {}, el("td", {}, estDe(e.id).nome), el("td", { class: "n" }, nf(e.sat, 1)), el("td", { class: "n" }, nf(e.med, 1)))))))].filter(Boolean));
}
/* O boletim da Fepam ao lado das nossas estações, no mesmo dia e para o mesmo poluente. */
function montaFepam() {
  const l = AR.fepam || [], cx = $("#fepam-dias"); cx.hidden = !l.length; if (!l.length) return;
  const ids = EST.filter(e => e.tipo === "compacta").map(e => e.id), dia = b => { const c = validos(ids.map(id => b.est[id])); return { ...b, mov: b.est.movel ?? null, c, med: c.length ? Math.round(media(c)) : null }; }, D = l.map(dia), par = k => D.filter(b => b[k] != null), dif = k => media(par(k).map(b => b[k] - b.i)), lado = v => Math.abs(v) < 1 ? "igual" : `${nf(Math.abs(v))} pontos ${v < 0 ? "abaixo" : "acima"}`;
  $("#fepam-texto").textContent = `A Fepam tem uma estação no Menino Deus e publica um boletim por dia. ${D.length === 1 ? `No dia ${ddmm(D[0].d)}` : `Em ${extM(D.length)} dias comparados`}, frente a ela, ${par("mov").length ? `a Unidade Móvel ficou${D.length > 1 ? ", em média," : ""} ${lado(dif("mov"))}` : ""}${par("mov").length && par("med").length ? " e " : ""}${par("med").length ? `as compactas, ${lado(dif("med"))}` : ""}. As estações ficam em bairros diferentes, então alguma diferença é esperada.${D.length < 10 ? " A comparação começou agora e cresce um dia por vez." : ""}`;
  $("#fepam-tab").replaceChildren(el("table", {}, el("thead", {}, el("tr", {}, ["Dia", "Poluente", "Fepam", "Unidade Móvel", "Compactas"].map((t, i) => el("th", { class: i > 1 ? "n" : "" }, t)))),
    el("tbody", {}, [...D].reverse().slice(0, 14).map(b => el("tr", {}, el("td", {}, ddmm(b.d)), el("td", {}, POL[b.p].nome), el("td", { class: "n" }, el("span", { class: "chip f" + categoria(b.i).n }, String(b.i))), el("td", { class: "n" }, b.mov == null ? "sem leitura" : el("span", { class: "chip f" + categoria(b.mov).n }, String(b.mov))), el("td", { class: "n" }, b.c.length ? (Math.min(...b.c) === Math.max(...b.c) ? String(b.c[0]) : `${Math.min(...b.c)} a ${Math.max(...b.c)}`) : "sem leitura"))))));
}
function montaConfianca() {
  const V = VALID || {}, T = V.regioes, itens = AR.verificacao, saiu = AR.saiu || [], g = { dias_para_entrar: 7, dias_para_sair: 14, pontos: 20, ...AR.regra }, nomes = l => soCompactas(l) ? `${todasCompactas(l) ? "As " : ""}${todasCompactas(l) ? ext(l.length) : maius(ext(l.length))} estações compactas` : junta(l.map(id => (estDe(id) || { nome: id }).nome));
  const conta = t => { let n = 0; if (ANO) for (let d = 0; d < ANO.n; d++) { const v = maior(idsAno().map(id => ANO[t][id][d])); if (v != null && v > 80) n++; } return n; }, rp = conta("pub"), rc = conta("conf");
  $("#conf-apoio").textContent = itens.length ? "Algumas leituras não combinam com o resto da rede e precisam ser verificadas com a SMAMUS. Umas ficam fora da conta até lá, outras contam com aviso." + (rp > rc ? ` No último ano, com todas as leituras, seriam ${dias_(rp)} com ar Ruim ou pior. Sem as que estão em verificação, ${rc ? dias_(rc) : "nenhum"}. A página da SMAMUS mostra todas, por isso o número de lá pode ser outro.` : "") : "Nenhuma leitura está em verificação agora.";
  $("#verif-tab").hidden = !itens.length;
  if (itens.length) $("#verif-tab").replaceChildren(el("table", { class: "fontes" }, el("thead", {}, el("tr", {}, ["Leitura", "Onde", "Desde", "O que o painel faz", "Por quê"].map(t => el("th", {}, t)))),
    el("tbody", {}, itens.map(v => el("tr", {}, el("td", {}, el("strong", {}, POL[v.pol].nome)), el("td", {}, nomes(v.est)), el("td", {}, ddmma(v.desde), " ", el("small", {}, haDias(v) + (v.no_ano > diasEmVerif(v) + 2 ? `, e ${dias_(v.no_ano)} no último ano` : ""))),
      el("td", {}, v.fora === false ? `Entra na conta, com o aviso “${v.rotulo}”` : "Fica fora da conta", " ", el("small", {}, v.tipo === "parado" ? "volta quando o sensor voltar a variar" : v.ate ? `${v.fora === false ? "o aviso sai" : "volta"} depois de ${ddmma(v.ate)}` : `${v.fora === false ? "o aviso sai" : "volta"} com mais ${dias_(Math.max(1, g.dias_para_sair - (v.acordo || 0)))} de acordo`)), el("td", {}, v.motivo))))));
  $("#verif-saiu").hidden = !saiu.length; if (saiu.length) $("#verif-saiu").textContent = `Saíram da lista nos últimos 30 dias: ${junta(saiu.map(v => `${POL[v.pol].nome} ${deQuem([v.est])} (${ddmm(v.ate)})`))}.`;
  $("#verif-regra").replaceChildren(...[
    ["Quando uma leitura entra na lista", `Quando repete o mesmo valor por muitas horas, dá um valor impossível ou passa ${dias_(g.dias_para_entrar)} seguidos longe da Unidade Móvel ou da Fepam. Longe é mais que o dobro, ou menos da metade, com mais de ${g.pontos} pontos de diferença. As compactas são do mesmo tipo: quando duas ficam longe, as cinco entram.`],
    ["Quando ela fica fora da conta", "Quando está parada, ou alta demais sem que a Fepam ou o satélite confirmem. Nos outros casos ela conta, com aviso, para o painel não esconder ar ruim."],
    ["Quando ela sai da lista", `Depois de ${dias_(g.dias_para_sair)} de acordo, ou quando a SMAMUS confirmar. Se discordar de novo, volta no mesmo dia.`]].map(([t, p]) => el("div", {}, el("h3", {}, t), el("p", {}, p))));
  montaAnalise();
  $("#estim-1").textContent = T ? `Testamos escondendo uma estação por vez, hora a hora, de ${ddmma(T.de)} a ${ddmma(T.ate)}. A média das outras errou ${nf(T.erro, T.erro % 1 ? 1 : 0)} pontos do índice, em média, e acertou a faixa em ${nf(T.mesma)}% das horas.` : "";
  $("#estim-2").textContent = T ? `O ponto fraco são os episódios de um lugar só. Quando a estação escondida saiu da faixa Boa, a média das outras percebeu em ${nf(T.pega)}% das horas.` : "";
  $("#estim-3").textContent = `As estações cobrem ${nf(AR.cobertura)}% da área da cidade, considerando os 2 km de alcance que a SMAMUS informa.`;
  const P = V.previsao || {}, frase = (p, nome) => p && p.cams != null ? `${nome}, o erro médio ${p.ajustado < p.cams ? "caiu" : "foi"} de ${nf(p.cams, 1)} para ${nf(p.ajustado, 1)} µg/m³` : null, fr = validos([frase(P.o3, "No ozônio"), frase(P.mp25, "nas partículas finas")]), G = V.margem;
  $("#estim-prev").hidden = !fr.length; $("#estim-5").hidden = !G;
  if (fr.length) $("#estim-4").textContent = `Cada estação corrige o modelo CAMS, sempre para o dia seguinte. ${maius(fr.join(" e, "))}.`;
  if (G) $("#estim-5").textContent = `O maior índice de amanhã acertou a faixa em ${nf(G.faixa_amanha)}% dos dias. Em oito de cada dez, ficou entre ${nf(-G.amanha[0])} pontos abaixo e ${nf(G.amanha[1])} acima do previsto. É essa a margem que aparece nos próximos dias.`;
}
/* Mapa de prioridade. Cada medida vira a posição da região entre as 17, de 0 (a menor) a 100 (a maior).
   Agir: média de MP2,5, calor do chão e número de crianças e idosos. Nova estação: média entre a nota de agir e a distância da estação mais próxima. */
const MEDIDAS = [["mp", "MP2,5", v => nf(v, 1)], ["chao", "Calor do chão", v => `${nf(v, 1)} °C`], ["sens", "Crianças e idosos", v => nf(v)], ["km", "Até a estação de ar", v => `${nf(v, 1)} km`]];
const NOTAS = { agir: "Onde agir primeiro", medir: "Onde pôr a próxima estação" };
let nota = "agir";
function prioridade() {
  if (!REG || !SAT || !SAT.regioes) return null;
  const l = MAPA.regioes.map(m => { const r = REG.regioes.find(x => x.n === m.n) || {}, s = SAT.regioes.find(x => x.n === m.n) || {}, q = r.pop || null, sens = q && r.c4 + r.i60 + r.i70; return { n: m.n, nome: m.nome, px: m.px, py: m.py, pop: q, sens, parte: q && sens / q, mp: s.pm25 ?? null, chao: r.dia ?? null, km: distDe(m.n), pos: {} }; });
  if (l.some(r => r.pop == null || r.mp == null)) return null;
  const usa = MEDIDAS.filter(([k]) => l.every(r => r[k] != null)), base = usa.map(([k]) => k).filter(k => k !== "km");
  [...base, "km", "parte"].forEach(k => l.forEach(r => { r.pos[k] = (l.filter(x => x[k] < r[k]).length + (l.filter(x => x[k] === r[k]).length - 1) / 2) / (l.length - 1) * 100; }));
  l.forEach(r => { r.agir = media(base.map(k => r.pos[k])); r.medir = (r.agir + r.pos.km) / 2; r.alt = media(base.map(k => r.pos[k === "sens" ? "parte" : k])); });
  const ordem = k => [...l].sort((a, b) => b[k] - a[k]), tres = k => ordem(k).slice(0, 3).map(r => r.n).sort().join();
  return { usa, agir: ordem("agir"), medir: ordem("medir"), firme: tres("agir") === tres("alt") };
}
function montaPrioridade() {
  const P = prioridade(), cx = $("#caixa-prior"), top = $("#prior-top"); cx.hidden = !P;
  const barras = (l, v, t) => el("ol", { class: "dists" }, l.map(r => el("li", {}, el("span", {}, r.nome), el("i", { style: `width:${v(r)}%` }), el("b", {}, t(r)))));
  if (!P) {
    const com = new Set(vivas().map(e => e.n)), l = MAPA.regioes.filter(r => !com.has(r.n)).map(r => ({ ...r, dist: distDe(r.n) })).sort((a, b) => b.dist - a.dist), mx = l.length ? l[0].dist : 1;
    $("#prior-t").textContent = "Regiões mais longe de uma estação de ar"; $("#prior-texto").textContent = "Distância média até a estação mais próxima, nas regiões sem estação.";
    top.replaceChildren(barras(l, r => r.dist / mx * 100, r => `${nf(r.dist, 1)} km`)); return;
  }
  const tres = k => junta(P[k].slice(0, 3).map(r => r.nome)), chao = P.usa.some(([k]) => k === "chao");
  $("#prior-t").textContent = "Onde agir e onde medir primeiro";
  $("#prior-texto").textContent = `Para agir, ${tres("agir")} vêm primeiro. A nota junta partículas finas${chao ? ", calor do chão" : ""} e número de crianças pequenas e idosos. Para a próxima estação de ar, que conta também a distância, ${tres("medir")}.`;
  top.replaceChildren(...["agir", "medir"].map(k => el("div", {}, el("h4", {}, NOTAS[k]), barras(P[k].slice(0, 5), r => r[k], r => nf(r[k])))));
  if (!cx.open) return;
  $$("#seg-prior button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.nota === nota)));
  const l = P[nota], v = l.map(r => r[nota]), lo = Math.min(...v), hi = Math.max(...v), s = sv("svg", { viewBox: `0 0 ${MAPA.w} ${MAPA.h}`, role: "img", "aria-label": `${NOTAS[nota]}. As três primeiras regiões são ${tres(nota)}. As notas estão na tabela.` });
  MAPA.regioes.forEach(m => { const i = l.findIndex(x => x.n === m.n), r = l[i], p = sv("path", { d: m.d, fill: corRampa((r[nota] - lo) / ((hi - lo) || 1)) }); p.addEventListener("pointermove", ev => mostraDica(ev.clientX, ev.clientY, el("div", { class: "t" }, `${i + 1}º lugar, nota ${nf(r[nota])}`), el("div", {}, el("strong", {}, r.nome)), el("div", {}, `${nf(r.pop)} moradores, ${nf(r.sens)} crianças pequenas e idosos`))); p.addEventListener("pointerleave", escondeDica); s.append(p); });
  $("#prior-mapa").replaceChildren(s, ...l.slice(0, 5).map((r, i) => el("span", { class: "rot-cal", style: `left:${r.px}%;top:${r.py}%` }, `${i + 1}º`)), ...(nota === "medir" ? EST.map(e => el("span", { class: "sat-est", style: `left:${e.x}%;top:${e.y}%`, title: e.nome })) : []));
  $("#prior-rampa").replaceChildren("menor nota", el("i", { style: `background:linear-gradient(90deg,${rampa().map(c => `rgb(${c})`).join()})` }), "maior nota", ...(nota === "medir" ? [el("span", { class: "sat-leg" }, el("span", { class: "sat-est" }), "estação de ar")] : []));
  $("#prior-tab").replaceChildren(el("table", { class: "medidas" }, el("thead", {}, el("tr", {}, el("th", {}, "Região"), P.usa.map(([, t]) => el("th", { class: "n" }, t)), el("th", { class: "n" }, "Moradores"), el("th", { class: "n" }, "Nota para agir"), el("th", { class: "n" }, "Nota para estação"))),
    el("tbody", {}, l.map((r, i) => el("tr", {}, el("td", {}, `${i + 1}º ${r.nome}`), P.usa.map(([k, , f]) => el("td", { class: "n" }, f(r[k]), el("i", { style: `width:${r.pos[k]}%` }))), el("td", { class: "n" }, nf(r.pop)), ["agir", "medir"].map(k => el("td", { class: "n" }, k === nota ? el("strong", {}, nf(r[k])) : nf(r[k]))))))));
  $("#prior-nota").textContent = `Cada medida vira a posição da região entre as ${l.length}, e a barra mostra essa posição. A nota para agir é a média das ${ext(P.usa.length - 1)} primeiras. A nota para a próxima estação é a média entre ela e a distância. MP2,5 é o do satélite, em µg/m³, ${SAT.pm25.rotulo}. ${REG.calor ? `Calor do chão é a temperatura de ruas, telhados e plantas no começo da tarde, também por satélite, nos ${REG.calor}. ` : ""}Moradores, crianças de até 4 anos e pessoas de 60 anos ou mais são do Censo 2022.${P.firme ? " As três primeiras para agir continuam as mesmas se a conta usar a porcentagem de crianças e idosos no lugar do número de pessoas." : " A ordem para agir muda se a conta usar a porcentagem de crianças e idosos no lugar do número de pessoas."} Os pesos são uma sugestão, e a equipe pode mudar.`;
}
function montaFontes() {
  const t = (id, x) => { $(id).textContent = x || "Sem dado ainda"; }, c = previsao || AR.cams, u = ultimaFumaca(), Q = DIARIO && DIARIO.queimadas;
  t("#font-est", AR.helper_em && `De hora em hora. A última coleta foi ${as(AR.helper_em)} de ${ddmm(AR.helper_em)}.`);
  t("#font-cams", c && c.buscado_em && `O modelo sai duas vezes por dia. Buscado ${as(c.buscado_em)} de ${ddmm(c.buscado_em)}.`);
  t("#font-calor", calor.gerado_em && `Lido quando a página abre. Previsão gerada ${as(calor.gerado_em)} de ${ddmm(calor.gerado_em)}.`);
  const B = (AR.fepam || []).at(-1), V = AR.vento, K = AR.caminho;
  t("#font-fepam", B && `Uma vez por dia. O último é o de ${ddmm(B.d)}.`);
  t("#font-vento", V && `De hora em hora, e o caminho a cada seis horas. Buscado ${as(V.buscado_em)} de ${ddmm(V.buscado_em)}.${K && K.buscado_em.slice(0, 13) !== V.buscado_em.slice(0, 13) ? ` O caminho, ${as(K.buscado_em)}.` : ""}`);
  $("#linha-chao").hidden = !(REG && REG.calor);
  t("#font-s5p", u && `Uma ou duas passagens por dia, no início da tarde. A última com dado foi em ${ddmm(u.d)}.`);
  t("#font-inpe", Q && Q.em && `Várias vezes por dia. Buscado ${as(Q.em)} de ${ddmm(Q.em)}.`);
  t("#font-satpm", SAT && SAT.pm25 && `Uma vez por ano. O mapa usa a ${SAT.pm25.rotulo}.`);
}

/* ---------- Tema, cópia e início ---------- */
const raiz = document.documentElement, btTema = $("#tema"), mq = matchMedia("(prefers-color-scheme: dark)");
const escuro = () => raiz.dataset.theme ? raiz.dataset.theme === "dark" : mq.matches;
const rotTema = () => { btTema.textContent = escuro() ? "Tema claro" : "Tema escuro"; if (AR) { montaSatMapa(); seguro("prioridade", montaPrioridade); } };
btTema.addEventListener("click", () => { raiz.dataset.theme = escuro() ? "light" : "dark"; rotTema(); });
mq.addEventListener("change", rotTema); rotTema();

/* Junta página, estilo, fontes, imagens e os dados deste momento em um arquivo só, que abre sem internet. */
async function guardaCopia() {
  const b = $("#guardar"), rotulo = b.textContent, q = quandoISO(); b.disabled = true; b.textContent = "Preparando a cópia";
  const pega = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r; };
  const embute = async u => { const bl = await (await pega(u)).blob(); return new Promise((ok, erro) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = erro; f.readAsDataURL(bl); }); };
  try {
    let css = await (await pega("estilo.css")).text(), html = ORIGINAL; const js = await (await pega("app.js")).text();
    for (const u of new Set([...css.matchAll(/url\("(fonts\/[^"]+)"\)/g)].map(m => m[1]))) css = css.split(u).join(await embute(u));
    for (const u of new Set([...html.matchAll(/(?:src|href)="(img\/[^"]+)"/g)].map(m => m[1]))) html = html.split(`"${u}"`).join(`"${await embute(u)}"`);
    const estado = JSON.stringify({ quando: q, ar: AR, mapa: MAPA, ano: ANO, sat: SAT, diario: DIARIO, valid: VALID, reg: REG, america: AM, previsao: brutoAr, calor, calorReg }).replace(/</g, "\\u003c");
    html = html.replace(/<link rel="stylesheet" href="estilo\.css">/, () => `<style>\n${css}\n</style>`)
      .replace(/(<script id="congelado" type="application\/json">)[\s\S]*?(<\/script>)/, (_, a, z) => a + estado + z)
      .replace(/<script src="app\.js"><\/script>/, () => `<script>\n${js}\n<\/script>`);
    const u = URL.createObjectURL(new Blob([html], { type: "text/html" })), a = el("a", { href: u, download: `Painel_Qualidade_do_Ar_POA_${q.slice(0, 10)}_${q.slice(11, 13)}h${q.slice(14, 16)}.html` });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); b.textContent = "Cópia guardada";
  } catch (e) { console.warn("cópia", e); b.textContent = "Não deu certo, tente de novo"; }
  setTimeout(() => { b.textContent = rotulo; b.disabled = false; }, 3500);
}

/* No celular as partes de análise começam fechadas, com o resumo à mostra. Os gráficos precisam da largura, então são refeitos ao abrir. */
function abreDobra(s, abre) {
  if (!s || s.classList.contains("aberta") === abre) return;
  const b = s.querySelector(".dobra-btn"); s.classList.toggle("aberta", abre); b.setAttribute("aria-expanded", String(abre)); b.textContent = abre ? "Fechar" : b.dataset.abre; if (abre && AR) desenha();
}
function montaResumos() {
  const c = ANO && contaAno("conf"), a = chegadasDoAr().find(x => x.t.slice(0, 10) === hojeISO()), P = prioridade(), tres = k => junta(P[k].slice(0, 3).map(r => r.nome));
  $("#res-sat").textContent = [ultimaFumaca() && $("#fum-titulo").textContent, a && `O ar de agora veio do ${ladoDoAr(a.p)}`].filter(Boolean).map(t => t + ".").join(" ");
  $("#res-ano").textContent = c ? `Na pior estação de cada dia, foram ${dias_(c[2])} na faixa Moderada e ${dias_(c[3] + c[4] + c[5])} em Ruim ou pior.` : "";
  $("#res-prior").textContent = P ? `Para agir, ${tres("agir")} vêm primeiro. Para a próxima estação de ar, ${tres("medir")}.` : "";
  const v = AR.verificacao.length, G = VALID && VALID.margem;
  $("#res-conf").textContent = `${v ? `${maius(ext(v))} ${v === 1 ? "leitura precisa" : "leituras precisam"} de verificação com a SMAMUS.` : "Nenhuma leitura está em verificação."}${G ? ` A previsão de amanhã acertou a faixa em ${nf(G.faixa_amanha)}% dos dias do último ano.` : ""}`;
}
const seguro = (nome, f) => { try { f(); } catch (e) { console.error(nome, e); } };
function calculaPrevisao() {
  previsao = null; if (brutoAr) try { previsao = calcula(confereAr(brutoAr), AGORA); } catch (e) { console.warn("previsão", e); }
  if (previsao && !estDe(estGraf)) estGraf = (previsao.dias[1].pior || previsao.dias[0].pior || { est: porConf()[0] || EST[0] }).est.id;
}
function desenha() {
  if (!estDe(selecionada)) { selecionada = (porConf()[0] || EST[0]).id; regiao = estDe(selecionada).n ?? 16; }
  [["manchete", montaManchete], ["satélite na manchete", montaLinhaSat], ["lista", montaLista], ["detalhe", montaDetalhe], ["mapa", montaMapa], ["cartão", montaCartao], ["o que fazer", montaHoje], ["melhor horário", montaHoras], ["regiões", montaTabRegioes], ["dias", montaDias], ["estado", montaEstado],
    ["gráfico", () => $("#caixa-graf").open || !previsao ? montaGrafico() : ($("#caixa-graf").hidden = false)], ["régua", montaRegua], ["limites", montaTabelaFaixas], ["cuidados", montaCuidados], ["satélite", montaSatelite], ["caminho do ar", montaCaminho], ["ventos", montaVentos], ["ano", montaAno], ["confiança", montaConfianca], ["prioridade", montaPrioridade], ["Fepam", montaFepam], ["resumos", montaResumos], ["fontes", montaFontes]].forEach(q => seguro(...q));
}
function preparaCampos() {
  $("#sel-lugar").replaceChildren(el("option", { value: "" }, "Cidade toda"), ...[...MAPA.regioes].sort((a, b) => a.nome.localeCompare(b.nome)).map(r => el("option", { value: r.n }, r.nome))); if (!MAPA.regioes.some(r => r.n === lugar)) lugar = null;
  $("#sel-perfil").replaceChildren(...Object.entries(PERFIL).map(([k, p]) => el("option", { value: k }, p.nome)));
  $("#sel-ano").replaceChildren(el("option", { value: "pior" }, "Pior estação de cada dia"), ...EST.map(e => el("option", { value: e.id }, e.nome))); $("#sel-ano").value = anoEst;
  $("#sel-est").replaceChildren(...EST.map(e => el("option", { value: e.id }, e.nome)));
  $("#seg-pol").replaceChildren(...Object.keys(GRAF).map(p => el("button", { type: "button", "data-pol": p, onclick: () => { poluente = p; montaGrafico(); } }, POL[p].nome)));
}
const HORAS_CAMS = 14;
let carregadoEm = 0, carregando = false;
async function recarrega(forca) {
  if (CONGELADO || carregando) return; carregando = true;
  const t = "?t=" + Math.floor(Date.now() / 6e4), le = (n, ms = 15000) => busca(`dados/${n}.json${t}`, ms);
  try {
    const [a, m, y, s, d, v, g, w] = await Promise.allSettled([le("ar"), MAPA || le("mapa"), le("ano"), SAT || le("satelite"), le("satelite_diario"), VALID || le("validacao"), REG || le("regioes"), AM || le("america")]), bom = r => r.status === "fulfilled" ? r.value : null;
    MAPA = bom(m) || MAPA; ANO = bom(y) || ANO; SAT = bom(s) || SAT; DIARIO = bom(d) || DIARIO; VALID = bom(v) || VALID; REG = bom(g) || REG; AM = bom(w) || AM;
    if (!bom(a) || !MAPA) { if (!AR) throw a.reason || m.reason || new Error("sem dados"); }
    else recebeAr(bom(a));
    if (AR.calor && !calor.dias.length) calor = AR.calor; if (AR.calorReg && !calorReg.quando) calorReg = AR.calorReg;
    if (AR.cams && (!brutoAr || (AR.cams.buscado_em || "") > (brutoAr.buscado_em || ""))) brutoAr = AR.cams;
    $("#falha").hidden = true; document.body.classList.remove("vazio"); calculaPrevisao(); if (!$("#sel-est").options.length) preparaCampos(); desenha(); $("#guardar").hidden = false; carregadoEm = Date.now();
    /* Calor sempre do painel do CISC, na hora. A previsão do ar só se a guardada estiver velha. */
    const velha = !brutoAr || !brutoAr.buscado_em || horasEntre(brutoAr.buscado_em, agoraISO()) > HORAS_CAMS || !previsao || forca === true;
    const [c, r, p] = await Promise.allSettled([busca(URL_CALOR, 9000).then(lerCalor), busca(URL_REG, 12000).then(lerReg), velha ? busca(URL_AR, 9000).then(lerAr) : null]);
    if (bom(c)) calor = c.value; if (bom(r)) calorReg = r.value; if (bom(p)) { brutoAr = p.value; calculaPrevisao(); }
    if (bom(c) || bom(r) || bom(p)) desenha();
  } catch (e) {
    console.error("dados", e);
    if (!AR) { const f = $("#falha"); f.hidden = false; f.replaceChildren(el("p", {}, el("strong", {}, "Não deu para carregar os dados."), " Confira a internet e tente de novo."), el("button", { type: "button", class: "btn-tabela", onclick: () => recarrega(true) }, "Tentar de novo")); $("#manchete").textContent = "Sem dados no momento"; }
  } finally { carregando = false; }
}
function iniciaCopia() {
  MAPA = CONGELADO.mapa; ANO = CONGELADO.ano; SAT = CONGELADO.sat; DIARIO = CONGELADO.diario; VALID = CONGELADO.valid; REG = CONGELADO.reg; AM = CONGELADO.america; calor = CONGELADO.calor; calorReg = CONGELADO.calorReg; brutoAr = CONGELADO.previsao;
  document.body.classList.remove("vazio"); recebeAr(CONGELADO.ar); calculaPrevisao(); preparaCampos(); desenha();
}

$$("#seg-hoje button").forEach(b => b.addEventListener("click", () => { diaCartao = +b.dataset.dia; montaHoje(); }));
$("#sel-lugar").addEventListener("change", ev => { lugar = ev.target.value === "" ? null : +ev.target.value; mudaEscolha(); if (lugar != null) escolheRegiao(lugar); });
$("#btn-imagem").addEventListener("click", ev => comAviso(ev.currentTarget, "Montando a imagem", "Imagem baixada", mandaImagem));
$("#btn-texto").addEventListener("click", ev => comAviso(ev.currentTarget, "Copiando", "Texto copiado", copiaTexto));
$("#sel-perfil").addEventListener("change", ev => { perfil = ev.target.value; mudaEscolha(); });
$("#sel-ano").addEventListener("change", ev => { anoEst = ev.target.value; montaAno(); });
$$("#seg-mapa button").forEach(b => b.addEventListener("click", () => { noMapa = b.dataset.mapa; montaMapa(); }));
$$("#seg-sat button").forEach(b => b.addEventListener("click", () => { noSat = b.dataset.sat; montaSatMapa(); }));
$("#sel-est").addEventListener("change", ev => { estGraf = ev.target.value; montaGrafico(); });
$("#btn-tabela").addEventListener("click", () => { emTabela = !emTabela; montaGrafico(); });
$("#caixa-graf").addEventListener("toggle", ev => { if (ev.target.open) montaGrafico(); });
$("#caixa-vem").addEventListener("toggle", ev => { if (ev.target.open) { montaCaminho(); montaVentos(); } });
$$("#seg-prior button").forEach(b => b.addEventListener("click", () => { nota = b.dataset.nota; montaPrioridade(); }));
$("#caixa-prior").addEventListener("toggle", ev => { if (ev.target.open) montaPrioridade(); });
$("#caixa-sat").addEventListener("toggle", ev => { if (ev.target.open) { montaSatMapa(); montaSatExtra(); } });
$("#caixa-verif").addEventListener("toggle", ev => { if (ev.target.open) montaAnalise(); });
$("#guardar").addEventListener("click", guardaCopia);
$$(".dobra-btn").forEach(b => { b.dataset.abre = b.textContent; b.addEventListener("click", () => { const s = b.closest(".dobra"); abreDobra(s, !s.classList.contains("aberta")); }); });
document.addEventListener("click", ev => { const a = ev.target.closest('a[href^="#"]'), t = a && document.getElementById(a.getAttribute("href").slice(1)); if (t) abreDobra(t.closest(".dobra"), true); });
let larg = $("main").clientWidth;
new ResizeObserver(() => { const w = $("main").clientWidth; if (!AR || Math.abs(w - larg) < 2) { larg = AR ? larg : w; return; } larg = w; [montaSatelite, montaAno, montaConfianca].forEach(f => seguro("largura", f)); if (previsao && !emTabela && $("#caixa-graf").open) montaGrafico(); }).observe($("main"));
if (CONGELADO) iniciaCopia();
else {
  /* Quem chega por um endereço com #confianca, por exemplo, vai direto para aquela parte, que só tem lugar certo depois dos dados. */
  recarrega().then(() => { const t = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (t && scrollY < 5) { abreDobra(t.closest(".dobra"), true); t.scrollIntoView({ behavior: "instant" }); } });
  /* A página aberta se atualiza sozinha a cada 10 minutos, e também quando volta a ficar visível. */
  setInterval(() => { if (!document.hidden) recarrega(); }, 6e5);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - carregadoEm > 6e5) recarrega(); });
}
