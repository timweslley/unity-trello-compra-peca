import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRequire } from 'node:module';

// 23/12/2026 (Weslley: "corrigir a causa") — gravação feita direto no endereço do Google é repassada ao servidor. Dados inventados.
const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };
type Corpo = { fn: string; rid?: string; args?: unknown[] };
const ok = (r: unknown): [number, object] => [200, { ok: true, r }], fora: [number, string] = [503, 'fora'];

/** `grava` = o que o servidor faz com a gravação; `estado` = o que responde quando perguntam por ela. */
function abrir(grava: (c: Corpo) => [number, unknown], estado: () => [number, unknown] = () => ok({ estado: 'desconhecido' }), sonda: () => [number, unknown] = () => ok({ estado: 'desconhecido' })) {
  const { W, f } = mk({});
  const c = W.novoCard('ABC1D23 GOL BRANCO PORTO', '**PLACA:** ABC1D23', 'ENCERRADO COMPRAS/FORNEC.', { checklists: [
    { id: 'p', name: 'PAGAS', checkItems: [{ id: 'i1', name: '5U0941005 FAROL DIREITO - IMPERIAL - R$ 900,00', state: 'complete' }] }] });
  W.user('comprasunity'); W.idScript = 'google'; W.props.VD_ROBO_SERVIDOR = 'SIM';
  const pedidos: Corpo[] = []; let agora = Date.now(); vi.spyOn(Date, 'now').mockImplementation(() => agora); W.dormir = (ms: number) => { agora += ms; };
  W.servidor = (b: Corpo, u: URL) => { expect(u.searchParams.get('quadro') + u.searchParams.get('grava')).toBe('principal1'); pedidos.push(b); return b.fn !== 'vdf_estadoPedido' ? grava(b) : b.rid ? estado() : sonda(); };
  const post = (fn = 'vdf_salvarRetirada', rid?: string) => JSON.parse(f.doPost({ postData: { contents: JSON.stringify({ fn, rid, args: ['t', { shortLink: c.shortLink, itens: ['i1'], quem: 'FULANO' }] }) } }));
  return { W, post, pedidos, enviados: () => pedidos.filter((p) => p.fn !== 'vdf_estadoPedido'), gravouAqui: () => /✋/.test(c.checklists[0].checkItems[0].name) };
}
afterEach(() => { vi.restoreAllMocks(); });

describe('gravação que chega pelo Google', () => {
  it('vai ao servidor com os mesmos dados e um número; nada é gravado no Google', () => {
    const a = abrir(() => ok({ ok: true, veio: 'servidor' })); expect(a.post()).toEqual({ ok: true, r: { ok: true, veio: 'servidor' } });
    expect(a.enviados()).toHaveLength(1); expect(a.enviados()[0]).toMatchObject({ fn: 'vdf_salvarRetirada', args: ['t', { itens: ['i1'], quem: 'FULANO' }], rid: expect.stringMatching(/.+/) }); expect(a.gravouAqui()).toBe(false);
  });
  it('mantém o número que a tela mandou', () => { const a = abrir(() => ok(1)); a.post(undefined, 'pedido-12345'); expect(a.enviados()[0].rid).toBe('pedido-12345'); });
  it('recusa de regra do servidor volta como está, sem gravar aqui', () => {
    const a = abrir(() => [200, { ok: false, erro: 'LOGIN: entre de novo.' }]); expect(a.post()).toEqual({ ok: false, erro: 'LOGIN: entre de novo.' }); expect(a.gravouAqui()).toBe(false);
  });
});

describe('grava aqui só quando é certo que o servidor não gravou', () => {
  it('servidor fora: nada é enviado a ele', () => { const a = abrir(() => ok(1), undefined, () => fora); expect(a.post().ok).toBe(true); expect(a.enviados()).toHaveLength(0); expect(a.gravouAqui()).toBe(true); });
  it.each([['"nada gravado"', [200, { ok: false, erro: 'servidor (nada gravado): desligada' }]], ['arquivo grande', [413, 'x']]] as [string, [number, unknown]][])('%s', (_n, r) => {
    const a = abrir(() => r); expect(a.post().ok).toBe(true); expect(a.gravouAqui()).toBe(true); });
  it('o pedido nunca chegou (número descartado)', () => { const a = abrir(() => fora, () => ok({ estado: 'nada' })); expect(a.post().ok).toBe(true); expect(a.gravouAqui()).toBe(true); });
});

describe('resposta perdida', () => {
  const cai = (): [number, unknown] => { throw new Error('timeout'); };
  it('gravou: usa a resposta guardada, sem gravar de novo', () => {
    let n = 0; const a = abrir(cai, () => n++ < 20 ? ok({ estado: 'rodando' }) : ok({ estado: 'feito', resposta: '{"ok":true,"r":{"ok":true,"n":7}}' }));
    expect(a.post().r.n).toBe(7); expect(a.gravouAqui()).toBe(false); expect(a.enviados()).toHaveLength(1);
  });
  it.each([['sem resposta', () => fora], ['não sabe', () => ok({ estado: 'desconhecido' })], ['não termina', () => ok({ estado: 'rodando' })]] as [string, () => [number, unknown]][])('%s: manda conferir o card e não grava', (_n, e) => {
    const a = abrir(() => [200, { ok: false, erro: 'Erro no servidor: caiu' }], e), r = a.post(); expect(r.ok).toBe(false); expect(r.erro).toMatch(/Confira o card/); expect(a.gravouAqui()).toBe(false);
  });
});

describe('o que não é repassado', () => {
  it.each(['vdf_servidorProps', 'vdf_propsServidor', 'vdf_ocrServidor', 'vdf_carregarCard', 'vdf_padronizarQuadro'])('%s fica no Google', (fn) => { const a = abrir(() => ok(1)); a.post(fn); expect(a.pedidos).toHaveLength(0); });
  it.each([['no próprio servidor', (W: any) => { W.idScript = 'servidor-compra-peca'; }], ['robô no Google', (W: any) => { W.props.VD_ROBO_SERVIDOR = 'NAO'; }], ['desligado', (W: any) => { W.props.VD_REPASSE = 'NAO'; }]] as [string, (W: any) => void][])('%s', (_n, muda) => {
    const a = abrir(() => ok(1)); muda(a.W); expect(a.post().ok).toBe(true); expect(a.pedidos).toHaveLength(0); expect(a.gravouAqui()).toBe(true); });
});
