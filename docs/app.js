"use strict";
/* Página como veio do servidor, guardada antes de qualquer mudança. O botão "Guardar cópia" parte dela. */
const ORIGINAL = "<!doctype html>\n" + document.documentElement.outerHTML;
const CONGELADO = JSON.parse(document.getElementById("congelado").textContent);

/* ---------- Regras do índice (MMA, orientação técnica de jan/2025) ---------- */
const CAT = [
  { n: 1, nome: "Boa", de: 0, ate: 40 }, { n: 2, nome: "Moderada", de: 41, ate: 80 }, { n: 3, nome: "Ruim", de: 81, ate: 120 },
  { n: 4, nome: "Muito ruim", de: 121, ate: 200 }, { n: 5, nome: "Péssima", de: 201, ate: 400 }];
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
const EXT = ["nenhuma", "uma", "duas", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez"], ext = n => EXT[n] || String(n);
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
   satelite.json      MP2,5 de longo prazo por satélite     validacao.json   testes com um ano de dados */
let AR = null, MAPA = null, ANO = null, SAT = null, DIARIO = null, VALID = null;
let EST = [], HIST = null, POS = new Map(), HISTFIM = "", AGORA = "", ULTIMA = null;
let calor = { dias: [] }, calorReg = { quando: null, r: {} }, brutoAr = null, previsao = null;
let modo = "conf", selecionada = null, noMapa = "ar", regiao = null, noSat = "mp25", poluente = "o3", estGraf = null, emTabela = false;

const HORAS_VELHA = 4, BASE = ["mp25", "mp10", "o3"];
/* A leitura está fora do índice conferido nesta hora? Sem hora, vale agora. */
const emVerif = (id, p, hora) => AR.verificacao.some(v => v.fora !== false && v.pol === p && v.est.includes(id) && (!hora || v.desde <= hora));
/* A leitura continua no índice, mas está em dúvida. */
const emDuvida = (id, p) => AR.verificacao.find(v => v.fora === false && v.pol === p && v.est.includes(id)) || null;
function recebeAr(j) {
  if (!j || !Array.isArray(j.estacoes) || !j.historico || !Array.isArray(j.verificacao)) throw new Error("ar.json fora do formato");
  AR = j; HIST = j.historico; AGORA = quandoISO().slice(0, 13) + ":00";
  POS = new Map(Array.from({ length: HIST.n }, (_, i) => [somaHoras(HIST.t0, i), i])); HISTFIM = somaHoras(HIST.t0, HIST.n - 1);
  EST = j.estacoes.map(e => {
    const tem = ORDEM.filter(p => e.pol[p] != null), bons = tem.filter(p => !emVerif(e.id, p)), topo = l => l.length ? l.reduce((a, p) => e.pol[p] > e.pol[a] ? p : a) : null;
    /* Sem partícula nem ozônio o índice enganaria, porque são eles que definem a faixa quase sempre. */
    const qConf = bons.some(p => BASE.includes(p)) ? topo(bons) : null, qPub = topo(tem), nova = !!e.hora && horasEntre(e.hora, AGORA) <= HORAS_VELHA;
    return { ...e, qConf, qPub, conf: qConf && e.pol[qConf], pub: e.pub ?? (qPub ? e.pol[qPub] : null), nova, viva: nova && qConf != null };
  });
  ULTIMA = EST.filter(e => e.nova).map(e => e.hora).sort().pop() || EST.map(e => e.hora).filter(Boolean).sort().pop() || null;
}
const vivas = () => EST.filter(e => e.viva), indice = e => modo === "conf" ? e.conf : e.pub, define = e => modo === "conf" ? e.qConf : e.qPub;
const porConf = () => vivas().sort((a, b) => b.conf - a.conf), estDe = id => EST.find(e => e.id === id), em = e => `${e.prep} ${e.nome}`, de = e => `${e.prep === "no" ? "do" : "da"} ${e.nome}`;
/* O índice publicado só aparece ao lado quando é maior que o conferido. */
const difere = e => e.pub != null && e.conf != null && e.pub > e.conf;
const estimado = () => { const v = vivas(); return v.length >= 3 ? Math.round(media(v.map(e => e.conf))) : null; };
const estDaRegiao = n => porConf().find(e => e.n === n) || null, distDe = n => AR.distancias[n];
const todas6 = () => vivas().length === EST.length ? `das ${ext(EST.length)} estações` : `das ${ext(vivas().length)} estações com leitura`;

/* ---------- 1. Agora ---------- */
const diasQuentes = () => calor.dias.filter(q => q.nivel >= 4 && q.data >= hojeISO());
function montaManchete() {
  const l = porConf(), n = l.length, q = diasQuentes(), tudo = n === EST.length;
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
    partes.push("O maior índice conferido é ", el("strong", {}, String(top.conf)), `, ${em(top)}, na faixa ${pior.nome}, por ${POL[top.qConf].nome}.`);
    const dif = l.filter(e => difere(e) && categoria(e.pub).n !== categoria(e.conf).n).sort((a, b) => b.pub - a.pub), ps = [...new Set(dif.map(e => POL[e.qPub].nome))];
    if (dif.length) partes.push(dif.length === 1 ? ` A SMAMUS publica ${dif[0].pub} ${em(dif[0])}, faixa ${categoria(dif[0].pub).nome}, por um ${ps[0]} que está em verificação. `
      : ` A SMAMUS publica ${junta(dif.map(e => `${e.pub} (${categoria(e.pub).nome}) ${em(e)}`))}. A diferença vem ${junta(ps.map(p => "do " + p))}, que ${ps.length === 1 ? "está" : "estão"} em verificação. `, el("a", { href: "#confianca" }, "Veja por quê"), ".");
  }
  const am = previsao && previsao.dias[1].pior, faixaAm = am && categoria(am.iqar), arPior = (n && categoria(l[0].conf).n > 1) || (am && faixaAm.n > 1);
  if (am && faixaAm.n > 1) partes.push(" Para amanhã, a previsão é de faixa ", el("strong", {}, faixaAm.nome), `, com índice até ${am.iqar} ${em(am.est)}.`);
  if (q.length) partes.push(arPior ? " O " : " O alerta dos próximos dias é o ", el("strong", {}, "calor"), `${arPior ? " também preocupa, com" : ","} nível ${junta([...new Set(q.map(d => String(d.nivel)))])} em ${junta(q.map(d => ddmm(d.data)))}.`);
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
  selecionada = id; $$("[data-est]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.est === id))); montaDetalhe();
}
const acende = (id, liga) => document.querySelector(`.marc[data-est="${id}"]`)?.classList.toggle("aceso", liga);
function montaLista() {
  const com = EST.filter(e => e.nova && indice(e) != null).sort((a, b) => indice(b) - indice(a)), sem = EST.filter(e => !com.includes(e)), max = com.length ? indice(com[0]) : 0, n = max <= 110 ? 3 : max <= 185 ? 4 : 5;
  $$("#seg-modo button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.modo === modo)));
  $("#lista-ajuda").textContent = modo === "conf" ? "Sem as leituras em verificação. Quanto maior o número, pior o ar." : "Como a SMAMUS publica. Quanto maior o número, pior o ar.";
  $("#faixas-topo").replaceChildren(...CAT.slice(0, n).map(c => el("span", {}, el("b", {}, c.nome), `até ${c.ate}`)));
  $("#lista").replaceChildren(...com.map(e => {
    const i = indice(e), c = categoria(i), x = posicao(i, n), outro = modo === "conf" && difere(e);
    return el("li", {}, el("button", { class: "est linha", type: "button", "data-est": e.id, "aria-pressed": String(e.id === selecionada), onclick: () => escolhe(e.id), onpointerenter: () => acende(e.id, true), onpointerleave: () => acende(e.id, false) },
      el("span", { class: "nome" }, el("b", {}, e.nome), el("small", {}, e.bairro, outro && [", ", el("em", {}, `publicado ${e.pub}`)], e.hora !== ULTIMA && `, ${as(e.hora)}`)),
      el("span", { class: "trilho" }, CAT.slice(0, n).map(k => el("i", { class: "f" + k.n })), el("span", { class: "ponto f" + c.n, style: `left:${x}%` }), el("span", { class: "num" + (x > 88 ? " esq" : ""), style: `left:${x}%` }, String(i)), el("span", { class: "vh" }, `, faixa ${c.nome}, definido pelo `)),
      el("span", { class: "quem" }, define(e) ? POL[define(e)].nome : "")));
  }), ...sem.map(e => el("li", { class: "fora" }, el("div", { class: "nome" }, el("b", {}, e.nome), el("small", {}, e.bairro)), el("span", {}, !e.hora ? "sem leitura nos últimos 7 dias" : !e.nova ? `sem leitura desde ${horaMin(e.hora)} de ${ddmm(e.hora)}` : "sem leitura conferida agora"))));
}
function montaDetalhe() {
  const e = estDe(selecionada), cx = $("#detalhe"); if (!e || !Object.keys(e.pol).length) { cx.replaceChildren(); return; }
  const i = indice(e), max = Math.max(...Object.values(e.pol)), n = max <= 72 ? 2 : max <= 110 ? 3 : max <= 185 ? 4 : 5, ver = ORDEM.filter(p => e.pol[p] != null && emVerif(e.id, p));
  cx.replaceChildren(
    el("div", { class: "topo" }, el("h3", {}, `Poluentes ${em(e)}`), i != null && el("span", { class: "chip f" + categoria(i).n }, `${categoria(i).nome}, ${i}`)),
    el("p", { class: "meta" }, `${e.bairro}, região ${e.regiao || "fora do mapa"}. Estação ${e.tipo}.` + (e.nova ? "" : ` Leitura antiga, ${das(e.hora)} de ${ddmm(e.hora)}.`)),
    el("ul", { class: "barras" }, ORDEM.map(p => { const v = e.pol[p]; return el("li", { class: v == null ? "falta" : ver.includes(p) ? "verif" : p === e.qConf ? "maior" : "" },
      el("span", { class: "rot" }, POL[p].nome), el("span", { class: "tr", style: `--ref:${100 / n}%` }, el("i", { style: `width:${v == null ? 0 : posicao(v, n)}%` })),
      el("span", { class: "val" }, v == null ? "" : String(v)), el("span", { class: "expl" }, v == null ? "sem leitura" : ver.includes(p) ? el("span", { class: "tarja" }, "em verificação") : emDuvida(e.id, p) ? el("span", { class: "tarja" }, emDuvida(e.id, p).rotulo) : POL[p].desc)); })),
    el("p", { class: "nota" }, "A linha tracejada marca 40, o fim da faixa Boa. O maior valor define o índice" + (ver.length ? `, sem contar ${junta(ver.map(p => POL[p].nome))} no conferido. ` : ". "), ver.length > 0 && el("a", { href: "#confianca" }, "Veja por quê"), ver.length > 0 && "."));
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
    const c = e.viva ? categoria(e.conf) : null, b = el("button", { class: "marc" + (c ? " f" + c.n : " vazio"), type: "button", "data-est": e.id, "aria-pressed": String(e.id === selecionada), "aria-label": c ? `${e.nome}, índice conferido ${e.conf}, faixa ${c.nome}` : `${e.nome}, sem leitura recente`, style: `left:${e.x}%;top:${e.y}%` }, c ? String(e.conf) : "?");
    const abre = () => { const r = b.getBoundingClientRect(); mostraDica(r.left + r.width / 2, r.top + r.height / 2, el("div", { class: "t" }, e.nome), c ? el("div", {}, el("strong", {}, `${e.conf}, ${c.nome}`)) : el("div", {}, "Sem leitura recente"), c && el("div", {}, `${POL[e.qConf].nome} define o índice.`), c && difere(e) && el("div", {}, `Publicado ${e.pub}, por ${POL[e.qPub].nome} em verificação.`)); };
    b.addEventListener("click", () => { escolhe(e.id); if (e.n) escolheRegiao(e.n); });
    b.addEventListener("pointerenter", abre); b.addEventListener("pointerleave", escondeDica); b.addEventListener("focus", abre); b.addEventListener("blur", escondeDica);
    return [b, el("span", { class: "marc-nome " + e.lado, style: `left:${e.x}%;top:${e.y}%`, "aria-hidden": "true" }, e.nome)];
  }) : m.regioes.filter(calorDe).map(r => el("span", { class: "rot-cal", "aria-hidden": "true", style: `left:${r.px}%;top:${r.py}%` }, nf(calorDe(r).u, 0) + "°"));
  $("#mapa").replaceChildren(s, el("span", { class: "rio", "aria-hidden": "true" }, "Guaíba"), ...nos);
  $("#mapa-titulo").textContent = ar ? "Ar por região" : "Calor por região";
  $("#mapa-ajuda").textContent = ar ? (ULTIMA ? `Índice conferido, ${as(ULTIMA)} de ${ddmm(ULTIMA)}` : "") : calorReg.quando ? `Sensação térmica (UTCI), ${as(calorReg.quando)} de ${ddmm(calorReg.quando)}` : "Sem dado de calor agora";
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

/* ---------- 2. Próximos dias ---------- */
const URL_AR = "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=-30.03&longitude=-51.23&hourly=pm2_5,pm10,ozone,nitrogen_dioxide,aerosol_optical_depth&timezone=America%2FSao_Paulo&past_days=5&forecast_days=5";
const URL_CALOR = PAINEL_CALOR + "dados/previsao.json", URL_REG = PAINEL_CALOR + "dados/estacoes.json";
const PREV = ["o3", "mp25", "mp10", "no2"], JAN = { o3: 8, mp25: 24, mp10: 24, no2: 1 };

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
function lerCalor(j) {
  const d = (j && Array.isArray(j.dias) ? j.dias : []).filter(x => x && /^\d{4}-\d\d-\d\d$/.test(x.data) && x.nivel >= 1 && x.nivel <= 5);
  if (!d.length) throw new Error("sem dias"); return { gerado_em: j.gerado_em, dias: d.map(x => ({ data: x.data, nivel: x.nivel, sensacao: { max: x.sensacao && x.sensacao.max }, janela: x.janela, publico: x.publico })) };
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
   anteriores e exige ao menos 3. No ozônio usa a razão, nos demais a diferença. */
function fatores(est, p, mod, iM, base) {
  return Array.from({ length: 24 }, (_, h) => {
    const v = [];
    for (let d = 1; d <= 4; d++) {
      const t = somaHoras(base + "T00:00", h - 24 * d), o = concDe(p, medido(est, p, t)), m = iM.has(t) ? mod[p][iM.get(t)] : null;
      if (o == null || m == null) continue;
      if (p !== "o3") v.push(o - m); else if (m > 0) v.push(o / m);
    }
    return v.length >= 3 ? media(v) : null;
  });
}
const aplica = (p, m, f) => m == null || f == null ? null : p === "o3" ? m * f : Math.max(0, m + f);
/* SO₂ e CO não têm previsão na regra europeia. Entram no índice do dia só com o que já foi medido. */
const medidoSemPrev = (e, d) => Object.fromEntries(["so2", "co"].map(p => [p, maior(Array.from({ length: 24 }, (_, h) => medido(e.id, p, somaHoras(d + "T00:00", h))))]));

function calcula(s, agora) {
  const base = agora.slice(0, 10), iM = new Map(s.hora.map((t, i) => [t, i])), iA = iM.get(agora), i0 = iM.get(base + "T00:00");
  if (iA == null || i0 == null || !iM.has(somaHoras(agora, 24))) throw new Error("a previsão não cobre a hora atual");
  const mod = Object.fromEntries(PREV.map(p => [p, s[p].map((_, i) => movel(s[p], i, JAN[p]))])), ajus = {};
  EST.forEach(e => { ajus[e.id] = {}; PREV.forEach(p => { const f = fatores(e.id, p, mod, iM, base); ajus[e.id][p] = s.hora.map((t, i) => i >= i0 && i <= iA + 48 ? aplica(p, mod[p][i], f[+t.slice(11, 13)]) : null); }); });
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
  return { ...s, mod, ajus, dias, base, iA, i0, ajustou };
}
/* Sem previsão, hoje ainda mostra o que já foi medido. */
function medidoNoDia(d) {
  const l = EST.map(e => { const sub = medidoSemPrev(e, d); PREV.forEach(p => { sub[p] = maior(Array.from({ length: 24 }, (_, h) => medido(e.id, p, somaHoras(d + "T00:00", h)))); }); if (!BASE.some(p => sub[p] != null)) return null; const quem = ORDEM.filter(p => sub[p] != null).reduce((a, p) => sub[p] > sub[a] ? p : a); return { est: e, quem, iqar: sub[quem] }; }).filter(Boolean);
  return l.length ? l.reduce((a, x) => x.iqar > a.iqar ? x : a) : null;
}

const DIR = { "1": ["↑", "sobe", "sobem"], "0": ["→", "estável", "estáveis"], "-1": ["↓", "cai", "caem"] };
function celulaAr(d) {
  const k = d.pior || (d.data === hojeISO() ? medidoNoDia(d.data) : null);
  if (k) {
    const c = categoria(k.iqar);
    return el("div", { class: "cel f" + c.n }, el("span", { class: "vh" }, "Ar: "), el("b", {}, c.nome), el("span", { class: "ln" }, `índice até\u00a0${k.iqar}, ${POL[k.quem].nome}`), el("span", { class: "ln" }, d.pior ? em(k.est) : `medido até ${horaMin(ULTIMA)}`));
  }
  const t = d.tend, txt = (v, nome, j) => v == null ? null : `${DIR[v][0]} ${nome} ${DIR[v][j]}`;
  if (!t || (t.o3 == null && t.mp25 == null)) return el("div", { class: "cel tend" }, el("span", { class: "vh" }, "Ar: "), el("b", {}, previsao ? (d.n ? "Sem dado" : "Sem índice") : "Sem previsão"), el("span", { class: "ln" }, !previsao ? "a previsão não respondeu" : d.n ? "a previsão não chega a este dia" : "falta histórico das estações"));
  return el("div", { class: "cel tend" }, el("span", { class: "vh" }, "Ar, tendência: "), el("b", {}, txt(t.o3, "Ozônio", 1) || txt(t.mp25, "Partículas", 2)), t.o3 != null && t.mp25 != null && el("span", { class: "ln" }, txt(t.mp25, "Partículas", 2)), el("span", { class: "ln" }, "frente a hoje"));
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
  const cx = $("#juntos"), quentes = diasQuentes().filter(q => dias.some(d => d.data === q.data)); cx.hidden = false;
  if (!flag.length) {
    const so = quentes.length > 0 && [el("p", {}, `${junta(quentes.map((q, i) => nomeDia(q.data, i)))} ${quentes.length > 1 ? "estão" : "está"} em nível ${junta([...new Set(quentes.map(q => String(q.nivel)))])} no Protocolo de Calor. ${(quentes[0].publico || [])[0] || ""} Veja a orientação completa no `, ligacao(PAINEL_CALOR, "Painel de Sensação Térmica"), ".")];
    const ar = previsao && previsao.ajustou && calor.dias.length > 0 && el("p", {}, `Ar pior e calor forte não se juntam hoje nem amanhã. O aviso conjunto aparece com calor nível 3 ou mais e ar fora da faixa Boa no mesmo dia.`);
    if (!so && !ar) { cx.hidden = true; return; }
    cx.replaceChildren(...[el("h3", {}, so ? "O calor sozinho já pede cuidado" : "Sem calor e ar pior juntos por enquanto"), ...(so || []), ar].filter(Boolean)); return;
  }
  const pior = flag.reduce((a, b) => b.q.nivel * 10 + b.cat.n > a.q.nivel * 10 + a.cat.n ? b : a);
  cx.replaceChildren(el("h3", {}, "Calor forte e ar pior no mesmo dia"),
    el("p", {}, `${junta(flag.map((f, i) => nomeDia(f.d.data, i)))} ${flag.length > 1 ? "juntam" : "junta"} calor nível 3 ou mais e ar fora da faixa Boa, ${em(pior.d.pior.est)}.` + (pior.q.janela ? ` ${maius(naSemana(pior.d.data))}, o horário mais crítico do calor vai das ${pior.q.janela}.` : "")),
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
  return `Nos 4 dias antes de ${ddmm(s.base)}, ${JAN[p] === 24 ? "a média ficou em" : "o pico do dia ficou, em média, em"} ${nf(media(A))} µg/m³ na estação e ${nf(media(B))} no CAMS.` + (s.ajustou ? " O ajuste corrige essa diferença com a média desses dias, por isso a linha azul pode não emendar na última leitura." : "");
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
  $("#colunas").replaceChildren(
    el("div", {}, el("h4", {}, "Toda a população"), ul(t.geral)),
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

/* Mais poluição é sempre a cor que mais se afasta do fundo, escura no tema claro e clara no escuro. */
const RAMPAS = { claro: [[222, 236, 238], [135, 190, 194], [0, 109, 119], [11, 48, 62]], escuro: [[36, 70, 80], [48, 118, 128], [109, 198, 198], [226, 250, 248]] };
const rampa = () => RAMPAS[escuro() ? "escuro" : "claro"];
function corRampa(t) { const R = rampa(); t = Math.max(0, Math.min(1, t)) * 3; const i = Math.min(2, Math.floor(t)), f = t - i; return `rgb(${R[i].map((a, k) => Math.round(a + (R[i + 1][k] - a) * f)).join()})`; }
function montaSatMapa() {
  const N = DIARIO && DIARIO.no2, temMp = !!(SAT && SAT.pm25), temNo2 = !!(N && N.v); $("#sat-mapas").hidden = !temMp && !temNo2; if (!temMp && !temNo2) return;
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
let anoEst = "pior", anoTipo = "conf", anoDia = null;
const doAno = (tipo, d) => anoEst === "pior" ? idsAno().reduce((a, id) => { const v = ANO[tipo][id][d]; return v != null && (a == null || v > a.v) ? { v, e: estDe(id) } : a; }, null) : ANO[tipo][anoEst][d] == null ? null : { v: ANO[tipo][anoEst][d], e: estDe(anoEst) };
function contaAno(tipo) { const c = [0, 0, 0, 0, 0, 0]; for (let d = 0; d < ANO.n; d++) { const q = doAno(tipo, d); c[q ? categoria(q.v).n : 0]++; } return c; }
/* "26 a 28/06", ou "28/02 a 01/03" quando muda o mês */
const periodo = (a, b) => a === b ? ddmm(diaAno(a)) : diaAno(a).slice(5, 7) === diaAno(b).slice(5, 7) ? `${+diaAno(a).slice(8)} ${b - a === 1 ? "e" : "a"} ${ddmm(diaAno(b))}` : `${ddmm(diaAno(a))} a ${ddmm(diaAno(b))}`;
function montaAno() {
  const sec = $("#ano"); sec.hidden = !ANO; if (!ANO) return;
  const pub = anoTipo === "pub", c = contaAno(anoTipo), ruins = c[3] + c[4] + c[5], onde = anoEst === "pior" ? "No último ano" : `No último ano ${em(estDe(anoEst))}`;
  $$("#seg-ano button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.ano === anoTipo)));
  $("#t-ano").textContent = `${onde}, ${ruins ? `${dias_(ruins)} com ar Ruim ou pior` : "nenhum dia com ar Ruim"}${pub ? " no índice publicado" : ""}`;
  $("#ano-apoio").textContent = `Cada quadrado é um dia, de ${ddmma(ANO.d0)} a ${ddmma(diaAno(ANO.n - 1))}. O índice é o maior do dia, ${pub ? "como a SMAMUS publicou, com as leituras que estão em verificação" : "sem as leituras que estão em verificação"}.`;
  desenhaCal("#cal", anoTipo, pub ? "Índice publicado pela SMAMUS" : "Índice conferido", [el("b", {}, dias_(ruins)), ` ${anoEst === "pior" ? "com alguma estação em" : "em"} Ruim ou pior e `, el("b", {}, dias_(c[2])), " em Moderada", c[0] ? `. ${maius(dias_(c[0]))} sem dado` : ""]);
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
    ...(anoTipo === "pub" ? [el("p", { class: "ajuda" }, "Os episódios e os picos abaixo são contados pelo índice conferido.")] : []),
    el("div", {}, el("h3", {}, "Episódios que atingiram a cidade"), el("p", {}, ep.length ? `Em ${ep.length === 1 ? "uma ocasião" : `${ext(ep.length)} ocasiões`}, ao menos metade das estações saiu da faixa Boa no mesmo dia, em ${junta(ep.map(q => periodo(...q)))}. O maior índice foi ${topo.v}, em ${ddmm(diaAno(topo.d))}, ${em(estDe(topo.id))}.` : "Nenhum dia do último ano teve metade das estações fora da faixa Boa.")),
    picos.length > 0 && el("div", {}, el("h3", {}, "Picos de uma estação só"), el("p", {}, `${maius(dias_(picos.length))} em Ruim ou pior ${picos.length === 1 ? "veio" : "vieram"} de uma estação, com as outras na faixa Boa. ${porEst.map(([id, l]) => `${maius(em(estDe(id)))}, em ${junta(l.map(q => ddmm(diaAno(q.d))))}`).join(". ")}. Pode ser algo local ou do sensor.`)));
}
const NOME_TIPO = { conf: "Conferido", pub: "Publicado" };
function desenhaCal(alvo, tipo, titulo, resumo) {
  const cx = $(alvo), W = Math.max(280, cx.clientWidth || cx.parentElement.clientWidth), m = { l: W < 620 ? 0 : 34, t: 20 }, nc = Math.ceil(ANO.n / 7), cw = (W - m.l) / nc, ch = W < 620 ? 13 : 17, H = m.t + ch * 7 + 1, vao = cw < 9 ? .8 : 2, sem0 = new Date(ANO.d0 + "T12:00:00Z").getUTCDay();
  const s = sv("svg", { viewBox: `0 0 ${W} ${H}`, height: H, tabindex: 0, role: "img", "aria-label": `${titulo}. Um quadrado por dia. Use as setas para percorrer os dias.` });
  if (m.l) [0, 2, 4, 6].forEach(i => s.append(sv("text", { x: 0, y: m.t + ch * i + ch / 2 + 4.5 }, SEM[(sem0 + i) % 7].slice(0, 3).toLowerCase())));
  let ult = -1; for (let d = 0; d < ANO.n; d++) {
    const iso = diaAno(d), q = doAno(tipo, d), x = m.l + Math.floor(d / 7) * cw, y = m.t + (d % 7) * ch, mes = +iso.slice(5, 7) - 1;
    if (mes !== ult && +iso.slice(8) <= 7 && x < W - 26) { s.append(sv("text", { x, y: 12 }, MES[mes])); ult = mes; }
    s.append(sv("rect", { x: x + (q ? 0 : .5), y: y + (q ? 0 : .5), width: Math.max(1, cw - vao - (q ? 0 : 1)), height: ch - vao - (q ? 0 : 1), rx: Math.min(2, cw / 5), class: "cd" + (q ? categoria(q.v).n : 0) }));
  }
  const alvoR = sv("rect", { class: "alvo", width: cw - vao, height: ch - vao, rx: 2, visibility: "hidden" }); s.append(alvoR);
  const vai = (d, cxp, cyp) => {
    anoDia = d = Math.max(0, Math.min(ANO.n - 1, d)); const x = m.l + Math.floor(d / 7) * cw, y = m.t + (d % 7) * ch; alvoR.setAttribute("x", x); alvoR.setAttribute("y", y); alvoR.setAttribute("visibility", "visible");
    const r = s.getBoundingClientRect(), iso = diaAno(d), ln = (t, nome) => { const q = doAno(t, d); return el("div", {}, `${nome} `, el("strong", {}, q ? `${q.v}, ${categoria(q.v).nome}` : "sem dado"), q && anoEst === "pior" ? `, ${em(q.e)}` : ""); };
    /* O outro índice só aparece no dia em que os dois não são iguais. */
    const outro = tipo === "conf" ? "pub" : "conf", v = k => (doAno(k, d) || {}).v, igual = v(tipo) === v(outro);
    mostraDica(cxp ?? r.left + x * r.width / W, cyp ?? r.top + y, el("div", { class: "t" }, `${semana(iso)}, ${ddmma(iso)}`), ln(tipo, igual ? "Índice" : NOME_TIPO[tipo]), !igual && ln(outro, NOME_TIPO[outro]));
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
function montaConfianca() {
  const V = VALID || {}, T = V.regioes, itens = AR.verificacao, nomes = l => l.length === EST.filter(e => e.tipo === "compacta").length && l.every(id => estDe(id) && estDe(id).tipo === "compacta") ? `As ${ext(l.length)} estações compactas` : junta(l.map(id => (estDe(id) || { nome: id }).nome));
  $("#conf-apoio").textContent = itens.length ? "Algumas leituras não combinam com o resto da rede e precisam ser verificadas com a SMAMUS. Umas ficam fora do índice conferido até lá, outras continuam nele com aviso." : "Nenhuma leitura está em verificação agora.";
  $("#verif-tab").hidden = !itens.length;
  if (itens.length) $("#verif-tab").replaceChildren(el("table", { class: "fontes" }, el("thead", {}, el("tr", {}, ["Leitura", "Onde", "Desde", "No índice conferido", "Por quê"].map(t => el("th", {}, t)))),
    el("tbody", {}, itens.map(v => el("tr", {}, el("td", {}, el("strong", {}, POL[v.pol].nome)), el("td", {}, nomes(v.est)), el("td", {}, ddmma(v.desde)), el("td", {}, v.fora === false ? `Continua, ${v.rotulo}` : "Fica fora"), el("td", {}, v.motivo))))));
  montaAnalise();
  $("#estim-1").textContent = T ? `Testamos escondendo uma estação por vez, hora a hora, de ${ddmma(T.de)} a ${ddmma(T.ate)}. A média das outras errou ${nf(T.erro, T.erro % 1 ? 1 : 0)} pontos do índice, em média, e acertou a faixa em ${nf(T.mesma)}% das horas.` : "";
  $("#estim-2").textContent = T ? `O ponto fraco são os episódios de um lugar só. Quando a estação escondida saiu da faixa Boa, a média das outras percebeu em ${nf(T.pega)}% das horas.` : "";
  $("#estim-3").textContent = `As estações cobrem ${nf(AR.cobertura)}% da área da cidade, considerando os 2 km de alcance que a SMAMUS informa.`;
  const P = V.previsao || {}, frase = (p, nome) => p && p.cams != null ? `${nome}, o erro médio ${p.ajustado < p.cams ? "caiu" : "foi"} de ${nf(p.cams, 1)} para ${nf(p.ajustado, 1)} µg/m³` : null, fr = validos([frase(P.o3, "No ozônio"), frase(P.mp25, "nas partículas finas")]);
  $("#estim-4").hidden = !fr.length; if (fr.length) $("#estim-4").textContent = `A correção da previsão pelas estações foi testada com um ano de dados, sempre para o dia seguinte. ${maius(fr.join(" e, "))}.`;
  const com = new Set(vivas().map(e => e.n)), l = MAPA.regioes.filter(r => !com.has(r.n)).map(r => ({ ...r, dist: distDe(r.n) })).sort((a, b) => b.dist - a.dist), mx = l.length ? l[0].dist : 1;
  $("#dists").replaceChildren(...l.map(r => el("li", {}, el("span", {}, r.nome), el("i", { style: `width:${r.dist / mx * 100}%` }), el("b", {}, `${nf(r.dist, 1)} km`))));
}
function montaFontes() {
  const t = (id, x) => { $(id).textContent = x || "Sem dado ainda"; }, c = previsao || AR.cams, u = ultimaFumaca(), Q = DIARIO && DIARIO.queimadas;
  t("#font-est", AR.helper_em && `De hora em hora. A última coleta foi ${as(AR.helper_em)} de ${ddmm(AR.helper_em)}.`);
  t("#font-cams", c && c.buscado_em && `O modelo sai duas vezes por dia. Buscado ${as(c.buscado_em)} de ${ddmm(c.buscado_em)}.`);
  t("#font-calor", calor.gerado_em && `Lido quando a página abre. Previsão gerada ${as(calor.gerado_em)} de ${ddmm(calor.gerado_em)}.`);
  t("#font-s5p", u && `Uma ou duas passagens por dia, no início da tarde. A última com dado foi em ${ddmm(u.d)}.`);
  t("#font-inpe", Q && Q.em && `Várias vezes por dia. Buscado ${as(Q.em)} de ${ddmm(Q.em)}.`);
  t("#font-satpm", SAT && SAT.pm25 && `Uma vez por ano. O mapa usa a ${SAT.pm25.rotulo}.`);
}

/* ---------- Tema, cópia e início ---------- */
const raiz = document.documentElement, btTema = $("#tema"), mq = matchMedia("(prefers-color-scheme: dark)");
const escuro = () => raiz.dataset.theme ? raiz.dataset.theme === "dark" : mq.matches;
const rotTema = () => { btTema.textContent = escuro() ? "Tema claro" : "Tema escuro"; if (AR) montaSatMapa(); };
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
    const estado = JSON.stringify({ quando: q, ar: AR, mapa: MAPA, ano: ANO, sat: SAT, diario: DIARIO, valid: VALID, previsao: brutoAr, calor, calorReg }).replace(/</g, "\\u003c");
    html = html.replace(/<link rel="stylesheet" href="estilo\.css">/, () => `<style>\n${css}\n</style>`)
      .replace(/(<script id="congelado" type="application\/json">)[\s\S]*?(<\/script>)/, (_, a, z) => a + estado + z)
      .replace(/<script src="app\.js"><\/script>/, () => `<script>\n${js}\n<\/script>`);
    const u = URL.createObjectURL(new Blob([html], { type: "text/html" })), a = el("a", { href: u, download: `Painel_Qualidade_do_Ar_POA_${q.slice(0, 10)}_${q.slice(11, 13)}h${q.slice(14, 16)}.html` });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); b.textContent = "Cópia guardada";
  } catch (e) { console.warn("cópia", e); b.textContent = "Não deu certo, tente de novo"; }
  setTimeout(() => { b.textContent = rotulo; b.disabled = false; }, 3500);
}

const seguro = (nome, f) => { try { f(); } catch (e) { console.error(nome, e); } };
function calculaPrevisao() {
  previsao = null; if (brutoAr) try { previsao = calcula(confereAr(brutoAr), AGORA); } catch (e) { console.warn("previsão", e); }
  if (previsao && !estDe(estGraf)) estGraf = (previsao.dias[1].pior || previsao.dias[0].pior || { est: porConf()[0] || EST[0] }).est.id;
}
function desenha() {
  if (!estDe(selecionada)) { selecionada = (porConf()[0] || EST[0]).id; regiao = estDe(selecionada).n ?? 16; }
  [["manchete", montaManchete], ["satélite na manchete", montaLinhaSat], ["lista", montaLista], ["detalhe", montaDetalhe], ["mapa", montaMapa], ["cartão", montaCartao], ["regiões", montaTabRegioes], ["dias", montaDias], ["estado", montaEstado],
    ["gráfico", () => $("#caixa-graf").open || !previsao ? montaGrafico() : ($("#caixa-graf").hidden = false)], ["régua", montaRegua], ["cuidados", montaCuidados], ["satélite", montaSatelite], ["ano", montaAno], ["confiança", montaConfianca], ["fontes", montaFontes]].forEach(q => seguro(...q));
}
function preparaCampos() {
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
    const [a, m, y, s, d, v] = await Promise.allSettled([le("ar"), MAPA || le("mapa"), le("ano"), SAT || le("satelite"), le("satelite_diario"), VALID || le("validacao")]), bom = r => r.status === "fulfilled" ? r.value : null;
    MAPA = bom(m) || MAPA; ANO = bom(y) || ANO; SAT = bom(s) || SAT; DIARIO = bom(d) || DIARIO; VALID = bom(v) || VALID;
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
  MAPA = CONGELADO.mapa; ANO = CONGELADO.ano; SAT = CONGELADO.sat; DIARIO = CONGELADO.diario; VALID = CONGELADO.valid; calor = CONGELADO.calor; calorReg = CONGELADO.calorReg; brutoAr = CONGELADO.previsao;
  document.body.classList.remove("vazio"); recebeAr(CONGELADO.ar); calculaPrevisao(); preparaCampos(); desenha();
}

$("#sel-ano").addEventListener("change", ev => { anoEst = ev.target.value; montaAno(); });
$$("#seg-ano button").forEach(b => b.addEventListener("click", () => { anoTipo = b.dataset.ano; montaAno(); }));
$$("#seg-modo button").forEach(b => b.addEventListener("click", () => { modo = b.dataset.modo; montaLista(); montaDetalhe(); }));
$$("#seg-mapa button").forEach(b => b.addEventListener("click", () => { noMapa = b.dataset.mapa; montaMapa(); }));
$$("#seg-sat button").forEach(b => b.addEventListener("click", () => { noSat = b.dataset.sat; montaSatMapa(); }));
$("#sel-est").addEventListener("change", ev => { estGraf = ev.target.value; montaGrafico(); });
$("#btn-tabela").addEventListener("click", () => { emTabela = !emTabela; montaGrafico(); });
$("#caixa-graf").addEventListener("toggle", ev => { if (ev.target.open) montaGrafico(); });
$("#caixa-verif").addEventListener("toggle", ev => { if (ev.target.open) montaAnalise(); });
$("#guardar").addEventListener("click", guardaCopia);
let larg = $("main").clientWidth;
new ResizeObserver(() => { const w = $("main").clientWidth; if (!AR || Math.abs(w - larg) < 2) { larg = AR ? larg : w; return; } larg = w; [montaSatelite, montaAno, montaConfianca].forEach(f => seguro("largura", f)); if (previsao && !emTabela && $("#caixa-graf").open) montaGrafico(); }).observe($("main"));
if (CONGELADO) iniciaCopia();
else {
  recarrega();
  /* A página aberta se atualiza sozinha a cada 10 minutos, e também quando volta a ficar visível. */
  setInterval(() => { if (!document.hidden) recarrega(); }, 6e5);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - carregadoEm > 6e5) recarrega(); });
}
