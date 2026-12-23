import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

// 23/12/2026 — revisão do formulário, 2º grupo: compra repetida, "não comprar" em peça comprada, casamento por pedaço do nome e
// falhas que a tela não contava. Dados inventados.
const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };
const NOME = 'ABC1D23 GOL BRANCO PORTO';
const CAB = '**MODELO:** GOL 1.0\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ABC1D23\n**COR:** BRANCO\n**SEGURADORA:** PORTO\n\n**PEÇAS:**\n';
const COT = '\n\n_Orçamento importado (CILIA)_\n\n===== COTAÇÃO =====\n\n**COTAÇÃO 20/12/2026 - X**\n**IMPERIAL**\n';
const DESC = CAB + '1. 5U0941005 | FAROL DIREITO | GENUÍNO\n2. 5U0807221 | PARACHOQUE DIANTEIRO | PARALELO' + COT + '5U0941005 FAROL DIREITO - GENUÍNO - R$ 900,00 - 3 dias úteis\n5U0807221 PARACHOQUE DIANTEIRO - PARALELO - R$ 400,00 - 3 dias úteis';
const AUT = '\n\n**AUTORIZAÇÃO 21/12/2026 10:00 - timweslley**\nAUTORIZADO: IMPERIAL - 5U0941005 FAROL DIREITO - R$ 900,00\nAUTORIZADO: IMPERIAL - 5U0807221 PARACHOQUE DIANTEIRO - R$ 400,00';
const C1 = { chave: '5U0941005', fornecedor: 'IMPERIAL', valor: 900, dias: 3 }, C2 = { chave: '5U0807221', fornecedor: 'IMPERIAL', valor: 400, dias: 3 };
const pagas = (...nomes: string[]) => ({ checklists: [{ id: 'ck1', name: 'PAGAS', checkItems: nomes.map((name, i) => ({ id: 'it' + i, name, state: 'incomplete' })) }] });
const itens = (c: any, re = /^PAGAS/) => c.checklists.filter((k: any) => re.test(k.name)).flatMap((k: any) => k.checkItems.map((i: any) => i.name));
const FAROL_PAGO = '5U0941005 FAROL DIREITO - IMPERIAL - R$ 900,00';

describe('casamento da peça com o item PAGAS', () => {
  const { f } = mk({});
  it.each([
    ['FAROL AUXILIAR - X - R$ 1,00', 'FAROL', false], ['FAROL - X - R$ 1,00', 'FAROL', true], ['5U0941005A FAROL - X', '5U0941005', false],
    ['5U0941005 FAROL - X · 📍 A1 · ✋ FULANO 01/12', '5U0941005', true], ['IMPERIAL - [5U0941005] FAROL - R$ 900,00', '5U0941005', true],
    ['IMPERIAL - FAROL - R$ 900,00', 'FAROL', true], ['IMPERIAL - FAROL AUXILIAR - R$ 900,00', 'FAROL', false], ['PNEU 195/55R15 PIRELLI - X', 'PNEU 195/55R15', true], ['X', '', false],
    ['IMPERIAL - 5U0941005 FAROL - R$ 900,00', '5U0941005', true],
    ['PARACHOQUE - GRADE - IMPERIAL - R$ 500,00', 'GRADE', false], ['IMPERIAL - PNEU 195/55R15 PIRELLI - R$ 400,00', 'PNEU 195/55R15', true], ['IMPERIAL - LAMPADA H7 - R$ 20,00', 'LAMPADA H7', true],
    ['IMPERIAL - FAROL DIREITO', 'FAROL DIREITO', true], ['5U0941005-FAROL DIREITO - IMPERIAL - R$ 9,00', '5U0941005', true], ['5U0941005-A FAROL - IMPERIAL - R$ 9,00', '5U0941005', false], ['FAROL (5U0941005) - X', '5U0941005', true],
    ['IMPERIAL - 7704 FILTRO - R$ 9,00', '7704', true], ['IMPERIAL - FILTRO - R$ 7704,00', '7704', false], ['FAROL DIREITO GENUINO - X - R$ 9,00', 'FAROL DIREITO', true], ['FAROL - IMPERIAL - R$ 1,00 - AVISTA', 'FAROL', true], ['GRADE (x2) - X', 'GRADE', true],
    ['0000X BANCO DIANTEIRO - X - R$ 9,00 · 📍 A2', 'BANCO DIANTEIRO', true], ['0000000 GRADE C/ FRISO - X - R$ 9,00 · 📍 D3 · ✋ FULANO 12/11', 'GRADE C/ FRISO', true], ['234252 PNEU 215 60 17 - X - R$ 9,00', 'PNEU 215', true], ['00000 FAROL AUXILIAR - X - R$ 9,00', 'FAROL', false], ['IMPERIAL - 5U0941005A FAROL - R$ 900,00', '5U0941005', false],
  ])('%s × %s = %s (servidor e tela iguais)', (n, k, ok) => {
    expect(f.vd_casaPaga_(f.vd_semAcento_(n), k)).toBe(ok);
    const html = readFileSync(path.resolve(__dirname, '..', '..', 'apps-script', 'Formulario.html'), 'utf8');
    const pega = (nome: string) => { const i = html.indexOf('function ' + nome + '('); return html.slice(i, html.indexOf('\n', html.indexOf(nome === 'semAc' ? ';' : '\n}', i) + 1)); };
    expect(vm.runInNewContext(pega('semAc') + '\n' + pega('casaPaga') + '\ncasaPaga(n,k)', { n, k })).toBe(ok);
  });
});

