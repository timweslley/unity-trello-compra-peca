/* eslint-disable */
// @ts-nocheck
// GERADO AUTOMATICAMENTE por servidor/scripts/extrair-leitores.mjs a partir de apps-script/ — NÃO EDITAR À MÃO.
// Leitores de documentos do robô (Apps Script), copiados sem alteração para o servidor ler exatamente igual.
// Para mudar um leitor: mude no Apps Script e rode o extrator de novo.

// ---------- adaptadores do Apps Script ----------
const Utilities = {
  /** Utilities.formatDate(data, fuso, padrão) — padrões yyyy, yy, MM, dd, HH, mm, ss */
  formatDate(d, fuso, padrao) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: fuso || 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(d)).map((x) => [x.type, x.value]));
    return String(padrao).replace(/yyyy|yy|MM|dd|HH|mm|ss/g, (t) => ({ yyyy: p.year, yy: p.year.slice(2), MM: p.month, dd: p.day, HH: p.hour, mm: p.minute, ss: p.second })[t]);
  },
};
let FO_LISTA_ATUAL = null;
/** Lista de fornecedores no formato do robô: [{nome, apelidos[], cod, usos, linha}] (o servidor injeta a do banco). */
export function definirFornecedores(lista) { FO_LISTA_ATUAL = lista; }
function fo_lista_() {
  if (FO_LISTA_ATUAL) return FO_LISTA_ATUAL;
  return FO_SEMENTE.map(function (x, i) { return { nome: String(x[0]).toUpperCase(), apelidos: String(x[1] || '').split('|').map(function (s) { return s.trim().toUpperCase(); }).filter(String), cod: String(x[2] || ''), usos: 0, linha: i + 2 }; });
}

// ---------- código do robô ----------
// Fornecedores.gs:12
var FO_SEMENTE = [
  ["ACCIOLY", "ACCIOLY GM PARANÁ", "5917", "60.892.858/0003-00", "ACCIOLY GM LONDRINA"],
  ["APS", "", "5737", "01.910.513/0007-98", "APS  DISTRIBUIDORA DE AUTOPECAS E MT"],
  ["ATUAL VEICULOS", "", "7065", "13.337.223/0002-71", "ATUAL VEICULOS LTDA"],
  ["AUTOGLASS", "", "6653", "07.571.746/0063-05", "MG VIDROS AUTOMOTIVOS LTDA"],
  ["AUTOMOVEIS BARIGUI", "", "6113", "09.602.000/0001-36", "AUTOMOVEIS BARIGUI  LTDA"],
  ["AUTOPLUS", "", "5134", "02.446.766/0006-34", "AUTOPLUS COMERCIO DE VEICULOS LTDA"],
  ["AUTOPLUS FORD BLUMENAU", "AUTOPLUS FORD BLUMENAU - SC", "5659", "11.973.800/0006-10", "AUTOPLUS VEICULOS LTDA (era só CLI; Fornecedor acrescentado 21/09/2026)"],
  ["AVENIDA", "AVENIDA DISTRIBUIDORA DE TOLEDO", "629, 5601", "72.477.771/0001-85", "PAULO CESAR NAZARIO ME"],
  ["BARIGUI BYD", "", "6749", "22.303.462/0001-10", "BARIGUI BYD (Bari Imports)"],
  ["BARIGUI FRANCA", "", "2477", "07.764.255/0009-27", "BARIGUI FRANCA  COMERCIO DE AUTOMOVEIS"],
  ["BARIGUI TORRES", "BARIGUI FIAT | BARIGUI TORRES – FIAT", "5739", "79.763.884/0007-81", "BARIGUI VEICULOS LTDA"],
  ["BYD PARK SUL", "", "6763", "10.272.533/0002-67", "BYD PARK SUL  (Saga Shenzhen)"],
  ["CALTABIANO", "", "6840", "09.186.460/0001-20", "CALTABIANO  MOTORS"],
  ["CAR HOUSE", "CAR HOUSE - CHAPECO", "6694", "94.673.480/0017-62", "CAR HOUSE (Chapecó)"],
  ["CARLÃO", "", "7064", "11.931.021/0001-47", "CARLÃO  TAN BATIDOS (ver T)"],
  ["CASA DAS LATAS", "CASA DAS LATAS COLOMBO", "5688, 6862", "18.700.673/0001-10", "CASA DAS LATAS DISTRIBUIDORA DE ACESSORIO"],
  ["CAUNETO", "", "624", "32.114.889/0001-24", "CAUNETO  VEICULOS LTDA"],
  ["CHERY BARIGUI CASCAVEL", "", "4973", "12.348.206/0009-43", "BARIGUI ASIA COMERCIO DE VEICULOS LTDA"],
  ["CHERY PONTA GROSSA", "", "7035", "12.348.206/0008-62", "BARIGUI ASIA COMERCIO DE VEICULOS LTDA, fantasia CHERY PONTA GROSSA"],
  ["CIAVENA", "", "6824", "75.398.875/0001-92", "CIAVENA  (Arapongas/PR)"],
  ["COMERCIAL OESTE", "", "6866", "77.882.587/0001-34", "COMERCIAL OESTE  (Guarapuava)"],
  ["DEMAK", "", "6946", "21.437.818/0001-46", "DEMAK  COMERCIO, IMPORTACAO E EXPORTACAO"],
  ["DIPAUTO", "DIAPUTO", "5619", "76.883.255/0001-01", "DISTRIBUIDORA DE PECAS TOLEDO"],
  ["DUMAS", "", "6863", "07.897.939/0003-01", "DUMAS  (Fco. Beltrão)"],
  ["DUNA", "DUNA FIAT", "5750", "97.752.851/0004-75", "SUL PECAS E VEICULOS LTDA (só aparece por Fantasia = DUNA)"],
  ["EBRUM", "E-BRUN", "6897", "", "E-BRUN MOTORS LTDA"],
  ["EURO IMPORT", "EURO IMPORT PR | EURO IMPORT PR 3312-9800)", "7067", "05.385.004/0001-59", "EURO IMPORT COMERCIO E SERVICOS LTDA (matriz, Rua Tobias de Macedo Jr 217, Santo"],
  ["FANCAR", "FANCAR FORD | FORD FANCAR", "2233", "05.677.629/0007-80", "FANCAR DETROIT LTDA (Ford)"],
  ["FIPAL", "", "6074", "77.396.810/0013-77", "FIPAL CVEL2"],
  ["FLORENCA", "FLORENÇA | FLORENÇA - FIAT - PR", "5740", "77.968.980/0001-45", "FLORENCA VEICULOS SA"],
  ["FORAUTO", "", "6434", "", "FORAUTO  VEICULOS E PECAS LTDA"],
  ["FORMULA", "", "6784", "", "FORMULA"],
  ["GELLY OPEN", "GEELY OPEN", "4021", "04.675.147/0002-13", "OPEN VEICULOS LTDA"],
  ["GERMANO ZENI", "", "35", "", "GERMANO ZENI  VEICULOS LTDA"],
  ["GLASS BRASIL", "", "6468", "62.691.890/0001-82", "GLASS BRASIL  PARABRISAS"],
  ["GLOBO JEEP", "GLOBO - JEEP - CURITIBA | GLOBO JEEP CURITIBA", "1385", "21.687.867/0002-18", "GLOBO LAGES COM. DE VEÍCULOS"],
  ["GLOBO RENAULT", "GLOBO | GLOBO VEICULOS", "6695", "00.379.858/0007-02", "GLOBO COM. DE VEICULOS E PECAS"],
  ["HAI", "ANSAR 2.0", "6782", "05.481.897/0001-36", "HAI AUTOMOVEIS LTDA"],
  ["HYUNDAI BARIGUI", "", "5585", "07.461.763/0006-93", "BARI VEICULOS LTDA, fantasia BARIGUI HYUNDAY"],
  ["HYUNDAI C.MOURAO", "HYUNDAI C.MOURÃO", "", "", "⏳ não identificado"],
  ["HYUNDAI TOLEDO", "", "37", "19.671.772/0001-83", "ZENDAI VEICULOS LTDA"],
  ["IMPERIAL", "", "5630", "10.526.031/0001-34", "T.O BELFIORI & CIA LTDA"],
  ["KAIZEN", "KAIZEN RS", "6745", "01.694.638/0002-13", "KAIZEN RS - VEICULOS E SERVICOS LTDA"],
  ["LOVAT", "", "6864", "08.570.849/0001-02", "LOVAT  VEICULOS S/A"],
  ["LUSON", "LUSON VW PR", "6588", "78.453.669/0004-79", "LUSON VEICULOS LTDA CURITIBA"],
  ["MAJOR", "", "6773", "", "MAJOR"],
  ["MANGONI", "", "6865", "05.915.241/0001-84", "MANGONI  ACESSORIOS E AUTOCENTER (Toledo)"],
  ["MEGA", "", "6318", "28.268.736/0001-64", "MEGA  DISTRIBUIDORA"],
  ["MERCADO LIVRE", "ML", "6488, 5583", "03.007.331/0010-32", "MERCADO LIVRE BRASIL"],
  ["METRONORTE", "METRONORTE FILIAL 0004-20", "5622, 7036, 2586", "05.035.532/0001-88", "METRONORTE GM LONDRINA"],
  ["METROSUL", "", "5671", "05.783.976/0001-00", "METROSUL"],
  ["MONT KOYA", "", "6861", "04.982.217/0001-03", "MONT KOYA  (Ponta Grossa)"],
  ["NORPAVE", "NORPAVE VW PR", "7037", "78.625.993/0001-84", "NORPAVE VEICULOS S/A, fantasia NORPAVE"],
  ["OPEN CASCAVEL", "", "6902", "04.675.147/0001-32", "OPEN VEICULOS CASCAVEL"],
  ["PAOLI", "", "6755", "57.938.586/0001-57", "PAOLI"],
  ["PAULO", "PAULO UMUARAMA", "6938", "27.837.247/0001-13", "PAULO CESAR DE CARVALHO (Umuarama-PR, IE Isento)"],
  ["RBF", "MEDIADORA - ANSAR | MEDIADORA ANSAR", "6948", "64.987.298/0001-58", "RBF COMERCIO E DISTRIBUICAO DE AUTO PECAS, fantasia RBF (Curitiba/PR)"],
  ["RELL", "RELL DISTRIBUIDOR", "6783", "36.174.929/0001-84", "RELL COMERCIO DE PECAS LTDA"],
  ["RUFATO", "RUF", "5639", "04.089.533/0001-42", "RUFATO IMP. E DISTR PCS E ACESS"],
  ["RV AUTO PECAS", "", "7080", "27.499.963/0002-19", "RV AUTO PECAS LTDA, fantasia RV AUTO PECAS"],
  ["SAGA", "SAGA MG - VW | SAGA VW", "6949", "03.267.961/0001-55", "SAGA AUTOMINAS, fantasia SAGA VW (Uberlândia/MG)"],
  ["SAIKON", "", "5656", "10.404.310/0001-25", "SAIKON VEICULOS S/A"],
  ["SANTA FE", "SANTA FÉ", "6696", "11.596.056/0001-77", "SANTA FE COMERCIO DE VEICULOS S/A"],
  ["SCHERER", "", "5551", "", "SCHERER"],
  ["SERVOPA VW CURITIBA", "", "", "", "🚫 sem cadastro e sem CNPJ"],
  ["SEVEC", "SEVEC PR | SEVEC PR 3213-6060)", "7066", "00.568.480/0001-91", "SEVEC VEICULOS LTDA (grupo Servopa; Receita traz fantasia SERVOPA, gravada SEVEC"],
  ["SINOSCAR", "PRISMATEC | PRISMATEC SINOSCAR | SINOSCAR RS GM", "6953", "91.688.234/0001-29", "SINOSCAR SA, fantasia SINOSCAR RS GM (Novo Hamburgo/RS)"],
  ["SULPAR", "", "6175", "36.152.916/0010-03", "SGA VEICULOS E PECAS S.A."],
  ["TAKAI", "TAKAI HONDA | TAKAI HONDA BLUMENAU SC", "6947", "05.608.273/0001-37", "TAKAI VEICULOS LTDA"],
  ["TAN BATIDOS", "CARLÃO", "7064", "11.931.021/0001-47", "I C PRIMON & PRIMON LTDA - ME, fantasia TAN BATIDOS"],
  ["TOLI", "", "6093", "90.136.409/0008-07", "TSD LOGISTICA E DISTRIBUIDORA"],
  ["TSD CHAPECO", "TSD – CHAPECÓ", "6169", "90.136.409/0020-95", "TSD – CHAPECÓ"],
  ["TSD MARINGA", "TSD – MARINGÁ", "6153", "90.136.409/0005-56", "TSD – MARINGÁ"],
  ["VALLCAR CASCAVEL", "VALLCAR – CASCAVEL", "6660", "07.217.538/0001-00", "LIMACAR"],
  ["VALLCAR TOLEDO", "VALLCAR – TOLEDO", "5597", "07.217.538/0002-82", "LIMACAR COM DE PECAS AUTOMOTIVAS"],
  ["VETOR", "", "5521", "21.212.879/0001-05", "VETOR AUTOMOVEIS = HYUNDAI CASCAVEL"],
  ["VIA PORTO", "", "6748", "82.510.280/0001-42", "VIA PORTO"],
  ["VIP CAR", "", "5926", "", "VIP CAR"],
  ["VIPCAR", "", "6423", "", "VIPCAR  SERVICOS AUTOMOTIVOS LTDA"],
  ["VW BARIGUI", "", "2636", "08.540.795/0007-28", "VOX COMERCIO DE AUTOMOVEIS LTDA"],
  ["VW CASCAVEL", "VW CASCA", "1819", "08.540.795/0011-04", "VOX COMERCIO DE AUTOMOVEIS"],
  ["WEV ESTOQUE", "", "661", "48.777.901/0001-10", "WV AUTOMOVEIS LTDA"],
  ["ZACARIAS CAMPO MOURAO", "ZACARIAS – CAMPO MOURÃO", "2231", "79.138.608/0006-41", "ZACARIAS VEICULOS"],
  ["ZACARIAS TOLEDO", "ZACARIAS – TOLEDO", "38", "79.138.608/0008-03", "ZACARIAS VEICULOS"]
];

// Complemento.gs:93
var CP_PAL_FRACA = /^(DE|DO|DA|DOS|DAS|COM|SEM|PARA|MOTOR|MANUAL|AUTOMATICO|AUTOMATICA|COMPLETO|COMPLETA|KIT|JOGO|UNIDADE|PCS|PECA)$/;

// Complemento.gs:95
var CP_POSICAO = { DIR: 'D', DIREITO: 'D', DIREITA: 'D', LD: 'D', ESQ: 'E', ESQUERDO: 'E', ESQUERDA: 'E', LE: 'E', DIANT: 'F', DIANTEIRO: 'F', DIANTEIRA: 'F', FRENTE: 'F', TRAS: 'T', TRASEIRO: 'T', TRASEIRA: 'T', SUP: 'S', SUPERIOR: 'S', INF: 'I', INFERIOR: 'I' };

// Complemento.gs:96
var CP_EIXO = { D: 1, E: 1, F: 2, T: 2, S: 3, I: 3 };

// Complemento.gs:104
var CP_FAROL_AUX = /^(MILHAS?|NEBLINA|NEBL|AUXILIAR|AUX)$/;

// Orcamento.gs:9
var VD_SEGURADORAS = [
  ['HDI', /\bHDI\b/], ['PORTO', /PORTO SEGURO/], ['AZUL', /\bAZUL\b/], ['ITAU', /\bITAU\b/],
  ['YELUM', /\bYELUM\b/], ['SANCOR', /\bSANCOR\b/], ['BRADESCO', /\bBRADESCO\b/], ['ALLIANZ', /\bALLIANZ\b/],
  ['TOKIO', /\bTOKIO\b/], ['MAPFRE', /\bMAPFRE\b/], ['SURA', /\bSURA\b/], ['ZURICH', /\bZURICH\b/],
  ['SUHAI', /\bSUHAI\b/], ['MITSUI', /\bMITSUI\b/], ['EZZE', /\bEZZE\b/], ['DARWIN', /\bDARWIN\b/],
  ['AMERICAS', /\bAMERICAS\b/], ['SOMPO', /\bSOMPO\b/], ['GENERALI', /\bGENERALI\b/], ['ALFA', /\bALFA SEGURADORA\b/],
  ['JUSTOS', /\bJUSTOS\b/], ['PIER', /\bPIER SEGURADORA\b/], ['COONECTA', /\bCOONECTA\b/], ['YOUSE', /\bYOUSE\b/], ['PORTO', /\bPORTO\b/]
];

