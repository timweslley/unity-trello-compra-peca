import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// 23/12/2026 — revisão do formulário, 4º grupo: local, retirada, devolução e ✔ da NF de devolução que o Trello recusou.
// Antes a falha só ia para o log e a tela dizia que gravou. Dados inventados.
const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };
const DESC = '**MODELO:** GOL 1.0\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ABC1D23\n**COR:** BRANCO\n**SEGURADORA:** PORTO\n\n**PEÇAS:**\n1. 5U0941005 | FAROL DIREITO | GENUÍNO\n2. 5U0807221 | PARACHOQUE | GENUÍNO';
const FAROL = '5U0941005 FAROL DIREITO', PARA = '5U0807221 PARACHOQUE', GRADE = 'BB22222 GRADE';
const abrir = (state = 'complete') => {
  const { W, f } = mk({ files: { a1: 'nota.pdf' } }), it = (id: string, name: string, st = state) => ({ id, name, state: st });
  const c = W.novoCard('ABC1D23 GOL BRANCO PORTO', DESC, 'FALTA CHEGAR', { checklists: [
    { id: 'p', name: 'PAGAS', checkItems: [it('i1', FAROL + ' - IMPERIAL - R$ 900,00'), it('i2', PARA + ' - IMPERIAL - R$ 400,00')] },
    { id: 'f', name: 'FORNECIMENTO', checkItems: [it('i3', GRADE)] },
    { id: 'd', name: 'DEVOLUÇÕES', checkItems: [it('d1', '↩️ CC33333 LANTERNA - IMPERIAL · aguardando NF', 'incomplete'), it('d2', '↩️ DD44444 CAPO - IMPERIAL · aguardando NF', 'incomplete')] }] });
  W.user('comprasunity');
  const item = (id: string) => c.checklists.flatMap((k: any) => k.checkItems).find((i: any) => i.id === id);
  return { W, f, c, item, txt: () => W.comentarios.join('\n') as string, devs: () => c.checklists.find((k: any) => k.id === 'd').checkItems.map((i: any) => i.name) as string[], sl: { shortLink: c.shortLink } };
};
const recusa = (...ids: string[]) => (m: string, p: string) => m !== 'GET' && ids.some((i) => p.endsWith('/checkItem/' + i));
const semItens = { itens: [], anexos: [] };

describe('local', () => {
  it('na chegada: a peça é recebida, e a tela e o card dizem que o local não gravou', () => {
    const { W, f, sl, item, txt } = abrir('incomplete'); W.falhaFetch = (m: string, p: string, b: any) => m === 'PUT' && p.endsWith('/checkItem/i1') && !!b.name;
    expect(f.vdf_salvarRecebimento('t', { ...sl, itens: [{ id: 'i1', local: 'A1' }], anexos: [] })).toMatchObject({ ok: true, n: 1, locais: 0, naoGravou: ['local de ' + FAROL] });
    expect(item('i1').state).toBe('complete'); expect(txt()).toMatch(/⚠️ Não foi gravado \(falha no Trello\): local de 5U0941005/); expect(txt()).not.toMatch(/📍 A1/); expect(JSON.stringify(W.eventos)).not.toMatch(/local A1/);
  });
  it('peça já recebida: uma falha, a outra grava e conta uma vez', () => {
    const { W, f, sl, item } = abrir(); W.falhaFetch = recusa('i1');
    expect(f.vdf_salvarRecebimento('t', { ...sl, ...semItens, locais: [{ id: 'i1', local: 'A1' }, { id: 'i2', local: 'B2' }] })).toMatchObject({ ok: true, locais: 1, naoGravou: ['local de ' + FAROL] }); expect(item('i2').name).toMatch(/📍 B2/);
  });
  it('nenhum gravou: recusa sem comentar, e o reenvio funciona', () => {
    const { W, f, sl, item } = abrir(), p = { ...sl, ...semItens, locais: [{ id: 'i1', local: 'A1' }] }; W.falhaFetch = recusa('i1');
    const r = f.vdf_salvarRecebimento('t', p); expect(r.ok).toBe(false); expect(r.faltas[0]).toMatch(/O Trello não aceitou: local de 5U0941005/); expect(W.comentarios).toEqual([]);
    W.falhaFetch = null; expect(f.vdf_salvarRecebimento('t', p)).toMatchObject({ ok: true, locais: 1, naoGravou: [] }); expect(item('i1').name).toMatch(/📍 A1/);
  });
});