describe('compra repetida', () => {
  const abrir = (extra: object = pagas(FAROL_PAGO)) => { const { W, f } = mk({}), c = W.novoCard(NOME, DESC + AUT, 'AUTORIZADO COMPRA', extra); W.user('comprasunity'); return { W, f, c }; };
  it.each([true, false])('peça que já está no PAGAS é recusada e nada é gravado (parcial=%s)', (parcial) => {
    const { W, f, c } = abrir(), antes = JSON.stringify(c);
    const r = f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: [C1, C2], parcial });
    expect(r.ok).toBe(false); expect(r.jaCompradas).toEqual(['5U0941005']); expect(r.faltas[0]).toMatch(/FAROL DIREITO: já está comprada \(IMPERIAL - R\$ 900,00\)/);
    expect(JSON.stringify(c)).toBe(antes); expect(W.comentarios).toEqual([]); expect(W.eventos).toEqual([]);
  });
  it('sem a peça repetida, a outra entra e o card segue', () => {
    const { W, f, c } = abrir(), r = f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: [C2] });
    expect(r).toMatchObject({ ok: true, pagas: 1, pendentes: 0 }); expect(itens(c)).toHaveLength(2); expect(W.lista(c)).toBe('FALTA CHEGAR');
  });
  it('formato antigo do quadro também conta como comprada', () => {
    const { f, c } = abrir(pagas('IMPERIAL - [5U0941005] FAROL DIREITO - R$ 900,00'));
    expect(f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: [C1], parcial: true }).jaCompradas).toEqual(['5U0941005']);
  });
  it('compra cancelada (item fora do PAGAS) pode ser comprada de novo', () => {
    const { f, c } = abrir({}); expect(f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: [C1, C2] }).ok).toBe(true);
    c.checklists[0].checkItems.shift();
    expect(f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: [C1], parcial: true })).toMatchObject({ ok: true, pagas: 1 }); expect(itens(c)).toHaveLength(2);
  });
  it('sem conseguir ler o PAGAS, a compra parcial também é recusada', () => {
    const { W, f, c } = abrir({}); W.falhaFetch = (m: string, _p: string, _b: unknown, u: URL) => m === 'GET' && u.searchParams.get('checklists') === 'all' && u.searchParams.get('fields') === 'id';
    const r = f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: [C1], parcial: true }); expect(r.ok).toBe(false); expect(r.faltas[0]).toMatch(/Não consegui conferir/); expect(itens(c)).toEqual([]);
  });
});

describe('não comprar em peça já comprada', () => {
  const nc = { marcas: [{ chave: '5U0941005', naoComprar: true, motivo: 'cliente desistiu' }] };
  it.each([true, false])('diretoria: recusa e não muda nada (parcial=%s)', (parcial) => {
    const { W, f } = mk({}), c = W.novoCard(NOME, DESC, 'PENDENTE AUTORIZAR', pagas(FAROL_PAGO)); W.user('timweslley'); const antes = JSON.stringify(c);
    const r = f.vdf_autorizar('t', { shortLink: c.shortLink, escolhas: [], ...nc, parcial });
    expect(r.ok).toBe(false); expect(r.faltas[0]).toMatch(/já está comprada — cancele a compra antes/); expect(JSON.stringify(c)).toBe(antes);
  });
  it('sem compra, continua marcando', () => {
    const { W, f } = mk({}), c = W.novoCard(NOME, DESC, 'PENDENTE AUTORIZAR'); W.user('timweslley');
    expect(f.vdf_autorizar('t', { shortLink: c.shortLink, escolhas: [], ...nc, parcial: true }).ok).toBe(true);
  });
  it('"FAROL" sem código não é confundido com "FAROL AUXILIAR" comprado', () => {
    const { W, f } = mk({}), c = W.novoCard('ABC1D23 GOL BRANCO PARTICULAR', CAB.replace('PORTO', 'PARTICULAR') + '1.  | FAROL | GENUÍNO\n2.  | FAROL AUXILIAR | GENUÍNO', 'EM COTAÇÃO', pagas('FAROL AUXILIAR - X - R$ 10,00'));
    // a vitrine do card também não mostra o FAROL como comprado
    expect(c.desc).toMatch(/\*\*FAROL\*\*[^\n]*\n\s*- ⏳ aguardando cotação/); expect(c.desc).toMatch(/\*\*FAROL AUXILIAR\*\*[^\n]*\n\s*- 🛒 X/);
    W.user('timweslley'); const r = f.vdf_autorizar('t', { shortLink: c.shortLink, escolhas: [], marcas: [{ chave: 'FAROL', naoComprar: true, motivo: 'cliente desistiu' }], parcial: true });
    expect(r.ok, JSON.stringify(r)).toBe(true);
  });
});

