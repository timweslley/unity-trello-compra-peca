import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// 23/12/2026: retorno levando peças de outro card (Retorno.gs). Dados inventados.
const src = readFileSync(path.resolve(__dirname, '..', 'recursos', 'formulario.gs.js'), 'utf8');
const CAB = '**DADOS DO VEÍCULO:**\nPLACA: ZZT9A01\nMODELO COMPLETO: GOL 1.0\nANO FAB/MOD: 2020/2021\nCHASSI: 9BWZZZ00000000001\nORDEM: 9999\n\n';
const PE = { codigo: '55500111', descricao: 'PARACHOQUE', qtd: '1' }, FA = { codigo: '55500222', descricao: 'FAROL DIREITO', qtd: '2' };
const leva = (...itens: [string, object, object?][]) => ({ dados: { placa: 'ZZT9A01' }, levar: { origem: 'orig0001', itens: itens.map(([acao, de, para]) => ({ acao, de, para: para || de })) } });

function monta(pecas: string[], o: { dir?: boolean; trava?: Record<string, string>; fechado?: boolean; gravar?: 'falha' | 'perdida'; retornos?: object[]; cots?: object[]; fo?: boolean } = {}) {
  const est = { desc: CAB + '**PEÇAS:**\n' + pecas.map((p, i) => `${i + 1}. ${p}`).join('\n') + '\n', com: [] as string[], cot: [] as { cotacoes: { chave: string; valor: string }[] }[], grav: 0 };
  const f = new Function('console', 'est', 'o', src + `
    var card = function () { return { id: 'o', name: 'ZZT9A01 GOL HDI', desc: est.desc, idBoard: 'B', idList: 'L', shortLink: 'orig0001', shortUrl: 'https://trello.com/c/orig0001', labels: [], closed: !!o.fechado,
      checklists: o.fo ? [{ name: 'FORNECIMENTO', checkItems: [{ name: 'X', state: 'incomplete' }] }] : [] }; };
    sg_idQuadro_ = function () { return 'B'; }; vdf_comCompleta_ = function (c) { return c; }; vd_backup_ = ev_registrar_ = vd_marcar_ = vd_conferirCard_ = vd_pkSet_ = rc_reavaliarColuna_ = function () {};
    vdf_ehAutorizador_ = function () { return !!o.dir; }; vdf_nomeLista_ = function () { return 'EM COTAÇÃO'; };
    vdf_travaPeca_ = function (p) { return (o.trava || {})[p.codigo] || ''; }; vdf_buscarPlaca = function () { return o.retornos || []; };
    var cotReal = vd_cotacoesDaDescricao_; vd_cotacoesDaDescricao_ = function (d, p) { return o.cots ? { cotacoes: o.cots, obs: [] } : cotReal(d, p); };
    vd_api_ = function (cam, op) { if (/comments$/.test(cam)) { est.com.push(op.payload.text); return {}; } if (/^\\/cards\\/novo/.test(cam)) return { id: 'novo', name: 'ZZT9A01 GOL RETORNO', desc: est.descNovo || '' }; return card(); };
    vd_gravarDesc_ = function (id, d) { est.grav++; if (o.gravar === 'falha') throw new Error('fora do ar'); est.desc = d; if (o.gravar === 'perdida') throw new Error('sem resposta'); };
    vdf_salvarCotacao = function (t, q) { est.cot.push(q); return { ok: true }; };
    var me = { fullName: 'Pessoa Teste', username: 'pessoa' };
    return { plano: function (p) { return rt_plano_(p, me, 'T'); },
      concluir: function (p, desc) { est.descNovo = desc; return rt_concluir_(p, rt_plano_(p, me, 'T'), me, 'T', { id: 'novo', name: 'ZZT9A01 GOL RETORNO', shortLink: 'novo0001', shortUrl: 'https://trello.com/c/novo0001' }, { listas: {} }); },
      ficou: function () { return vd_analisar_(est.desc, 'ZZT9A01 GOL HDI').pecas.map(function (x) { return x.codigo + ' ' + x.descricao + ' x' + (x.qtd || 1); }); } };`)({ log() {} }, est, o);
  return { ...f, est } as { plano: (p: object) => { faltas: string[] }; concluir: (p: object, desc?: string) => { transferidas: string[]; copiadas: string[]; jaComprada: string[]; naoSairam?: string[]; cotacoes: number }; ficou: () => string[]; est: typeof est };
}
const TRES = ['55500111 | PARACHOQUE | ORIGINAL', '55500222 | FAROL DIREITO | ORIGINAL | QTD: 2', '55500333 | GRADE | ORIGINAL'];

