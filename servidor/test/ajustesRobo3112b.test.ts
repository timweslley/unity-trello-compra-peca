import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import * as R from '../src/leitores/robo.js';

// 31/12/2026, 4ª rodada — o que apareceu no teste no quadro real e na reavaliação do robô. Dados inventados.
const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };
const CAB = '**MODELO:** GOL 1.0\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ABC1D23\n**COR:** BRANCO\n**SEGURADORA:** HDI\n\n**PEÇAS:**\n';
const PECAS = '1. 5U0941005 | FAROL DIREITO | ORIGINAL\n2. 5U0941006 | FAROL ESQUERDO | ORIGINAL\n\n_Orçamento importado (CILIA)_';
const COT = '\n\n===== COTAÇÃO =====\n\n**COTAÇÃO 20/12/2026 - X**\n**IMPERIAL**\n5U0941005 FAROL DIREITO - ORIGINAL - R$ 400,00 - 3 dias úteis\n5U0941006 FAROL ESQUERDO - ORIGINAL - R$ 410,00 - 3 dias úteis';
const abrir = (desc: string, col: string, quem = 'timweslley') => { const { W, f } = mk({}), c = W.novoCard('ABC1D23 GOL BRANCO HDI', desc, col); W.user(quem); return { W, f, c }; };
const A = { chave: '5U0941005', fornecedor: 'IMPERIAL', valor: 400 }, B = { chave: '5U0941006', fornecedor: 'IMPERIAL', valor: 410 };
const aut = (f: any, c: any, o: object) => { const r = f.vdf_autorizar('t', { shortLink: c.shortLink, escolhas: [], ...o }); expect(r.ok, JSON.stringify(r)).toBe(true); return r; };
const compra = (f: any, c: any, l: any[], o: object = {}) => { const r = f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: l.map((x) => ({ dias: 3, ...x })), parcial: true, ...o }); expect(r.ok, JSON.stringify(r)).toBe(true); return r; };
const falas = (W: any): string[] => W.comentarios.map((x: any) => (typeof x === 'string' ? x : x.texto || x.text || JSON.stringify(x)));
const itens = (f: any, c: any) => f.vdf_carregarCard('t', c.shortLink).recebiveis;
const recebe = (f: any, c: any) => { const r = f.vdf_salvarRecebimento('t', { shortLink: c.shortLink, itens: itens(f, c).filter((i: any) => !i.ok).map((i: any) => ({ id: i.id })), anexos: [], geral: '', locais: [], retiradas: [], devolucoes: [] }); expect(r.ok, JSON.stringify(r)).toBe(true); return r; };

describe('observação do pedido', () => {
  it.each(['PEÇA: conferir o lado', 'COR: preto fosco', 'Placa: suporte junto', 'TIPO: só original'])('"%s" não some', (o) => {
    const { f, c } = abrir(CAB + PECAS.replace('_Orçamento', '**OBS:** ' + o + '\n\n_Orçamento'), 'EM COTAÇÃO');
    expect(f.vdf_carregarCard('t', c.shortLink).obs).toBe(o);
  });
});

describe('PORTO no endereço', () => {
  const ler = (cab: string) => R.vd_lerOrcamento_(cab + ' Toledo PR FORNECIMENTO T - 1 5U0807221 GENUINA PARACHOQUE Oficina R$ 10,00').seguradora;
  it.each(['Cidade: Porto Xavier', 'Porto Murtinho MS', 'Travessa Porto, 10'])('%s não é seguradora', (e) => expect(ler(e)).toBe(''));
  it.each(['Cidade: PORTO COMPANHIA DE SEGUROS', 'Porto Seguro Cia', 'Rua PORTO CIA DE SEGUROS'])('%s é PORTO', (e) => expect(ler(e)).toBe('PORTO'));
});

describe('cotação: repetição', () => {
  const env = (sl: string, obs: any[], semCot: any[] = []) => ({ shortLink: sl, cotacoes: [], nt: [], obs, semCot, remover: [], parcial: true });
  it('mudar a observação e voltar atrás vale', () => {
    const { f, c } = abrir(CAB + PECAS + COT, 'EM COTAÇÃO', 'comprasunity');
    for (const t of ['com lâmpada', 'sem lâmpada', 'com lâmpada']) expect(f.vdf_salvarCotacao('t', env(c.shortLink, [{ chave: A.chave, texto: t }])).ok).toBe(true);
    expect(f.vdf_carregarCard('t', c.shortLink).cotacoes.obs.map((x: any) => x.texto)).toEqual(['com lâmpada', 'sem lâmpada', 'com lâmpada']);
  });
  it('mesmo motivo de não cotar depois de devolvida encerra o aviso de devolução', () => {
    const { W, f, c } = abrir(CAB + PECAS, 'EM COTAÇÃO', 'comprasunity'), s = [A, B].map((x) => ({ chave: x.chave, texto: 'fora de linha' }));
    expect(f.vdf_salvarCotacao('t', env(c.shortLink, [], s)).ok).toBe(true);
    W.user('timweslley'); const d = f.vdf_devolverCotacao('t', { shortLink: c.shortLink, geral: 'procurar de novo', obs: [] }); expect(d.ok, JSON.stringify(d)).toBe(true);
    const dev = () => f.vdf_carregarCard('t', c.shortLink).devolucao; expect(dev()).toBeTruthy();
    W.user('comprasunity'); expect(f.vdf_salvarCotacao('t', env(c.shortLink, [], s)).ok).toBe(true); expect(dev()).toBeNull();
  });
});