describe('o que não entrou no card é avisado', () => {
  const dados = { modelo: 'GOL 1.0', ano: '2020/2021', chassi: '9BWAG45U5LT001234', placa: 'ABC1D23' }, novo = { tipo: 'SEGURADORA', carro: 'GOL', cor: 'BRANCO', seguradora: 'PORTO' };
  const pecas = [{ codigo: '5U0941005', descricao: 'FAROL DIREITO', tipos: ['GENUÍNO'], qtd: '1' }];
  const fo = ['AA11111 CAPO', 'BB22222 GRADE', 'CC33333 PORTA'].map((x) => ({ codigo: x.split(' ')[0], descricao: x.split(' ')[1], qtd: 1 }));
  it('fornecimento: uma peça falha, as outras entram, e a tela e o card dizem qual', () => {
    const { W, f } = mk({}); W.user('jeziel'); W.falhaFetch = (m: string, p: string, b: any) => m === 'POST' && /checkItems/.test(p) && /GRADE/.test(b.name || '');
    const r = f.vdf_salvar('t', { dados, novo, pecas, obs: '', fileIds: [], orcamento: { origem: 'CILIA', fo } });
    expect(r).toMatchObject({ ok: true, fo: 2, falhasFo: ['BB22222 GRADE'] }); expect(itens(Object.values(W.cards)[0], /^FORNECIMENTO/)).toHaveLength(2);
    expect(W.comentarios.join('\n')).toMatch(/NÃO ENTROU NO CARD[\s\S]*BB22222 GRADE/);
  });
  it('anexo do pedido: avisa pelo nome; o que entrou não é acusado', () => {
    const { W, f } = mk({ files: { a1: 'um.jpg', a2: 'dois.jpg' } }); W.user('jeziel'); W.falhaFetch = (m: string, p: string, b: any) => m === 'POST' && /attachments/.test(p) && b.file?.nome === 'dois.jpg';
    const r = f.vdf_salvar('t', { dados, novo, pecas, obs: '', fileIds: ['a1', 'a2'], arquivos: [{ fileId: 'a1', nome: 'um.jpg' }, { fileId: 'a2', nome: 'dois.jpg' }], orcamento: { origem: 'CILIA', fo: [] } });
    expect(r).toMatchObject({ ok: true, anexos: 1, falhasAnexo: ['dois.jpg'] }); expect(W.comentarios.join('\n')).toMatch(/Arquivo\(s\): dois\.jpg/);
  });
  it('foto de peça sem código que falhou não deixa a peça marcada "| FOTO"', () => {
    for (const falha of [true, false]) {
      const { W, f } = mk({ files: { a1: 'foto.jpg' } }); W.user('jeziel'); if (falha) W.falhaFetch = (m: string, p: string) => m === 'POST' && /attachments/.test(p);
      const r = f.vdf_salvar('t', { dados, novo: { ...novo, tipo: 'PARTICULAR', seguradora: '' }, pecas: [{ codigo: '', descricao: 'BOTAO DO VIDRO', tipos: ['GENUÍNO'], qtd: '1', fotoIds: ['a1'] }], obs: '', fileIds: ['a1'], arquivos: [{ fileId: 'a1', nome: 'foto.jpg', tipo: 'peca', peca: 'BOTAO DO VIDRO' }] });
      expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.falhasAnexo).toEqual(falha ? ['foto.jpg'] : []);
      const d = W.trava.map((x: any) => x[4]).join('\n') + (Object.values(W.cards)[0] as any).desc; expect(/BOTAO DO VIDRO[^\n]*\| FOTO/.test(d)).toBe(!falha);
    }
  });
  it('anexo da compra e da cotação', () => {
    const { W, f } = mk({ files: {} }), c = W.novoCard(NOME, DESC + AUT, 'AUTORIZADO COMPRA'); W.user('comprasunity');
    const r = f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: [{ ...C1, anexos: [{ fileId: 'sumiu', nome: 'print.png' }] }, C2] });
    expect(r).toMatchObject({ ok: true, falhasAnexo: ['print.png'] }); expect(W.comentarios.join('\n')).toMatch(/não entrou no card[^\n]*print\.png/);
    const c2 = W.novoCard(NOME, DESC, 'EM COTAÇÃO'); W.user('comprasunity'); expect(f.vdf_salvarCotacao('t', { shortLink: c2.shortLink, cotacoes: [], nt: [], obs: [], semCot: [], remover: [], parcial: true, anexos: [{ fileId: 'sumiu', nome: 'foto.png' }] })).toMatchObject({ ok: true, falhasAnexo: ['foto.png'] });
  });
});

