import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// 23/12/2026 — revisão do formulário, 5º grupo: comentário que o Trello recusa e devolução da mesma peça por duas pessoas. Dados inventados.
const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };
const DESC = '**MODELO:** GOL 1.0\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ABC1D23\n**COR:** BRANCO\n**SEGURADORA:** PORTO\n\n**PEÇAS:**\n1. 5U0941005 | FAROL DIREITO | GENUÍNO';
const abrir = () => {
  const { W, f } = mk({}), it = (id: string, name: string, state = 'complete') => ({ id, name, state });
  const c = W.novoCard('ABC1D23 GOL BRANCO PORTO', DESC, 'FALTA CHEGAR', { checklists: [
    { id: 'p', name: 'PAGAS', checkItems: [it('i1', '5U0941005 FAROL DIREITO - IMPERIAL - R$ 900,00'), it('i2', '5U0807221 PARACHOQUE - IMPERIAL - R$ 400,00')] },
    { id: 'd', name: 'DEVOLUÇÕES', checkItems: [] }] });
  W.user('comprasunity');
  const post = (fn: string, p: object) => JSON.parse(f.doPost({ postData: { contents: JSON.stringify({ fn, args: ['t', { shortLink: c.shortLink, ...p }] }) } }));
  return { W, f, c, post, devs: () => c.checklists[1].checkItems.length as number, nCom: () => W.log.filter((l: string) => /^POST .*actions\/comments/.test(l)).length as number };
};
const semCom = (vezes = 99) => { let n = 0; return (m: string, p: string) => m === 'POST' && /actions\/comments/.test(p) && n++ < vezes; };
const ret = { itens: ['i1'], quem: 'FULANO' }, dev = { itens: [], anexos: [], devolucoes: [{ id: 'i1', motivo: 'veio errada' }] };

describe('comentário recusado', () => {
  it.each([['vdf_salvarRetirada', ret], ['vdf_salvarRecebimento', dev]] as [string, object][])('%s: grava, tenta duas vezes e avisa', (fn, p) => {
    const a = abrir(); a.W.falhaFetch = semCom(); const r = a.post(fn, p); expect(r.ok).toBe(true); expect(r.r).toMatchObject({ ok: true, semComentario: expect.stringMatching(/\*\*(RETIRADA|PEÇAS)/) }); expect(a.nCom()).toBe(2); expect(a.W.comentarios).toEqual([]);
  });
  it('entrou na segunda tentativa: um comentário, sem aviso', () => {
    const a = abrir(); a.W.falhaFetch = semCom(1); const r = a.post('vdf_salvarRetirada', ret); expect(r.r.semComentario).toBeUndefined(); expect(a.W.comentarios).toHaveLength(1);
  });
  it('sem falha nada muda, e a falha de um envio não passa para o seguinte', () => {
    const a = abrir(); a.W.falhaFetch = semCom(); a.post('vdf_salvarRetirada', ret); a.W.falhaFetch = null; a.f.zero();
    const r = a.post('vdf_salvarRetirada', { ...ret, itens: ['i2'] }); expect(r.r).toMatchObject({ ok: true }); expect(r.r.semComentario).toBeUndefined();
  });
  it('fora do formulário (robô) não tenta de novo', () => {
    const a = abrir(); a.W.falhaFetch = semCom(); expect(() => a.f.vd_api_('/cards/' + a.c.id + '/actions/comments', { method: 'post', payload: { text: 'x' } }, 't')).toThrow(/429/); expect(a.nCom()).toBe(1);
  });
  it('recusa por permissão não insiste', () => {
    const a = abrir(); a.W.falhaFetch = semCom(); a.W.codigoFalha = 401;
    expect(a.post('vdf_salvarRetirada', ret).r.semComentario).toBeTruthy(); expect(a.nCom()).toBe(1);
  });
});