describe('retorno com peças de outro card', () => {
  it('copia fica na origem; transfere sai, com comentário e numeração refeita', () => {
    const t = monta(TRES), r = t.concluir(leva(['copia', PE], ['transfere', FA]));
    expect(r.transferidas).toEqual(['55500222 FAROL DIREITO']); expect(r.copiadas).toEqual(['55500111 PARACHOQUE']);
    expect(t.ficou()).toEqual(['55500111 PARACHOQUE x1', '55500333 GRADE x1']); expect(t.est.desc).toMatch(/\n2\. .*GRADE/);
    expect(t.est.com[0]).toContain('PEÇAS TRANSFERIDAS PARA O RETORNO');
  });
  it('duas linhas de mesmo código: sai só a escolhida', () => {
    const t = monta(['55500222 | FAROL DIREITO | ORIGINAL', '55500222 | FAROL DIREITO | ORIGINAL | QTD: 2', TRES[0]]);
    t.concluir(leva(['transfere', FA])); expect(t.ficou()).toEqual(['55500222 FAROL DIREITO x1', '55500111 PARACHOQUE x1']);
  });
  it('quantidade menor no retorno: a diferença fica na origem', () => {
    const t = monta(TRES), r = t.concluir(leva(['transfere', FA, { ...FA, qtd: '1' }]));
    expect(t.ficou()).toContain('55500222 FAROL DIREITO x1'); expect(r.transferidas).toEqual(['55500222 FAROL DIREITO (1 de 2)']);
  });
  it('só copiar não regrava a origem', () => { const t = monta(TRES); t.concluir(leva(['copia', PE])); expect(t.est.grav).toBe(0); });
  it.each([
    ['peça que já saiu, dizendo o retorno que existe', TRES.slice(0, 1), { retornos: [{ shortLink: 'x', nome: 'ZZT9A01 GOL RETORNO', lista: 'EM COTAÇÃO' }] }, /Já existe o card ZZT9A01 GOL RETORNO/],
    ['autorizada, para quem não é da diretoria', TRES, { trava: { 55500222: 'AUTORIZADA' } }, /só a diretoria/],
    ['card arquivado', TRES, { fechado: true }, /arquivado/],
    ['origem ficaria vazia', TRES.slice(1, 2), {}, /sem nenhuma peça/],
  ])('recusa antes de criar: %s', (_n, pecas, o, msg) => {
    const t = monta(pecas, o); expect(t.plano(leva(['transfere', FA])).faltas.join(' ')).toMatch(msg); expect(t.est.grav).toBe(0);
  });
  it('peça copiada que mudou na origem também recusa; mais de 80 não corta a lista calado', () => {
    expect(monta(TRES.slice(1)).plano(leva(['copia', PE], ['transfere', FA])).faltas.join()).toMatch(/PARACHOQUE: não está mais/);
    expect(monta(TRES).plano(leva(...Array.from({ length: 81 }, () => ['transfere', FA] as [string, object]))).faltas.join()).toMatch(/no máximo 80/);
  });
  it('recusa placa diferente', () => expect(monta(TRES).plano({ ...leva(['copia', PE]), dados: { placa: 'ZZT9B02' } }).faltas.join()).toMatch(/placa/));
  it('diretoria transfere peça autorizada; com fornecimento o card pode ficar sem peça da oficina', () => {
    expect(monta(TRES, { dir: true, trava: { 55500222: 'AUTORIZADA' } }).plano(leva(['transfere', FA])).faltas).toEqual([]);
    expect(monta(TRES.slice(1, 2), { fo: true }).plano(leva(['transfere', FA])).faltas).toEqual([]);
  });
  it('comprada no meio do caminho fica na origem', () => {
    const t = monta(TRES, { trava: { 55500222: 'COMPRADA' } }), r = t.concluir(leva(['transfere', FA]));
    expect(r.jaComprada).toEqual(['55500222 FAROL DIREITO']); expect(r.transferidas).toEqual([]); expect(t.est.grav).toBe(0);
  });
  it('Trello recusa a retirada: avisa na resposta e no card de retorno', () => {
    const t = monta(TRES, { gravar: 'falha' }), r = t.concluir(leva(['transfere', FA]));
    expect(r.naoSairam).toEqual(['55500222 FAROL DIREITO']); expect(t.est.com.join()).toContain('PEÇAS NOS DOIS CARDS');
  });
  it.each([['toda', FA], ['parte da quantidade', { ...FA, qtd: '1' }]])('resposta perdida mas gravada (%s): conta como saída', (_n, para) => {
    const r = monta(TRES, { gravar: 'perdida' }).concluir(leva(['transfere', FA, para])); expect(r.naoSairam).toBeUndefined(); expect(r.transferidas).toHaveLength(1);
  });
  it('a cotação acompanha a peça, com frete e impostos separados', () => {
    const t = monta(TRES, { cots: [{ chave: '55500222', fornecedor: 'ALFA', valor: 425.5, custo: { peca: 400, frete: 20, imp: 5.5 } }, { chave: '55500333', fornecedor: 'BETA', valor: 10 }] });
    expect(t.concluir(leva(['transfere', FA]), CAB + '**PEÇAS:**\n1. ' + TRES[1]).cotacoes).toBe(1);
    expect(t.est.cot[0].cotacoes).toMatchObject([{ chave: '55500222', valor: '400,00', frete: '20,00', impostos: '5,50' }]);
  });
});