// Orcamento.gs:34
var VD_PALAVRAS_PECA = 'SENSOR|SILENCIOSO|PARACHOQUE|PARABARRO|PARALAMA|PARABRISA|FAROL|FAROLETE|LANTERNA|GRADE|MOLDURA|SUPORTE|EMBLEMA|FRISO|GUIA|PORTA|CAPO|TAMPA|ESPELHO|RETROVISOR|PAINEL|ABSORVEDOR|ALMA|REFORCO|BORRACHA|ACABAMENTO|APLIQUE|DEFLETOR|COBERTURA|CAPA|TRAVA|FECHADURA|MACANETA|VIDRO|RADIADOR|CONDENSADOR|ELETROVENTILADOR|PROTETOR|COXIM|BRACO|AMORTECEDOR|BANDEJA|PNEU|RODA|CALOTA|LONGARINA|COLUNA|SOLEIRA|CAIXA|TUBO|MANGUEIRA|RESERVATORIO|PALHETA|BOCAL|TRILHO|DOBRADICA|BATENTE|PARAFUSO|PORCA|GRAMPO|ETIQUETA|ADESIVO|SPOILER|ESTRIBO|CHICOTE|LAMPADA|INTERCOOLER|VIGA|TRAVESSA|ESTRUTURA|LATERAL|CARCACA|ALOJAMENTO|FORRO|REVESTIMENTO|BAGAGEIRO|ANTENA|BUZINA|MODULO|CENTRAL|CONJUNTO|JOGO|KIT|CJ';

// Complemento.gs:24
function cp_norm_(s) { return vd_semAcento_(s).replace(/[^A-Z0-9]/g, ''); }

// Complemento.gs:97
function cp_palavras_(s) { return vd_semAcento_(s).replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(function (w) { return w.length >= 2; }); }

// Complemento.gs:98
function cp_posicoes_(pal) { var o = {}; pal.forEach(function (w) { var c = CP_POSICAO[w]; if (c) o[CP_EIXO[c]] = c; }); return o; }

// Complemento.gs:99
function cp_fortes_(pal) { return pal.filter(function (w) { return w.length >= 3 && !CP_PAL_FRACA.test(w) && !CP_POSICAO[w]; }); }

// Complemento.gs:105
function cp_farolAux_(pal) { return pal.some(function (w) { return CP_FAROL_AUX.test(w); }); }

// Complemento.gs:106
function cp_similar_(descA, descB) {
  var pa = cp_palavras_(descA), fa = cp_fortes_(pa), xa = cp_posicoes_(pa);
  var pb = cp_palavras_(descB), fb = cp_fortes_(pb), xb = cp_posicoes_(pb);
  if (!fa.length || !fb.length || fa[0] !== fb[0]) return 0;   // RADIADOR x CONDENSADOR
  if (Object.keys(xa).some(function (e) { return xb[e] && xb[e] !== xa[e]; })) return 0;   // FAROL ESQ x FAROL DIR
  if (pa.indexOf('FAROL') >= 0 && pb.indexOf('FAROL') >= 0 && cp_farolAux_(pa) !== cp_farolAux_(pb)) return 0;   // FAROL x FAROL DE MILHA
  var comum = fa.filter(function (w) { return fb.indexOf(w) >= 0; }).length;
  var n = comum / (fa.length + fb.length - comum);
  return n >= 0.5 ? n : 0;
}

// FormularioServidor.gs:1153
function vd_dataCurta_(s) {
  var iso = vd_dataBR_(s);
  return iso ? Utilities.formatDate(new Date(iso), 'America/Sao_Paulo', 'dd/MM') : String(s || '');
}

// FormularioServidor.gs:1159
function vd_dataBR_(s) {
  var iso = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3], 12, 0, 0).toISOString();
  var m = String(s || '').match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
  if (!m) { var d0 = new Date(s); return isNaN(d0.getTime()) ? '' : d0.toISOString(); }
  var ano = m[3] ? +m[3] : new Date().getFullYear();
  if (ano < 100) ano += 2000;
  var d = new Date(ano, +m[2] - 1, +m[1], 12, 0, 0);
  return isNaN(d.getTime()) ? '' : d.toISOString();
}

// FormularioServidor.gs:1171
function vd_valorNum_(s) {
  s = String(s == null ? '' : s).replace(/R\$/i, '').replace(/\s/g, '');
  if (!s) return NaN;
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (!/^-?\d*\.\d{1,2}$/.test(s)) s = s.replace(/\./g, '');   // 14/10/2026 (A01): ".5" = 0,50 e "-12.5" = -12,50, igual ao formulário
  return parseFloat(s);
}

// FormularioServidor.gs:1180
function vd_valorBR_(v) {
  var n = typeof v === 'number' ? v : vd_valorNum_(v);
  if (isNaN(n)) return '';
  var s = n.toFixed(2).split('.');
  return 'R$ ' + s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + s[1];
}

// Fornecedores.gs:99
function fo_norm_(s) { return vd_semAcento_(s).replace(/[^A-Z0-9]+/g, ' ').trim(); }

// Fornecedores.gs:132
function fo_resolver_(digitado, lista) {
  var alvo = fo_norm_(digitado);
  if (!alvo) return { nome: '', novo: false };
  lista = lista || fo_lista_();
  for (var i = 0; i < lista.length; i++) {
    var f = lista[i];
    if (fo_norm_(f.nome) === alvo) return { nome: f.nome, novo: false, f: f };
    for (var j = 0; j < f.apelidos.length; j++) if (fo_norm_(f.apelidos[j]) === alvo) return { nome: f.nome, novo: false, f: f };
  }
  return { nome: String(digitado).trim().toUpperCase().replace(/\s+/g, ' '), novo: true };
}

// Orcamento.gs:19
function vd_chaveSeguradora_(txt) {
  var t = vd_semAcento_(String(txt || '')).toUpperCase();
  for (var i = 0; i < VD_SEGURADORAS.length; i++) if (VD_SEGURADORAS[i][1].test(t)) return VD_SEGURADORAS[i][0];
  return '';
}

// Orcamento.gs:25
function vd_normTexto_(texto) {
  return vd_semAcento_(String(texto || '').replace(/\r/g, '')).replace(/[\s ]+/g, ' ');
}

// Orcamento.gs:29
function vd_codigoInterno_(c) {
  return /^0{2,}\d+$/.test(c) || /^SOMA\d+$/.test(c);
}

// Orcamento.gs:55
function vd_ehServico_(desc) {
  return /TAXA|ASSES+ORIA|AFERI[CÇ]|VISTORIA|REM\s*\/\s*INST|BORRACHARIA|BORRACHEIR|GEOMETRIA|ALINHAMENTO|BALANCEAMENTO|PRESILHA|MAO DE OBRA|LAVAGEM|POLIMENTO|HIGIENIZA|GUINCHO|REBOQUE|DIAGNOSTICO|SCANNER|RECARGA|FRETE|\bMARKUP\b/.test(desc);
}

// Orcamento.gs:59
function vd_tipoOrcamento_(t) {
  t = String(t || '').toUpperCase();
  if (/^GENU|^GE$|^PG$/.test(t)) return 'GENUÍNA';   // 23/12/2026: PG = peça genuína, PO = peça original (legenda do próprio PDF do Cilia, BDQ4E27)
  // Cilia abrevia: GE = genuína, OR = original (AYI7869, 08/10/2026)
  if (/^REPOSI/.test(t)) return 'REPOSIÇÃO';
  if (t === 'OR' || t === 'PO') return 'ORIGINAL';
  return t;
}

// Orcamento.gs:69
function vd_pneuDaDescricao_(desc) {
  var d = String(desc || '');
  if (!/\bPNEU/.test(d)) return null;
  // 08/10/2026 (treino): "VALVULA DE AR DO PNEU", "SENSOR DE PRESSAO DO PNEU" não são pneu — só quando começa com PNEU ou tem medida
  // 03/11/2026 (DPJ2D42, particular): "PNEU 175/65/R14" (barra E o R) — antes a medida não casava e virava peça "IMP PNEU"
  var reMed = /(\d{3})\s*[\/ ]\s*(\d{2})\s*(?:Z?R|\/\s*Z?R?)\s*(\d{2})/;
  if (!/^\s*(JOGO DE |KIT )?PNEUS?\b/.test(d) && !reMed.test(d)) return null;
  // "195/65R15", "195/ 55 R15" e também "185 70 R14" (Soma/Porto escreve sem a barra)
  var m = d.match(reMed);   // 16/10/2026 (SDW8A49, HDI): também "205/70/15"
  var medida = m ? m[1] + '/' + m[2] + 'R' + m[3] : '';
  // "IMP" (código 1756514IMP que o orçamentista digita no Cilia) = importado (03/11/2026)
  var categoria = /IMPORTAD|\bIMP\b/.test(d) ? 'IMPORTADO' : (/1\s*[ªA]?\s*LINHA|PRIMEIRA LINHA/.test(d) ? '1ª LINHA' : '');
  var marca = '';
  if (!categoria) {
    var resto = d.replace(/\bPNEUS?\b/, '').replace(new RegExp(reMed.source + '.*'), '').replace(/[^A-Z0-9 ]/g, ' ').trim().split(/\s+/);
    // pula siglas (D.D., DD, DT) e palavras genéricas: a marca é a 1ª palavra "de verdade"
    marca = resto.filter(function (w) { return w.length >= 3 && !/^(DD|DT|DE|DO|DA|NACIONAL|RADIAL|ARO|NOVO|NOVA|TROCA|JOGO|KIT)$/.test(w); })[0] || '';
    // 01/12/2026 (Weslley, AVZ3I63: "PNEU 265/65R17 ROADCRUZA RA1100"): a marca também vem DEPOIS da medida — o card ficava em
    // FALTA DADOS pedindo "categoria ou marca" com a marca escrita no orçamento. Vale a 1ª palavra só de letras (4+), fora
    // as genéricas; índice de carga/modelo ("112T", "RA1100") tem número e não entra.
    if (!marca && m) {
      var depois = d.slice(d.search(reMed)).replace(reMed, ' ').replace(/[^A-Z0-9 ]/g, ' ').trim().split(/\s+/);
      marca = depois.filter(function (w) { return /^[A-Z]{4,}$/.test(w) && !/^(NACIONAL|RADIAL|NOVO|NOVA|TROCA|JOGO|DIANT|DIANTEIRO|TRAS|TRASEIRO|ESQUERDO|DIREITO|LADO|OFICINA|SEGURADORA|CLIENTE|REFORCADO|EXTRA|LOAD|RUNFLAT|FLAT|TUBELESS|ESTEPE|RODA|LIGA|LEVE|PARA|COM|SEM|UNIDADE|UNIDADES|PNEU|PNEUS|MEDIDA|MARCA|GENUINA|GENUINO|ORIGINAL|PARALELA|PARALELO|USADO|USADA)$/.test(w); })[0] || '';
    }
  }
  return { pneu: true, medida: medida, marca: marca, categoria: categoria };
}

// Orcamento.gs:97
function vd_limparDescricao_(d) {
  return String(d || '')
    .replace(/^\(A\)\s*/, '')
    .replace(/\s+(?:R&I|T|R|P)\s+(?:-|\d+,\d{2})\s.*$/, '')   // 16/10/2026: linha seguinte (operação "R&I 0,50 1FORRO…") vazou na descrição
    .replace(/^[A-Z0-9]{6,20}(?:GENUINA|ORIGINAL)\s+/, '')   // 16/10/2026: 2º código + tipo colados ("92101R1510GENUINA FAROL")
    .replace(/^(?:\d{3,}\s+)+/, '')              // 2º código numérico do Cilia (ex.: 1632439, 4310)
    .replace(/^\d{5,}(?=[A-Z]{3})/, '')           // 2º código colado na descrição ("951450JOGO DE FAROIS")
    .replace(/^(?:PPOI|PPG|PPC|PPO|PRO|PAR|PG|PO|OR|GE)\s+/, '')   // sigla de tipo do Cilia (PPG/PPC = paralela; PPO = original)
    .replace(new RegExp('^(?:PPG|PPC|PPO|PRO|PG|PO|GE)(?=(?:' + VD_PALAVRAS_PECA + ')\\b)'), '')   // sigla colada ("PGCONDENSADOR", 16/10/2026)
    .replace(/^(?:PPG|PPC|PPO|GENUINA|ORIGINAL)(?=[A-Z])/, '')   // sigla/tipo colado na descrição pelo OCR ("PPOFAROL", "GENUINAFAROL") — 08/10/2026
    .replace(/([A-Z]{4,})(DIANT|TRAS|DIR|ESQ|SUP|INF)\b/g, '$1 $2')   // OCR da HDI cola palavras ("PARALAMADIANT DIR", "RODADIANT")
    .replace(/^\((.*)\)$/, '$1')
    .replace(/\s*-\s*VAL\.\s*[\d\/ ]*$/, '')
    .replace(/[()]/g, ' ')
    .replace(/\s*\*\s*$/, '')
    .replace(/\s+/g, ' ')
    .replace(/\b([A-ZÀ-Ü0-9][A-ZÀ-Ü0-9\-]{2,})(?: \1\b)+/g, '$1')   // "PORTA PORTA PORTA DIANTEIRA" (Websoma repete a palavra, 08/10/2026)
    .trim()
    .replace(/^.{8,}$/, vd_tirarRepeticao_)
    .slice(0, 70);
}

// Orcamento.gs:121
function vd_tirarRepeticao_(d) {
  var ws = String(d).split(' ');
  for (var i = Math.ceil(ws.length / 2); i < ws.length; i++) {
    var a = ws.slice(0, i).join(' '), b = ws.slice(i).join(' ');
    if (b.length >= 4 && a.indexOf(b) === 0) return a;
  }
  return d;
}

// Orcamento.gs:131
function vd_numOrc_(s) { var n = parseFloat(String(s || '').replace(/\./g, '').replace(',', '.')); return isNaN(n) ? NaN : n; }

// Orcamento.gs:133
function vd_liquidoOrc_(unit, descPct) {
  var u = vd_numOrc_(unit), d = vd_numOrc_(descPct);
  if (isNaN(u)) return NaN;
  return isNaN(d) || d === 0 || d >= 100 || d <= -100 ? u : u * (1 - d / 100);   // desconto negativo = acréscimo (16/10/2026, JDC7H45)
}