describe('mesma peça devolvida por duas pessoas', () => {
  it('a trava do card segura a segunda gravação', () => {
    const a = abrir(); a.W.cache['sg_lock_' + a.c.shortLink] = 'colega'; const real = Date.now; let t = real(); Date.now = () => (t += 5000);
    let r; try { r = a.post('vdf_salvarRecebimento', dev); } finally { Date.now = real; }
    expect(r.ok).toBe(false); expect(r.erro).toMatch(/Outra gravação neste card/); expect(a.devs()).toBe(0);
  });
  it('uma depois da outra: um registro só', () => {
    const a = abrir(); expect(a.post('vdf_salvarRecebimento', dev).r.devolucoes).toBe(1); a.f.zero(); expect(a.post('vdf_salvarRecebimento', dev).r.ok).toBe(false); expect(a.devs()).toBe(1);
  });
  it('a compra saiu do card no meio do envio: não fica segundo registro, e o aviso não manda repetir', () => {
    const a = abrir(); a.W.antes = (m: string, p: string) => { if (m === 'DELETE' && p.endsWith('/i1')) a.c.checklists[0].checkItems = a.c.checklists[0].checkItems.filter((i: any) => i.id !== 'i1'); };
    const r = a.post('vdf_salvarRecebimento', dev).r; expect(r.ok).toBe(false); expect(r.faltas[0]).toMatch(/^Já saiu do card, não repita: devolução de 5U0941005 FAROL DIREITO\. Outra pessoa/); expect(r.faltas[0]).not.toMatch(/envie de novo/); expect(a.devs()).toBe(0);
  });
});

it('as telas finais mostram o aviso', () => {
  const html = readFileSync(path.resolve(__dirname, '..', '..', 'powerup', 'formulario.html'), 'utf8');
  expect(html.match(/txtSemComentario\(\)/g)).toHaveLength(3); expect(html).toMatch(/setTimeout\(balaoSemComentario/);
});

it('falhas diferentes no mesmo envio: cada uma com a sua orientação', () => {
  const { f } = abrir(), t = f.rc_nadaGravado_(['local de X', 'devolução de Y (já saiu do card)', 'retirada de Z (confira no card antes de repetir)']);
  expect(t).toMatch(/não deu para confirmar: retirada de Z\. .*Não foi gravado: local de X\. Já saiu do card, não repita: devolução de Y\./); expect(f.rc_nadaGravado_(['local de X', 'devolução de Y (já saiu do card)'])).toMatch(/não aceitou: local de X\. .*envie de novo só isso\. Já saiu/);
});

describe('avaliação independente (QA)', () => {
  it.each([[true, 1], [false, 1]] as [boolean, number][])('resposta perdida e conferência fora do ar (gravou: %s): não comenta duas vezes, e diz que não sabe', (gravou, posts) => {
    const a = abrir(); let caiu = false; a.W.codigoFalha = 500;
    a.W.falhaFetch = (m: string, p: string, b: any) => { if (m === 'POST' && /comments/.test(p)) { caiu = true; if (gravou) a.W.comentarios.push(b.text); return true; } return caiu && m === 'GET' && /\/actions$/.test(p); };
    expect(a.post('vdf_salvarRetirada', ret).r).toMatchObject({ ok: true, comentarioIncerto: true, semComentario: expect.stringContaining('RETIRADA') }); expect(a.nCom()).toBe(posts); expect(a.W.comentarios).toHaveLength(gravou ? 1 : 0);
  });
  it('recusa clara não vira dúvida', () => { const a = abrir(); a.W.falhaFetch = semCom(); expect(a.post('vdf_salvarRetirada', ret).r.comentarioIncerto).toBeUndefined(); });
  it('tela velha: o colega já devolveu', () => {
    const a = abrir(); a.post('vdf_salvarRecebimento', dev); a.f.zero(); const n = a.W.comentarios.length;
    const r = a.post('vdf_salvarRecebimento', dev).r; expect(r.ok).toBe(false); expect(r.faltas[0]).toMatch(/Já saiu do card, não repita: devolução de 1 peça/); expect(a.W.comentarios).toHaveLength(n);
    a.f.zero(); expect(a.post('vdf_salvarRecebimento', { ...dev, locais: [{ id: 'i2', local: 'B2' }] }).r).toMatchObject({ ok: true, locais: 1, devolucoes: 0, naoGravou: ['devolução de 1 peça(s) (já saiu do card)'] });
    expect(a.W.comentarios.at(-1)).toMatch(/Já tinha saído do card/); expect(a.devs()).toBe(1);
  });
  it('chegada de peça que saiu na hora: não manda enviar de novo', () => {
    const a = abrir(); a.c.checklists[0].checkItems[0].state = 'incomplete'; a.W.antes = (m: string, p: string) => { if (m === 'PUT' && p.endsWith('/i1')) a.c.checklists[0].checkItems.splice(0, 1); };
    const r = a.post('vdf_salvarRecebimento', { itens: [{ id: 'i1' }], anexos: [] }).r; expect(r.ok).toBe(false); expect(r.faltas[0]).toMatch(/^Já saiu do card, não repita: chegada de 5U0941005/);
  });
});