describe('não autorizar', () => {
  it('o comentário diz qual peça e o que falta', () => {
    const { W, f, c } = abrir(CAB + PECAS + COT, 'PENDENTE AUTORIZAR'); aut(f, c, { escolhas: [A], recusas: [B.chave] });
    expect(falas(W).join('\n')).toMatch(/Não autorizada\(s\): 5U0941006 FAROL ESQUERDO — para o card encerrar, marcar 🚫 não comprar/);
  });
  it('muitas cotações: a nova, no fim da lista, derruba a recusa', () => {
    const muitas = Array.from({ length: 14 }, (_, i) => '**FORNECEDOR NUMERO ' + (10 + i) + '**\n5U0941006 FAROL ESQUERDO - ORIGINAL - R$ ' + (500 + i) + ',00 - 3 dias úteis').join('\n');
    const { W, f, c } = abrir(CAB + PECAS + COT + '\n' + muitas, 'PENDENTE AUTORIZAR'); aut(f, c, { recusas: [B.chave], parcial: true });
    const rec = () => f.vdf_carregarCard('t', c.shortLink).autRecusadas; expect(rec()).toEqual([B.chave]);
    W.user('comprasunity'); expect(f.vdf_salvarCotacao('t', { shortLink: c.shortLink, cotacoes: [{ chave: B.chave, fornecedor: 'ZULU', tipo: 'ORIGINAL', marca: '', valor: '390,00', dias: '2' }], nt: [], obs: [], semCot: [], remover: [], parcial: true }).ok).toBe(true);
    expect(rec()).toEqual([]);
  });
  it('sobrou peça recusada depois de tudo recebido: o robô não chama de "sem decisão"', () => {
    const { W, f, c } = abrir(CAB + PECAS + COT, 'PENDENTE AUTORIZAR'); aut(f, c, { escolhas: [A], recusas: [B.chave] });
    compra(f, c, [A], { parcial: false }); expect(W.lista(c)).toBe('FALTA CHEGAR'); recebe(f, c);
    expect(W.lista(c)).toBe('PENDENTE AUTORIZAR'); const t = falas(W).join('\n'); expect(t).toMatch(/1 peça\(s\) não autorizada\(s\): 5U0941006/); expect(t).not.toMatch(/sem decisão/);
    // enviar de novo só com a recusa: nada a comprar, o card não volta para a compra nem repete "AUTORIZADO"
    const n = falas(W).filter((x) => /✅ \*\*AUTORIZADO/.test(x)).length, r = aut(f, c, { recusas: [B.chave] });
    expect(r).toMatchObject({ nadaNovo: true, n: 0, lista: 'PENDENTE AUTORIZAR' }); expect(r.naoAutorizadas).toHaveLength(1);
    expect(falas(W).filter((x) => /✅ \*\*AUTORIZADO/.test(x))).toHaveLength(n);
  });
  it('retirar pelo Salvar parcial devolve a coluna certa', () => {
    const { W, f, c } = abrir(CAB + PECAS + COT, 'PENDENTE AUTORIZAR'); aut(f, c, { escolhas: [A] });
    const r = aut(f, c, { recusas: [A.chave], retirar: [A.chave], parcial: true }); expect(r.lista).toBe('PENDENTE AUTORIZAR'); expect(W.lista(c)).toBe(r.lista);
  });
  it('card já enviado: o que foi salvo depois como parcial segue junto com o "não comprar"', () => {
    const P3 = PECAS.replace('\n\n_Or', '\n3. 5U0853651 | GRADE | ORIGINAL\n\n_Or'), G = { chave: '5U0853651', fornecedor: 'IMPERIAL', valor: 100 };
    const { W, f, c } = abrir(CAB + P3 + COT + '\n5U0853651 GRADE - ORIGINAL - R$ 100,00 - 3 dias úteis\n\n**AUTORIZAÇÃO 01/01/2020 09:00 - X**\nAUTORIZADO: IMPERIAL - 5U0941005 FAROL DIREITO - R$ 400,00', 'PENDENTE AUTORIZAR');
    W.props['VDF_AUT_ENV_' + c.id] = '01/01/2020 10:00';
    aut(f, c, { escolhas: [G], parcial: true }); const r = aut(f, c, { marcas: [{ chave: B.chave, naoComprar: true, motivo: 'cliente tem a peça' }] });
    expect(r).toMatchObject({ alterada: true, nCard: 2, lista: 'AUTORIZADO COMPRA' }); const u = falas(W).filter((x) => /AUTORIZAÇÃO ALTERADA/.test(x)).pop();
    expect(u).toMatch(/➕ Autorizou agora: .*GRADE/); expect(u).not.toMatch(/Autorizou agora: .*DIREITO/);
  });
});

