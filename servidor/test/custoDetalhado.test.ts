import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const src = readFileSync(path.resolve(__dirname, '..', 'recursos', 'formulario.gs.js'), 'utf8');
const fns = new Function('console', src + '\nreturn { vd_cotacoesDaDescricao_, vd_analisar_, vdf_tirarLinkCot_, vdf_custoFechar_, vdf_custoMarca_, vdf_custoCampo_, vdf_custoTxt_, vd_chavePeca_ };')(console) as Record<string, (...a: any[]) => any>;

const CABECA = '**FORD F-350 CC XL 2011/2011 · PRATA · TOKIO**\nZZT9C01 · 9BFJW3492BB085451\n\nPEÇAS:\n6C3Z8200BD | GRADE DO RADIADOR | PARALELO\n1C3516044EC | PARABARRO DIANT DIR | PARALELO\n\n===== COTAÇÃO =====\nCOTAÇÃO 01/12/2026 19:30 - comprasunity\n';
const foNome = (x: unknown) => String(x || '').trim().toUpperCase();

describe('custo detalhado da cotação: peça + frete + impostos (Weslley, 01/12/2026)', () => {
  it('a marca 🧾 sai da linha e vira a abertura; o valor da linha é o total', () => {
    const r = fns.vdf_tirarLinkCot_('6C3Z8200BD GRADE DO RADIADOR - PARALELO RFTW - R$ 1.313,00 - 10 dias úteis - 🧾 PEÇA R$ 1.248,00 + FRETE R$ 50,00 + IMP R$ 15,00 - 📝 só 1 no estoque - [🔗 link](https://exemplo.com/p)');
    expect(r.custo).toEqual({ peca: 1248, frete: 50, imp: 15 });
    expect(r.nota).toBe('só 1 no estoque');
    expect(r.link).toBe('https://exemplo.com/p');
    expect(r.linha).toBe('6C3Z8200BD GRADE DO RADIADOR - PARALELO RFTW - R$ 1.313,00 - 10 dias úteis');
  });

  it('linha antiga (sem a marca) continua igual: sem abertura', () => {
    const r = fns.vdf_tirarLinkCot_('6C3Z8200BD GRADE DO RADIADOR - RFTW - R$ 1.248,00 - 10 dias úteis');
    expect(r.custo).toBeUndefined();
    expect(r.linha).toBe('6C3Z8200BD GRADE DO RADIADOR - RFTW - R$ 1.248,00 - 10 dias úteis');
  });

  it('a cotação lida da descrição traz total, prazo e abertura; a de antes vem sem abertura', () => {
    const desc = CABECA + '**RUFATO**\n6C3Z8200BD GRADE DO RADIADOR - PARALELO RFTW - R$ 1.313,00 - 10 dias úteis - 🧾 PEÇA R$ 1.248,00 + FRETE R$ 50,00 + IMP R$ 15,00\n**IMPERIAL**\n6C3Z8200BD GRADE DO RADIADOR - PARALELO - R$ 1.195,00 - 3 dias úteis\n';
    const an = fns.vd_analisar_(desc, 'ZZT9C01 F350 PRATA TOKIO');
    const cots = fns.vd_cotacoesDaDescricao_(desc, an.pecas).cotacoes;
    expect(cots).toHaveLength(2);
    const ruf = cots.find((q: any) => q.fornecedor === 'RUFATO');
    expect(ruf.valor).toBe(1313);
    expect(ruf.dias).toBe(10);
    expect(ruf.custo).toEqual({ peca: 1248, frete: 50, imp: 15 });
    const imp = cots.find((q: any) => q.fornecedor === 'IMPERIAL');
    expect(imp.valor).toBe(1195);
    expect(imp.custo).toBeUndefined();
  });

  it('fechar o custo: soma peça + frete + impostos; sem frete nem imposto a cotação fica como antes', () => {
    const peca = { codigo: 'A1234', descricao: 'GRADE', qtd: '1' };
    const cots: any[] = [
      { peca, fornecedor: 'RUFATO', valor: 1248, freteV: 50, impV: 15.5 },
      { peca, fornecedor: 'IMPERIAL', valor: 1195, freteV: 0, impV: 0 },
    ];
    expect(fns.vdf_custoFechar_(cots, [], foNome)).toEqual([]);
    expect(cots[0].valor).toBe(1313.5);
    expect(cots[0].custo).toEqual({ peca: 1248, frete: 50, imp: 15.5 });
    expect(fns.vdf_custoMarca_(cots[0])).toBe(' - 🧾 PEÇA R$ 1.248,00 + FRETE R$ 50,00 + IMP R$ 15,50');
    expect(cots[1].valor).toBe(1195);
    expect(cots[1].custo).toBeUndefined();
    expect(fns.vdf_custoMarca_(cots[1])).toBe('');
  });

  it('frete por fornecedor é dividido entre as peças na proporção do valor, e a soma fecha com o frete', () => {
    const a = { codigo: 'A1234', descricao: 'PARACHOQUE', qtd: '1' }, b = { codigo: 'B5678', descricao: 'PARABARRO', qtd: '1' };
    const cots: any[] = [
      { peca: a, fornecedor: 'RUFATO', valor: 300, freteV: 0, impV: 0 },
      { peca: b, fornecedor: 'RUFATO', valor: 100, freteV: 0, impV: 0 },
      { peca: b, fornecedor: 'IMPERIAL', valor: 90, freteV: 0, impV: 0 },
    ];
    expect(fns.vdf_custoFechar_(cots, [{ fornecedor: 'rufato', valor: '80,00' }], foNome)).toEqual([]);
    expect(cots[0].custo.frete).toBe(60);
    expect(cots[1].custo.frete).toBe(20);
    expect(cots[0].valor).toBe(360);
    expect(cots[1].valor).toBe(120);
    expect(cots[2].valor).toBe(90);   // outro fornecedor não entra no rateio
    expect(cots[2].custo).toBeUndefined();
  });

  it('frete por fornecedor com quantidade: a parte é por unidade', () => {
    const a = { codigo: 'A1234', descricao: 'PRESILHA', qtd: '4' }, b = { codigo: 'B5678', descricao: 'PARABARRO', qtd: '1' };
    const cots: any[] = [
      { peca: a, fornecedor: 'RUFATO', valor: 25, freteV: 0, impV: 0 },   // 4 × 25 = 100
      { peca: b, fornecedor: 'RUFATO', valor: 100, freteV: 0, impV: 0 },
    ];
    expect(fns.vdf_custoFechar_(cots, [{ fornecedor: 'RUFATO', valor: '40' }], foNome)).toEqual([]);
    expect(cots[0].custo.frete).toBe(5);    // R$ 20 da peça ÷ 4 unidades
    expect(cots[1].custo.frete).toBe(20);
  });

  it('duas opções da mesma peça no mesmo fornecedor recebem a mesma parte do frete', () => {
    const a = { codigo: 'A1234', descricao: 'FAROL', qtd: '1' }, b = { codigo: 'B5678', descricao: 'GRADE', qtd: '1' };
    const cots: any[] = [
      { peca: a, fornecedor: 'RUFATO', valor: 100, freteV: 0, impV: 0 },
      { peca: a, fornecedor: 'RUFATO', valor: 180, freteV: 0, impV: 0 },
      { peca: b, fornecedor: 'RUFATO', valor: 100, freteV: 0, impV: 0 },
    ];
    expect(fns.vdf_custoFechar_(cots, [{ fornecedor: 'RUFATO', valor: '50' }], foNome)).toEqual([]);
    expect(cots.map((c) => c.custo.frete)).toEqual([25, 25, 25]);
  });

  it('frete por fornecedor sem cotação dele, com valor ruim ou em cima de frete já digitado é recusado com explicação', () => {
    const a = { codigo: 'A1234', descricao: 'FAROL', qtd: '1' };
    const base = (): any[] => [{ peca: a, fornecedor: 'RUFATO', valor: 100, freteV: 10, impV: 0 }];
    expect(fns.vdf_custoFechar_(base(), [{ fornecedor: 'IMPERIAL', valor: '50' }], foNome)[0]).toMatch(/não há cotação desse fornecedor/);
    expect(fns.vdf_custoFechar_(base(), [{ fornecedor: 'RUFATO', valor: 'abc' }], foNome)[0]).toMatch(/valor do frete inválido/);
    expect(fns.vdf_custoFechar_(base(), [{ fornecedor: 'RUFATO', valor: '50' }], foNome)[0]).toMatch(/já tem frete/);
    expect(fns.vdf_custoFechar_(base(), [{ fornecedor: '', valor: '50' }], foNome)[0]).toMatch(/falta o fornecedor/);
  });

  it('frete em dois lugares para o mesmo fornecedor é recusado (não vai inteiro para a peça que ficou sem frete)', () => {
    const a = { codigo: 'A1234', descricao: 'FAROL', qtd: '1' }, b = { codigo: 'B5678', descricao: 'GRADE', qtd: '1' };
    const cots: any[] = [
      { peca: a, fornecedor: 'RUFATO', valor: 100, freteV: 20, impV: 0 },
      { peca: b, fornecedor: 'RUFATO', valor: 100, freteV: 0, impV: 0 },
    ];
    const f = fns.vdf_custoFechar_(cots, [{ fornecedor: 'RUFATO', valor: '100' }], foNome);
    expect(f[0]).toMatch(/já tem frete/);
    expect(cots[1].freteV).toBe(0);
  });

  it('rateio nunca sai negativo nem distribui mais que o frete (casos apontados na revisão)', () => {
    const soma = (cots: any[]) => Math.round(cots.reduce((t, c) => t + (c.freteV || 0) * (parseFloat(String(c.peca.qtd).replace(',', '.')) || 1) * 100, 0));
    // R$ 0,02 em quatro peças iguais: antes 0,01 + 0,01 + 0,01 − 0,01
    let cots: any[] = ['A', 'B', 'C', 'D'].map((x) => ({ peca: { codigo: x + '1234', descricao: 'PECA ' + x, qtd: '1' }, fornecedor: 'F', valor: 10, freteV: 0, impV: 0 }));
    expect(fns.vdf_custoFechar_(cots, [{ fornecedor: 'F', valor: '0,02' }], foNome)).toEqual([]);
    expect(cots.every((c) => c.freteV >= 0)).toBe(true);
    expect(soma(cots)).toBe(2);
    // R$ 1,10: duas peças de 10 unidades a R$ 5,00 e uma de R$ 0,50 com imposto — antes a última saía com frete −0,10
    cots = [
      { peca: { codigo: 'A1234', descricao: 'A', qtd: '10' }, fornecedor: 'F', valor: 5, freteV: 0, impV: 0 },
      { peca: { codigo: 'B1234', descricao: 'B', qtd: '10' }, fornecedor: 'F', valor: 5, freteV: 0, impV: 0 },
      { peca: { codigo: 'C1234', descricao: 'C', qtd: '1' }, fornecedor: 'F', valor: 0.5, freteV: 0, impV: 5 },
    ];
    expect(fns.vdf_custoFechar_(cots, [{ fornecedor: 'F', valor: '1,10' }], foNome)).toEqual([]);
    expect(cots.every((c) => c.freteV >= 0)).toBe(true);
    expect(soma(cots)).toBeLessThanOrEqual(110);
    expect(soma(cots)).toBeGreaterThanOrEqual(101);
    expect(cots[2].valor).toBeGreaterThanOrEqual(5.5);   // peça + imposto, nunca menos
    // caso achado na revisão de QA: R$ 63,61 em 5 peças (três de 10 unidades) — a de R$ 12,04 com imposto saía com frete −0,10 e a linha perdia o prazo
    cots = [
      { peca: { codigo: 'A1234', descricao: 'A', qtd: '10' }, fornecedor: 'F', valor: 1815.85, freteV: 0, impV: 0 },
      { peca: { codigo: 'B1234', descricao: 'B', qtd: '1' }, fornecedor: 'F', valor: 1752.87, freteV: 0, impV: 0 },
      { peca: { codigo: 'C1234', descricao: 'C', qtd: '10' }, fornecedor: 'F', valor: 394.23, freteV: 0, impV: 0 },
      { peca: { codigo: 'D1234', descricao: 'D', qtd: '10' }, fornecedor: 'F', valor: 1443.31, freteV: 0, impV: 0 },
      { peca: { codigo: 'E1234', descricao: 'E', qtd: '1' }, fornecedor: 'F', valor: 12.04, freteV: 0, impV: 1 },
    ];
    expect(fns.vdf_custoFechar_(cots, [{ fornecedor: 'F', valor: '63,61' }], foNome)).toEqual([]);
    expect(cots.every((c) => c.freteV >= 0)).toBe(true);
    expect(soma(cots)).toBeLessThanOrEqual(6361);
    expect(soma(cots)).toBeGreaterThanOrEqual(6352);
    expect(fns.vdf_custoMarca_(cots[4])).not.toMatch(/-\d/);
    expect(fns.vdf_tirarLinkCot_('E1234 E - R$ ' + String(cots[4].valor.toFixed(2)).replace('.', ',') + ' - 5 dias úteis' + fns.vdf_custoMarca_(cots[4])).custo.imp).toBe(1);
    // R$ 0,01 numa peça de 2 unidades: antes virava 0,01 por unidade (0,02 no total)
    cots = [{ peca: { codigo: 'A1234', descricao: 'A', qtd: '2' }, fornecedor: 'F', valor: 5, freteV: 0, impV: 0 }];
    expect(fns.vdf_custoFechar_(cots, [{ fornecedor: 'F', valor: '0,01' }], foNome)).toEqual([]);
    expect(soma(cots)).toBeLessThanOrEqual(1);
    // R$ 10,00 numa peça de 3 unidades: 3,33 por unidade (9,99), nunca 10,02
    cots = [{ peca: { codigo: 'A1234', descricao: 'A', qtd: '3' }, fornecedor: 'F', valor: 5, freteV: 0, impV: 0 }];
    expect(fns.vdf_custoFechar_(cots, [{ fornecedor: 'F', valor: '10' }], foNome)).toEqual([]);
    expect(cots[0].freteV).toBe(3.33);
    // quantidade fracionária não trava nem passa do frete
    cots = [{ peca: { codigo: 'A1234', descricao: 'A', qtd: '0,5' }, fornecedor: 'F', valor: 5, freteV: 0, impV: 0 }, { peca: { codigo: 'B1234', descricao: 'B', qtd: '1' }, fornecedor: 'F', valor: 5, freteV: 0, impV: 0 }];
    expect(fns.vdf_custoFechar_(cots, [{ fornecedor: 'F', valor: '9,99' }], foNome)).toEqual([]);
    expect(cots.every((c) => c.freteV >= 0)).toBe(true);
    expect(soma(cots)).toBeLessThanOrEqual(999);
  });

  it('campo de frete/imposto: vazio é zero; negativo e texto são inválidos', () => {
    expect(fns.vdf_custoCampo_('')).toBe(0);
    expect(fns.vdf_custoCampo_(null)).toBe(0);
    expect(fns.vdf_custoCampo_('35,50')).toBe(35.5);
    expect(fns.vdf_custoCampo_('1.200,00')).toBe(1200);
    expect(Number.isNaN(fns.vdf_custoCampo_('-5'))).toBe(true);
    expect(Number.isNaN(fns.vdf_custoCampo_('abc'))).toBe(true);
    expect(fns.vdf_custoTxt_({ peca: 1248, frete: 50, imp: 15 })).toBe('peça R$ 1.248,00 + frete R$ 50,00 + imp. R$ 15,00');
  });
});