describe('retirada', () => {
  it('falha na segunda: a primeira fica gravada, com comentário e evento, e a tela diz qual faltou', () => {
    const { W, f, sl, item, txt } = abrir(); W.falhaFetch = recusa('i2');
    expect(f.vdf_salvarRetirada('t', { ...sl, itens: ['i1', 'i2'], quem: 'FULANO' })).toMatchObject({ ok: true, n: 1, naoGravou: ['retirada de ' + PARA] });
    expect(item('i1').name).toMatch(/✋ FULANO/); expect(txt()).toMatch(/✋ 5U0941005[\s\S]*Não foi gravado[^\n]*retirada de 5U0807221/); expect(txt()).not.toMatch(/Todas as peças retiradas/); expect(W.eventos.filter((e: any) => e[0] === 'RETIRADA')[0][1]).toHaveLength(1);
  });
  it('nenhuma gravou, e desfazer que falha', () => {
    const { W, f, sl, item } = abrir(); W.falhaFetch = recusa('i1'); expect(f.vdf_salvarRetirada('t', { ...sl, itens: ['i1'], quem: 'FULANO' }).ok).toBe(false); expect(W.comentarios).toEqual([]);
    W.falhaFetch = null; f.vdf_salvarRetirada('t', { ...sl, itens: ['i1'], quem: 'FULANO' }); W.falhaFetch = recusa('i1');
    const r = f.vdf_salvarRetirada('t', { ...sl, itens: [], desfazer: [{ id: 'i1', motivo: 'erro' }] }); expect(r.ok).toBe(false); expect(r.naoGravou).toEqual(['desfazer a retirada de ' + FAROL]); expect(item('i1').name).toMatch(/✋ FULANO/);
  });
});

describe('devolução ao fornecedor', () => {
  const dev = (id: string) => ({ ...semItens, devolucoes: [{ id, motivo: 'veio errada' }] });
  it('registro no DEVOLUÇÕES falha: a compra não sai do card', () => {
    const { W, f, sl, item, devs } = abrir(); W.falhaFetch = (m: string, p: string) => m === 'POST' && /checkItems/.test(p);
    const r = f.vdf_salvarRecebimento('t', { ...sl, ...dev('i1') }); expect(r.ok).toBe(false); expect(r.naoGravou).toEqual(['devolução de ' + FAROL]); expect(item('i1')).toBeTruthy(); expect(devs()).toHaveLength(2); expect(W.eventos).toEqual([]);
  });
  it.each(['i1', 'i3'])('a peça não sai (%s): o registro é desfeito, e o reenvio deixa um só', (id) => {
    const { W, f, sl, devs, item } = abrir(), antes = JSON.stringify(item(id)); W.falhaFetch = recusa(id);
    expect(f.vdf_salvarRecebimento('t', { ...sl, ...dev(id) }).ok).toBe(false); expect(devs()).toHaveLength(2); expect(JSON.stringify(item(id))).toBe(antes);
    W.falhaFetch = null; expect(f.vdf_salvarRecebimento('t', { ...sl, ...dev(id) })).toMatchObject({ ok: true, devolucoes: 1, naoGravou: [] }); expect(devs()).toHaveLength(3);
    if (id === 'i1') expect(item('i1')).toBeUndefined(); else expect(item('i3')).toMatchObject({ state: 'incomplete', name: expect.stringMatching(/↩️ \d\d\/\d\d/) });
  });
  it('uma de duas: a coluna e o comentário seguem só a que saiu', () => {
    const { W, f, sl, txt } = abrir(); W.falhaFetch = recusa('i2');
    expect(f.vdf_salvarRecebimento('t', { ...sl, ...semItens, devolucoes: [{ id: 'i1', motivo: 'x' }, { id: 'i2', motivo: 'x' }] })).toMatchObject({ ok: true, devolucoes: 1, naoGravou: ['devolução de ' + PARA] }); expect(txt()).toMatch(/↩️ 5U0941005[\s\S]*Não foi gravado[^\n]*devolução de 5U0807221/);
  });
  it('sem conseguir reler o card: não desfaz às cegas e manda conferir', () => {
    const { W, f, sl, devs } = abrir(); let caiu = false; W.falhaFetch = (m: string, p: string) => { if (m === 'DELETE' && p.endsWith('/i1')) caiu = true; return caiu && !/comments/.test(p); };
    const r = f.vdf_salvarRecebimento('t', { ...sl, ...dev('i1') }); expect(r.ok).toBe(false); expect(r.naoGravou[0]).toMatch(/confira no card antes de repetir/); expect(r.faltas[0]).toMatch(/não deu para confirmar: devolução de 5U0941005 FAROL DIREITO\. Abra o card/); expect(r.faltas[0]).not.toMatch(/não aceitou/); expect(devs()).toHaveLength(3);
  });
});