describe('frete do pedido', () => {
  const FR = COT.replace('R$ 400,00 - 3 dias úteis', 'R$ 440,00 - 3 dias úteis - 🧾 PEÇA R$ 400,00 + FRETE R$ 40,00 + IMP R$ 0,00 · 🚚 PEDIDO F1A2 R$ 80,00').replace('R$ 410,00 - 3 dias úteis', 'R$ 450,00 - 3 dias úteis - 🧾 PEÇA R$ 410,00 + FRETE R$ 40,00 + IMP R$ 0,00 · 🚚 PEDIDO F1A2 R$ 80,00');
  const A2 = { ...A, valor: 440 }, B2 = { ...B, valor: 450 };
  it('recusar uma no Enviar joga o frete inteiro na outra; no parcial espera', () => {
    const { f, c } = abrir(CAB + PECAS + FR, 'PENDENTE AUTORIZAR'); expect(aut(f, c, { escolhas: [A2], recusas: [B.chave], parcial: true }).total).toBe(440);
    expect(aut(f, c, { recusas: [B.chave] })).toMatchObject({ n: 1, total: 480 });
  });
  it('retirar uma já autorizada também', () => {
    const { f, c } = abrir(CAB + PECAS + FR, 'PENDENTE AUTORIZAR'); aut(f, c, { escolhas: [A2, B2], parcial: true });
    expect(aut(f, c, { recusas: [B.chave], retirar: [B.chave] }).totalCard).toBe(480);
  });
});

describe('compra e coluna', () => {
  it('fora da autorização no Salvar parcial fica comentada; dentro dela, não', () => {
    const { W, f, c } = abrir(CAB + PECAS + COT, 'PENDENTE AUTORIZAR'); aut(f, c, { escolhas: [A] }); W.user('comprasunity');
    let n = falas(W).length; compra(f, c, [A]); expect(falas(W)).toHaveLength(n);
    n = falas(W).length; compra(f, c, [{ ...B, just: 'urgente' }]); expect(falas(W).slice(n).join()).toMatch(/COMPRA PARCIAL[\s\S]*FORA DA AUTORIZAÇÃO[\s\S]*urgente/);
  });
  it('tudo comprado e recebido vai direto ao fim, sem passar por FALTA CHEGAR', () => {
    const { W, f, c } = abrir(CAB + PECAS + COT, 'PENDENTE AUTORIZAR'); aut(f, c, { escolhas: [A, B] }); compra(f, c, [A, B]); recebe(f, c);
    expect(W.lista(c)).toMatch(/ENCERRADO|ENTREGUES/); expect(falas(W).join('\n')).not.toMatch(/→ \*\*FALTA CHEGAR/);
  });
});

describe('pedido editado', () => {
  it('completar o código é uma troca, não incluir e tirar', () => {
    const { W, f, c } = abrir(CAB + PECAS.replace('5U0941006 | FAROL ESQUERDO | ORIGINAL', ' | FAROL ESQUERDO | PARALELO'), 'EM COTAÇÃO'), k = f.vdf_carregarCard('t', c.shortLink), n = falas(W).length;
    const ps = k.pecas.map((p: any) => (/ESQUERDO/.test(p.descricao + p.codigo) ? { ...p, codigo: '5U0941006', descricao: 'FAROL ESQUERDO', tipos: ['PARALELO'] } : p));
    const r = f.vdf_salvar('t', { shortLink: c.shortLink, dados: { ...k.dados, ordem: '1' }, novo: { carro: 'GOL', cor: 'BRANCO', seguradora: 'HDI', tipo: 'SEGURADORA' }, pecas: ps, obs: k.obs || '', fileIds: [], arquivos: [] }); expect(r.ok, JSON.stringify(r)).toBe(true);
    const t = falas(W).slice(n).join('\n'); expect(t).toMatch(/Código da peça: FAROL ESQUERDO: sem código → 5U0941006/); expect(t).not.toMatch(/Incluiu|Tirou/);
  });
});