// Orcamento.gs:144
function vd_websomaDetalhado_(corpo, lista, add) {
  var txt = vd_compactarCodigos_(corpo, '\u0001');
  // 08/10/2026 (treino 2025, "Orcamento_Detalhado.pdf" da Porto): mesmo relatório impresso com número no formato inglês
  // ("1 1,528.39 14.00 1,314.42 0.50 4.00", "PAGE 1 OF 3"), sem coluna TIPO e com sub-itens de R&I por baixo da peça
  // ("37417 FORRO DA PORTA DT LE 0.50 0.00 ... TOTAL: 0.50 0.00") que não são peças.
  var en = /\d+\.\d{2} \d+\.\d{2} \d+\.\d{2}/.test(txt) && !/\d,\d{2} \d/.test(txt);
  if (en) txt = txt.replace(/(?:(?:\d{5} [A-Z][A-Z0-9 .\/\-]*?|\([^()]*\)) \d+\.\d{2} \d+\.\d{2} )+TOTAL: \d+\.\d{2} \d+\.\d{2}/g, ' ');
  var NUM = en ? '(\\d{1,3}(?:,\\d{3})*\\.\\d{2})' : '(\\d{1,3}(?:\\.\\d{3})*,\\d{2})';
  var num = en ? function (x) { var n = parseFloat(String(x || '').replace(/,/g, '')); return isNaN(n) ? NaN : n; } : vd_numOrc_;
  // 08/10/2026 (treino, relatórios da Porto): o PDF imprime em colunas e o OCR às vezes traz 2–3 itens seguidos e só
  // depois os preços ("…(GRADE) - VAL. 2020/ C/ FRISO 26364110 (COB.INF…) GENUINO 1 355,73 … GENUINO 1 118,66 …").
  // Por isso o texto é cortado em BLOCOS entre os preços; cada bloco vira um ou mais itens (fila) e cada preço sai
  // para o item mais antigo. Dentro do bloco um item começa num código (solto, "93286309//", Toyota "64780 0A120 C0")
  // ou em "NOME (DESCRIÇÃO" (nome curto + parêntese); códigos VW compactados (\u0001) entram na fila de códigos.
  var rePreco = en
    ? new RegExp('(?:\\b(GENUIN[OA]|REPOSICAO|ORIGINAL|PARALEL[OA]|USAD[OA]|RECONDICIONAD[OA]) )?\\b(\\d{1,3}) ' + NUM + ' ' + NUM + ' ' + NUM + ' ' + NUM + ' ' + NUM, 'g')
    : new RegExp('\\b(GENUIN[OA]|REPOSICAO|ORIGINAL|PARALEL[OA]|USAD[OA]|RECONDICIONAD[OA]) (\\d{1,3}) ' + NUM + ' ' + NUM + ' ' + NUM, 'g');
  var COD = '(?:[A-Z]{0,4}\\d[A-Z0-9\\-]{4,18}\\/{0,2}|[A-Z]{1,2}\\d{3,8}|SOMA\\d+|0{2,}\\d+|\\d{5} [A-Z0-9]{5}(?: [A-Z0-9]{2}(?= \\())?)';   // "15X6" (medida) não é código
  var reIni = new RegExp('\\u0001([^\\u0001]+)\\u0001|(?:^|\\s)(' + COD + ')(?=\\s[A-Z(])|(?:^|\\s)(?=(?:[A-Z][A-Z.\\-\\/]* ){0,2}\\()', 'g');
  var filaCod = [], filaItem = [], m, pos = 0;
  var fechar = function (it) {
    if (!it) return;
    var t = it.txt.replace(/\s*\*\s*$/, '').replace(/\s+/g, ' ').trim();
    if (!/[A-Z]{3}/.test(t)) return;
    if (/%|DEVOLU|DESC\. ?PECAS|DESCONTO/.test(t)) { filaItem.push({ pular: true }); return; }   // linha de ajuste de desconto: consome o preço e some
    var p = t.match(/^(.*?)(?: - VAL\. \d{2,4}\/(?:\d{2,4})?(.*))?$/), desc = p[1], extra = (p[2] || '').replace(/\s*\*\s*$/, '').trim();
    if (extra && (/^\(?PNEU/.test(desc) || !/\d/.test(extra)) && desc.indexOf(extra) < 0) desc += ' ' + extra;   // cor/acabamento ("PRETO SATIN", "C/ASSIST.EST.") e medida do pneu; "ATE 27/11/11" não
    filaItem.push({ codigo: it.codigo || (filaCod.length ? filaCod.shift() : ''), desc: desc });
  };
  var bloco = function (s) {
    s = s.replace(/^(?:\s*\d{1,3}(?:\.\d{3})*,\d{2})+/, '');   // sobras das colunas M.O./pintura do preço anterior ("0,50 0,00")
    var atual = null, ult = 0, k;
    reIni.lastIndex = 0;
    while ((k = reIni.exec(s))) {
      if (!k[0].length) reIni.lastIndex++;   // casamento vazio (início do bloco): avança para não travar
      var antes = s.slice(ult, k.index);
      if (atual) atual.txt += antes; else if (/[A-Z]{4}/.test(antes) && !k[1]) atual = { codigo: '', txt: antes };   // item sem código nem parêntese
      ult = k.index + k[0].length;
      if (k[1]) { filaCod.push(k[1]); continue; }
      if (k[2]) { fechar(atual); atual = { codigo: k[2].replace(/\/+$/, '').replace(/\s+/g, ''), txt: '' }; continue; }
      if (atual && !/- VAL\./.test(atual.txt)) { atual.txt += k[0]; continue; }   // "código (DESCRIÇÃO", "ESPELHO P (B) (ESPELHO EXT)": parêntese do mesmo item; só depois do "- VAL." um "NOME (" é item novo
      fechar(atual); atual = { codigo: '', txt: '' };
    }
    var resto = s.slice(ult);
    if (atual) atual.txt += resto; else if (/[A-Z]{4}/.test(resto)) atual = { codigo: '', txt: resto };
    fechar(atual);
  };
  while ((m = rePreco.exec(txt))) {
    bloco(txt.slice(pos, m.index));
    pos = m.index + m[0].length;
    var it = filaItem.shift();
    if (!it || it.pular) continue;
    var bruto = num(m[3]), liq = num(m[5]), pct = num(m[4]);
    var calc = isNaN(bruto) ? NaN : (isNaN(pct) || pct <= 0 || pct >= 100 ? bruto : bruto * (1 - pct / 100));
    var valor = (!isNaN(liq) && !isNaN(calc) && Math.abs(liq - calc) < 0.05) ? liq : (isNaN(calc) ? bruto : calc);
    add(lista, it.codigo, it.desc, m[2], m[1] || '', valor);
  }
}

// Orcamento.gs:204
function vd_compactarCodigos_(txt, marca) {
  return String(txt || '').replace(/\b([A-Z0-9]{2,4})\/ ?([A-Z0-9]{3,8})\/ ?([A-Z0-9]{0,3}) ?\/ ?([A-Z0-9]{0,4})(?=\s|$)/g, function (_, a, b, c, d) {
    var cod = [a, b, c, d].filter(String).join('/');
    return marca ? ' ' + marca + cod + marca + ' ' : cod;
  });
}

// Orcamento.gs:212
function vd_secao_(U, inicio, finais) {
  var i = U.search(inicio);
  if (i < 0) return '';
  var resto = U.slice(i);
  var fim = resto.length;
  finais.forEach(function (f) {
    var j = resto.slice(10).search(f);
    if (j >= 0 && j + 10 < fim) fim = j + 10;
  });
  return resto.slice(0, fim);
}

// Orcamento.gs:229
function vd_segundoCodigoCilia_(a, b) {
  a = String(a || '').toUpperCase(); b = String(b || '').toUpperCase();
  b = b.replace(/(GENUINA|ORIGINAL)$/, '');   // tipo colado no 2º código ("5U1941008DGENUINA FAROL", AUP2482) — a varredura de 27/10 pegou
  if (!a || !b || a === b || b.length < 5) return '';
  if (!/\d/.test(b) || /^\d{1,3}$/.test(b) || b.indexOf('/') >= 0) return '';
  return /^(GENUINA|ORIGINAL|PPOI|PRO|PPO|PPG|PPC|PAR|OR|GE|PG|PO|OUTRAS|VERDE|USADA|RECONDICIONADA)$/.test(b) ? '' : b;
}

// Orcamento.gs:236
function vd_lerOrcamento_(texto) {
  var U = vd_normTexto_(texto);
  // 17/10/2026 (Weslley: "sem cobertura não entra pra compra"): no Cilia, os itens do bloco "ITENS DO TIPO SEM COBERTURA" (até
  // o próximo "ITENS DO TIPO …") não são pagos pela seguradora — ficam fora da leitura
  U = U.replace(/ITENS DO TIPO SEM COBERTURA[\s\S]*?(?=ITENS DO TIPO |RESUMO GERAL|$)/g, ' ');
  var r = { origem: '', oficina: [], fo: [], seguradora: '', cor: '', sinistro: '' };
  var m;

  // seguradora: primeiro o nome colado em "SEGURADORA/SEGUROS" (cabeçalho do Cilia: "Yelum Seguradora"); só depois qualquer
  // menção solta — o e-mail do regulador (@hdi-yelum.com.br) fazia a Yelum virar HDI (07/10/2026, RHM1J09)
  // 01/12/2026 (Weslley, UBJ9J41: "corrigir seguradora pelo orçamento" — regra geral): a seguradora lida só é "forte" (pode
  // CORRIGIR a do card, não só preencher o campo vazio) quando o documento a nomeia sem dúvida — rótulo "Seguradora: NOME"
  // (resumo do Soma/Porto) ou UM único nome colado em SEGURADORA/SEGUROS (cabeçalho do Cilia). Menção solta não corrige nada.
  var mSegR = U.match(/\bSEGURADORA: ([A-Z0-9 .&\-]{3,60}?) (?:CNPJ|CIA\b|COMPANHIA|S\.? ?A\b|SEGUR)/);
  if (mSegR) { var kSegR = vd_chaveSeguradora_(mSegR[1]); if (kSegR) { r.seguradora = kSegR; r.seguradoraForte = true; } }
  var fortesSeg = [];
  for (var s = 0; s < VD_SEGURADORAS.length; s++) {
    if (new RegExp('\\b' + VD_SEGURADORAS[s][0] + ' SEGUR(ADORA|OS)\\b').test(U)) { if (fortesSeg.indexOf(VD_SEGURADORAS[s][0]) < 0) fortesSeg.push(VD_SEGURADORAS[s][0]); }
  }
  if (!r.seguradora && fortesSeg.length) { r.seguradora = fortesSeg[0]; if (fortesSeg.length === 1) r.seguradoraForte = true; }
  // 23/12/2026 (RWE9J76, BMW azul da Youse): "Seguradora / Cor / azul" no cabeçalho do Cilia virava seguradora AZUL — a cor do carro não conta
  var USeg = U.replace(/\b(COR|IMPREGNACAO|FABRICACAO):? AZUL\b/g, '$1 ')
    // 31/12/2026 (MME1B45, O.S. 3589, Youse): o endereço "Jardim Porto Alegre" virava seguradora PORTO — bairro, rua e cidade não contam
    .replace(/\b(JARDIM|JD\.?|BAIRRO:?|VILA|PARQUE|RUA|R\.|AV\.?|AVENIDA|LOTEAMENTO|CIDADE:?|MUNICIPIO:?|TRAVESSA|TV\.?|ESTRADA|RODOVIA|ROD\.?|PRACA|RESIDENCIAL|CONDOMINIO|CENTRO) PORTO\b(?! (?:SEGURO|CIA\b|COMPANHIA|S\/?A\b|S\.A))/g, '$1 ')
    .replace(/\bPORTO (ALEGRE|VELHO|BELO|FERREIRA|NACIONAL|UNIAO|FELIZ|REAL|RICO|CALVO|MENDES|BARREIRO|AMAZONAS|VITORIA|XAVIER|MURTINHO|MAUA|FRANCO|FIRME|GRANDE|LUCENA|ESTRELA|ESPERIDIAO|WALTER|ACRE|BRITANIA|SANTANA|CAMARGO|VERA CRUZ|DA FOLHA|DE PEDRAS|DE MOZ|DO MANGUE|DOS GAUCHOS)\b/g, ' ');
  for (var s2 = 0; s2 < VD_SEGURADORAS.length && !r.seguradora; s2++) {
    if (VD_SEGURADORAS[s2][1].test(USeg)) r.seguradora = VD_SEGURADORAS[s2][0];
  }
  // cor
  // 07/10/2026 (TAJ0E65): orçamento com cabeçalho em tabela ("Placa  Cor  Chassi  Quilometragem") dava cor = CHASSI —
  // nome de outro campo logo depois de "Cor" não é cor
  if ((m = U.match(/\bCOR:? ([A-Z]{3,15})\b/)) && !/^(SINISTRO|NAO|AUTORIZADO|ENDERECO|CHASSI|PLACA|KM|QUILOMETRAGEM|COMBUSTIVEL|MODELO|MARCA|ANO|FABRICACAO|MOTOR|RENAVAM|CLIENTE|OFICINA|VERSAO)$/.test(m[1])) r.cor = m[1];
  else if ((m = U.match(/FABRICACAO: ([A-Z]{3,15}) (?:19|20)\d\d/))) r.cor = m[1];
  // Soma/Porto chama a cor de "Impregnação". 16/10/2026 (AVO9I95, AUX4331): com a cor em branco, "Impregnação: Fabricação:"
  // dava cor = FABRICACAO — nome de campo não é cor
  else if ((m = U.match(/IMPREGNACAO:? ([A-Z]{3,15})\b/)) && !/^(FABRICACAO|EMPRESA|MODELO|ANO|KM|VERSAO|PLACA|CHASSI|LICENCA|MOTIVO|DATA)$/.test(m[1])) r.cor = m[1];
  // sinistro
  if ((m = U.match(/SINISTRO:? (\d[\d.\-\/]{6,})/))) r.sinistro = m[1];
  // 16/10/2026: no Cilia o rótulo "Sinistro" sai sem valor (cabeçalho em colunas) e o número vem sozinho numa linha logo
  // depois de "Orçamento <versão> - <data>" (UBR1C00 434427503, BCB8218 531.26.02497). Só número puro: CNPJ (com /),
  // quilometragem ("72759.0") e código interno ("0000002") ficam de fora; "a informar" deixa vazio.
  var ii;
  if (!r.sinistro && /SINISTRO/.test(U) && (ii = texto.search(/\nOr[çc]amento \n\d+\.\d+ - \d\d\/\d\d\/\d\d/)) >= 0) {
    var lin = texto.slice(ii).split('\n').slice(2, 40);
    for (var li = 0; li < lin.length; li++) {
      var ls = lin[li].trim();
      if (/^\d[\d.\-]{6,21}$/.test(ls) && !/\.\d$/.test(ls) && !/^0{3}/.test(ls) && ls.replace(/\D/g, '').length >= 8) { r.sinistro = ls; break; }
    }
  }

  // valor líquido unitário da peça no orçamento (o que a seguradora paga) — 05/10/2026, Weslley: aparece ao lado da peça
  // na cotação/autorização e serve de base para a comparação com a cotação (economia < 20% vermelho, 20–30 amarelo, > 30 verde)
  var add = function (lista, codigo, desc, qtd, tipo, valor, codigoAntigo, extra) {
    codigo = String(codigo || '').replace(/\s+/g, ' ').trim();
    // OCR do Cilia às vezes gruda (ou põe antes) o código na descrição ("100260230EMBLEMA DA GRADE", "1632439 FAROL"):
    // se o código da coluna é interno (0000001) ou vazio, esse número é o código (RHV1E04, 05/10/2026) — antes da limpeza,
    // que apaga esses dígitos (08/10/2026)
    var mg = String(desc || '').trim().match(/^(\d{6,}) ?([A-Z(].*)$/);
    if (mg && (!codigo || vd_codigoInterno_(codigo.replace(/\s/g, '')))) { codigo = mg[1]; desc = mg[2]; }
    // 23/12/2026 (BDQ4E27): sigla do tipo colada na descrição ("PGLANTERNA TRASEIRA") também diz o tipo autorizado
    var mt = !tipo && String(desc || '').trim().match(new RegExp('^(PPG|PPC|PPO|PRO|PG|PO|GE)(?=(?:' + VD_PALAVRAS_PECA + ')\\b)'));
    if (mt) tipo = mt[1];
    desc = vd_limparDescricao_(desc);
    // 23/12/2026 (UBF2C91): código Renault terminado em letra colado na descrição ("727127804RPARABRISA") perdia o R
    var ml = codigo.match(new RegExp('^(\\d{6,}[A-Z]{1,2})((?:' + VD_PALAVRAS_PECA + '))$'));
    if (ml && !new RegExp('^\\d{6,}(?:' + VD_PALAVRAS_PECA + ')$').test(codigo)) { codigo = ml[1]; desc = vd_limparDescricao_(ml[2] + ' ' + desc); }
    var mc = codigo.match(/^(\d{6,})([A-Z][A-Z\-]{2,})$/);   // "52181025PARACHOQUE" veio como código (08/10/2026)
    if (mc) { codigo = mc[1]; desc = vd_limparDescricao_(mc[2] + ' ' + desc); }
    // 16/10/2026 (STG3I57): código alfanumérico colado na 1ª palavra ("5Q0919275CGRUSENSOR", "5U7807421T9B9PARACHOQUE")
    var mw = !mc && codigo.length >= 10 && codigo.match(new RegExp('^([A-Z0-9]*\\d[A-Z0-9]*?)(' + VD_PALAVRAS_PECA + ')([A-Z]*)$'));
    if (mw && mw[1].length >= 6) { codigo = mw[1]; desc = vd_limparDescricao_(mw[2] + mw[3] + ' ' + desc); }
    var pneu = vd_pneuDaDescricao_(desc);
    if (!desc || vd_ehServico_(desc)) return;
    // código interno (000000x / SOMA00x) = peça sem código de fábrica: consultor completa pelo Cilia
    if (vd_codigoInterno_(codigo.replace(/\s/g, ''))) codigo = '';
    var item = pneu ? pneu : { pneu: false, codigo: codigo, descricao: desc, tipos: [] };
    item.qtd = String(qtd || '1');
    item.dica = vd_tipoOrcamento_(tipo);
    item.descricaoOrc = desc;
    item.codigoOrc = codigo;
    // 27/10/2026 (Weslley, KPJ9A04): orçamento Cilia com "CÓDIGO DIFERENTE" traz o código antigo riscado e o novo ao lado —
    // o novo vale; o antigo vai junto para o card achar a peça que já tinha e registrar a troca
    if (codigoAntigo && !pneu) { codigoAntigo = String(codigoAntigo).replace(/\s+/g, '').trim(); if (codigoAntigo && codigoAntigo !== codigo && !vd_codigoInterno_(codigoAntigo)) item.codigoAntigo = codigoAntigo; }
    if (valor != null && !isNaN(valor) && valor > 0) item.valorOrc = Math.round(valor * 100) / 100;
    // 05/11/2026 (Weslley, DPJ2D42: "importar sempre"): peça com fornecimento CLIENTE no Cilia entra na lista da oficina marcada
    // 🚫 não comprar "cliente fornece" — fica visível no card; o consultor tira o 🚫 pelo ✏️ se a oficina tiver de comprar
    if (extra && extra.naoComprar) { item.naoComprar = true; item.naoMotivo = extra.naoMotivo || 'cliente fornece (orçamento)'; }
    lista.push(item);
  };
  var CLIENTE = { naoComprar: true, naoMotivo: 'cliente fornece (orçamento)' };

  // ---------- HDI ----------
  // 08/10/2026 (treino, BDG4H83 Sprinter): PDF do Cilia também pode citar "PEÇAS FORNECIDAS PELA OFICINA" no resumo —
  // se tem o cabeçalho de tabela do Cilia (TITULO FORNECIMENTO PRECO), não é HDI
  if (/PECAS FORNECIDAS PELA (HDI|OFICINA)/.test(U) && !/TITULO FORNECIMENTO PRECO|FORNECIMENTO PRECO DESCONTO PRECO LIQUIDO/.test(U)) {
    r.origem = 'HDI';
    // 08/10/2026 (treino): código Ford espaçado ("E3B5/ 17757/AG/XWA") compactado antes; página cortada no OCR
    // ("1 1.020,00 1.020,0", sem total/desconto) ainda lê a peça com o valor unitário
    var reHdi = /([A-Z0-9][A-Z0-9\/\-]{2,24})\*? (?:\(A\) )?(.+?) (\d{1,3}) (\d{1,3}(?:\.\d{3})*,\d{2})(?: (\d{1,3}(?:\.\d{3})*,\d{1,2}))?(?: (\d{1,3},\d{2}|\?))?/g;
    var fimHdi = [/PECAS FORNECIDAS PELA/, /OPERACOES/, /RESUMO/, /SERVICOS ADICIONAIS/];
    var secO = vd_secao_(U, /PECAS FORNECIDAS PELA OFICINA/, fimHdi);
    var secF = vd_secao_(U, /PECAS FORNECIDAS PELA HDI/, fimHdi);
    [[secO, r.oficina], [secF, r.fo]].forEach(function (par) {
      var sec = par[0];
      sec = /DESCONTO \(%\)/.test(sec) ? sec.replace(/^.*?DESCONTO \(%\)/, '') : sec.replace(/^.*?(?:TOTAL \(R\$?\)?|\bTOTA\b)/, '');   // cabeçalho (às vezes cortado no OCR)
      sec = vd_compactarCodigos_(sec);
      while ((m = reHdi.exec(sec))) add(par[1], m[1], m[2], m[3], '', m[6] ? vd_liquidoOrc_(m[4], m[6]) : vd_numOrc_(m[4]));
    });
    return r;
  }

  // ---------- Websoma / Porto ----------
  if (/PECAS - TROCA|LISTA DAS PECAS FORNECIDAS PELA SEGURADORA/.test(U)) {   // só FO (sem "PECAS - TROCA") também é Websoma (08/10/2026)
    r.origem = 'WEBSOMA';
    // Dois layouts: Websoma clássico ("PECAS - TROCA (FORNECIDAS PELA SEGURADORA)") e o ORÇAMENTO DETALHADO do
    // Soma/Porto/Azul (05/10/2026): "PECAS - TROCA (COMPRA PELA OFICINA)", "LISTA DAS PECAS FORNECIDAS PELA SEGURADORA"
    // e "STATUS DE ENTREGA DAS PECAS FORNECIDAS PELA SEGURADORA (SOMA PECAS)" — esta última traz fornecedor e prazo
    // (pv_enriquecerFo_ lê) e NÃO pode entrar como peça.
    var fimWs = [/PECAS - /, /MONTAGEM - /, /SERVICOS DE TERCEIROS/, /RESUMO/, /LISTA DAS PECAS FORNECIDAS/, /STATUS DE ENTREGA/, /TOTAL PECAS/];
    var reWs = /(\d{5} \d{5}|[A-Z]{0,4}\d[A-Z0-9]{2,18}) (\(.+?\)(?: - VAL\. [\d\/ ]*)?|.+?)(?: \*)? (?:(REPOSICAO|GENUINO|ORIGINAL|PARALELO|USADO) )?(\d{1,3}) ([\d.,]+) ([\d.,]+) ([\d.,]+)/g;   // qde, vlr bruto, desc %, vlr líquido
    var secs = U.split(/(?=PECAS - TROCA|LISTA DAS PECAS FORNECIDAS PELA SEGURADORA)/).filter(function (x) { return /^(PECAS - TROCA|LISTA DAS PECAS FORNECIDAS)/.test(x); });
    secs.forEach(function (sec) {
      var ehFO = /^PECAS - TROCA \(FORNECIDAS PELA SEGURADORA\)|^LISTA DAS PECAS FORNECIDAS PELA SEGURADORA/.test(sec);
      var corpo = vd_secao_(sec, /PECAS - TROCA|LISTA DAS PECAS FORNECIDAS/, fimWs).replace(/^.*?PINTURA /, '');
      // 08/10/2026 (ATP5105 + treino com cards antigos): leitor sequencial — código VW espaçado ("5U4/ 831055/D /CTR"),
      // descrição entre parênteses, "- Val. aaaa/aaaa" (ou "00/"), complemento (cor), "*" antes do tipo e vários códigos
      // seguidos das descrições (casados em fila). Se não achar nada, volta ao leitor antigo (layout clássico).
      var lista = ehFO ? r.fo : r.oficina, antes = lista.length;
      vd_websomaDetalhado_(corpo, lista, add);
      if (lista.length > antes) return;
      while ((m = reWs.exec(corpo))) {
        // colunas: Vlr (bruto) · Desc. (%) · Vlr (líquido). Se o 3º número bate com bruto - desconto, é o líquido; senão calcula.
        var bruto = vd_numOrc_(m[5]), liq = vd_numOrc_(m[7]), calc = vd_liquidoOrc_(m[5], m[6]);
        var valorWs = (!isNaN(liq) && !isNaN(calc) && Math.abs(liq - calc) < 0.05) ? liq : (isNaN(calc) ? bruto : calc);
        add(ehFO ? r.fo : r.oficina, m[1], m[2], m[4], m[3], valorWs);
      }
    });
    return r;
  }

  // ---------- Soma/Porto: ORÇAMENTO DETALHADO liberado SÓ DE MÃO DE OBRA (01/12/2026, Weslley — UBJ9J41 · O.S. 3200) ----------
  // O orçamento detalhado do Soma/Porto (regulação BrasilReg) sem peça de troca nem fornecimento não tem "PECAS - TROCA" nem
  // "LISTA DAS PECAS FORNECIDAS": só "PECAS - RECUPERAR" / "MONTAGEM - DESMONTAGEM" / serviços. O leitor não reconhecia, o
  // robô cobrava "orçamento autorizado" e o card ficava preso em FALTA DADOS. Agora é orçamento WEBSOMA com zero peça e a
  // marca soMaoDeObra (o card segue pela regra de 06/11 e 17/11: nada a comprar nem a receber → ENTREGUES). Só vale com
  // "LIBERADO" no documento — orçamento ainda não liberado continua sem ser reconhecido.
  if (/PECAS - RECUPERAR|MONTAGEM - DESMONTAGEM/.test(U) && /CANAL DE REGULACAO/.test(U) && /\bLIBERADO\b/.test(U) && !/\bNAO LIBERADO\b/.test(U)) {
    r.origem = 'WEBSOMA';
    r.soMaoDeObra = true;
    return r;
  }

  // ---------- "Orçamento - N" com coluna DESCRICAO/CODIGO (08/10/2026, treino — MVU1552 F250 Tokio) ----------
  // "T R&I 0,50 1.00 ESPELHO RETROVISOR INTERNO COD: XC3A17700AA OFICINA R$ 194,00 % 13,00 R$ 168,78"; "CLIENTE - - -" = o
  // cliente fornece (não entra); "SEGURADORA" = FO. Linhas só R&I/R/P (sem T) não são troca.
  if (/DESCRICAO\/CODIGO FORNECIMENTO/.test(U) && /\bCOD: /.test(U)) {
    r.origem = /TOKIO/.test(U) ? 'TOKIO' : (/CILIA/.test(U) ? 'CILIA' : 'ORCAMENTO');
    var reDc = /\bT (?:R&I \d+,\d{2} )?(?:R \d+,\d{2} )?(?:P \d+,\d{2} )?(\d+(?:[.,]\d+)?) (.+?) COD: ?([A-Z0-9][A-Z0-9\-.\/]*)? ?(OFICINA|CLIENTE|SEGURADORA) (?:R\$ ?(\d{1,3}(?:\.\d{3})*,\d{2}) (?:% (\d{1,3},\d{2})|-) R\$ ?(\d{1,3}(?:\.\d{3})*,\d{2})|- - -)/g;
    while ((m = reDc.exec(U))) {
      var qtdDc = String(m[1]).replace(/[.,]00$/, '');
      // CLIENTE (o cliente traz a peça): antes ficava de fora; desde 05/11/2026 entra como 🚫 não comprar "cliente fornece"
      add(m[4] === 'SEGURADORA' ? r.fo : r.oficina, m[3] || '', m[2], qtdDc, '', m[7] ? vd_numOrc_(m[7]) : (m[5] ? vd_numOrc_(m[5]) : NaN), '', m[4] === 'CLIENTE' ? CLIENTE : null);   // preço líquido (último R$)
    }
    return r;
  }

  // ---------- Cilia ----------
  if (/FORNECIMENTO/.test(U) && /\bT (?:-|\d+,\d{2})/.test(U)) {
    r.origem = 'CILIA';
    // 08/10/2026 (treino com cards antigos): no PDF do Cilia dois itens podem vir seguidos e só depois os dois preços
    // ("…FAROL DIREITO (…) T 0,50 1 8117098010 GENUINAFAROL ESQUERDO (…) SEGURADORA R$ 804,47 - - SEGURADORA R$ 761,13 - -").
    // Por isso o leitor anda em fila: cada ITEM entra numa fila e cada PREÇO (OFICINA/SEGURADORA …) sai para o item mais
    // antigo sem preço. O tipo pode vir colado ("GENUINAFAROL", "PPOJOGO") — vd_limparDescricao_ tira.
    // 16/10/2026 (BDL9F71, UBR1C00): pintura "P -" (sem horas) também; código colado na descrição pode passar de 20 letras
    var PROX = '\\bT (?:-|\\d+,\\d{2})(?: P (?:-|\\d+,\\d{2}))? \\d{1,3} [A-Z0-9]{4,30}\\b';
    // 27/10/2026 (KPJ9A04): "1 52141759 52055306 GENUINAPARACHOQUE…" = código antigo riscado + código novo (CÓDIGO DIFERENTE) — o 2º é o que vale
    var reCi = new RegExp('\\bT (?:-|\\d+,\\d{2})(?: P (?:-|\\d+,\\d{2}))? (\\d{1,3}) ([A-Z0-9]{4,30})\\.? (?:((?!(?:GENUINA|ORIGINAL|PPOI|PRO|PPO|PPG|PPC|PAR|OR|GE|PG|PO|OUTRAS|VERDE|USADA|RECONDICIONADA)\\b)[A-Z0-9]*\\d[A-Z0-9]*) )?(?:(GENUINA|ORIGINAL)|(PPOI|PRO|PPO|PPG|PPC|PAR|OR|GE|PG|PO|OUTRAS FONTES|VERDE|USADA|RECONDICIONADA) )?((?:(?!' + PROX + '| ?(?:OFICINA|SEGURADORA|CLIENTE) (?:R\\$|-)).)+?)(?= ?(?:OFICINA|SEGURADORA|CLIENTE) (?:R\\$|-)|' + PROX + '|$)' +
      '|(OFICINA|SEGURADORA|CLIENTE) (?:R\\$(?: ?(\\d{1,3}(?:\\.\\d{3})*,\\d{2})(?: ?(?:R\\$ ?)?(\\d{1,3}(?:\\.\\d{3})*,\\d{2})(?! ?%))?(?: ?(-?\\d{1,3},\\d{2}) ?%| ?-(?= ?R\\$))?(?: ?R\\$ ?(\\d{1,3}(?:\\.\\d{3})*,\\d{2}))?)?|-)', 'g');   // número seguido de % é desconto, não total (07/10/2026)
    // código com ponto no fim ("1312791700. BRAÇO OSCILANTE", 14/10/2026, JDC7H45): o item sumia e o preço OFICINA ficava sem dono
    var filaCi = [];
    while ((m = reCi.exec(U))) {
      // 27/10 (noite): o 2º código é o NOVO, de qualquer família (BCB8218: "663111S000 1632439" = Hyundai → paralela PPC; VW troca o sufixo)
      // 23/12/2026 (BAC4C86): "921021S000 11FAROL DIREITO" — o 11 é resto da coluna, não código novo. O farol entrou como "11FAROL",
      // foi recebido assim, e o complemento (código certo) cobrou o mesmo farol outra vez
      var gl = m[3] && m[3].match(new RegExp('^\\d{1,3}((?:' + VD_PALAVRAS_PECA + ')[A-Z]*)$'));
      if (gl) { m[6] = gl[1] + ' ' + m[6]; m[3] = ''; }
      var cod2 = m[3] ? vd_segundoCodigoCilia_(m[2], m[3]) : '', tipoCol = (cod2 && /(GENUINA|ORIGINAL)$/.test(m[3])) ? m[3].slice(cod2.length) : '';
      if (m[2]) { filaCi.push({ qtd: m[1], codigo: cod2 || m[2], codigoAntigo: cod2 ? m[2] : '', tipo: m[4] || m[5] || tipoCol || '', desc: m[6] }); continue; }
      var it = filaCi.shift();
      if (!it) continue;   // preço sem item antes (cabeçalho, serviços): ignora
      // Cilia: "OFICINA R$ unit [R$ total] [desc %]" — o valor unitário líquido; formato confirmado no 1º PDF real (05/10/2026)
      // 16/10/2026 (SJC0H98, AZV7F58, JDC7H45): o PREÇO LÍQUIDO impresso vale — preço negociado ("R$ 719,80 - R$ 500,00")
      // e desconto negativo ("R$ 73,37 -5,30% R$ 77,26") davam o bruto. O líquido é da linha: com quantidade > 1 divide,
      // salvo quando ele já bate com o unitário calculado.
      var calcU = m[8] ? vd_liquidoOrc_(m[8], m[10]) : NaN, vOrc = calcU;
      if (m[11]) {
        var liqL = vd_numOrc_(m[11]), qn = Math.max(1, parseInt(it.qtd, 10) || 1);
        if (!isNaN(liqL)) vOrc = (qn > 1 && !isNaN(calcU) && Math.abs(liqL - calcU) < 0.05) ? liqL : liqL / qn;
      }
      add(m[7] === 'SEGURADORA' ? r.fo : r.oficina, it.codigo, it.desc, it.qtd, it.tipo, vOrc, it.codigoAntigo, m[7] === 'CLIENTE' ? CLIENTE : null);   // 05/11/2026: CLIENTE entra marcado 🚫
    }
    // item que ficou sem preço (fim do texto cortado): entra como da oficina, sem valor
    filaCi.forEach(function (it) { add(r.oficina, it.codigo, it.desc, it.qtd, it.tipo, NaN, it.codigoAntigo); });
    return r;
  }
  return r;
}

// Previsao.gs:14
function pv_mesmoDia_(a, b) { return !!a && !!b && vd_dataCurta_(a) === vd_dataCurta_(b) && new Date(a).getFullYear() === new Date(b).getFullYear(); }

// Previsao.gs:318
function pv_diaNum_(d) { try { return +Utilities.formatDate(new Date(d), 'America/Sao_Paulo', 'yyyyMMdd'); } catch (e) { return 0; } }

// Previsao.gs:324
function pv_datas_(t, semHora) {
  var out = [], m, re = /\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b(\s*-?\s*\d{1,2}:\d{2})?/g;
  while ((m = re.exec(t))) {
    if (semHora && m[4]) continue;   // "23/09/26 - 08:35:21" é carimbo de status, não previsão
    var a = +m[3]; if (a < 100) a += 2000;
    var d = new Date(a, +m[2] - 1, +m[1], 12);
    if (!isNaN(d.getTime()) && a >= 2020 && a <= 2035) out.push(d);
  }
  return out;
}

// Previsao.gs:336
function pv_fornecedor_(janela, lista) {
  var U = vd_semAcento_(janela);
  var m = U.match(/FORNECEDOR\s*[:\-]?\s*([A-Z0-9][A-Z0-9 .&\/\-]{2,40}?)(?=\s{2,}|\s+\d{1,2}\/\d|\s+PREV|\s+DATA|\s+R\$|$)/);
  if (m && !/^(DA|DO|NAO|N\/A|-)$/.test(m[1].trim()) && !/^(EM COTACAO|AGUARDANDO|ENTREG|PREVIS|CANCELAD)/.test(m[1].trim())) return fo_resolver_(m[1].trim(), lista).nome;
  var melhor = '';
  (lista || []).forEach(function (f) {
    [f.nome].concat(f.apelidos || []).forEach(function (n) {
      var k = vd_semAcento_(n).trim();
      if (k.length < 3 || k.length <= melhor.length) return;
      if (new RegExp('(^|[^A-Z0-9])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^A-Z0-9]|$)').test(U)) melhor = f.nome;
    });
  });
  if (melhor) return melhor;
  // tabela "STATUS DE ENTREGA" do Soma/Porto (05/10/2026): "... 25/09/2026 02/10/2026 ACCIOLY PR (43)33728810" —
  // o nome vem logo depois da última data (e antes do telefone); fornecedor novo entra no cadastro
  var mt = U.match(/\d{1,2}\/\d{1,2}\/\d{2,4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?\s+([A-Z][A-Z .&\/\-]{2,40}?)\s*(?=\(\d{2}\)|\d{2}\s?\d{4,}|\s{2,}|$)/);
  if (mt && /[A-Z]{3}/.test(mt[1]) && !/^(PREV|DATA|ENTREGA|PEDIDO|PRAZO|FORNECEDOR|TOTAL)\b/.test(mt[1].trim())) {
    try { return fo_resolver_(mt[1].trim(), lista).nome || mt[1].trim(); } catch (e) { return mt[1].trim(); }
  }
  return '';
}

// Previsao.gs:360
function pv_fornecedorCurto_(txt, lista) {
  var t = vd_semAcento_(txt).replace(/\s+/g, ' ').trim();
  if (t.indexOf('/') >= 0) t = t.split('/').pop().trim();
  var seg = t.split(/\s+-\s+/)[0].trim().replace(/[^A-Z0-9 .&]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!seg) return '';
  var r = fo_resolver_(seg, lista);
  if (!r.novo) return r.nome;
  var semMarca = seg.replace(/\s+(FIAT|VW|VOLKSWAGEN|GM|CHEVROLET|FORD|JEEP|RENAULT|HYUNDAI|TOYOTA|HONDA|NISSAN|PEUGEOT|CITROEN|BYD|MITSUBISHI|KIA|PR|SC|RS|SP|MG)$/, '');
  if (semMarca !== seg) { var r2 = fo_resolver_(semMarca, lista); if (!r2.novo) return r2.nome; }
  return r.nome;
}

// Previsao.gs:382
function pv_lerStatusCilia_(texto, lista) {
  var U = vd_semAcento_(String(texto || '').replace(/\r/g, ''));
  // relatório de peças novo do Cilia ("piece_report", 20/10/2026, TAX1A70): leitor próprio
  var rel = null; try { rel = pv_lerRelatorioPecasCilia_(texto, lista); } catch (e) { console.log('relatório de peças cilia: ' + e); }
  if (rel) return rel;
  if (!/STATUS DAS PECAS|PREVISAO DE ENTREGA|STATUS DO PEDIDO/.test(U)) return null;
  var linhas = U.split('\n').map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(String);
  var STATUS = /^(EM COTACAO|AGUARDANDO (APROVACAO|ENTREGA)|ENTREG|CANCELAD|RECUSAD)/;
  var LABEL = /^(CODIGO|PECA|QTD|FORNECEDOR|PREVIS|STATUS|ULTIMA|RASTREAM|PARECER|SEGURADORA|SINISTRO|ORCAMENTO|OFICINA|CIDADE|E)$|^\d{1,2}\/\d{1,2}\/\d{2,4}\s*-\s*\d/;
  var ehCodigo = function (t) { return /^[A-Z0-9]{6,20}$/.test(t) && (t.match(/\d/g) || []).length >= 4 && !/^\d{11,}$/.test(t) && !/^\d{1,2}\/\d/.test(t); };
  var ehData = function (t) { return /^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(t); };
  var limpaForn = function (t) { var r = t.replace(/PREVISAO DE ENTREGA.*$/, '').replace(/\s+\d{1,2}\/\d{1,2}\/\d{2,4}.*$/, '').trim(); return /^QTD\b/.test(r) ? '' : r; };
  var ehForn = function (t) {
    if (!/[A-Z]{3}/.test(t) || STATUS.test(t) || LABEL.test(t) || ehCodigo(t.replace(/\s/g, ''))) return false;
    if (/HTTPS?:|WWW\.|\.COM\b|\.BR\b|^PREVISAO|:/.test(t)) return false;   // link do portal, rótulo, parecer ("CONTATO COM FORNECEDOR: …")
    var t2 = t.replace(/PREVISAO DE ENTREGA.*$/, '').trim();
    if (/\d{1,2}\/\d{1,2}\/\d{2,4}/.test(t2) || t2.split(' ').filter(function (w) { return /[A-Z0-9]/.test(w); }).length > 8 || t2.split(' ').some(function (w) { return ehCodigo(w.replace(/[,.;]/g, '')); })) return false;   // texto de parecer
    return t2.indexOf('/') >= 0 && /[A-Z]{2}.*\/.*[A-Z]{2}/.test(t2);
  };
  var pecas = [], forns = [], prevs = [], entregas = [];   // cada um: {i (linha), ...}
  var reCol = /^([A-Z0-9]{6,20}) (.+?) (\d{1,3}) ([A-Z][A-Z0-9 .&\/\-]*?)(?: (\d{1,2}\/\d{1,2}\/\d{2,4}))?$/;
  for (var i = 0; i < linhas.length; i++) {
    var l = linhas[i];
    // a) linha em colunas
    var mc = l.match(reCol);
    if (mc && ehCodigo(mc[1]) && !STATUS.test(mc[4]) && !LABEL.test(mc[4])) {
      var forn = mc[4].trim(), acima = linhas[i - 1] || '';
      // "MEDIADORA - PRISMATEC / DUNA" na linha de cima e "FIAT ..." na linha da peça (layout em colunas do Cilia)
      if (acima.indexOf('/') >= 0 && /[A-Z]{3}/.test(acima) && !STATUS.test(acima) && !LABEL.test(acima) && !ehCodigo(acima.split(' ')[0]) && !/HTTPS?:|\d{1,2}\/\d{1,2}\/\d{2,4}/.test(acima)) forn = (acima + ' ' + forn).replace(/\s+/g, ' ');
      pecas.push({ i: i, codigo: mc[1], descricao: mc[2].trim(), forn: forn, prev: mc[5] || '' });
      continue;
    }
    // b/c) tokens soltos
    if (ehCodigo(l)) {
      var desc = '';
      for (var k = i + 1; k < Math.min(i + 6, linhas.length); k++) {
        var c = linhas[k].replace(/\s*QTD$/, '').trim();
        if (!c || LABEL.test(c) || STATUS.test(c) || ehCodigo(c) || ehData(c) || /^\d{1,3}$/.test(c) || ehForn(c) || /^PREVISAO|HTTPS?:/.test(c)) continue;
        if (/[A-Z]{3}/.test(c)) { desc = c; break; }
      }
      pecas.push({ i: i, codigo: l, descricao: desc, forn: '', prev: '' });
      continue;
    }
    var mq = l.match(/^(.+?)\s*QTD$/);   // "FAROL DIREITOQTD" (Google) — descrição antes do código no bloco
    if (mq && /[A-Z]{3}/.test(mq[1]) && !ehCodigo(mq[1])) { pecas.push({ i: i, codigo: '', descricao: mq[1].trim(), forn: '', prev: '', semCodigo: true }); continue; }
    // 16/10/2026 (BAE2475, OCR do Google): fornecedor sem "/" grudado no rótulo ("DEMAK IMPORTSPREVISÃO DE ENTREGA")
    var mfg = l.match(/^(.*[A-Z]{3}.*?)\s*PREVISAO DE ENTREGA\s*(\d{1,2}\/\d{1,2}\/\d{2,4})?$/);
    if (mfg && !ehForn(l) && !STATUS.test(mfg[1]) && !LABEL.test(mfg[1].trim()) && !ehCodigo(mfg[1].replace(/\s/g, '')) && !/HTTPS?:|:|\d{1,2}\/\d{1,2}/.test(mfg[1]) && mfg[1].trim().split(' ').length <= 8) {
      forns.push({ i: i, nome: mfg[1].trim() });
      if (mfg[2]) prevs.push({ i: i, data: mfg[2] });
      continue;
    }
    // fornecedor sem "/" numa linha sozinha logo antes de "PREVISÃO DE ENTREGA dd/mm" ("KAIZEN RS - VEIULOS E SERVIÇOS LTDA")
    if (/^PREVISAO DE ENTREGA\s*\d/.test(linhas[i + 1] || '') && /[A-Z]{3}/.test(l) && !STATUS.test(l) && !LABEL.test(l) && !ehCodigo(l.replace(/\s/g, '')) && !/HTTPS?:|:|\d{1,2}\/\d{1,2}|^PREVISAO|ENTREG/.test(l) && l.split(' ').length <= 10) {
      forns.push({ i: i, nome: l.trim() });
      continue;
    }
    // carimbo de status grudado ("01/10/26 - 15:20:55Entregue RUBRICA"): a peça foi entregue nessa data
    var mcg = l.match(/^(\d{1,2}\/\d{1,2}\/\d{2,4})\s*-\s*[\d:]+\s*ENTREGUE\b/);
    if (mcg) { entregas.push({ i: i, data: mcg[1] }); continue; }
    if (ehForn(l)) {
      var md = l.match(/PREVISAO DE ENTREGA\s*(\d{1,2}\/\d{1,2}\/\d{2,4})/);
      forns.push({ i: i, nome: limpaForn(l) });
      if (md) prevs.push({ i: i, data: md[1] });
      continue;
    }
    if (/^FORNECEDOR$/.test(l)) {   // nome na linha seguinte (quando não tem "/")
      // 23/10/2026 (SFL9F03): "FORNECEDOR / QTD 1 / MEDIADORA…" — a quantidade não é o fornecedor (o item ficava "- QTD 1")
      var jF = i + 1; while (jF < linhas.length && /^QTD\s*\d*$/.test(linhas[jF])) jF++;
      var prox = linhas[jF] || '';
      if (/[A-Z]{3}/.test(prox) && !STATUS.test(prox) && !LABEL.test(prox) && !ehCodigo(prox) && !ehForn(prox) && limpaForn(prox)) forns.push({ i: i, nome: limpaForn(prox) });
      continue;
    }
    var mp = l.match(/^PREVISAO DE ENTREGA\s*(\d{1,2}\/\d{1,2}\/\d{2,4})/); if (mp) { prevs.push({ i: i, data: mp[1] }); continue; }
    if (ehData(l)) { prevs.push({ i: i, data: l }); continue; }
    var me = l.match(/^ENTREG(?:UE)?(?: EM)?\s*(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)?/) || (/^\d{1,2}\/\d{1,2}\/?$/.test(l) && /^ENTREG/i.test(linhas[i - 1] || '') ? [l, l] : null);
    if (me) { entregas.push({ i: i, data: me[1] || '' }); continue; }
  }
  // bloco "descrição + QTD" sem código na mesma linha (Google): o código é o próximo token de código
  pecas = pecas.filter(function (p, k) {
    if (!p.semCodigo) return true;
    var prox = pecas[k + 1];
    if (prox && !prox.semCodigo && prox.i - p.i <= 6) { prox.descricao = p.descricao; prox.i = p.i; return false; }   // 16/10: o bloco começa na descrição (o fornecedor fica entre ela e o código)   // a descrição "…QTD" vale mais que o palpite
    // 16/10/2026 (BAE2475, CONDENSADOR): bloco com código curto ("6899") ou sem código — fica; casa pelo código curto ou
    // pela descrição (peça do card que não achou o código no documento)
    for (var z = p.i + 1; z < Math.min(p.i + 6, linhas.length); z++) { if (/^[A-Z0-9]{3,5}$/.test(linhas[z]) && /\d{3}/.test(linhas[z])) { p.codigo = linhas[z]; break; } }
    return pecas.some(function (q) { return !q.semCodigo; });
  });
  if (!pecas.length) return null;
  // valor dominante (o documento costuma ter um fornecedor só; a linha de parecer que escapou não muda a maioria)
  var comum = function (arr, campo) { var s = {}, melhor = '', n = 0; arr.forEach(function (x) { s[x[campo]] = (s[x[campo]] || 0) + 1; if (s[x[campo]] > n) { n = s[x[campo]]; melhor = x[campo]; } }); return n >= 2 && n >= arr.length * 0.6 ? melhor : (arr.length === 1 ? melhor : ''); };
  var fornUnico = comum(forns, 'nome'), prevUnica = comum(prevs, 'data');
  var out = {};
  // 16/10/2026 (ZZT9B01): quando quase todas as peças trazem fornecedor no próprio bloco, a que não traz fornecedor NEM
  // previsão no bloco ainda está em cotação — não herda o fornecedor/previsão das outras
  var blocoDe = function (k) { var ini = pecas[k].i, fim = k + 1 < pecas.length ? pecas[k + 1].i : linhas.length; return function (x) { return x.i > ini && x.i < fim; }; };
  var comFornNoBloco = pecas.filter(function (p, k) { return p.forn || forns.some(blocoDe(k)); }).length;
  var porBloco = pecas.length >= 3 && comFornNoBloco >= pecas.length * 0.6 && forns.length !== pecas.length;
  pecas.forEach(function (p, k) {
    var ini = p.i, fim = k + 1 < pecas.length ? pecas[k + 1].i : linhas.length;
    var noBloco = function (arr) { return arr.filter(function (x) { return x.i > ini && x.i < fim; })[0] || null; };
    var emCot = porBloco && !p.forn && !p.prev && !noBloco(forns) && !noBloco(prevs);
    var forn = p.forn || (noBloco(forns) || {}).nome || (forns.length === pecas.length ? forns[k].nome : emCot ? '' : fornUnico) || '';
    var prev = p.prev || (noBloco(prevs) || {}).data || (prevs.length === pecas.length ? prevs[k].data : emCot ? '' : prevUnica) || '';
    var ent = noBloco(entregas) || (entregas.length === pecas.length ? entregas[k] : null);
    var d = prev ? pv_datas_(prev) : [];
    var dEnt = ent && ent.data ? pv_datas_(/\/\d{2,4}$/.test(ent.data) ? ent.data : ent.data.replace(/\/?$/, '/' + new Date().getFullYear())) : [];
    out[cp_norm_(p.codigo) || ('SEMCOD' + k)] = {
      codigo: p.codigo, descricao: p.descricao, fornecedor: forn ? pv_fornecedorCurto_(forn, lista) : '',
      previsao: d.length ? d[0].toISOString() : '', entregue: !!ent, entregueEm: dEnt.length ? dEnt[0].toISOString() : '',
      linha: (p.codigo + ' ' + p.descricao).slice(0, 120)
    };
  });
  return out;
}

// Previsao.gs:499
function pv_ehRelatorioPecasCilia_(texto) {
  var U = vd_semAcento_(String(texto || ''));
  return /FORNECIMENTO\s*\([^)\n]*\d{14}\s*\)/.test(U) && /DATA\/HORA/.test(U) && /\bENTREGA\b/.test(U) && /\bATUALIZACAO\b/.test(U);
}

// Previsao.gs:513
function pv_lerRelatorioPecasCilia_(texto, lista) {
  if (!pv_ehRelatorioPecasCilia_(texto)) return null;
  var linhas = vd_semAcento_(String(texto || '').replace(/\r/g, '')).split('\n').map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(String);
  var ehCodigo = function (t) { return /^[A-Z0-9]{6,20}$/.test(t) && (t.match(/\d/g) || []).length >= 4 && !/^\d{11,}$/.test(t); };
  var iPar = linhas.length;
  for (var z = 0; z < linhas.length; z++) if (/^ULTIMOS PARECERES/.test(linhas[z])) { iPar = z; break; }
  // códigos citados nos pareceres ("670030D450 PORTA TRASEIRA DIR"): separam o código grudado no título no OCR do Google
  // ("759210D220FAIXA SUP DA")
  var codPar = [];
  for (var y = iPar + 1; y < linhas.length; y++) { var t0 = linhas[y].split(' ')[0]; if (ehCodigo(t0) && codPar.indexOf(t0) < 0) codPar.push(t0); }
  var separa = function (t) {
    var p = codPar.filter(function (c) { return t !== c && t.indexOf(c) === 0 && /^[A-Z]{3,}$/.test(t.slice(c.length)); }).sort(function (a, b) { return b.length - a.length; })[0];
    if (p) return p;
    var m = t.match(/^([A-Z0-9]*\d)([A-Z]{4,})$/);
    return m && m[1].length >= 6 && (m[1].match(/\d/g) || []).length >= 4 ? m[1] : t;
  };
  var med = '', forn = '', pecas = [], dentro = false;
  for (var i = 0; i < iPar; i++) {
    var l = linhas[i], mm = l.match(/^FORNECIMENTO\s*\((.*?)\s*(?:-\s*\d{14})?\s*\)/);
    if (mm) { med = mm[1].trim(); forn = ''; dentro = true; continue; }
    if (!dentro) continue;
    if (/^TOTAIS\b/.test(l)) { dentro = false; continue; }
    var mf = l.match(/^([A-Z][A-Z0-9 .&\/\-]{2,80}?)\s*-\s*\d{14}$/);
    if (mf) { forn = mf[1].trim(); continue; }
    l.split(' ').forEach(function (t) {
      if (!ehCodigo(t)) return;
      t = separa(t);
      if (pecas.some(function (p) { return p.codigo === t; })) return;
      pecas.push({ codigo: t, i: i, med: med, forn: forn });
    });
  }
  if (!pecas.length) return null;
  // datas de cada linha da tabela: do código até o próximo código (layout: mesma linha; simples: linhas seguintes)
  pecas.forEach(function (p, k) {
    var fim = k + 1 < pecas.length ? pecas[k + 1].i : iPar, ds = [];
    for (var j = p.i; j < fim; j++) { if (/^TOTAIS\b/.test(linhas[j])) break; (linhas[j].match(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g) || []).forEach(function (d) { ds.push(d); }); }
    p.colEntrega = ds.length === 5 ? ds[3] : '';
  });
  // pareceres: blocos a partir de "FLUXO: … DATA DE CRIACAO", mais novo primeiro
  var blocos = [], atual = null;
  for (var b = iPar + 1; b < linhas.length; b++) {
    if (/^FLUXO:.*DATA DE CRIACAO/.test(linhas[b])) { atual = []; blocos.push(atual); continue; }
    if (atual) atual.push(linhas[b]);
  }
  var out = {};
  pecas.forEach(function (p) {
    var prev = '', ent = '', entregue = false, desc = '';
    blocos.forEach(function (bl) {
      var txt = bl.join(' '), tem = bl.some(function (x) { return x.split(/[\s\-]+/).indexOf(p.codigo) >= 0; });
      if (!tem) return;
      bl.forEach(function (x) { var md = x.match(new RegExp('^' + p.codigo + '\\s+(.+?)(?:\\s+-\\s+PREVISAO.*)?$')); if (md && !desc) desc = md[1].trim(); });
      if (!entregue) { var me = txt.match(/ENTREGUE\(?S?\)?\s+EM\s+(\d{1,2}\/\d{1,2}\/\d{2,4})/); if (me) { entregue = true; ent = me[1]; } }
      if (!prev) {
        var lp = bl.filter(function (x) { return x.indexOf(p.codigo) === 0 && /PREVISAO DE ENTREGA:?\s*\d/.test(x); })[0];
        var mp = lp ? lp.match(/PREVISAO DE ENTREGA:?\s*(\d{1,2}\/\d{1,2}\/\d{2,4})/) : txt.match(/COM PREVISAO DE ENTREGA PARA:?\s*(\d{1,2}\/\d{1,2}\/\d{2,4})/);
        if (mp) prev = mp[1];
      }
    });
    if (!prev) prev = p.colEntrega;
    var d = prev ? pv_datas_(prev) : [], dE = ent ? pv_datas_(ent) : [];
    var nomeF = p.forn ? (p.med ? p.med.replace(/\s*-\s*\d+$/, '') + ' / ' : '') + p.forn : '';
    out[cp_norm_(p.codigo)] = {
      codigo: p.codigo, descricao: desc, fornecedor: nomeF ? pv_fornecedorCurto_(nomeF, lista) : '',
      previsao: d.length ? d[0].toISOString() : '', entregue: entregue, entregueEm: dE.length ? dE[0].toISOString() : '',
      linha: (p.codigo + ' ' + desc).slice(0, 120)
    };
  });
  return out;
}

// Previsao.gs:596
function pv_lerPareceresCilia_(texto) {
  var U = vd_semAcento_(String(texto || '').replace(/\r/g, ''));
  var reCab = /FLUXO:\s*\d+\s*\|.*?DATA DE CRIACAO:\s*(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s*-\s*(\d{1,2}):(\d{2}))?/g;
  var cabs = [], m;
  while ((m = reCab.exec(U))) cabs.push({ i: m.index, fim: m.index + m[0].length, quando: new Date(+m[3], +m[2] - 1, +m[1], m[4] ? +m[4] : 12, m[5] ? +m[5] : 0) });
  if (!cabs.length) return [];
  var out = [];
  // "123 - FAROL ESQUERDO; 456 - GRADE" -> [{codigo:'123', descricao:'FAROL ESQUERDO'}, …] (código pode faltar)
  var itensDe = function (s) {
    return String(s || '').split(/[;,]/).map(function (x) {
      var mi = x.replace(/\s+/g, ' ').trim().match(/^(?:([A-Z0-9]{5,20})\s*-\s*)?(.+)$/);
      return mi ? { codigo: cp_norm_(mi[1] || ''), descricao: mi[2].trim() } : null;
    }).filter(function (x) { return x && /[A-Z]{3}/.test(x.descricao) && x.descricao.length <= 60 && !/CILIA|^\d|:/.test(x.descricao); });
  };
  var bonito = function (s) { s = String(s || '').replace(/\s*-\s*$/, '').trim().toLowerCase(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; };
  var dataDe = function (s, quando) {   // "12/10/2026" ou "12/10" (ano = do parecer; se cair antes dele, ano seguinte)
    var md = String(s || '').match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/); if (!md) return null;
    var a = md[3] ? +md[3] : quando.getFullYear(); if (a < 100) a += 2000;
    var d = new Date(a, +md[2] - 1, +md[1], 12);
    if (!md[3] && d.getTime() < quando.getTime() - 30 * 864e5) d = new Date(a + 1, +md[2] - 1, +md[1], 12);
    return isNaN(d.getTime()) ? null : d;
  };
  cabs.forEach(function (c, k) {
    var corpo = U.slice(c.fim, k + 1 < cabs.length ? cabs[k + 1].i : U.length).replace(/\s+/g, ' ')
      .replace(/HTTPS?:\/\/\S+/g, ' ').replace(/\s\d{1,2}\/\d{1,2}\s+\d{2}\/\d{2}\/\d{4},\s*\d{2}:\d{2}\s+CILIA - STATUS DO PEDIDO/g, ' ')   // link e rodapé de página do PDF
      .replace(/\s+/g, ' ').trim();
    var p = { quando: c.quando, itens: [], prazo: '', semPrevisao: false, bo: false, motivo: '', resumo: corpo.replace(/^QUERY_BUILDER\s*/, '').slice(0, 160) };
    var mAlt = corpo.match(/DO\(?S?\)? ITE[MN]\(?N?S?\)?\s*:?\s*(.+?)\s+FOI ALTERAD[OA] PARA\s+(SEM PREVISAO|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)(?:\s+PELO MOTIVO\s+(.+?))?\s*\.?\s*$/);
    var mNovo = corpo.match(/NOVO PRAZO\s*:\s*(SEM PREVISAO|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)/);
    var mBo = corpo.match(/REGISTRADO B\.?O\.? PARA O\(?S?\)? ITE[MN]\(?N?S?\)?\s*:?\s*(.+?)(?:\s*-\s*LAUDO\s*:\s*(.+?))?\s*\.?\s*$/);
    var mPrev = corpo.match(/OS ITENS\s+(.+?)\s+EM PROCESSO DE FORNECIMENTO COM PREVISAO DE ENTREGA PARA O DIA\s+(\d{1,2}\/\d{1,2}\/\d{2,4})/);
    if (mAlt) {
      p.itens = itensDe(mAlt[1]);
      if (/SEM PREVISAO/.test(mAlt[2])) p.semPrevisao = true; else { var d1 = dataDe(mAlt[2], c.quando); if (d1) p.prazo = d1.toISOString(); }
      p.motivo = bonito((mAlt[3] || '').slice(0, 80));
      if (/^B\.?O\.?$/i.test(p.motivo)) { p.bo = true; p.motivo = 'B.O.'; }
    } else if (mNovo) {
      var mPecas = corpo.match(/PECAS\s*:?\s*(.+?)\s*-?\s*CONTATO COM (?:O )?FORNECEDOR/);
      p.itens = itensDe(mPecas ? mPecas[1] : '');
      if (/SEM PREVISAO/.test(mNovo[1])) p.semPrevisao = true; else { var d2 = dataDe(mNovo[1], c.quando); if (d2) p.prazo = d2.toISOString(); }
      var mMot = corpo.match(/MOTIVO DO ATRASO\s*:\s*(.+?)\s*-?\s*(?:ACAO|SITUACAO|NUMERO|CONTATO|NOVO PRAZO)\b/) || corpo.match(/MOTIVO DO ATRASO\s*:\s*(.+?)\s*-\s*/);
      p.motivo = bonito(mMot ? mMot[1].slice(0, 80) : '');
      if (p.semPrevisao && /OBSOLET|DESCONTINUAD|\bEM B\.?O\b|COTACAO B\.?O/.test(corpo)) { p.bo = true; p.motivo = p.motivo || (/OBSOLET|DESCONTINUAD/.test(corpo) ? 'Peça obsoleta' : 'B.O.'); }
    } else if (mBo) {
      p.itens = itensDe(mBo[1].replace(/,?\s*(AUTOMATICA|DEVIDO).*$/, '')); p.bo = true; p.semPrevisao = true; p.motivo = 'B.O.' + (mBo[2] ? ' — laudo: ' + bonito(mBo[2].slice(0, 60)) : '');
    } else if (mPrev) {
      p.itens = itensDe(mPrev[1]); var d3 = dataDe(mPrev[2], c.quando); if (d3) p.prazo = d3.toISOString();
      p.motivo = '';
    } else return;   // parecer sem prazo (contato, NF, etc.): não muda nada
    if (p.itens.length) out.push(p);
  });
  out.sort(function (a, b) { return b.quando - a.quando; });
  return out;
}

// Previsao.gs:652
function pv_ultimaAtualizacaoCilia_(texto) {
  var m = vd_semAcento_(String(texto || '')).match(/ULTIMA ATUALIZACAO\s*\(?\s*(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:\s*-\s*(\d{1,2}):(\d{2}))?/);
  if (!m) return null;
  var a = +m[3]; if (a < 100) a += 2000;
  var d = new Date(a, +m[2] - 1, +m[1], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0);
  return isNaN(d.getTime()) ? null : d;
}

// Previsao.gs:664
function pv_aplicarPareceres_(achados, texto, alvos) {
  var pareceres = pv_lerPareceresCilia_(texto);
  if (!pareceres.length) return 0;
  var tabela = pv_ultimaAtualizacaoCilia_(texto), n = 0;
  var acha = function (cod, desc, soNovos) {
    for (var i = 0; i < pareceres.length; i++) {
      var p = pareceres[i];
      if (soNovos && tabela && p.quando <= tabela) return null;   // dali para trás a tabela já reflete (ou é mais nova que) o parecer
      var bate = p.itens.some(function (it) { return (cod.length >= 5 && it.codigo && (it.codigo === cod || it.codigo.indexOf(cod) >= 0 || cod.indexOf(it.codigo) >= 0)) || cp_similar_(desc, it.descricao) > 0; });
      if (bate) return p;
    }
    return null;
  };
  var aplica = function (r, par) {
    var quando = Utilities.formatDate(par.quando, 'America/Sao_Paulo', 'dd/MM');
    if (par.semPrevisao) {
      r.situacao = 'BO'; r.motivo = (par.motivo || 'sem previsão') + ' (parecer Cilia de ' + quando + ')';
    } else if (par.prazo && !(r.previsao && pv_mesmoDia_(par.prazo, r.previsao))) {
      // sem a data da tabela não dá para saber quem é mais novo: só aceita o parecer que ADIA (é o que a mediadora registra)
      if (!tabela && r.previsao && pv_diaNum_(par.prazo) < pv_diaNum_(r.previsao)) return false;
      r.previsaoTabela = r.previsao; r.previsao = par.prazo;
      r.motivo = (par.motivo || 'prazo alterado no parecer') + ' (parecer Cilia de ' + quando + ')';
    } else return false;
    r.parecer = par.resumo; n++;
    return true;
  };
  achados.forEach(function (r) {
    if (r.entregue) return;
    var a = r.alvo || {};
    var par = acha(cp_norm_(r.codigoNovo || a.codigo || a.codigoOrc), r.descNova || a.descricao || a.nome || '', true);
    if (par) aplica(r, par);
  });
  // peça do card que SUMIU da tabela (B.O./obsoleta): o parecer é a única pista — entra só com a situação
  var lidos = achados.map(function (r) { return r.alvo && r.alvo.id; });
  (alvos || []).forEach(function (a) {
    if (lidos.indexOf(a.id) >= 0) return;
    var par = acha(cp_norm_(a.codigo || a.codigoOrc), a.descricao || a.nome || '', false);
    if (par && par.semPrevisao) { var r = { alvo: a, fornecedor: '', previsao: '', linha: par.resumo.slice(0, 120), soParecer: true }; if (aplica(r, par)) achados.push(r); }
  });
  return n;
}

// Previsao.gs:718
function pv_soFornecedor_(u, lista) {
  u = vd_semAcento_(String(u || '')).toUpperCase().replace(/\s+/g, ' ').trim();
  if (!u) return false;
  var pecaW = /\b(PARACHOQUE|PARALAMA|FAROL|LANTERNA|PORTA|TAMPA|GRADE|ESPELHO|MOLDURA|EMBLEMA|FRISO|VIDRO|CAPO|SUPORTE)\b/;
  if (/\b(VEICULOS|AUTOMOVEIS|DISTRIBUIDORA|CONCESSIONARIA|COMERCIO|LTDA|S\/?A|EIRELI|AUTO ?PECAS|AUTOPECAS|MOTORS)\b/.test(u) && !pecaW.test(u)) return true;
  // 23/10/2026: concessionária "MARCA cidade UF" ("Servopa VW Curitiba PR", "Open Mitsubishi PR") — virava peça no print da HDI
  if (/\b(VW|FIAT|GM|FORD|TOYOTA|HONDA|HYUNDAI|RENAULT|NISSAN|MITSUBISHI|PEUGEOT|CITROEN|JEEP|CHEVROLET|KIA|BMW|AUDI|VOLVO|CHERY|BYD)\b.*\b(PR|SC|RS|SP|MG|GO|MS|MT|RJ|DF|BA|ES)$/.test(u) && !pecaW.test(u)) return true;
  return false;
}

// Previsao.gs:728
function pv_lerHdiPecas_(texto, lista) {
  var U = vd_semAcento_(texto);
  if (!/PE[CG]AS DO (SINISTRO|LAUDO)/.test(U)) return null;   // OCR lê "Peças" como "Pegas"
  var linhas = String(texto || '').replace(/\r/g, '').split('\n').map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(String);
  // PDF do portal lido pelo Google: a tabela inteira vem numa linha só, com o cabeçalho na frente
  // ("Peça Prev.Entrega Entrega Fornecedor Tel. E-mail ABSORVEDOR … mail CAPÔ … mail") — 13/10/2026, UIC5G94.
  // Quebra uma peça por linha: depois de cada e-mail (e de "Fornecido pela Oficina").
  var reMailG = /\S+@\S+\.\S+/g;
  linhas = [].concat.apply([], linhas.map(function (l) {
    if ((l.match(reMailG) || []).length < 2 && !/PREV\.?\s*ENTREGA.+E-?MAIL\s+\S/i.test(vd_semAcento_(l))) return [l];
    return l.replace(/^.*?Prev\.?\s*Entrega\s+Entrega\s+Fornecedor\s+Tel\.?\s+E-?mail\s+/i, '')
      .replace(/(\S+@\S+\.\S+)\s+/g, '$1\n').replace(/(Fornecido pela Oficina)\s+/gi, '$1\n')
      .split('\n').map(function (x) { return x.trim(); }).filter(String);
  }));
  var ini = -1, fim = linhas.length;
  linhas.forEach(function (l, i) {
    var u = vd_semAcento_(l);
    if (ini < 0 && /PE[CG]AS DO (LAUDO|SINISTRO)/.test(u)) ini = i;
    if (ini >= 0 && i > ini && /^FECHAR$/.test(u) && fim === linhas.length) fim = i;
  });
  var reTel = /\(\d{2}\)\s*\d{4,5}-?\d{4}/, reMail = /\S+@\S+\.\S+/, reData = /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g;
  var cab = /^(PECA|PECAS|PREV\.?\s*ENTREGA|ENTREGA|FORNECEDOR|TEL\.?|E-?MAIL|PE[CG]AS DO LAUDO.*|PE[CG]AS DO SINISTRO|OLA .*|SAIR|FECHAR|INTRANET|HDI SEGUROS?)$|PREV\.?\s*ENTREGA.*FORNECEDOR/;
  var pecas = [], fornecedores = [], datasSoltas = [], entregasSoltas = [], colunaAtual = '', linhaUltimaPeca = -1;
  var fornDe = function (t) { t = t.replace(reMail, '').replace(reTel, '').replace(/\s+/g, ' ').trim(); return t ? pv_fornecedorCurto_(t, lista) || t : ''; };
  // vários fornecedores numa linha só (OCR do print junta a coluna: "CAR HOUSE (49)… mail CAR HOUSE (49)… mail"): um por contato
  var fornsDe = function (t) {
    var sep = reMail.test(t) ? new RegExp(reMail.source, 'g') : (reTel.test(t) ? new RegExp(reTel.source, 'g') : null);
    var partes = sep ? t.split(sep) : [t];
    if (sep) partes = partes.slice(0, -1);   // o último pedaço é o que sobra depois do último contato
    var out = partes.map(fornDe).filter(String);
    return out.length ? out : [fornDe(t)].filter(String);
  };
  for (var i = ini + 1; i < fim; i++) {
    // ícones de ordenação do portal viram "☐ □ ▸" no OCR do print: fora, antes de reconhecer a linha (07/10/2026, BXZ4J84)
    var l = linhas[i].replace(/^[^A-Za-z0-9(À-ÿ]+/, '').trim(), u = vd_semAcento_(l);
    if (!l) continue;
    // cabeçalho de coluna sozinho na linha (layout em colunas): diz de que coluna são as linhas seguintes
    if (/^(ENTREGA|FORNECEDOR|TEL\.?|E-?MAIL)$/.test(u) && pecas.length) { colunaAtual = u.replace(/\W/g, ''); continue; }
    if (cab.test(u)) continue;
    // 23/10/2026 (FUR0C92, print da HDI lido pelo OCR): cabeçalho de coluna com dados na mesma linha ("Prev.Entrega 20/10/26",
    // "Entrega Fornecedor 20/10/26 Open Mitsubishi PR …") virava peça — tira o cabeçalho e segue só com os dados
    var mCab = l.match(/^((?:Prev\.?\s*Entrega|Entrega|Fornecedor|Tel\.?|E-?mail)\b\s*)+/i);
    if (mCab && mCab[0].trim() && l.length > mCab[0].length) {
      l = l.slice(mCab[0].length).trim(); u = vd_semAcento_(l);
      if (!l) continue;
      if (!/\d{1,2}\/\d{1,2}\/\d{2,4}/.test(l.split(/\s+/)[0] || '') && !reTel.test(l) && !reMail.test(l)) continue;   // sobrou texto sem dado: era só cabeçalho
    }
    // 23/10/2026 (FUR0C92): linha das colunas Entrega/Fornecedor/Tel/E-mail sem a peça ("(45) … mail 16/10/26 ASUKA MOTORS … mail
    // 20/10/26 Open Mitsubishi PR …"): cada data seguida de nome = fornecedor da próxima peça, na ordem do portal. Uma linha com um
    // só fornecedor logo depois da peça (layout uma peça por linha: "18/09/26 COMERCIAL OESTE VW SA") é dessa peça.
    // A data dessas células (coluna Entrega) não é usada: o "entregue" continua vindo só do jeito de antes.
    var segsF = l.split(/(\b\d{1,2}\/\d{1,2}\/\d{2,4}\b)/);
    var tiraContato = function (t) { return String(t || '').replace(/\S+@\S+\.\S+/g, ' ').replace(/\(\d{2}\)\s*\d{4,5}-?\d{4}/g, ' ').replace(/\s+/g, ' ').trim(); };
    if (segsF.length >= 3 && !tiraContato(segsF[0]) && segsF.slice(2).some(function (s, k) { return k % 2 === 0 && /[A-Za-z]{3,}/.test(tiraContato(s)); })) {
      var nomesF = [];
      for (var sk = 1; sk < segsF.length; sk += 2) {
        var nmF = tiraContato(segsF[sk + 1] || ''), ofF = /FORNECIDO PELA OFICINA/i.test(vd_semAcento_(nmF));
        nmF = nmF.replace(/fornecido pela oficina/i, '').trim();
        if (/[A-Za-z]{3,}/.test(nmF)) nomesF.push({ nome: pv_fornecedorCurto_(nmF, lista) || nmF });
        if (ofF) nomesF.push({ oficina: true });
      }
      var ultF = pecas[pecas.length - 1];
      if (nomesF.length === 1 && nomesF[0].nome && ultF && !ultF._temForn && linhaUltimaPeca >= i - 2) { ultF.fornecedor = nomesF[0].nome; ultF._temForn = true; }
      else nomesF.forEach(function (f) { fornecedores.push(f); });
      continue;
    }
    if (/^FORNECIDO PELA OFICINA$/.test(u)) { fornecedores.push({ oficina: true }); continue; }
    // 19/10/2026 (FOB8723): linha só com nomes de fornecedor e datas (coluna Fornecedor do print) não é peça
    var semDatasU = u.replace(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (semDatasU && pv_soFornecedor_(semDatasU, lista)) continue;
    var datas = l.match(reData) || [];
    var soDatas = datas.length && l.replace(reData, '').replace(/[\s\-]/g, '') === '';
    if (soDatas) {
      // a data da peça caiu na linha de baixo (OCR quebrou a célula): é dela, não da fila
      var ult = pecas[pecas.length - 1];
      if (!colunaAtual && ult && !ult.previsao && linhaUltimaPeca === i - 1 && datas.length === 1) { ult.previsao = datas[0]; linhaUltimaPeca = i; continue; }
      datas.forEach(function (d) { (colunaAtual === 'ENTREGA' ? entregasSoltas : datasSoltas).push(d); }); continue;
    }
    var temForn = reTel.test(l) || reMail.test(l), oficinaNaLinha = /FORNECIDO PELA OFICINA/.test(u);
    if (temForn && !datas.length && colunaAtual) { fornsDe(l).forEach(function (nm) { fornecedores.push({ nome: nm }); }); continue; }   // coluna Fornecedor, uma célula (ou várias) por linha
    var desc = l.replace(reMail, '').replace(reTel, '');
    var pos = desc.search(reData); if (pos >= 0) desc = desc.slice(0, pos);
    var fornTxt = '';
    if (temForn) { var m = l.match(reData); var dep = m ? l.slice(l.lastIndexOf(m[m.length - 1]) + m[m.length - 1].length) : ''; fornTxt = dep || ''; }
    if (oficinaNaLinha) desc = desc.replace(/fornecido pela oficina/i, '');
    desc = desc.replace(/\s+/g, ' ').trim();
    if (!desc || desc.length < 4) {
      // só fornecedor na linha (layout em colunas): entra na fila de fornecedores
      if (temForn) fornsDe(l).forEach(function (nm) { fornecedores.push({ nome: nm }); });
      continue;
    }
    if (!/[A-Z]{3,}/.test(vd_semAcento_(desc))) continue;
    // 23/10/2026 (FUR0C92): duas peças na mesma linha ("MOLDURA INTERMEDIÁRIA DIR DO PARACHOQUE DIANT MOLDURA INTERMEDIÁRIA ESQ…"):
    // a 1ª palavra se repete adiante — cada pedaço vira uma peça (a data da linha fica com a primeira)
    var palD = desc.split(' '), cortes = [0];
    if (palD.length >= 6 && palD[0].length >= 4 && /^[A-ZÀ-Ü]+$/i.test(palD[0])) {
      for (var w = 3; w < palD.length - 1; w++) if (vd_semAcento_(palD[w]).toUpperCase() === vd_semAcento_(palD[0]).toUpperCase() && w - cortes[cortes.length - 1] >= 3) cortes.push(w);
    }
    if (cortes.length > 1) {
      cortes.forEach(function (c0, ci) {
        var dz = palD.slice(c0, ci + 1 < cortes.length ? cortes[ci + 1] : palD.length).join(' ');
        var px = { descricao: dz.toUpperCase(), previsao: ci === 0 && datas[0] ? datas[0] : '', entregueEm: ci === 0 && datas[1] ? datas[1] : '', entregue: false, fornecedor: '', oficina: oficinaNaLinha, linha: l.slice(0, 120) };
        px._temForn = temForn || oficinaNaLinha;
        pecas.push(px);
      });
      linhaUltimaPeca = i;
      continue;
    }
    var p = { descricao: desc.toUpperCase(), previsao: '', entregueEm: '', entregue: false, fornecedor: '', oficina: oficinaNaLinha, linha: l.slice(0, 120) };
    if (datas[0]) p.previsao = datas[0];
    if (datas[1]) p.entregueEm = datas[1];
    if (temForn) p.fornecedor = fornDe(fornTxt || l.slice(desc.length));
    p._temForn = temForn || oficinaNaLinha;
    pecas.push(p); linhaUltimaPeca = i;
  }
  // layout em colunas: datas soltas e fornecedores casam pela ordem com as peças que ficaram sem
  var semData = pecas.filter(function (p) { return !p.previsao; });
  datasSoltas.forEach(function (d, k) { if (semData[k]) semData[k].previsao = d; });
  var comPrev = pecas.filter(function (p) { return p.previsao && !p.entregueEm; });
  entregasSoltas.forEach(function (d, k) { if (comPrev[k]) comPrev[k].entregueEm = d; });
  var semForn = pecas.filter(function (p) { return !p._temForn; });
  fornecedores.forEach(function (f, k) { if (!semForn[k]) return; if (f.oficina) semForn[k].oficina = true; else semForn[k].fornecedor = f.nome; });
  pecas.forEach(function (p) {
    delete p._temForn;
    var dp = p.previsao ? pv_datas_(p.previsao)[0] : null, de = p.entregueEm ? pv_datas_(p.entregueEm)[0] : null;
    p.previsao = dp ? dp.toISOString() : '';
    p.entregueEm = de ? de.toISOString() : '';
    p.entregue = !!de;
  });
  return pecas.length ? pecas : null;
}

// Previsao.gs:860
function pv_lerFornecimento_(texto, alvos, lista) {
  var linhas = String(texto || '').replace(/\r/g, '').split('\n');
  var norm = linhas.map(cp_norm_);
  lista = lista || (function () { try { return fo_lista_(); } catch (e) { return []; } })();
  // "Peças do sinistro" do portal HDI: sem código — casa pela descrição (07/10/2026)
  var hdi = null; try { hdi = pv_lerHdiPecas_(texto, lista); } catch (e) { console.log('peças hdi: ' + e); }
  if (hdi) {
    // casa pela melhor nota de todas as combinações (não pela ordem do card) e dá preferência ao fornecedor
    // que o item do card já traz ("GRADE PARACHOQUE DIANT - LUSON"): 13/10/2026, UIC5G94
    var outH = [], usadasH = {}, usadosA = {}, pares = [];
    var tagForn = function (a) { var m = String(a.nome || '').match(/\s-\s([A-Za-zÀ-ÿ]{3,})[^-]*$/); return m ? vd_semAcento_(m[1]).slice(0, 4) : ''; };
    (alvos || []).forEach(function (a, ia) {
      var tag = tagForn(a), desc = String(a.descricao || a.nome || '').replace(/\s-\s[A-Za-zÀ-ÿ0-9][^-]*$/, '');   // fornecedor pode começar com número ("26 OPEN MITSUBISHI PR", 23/10/2026)
      hdi.forEach(function (p, i) {
        if (p.oficina) return;
        var sim = cp_similar_(desc, p.descricao);
        if (!sim) return;
        if (tag && vd_semAcento_(p.fornecedor || '').indexOf(tag) === 0) sim += 0.3;
        pares.push({ ia: ia, i: i, n: sim });
      });
    });
    pares.sort(function (x, y) { return y.n - x.n || x.ia - y.ia || x.i - y.i; });
    var porAlvo = {};
    pares.forEach(function (pr) { if (usadasH[pr.i] || usadosA[pr.ia]) return; usadasH[pr.i] = 1; usadosA[pr.ia] = 1; porAlvo[pr.ia] = pr.i; });
    (alvos || []).forEach(function (a, ia) {
      if (porAlvo[ia] === undefined) return;
      var r = hdi[porAlvo[ia]];
      outH.push({ alvo: a, fornecedor: r.fornecedor, previsao: r.previsao, linha: r.linha, entregue: r.entregue, entregueEm: r.entregueEm });
    });
    if (outH.length) return outH;
  }
  // layout "Status do Pedido" do Cilia: fornecedor em duas linhas e data na linha da peça — leitor próprio
  var cilia = null; try { cilia = pv_lerStatusCilia_(texto, lista); } catch (e) { console.log('status cilia: ' + e); }
  if (cilia) {
    var outC = [], usadasC = {}, semCodigo = [];
    (alvos || []).forEach(function (a) {
      var k = cp_norm_(a.codigo || a.codigoOrc); if (k.length < 5) { semCodigo.push(a); return; }
      var kd = (k.match(/^\d{5,}/) || [k])[0];   // código grudado na descrição ("100260230EMBLEMA"): só os dígitos
      var r = cilia[k] || cilia[kd], kr = cilia[k] ? k : kd;
      // 16/10/2026 (ZZT9B01): o item do card guarda o código com espaço ("71198 T7AJ00 GUIA…") — compara o nome sem espaços
      if (!r) { var nn = cp_norm_(a.nome || ''); Object.keys(cilia).some(function (kk) { if (kk.length >= 6 && !usadasC[kk] && nn.indexOf(kk) === 0) { r = cilia[kk]; kr = kk; return true; } return false; }); }
      if (r) { usadasC[kr] = 1; outC.push({ alvo: a, fornecedor: r.fornecedor, previsao: r.previsao, linha: r.linha, entregue: r.entregue, entregueEm: r.entregueEm }); }
      else semCodigo.push(a);
    });
    // peça do card cujo código não está no documento: mesma peça pela descrição = código mudou -> devolve o código novo
    semCodigo.forEach(function (a) {
      var melhor = '', nota = 0;
      Object.keys(cilia).forEach(function (kk) {
        if (usadasC[kk]) return;
        var sim = cp_similar_(String(a.descricao || a.nome || '').replace(/^(?:[A-Z0-9]*\d[A-Z0-9]*\s+)+/, ''), cilia[kk].descricao);   // sem o resto do código ("T7TM01 CONDENSADOR")
        if (sim > nota) { nota = sim; melhor = kk; }
      });
      if (!melhor) return;
      usadasC[melhor] = 1;
      var r = cilia[melhor];
      outC.push({ alvo: a, fornecedor: r.fornecedor, previsao: r.previsao, linha: r.linha, codigoNovo: String(r.codigo || '').length >= 6 ? r.codigo : '', descNova: r.descricao, entregue: r.entregue, entregueEm: r.entregueEm });
    });
    if (outC.length) {
      // pareceres mais novos que a tabela mudam a previsão (com motivo) ou marcam B.O. (07/10/2026)
      try { pv_aplicarPareceres_(outC, texto, alvos); } catch (e) { console.log('pareceres cilia: ' + e); }
      return outC;
    }
  }
  var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  var out = [];
  var recente = function (t) { return pv_datas_(t, true).filter(function (d) { return d >= new Date(hoje.getTime() - 60 * 864e5); }); };
  (alvos || []).forEach(function (a) {
    var k = cp_norm_(a.codigo || a.codigoOrc);
    if (k.length < 5) return;
    // o código pode aparecer mais de uma vez (Soma: na lista de FO e de novo na tabela STATUS DE ENTREGA, que é a
    // que tem fornecedor e prazo): olha todas as ocorrências e fica com a que tem data; senão a que tem fornecedor
    var achado = null;
    for (var i = 0; i < norm.length; i++) {
      if (norm[i].indexOf(k) < 0) continue;
      // a própria linha; se faltar data ou fornecedor, as seguintes (OCR quebra colunas: até 12 linhas) até aparecer outra peça
      var janela = linhas[i];
      for (var j = i + 1; j < Math.min(i + 13, linhas.length); j++) {
        if (/\b(?=[A-Z0-9]*\d{5,})[A-Z0-9]{6,}\b/.test(vd_semAcento_(linhas[j]))) break;
        janela += '  ' + linhas[j];
      }
      var ds = recente(linhas[i]); if (!ds.length) ds = recente(janela);
      var prev = ds.length ? new Date(Math.max.apply(null, ds)) : null;
      var forn = pv_fornecedor_(linhas[i], lista) || pv_fornecedor_(janela, lista);
      var cand = { alvo: a, fornecedor: forn, previsao: prev ? prev.toISOString() : '', linha: linhas[i].trim().slice(0, 120) };
      if (!achado || (!achado.previsao && cand.previsao) || (!achado.previsao && !achado.fornecedor && cand.fornecedor)) achado = cand;
      if (achado.previsao && achado.fornecedor) break;
    }
    if (achado) out.push(achado);
  });
  return out;
}

// Previsao.gs:953
function pv_enriquecerFo_(texto, fo) {
  if (!fo || !fo.length) return 0;
  var n = 0;
  pv_lerFornecimento_(texto, fo).forEach(function (r) {
    if (r.fornecedor) { r.alvo.fornecedor = r.fornecedor; n++; }
    if (r.previsao) r.alvo.previsao = r.previsao;
  });
  return n;
}

// Validacao.gs:281
function vd_semAcento_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
}

// Validacao.gs:314
function vd_normPlaca_(p) {
  return String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

// Validacao.gs:318
function vd_placaMercosul_(p) {
  p = vd_normPlaca_(p);
  if (/^[A-Z]{3}\d{4}$/.test(p)) return p.slice(0, 4) + 'ABCDEFGHIJ'.charAt(+p.charAt(4)) + p.slice(5);
  return p;
}

// Validacao.gs:323
function vd_mesmaPlaca_(a, b) {
  return !!a && !!b && vd_placaMercosul_(a) === vd_placaMercosul_(b);
}

// Validacao.gs:337
function vd_placaDoTexto_(s) {
  var m = String(s || '').toUpperCase().match(/\b([A-Z]{3})[\s\-]?(\d[A-Z0-9]\d{2})\b/);
  return m ? m[1] + m[2] : '';
}

// Validacao.gs:342
function vd_normChassi_(c) {
  return String(c || '').toUpperCase().replace(/[\s.\-]/g, '');
}

// Validacao.gs:348
function vd_anoAntigo_(ano) { var m = String(ano || '').match(/\b(19[5-7]\d|1980)\b/); return !!m && !/\b(198[1-9]|199\d|20[0-4]\d)\b/.test(String(ano || '')); }

// Validacao.gs:349
function vd_chassiValido_(c, ano) {
  c = vd_normChassi_(c);
  if (ano && vd_anoAntigo_(ano)) return /^[A-Z0-9]{5,17}$/.test(c) && /\d/.test(c);
  return /^[A-HJ-NPR-Z0-9]{17}$/.test(c) && /[A-Z]/.test(c) && /\d{4}$/.test(c);
}

// Validacao.gs:781
function vd_valorOrcTxt_(v) {
  if (v == null || v === '') return '';
  var n = typeof v === 'number' ? v : vd_valorNum_(v);
  return isNaN(n) || n <= 0 ? '' : vd_valorBR_(n);
}

// Validacao.gs:892
function vd_motorDoModelo_(m) {
  var s = String(m || '');
  var d = s.match(/\b\d\.\d\b/);
  if (!d) return '';
  var resto = s.slice(d.index + d[0].length);
  var tk = resto.match(/\b(\d{1,2}V|TURBO|DIESEL|FLEX|ECONO\.?\s?FLEX|TSI|TFSI|THP|MPI|HIBRIDO|HYBRID)\b/g) || [];
  return [d[0]].concat(tk.filter(function (t, i) { return tk.indexOf(t) === i; })).join(' ');
}

// Validacao.gs:900
function vd_extrair_(texto) {
  var T = String(texto || '').replace(/\r/g, '');
  var U = vd_semAcento_(T).replace(/[\s\u00a0]+/g, ' ');
  var r = { chassis: [], placas: [], modelo: '', ano: '', motor: '', origem: '' };
  var m;
  var reRot = /CHASSI[S]?\s*(?:N[ºO°.]*)?\s*[:.\-]?\s*([A-HJ-NPR-Z0-9][A-HJ-NPR-Z0-9 .\-]{15,22})/g;
  while ((m = reRot.exec(U))) { var c = vd_normChassi_(m[1]).slice(0, 17); if (vd_chassiValido_(c) && r.chassis.indexOf(c) < 0) r.chassis.push(c); }
  if (!r.chassis.length) { var reSolto = /\b([A-HJ-NPR-Z0-9]{17})\b/g; while ((m = reSolto.exec(U))) { if (vd_chassiValido_(m[1]) && /^[1-9A-HJ-NPR-Z]/.test(m[1]) && r.chassis.indexOf(m[1]) < 0) r.chassis.push(m[1]); } }
  // 26/10/2026 (Weslley, APO0I47): o próprio orçamento traz o chassi com tamanho errado ("9BWB05W58P078022", 16) — não é
  // preenchido, mas o robô avisa para a equipe conferir no documento do carro (antes parecia falha de leitura)
  if (!r.chassis.length) { var mInv = U.match(/CHASSI[S]?\s*(?:N[ºO°.]*)?\s*[:.\-]?\s*([A-Z0-9]{10,20})\b/); if (mInv && mInv[1].length !== 17 && /\d{4}/.test(mInv[1]) && /[A-Z]/.test(mInv[1])) r.chassiInvalido = mInv[1]; }
  var reP = /\b([A-Z]{3})[\s\-]?(\d[A-Z0-9]\d{2})\b/g;
  // 16/10/2026: horário ("DAS 8H00 ÀS 20H00") e câmbio + ano ("FLEX AUT 2020") não são placa
  var naoPlaca = function (a, b) { return (/^(DAS|AS|ATE|DES)$/.test(a) && /^\dH[0-5]\d$/.test(b)) || (/^(AUT|MEC|MAN|ANO|MOD|CVT)$/.test(a) && /^(19|20)\d\d$/.test(b)); };
  while ((m = reP.exec(U))) { var p = m[1] + m[2]; if (!naoPlaca(m[1], m[2]) && r.placas.indexOf(p) < 0) r.placas.push(p); }
  // placa "com rótulo": logo depois de PLACA (Cilia/HDI/CRLV) ou logo depois do chassi (Websoma "Licença")
  r.placasRot = [];
  var reRotP = /(?:PLACA\s*(?:N[O.]*)?\s*[:.\-]?|\b[A-HJ-NPR-Z0-9]{17}) ?([A-Z]{3})[\s\-]?(\d[A-Z0-9]\d{2})\b/g;
  while ((m = reRotP.exec(U))) { var pr = m[1] + m[2]; if (r.placasRot.indexOf(pr) < 0) r.placasRot.push(pr); }
  var ANO = '(19[89]\\d|20[0-4]\\d)';
  // Cilia: "CASCO - CHEVROLET - CRUZE SEDAN (2017 A 2019) LT 1.4 16V TURBO 2017 Autorizado"
  // 23/10/2026 (TBP3J46, Allianz): a marca-d'água "NÃO AUTORIZADO" sai do PDF com as letras soltas ("2025 N AO AU TO R IZ PLACA…")
  // — depois do ano também valem pedaços de 1–3 letras (3 ou mais); no OCR do Google sai "2025 Não Autorizado Placa" (NAO )
  if ((m = U.match(new RegExp('(?:^|\\s)[A-Z]{3,12} - ([A-Z][A-Z .\\-]{1,20}?) - (.{3,100}?) ' + ANO + ' (?=AUTORIZ|CONSTAT|PLACA|NEGAD|EM |ORCAMENT|VISTORIA|CANCEL|PENDEN|NAO |[A-Z]{4,}|(?:[A-Z]{1,3} ){3,})')))) {
    r.modelo = (m[1] + ' ' + m[2]).replace(/\(\s*\d{4}\s*A\s*\d{4}\s*\)/, '').replace(/\s+/g, ' ').trim();
    r.ano = m[3]; r.origem = 'cilia';
  }
  // Cilia da própria oficina (orçamento particular, 21/10/2026, SES8I10): "CRETA (2020 A 2025) ACTION AUT 1.6 16V FLEX 2024 Placa SES8I10"
  // — sem marca e sem "CASCO -"; o modelo vem antes da faixa de anos e a versão depois
  else if ((m = U.match(new RegExp('(?:^|\\s)([A-Z][A-Z0-9][A-Z0-9 .\\-\\/]{0,30}?) \\(\\d{4} A \\d{4}\\) (.{2,80}?) ' + ANO + ' (?=PLACA\\b)')))) {
    r.modelo = (m[1] + ' ' + m[2]).replace(/\s+/g, ' ').trim(); r.ano = m[3]; r.origem = 'cilia';
  }
  // HDI: "Veiculo: 0016595 - CHEVROLET COBALT LTZ 1.8 8V ECONO.FLEX 4P AUT. 2015 Placa:"
  else if ((m = U.match(new RegExp('VEICULO: ?\\d* ?-? ?(.{3,100}?) ' + ANO + ' PLACA:')))) {
    r.modelo = m[1].trim(); r.ano = m[2]; r.origem = 'hdi';
  }
  // Websoma: "Veículo: Chassi: Licença: TOYOTA COROLLA ... FLEX 9BRBD48E5C2562143 AUX4331"
  else if ((m = U.match(/LICENCA: (.{3,100}?) ([A-HJ-NPR-Z0-9]{17}) /))) {
    r.modelo = m[1].replace(/^(?:\(\d{2}\)\s*[\d\-]+\s*)+/, '').trim(); r.origem = 'websoma';
    var f = U.match(new RegExp('FABRICACAO: (?:[A-Z]+ )?' + ANO + '(?: ' + ANO + ')?'));
    if (f) r.ano = f[2] ? f[1] + '/' + f[2] : f[1];
  }
  // Databox O.S.: "Marca: FORD Modelo: FIESTA KM: Ano: 2012"
  else if ((m = U.match(/MARCA: ([A-Z0-9 ]{2,20}?) MODELO: (.{2,60}?) (?:KM|ANO|COR):/))) {
    r.modelo = (m[1] + ' ' + m[2]).trim(); r.origem = 'os';
    var a = U.match(new RegExp('ANO: ' + ANO + '(?:\\s*/\\s*' + ANO + ')?'));
    if (a) r.ano = a[2] ? a[1] + '/' + a[2] : a[1];
  }
  // documento do carro (CRLV) / genérico
  if (!r.ano) {
    var g = U.match(new RegExp('ANO (?:DE )?FAB[A-Z.]*\\s*/?\\s*(?:ANO )?MOD[A-Z.]*:? ' + ANO + '\\s*/?\\s*' + ANO));
    if (g) r.ano = g[1] + '/' + g[2];
  }
  if (!r.modelo) {
    var mm = U.match(/MARCA\s*\/\s*MODELO(?:\s*\/\s*VERSAO)?:? ([A-Z0-9][A-Z0-9 .\/\-]{3,60}?)(?= [A-Z]{3,}:| ANO| COR| PLACA| CHASSI|$)/);
    if (mm) r.modelo = mm[1].trim();
  }
  if (r.modelo) r.motor = vd_motorDoModelo_(r.modelo);
  return r;
}

// Validacao.gs:1245
function vd_dicaNorm_(t) {
  var s = vd_semAcento_(t);
  if (/^GENU/.test(s)) return 'GENUÍNO';
  if (/^ORIGINAL/.test(s)) return 'ORIGINAL';
  if (/REPOSI|^PRO$|^PPG$|^PPC$|^PAR$|OUTRAS FONTES/.test(s)) return 'REPOSIÇÃO';
  if (/^PPO$/.test(s)) return 'ORIGINAL';
  if (/VERDE|USAD|RECOND/.test(s)) return 'USADO';
  return '';
}

// Validacao.gs:1281
function vd_orcCompacto_(lista) {
  return (lista || []).map(function (p) {
    return p.pneu ? ['P', p.medida || '', p.marca || '', p.qtd || '1'].concat(p.marca && p.descricaoOrc ? [String(p.descricaoOrc).slice(0, 80)] : []) : [p.codigo || '', String(p.descricao || '').slice(0, 60), p.qtd || '1', vd_dicaNorm_(p.dica), vd_valorOrcTxt_(p.valorOrc), p.codigoAntigo || '', p.naoComprar ? (p.naoMotivo || 'cliente fornece (orçamento)') : ''];   // [6] = 🚫 (05/11/2026)   // [4] = valor líquido no orçamento (06/10/2026) · [5] = código antigo riscado (27/10/2026)
  });
}

// Validacao.gs:1309
function vd_orcExpandir_(lista) {
  return (lista || []).map(function (x) {
    // 29/12/2026 (TBR8I78): 5º campo do pneu = descrição do orçamento (tem o modelo); só existe com a marca lida
    return x[0] === 'P' && (x.length === 4 || (x.length === 5 && /^PNEU|\bPNEUS?\b/.test(x[4])))
      ? Object.assign({ pneu: true, medida: x[1], marca: x[2], categoria: '', qtd: x[3] }, x[4] ? { descricaoOrc: x[4] } : {})
      : { pneu: false, codigo: x[0], descricao: vd_limparDescricao_(x[1]), tipos: [], qtd: x[2], dica: x[3] || '', valorOrc: x[4] || '', codigoAntigo: x[5] || '', naoComprar: !!x[6], naoMotivo: x[6] || '' };
  });
}

export { CP_EIXO, CP_FAROL_AUX, CP_PAL_FRACA, CP_POSICAO, VD_PALAVRAS_PECA, VD_SEGURADORAS, cp_farolAux_, cp_fortes_, cp_norm_, cp_palavras_, cp_posicoes_, cp_similar_, fo_norm_, fo_resolver_, pv_aplicarPareceres_, pv_datas_, pv_diaNum_, pv_ehRelatorioPecasCilia_, pv_enriquecerFo_, pv_fornecedorCurto_, pv_fornecedor_, pv_lerFornecimento_, pv_lerHdiPecas_, pv_lerPareceresCilia_, pv_lerRelatorioPecasCilia_, pv_lerStatusCilia_, pv_mesmoDia_, pv_soFornecedor_, pv_ultimaAtualizacaoCilia_, vd_anoAntigo_, vd_chassiValido_, vd_chaveSeguradora_, vd_codigoInterno_, vd_compactarCodigos_, vd_dataBR_, vd_dataCurta_, vd_dicaNorm_, vd_ehServico_, vd_extrair_, vd_lerOrcamento_, vd_limparDescricao_, vd_liquidoOrc_, vd_mesmaPlaca_, vd_motorDoModelo_, vd_normChassi_, vd_normPlaca_, vd_normTexto_, vd_numOrc_, vd_orcCompacto_, vd_orcExpandir_, vd_placaDoTexto_, vd_placaMercosul_, vd_pneuDaDescricao_, vd_secao_, vd_segundoCodigoCilia_, vd_semAcento_, vd_tipoOrcamento_, vd_tirarRepeticao_, vd_valorBR_, vd_valorNum_, vd_valorOrcTxt_, vd_websomaDetalhado_ };