describe('frete do pedido redividido na autorização (Weslley, 01/12/2026)', () => {
  // ambiente mínimo: data fixa, quem autoriza pode tudo, nada comprado ainda (ou o que o teste disser)
  const amb = (pagas: string[] = [], pode = true) => new Function('console', 'Utilities', src
    + '\nvdf_podeAutorizarPeca_ = function () { return ' + pode + '; };'
    + '\nvd_api_ = function () { return { checklists: [{ name: "PAGAS", checkItems: ' + JSON.stringify(pagas.map((n) => ({ name: n }))) + ' }] }; };'
    + '\nreturn { vdf_freteRedividir_, vd_cotacoesDaDescricao_, vd_analisar_, vdf_tirarLinkCot_, vdf_custoFechar_ };')(console, { formatDate: () => '01/12/2026' }) as Record<string, (...a: any[]) => any>;
  const DESC = CABECA
    + '**RUFATO**\n'
    + '6C3Z8200BD GRADE DO RADIADOR - PARALELO - R$ 360,00 - 5 dias úteis - 🧾 PEÇA R$ 300,00 + FRETE R$ 60,00 + IMP R$ 0,00 · 🚚 PEDIDO F1A2 R$ 80,00\n'
    + '1C3516044EC PARABARRO DIANT DIR - PARALELO - R$ 120,00 - 5 dias úteis - 🧾 PEÇA R$ 100,00 + FRETE R$ 20,00 + IMP R$ 0,00 · 🚚 PEDIDO F1A2 R$ 80,00 - 📝 só 1 no estoque\n'
    + '**IMPERIAL**\n'
    + '1C3516044EC PARABARRO DIANT DIR - PARALELO - R$ 90,00 - 2 dias úteis\n';
  const NOME = 'ZZT9C01 F350 PRATA TOKIO';

  it('a marca do pedido é lida junto com a abertura', () => {
    const f = amb();
    const an = f.vd_analisar_(DESC, NOME);
    const q = f.vd_cotacoesDaDescricao_(DESC, an.pecas).cotacoes.find((x: any) => x.fornecedor === 'RUFATO' && x.valor === 120);
    expect(q.custo).toEqual({ peca: 100, frete: 20, imp: 0, grupo: { id: 'F1A2', total: 80 } });
    expect(q.nota).toBe('só 1 no estoque');
    expect(q.dias).toBe(5);
  });

  it('o rateio na cotação grava o código do pedido nas peças', () => {
    const f = amb();
    const cots: any[] = [
      { peca: { codigo: 'A1234', descricao: 'A', qtd: '1' }, fornecedor: 'RUFATO', valor: 300, freteV: 0, impV: 0 },
      { peca: { codigo: 'B1234', descricao: 'B', qtd: '1' }, fornecedor: 'RUFATO', valor: 100, freteV: 0, impV: 0 },
    ];
    expect(f.vdf_custoFechar_(cots, [{ fornecedor: 'RUFATO', valor: '80' }], foNome, {})).toEqual([]);
    expect(cots[0].custo.grupo.total).toBe(80);
    expect(cots[0].custo.grupo.id).toBe(cots[1].custo.grupo.id);
    expect(cots[0].custo.grupo.id).toMatch(/^F[A-Z0-9]+$/);
  });

  it('só uma das duas peças fica com o fornecedor do pedido: ela passa a carregar o frete inteiro', () => {
    const f = amb();
    const an = f.vd_analisar_(DESC, NOME);
    const p = { escolhas: [{ chave: '6C3Z8200BD', fornecedor: 'RUFATO', valor: '360,00' }, { chave: '1C3516044EC', fornecedor: 'IMPERIAL', valor: '90,00' }] };
    const r = f.vdf_freteRedividir_({ id: 'x', desc: DESC, name: NOME }, an, p, { username: 'timweslley' }, '');
    expect(r.mudou).toBe(true);
    expect(r.escolhas.find((e: any) => e.chave === '6C3Z8200BD').valor).toBe(380);
    expect(r.escolhas.find((e: any) => e.chave === '1C3516044EC').valor).toBe('90,00');
    expect(r.avisos[0]).toMatch(/Frete do pedido RUFATO R\$ 80,00 redividido entre 1 peça/);
    expect(r.avisos[0]).toMatch(/R\$ 360,00 → R\$ 380,00/);
    const cots = f.vd_cotacoesDaDescricao_(r.desc, an.pecas).cotacoes;
    const grade = cots.filter((q: any) => q.chave === '6C3Z8200BD');
    expect(grade).toHaveLength(1);   // a de R$ 360 saiu, ficou a de R$ 380
    expect(grade[0].valor).toBe(380);
    expect(grade[0].custo).toEqual({ peca: 300, frete: 80, imp: 0, grupo: { id: 'F1A2', total: 80 } });
    expect(grade[0].dias).toBe(5);
    // rodar de novo sobre o resultado não muda mais nada
    const p2 = { escolhas: [{ chave: '6C3Z8200BD', fornecedor: 'RUFATO', valor: 380 }, { chave: '1C3516044EC', fornecedor: 'IMPERIAL', valor: '90,00' }] };
    expect(f.vdf_freteRedividir_({ id: 'x', desc: r.desc, name: NOME }, an, p2, { username: 'timweslley' }, '').mudou).toBe(false);
  });

  it('as duas peças com o fornecedor do pedido: nada muda; peça ainda sem decisão: espera', () => {
    const f = amb();
    const an = f.vd_analisar_(DESC, NOME);
    const todas = { escolhas: [{ chave: '6C3Z8200BD', fornecedor: 'RUFATO', valor: '360,00' }, { chave: '1C3516044EC', fornecedor: 'RUFATO', valor: '120,00' }] };
    expect(f.vdf_freteRedividir_({ id: 'x', desc: DESC, name: NOME }, an, todas, {}, '').mudou).toBe(false);
    const umaSo = { escolhas: [{ chave: '6C3Z8200BD', fornecedor: 'RUFATO', valor: '360,00' }] };
    expect(f.vdf_freteRedividir_({ id: 'x', desc: DESC, name: NOME }, an, umaSo, {}, '').mudou).toBe(false);
  });

  it('a outra peça marcada como não comprar também redivide; peça já comprada ou sem permissão não redivide e avisa', () => {
    const an = amb().vd_analisar_(DESC, NOME);
    const p = { escolhas: [{ chave: '6C3Z8200BD', fornecedor: 'RUFATO', valor: '360,00' }], marcas: [{ chave: '1C3516044EC', naoComprar: true, motivo: 'cliente traz' }] };
    const r = amb().vdf_freteRedividir_({ id: 'x', desc: DESC, name: NOME }, an, p, {}, '');
    expect(r.mudou).toBe(true);
    expect(r.escolhas[0].valor).toBe(380);
    const comprada = amb(['6C3Z8200BD GRADE DO RADIADOR - RUFATO - R$ 360,00']).vdf_freteRedividir_({ id: 'x', desc: DESC, name: NOME }, an, p, {}, '');
    expect(comprada.mudou).toBe(false);
    expect(comprada.avisos[0]).toMatch(/NÃO foi redividido — já há peça desse pedido comprada/);
    // envio que não mexe em peça do pedido: não redivide e NÃO repete o aviso
    const outro = amb(['6C3Z8200BD GRADE DO RADIADOR - RUFATO - R$ 360,00']).vdf_freteRedividir_({ id: 'x', desc: DESC + 'AUTORIZAÇÃO 01/12/2026 10:00 - timweslley\nAUTORIZADO: RUFATO - GRADE DO RADIADOR - R$ 360,00\nAUTORIZADO: IMPERIAL - PARABARRO DIANT DIR - R$ 90,00\n', name: NOME }, an, { escolhas: [] }, {}, '');
    expect(outro.mudou).toBe(false);
    expect(outro.avisos).toEqual([]);
    const semPerm = amb([], false).vdf_freteRedividir_({ id: 'x', desc: DESC, name: NOME }, an, p, {}, '');
    expect(semPerm.mudou).toBe(false);
    expect(semPerm.avisos[0]).toMatch(/só outra pessoa autoriza/);
  });
});
