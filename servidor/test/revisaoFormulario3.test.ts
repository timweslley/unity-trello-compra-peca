import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// 23/12/2026 — revisão do formulário, 3º grupo: arquivo que não entrou no card no recebimento, na NF de devolução e no fornecimento.
// Antes a falha só ia para o log e a tela dizia "registrado". Dados inventados.
const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };
const NOME = 'ABC1D23 GOL BRANCO PORTO';
const DESC = '**MODELO:** GOL 1.0\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ABC1D23\n**COR:** BRANCO\n**SEGURADORA:** PORTO\n\n**PEÇAS:**\n1. 5U0941005 | FAROL DIREITO | GENUÍNO';
const ck = (id: string, name: string, item: string, state = 'incomplete') => ({ id, name, checkItems: [{ id: 'i' + id, name: item, state }] });
const FILES = { a1: 'nota.pdf', a2: 'foto.jpg' };
const abrir = (files: object = FILES) => {
  const { W, f } = mk({ files });
  const c = W.novoCard(NOME, DESC, 'FALTA CHEGAR', { checklists: [ck('p', 'PAGAS', '5U0941005 FAROL DIREITO - IMPERIAL - R$ 900,00'), ck('f', 'FORNECIMENTO', 'BB22222 GRADE'), ck('d', 'DEVOLUÇÕES', '↩️ CC33333 LANTERNA - IMPERIAL · aguardando NF')] });
  W.user('comprasunity');
  return { W, f, c, txt: () => W.comentarios.join('\n') as string, item: (id: string) => c.checklists.flatMap((k: any) => k.checkItems).find((i: any) => i.id === id) };
};
const falhaPost = (nome?: string) => (m: string, p: string, b: any) => m === 'POST' && /attachments/.test(p) && (!nome || b.file?.nome === nome);
const AVISO = (n: string) => new RegExp('⚠️ Arquivo que não entrou no card \\(falha ao anexar\\): ' + n);

describe('recebimento', () => {
  const anexos = [{ fileId: 'a1', nome: 'nota.pdf', ids: ['ip'] }, { fileId: 'a2', nome: 'foto.jpg', ids: ['ip'] }];
  it('um arquivo falha: a peça é recebida, o outro entra, e a tela e o card dizem qual faltou', () => {
    const { W, f, c, txt, item } = abrir(); W.falhaFetch = falhaPost('foto.jpg');
    expect(f.vdf_salvarRecebimento('t', { shortLink: c.shortLink, itens: [{ id: 'ip' }], anexos })).toMatchObject({ ok: true, n: 1, anexos: 1, falhasAnexo: ['foto.jpg'] });
    expect(item('ip').state).toBe('complete'); expect(txt()).toMatch(/📎 1 anexo\(s\)/); expect(txt()).toMatch(AVISO('foto\\.jpg'));
  });
  it('só arquivo e nenhum entrou: recusa sem comentar; enviando de novo entra', () => {
    const { W, f, c } = abrir(); W.falhaFetch = falhaPost();
    const p = { shortLink: c.shortLink, itens: [], anexos }, r = f.vdf_salvarRecebimento('t', p);
    expect(r.ok).toBe(false); expect(r.faltas[0]).toMatch(/Nada foi gravado: .*nota\.pdf; foto\.jpg/); expect(W.comentarios).toEqual([]); expect(W.eventos).toEqual([]);
    W.falhaFetch = null; expect(f.vdf_salvarRecebimento('t', p)).toMatchObject({ ok: true, anexos: 2, falhasAnexo: [] });
  });
  it('arquivo temporário que sumiu também é avisado', () => {
    const { f, c, txt } = abrir({}); expect(f.vdf_salvarRecebimento('t', { shortLink: c.shortLink, itens: [{ id: 'ip' }], anexos }).falhasAnexo).toEqual(['nota.pdf', 'foto.jpg']); expect(txt()).toMatch(AVISO('nota\\.pdf · foto\\.jpg'));
  });
  it('tudo entrou: sem aviso', () => {
    const { f, c, txt } = abrir(); expect(f.vdf_salvarRecebimento('t', { shortLink: c.shortLink, itens: [{ id: 'ip' }], anexos })).toMatchObject({ ok: true, anexos: 2, falhasAnexo: [] }); expect(txt()).not.toMatch(/não entrou/);
  });
});

describe('NF de devolução', () => {
  const p = (c: any, x: object = {}) => ({ shortLink: c.shortLink, itens: [{ id: 'id', data: '2026-12-22', nf: '123', fileIds: ['a1'], nomes: ['nota.pdf'], ...x }] });
  it('a nota não entrou: o comentário não diz "anexada" e a tela avisa', () => {
    const { W, f, c, txt, item } = abrir(); W.falhaFetch = falhaPost();
    expect(f.vdf_salvarDevolucao('t', p(c))).toMatchObject({ ok: true, n: 1, anexos: 0, falhasAnexo: ['nota.pdf'] });
    expect(item('id').state).toBe('complete'); expect(txt()).toMatch(/NF 123 \(o arquivo não entrou\)/); expect(txt()).not.toMatch(/anexada/); expect(txt()).toMatch(AVISO('nota\\.pdf'));
  });
  it('tela antiga (sem os nomes): avisa pelo nome do arquivo', () => {
    const { W, f, c } = abrir(); W.falhaFetch = falhaPost(); expect(f.vdf_salvarDevolucao('t', p(c, { nomes: undefined })).falhasAnexo).toEqual(['nota.pdf']);
  });
  it('entrou, e sem arquivo', () => {
    const a = abrir(); expect(a.f.vdf_salvarDevolucao('t', p(a.c))).toMatchObject({ ok: true, anexos: 1, falhasAnexo: [] }); expect(a.txt()).toMatch(/NF 123 anexada/);
    const b = abrir(); expect(b.f.vdf_salvarDevolucao('t', p(b.c, { fileIds: [] }))).toMatchObject({ ok: true, falhasAnexo: [] }); expect(b.txt()).toMatch(/\(sem anexo\)/);
  });
});