describe('NF de devolução', () => {
  const nf = (...ids: string[]) => ids.map((id) => ({ id, data: '2026-12-22', nf: '12' + id, fileIds: ['a1'], nomes: ['nota.pdf'] }));
  it('uma de duas: a recusada continua aguardando NF, sem arquivo, e é avisada', () => {
    const { W, f, c, sl, item, txt } = abrir(); W.falhaFetch = recusa('d1');
    expect(f.vdf_salvarDevolucao('t', { ...sl, itens: nf('d1', 'd2') })).toMatchObject({ ok: true, n: 1, anexos: 1, pendentes: 1, naoGravou: ['NF 12d1 de CC33333 LANTERNA'] });
    expect(item('d1').name).toMatch(/aguardando NF/); expect(c.attachments).toHaveLength(1); expect(txt()).not.toMatch(/LANTERNA \(IMPERIAL/); expect(txt()).toMatch(/Não foi gravado[^\n]*LANTERNA/);
  });
  it('nenhuma gravou: recusa sem comentário, evento nem arquivo', () => {
    const { W, f, c, sl } = abrir(); W.falhaFetch = recusa('d1'); expect(f.vdf_salvarDevolucao('t', { ...sl, itens: nf('d1') }).ok).toBe(false); expect(W.comentarios).toEqual([]); expect(W.eventos).toEqual([]); expect(c.attachments || []).toHaveLength(0);
  });
});

describe('a resposta do Trello se perdeu, mas gravou: ninguém é acusado', () => {
  // grava de verdade e devolve erro
  const perde = (a: ReturnType<typeof abrir>, alvo: RegExp) => { let n = 0; a.W.falhaFetch = (m: string, p: string, b: any) => {
    if (m === 'GET' || !alvo.test(m + ' ' + p) || n) return false; n++;
    const id = p.split('/').pop()!; if (m === 'POST') a.c.checklists.find((k: any) => p.includes('/' + k.id + '/')).checkItems.push({ id: 'novo', state: 'incomplete', ...b });
    else if (m === 'DELETE') a.c.checklists.forEach((k: any) => { k.checkItems = k.checkItems.filter((i: any) => i.id !== id); }); else Object.assign(a.item(id), b); return true; }; return () => n; };
  it.each([
    ['local', /PUT .*i1$/, 'vdf_salvarRecebimento', { ...semItens, locais: [{ id: 'i1', local: 'A1' }] }, 2], ['retirada', /PUT .*i1$/, 'vdf_salvarRetirada', { itens: ['i1'], quem: 'FULANO' }, 2],
    ['registro da devolução', /POST .*checkItems$/, 'vdf_salvarRecebimento', { ...semItens, devolucoes: [{ id: 'i1', motivo: 'x' }] }, 3], ['saída da compra', /DELETE .*i1$/, 'vdf_salvarRecebimento', { ...semItens, devolucoes: [{ id: 'i1', motivo: 'x' }] }, 3],
    ['NF', /PUT .*d1$/, 'vdf_salvarDevolucao', { itens: [{ id: 'd1', data: '2026-12-22', nf: '1' }] }, 2],
  ] as [string, RegExp, string, object, number][])('%s', (_n, alvo, fn, p, nDev) => {
    const a = abrir(), n = perde(a, alvo); expect(a.f[fn]('t', { ...a.sl, ...p })).toMatchObject({ ok: true, naoGravou: [] }); expect(n()).toBe(1); expect(a.devs()).toHaveLength(nDev);
  });
});

it('sem falha, nada muda na resposta nem no comentário', () => {
  const { f, sl, txt } = abrir(); expect(f.vdf_salvarRecebimento('t', { ...sl, ...semItens, locais: [{ id: 'i1', local: 'A1' }], devolucoes: [{ id: 'i3', motivo: 'x' }] })).toMatchObject({ ok: true, locais: 1, devolucoes: 1, naoGravou: [] }); expect(txt()).not.toMatch(/Não foi gravado/);
});

it('as telas mostram o aviso e a recusa', () => {
  const html = readFileSync(path.resolve(__dirname, '..', '..', 'powerup', 'formulario.html'), 'utf8');
  for (const fn of ['vdf_salvarRecebimento', 'vdf_salvarDevolucao', 'vdf_salvarRetirada']) { const i = html.indexOf("chamar('" + fn + "', TOKEN"), t = html.slice(i, html.indexOf('.catch(', i)); expect(t, fn).toMatch(/txtFalhas\(r\)/); expect(t, fn).toMatch(/recusaDoEnvio\(r\)/); }
});

describe('avaliação independente (QA)', () => {
  const d1 = (motivo = 'veio errada') => ({ ...semItens, devolucoes: [{ id: 'i1', motivo }] }), nf = { itens: [{ id: 'd1', data: '2026-12-22', nf: '77', fileIds: ['a1'], nomes: ['nota.pdf'] }] };
  // grava (ou não) e derruba também a releitura do card, que vem logo depois
  const semReler = (a: ReturnType<typeof abrir>, alvo: RegExp, grava: boolean) => { let caiu = false; a.W.falhaFetch = (m: string, p: string, b: any) => {
    if (alvo.test(m + ' ' + p)) { caiu = true; const id = p.split('/').pop(); if (grava) { if (m === 'DELETE') a.c.checklists.forEach((k: any) => { k.checkItems = k.checkItems.filter((i: any) => i.id !== id); }); else Object.assign(a.item(id!), b); } return true; }
    return caiu && m === 'GET' && p === '/cards/' + a.c.id; }; };
  it('NF gravou sem resposta nem releitura: a nota entra no card e fica o rastro', () => {
    const a = abrir(); semReler(a, /PUT .*d1$/, true); const r = a.f.vdf_salvarDevolucao('t', { ...a.sl, ...nf });
    expect(r.ok).toBe(false); expect(r.faltas[0]).toMatch(/não deu para confirmar: NF 77/); expect(a.c.attachments).toHaveLength(1); expect(a.txt()).toMatch(/NÃO CONFIRMADA[\s\S]*NF 77 de CC33333[\s\S]*1 anexo/); expect(a.txt()).not.toMatch(/Não foi gravado/); expect(a.W.lixo || 0).toBe(0);
  });
  it('NF não gravou nem confirmou: o reenvio grava com um arquivo só', () => {
    const a = abrir(); semReler(a, /PUT .*d1$/, false); expect(a.f.vdf_salvarDevolucao('t', { ...a.sl, ...nf }).ok).toBe(false); a.W.falhaFetch = null;
    expect(a.f.vdf_salvarDevolucao('t', { ...a.sl, ...nf })).toMatchObject({ ok: true, n: 1, anexos: 1 }); expect(a.c.attachments).toHaveLength(1); expect(a.item('d1').state).toBe('complete'); expect(a.W.lixo).toBe(1);
  });
  it('retirada sem confirmação deixa rastro no card', () => {
    const a = abrir(); semReler(a, /PUT .*i1$/, true); expect(a.f.vdf_salvarRetirada('t', { ...a.sl, itens: ['i1'], quem: 'FULANO' }).ok).toBe(false); expect(a.txt()).toMatch(/NÃO CONFIRMADA[\s\S]*retirada de 5U0941005/);
  });
  it('a releitura tem segunda chance', () => {
    const a = abrir(); let gets = 0, caiu = false; a.W.falhaFetch = (m: string, p: string, b: any) => { if (m === 'PUT' && p.endsWith('/i1')) { caiu = true; Object.assign(a.item('i1'), b); return true; } return caiu && m === 'GET' && p === '/cards/' + a.c.id && ++gets === 1; };
    expect(a.f.vdf_salvarRetirada('t', { ...a.sl, itens: ['i1'], quem: 'FULANO' })).toMatchObject({ ok: true, n: 1, naoGravou: [] });
  });
  it('devolução sem confirmação: o reenvio usa o mesmo registro', () => {
    const a = abrir(); semReler(a, /DELETE .*i1$/, false); expect(a.f.vdf_salvarRecebimento('t', { ...a.sl, ...d1() }).ok).toBe(false); expect(a.devs()).toHaveLength(3); a.W.falhaFetch = null;
    expect(a.f.vdf_salvarRecebimento('t', { ...a.sl, ...d1() })).toMatchObject({ ok: true, devolucoes: 1 }); expect(a.devs()).toHaveLength(3); expect(a.item('i1')).toBeUndefined();
  });
  it('colega cancelou a compra no mesmo instante: não registra de novo', () => {
    const a = abrir('incomplete'); a.W.antes = (m: string, p: string) => { if (m === 'DELETE' && p.endsWith('/i1')) a.c.checklists[0].checkItems = a.c.checklists[0].checkItems.filter((i: any) => i.id !== 'i1'); };
    const r = a.f.vdf_cancelarCompra('t', { ...a.sl, id: 'i1', motivo: 'x' }); expect(r.ok).toBe(false); expect(r.faltas[0]).toMatch(/já saiu do card/); expect(a.W.comentarios).toEqual([]); expect(a.W.eventos).toEqual([]);
  });
  it('mesma peça duas vezes no envio: uma devolução', () => {
    const a = abrir(), x = { id: 'i1', motivo: 'x' }; expect(a.f.vdf_salvarRecebimento('t', { ...a.sl, ...semItens, devolucoes: [x, x] })).toMatchObject({ ok: true, devolucoes: 1, naoGravou: [] }); expect(a.devs()).toHaveLength(3);
  });
  it('chegada recusada: as outras peças seguem, com comentário', () => {
    const a = abrir('incomplete'); a.W.falhaFetch = recusa('i1');
    expect(a.f.vdf_salvarRecebimento('t', { ...a.sl, itens: [{ id: 'i1', local: 'A1' }, { id: 'i2', local: 'B2' }], anexos: [] })).toMatchObject({ ok: true, n: 1, locais: 1, naoGravou: ['chegada de ' + FAROL] });
    expect(a.item('i1')).toMatchObject({ state: 'incomplete' }); expect(a.item('i2')).toMatchObject({ state: 'complete' }); expect(a.txt()).toMatch(/✔ 5U0807221[\s\S]*Não foi gravado[^\n]*chegada de 5U0941005/); expect(a.txt()).not.toMatch(/✔ 5U0941005/);
  });
});