describe('compra que falha no meio', () => {
  it('a que entrou fica registrada com motivo e evento; só a que faltou volta', () => {
    const { W, f } = mk({}), c = W.novoCard(NOME, DESC + AUT.replace('900,00', '850,00'), 'AUTORIZADO COMPRA'); W.user('comprasunity'); let on = true;
    W.falhaFetch = (m: string, p: string, b: any) => on && m === 'POST' && /checkItems/.test(p) && /PARACHOQUE/.test(b.name || '');
    const r = f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: [{ ...C1, just: 'URGENTE' }, C2] });
    expect(r).toMatchObject({ ok: true, parcial: true, pagas: 1, pendentes: 1, naoEntrou: ['5U0807221'], falhasCompra: ['5U0807221 PARACHOQUE DIANTEIRO'] });
    expect(W.lista(c)).toBe('AUTORIZADO COMPRA'); expect(W.comentarios.join('\n')).toMatch(/NÃO ENTROU NO CARD[^\n]*PARACHOQUE[\s\S]*FORA DA AUTORIZAÇÃO[\s\S]*URGENTE/);
    expect(W.eventos.filter((e: any) => e[0] === 'COMPRA').flatMap((e: any) => e[1])).toHaveLength(1);
    on = false; expect(f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: [C2] })).toMatchObject({ ok: true, pagas: 1, pendentes: 0 }); expect(W.lista(c)).toBe('FALTA CHEGAR'); expect(itens(c)).toHaveLength(2);
  });
  it('nenhuma entrou: erro, sem comentário', () => {
    const { W, f } = mk({}), c = W.novoCard(NOME, DESC + AUT, 'AUTORIZADO COMPRA'); W.user('comprasunity'); W.falhaFetch = (m: string, p: string) => m === 'POST' && /checkItems/.test(p);
    expect(() => f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: [C1, C2] })).toThrow(/Trello 429/); expect(W.comentarios).toHaveLength(0);
  });
});

describe('acesso ao Trello vencido na gravação pelo servidor', () => {
  it('a volta do acesso está na página publicada (o gerador corta um trecho do formulário)', () => {
    const pag = readFileSync(path.resolve(__dirname, '..', '..', 'powerup', 'formulario.html'), 'utf8');
    for (const p of ['function voltarDoLogin(', "var ANTES_LOGIN = ''", "vd: 'tokenOk'"]) expect(pag.split(p).length, p).toBe(2);
  });
  it('abre a tela de entrar e tira o prefixo da mensagem', async () => {
    let abriu = 0; const ls: Record<string, string> = { vd_leitura_srv: '1', vd_grava_srv: '1' };
    const ctx: any = { console, setTimeout, clearTimeout, setInterval, clearInterval, AbortController, location: { search: '', hash: '' }, localStorage: { getItem: (k: string) => ls[k] || null, setItem() {} }, document: {}, $: () => null, PU: false, guardar() {}, telaLogin() { abriu++; }, TOKEN: 'x',
      PU_CFG: { URL_APP: 'http://google.invalid', URL_SERVIDOR: 'http://srv.invalid/api', SERVIDOR_RID: true }, fetch: async () => ({ status: 200, text: async () => JSON.stringify({ ok: false, erro: 'Error: LOGIN: seu acesso ao Trello expirou. Entre de novo.' }) }) };
    ctx.window = ctx; vm.createContext(ctx); vm.runInContext(readFileSync(path.resolve(__dirname, '..', '..', 'tools', 'estatico_chamar.js'), 'utf8'), ctx);
    await expect(vm.runInContext("chamar('vdf_salvarCotacao', 't', {})", ctx)).rejects.toThrow(/^seu acesso ao Trello expirou/); expect(abriu).toBe(1); expect(ctx.TOKEN).toBe('');
  });
});