describe('fornecimento / previsão', () => {
  const p = (c: any, itens: object[] = [{ id: 'if', fornecedor: 'IMPERIAL' }]) => ({ shortLink: c.shortLink, origem: 'formulário', itens, fileIds: ['a1'], nomes: ['nota.pdf'] });
  it('a peça é gravada e o arquivo que falhou é avisado', () => {
    const { W, f, c, txt, item } = abrir(); W.falhaFetch = falhaPost();
    expect(f.vdf_atualizarFornecimento('t', p(c))).toMatchObject({ ok: true, n: 1, falhasAnexo: ['nota.pdf'] }); expect(item('if').name).toMatch(/IMPERIAL/); expect(txt()).toMatch(AVISO('nota\\.pdf'));
  });
  it('só o arquivo e ele falhou: recusa sem comentar', () => {
    const { W, f, c } = abrir(); W.falhaFetch = falhaPost(); const r = f.vdf_atualizarFornecimento('t', p(c, []));
    expect(r.ok).toBe(false); expect(r.faltas[0]).toMatch(/Nada foi gravado/); expect(W.comentarios).toEqual([]);
  });
  it('entrou: sem aviso', () => {
    const { f, c, txt } = abrir(); expect(f.vdf_atualizarFornecimento('t', p(c))).toMatchObject({ ok: true, falhasAnexo: [] }); expect(txt()).not.toMatch(/não entrou/);
  });
});

it('arquivo que entrou não é acusado quando a limpeza do temporário falha', () => {
  const { W, f, c } = abrir(); W.falhaLixo = true;
  expect(f.vdf_salvarRecebimento('t', { shortLink: c.shortLink, itens: [{ id: 'ip' }], anexos: [{ fileId: 'a1', nome: 'nota.pdf', ids: ['ip'] }] })).toMatchObject({ ok: true, anexos: 1, falhasAnexo: [] }); expect(W.lixo).toBe(1);
});

describe('a resposta do Trello se perdeu', () => {
  const p = { r: (c: any) => ['vdf_salvarRecebimento', { shortLink: c.shortLink, itens: [], anexos: [{ fileId: 'a1', nome: 'nota.pdf', ids: ['ip'] }] }],
    d: (c: any) => ['vdf_salvarDevolucao', { shortLink: c.shortLink, itens: [{ id: 'id', data: '2026-12-22', nf: '123', fileIds: ['a1'], nomes: ['nota.pdf'] }] }],
    f: (c: any) => ['vdf_atualizarFornecimento', { shortLink: c.shortLink, itens: [], fileIds: ['a1'], nomes: ['nota.pdf'] }] };
  it.each(['r', 'd', 'f'] as const)('o arquivo entrou: não é acusado (%s)', (k) => {
    const { W, f, c } = abrir(); let n = 0;
    W.falhaFetch = (m: string, path: string, b: any) => { if (m !== 'POST' || !/attachments/.test(path)) return false; n++; c.attachments = (c.attachments || []).concat({ id: 'perdido', name: b.name, date: new Date().toISOString(), isUpload: true }); return true; };
    const [fn, arg] = p[k](c) as [string, object]; expect(f[fn]('t', arg)).toMatchObject({ ok: true, falhasAnexo: [] }); expect(n).toBe(1); expect(c.attachments).toHaveLength(1);
  });
  it('anexo antigo com o mesmo nome não conta como o de agora', () => {
    const { W, f, c } = abrir(); c.attachments = [{ id: 'velho', name: '🚚 FO — nota.pdf', date: '2026-12-01T12:00:00.000Z', isUpload: true }]; W.falhaFetch = falhaPost();
    expect(f.vdf_atualizarFornecimento('t', p.f(c)[1]).ok).toBe(false);
  });
});

it('posição vazia não vira arquivo; sem o nome enviado, vale o do próprio arquivo', () => {
  const a = abrir(); expect(a.f.vdf_atualizarFornecimento('t', { shortLink: a.c.shortLink, itens: [], fileIds: [null] })).toMatchObject({ ok: true, nada: true });
  const b = abrir(); expect(b.f.vdf_salvarDevolucao('t', { shortLink: b.c.shortLink, itens: [{ id: 'id', data: '2026-12-22', nf: '1', fileIds: ['', null] }] }).falhasAnexo).toEqual([]); expect(b.txt()).toMatch(/\(sem anexo\)/);
  const d = abrir(); d.W.falhaFetch = falhaPost(); expect(d.f.vdf_atualizarFornecimento('t', { shortLink: d.c.shortLink, itens: [], fileIds: ['a1', 'a2'], nomes: [{}] }).falhasAnexo).toEqual(['nota.pdf', 'foto.jpg']);
});

it('a tela manda os nomes, mostra o aviso nas três telas e não leva o arquivo para outro card', () => {
  const html = readFileSync(path.resolve(__dirname, '..', '..', 'powerup', 'formulario.html'), 'utf8');
  for (const fn of ['vdf_salvarRecebimento', 'vdf_salvarDevolucao', 'vdf_atualizarFornecimento']) { const i = html.indexOf("chamar('" + fn + "', TOKEN"); expect(html.slice(i, html.indexOf('.catch(', i)), fn).toMatch(/txtFalhas\(r\)/); }
  expect(html).toMatch(/fileIds: FORN_ARQS, nomes: FORN_NOMES/); expect(html).toMatch(/if \(FORN_DE !== sl\) \{ FORN_ARQS = \[\]; FORN_NOMES = \[\];/);
});
