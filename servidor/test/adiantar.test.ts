import { describe, it, expect, beforeEach } from 'vitest';
import { Adiantador, esquecerAdiantadas, type PedidoGet, type RespostaGet } from '../src/gas/adiantar.js';

// 23/12/2026: leituras do mesmo card em paralelo — a função tem de receber exatamente o que receberia lendo em fila. (Dados inventados.)
const ID = 'a'.repeat(24), CURTO = 'ZZtest01', ID2 = 'b'.repeat(24), CURTO2 = 'ZZtest02', T = 'https://api.trello.com/1';
let versao = 1, lidas: string[] = [], quebrar = (_u: string, _n: number): 'erro' | number | null => null;
const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
async function trello(p: PedidoGet): Promise<RespostaGet> {
  lidas.push(p.url);
  const q = quebrar(p.url, lidas.filter((u) => u === p.url).length), v = versao;
  await espera(20);
  if (q === 'erro') throw new Error('rede');
  const id = p.url.includes(CURTO2) || p.url.includes(ID2) ? ID2 : ID;
  return { status: q || 200, cab: {}, corpo: new TextEncoder().encode(JSON.stringify({ id, v, url: p.url, quem: p.cabecalhos.Authorization })) };
}
const get = (c: string, quem = 'fulano'): PedidoGet => ({ url: T + c, metodo: 'GET', cabecalhos: { Authorization: quem } });
const ler = async (a: Adiantador, c: string, quem?: string) => { const r = await a.get(get(c, quem)); return { status: r.status, ...JSON.parse(new TextDecoder().decode(r.corpo)) }; };
const LEITURAS = (curto: string, id: string) => [`/cards/${curto}?fields=idBoard`, `/cards/${curto}?fields=name&checklists=all`, `/cards/${id}?fields=desc`, `/cards/${id}/attachments?fields=name`];
async function chamada(fn: string, cs: string[], quem?: string) { const a = new Adiantador(fn, 'card', trello), rs = []; for (const c of cs) rs.push(await ler(a, c, quem)); a.fim(); return { a, rs }; }

beforeEach(() => { esquecerAdiantadas(); versao = 1; lidas = []; quebrar = () => null; });

describe('leituras adiantadas (23/12/2026)', () => {
  it('1ª vez lê em fila; depois em paralelo, com as mesmas respostas e o mesmo nº de leituras', async () => {
    const um = await chamada('salvar', LEITURAS(CURTO, ID));
    expect(um.a.disparadas).toBe(0);
    lidas = [];
    const t0 = Date.now(), dois = await chamada('salvar', LEITURAS(CURTO, ID)), ms = Date.now() - t0;
    expect(dois.rs).toEqual(um.rs);
    expect(dois.a.usadas).toBe(3);
    expect(lidas.length).toBe(4);
    expect(ms).toBeLessThan(65);   // em fila seriam 80
  });
  it('vale para outro card, com o card certo, e para outro usuário, com a autorização dele', async () => {
    await chamada('salvar', LEITURAS(CURTO, ID));
    const r = await chamada('salvar', LEITURAS(CURTO2, ID2), 'beltrano');
    expect(r.a.usadas).toBe(3);
    expect(r.rs.map((x) => x.url)).toEqual(LEITURAS(CURTO2, ID2).map((c) => T + c));
    expect(r.rs.every((x) => x.id === ID2 && x.quem === 'beltrano')).toBe(true);
  });
  it('adiantada com erro ou status ruim é lida de novo ao vivo', async () => {
    const um = await chamada('salvar', LEITURAS(CURTO, ID));
    lidas = []; quebrar = (u, n) => (n > 1 ? null : u.includes('checklists=all') ? 'erro' : u.includes('attachments') ? 429 : null);
    const dois = await chamada('salvar', LEITURAS(CURTO, ID));
    expect(dois.rs).toEqual(um.rs);
    expect(dois.a.usadas).toBe(1);
  });
  it('gravação joga fora o adiantado: nunca devolve o card de antes dela', async () => {
    const cs = LEITURAS(CURTO, ID);
    await chamada('salvar', cs);
    const a = new Adiantador('salvar', 'card', trello);
    await ler(a, cs[0]);
    a.gravacao(T + '/cards/' + ID, 'PUT'); versao = 2;
    for (const c of cs.slice(1)) expect((await ler(a, c)).v).toBe(2);
    expect(a.usadas).toBe(0);
  });
  it('depois de gravação que muda o card nada é adiantado; depois de comentário, só o que ele não muda', async () => {
    const passos = async (tipo: string) => { const a = new Adiantador('nota', 'card', trello);
      a.gravacao(T + '/cards/' + ID + tipo, tipo ? 'POST' : 'PUT');
      for (const c of [`/cards/${ID}/customFieldItems`, `/cards/${ID}?checklists=all`, `/cards/${ID}?fields=dateLastActivity`]) await ler(a, c);
      a.fim(); return a; };
    await passos('/actions/comments');
    expect((await passos('/actions/comments')).usadas).toBe(1);
    expect((await passos('')).disparadas).toBe(0);
  });
  it('histórico do card (conferência de comentário repetido) nunca é adiantado', async () => {
    const cs = [`/cards/${ID}?fields=name`, `/cards/${ID}/actions?limit=5`];
    await chamada('nota', cs);
    expect((await chamada('nota', cs)).a.disparadas).toBe(0);
  });
  it('robô: colunas em paralelo; card fica de fora', async () => {
    const cols = ['1', '2', '3', '4'].map((n) => `/lists/${n.repeat(24)}/cards?fields=name`), seq = [...cols, `/cards/${ID}?fields=name`, `/cards/${ID}/attachments`];
    const ciclo = async () => { const a = new Adiantador('ciclo', 'listas', trello), rs = []; for (const c of seq) rs.push(await ler(a, c)); a.fim(); return { a, rs }; };
    const um = await ciclo(), dois = await ciclo();
    expect(dois.rs).toEqual(um.rs);
    expect([dois.a.usadas, dois.a.disparadas]).toEqual([3, 3]);
  });
});
