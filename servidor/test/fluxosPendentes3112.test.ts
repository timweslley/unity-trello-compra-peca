import * as fsTela from 'node:fs';
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

// 31/12/2026 — três fluxos que ficaram sem teste de ponta a ponta na revisão: (1) compra de pneu, (2) reposição depois de
// devolução ao fornecedor, (3) orçamento complementar. Cada teste percorre o fluxo pelo caminho oficial (vdf_*) no simulador
// e confere coluna, checklists, comentários e o que a tela recebe (vdf_carregarCard). Dados inventados (placas ZZT9…).
// 31/12/2026 (2ª rodada): os defeitos que estes testes acharam foram corrigidos — cada teste abaixo marcado "CORRIGIDO 31/12"
// confere o comportamento novo (o que era "DEFEITO:"/"DÚVIDA:" na 1ª rodada).
const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };

// robô "ligado" para as varreduras (como em pneuConfirmaRobo.test.ts); RC_NF.CADA_MIN=1 faz a varredura de 10 min rodar em qualquer minuto
const ROBO = `vd_modo_=function(){return 'ATIVO'};vd_ligado_=function(){return true};vd_legado_=function(){return false};vd_avisoDuplicado_=function(){};ax_batizarLido_=function(){};
  cf_unidadeDoCard_=function(){return 'RONDON'};vd_faltaOrdem_=function(){return ''};RC_NF.CADA_MIN=1;
  vd_lerAnexoTrello_=function(){return {orcamento:'SOMA',placas:[__W.placaOrc],orc:__W.orc}};`;
const FALTA = 'FALTA DADOS PARA COTAR', FIM = 'ENCERRADO COMPRAS/FORNEC.';
const HOJE = new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10);   // hoje em São Paulo, como o simulador formata

type X = { W: any; f: any; c: any };
const ok = (r: any) => { expect(r.ok, JSON.stringify(r)).toBe(true); return r; };
const tela = (x: X) => x.f.vdf_carregarCard('t', x.c.shortLink);
const completa = (x: X): string => x.W.trava.find((r: any) => r[0] === x.c.id)[4];
const linhasPecas = (x: X) => completa(x).split('\n').filter((l) => /^\d+\. /.test(l));
const lista = (x: X): string => x.W.lista(x.c);
const itens = (x: X, nome: string): string[] => (x.c.checklists.find((k: any) => k.name === nome) || { checkItems: [] }).checkItems.map((i: any) => (i.state === 'complete' ? '✔ ' : '☐ ') + i.name);
const checklists = (x: X): string[] => x.c.checklists.map((k: any) => k.name);
// comentários novos de um passo (o simulador guarda o texto de cada comentário, na ordem)
const novos = (x: X, fn: () => any) => { const n = x.W.comentarios.length, r = fn(); return { r, txt: x.W.comentarios.slice(n).join('\n---\n') as string }; };
const como = (x: X, u: string) => x.W.user(u);
const ordemAutorizada = (c: any) => c.labels.push({ id: 'o', name: 'ORDEM AUTORIZADA' });   // o simulador não grava etiqueta (ver relatório): posta direto no card
const pedido = (placa: string, tipo: string, seg: string, pecas: object[], mais: object = {}) => ({ dados: { modelo: 'GOL', ano: '2020/2021', chassi: '9BWAG45U5LT001234', placa, ordem: '9999' },
  novo: { tipo, carro: 'GOL', cor: 'BRANCO', seguradora: seg }, pecas, obs: '', fileIds: [], ...(tipo === 'SEGURADORA' ? { orcamento: { origem: 'SOMA', fo: [] } } : {}), ...mais });
const cotar = (x: X, cots: object[], mais: object = {}) => x.f.vdf_salvarCotacao('t', { shortLink: x.c.shortLink, cotacoes: cots, nt: [], obs: [], semCot: [], remover: [], parcial: false, ...mais });
const autorizar = (x: X, o: object) => x.f.vdf_autorizar('t', { shortLink: x.c.shortLink, escolhas: [], ...o });
const comprar = (x: X, l: object[], mais: object = {}) => x.f.vdf_salvarCompra('t', { shortLink: x.c.shortLink, compras: l.map((y) => ({ dias: 3, ...y })), parcial: false, cnpjOk: true, ...mais });
const receber = (x: X, o: { ids?: string[]; anexos?: object[]; devolucoes?: object[] } = {}) => x.f.vdf_salvarRecebimento('t', { shortLink: x.c.shortLink,
  itens: (o.ids || tela(x).recebiveis.filter((i: any) => !i.ok).map((i: any) => i.id)).map((id: string) => ({ id })), anexos: o.anexos || [], geral: '', locais: [], retiradas: [], devolucoes: o.devolucoes || [] });
const retirar = (x: X) => x.f.vdf_salvarRetirada('t', { shortLink: x.c.shortLink, itens: tela(x).recebiveis.map((i: any) => i.id), quem: 'FULANO' });
const idsPagas = (x: X): string[] => tela(x).recebiveis.filter((i: any) => /^PAGAS/.test(i.lista)).map((i: any) => i.id);
const nota = (x: X, fileId: string, ids = idsPagas(x)) => receber(x, { ids: [], anexos: [{ fileId, nome: fileId + '.pdf', ids }] });

// ───────────────────────────────────────────── 1. COMPRA DE PNEU ─────────────────────────────────────────────
// Especificação: "Marca do pneu obrigatória em pedido de seguradora (02/12/2026 …): em pedido de seguradora o pneu precisa da
// marca; só a categoria (IMPORTADO / 1ª LINHA) vira a falta 'falta a marca do pneu' e o card fica em FALTA DADOS. 'Marca'
// genérica (IMPORT, IMP, NACIONAL, QUALQUER, SEM MARCA…) não conta. A regra antiga (categoria ou marca) continua só no
// particular (pedido PARTICULAR ou peça 👤 particular) e no retorno. Fica de fora: pneu 🚫 não comprar e pneu já comprado."
describe('1. compra de pneu, do pedido à retirada', () => {
  const PNEU = 'PNEU 185/65R15', pneu = (o: object) => ({ pneu: true, medida: '185/65R15', categoria: '', marca: '', qtd: '2', ...o });
  const cardNovo = (placa: string, tipo: string, seg: string, p: object[], mais: object = {}) => {
    const { W, f } = mk({ files: { n1: 'nota pneus.pdf' }, patch: ROBO }); W.anexosOk = true; W.user('jeziel');
    const r = f.vdf_salvar('t', pedido(placa, tipo, seg, p, mais)), c: any = Object.values(W.cards)[0];
    return { W, f, c, r } as X & { r: any };
  };
  const reenviar = (x: X, muda: object) => { const k = tela(x); return x.f.vdf_salvar('t', pedido(k.dados.placa, k.tipo, k.titulo.seguradora, k.pecas.map((p: any) => (p.pneu ? { ...p, ...muda } : p)), { shortLink: x.c.shortLink, basePecas: k.basePecas })); };
  const ctxRobo = (x: X) => { const ctx = x.f.vd_contexto_(); ctx.modoAtivo = true; ctx.prazo = Date.now() + 6e4; return ctx; };
  // card como o ciclo do robô lê: sem checklists (o simulador devolve sempre; aqui sai, para exercitar a leitura do PAGAS sob demanda)
  const doTrello = (x: X) => { const o = { ...x.f.vd_api_('/cards/' + x.c.id, { query: { fields: 'name,desc,idList,labels,shortUrl' } }) }; delete o.checklists; return o; };

  it('seguradora: sem a marca fica em FALTA DADOS; com a marca segue cotação → autorização → compra → recebimento → retirada → ENTREGUES', () => {
    // pedido: Enviar com só a categoria é recusado e nada é criado
    const rec = cardNovo('ZZT9A11', 'SEGURADORA', 'HDI', [pneu({ categoria: 'IMPORTADO' })]);
    expect(rec.r.ok).toBe(false); expect(rec.r.faltas.join()).toMatch(/item 1 \(PNEU 185\/65R15\): falta a marca do pneu — pedido de seguradora precisa da marca \(ex\.: PIRELLI\); só IMPORTADO não basta/); expect(rec.c).toBeUndefined();
    // Salvar parcial grava e o card nasce em FALTA DADOS, com o aviso do que falta
    const x = cardNovo('ZZT9A11', 'SEGURADORA', 'HDI', [pneu({ categoria: 'IMPORTADO' })], { parcial: true });
    expect(x.r).toMatchObject({ ok: true, novo: true, acao: 'vai para FALTA DADOS' }); expect(x.r.faltasCard.join()).toMatch(/falta a marca do pneu/);
    expect(x.c.name).toBe('ZZT9A11 GOL BRANCO HDI'); expect(lista(x)).toBe(FALTA); expect(linhasPecas(x)).toEqual(['1. PNEU | 185/65R15 | IMPORTADO | QTD 2']);
    expect(x.W.comentarios.join('\n')).toMatch(/⚠️ \*\*FALTA DADOS\*\*[\s\S]*falta a marca do pneu/);
    let k = tela(x); expect(k).toMatchObject({ lista: FALTA, tipo: 'SEGURADORA', posCotacao: false }); expect(k.pecas).toHaveLength(1);
    expect(k.pecas[0]).toMatchObject({ pneu: true, chave: PNEU, medida: '185/65R15', categoria: 'IMPORTADO', marca: '', qtd: '2' });
    // "IMPORTADO", "1ª LINHA", "IMPORT" e "SEM MARCA" não bastam: recusa e o card não sai de FALTA DADOS
    for (const m of [{ categoria: 'IMPORTADO', marca: '' }, { categoria: '1ª LINHA', marca: '' }, { categoria: '', marca: 'IMPORT' }, { categoria: '', marca: 'SEM MARCA' }]) {
      const r = reenviar(x, m); expect(r.ok, JSON.stringify(m)).toBe(false); expect(r.faltas.join()).toMatch(/falta a marca do pneu/); expect(lista(x)).toBe(FALTA);
    }
    // cotação com o card em FALTA DADOS: o parcial grava e o card fica; o Enviar é recusado
    ordemAutorizada(x.c); como(x, 'comprasunity');
    const ZETA = { chave: PNEU, fornecedor: 'PNEUS ZETA', tipo: '', marca: 'PIRELLI', valor: '350,00', dias: '2' }, OMEGA = { ...ZETA, fornecedor: 'BORRACHARIA OMEGA', valor: '390,00', dias: '1' };
    expect(cotar(x, [ZETA], { parcial: true })).toMatchObject({ ok: true, parcial: true, lista: FALTA });
    const cf = cotar(x, [OMEGA]); expect(cf.ok).toBe(false); expect(cf.faltas.join()).toMatch(/O card está em FALTA DADOS/); expect(lista(x)).toBe(FALTA);
    // o consultor escreve a marca: o card vai sozinho para EM COTAÇÃO
    como(x, 'jeziel');
    expect(ok(reenviar(x, { categoria: '', marca: 'PIRELLI' })).acao).toBe('volta para EM COTAÇÃO'); expect(lista(x)).toBe('EM COTAÇÃO'); expect(linhasPecas(x)).toEqual(['1. PNEU | 185/65R15 | PIRELLI | QTD 2']);
    expect(tela(x).pecas[0]).toMatchObject({ marca: 'PIRELLI', categoria: '', nome: 'PNEU 185/65R15 PIRELLI' });
    // cotação → PENDENTE AUTORIZAR
    como(x, 'comprasunity');
    let p = novos(x, () => ok(cotar(x, [OMEGA]))); expect(p.r.lista).toBe('PENDENTE AUTORIZAR'); expect(lista(x)).toBe('PENDENTE AUTORIZAR'); expect(p.txt).toMatch(/💰 \*\*COTAÇÃO\*\*.*→ \*\*PENDENTE AUTORIZAR\*\*/);
    expect(tela(x).cotacoes.cotacoes.map((q: any) => [q.chave, q.fornecedor, q.valor, q.dias])).toEqual([[PNEU, 'PNEUS ZETA', 350, 2], [PNEU, 'BORRACHARIA OMEGA', 390, 1]]);
    // autorização (diretoria) → AUTORIZADO COMPRA; o total conta os 2 pneus
    expect(autorizar(x, { escolhas: [{ chave: PNEU, fornecedor: 'PNEUS ZETA', valor: 350 }] }).ok).toBe(false);   // comprador não autoriza peça de seguradora
    como(x, 'timweslley');
    p = novos(x, () => ok(autorizar(x, { escolhas: [{ chave: PNEU, fornecedor: 'PNEUS ZETA', valor: 350 }] })));
    expect(p.r).toMatchObject({ n: 1, total: 700, lista: 'AUTORIZADO COMPRA' }); expect(p.txt).toMatch(/✅ \*\*AUTORIZADO\*\* · 1 peça\(s\) · R\$ 700,00 → \*\*AUTORIZADO COMPRA\*\*/);
    expect(tela(x).autorizadas).toMatchObject([{ chave: PNEU, fornecedor: 'PNEUS ZETA', valor: 350 }]); expect(checklists(x)).toEqual([]);
    // compra → FALTA CHEGAR, item no PAGAS com a marca e a previsão
    como(x, 'comprasunity');
    p = novos(x, () => ok(comprar(x, [{ chave: PNEU, fornecedor: 'PNEUS ZETA', valor: 350, dias: 2 }])));
    expect(p.r).toMatchObject({ pagas: 1, pendentes: 0, foraAut: [], lista: 'FALTA CHEGAR' }); expect(p.txt).toMatch(/🛒 \*\*COMPRA\*\* · 1 item\(ns\) → \*\*FALTA CHEGAR\*\*/);
    expect(itens(x, 'PAGAS')).toEqual(['☐ PNEU 185/65R15 PIRELLI - PNEUS ZETA - R$ 350,00']);
    k = tela(x); expect(k.lista).toBe('FALTA CHEGAR'); expect(k.pecas[0].travada).toBe('COMPRADA'); expect(k.totais.seg).toMatchObject({ aut: 700, comp: 700, nAut: 1, nComp: 1 });
    expect(k.recebiveis).toHaveLength(1); expect(k.recebiveis[0]).toMatchObject({ lista: 'PAGAS', ok: false }); expect(k.recebiveis[0].dueIso).toMatch(/^\d{4}-\d\d-\d\d$/);
    // recebimento sem nota → ENCERRADO, e o comentário diz o que segura o card
    p = novos(x, () => ok(receber(x))); expect(p.r).toMatchObject({ n: 1, faltam: 0, lista: FIM });
    expect(p.txt).toMatch(/📦 \*\*RECEBIMENTO\*\* → \*\*ENCERRADO COMPRAS\/FORNEC\.\*\*[\s\S]*✔ PNEU 185\/65R15 PIRELLI[\s\S]*Tudo recebido[\s\S]*nota fiscal de 1 compra\(s\) da oficina/);
    expect(itens(x, 'PAGAS')).toEqual(['✔ PNEU 185/65R15 PIRELLI - PNEUS ZETA - R$ 350,00']);
    // retirada: fica registrada no item e na tela; sem a nota o card continua em ENCERRADO
    p = novos(x, () => ok(retirar(x))); expect(p.r).toMatchObject({ n: 1, faltam: 0, lista: FIM }); expect(p.txt).toMatch(/✋ \*\*RETIRADA\*\* · por \*\*FULANO\*\*[\s\S]*Todas as peças retiradas/);
    expect(itens(x, 'PAGAS')[0]).toMatch(/^✔ PNEU 185\/65R15 PIRELLI - PNEUS ZETA - R\$ 350,00 · ✋ FULANO \d\d\/\d\d$/); expect(tela(x).recebiveis[0].retirada).toMatch(/^FULANO /);
    // nota da compra → ENTREGUES
    p = novos(x, () => ok(nota(x, 'n1'))); expect(p.r).toMatchObject({ anexos: 1, lista: 'ENTREGUES' }); expect(lista(x)).toBe('ENTREGUES'); expect(p.txt).toMatch(/↪️ Card → \*\*ENTREGUES\*\* \(tudo recebido · 1 compra\(s\) da oficina com nota no card\)/);
    expect(x.c.attachments.map((a: any) => a.name).join()).toMatch(/NF · ZZT9A11 · PNEUS ZETA/);
    // fim: uma compra só, nada duplicado, vitrine com a compra, a retirada e nenhuma pendência
    expect(checklists(x)).toEqual(['PAGAS']); expect(itens(x, 'PAGAS')).toHaveLength(1);
    expect(x.c.desc).toMatch(/\*\*PNEU 185\/65R15 PIRELLI\*\* · QTD 2\n\s+- 🛒 PNEUS ZETA · R\$ 350,00 · previsão \d\d\/\d\d ✔ · ✋ FULANO/); expect(x.c.desc).not.toMatch(/aguardando cotação/);
    expect(x.W.eventos.map((e: any) => e[0]).filter((t: string) => t !== 'COLUNA')).toEqual(['PEDIDO', 'COTAÇÃO', 'PEDIDO EDITADO', 'COTAÇÃO', 'AUTORIZAÇÃO', 'COMPRA', 'RECEBIMENTO', 'RETIRADA', 'RECEBIMENTO']);
  });

  it.each([
    ['PARTICULAR', 'COTAÇÃO FINALIZADA', 'jeziel'],      // particular: o consultor que lançou autoriza
    ['RETORNO', 'PENDENTE AUTORIZAR', 'timweslley'],     // retorno: a oficina paga, a diretoria autoriza
  ])('%s: categoria OU marca basta, e o pneu vai até ENTREGUES', (tipo, depoisDeCotar, quemAutoriza) => {
    // sem nada: a regra antiga ("categoria ou marca"), não a da marca
    const nada = cardNovo('ZZT9A12', tipo, '', [pneu({})]); expect(nada.r.ok).toBe(false); expect(nada.r.faltas.join()).toMatch(/falta categoria \(IMPORTADO \/ 1ª LINHA\) ou marca/); expect(nada.r.faltas.join()).not.toMatch(/falta a marca do pneu/);
    // só a marca (mesmo genérica) também passa
    for (const m of [{ marca: 'PIRELLI' }, { marca: 'SEM MARCA' }, { categoria: 'IMPORTADO' }]) { const y = cardNovo('ZZT9A12', tipo, '', [pneu(m)]); expect(y.r.ok, JSON.stringify(m)).toBe(true); expect(lista(y)).toBe('EM COTAÇÃO'); }
    // só a categoria: card novo direto em EM COTAÇÃO e segue até o fim
    const x = cardNovo('ZZT9A12', tipo, '', [pneu({ categoria: '1ª LINHA', qtd: '1' })]);
    expect(x.r.ok, JSON.stringify(x.r)).toBe(true); expect(x.c.name).toBe('ZZT9A12 GOL BRANCO ' + tipo); expect(lista(x)).toBe('EM COTAÇÃO'); expect(linhasPecas(x)).toEqual(['1. PNEU | 185/65R15 | 1ª LINHA']);
    ordemAutorizada(x.c); como(x, 'comprasunity');
    expect(ok(cotar(x, [{ chave: PNEU, fornecedor: 'PNEUS ZETA', tipo: '', marca: 'XBRI', valor: '350,00', dias: '2' }])).lista).toBe(depoisDeCotar);
    como(x, quemAutoriza); expect(ok(autorizar(x, { escolhas: [{ chave: PNEU, fornecedor: 'PNEUS ZETA', valor: 350 }] }))).toMatchObject({ n: 1, total: 350, lista: 'AUTORIZADO COMPRA' });
    como(x, 'comprasunity'); expect(ok(comprar(x, [{ chave: PNEU, fornecedor: 'PNEUS ZETA', valor: 350, dias: 2 }])).lista).toBe('FALTA CHEGAR');
    expect(itens(x, 'PAGAS')).toEqual(['☐ PNEU 185/65R15 1ª LINHA - PNEUS ZETA - R$ 350,00']);
    expect(ok(receber(x)).lista).toBe(FIM); expect(ok(retirar(x)).lista).toBe(FIM); expect(ok(nota(x, 'n1')).lista).toBe('ENTREGUES');
    expect(itens(x, 'PAGAS')[0]).toMatch(/^✔ PNEU 185\/65R15 1ª LINHA - PNEUS ZETA - R\$ 350,00 · ✋ FULANO/); expect(x.W.comentarios.join('\n')).not.toMatch(/FALTA DADOS|falta a marca/);
  });

  it('card de seguradora: pneu 👤 particular e pneu 🚫 não comprar ficam de fora da regra da marca', () => {
    const farol = { codigo: '5U0941005', descricao: 'FAROL DIREITO', tipos: ['ORIGINAL'], qtd: '1' };
    const a = cardNovo('ZZT9A13', 'SEGURADORA', 'HDI', [pneu({ categoria: 'IMPORTADO', particular: true, partPor: 'jeziel' }), farol]); expect(a.r.ok, JSON.stringify(a.r)).toBe(true); expect(lista(a)).toBe('EM COTAÇÃO');
    expect(linhasPecas(a).join('\n')).toMatch(/^\d\. PNEU \| 185\/65R15 \| IMPORTADO \| QTD 2 \| PARTICULAR @jeziel/m);
    const b = cardNovo('ZZT9A14', 'SEGURADORA', 'HDI', [pneu({ categoria: 'IMPORTADO', naoComprar: true, naoMotivo: 'cliente tem o pneu' }), farol]); expect(b.r.ok, JSON.stringify(b.r)).toBe(true); expect(lista(b)).toBe('EM COTAÇÃO');
  });

  it('CORRIGIDO 31/12: categoria e marca enviadas juntas (API) — fica a marca; marca genérica não derruba a categoria', () => {
    // A tela manda uma ou outra. Quem chamava a API com as duas (Rotina, integração) perdia a marca sem aviso.
    const x = cardNovo('ZZT9A15', 'SEGURADORA', 'HDI', [pneu({ categoria: 'IMPORTADO', marca: 'PIRELLI' })]);
    ok(x.r); expect(lista(x)).toBe('EM COTAÇÃO'); expect(linhasPecas(x)).toEqual(['1. PNEU | 185/65R15 | PIRELLI | QTD 2']);
    expect(tela(x).pecas[0]).toMatchObject({ marca: 'PIRELLI', categoria: '' });
    // "marca" que não é marca (IMPORT, QUALQUER…) não vale mais que a categoria: continua faltando a marca
    const y = cardNovo('ZZT9A18', 'SEGURADORA', 'HDI', [pneu({ categoria: 'IMPORTADO', marca: 'QUALQUER' })]);
    expect(y.r.ok).toBe(false); expect(y.r.faltas.join()).toMatch(/falta a marca do pneu.*só IMPORTADO não basta/);
    // particular: a marca escrita também fica
    const z = cardNovo('ZZT9A19', 'PARTICULAR', '', [pneu({ categoria: '1ª LINHA', marca: 'GOODYEAR' })]);
    ok(z.r); expect(linhasPecas(z).join()).toMatch(/PNEU \| 185\/65R15 \| GOODYEAR/);
  });

  // ── pneu já comprado ──
  const CAB = '**MODELO:** GOL\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ZZT9A16\n**ORDEM:** 9999\n**COR:** BRANCO\n**SEGURADORA:** HDI\n\n**PEÇAS:**\n1. PNEU | 185/65R15 | IMPORTADO | QTD 2\n2. 5U0941005 | FAROL DIREITO | ORIGINAL\n\n_Orçamento importado (CILIA)_';
  const COT = '\n\n===== COTAÇÃO =====\n\n**COTAÇÃO 20/11/2026 - X**\n**PNEUS ZETA**\nPNEU 185/65R15 - IMPORTADO - R$ 300,00 - 2 dias úteis\n**IMPERIAL**\n5U0941005 FAROL DIREITO - ORIGINAL - R$ 400,00 - 3 dias úteis\n\n**AUTORIZAÇÃO 21/11/2026 09:00 - X**\nAUTORIZADO: PNEUS ZETA - PNEU 185/65R15 - R$ 300,00\nAUTORIZADO: IMPERIAL - 5U0941005 FAROL DIREITO - R$ 400,00';
  const PAGO = { id: 'p', name: 'PAGAS', checkItems: [{ id: 'i1', name: 'PNEU 185/65R15 IMPORTADO - PNEUS ZETA - R$ 300,00', state: 'complete' }] };
  // card anterior à regra de 02/12: pneu comprado só com a categoria, farol autorizado ainda sem compra → AUTORIZADO COMPRA
  const comprado = (o: { legado?: boolean } = {}) => {
    const { W, f } = mk({ patch: ROBO }), c = W.novoCard('ZZT9A16 GOL BRANCO HDI', CAB + COT + (o.legado ? '\nCOMPRADO: PNEUS ZETA - PNEU 185/65R15 IMPORTADO - R$ 300,00 - 03/12' : ''), 'AUTORIZADO COMPRA', { checklists: o.legado ? [] : [JSON.parse(JSON.stringify(PAGO))] });
    W.props['VDF_AUT_ENV_' + c.id] = '21/11/2026 09:00'; return { W, f, c } as X;
  };
  it('pneu comprado do jeito antigo (linha COMPRADO: na descrição) não muda: a varredura não mexe no card', () => {
    const x = comprado({ legado: true }); expect(x.f.vd_pneusSemMarca_(doTrello(x))).toEqual([]);
    expect(x.f.vd_pneuSemMarcaVarrer_([doTrello(x)], ctxRobo(x), [])).toBe(0); expect(lista(x)).toBe('AUTORIZADO COMPRA');
  });
  it('CORRIGIDO 31/12: pneu comprado pelo formulário (item no PAGAS, sem linha COMPRADO:) conta como "já comprado"', () => {
    // Especificação (02/12/2026): "Fica de fora: pneu 🚫 não comprar e pneu já comprado". A isenção só olhava a linha "COMPRADO:"
    // da descrição, que o fluxo novo não escreve (a compra vira item do checklist PAGAS).
    const x = comprado(); expect(tela(x).pecas[0]).toMatchObject({ chave: PNEU, travada: 'COMPRADA', categoria: 'IMPORTADO', marca: '' });
    // 1) a varredura do ciclo não mexe no card (o card do ciclo vem sem checklists: a varredura lê o PAGAS só deste card)
    expect(doTrello(x).checklists).toBeUndefined(); expect(x.f.vd_pneusSemMarcaCard_(doTrello(x))).toEqual([]);
    const out: any[] = []; expect(x.f.vd_pneuSemMarcaVarrer_([doTrello(x)], ctxRobo(x), out)).toBe(0); expect(out).toEqual([]); expect(lista(x)).toBe('AUTORIZADO COMPRA');
    // 2) o pedido aceita edição (aqui: incluir uma peça) sem reclamar do pneu que já foi comprado
    como(x, 'jeziel'); const k = tela(x);
    const r = x.f.vdf_salvar('t', pedido('ZZT9A16', 'SEGURADORA', 'HDI', k.pecas.concat([{ codigo: '5U0941006', descricao: 'FAROL ESQUERDO', tipos: ['ORIGINAL'], qtd: '1', complemento: true }]), { shortLink: x.c.shortLink, basePecas: k.basePecas, orcamento: undefined }));
    ok(r); expect(r.acao).toBe('peça nova → volta para EM COTAÇÃO'); expect(lista(x)).toBe('EM COTAÇÃO');
    expect(x.W.comentarios.join('\n')).toMatch(/🆕 \*\*PEÇA NOVA\*\* \(estava em AUTORIZADO COMPRA\) → \*\*EM COTAÇÃO\*\*: FAROL ESQUERDO 5U0941006/); expect(x.W.comentarios.join('\n')).not.toMatch(/PEÇA NOVA[^\n]*PNEU/);
    expect(itens(x, 'PAGAS')).toEqual(['✔ PNEU 185/65R15 IMPORTADO - PNEUS ZETA - R$ 300,00']);
  });
  it('CORRIGIDO 31/12: item do PAGAS em devolução (↩) ou de outra medida não isenta o pneu', () => {
    const x = comprado(); x.c.checklists[0].checkItems[0].name = 'PNEU 195/55R16 IMPORTADO - PNEUS ZETA - R$ 300,00';
    expect(x.f.vd_pneusSemMarcaCard_(doTrello(x)).map((p: any) => p.medida)).toEqual(['185/65R15']);
    x.c.checklists[0].checkItems[0].name = 'PNEU 185/65R15 IMPORTADO - PNEUS ZETA - R$ 300,00 · ↩️ A DEVOLVER';
    expect(x.f.vd_pneuSemMarcaVarrer_([doTrello(x)], ctxRobo(x), [])).toBe(1); expect(lista(x)).toBe(FALTA);
  });
  it('CORRIGIDO 31/12: escrever a marca num pneu já comprado não vira "PEÇA NOVA" — o card fica onde está', () => {
    const x = comprado(); como(x, 'jeziel');
    const p = novos(x, () => ok(reenviar(x, { categoria: '', marca: 'PIRELLI' })));
    expect(p.r.acao).toBe('card continua em AUTORIZADO COMPRA'); expect(lista(x)).toBe('AUTORIZADO COMPRA'); expect(p.txt).not.toMatch(/PEÇA NOVA/);
    expect(linhasPecas(x)[0]).toBe('1. PNEU | 185/65R15 | PIRELLI | QTD 2');
    // o item do PAGAS fica com o nome da compra (o sistema não renomeia item de compra em correção de descrição — ver vdf_corrigirPeca)
    expect(itens(x, 'PAGAS')).toEqual(['✔ PNEU 185/65R15 IMPORTADO - PNEUS ZETA - R$ 300,00']);
    expect(tela(x).pecas[0]).toMatchObject({ marca: 'PIRELLI', travada: 'COMPRADA' });
    // o ciclo seguinte do robô também não vê peça nova (a base acompanha a marca)
    const rr = x.f.vd_conferirPosCotacao_(x.f.vd_api_('/cards/' + x.c.id, { query: { fields: 'name,desc,idList,labels,shortUrl' } }), ctxRobo(x));
    expect(rr.acao).not.toMatch(/EM COTAÇÃO|FALTA DADOS/); expect(lista(x)).toBe('AUTORIZADO COMPRA');
    // marca nova + peça nova no mesmo envio: só a peça nova aparece como nova
    const k = tela(x), q = novos(x, () => ok(x.f.vdf_salvar('t', pedido('ZZT9A16', 'SEGURADORA', 'HDI', k.pecas.map((y: any) => (y.pneu ? { ...y, marca: 'MICHELIN' } : y)).concat([{ codigo: '5U0941006', descricao: 'FAROL ESQUERDO', tipos: ['ORIGINAL'], qtd: '1', complemento: true }]), { shortLink: x.c.shortLink, basePecas: k.basePecas, orcamento: undefined }))));
    expect(lista(x)).toBe('EM COTAÇÃO'); expect(q.txt).toMatch(/PEÇA NOVA[^\n]*FAROL ESQUERDO/); expect(q.txt).not.toMatch(/PEÇA NOVA[^\n]*PNEU/);
    // pneu NÃO comprado: trocar a marca continua sendo peça nova (regra de sempre)
    const { W, f } = mk({ patch: ROBO }), c = W.novoCard('ZZT9A16 GOL BRANCO HDI', CAB.replace('IMPORTADO', 'PIRELLI') + COT.replace(/IMPORTADO/g, 'PIRELLI'), 'AUTORIZADO COMPRA'), y = { W, f, c } as X;
    W.props['VDF_AUT_ENV_' + c.id] = '21/11/2026 09:00'; W.user('timweslley');
    expect(ok(reenviar(y, { categoria: '', marca: 'MICHELIN' })).acao).toBe('peça nova → volta para EM COTAÇÃO');
  });
  it('CORRIGIDO 31/12: card em FALTA DADOS por falta da marca do pneu não recebe autorização nem compra', () => {
    const x = cardNovo('ZZT9A17', 'SEGURADORA', 'HDI', [pneu({ categoria: 'IMPORTADO' })], { parcial: true }); expect(lista(x)).toBe(FALTA);
    ordemAutorizada(x.c); como(x, 'comprasunity'); ok(cotar(x, [{ chave: PNEU, fornecedor: 'PNEUS ZETA', tipo: '', marca: '', valor: '350,00', dias: '2' }], { parcial: true })); expect(lista(x)).toBe(FALTA);
    como(x, 'timweslley'); expect(tela(x)).toMatchObject({ lista: FALTA, podeAutorizar: false });
    const TXT = /^PNEU 185\/65R15: falta a marca do pneu — o card está em FALTA DADOS PARA COTAR\. Abra o pedido no formulário \(✏️ editar\/incluir peça\), escreva a marca do pneu \(ex\.: PIRELLI\) e envie; depois disso o card volta a andar\.$/;
    const a = autorizar(x, { escolhas: [{ chave: PNEU, fornecedor: 'PNEUS ZETA', valor: 350 }] }); expect(a.ok).toBe(false); expect(a.faltas).toHaveLength(1); expect(a.faltas[0]).toMatch(TXT); expect(lista(x)).toBe(FALTA);
    como(x, 'comprasunity'); const b = comprar(x, [{ chave: PNEU, fornecedor: 'PNEUS ZETA', valor: 350, dias: 2 }]); expect(b.ok).toBe(false); expect(b.faltas[0]).toMatch(TXT);
    expect(checklists(x)).not.toContain('PAGAS'); expect(completa(x)).not.toMatch(/AUTORIZADO:/);
    // escrita a marca, o card anda: cotação enviada → autorização → compra
    como(x, 'jeziel'); ok(reenviar(x, { categoria: '', marca: 'PIRELLI' })); expect(lista(x)).toBe('EM COTAÇÃO');
    como(x, 'comprasunity'); ok(cotar(x, [{ chave: PNEU, fornecedor: 'PNEUS ZETA', tipo: '', marca: '', valor: '350,00', dias: '2' }]));
    como(x, 'timweslley'); expect(tela(x).podeAutorizar).toBe(true); expect(ok(autorizar(x, { escolhas: [{ chave: PNEU, fornecedor: 'PNEUS ZETA', valor: 350 }] })).lista).toBe('AUTORIZADO COMPRA');
    como(x, 'comprasunity'); expect(ok(comprar(x, [{ chave: PNEU, fornecedor: 'PNEUS ZETA', valor: 350, dias: 2 }])).lista).toBe('FALTA CHEGAR');
  });
  it('CORRIGIDO 31/12: a trava da marca não pega particular, retorno, pneu 👤/🚫, pneu já comprado, card antigo nem outra coluna', () => {
    const trava = (x: X, col = FALTA) => x.f.vdf_travaMarcaPneu_(x.f.vd_api_('/cards/' + x.c.id, { query: { fields: 'name,desc,idList,labels' } }), col);
    const emFalta = (desc: string, nome = 'ZZT9A20 GOL BRANCO HDI', extra: object = {}) => { const { W, f } = mk({ patch: ROBO }), c = W.novoCard(nome, desc, FALTA, extra); return { W, f, c } as X; };
    const seg = emFalta(CAB.replace('ZZT9A16', 'ZZT9A20')); expect(trava(seg)).toMatch(/falta a marca do pneu/);
    expect(trava(seg, 'PENDENTE AUTORIZAR')).toBe('');                                                   // só o card que está em FALTA DADOS
    expect(trava(emFalta(CAB.replace('**SEGURADORA:** HDI', '**TIPO:** PARTICULAR'), 'ZZT9A20 GOL BRANCO PARTICULAR'))).toBe('');
    expect(trava(emFalta(CAB.replace('**SEGURADORA:** HDI', '**TIPO:** RETORNO'), 'ZZT9A20 GOL BRANCO RETORNO'))).toBe('');
    expect(trava(emFalta(CAB.replace('IMPORTADO | QTD 2', 'IMPORTADO | QTD 2 | PARTICULAR @jeziel')))).toBe('');
    expect(trava(emFalta(CAB.replace('IMPORTADO | QTD 2', 'IMPORTADO | QTD 2 | NÃO COMPRAR: cliente desistiu')))).toBe('');
    expect(trava(emFalta(CAB.replace('IMPORTADO', 'PIRELLI')))).toBe('');
    expect(trava(emFalta(CAB + COT, undefined, { checklists: [JSON.parse(JSON.stringify(PAGO))] }))).toBe('');   // pneu já comprado (PAGAS)
    expect(trava(emFalta(CAB + COT + '\nCOMPRADO: PNEUS ZETA - PNEU 185/65R15 IMPORTADO - R$ 300,00 - 03/12'))).toBe('');
    const { W, f } = mk({ patch: ROBO + 'vd_legado_=function(){return true};' }), c = W.novoCard('ZZT9A20 GOL BRANCO HDI', CAB, FALTA); expect(trava({ W, f, c } as X)).toBe('');
    // card em FALTA DADOS por OUTRO motivo (sem pneu) segue como antes: a trava não se mete
    expect(trava(emFalta(CAB.replace('1. PNEU | 185/65R15 | IMPORTADO | QTD 2\n', '').replace('**CHASSI:** 9BWAG45U5LT001234\n', '')))).toBe('');
    // a diretoria ainda pode marcar o pneu 🚫 não comprar no card travado (é uma saída legítima)
    seg.W.user('timweslley'); const r = seg.f.vdf_autorizar('t', { shortLink: seg.c.shortLink, escolhas: [], marcas: [{ chave: PNEU, naoComprar: true, motivo: 'cliente desistiu do pneu' }] });
    expect(JSON.stringify(r.faltas || [])).not.toMatch(/falta a marca do pneu/);
  });
  it('3ª rodada (M4): card em FALTA DADOS só por marca de pneu JÁ comprado sai sozinho no ciclo; lê o checklist só do card candidato', () => {
    const { W, f } = mk({ patch: ROBO }), c = W.novoCard('ZZT9A21 GOL BRANCO HDI', (CAB + COT).replace('ZZT9A16', 'ZZT9A21'), FALTA, { checklists: [JSON.parse(JSON.stringify(PAGO))] }), x = { W, f, c } as X;
    W.props['VDF_AUT_ENV_' + c.id] = '21/11/2026 09:00';
    const ciclo = (y: X) => y.f.vd_conferirCard_({ ...doTrello(y), attachments: [] }, ctxRobo(y));
    const n0 = W.log.length, r = ciclo(x);
    expect(r.faltas.join()).not.toMatch(/marca do pneu/); expect(r.faltas).toEqual([]);
    expect(lista(x)).toBe('AUTORIZADO COMPRA');   // o farol autorizado ainda espera compra; o pneu já está no PAGAS
    expect(W.log.slice(n0).filter((l: string) => /\/checklists/.test(l) && !/^LOG/.test(l)).length).toBeGreaterThanOrEqual(1);
    // sem compra do pneu: continua em FALTA DADOS com a falta da marca
    const c2 = W.novoCard('ZZT9A22 GOL BRANCO HDI', (CAB + COT).replace('ZZT9A16', 'ZZT9A22'), FALTA), y = { W, f, c: c2 } as X, r2 = ciclo(y);
    expect(r2.faltas.join()).toMatch(/falta a marca do pneu/); expect(lista(y)).toBe(FALTA);
    // card sem pneu (ou sem a falta da marca) não lê checklist nenhum por causa desta regra
    const c3 = W.novoCard('ZZT9A23 GOL BRANCO HDI', CAB.replace('ZZT9A16', 'ZZT9A23').replace('IMPORTADO', 'PIRELLI'), 'EM COTAÇÃO'), z = { W, f, c: c3 } as X;
    const an3 = f.vd_analisar_(c3.desc, c3.name); expect(an3.faltas.join()).not.toMatch(/marca do pneu/);
    // outra falta junto (ano inválido): o pneu comprado deixa de ser motivo, o card fica em FALTA DADOS pelo ano
    const c4 = W.novoCard('ZZT9A24 GOL BRANCO HDI', (CAB + COT).replace('ZZT9A16', 'ZZT9A24').replace('2020/2021', '3020/3021'), FALTA, { checklists: [JSON.parse(JSON.stringify(PAGO))] }), w = { W, f, c: c4 } as X, r4 = ciclo(w);
    expect(r4.faltas.join()).toMatch(/ano inválido/); expect(r4.faltas.join()).not.toMatch(/marca do pneu/); expect(lista(w)).toBe(FALTA);
  });
  it('3ª rodada (pequeno): item do PAGAS em formato antigo e medida escrita de outro jeito também valem como pneu comprado', () => {
    const sem = (nome: string, linha = '1. PNEU | 185/65R15 |') => { const { W, f } = mk({ patch: ROBO }), c = W.novoCard('ZZT9A16 GOL BRANCO HDI', (CAB + COT).replace('1. PNEU | 185/65R15 |', linha), 'AUTORIZADO COMPRA', { checklists: [{ id: 'p', name: 'PAGAS', checkItems: [{ id: 'i1', name: nome, state: 'complete' }] }] }); return f.vd_pneusSemMarcaCard_(doTrello({ W, f, c } as X)).length; };
    for (const nome of ['PNEU 185/65R15 IMPORTADO - PNEUS ZETA - R$ 300,00', 'PNEU 185/65 R15 IMPORTADO - PNEUS ZETA - R$ 300,00', 'PNEU 185/65/15 IMPORTADO - PNEUS ZETA - R$ 300,00', 'PNEU 185 65 15 IMPORTADO - PNEUS ZETA - R$ 300,00',
      'PNEUS ZETA - PNEU 185/65R15 IMPORTADO - R$ 300,00', 'PNEUS ZETA - [S/C] PNEU 185/65R15 - R$ 300,00', '2 PNEU 185/65R15 IMPORTADO - PNEUS ZETA - R$ 300,00', 'PNEU 185/65R15 IMPORTADO (x2) - PNEUS ZETA - R$ 300,00',
      'PNEU 185/65ZR15 - PNEUS ZETA - R$ 300,00', 'PNEU 185/65R15 IMPORTADO - PNEUS ZETA - R$ 300,00 · 📍 PRATELEIRA']) expect(sem(nome), nome).toBe(0);
    expect(sem('PNEU 185/65 R15 IMPORTADO - PNEUS ZETA - R$ 300,00', '1. PNEU | 185/65 R15 |')).toBe(0);   // a medida do pedido também é normalizada
    // 4ª rodada: "185/65-15" vale; acessório com a palavra PNEU e a mesma medida não é o pneu; código de peça não é medida
    for (const nome of ['PNEU 185/65-15 IMPORTADO - PNEUS ZETA - R$ 300,00', '2X PNEU 185/65R15 - PNEUS ZETA - R$ 300,00', '90001 PNEU 185/65R15 - PNEUS ZETA - R$ 300,00', 'PNEUS ZETA - 2 [S/C] PNEU 185/65R15 - R$ 300,00']) expect(sem(nome), nome).toBe(0);
    for (const nome of ['VALVULA DE PNEU 185/65R15 - PNEUS ZETA - R$ 30,00', 'CAMARA DE AR PNEU 185/65 15 - PNEUS ZETA - R$ 80,00', 'PNEUS ZETA - VALVULA DE PNEU 185/65R15 - R$ 30,00']) expect(sem(nome), nome).toBe(1);
    { const { f } = mk({ patch: ROBO }); expect(f.vd_medidasDoTexto_('8K0 941 03 04 FAROL')).toEqual([]); expect(f.vd_medidasDoTexto_('PNEU 941 03 04')).toEqual([]); expect(f.vd_medidasDoTexto_('pneu 185/65-15 e 205/55 zr16')).toEqual(['185/65/15', '205/55/16']); expect(f.vd_medidaNorm_('185 65 15')).toBe('185/65/15'); }
    // não valem: outra medida, item que não é de pneu, item em devolução, valor que parece medida
    for (const nome of ['PNEU 185/60R15 IMPORTADO - PNEUS ZETA - R$ 300,00', 'PNEU 195/65R15 - PNEUS ZETA - R$ 300,00', 'CALOTA 185/65R15 - PNEUS ZETA - R$ 300,00', 'PNEU 185/65R15 IMPORTADO - PNEUS ZETA - R$ 300,00 · ↩️ A DEVOLVER', 'PNEU ARO 15 - PNEUS ZETA - R$ 185,65']) expect(sem(nome), nome).toBe(1);
  });
  it('a varredura do ciclo pega o pneu sem marca que chegou a AUTORIZADO COMPRA sem compra e devolve para FALTA DADOS', () => {
    const { W, f } = mk({ patch: ROBO }), c = W.novoCard('ZZT9A16 GOL BRANCO HDI', CAB + COT, 'AUTORIZADO COMPRA'), x = { W, f, c };
    const out: any[] = []; expect(f.vd_pneuSemMarcaVarrer_([doTrello(x)], ctxRobo(x), out)).toBe(1); expect(lista(x)).toBe(FALTA); expect(out[0].faltas).toEqual(['PNEU 185/65R15']);
  });
});

// ─────────────────────────────────── 2. REPOSIÇÃO DEPOIS DE DEVOLUÇÃO AO FORNECEDOR ───────────────────────────────────
// Especificação (aba 📦 Recebimento): "↩️ devolvida ao fornecedor (motivo): peça PAGAS devolvida tem a compra cancelada (item
// sai do checklist, evento COMPRA CANCELADA, card volta para AUTORIZADO COMPRA, precisa de compra nova)"; "Devolução aberta
// segura o card em FALTA CHEGAR (05/11/2026)"; "Cancelar devolução (17/11/2026)"; "Devolução sem nota (19/11)".
describe('2. reposição depois de devolução ao fornecedor', () => {
  const CAB = '**MODELO:** GOL\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ZZT9B21\n**ORDEM:** 9999\n**COR:** BRANCO\n**SEGURADORA:** HDI\n\n**PEÇAS:**\n1. 5U0941005 | FAROL DIREITO | ORIGINAL\n2. 5U0941006 | FAROL ESQUERDO | ORIGINAL\n\n_Orçamento importado (CILIA)_';
  const COT = '\n\n===== COTAÇÃO =====\n\n**COTAÇÃO 20/12/2026 - X**\n**IMPERIAL**\n5U0941005 FAROL DIREITO - ORIGINAL - R$ 400,00 - 3 dias úteis\n5U0941006 FAROL ESQUERDO - ORIGINAL - R$ 410,00 - 3 dias úteis';
  const A = { chave: '5U0941005', fornecedor: 'IMPERIAL', valor: 400 }, B = { chave: '5U0941006', fornecedor: 'IMPERIAL', valor: 410 }, ZULU = { chave: B.chave, fornecedor: 'ZULU', valor: 390 };
  const DIR = '5U0941005 FAROL DIREITO - IMPERIAL - R$ 400,00', ESQ = '5U0941006 FAROL ESQUERDO - IMPERIAL - R$ 410,00';
  const DEV = new RegExp('^☐ ↩️ ' + ESQ.replace(/[$]/g, '\\$') + ' · devolvida \\d\\d/\\d\\d \\(veio trincado\\) · aguardando NF$');
  // card com as duas peças autorizadas, compradas, recebidas e com a nota → ENTREGUES; depois o farol esquerdo é devolvido
  const ateDevolver = () => {
    const { W, f } = mk({ files: { n1: 'nota imperial.pdf', n2: 'nota zulu.pdf', n3: 'nf devolucao.pdf' }, patch: ROBO }); W.anexosOk = true;
    const c = W.novoCard('ZZT9B21 GOL BRANCO HDI', CAB + COT, 'PENDENTE AUTORIZAR'), x: X = { W, f, c };
    como(x, 'timweslley'); ok(autorizar(x, { escolhas: [A, B] })); como(x, 'comprasunity'); expect(ok(comprar(x, [A, B])).lista).toBe('FALTA CHEGAR');
    expect(ok(receber(x, { anexos: [{ fileId: 'n1', nome: 'nota imperial.pdf', ids: idsPagas(x) }] })).lista).toBe('ENTREGUES');
    expect(itens(x, 'PAGAS')).toEqual(['✔ ' + DIR, '✔ ' + ESQ]);
    const idB = tela(x).recebiveis.find((i: any) => /5U0941006/.test(i.nome)).id;
    const dev = novos(x, () => ok(receber(x, { ids: [], devolucoes: [{ id: idB, motivo: 'veio trincado' }] })));
    return { x, dev, idB };
  };

  it('a devolução cancela a compra, reabre a necessidade da peça e leva o card de ENTREGUES para AUTORIZADO COMPRA', () => {
    const { x, dev } = ateDevolver();
    expect(dev.r).toMatchObject({ devolucoes: 1, naoGravou: [], lista: 'AUTORIZADO COMPRA' }); expect(lista(x)).toBe('AUTORIZADO COMPRA');
    // PAGAS: só a peça que ficou; DEVOLUÇÕES: o registro, aguardando a NF
    expect(itens(x, 'PAGAS')).toEqual(['✔ ' + DIR]); expect(itens(x, 'DEVOLUÇÕES')).toHaveLength(1); expect(itens(x, 'DEVOLUÇÕES')[0]).toMatch(DEV);
    // comentários: registro, sem "cotar/comprar" solto — "verificar compra do item"
    expect(dev.txt).toMatch(/↩️ 5U0941006 FAROL ESQUERDO \(IMPERIAL\) — devolvida ao fornecedor: veio trincado · verificar compra do item/);
    expect(dev.txt).toMatch(/↪️ Card → \*\*AUTORIZADO COMPRA\*\* \(peça autorizada sem compra — verificar compra do item\)/); expect(dev.txt).toMatch(/Falta comprar de novo a peça devolvida/);
    expect(x.W.eventos.map((e: any) => e[0])).toContain('COMPRA CANCELADA');
    // tela: a peça volta a ser "autorizada, sem compra"; a devolução aparece aberta; o valor comprado cai
    const k = tela(x); expect(k.lista).toBe('AUTORIZADO COMPRA'); expect(k.pecas.map((p: any) => [p.chave, p.travada])).toEqual([[A.chave, 'COMPRADA'], [B.chave, 'AUTORIZADA']]);
    expect(k.recebiveis.map((i: any) => i.nome)).toEqual([DIR]); expect(k.pagas.map((i: any) => i.nome)).toEqual([DIR]);
    expect(k.devolucoes).toHaveLength(1); expect(k.devolucoes[0]).toMatchObject({ peca: '5U0941006 FAROL ESQUERDO', ok: false, nf: '', cancelada: false, semNf: false });
    expect(k.totais.seg).toMatchObject({ aut: 810, comp: 400, nAut: 2, nComp: 1 });
    expect(x.c.desc).toMatch(/\*\*FAROL ESQUERDO\*\* · 5U0941006\n\s+- ✅ IMPERIAL · Original · R\$ 410,00 · 3 dias úteis\n\s+- 📝 \(devolvida \d\d\/\d\d · IMPERIAL\) veio trincado/);
  });

  it('reposição: nova cotação → autorização trocada → compra → recebimento → NF de devolução → ENTREGUES', () => {
    const { x } = ateDevolver();
    // a cotação nova entra como registro: a peça continua autorizada no fornecedor antigo e a coluna não muda
    let p = novos(x, () => ok(cotar(x, [{ chave: B.chave, fornecedor: 'ZULU', tipo: 'ORIGINAL', marca: '', valor: '390,00', dias: '2' }])));
    expect(p.r).toMatchObject({ registro: true, lista: 'AUTORIZADO COMPRA' }); expect(p.txt).toMatch(/📝 \*\*COTAÇÃO DE REGISTRO\*\*/); expect(tela(x).autorizadas.map((a: any) => a.fornecedor)).toEqual(['IMPERIAL', 'IMPERIAL']);
    // a diretoria troca o fornecedor autorizado da reposição
    como(x, 'timweslley'); p = novos(x, () => ok(autorizar(x, { escolhas: [ZULU] })));
    expect(p.r).toMatchObject({ alterada: true, totalCard: 790, lista: 'AUTORIZADO COMPRA' }); expect(p.txt).toMatch(/AUTORIZAÇÃO ALTERADA[\s\S]*🔁 Trocou: 5U0941006 FAROL ESQUERDO: IMPERIAL R\$ 410,00 → ZULU R\$ 390,00/);
    // compra da reposição → FALTA CHEGAR; a compra antiga não volta e a que ficou não duplica
    como(x, 'comprasunity'); p = novos(x, () => ok(comprar(x, [{ ...ZULU, dias: 2 }]))); expect(p.r).toMatchObject({ pagas: 1, foraAut: [], lista: 'FALTA CHEGAR' });
    expect(itens(x, 'PAGAS')).toEqual(['✔ ' + DIR, '☐ 5U0941006 FAROL ESQUERDO - ZULU - R$ 390,00']); expect(itens(x, 'DEVOLUÇÕES')).toHaveLength(1);
    expect(tela(x).totais.seg).toMatchObject({ aut: 790, comp: 790, nAut: 2, nComp: 2 });
    // recebimento da reposição com a nota: tudo ✔, mas a devolução aberta segura o card em FALTA CHEGAR
    const novoId = tela(x).recebiveis.find((i: any) => !i.ok).id;
    p = novos(x, () => ok(receber(x, { anexos: [{ fileId: 'n2', nome: 'nota zulu.pdf', ids: [novoId] }] })));
    expect(p.r).toMatchObject({ n: 1, faltam: 0, lista: 'FALTA CHEGAR' }); expect(lista(x)).toBe('FALTA CHEGAR'); expect(p.txt).toMatch(/Tudo recebido/);
    // NF de devolução: o item fecha com o nº da nota e o arquivo vai para o card
    const d = tela(x).devolucoes[0];
    p = novos(x, () => ok(x.f.vdf_salvarDevolucao('t', { shortLink: x.c.shortLink, itens: [{ id: d.id, data: HOJE, nf: '555', fileIds: ['n3'], nomes: ['nf devolucao.pdf'] }] })));
    expect(p.r).toMatchObject({ n: 1, anexos: 1, pendentes: 0 }); expect(p.txt).toMatch(/↩️ \*\*NF DE DEVOLUÇÃO\*\*[\s\S]*5U0941006 FAROL ESQUERDO \(IMPERIAL\) — devolvida em \d\d\/\d\d · NF 555 anexada/);
    expect(itens(x, 'DEVOLUÇÕES')[0]).toMatch(/^✔ ↩️ 5U0941006 FAROL ESQUERDO - IMPERIAL - R\$ 410,00 · devolvida \d\d\/\d\d \(veio trincado\) · NF 555 \d\d\/\d\d$/);
    expect(x.c.attachments.map((a: any) => a.name).join(' | ')).toMatch(/NF · ZZT9B21 · IMPERIAL.*NF · ZZT9B21 · ZULU.*↩️ NF DEVOLUÇÃO 555 · ZZT9B21 · IMPERIAL/);
    expect(tela(x).devolucoes[0]).toMatchObject({ ok: true, nf: '555', cancelada: false });
    // CORRIGIDO 31/12: informar a NF de devolução reavalia a coluna na hora (antes o card ficava em FALTA CHEGAR até a varredura
    // de 10 min): FALTA CHEGAR → ENCERRADO → ENTREGUES no mesmo envio, e o comentário diz para onde foi.
    expect(p.r.lista).toBe('ENTREGUES'); expect(lista(x)).toBe('ENTREGUES'); expect(p.txt).toMatch(/↩️ \*\*NF DE DEVOLUÇÃO\*\*[^\n]* → \*\*ENTREGUES\*\*/);
    expect(ok(retirar(x))).toMatchObject({ n: 2, lista: 'ENTREGUES' });
    x.f.rc_varrerEncerrado_(); expect(lista(x)).toBe('ENTREGUES');   // a varredura não tem mais o que fazer
    // fim: duas compras (a que ficou e a reposição), a devolvida só no registro
    expect(itens(x, 'PAGAS').map((n) => n.replace(/ · ✋.*$/, ''))).toEqual(['✔ ' + DIR, '✔ 5U0941006 FAROL ESQUERDO - ZULU - R$ 390,00']);
    expect(x.c.desc).toMatch(/\*\*FAROL ESQUERDO\*\* · 5U0941006\n\s+- 🛒 ZULU · R\$ 390,00 · previsão \d\d\/\d\d ✔ · ✋ FULANO/);
    expect(tela(x)).toMatchObject({ lista: 'ENTREGUES' }); expect(tela(x).totais.seg).toMatchObject({ comp: 790, nComp: 2 });
  });

  it('devolução marcada por engano: cancelar fecha o registro, mas a compra não volta sozinha — é lançar e receber de novo', () => {
    const { x } = ateDevolver(), d = tela(x).devolucoes[0];
    // motivo é obrigatório; consultor não cancela
    expect(x.f.vdf_cancelarDevolucao('t', { shortLink: x.c.shortLink, id: d.id, motivo: '' }).ok).toBe(false);
    const p = novos(x, () => ok(x.f.vdf_cancelarDevolucao('t', { shortLink: x.c.shortLink, id: d.id, motivo: 'marquei a peça errada' })));
    // Especificação: "o item do checklist DEVOLUÇÕES fica (registro) com '· devolução cancelada dd/MM (motivo)' e ✔ … Se a
    // compra já não está no PAGAS, o retorno e o comentário avisam para lançar a compra de novo."
    expect(itens(x, 'DEVOLUÇÕES')[0]).toMatch(/^✔ ↩️ 5U0941006 FAROL ESQUERDO - IMPERIAL - R\$ 410,00 · devolvida \d\d\/\d\d \(veio trincado\) · devolução cancelada \d\d\/\d\d \(marquei a peça errada\)$/);
    expect(p.r).toMatchObject({ peca: '5U0941006 FAROL ESQUERDO', pendentes: 0, lista: 'AUTORIZADO COMPRA' }); expect(p.r.aviso).toMatch(/não está mais no checklist PAGAS.*lance a compra de novo/);
    expect(p.txt).toMatch(/↩️ \*\*DEVOLUÇÃO CANCELADA\*\*[\s\S]*a peça fica com a oficina; não haverá NF de devolução[\s\S]*Motivo: marquei a peça errada[\s\S]*⚠️ A compra desta peça não está mais no checklist PAGAS/);
    expect(itens(x, 'PAGAS')).toEqual(['✔ ' + DIR]); expect(lista(x)).toBe('AUTORIZADO COMPRA');
    let k = tela(x); expect(k.devolucoes[0]).toMatchObject({ ok: true, cancelada: true }); expect(k.pecas[1]).toMatchObject({ chave: B.chave, travada: 'AUTORIZADA' }); expect(k.totais.seg).toMatchObject({ comp: 400, nComp: 1 });
    expect(x.f.vdf_cancelarDevolucao('t', { shortLink: x.c.shortLink, id: d.id, motivo: 'de novo, por engano' }).faltas.join()).toMatch(/já foi cancelada/);
    // CORRIGIDO 31/12: a observação "(devolvida dd/MM · IMPERIAL) veio trincado" sai da peça quando a devolução é cancelada
    expect(x.c.desc).not.toMatch(/devolvida \d\d\/\d\d · IMPERIAL/); expect(completa(x)).not.toMatch(/OBS 5U0941006 FAROL ESQUERDO: \(devolvida/);
    expect(completa(x)).toMatch(/AUTORIZADO: IMPERIAL - 5U0941006 FAROL ESQUERDO/);   // o resto do bloco fica
    // refazer: compra (mesma autorização) → FALTA CHEGAR → recebimento → ENCERRADO
    expect(ok(comprar(x, [B])).lista).toBe('FALTA CHEGAR'); expect(itens(x, 'PAGAS')).toEqual(['✔ ' + DIR, '☐ ' + ESQ]);
    const r = novos(x, () => ok(receber(x))); expect(r.r.lista).toBe(FIM);
    // NÃO MUDOU (decisão de 31/12): a ligação nota↔peça é pelo id do item do PAGAS; o item refeito é outro e a nota tem de ser
    // indicada de novo (a ligação antiga não guarda de qual peça era — reaproveitar por emitente ligaria a nota à peça errada).
    expect(r.txt).toMatch(/falta indicar a nota fiscal de 1 compra\(s\) da oficina \(IMPERIAL — 5U0941006 FAROL ESQUERDO\)/);
    const idNota = x.c.attachments.find((a: any) => /NF · ZZT9B21 · IMPERIAL/.test(a.name)).id, idNovo = tela(x).recebiveis.find((i: any) => /5U0941006/.test(i.nome)).id;
    expect(ok(x.f.vdf_indicarNota('t', { shortLink: x.c.shortLink, idAnexo: idNota, ids: idsPagas(x) })).ok).toBe(true); expect(idsPagas(x)).toContain(idNovo);
    expect(lista(x)).toBe('ENTREGUES'); k = tela(x); expect(k.totais.seg).toMatchObject({ comp: 810, nComp: 2 }); expect(itens(x, 'PAGAS')).toEqual(['✔ ' + DIR, '✔ ' + ESQ]);
  });

  it('3ª rodada (pequeno): cancelar a devolução de um PNEU tira a observação dele (casa pela medida)', () => {
    const { W, f } = mk({ files: { n1: 'nota.pdf' }, patch: ROBO }); W.anexosOk = true;
    const cab = '**MODELO:** GOL\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ZZT9B31\n**ORDEM:** 9999\n**COR:** BRANCO\n**SEGURADORA:** HDI\n\n**PEÇAS:**\n1. PNEU | 185/65R15 | PIRELLI | QTD 2\n2. PNEU | 205/55R16 | PIRELLI | QTD 2\n\n_Orçamento importado (CILIA)_';
    const cot = '\n\n===== COTAÇÃO =====\n\n**COTAÇÃO 20/11/2026 - X**\n**PNEUS ZETA**\nPNEU 185/65R15 - PIRELLI - R$ 300,00 - 2 dias úteis\nPNEU 205/55R16 - PIRELLI - R$ 500,00 - 2 dias úteis';
    const c = W.novoCard('ZZT9B31 GOL BRANCO HDI', cab + cot, 'PENDENTE AUTORIZAR'), x: X = { W, f, c }; ordemAutorizada(c);
    const E = [{ chave: 'PNEU 185/65R15', fornecedor: 'PNEUS ZETA', valor: 300, dias: 2 }, { chave: 'PNEU 205/55R16', fornecedor: 'PNEUS ZETA', valor: 500, dias: 2 }];
    como(x, 'timweslley'); ok(autorizar(x, { escolhas: E })); como(x, 'comprasunity'); ok(comprar(x, E)); ok(receber(x));
    ok(receber(x, { ids: [], devolucoes: tela(x).recebiveis.map((i: any) => ({ id: i.id, motivo: 'veio errado' })) }));
    expect(completa(x)).toMatch(/OBS PNEU 185\/65R15: \(devolvida/); expect(completa(x)).toMatch(/OBS PNEU 205\/55R16: \(devolvida/);
    const d = tela(x).devolucoes.find((q: any) => /185\/65R15/.test(q.peca)); expect(d.peca).toBe('PNEU 185/65R15 PIRELLI');
    ok(x.f.vdf_cancelarDevolucao('t', { shortLink: x.c.shortLink, id: d.id, motivo: 'marquei errado' }));
    expect(completa(x)).not.toMatch(/OBS PNEU 185\/65R15: \(devolvida/); expect(completa(x)).toMatch(/OBS PNEU 205\/55R16: \(devolvida/);   // só a do pneu cancelado
  });
  it('3ª rodada (pequeno): duas devoluções abertas da mesma peça — cancelar uma tira só a observação dela', () => {
    const { x } = ateDevolver();   // 1ª devolução de 5U0941006 ("veio trincado"), aberta
    como(x, 'comprasunity'); ok(comprar(x, [B])); ok(receber(x));
    const idNovo = tela(x).recebiveis.find((i: any) => /5U0941006/.test(i.nome) && /^PAGAS/.test(i.lista)).id;
    ok(receber(x, { ids: [], devolucoes: [{ id: idNovo, motivo: 'veio de outro modelo' }] }));
    const obs = () => completa(x).split('\n').filter((l) => /^OBS 5U0941006 FAROL ESQUERDO: \(devolvida/.test(l)).map((l) => l.replace(/^.*\) /, ''));
    expect(obs()).toEqual(['veio trincado', 'veio de outro modelo']);
    const devs = tela(x).devolucoes.filter((q: any) => !q.ok); expect(devs).toHaveLength(2);
    const primeira = devs.find((q: any) => /veio trincado/.test(q.nome));
    ok(x.f.vdf_cancelarDevolucao('t', { shortLink: x.c.shortLink, id: primeira.id, motivo: 'essa não era para devolver' }));
    expect(obs()).toEqual(['veio de outro modelo']);   // antes da correção saía a última (a da devolução que continua aberta)
  });
  it('devolução sem nota e reposição dispensada (🚫 não comprar): o card volta para ENTREGUES', () => {
    const { x } = ateDevolver(), d = tela(x).devolucoes[0];
    let p = novos(x, () => ok(x.f.vdf_dispensarNfDevolucao('t', { shortLink: x.c.shortLink, id: d.id, motivo: 'fornecedor trocou no balcão' })));
    expect(itens(x, 'DEVOLUÇÕES')[0]).toMatch(/^✔ ↩️ .* · sem NF de devolução \d\d\/\d\d \(fornecedor trocou no balcão\)$/); expect(p.txt).toMatch(/↩️ \*\*DEVOLUÇÃO SEM NOTA\*\*/);
    expect(lista(x)).toBe('AUTORIZADO COMPRA');   // a compra continua cancelada: a peça ainda espera compra
    expect(tela(x).devolucoes[0]).toMatchObject({ ok: true, semNf: true });
    como(x, 'timweslley'); p = novos(x, () => ok(autorizar(x, { marcas: [{ chave: B.chave, naoComprar: true, motivo: 'cliente desistiu da peça' }] })));
    expect(p.r.lista).toBe('ENTREGUES'); expect(lista(x)).toBe('ENTREGUES'); expect(p.txt).toMatch(/🚫 \*\*Não comprar\*\*: 5U0941006 FAROL ESQUERDO \(cliente desistiu da peça\)/);
    expect(itens(x, 'PAGAS')).toEqual(['✔ ' + DIR]); expect(x.c.desc).toMatch(/~~FAROL ESQUERDO~~ · 5U0941006 · 🚫 não comprar/);
  });

  it('devolução aberta sem peça para comprar segura o card em FALTA CHEGAR (não encerra)', () => {
    // Especificação (05/11/2026): "'sem peça para a oficina comprar' / 'toda peça já comprada' vão para FALTA CHEGAR (não
    // ENCERRADO) enquanto a devolução não tiver NF".
    const { x } = ateDevolver(); como(x, 'timweslley');
    const p = novos(x, () => ok(autorizar(x, { marcas: [{ chave: B.chave, naoComprar: true, motivo: 'cliente desistiu da peça' }] })));
    expect(lista(x)).toBe('FALTA CHEGAR'); expect(p.txt).toMatch(/1 devolução\(ões\) aguardando NF/); expect(itens(x, 'DEVOLUÇÕES')[0]).toMatch(DEV);
  });
});

// ───────────────────────────────────────── 3. ORÇAMENTO COMPLEMENTAR ─────────────────────────────────────────
// Especificação: "Orçamento complementar (ORÇ+): compara com as peças existentes → ➕ oficina nova, 📦 FO nova, 🔁 já pedida";
// "Peça nova já comprada em outro card da placa (23/12/2026, AVP1C05): … aviso no comentário do complemento e `OBS: CONFERIR:
// já comprada no card …` na linha da peça … É só aviso: a peça entra do mesmo jeito e a equipe decide o 🚫. Vale no robô e no
// complemento importado pelo formulário"; "peça ➕ complemento de pedido de seguradora só é comprada com uma das duas situações
// informadas — COMPL: AUTORIZADO … ou COMPL: ANTECIPADO NOME".
describe('3. orçamento complementar em card que já tem peça comprada', () => {
  const D = (placa: string, seg: string, p: string) => '**MODELO:** GOL\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ' + placa + '\n**ORDEM:** 9999\n**COR:** BRANCO\n**SEGURADORA:** ' + seg + '\n\n**PEÇAS:**\n' + p;
  const PECAS = '1. 5U0941005 | FAROL DIREITO | ORIGINAL\n2. 5U0941006 | FAROL ESQUERDO | ORIGINAL\n\n_Orçamento importado (SOMA)_';
  const COT = '\n\n===== COTAÇÃO =====\n\n**COTAÇÃO 20/12/2026 - X**\n**IMPERIAL**\n5U0941005 FAROL DIREITO - ORIGINAL - R$ 400,00 - 3 dias úteis\n5U0941006 FAROL ESQUERDO - ORIGINAL - R$ 410,00 - 3 dias úteis\n\n**AUTORIZAÇÃO 21/12/2026 09:00 - X**\nAUTORIZADO: IMPERIAL - 5U0941005 FAROL DIREITO - R$ 400,00\nAUTORIZADO: IMPERIAL - 5U0941006 FAROL ESQUERDO - R$ 410,00';
  const DIR = '5U0941005 FAROL DIREITO - IMPERIAL - R$ 400,00 · 📍 A1', ESQ = '5U0941006 FAROL ESQUERDO - IMPERIAL - R$ 410,00';
  // o complementar repete as duas peças do card, traz duas novas da oficina (uma delas já comprada no card de RETORNO da placa)
  // e, de fornecimento, repete o radiador e traz o condensador
  const OFICINA = [{ codigo: '5U0941005', descricao: 'FAROL DIREITO', tipos: ['ORIGINAL'], qtd: '1' }, { codigo: '5U0941006', descricao: 'FAROL ESQUERDO', tipos: ['ORIGINAL'], qtd: '1' },
    { codigo: '5U0807221', descricao: 'PARACHOQUE DIANTEIRO', tipos: ['ORIGINAL'], qtd: '1', valorOrc: '900,00' }, { codigo: '5U0853651', descricao: 'GRADE DO RADIADOR', tipos: ['ORIGINAL'], qtd: '1', valorOrc: '250,00' }];
  const FO = [{ codigo: '5U0121253', descricao: 'RADIADOR', qtd: '1' }, { codigo: '5U0121407', descricao: 'CONDENSADOR', qtd: '1' }];
  const PARA = '5U0807221', GRADE = '5U0853651';
  const AVISO = /CONFERIR: já comprada no card ZZT9C3\d GOL BRANCO RETORNO \(AVENIDA R\$ 220,00\)/;
  const monta = (placa: string, o: { col: string; esqRecebido: boolean; foRecebido: boolean }) => {
    const { W, f } = mk({ files: { n1: 'nota imperial.pdf' }, patch: ROBO }); W.anexosOk = true; W.placaOrc = placa;
    const ret = W.novoCard(placa + ' GOL BRANCO RETORNO', D(placa, 'RETORNO', '1. 5U0853651 | GRADE DO RADIADOR | ORIGINAL'), 'FALTA CHEGAR', { checklists: [{ id: 'rp', name: 'PAGAS', checkItems: [{ id: 'r1', name: '5U0853651 GRADE DO RADIADOR - AVENIDA - R$ 220,00', state: 'complete' }] }] });
    const c = W.novoCard(placa + ' GOL BRANCO PORTO', D(placa, 'PORTO', PECAS) + COT, o.col, { attachments: [{ id: 'ax', name: 'complementar.pdf' }], checklists: [
      { id: 'p', name: 'PAGAS', checkItems: [{ id: 'i1', name: DIR, state: 'complete' }, { id: 'i2', name: ESQ, state: o.esqRecebido ? 'complete' : 'incomplete' }] },
      { id: 'fo', name: 'FORNECIMENTO', checkItems: [{ id: 'f1', name: '5U0121253 RADIADOR', state: o.foRecebido ? 'complete' : 'incomplete' }] }] });
    W.props['VDF_AUT_ENV_' + c.id] = '21/12/2026 09:00';
    W.orc = { o: f.vd_orcCompacto_(OFICINA), f: f.vd_orcCompacto_(FO) };
    const ctx = f.vd_contexto_(); ctx.modoAtivo = true; ctx.prazo = Date.now() + 6e4; ctx.urlForm = 'https://x/f.html';
    return { x: { W, f, c } as X, ret, ctx, ler: () => f.vd_api_('/cards/' + c.id, { query: { fields: 'name,desc,idList,labels' } }) };
  };
  const semPerder = (x: X, esq: string) => { expect(itens(x, 'PAGAS')).toEqual(['✔ ' + DIR, esq + ESQ]); expect(itens(x, 'FORNECIMENTO')).toHaveLength(1); };

  it('lido pelo robô: entra só o que é novo, avisa a peça já comprada no outro card e o card segue até ENTREGUES', () => {
    const { x, ret, ctx, ler } = monta('ZZT9C31', { col: 'FALTA CHEGAR', esqRecebido: false, foRecebido: false });
    // 1) o robô lê o anexo novo
    let p = novos(x, () => x.f.cp_doAnexo_(x.c, { id: 'ax', name: 'complementar.pdf' }, ctx)); expect(p.r).toBe(true);
    expect(p.txt).toMatch(/📄 \*\*ORÇAMENTO COMPLEMENTAR\*\* \(SOMA\) — robô · 3 já estavam no card/); expect(p.txt).toMatch(/➕ \*\*Oficina:\*\* 5U0807221 PARACHOQUE DIANTEIRO; 5U0853651 GRADE DO RADIADOR/);
    expect(p.txt).toMatch(/⚠️ \*\*Já comprada em outro card da placa:\*\* 5U0853651 GRADE DO RADIADOR = 5U0853651 GRADE DO RADIADOR — AVENIDA R\$ 220,00, recebida · \[ZZT9C31 GOL BRANCO RETORNO\]/);
    expect(p.txt).toMatch(/📦 \*\*FO \(FORNECIMENTO COMPLEMENTO\):\*\* 5U0121407 CONDENSADOR/); expect(p.txt).not.toMatch(/RADIADOR; |FAROL/);
    // pedido: as duas peças antigas iguais, as duas novas marcadas ➕ complemento (a grade com o aviso na linha)
    const l = linhasPecas(x); expect(l.slice(0, 2)).toEqual(['1. 5U0941005 | FAROL DIREITO | ORIGINAL', '2. 5U0941006 | FAROL ESQUERDO | ORIGINAL']); expect(l).toHaveLength(4);
    expect(l[2]).toMatch(/^3\. 5U0807221 \| PARACHOQUE DIANTEIRO \|\s+\| COMPLEMENTO \d\d\/\d\d \| ORÇ R\$ 900,00$/); expect(l[3]).toMatch(/^4\. 5U0853651 \| GRADE DO RADIADOR \|\s+\| COMPLEMENTO \d\d\/\d\d \| ORÇ R\$ 250,00 \| OBS: CONFERIR: já comprada no card ZZT9C31 GOL BRANCO RETORNO \(AVENIDA R\$ 220,00\)$/);
    // checklists: compras intactas, fornecimento antigo intacto, FO nova no FORNECIMENTO COMPLEMENTO
    semPerder(x, '☐ '); expect(itens(x, 'FORNECIMENTO')).toEqual(['☐ 5U0121253 RADIADOR']); expect(itens(x, 'FORNECIMENTO COMPLEMENTO')).toEqual(['☐ 5U0121407 CONDENSADOR']);
    expect(x.W.eventos.map((e: any) => e[0])).toContain('COMPLEMENTO');
    // o mesmo anexo lido de novo não repete nada
    x.f.cp_doAnexo_(x.c, { id: 'ax', name: 'complementar.pdf' }, ctx); expect(linhasPecas(x)).toHaveLength(4); expect(itens(x, 'FORNECIMENTO COMPLEMENTO')).toHaveLength(1); semPerder(x, '☐ ');
    // 2) conferência do robô: peça nova sem tipo → FALTA DADOS (o leitor SOMA não traz o tipo)
    p = novos(x, () => x.f.vd_conferirPosCotacao_(ler(), ctx)); expect(lista(x)).toBe(FALTA);
    expect(p.txt).toMatch(/🆕 \*\*PEÇA NOVA\*\* \(estava em FALTA CHEGAR\) → \*\*FALTA DADOS\*\*: PARACHOQUE DIANTEIRO 5U0807221; GRADE DO RADIADOR 5U0853651[\s\S]*falta o tipo de peça/);
    // tela: 4 peças; as compradas travadas; as novas com ➕, valor do orçamento e o aviso; nada some dos recebíveis
    como(x, 'jeziel'); let k = tela(x); expect(k.lista).toBe(FALTA);
    expect(k.pecas.map((q: any) => [q.chave, q.complemento, q.travada])).toEqual([['5U0941005', false, 'COMPRADA'], ['5U0941006', false, 'COMPRADA'], [PARA, true, ''], [GRADE, true, '']]);
    expect(k.pecas[2]).toMatchObject({ valorOrc: 'R$ 900,00', compStatus: '' }); expect(k.pecas[3].obs).toMatch(AVISO);
    expect(k.recebiveis.map((i: any) => [i.lista, i.ok])).toEqual([['PAGAS', true], ['PAGAS', false], ['FORNECIMENTO', false], ['FORNECIMENTO COMPLEMENTO', false]]);
    expect(k.totais.seg).toMatchObject({ aut: 810, comp: 810, nAut: 2, nComp: 2 });
    // 3) o consultor marca o tipo das novas → EM COTAÇÃO (a marca ➕ e o aviso não se perdem)
    p = novos(x, () => ok(x.f.vdf_salvar('t', { shortLink: x.c.shortLink, dados: { ...k.dados, ordem: '9999' }, novo: { tipo: 'SEGURADORA', carro: 'GOL', cor: 'BRANCO', seguradora: 'PORTO' }, basePecas: k.basePecas,
      pecas: k.pecas.map((q: any) => (q.complemento ? { ...q, tipos: ['ORIGINAL'] } : q)), obs: k.obs || '', fileIds: [], arquivos: [] })));
    expect(p.r.acao).toBe('volta para EM COTAÇÃO'); expect(lista(x)).toBe('EM COTAÇÃO'); expect(p.txt).toMatch(/🏷️ Tipo definido: 5U0807221 PARACHOQUE DIANTEIRO: ORIGINAL; 5U0853651 GRADE DO RADIADOR: ORIGINAL/);
    expect(linhasPecas(x)[3]).toMatch(/^4\. 5U0853651 \| GRADE DO RADIADOR \| ORIGINAL \| COMPLEMENTO \d\d\/\d\d \| ORÇ R\$ 250,00 \| OBS: CONFERIR: já comprada/); semPerder(x, '☐ ');
    // 4) cotação das novas → PENDENTE AUTORIZAR
    como(x, 'comprasunity'); expect(tela(x).pecas[3].obs).toMatch(AVISO);   // o comprador vê o aviso
    expect(ok(cotar(x, [{ chave: PARA, fornecedor: 'IMPERIAL', tipo: 'ORIGINAL', marca: '', valor: '850,00', dias: '3' }, { chave: GRADE, fornecedor: 'IMPERIAL', tipo: 'ORIGINAL', marca: '', valor: '230,00', dias: '3' }])).lista).toBe('PENDENTE AUTORIZAR');
    // 5) a diretoria vê o aviso, autoriza o parachoque e marca a grade 🚫 → AUTORIZADO COMPRA
    como(x, 'timweslley'); expect(tela(x).pecas[3].obs).toMatch(AVISO);
    p = novos(x, () => ok(autorizar(x, { escolhas: [{ chave: PARA, fornecedor: 'IMPERIAL', valor: 850 }], marcas: [{ chave: GRADE, naoComprar: true, motivo: 'já comprada no card do retorno' }] })));
    expect(p.r).toMatchObject({ n: 1, total: 850, nCard: 3, totalCard: 1660, lista: 'AUTORIZADO COMPRA' }); expect(p.txt).toMatch(/🚫 \*\*Não comprar\*\*: 5U0853651 GRADE DO RADIADOR \(já comprada no card do retorno\)/);
    // 6) compra do complemento: sem a situação do complementar é recusada; antecipada precisa do nome de quem liberou
    como(x, 'comprasunity'); const C = { chave: PARA, fornecedor: 'IMPERIAL', valor: 850 };
    expect(comprar(x, [C]).faltas.join()).toMatch(/complemento — marque se a seguradora já autorizou o complementar/);
    expect(comprar(x, [{ ...C, compl: 'ANTECIPADO', complPor: '' }]).faltas.join()).toMatch(/informe quem liberou/); expect(checklists(x)).not.toContain('PAGAS COMPLEMENTO');
    p = novos(x, () => ok(comprar(x, [{ ...C, compl: 'ANTECIPADO', complPor: 'FULANO ORCAMENTISTA' }])));
    expect(p.r).toMatchObject({ pagas: 1, lista: 'FALTA CHEGAR' }); expect(p.txt).toMatch(/⚠️ \*\*Comprado antes da autorização do complementar\*\* — liberado por FULANO ORCAMENTISTA: 5U0807221 PARACHOQUE DIANTEIRO/);
    expect(itens(x, 'PAGAS COMPLEMENTO')).toEqual(['☐ 5U0807221 PARACHOQUE DIANTEIRO - IMPERIAL - R$ 850,00']); semPerder(x, '☐ ');
    expect(x.c.desc).toMatch(/⚠️ comprado antes da autorização \(liberado por FULANO ORCAMENTISTA\)/);
    // depois a seguradora autoriza o complementar: marca na aba Compra, sem compra nova
    p = novos(x, () => ok(comprar(x, [], { parcial: true, complementos: [{ chave: PARA, status: 'AUTORIZADO' }] })));
    expect(p.txt).toMatch(/✅ Complementar autorizado pela seguradora e importado no Databox: 5U0807221 PARACHOQUE DIANTEIRO/); expect(tela(x).pecas[2]).toMatchObject({ compStatus: 'AUTORIZADO', travada: 'COMPRADA' });
    expect(x.c.desc).not.toMatch(/comprado antes da autorização/);
    // 7) recebimento de tudo (compras e as duas peças da seguradora) com a nota → ENTREGUES
    p = novos(x, () => ok(receber(x, { anexos: [{ fileId: 'n1', nome: 'nota imperial.pdf', ids: idsPagas(x) }] })));
    expect(p.r).toMatchObject({ n: 4, faltam: 0, lista: 'ENTREGUES' }); expect(p.txt).toMatch(/↪️ Card → \*\*ENTREGUES\*\* \(tudo recebido · 3 compra\(s\) da oficina com nota no card\)/);
    expect(ok(retirar(x))).toMatchObject({ n: 5, faltam: 0, lista: 'ENTREGUES' });
    // fim: nada perdido, nada duplicado
    expect(checklists(x)).toEqual(['PAGAS', 'FORNECIMENTO', 'FORNECIMENTO COMPLEMENTO', 'PAGAS COMPLEMENTO']);
    const semMarca = (n: string) => n.replace(/ · ✋.*$/, '');
    expect(itens(x, 'PAGAS').map(semMarca)).toEqual(['✔ ' + DIR, '✔ ' + ESQ]); expect(itens(x, 'PAGAS COMPLEMENTO').map(semMarca)).toEqual(['✔ 5U0807221 PARACHOQUE DIANTEIRO - IMPERIAL - R$ 850,00']);
    expect(itens(x, 'FORNECIMENTO').map(semMarca)).toEqual(['✔ 5U0121253 RADIADOR']); expect(itens(x, 'FORNECIMENTO COMPLEMENTO').map(semMarca)).toEqual(['✔ 5U0121407 CONDENSADOR']);
    k = tela(x); expect(k.lista).toBe('ENTREGUES'); expect(k.totais.seg).toMatchObject({ aut: 1660, comp: 1660, nAut: 3, nComp: 3 }); expect(k.recebiveis).toHaveLength(5); expect(k.recebiveis.every((i: any) => i.ok && i.retirada)).toBe(true);
    expect(k.pecas.filter((q: any) => q.naoComprar).map((q: any) => q.chaveNao)).toEqual([GRADE]);
    expect(x.c.desc).toMatch(/~~GRADE DO RADIADOR~~ · 5U0853651 · 🚫 não comprar — _já comprada no card do retorno_/);
    // o card de RETORNO da mesma placa não foi tocado
    expect(ret.checklists[0].checkItems.map((i: any) => i.name)).toEqual(['5U0853651 GRADE DO RADIADOR - AVENIDA - R$ 220,00']); expect(x.W.lista(ret)).toBe('FALTA CHEGAR');
  });

  it('importado pelo formulário em card já ENTREGUE: compara, grava só o novo, volta para EM COTAÇÃO e não repete na releitura', () => {
    const { x } = monta('ZZT9C32', { col: 'ENTREGUES', esqRecebido: true, foRecebido: true }); como(x, 'jeziel');
    const k = tela(x), r = x.f.vdf_compararComplemento('t', x.c.shortLink, { oficina: OFICINA, fo: FO }, '');
    // a comparação devolve só o que é novo e avisa a grade
    expect(r.oficina.map((q: any) => q.codigo)).toEqual([PARA, GRADE]); expect(r.fo.map((q: any) => q.codigo)).toEqual(['5U0121407']); expect(r).toMatchObject({ jaTinha: 3, casadas: ['5U0941005', '5U0941006'] });
    expect(r.oficina[1].obs).toMatch(AVISO); expect(r.oficina[1].jaEm).toMatchObject({ card: 'ZZT9C32 GOL BRANCO RETORNO', fornecedor: 'AVENIDA', valor: 'R$ 220,00', recebida: true }); expect(r.oficina[0].jaEm).toBeUndefined();
    // o envio da tela: peças do card + as novas marcadas ➕, e o bloco do complemento com a FO nova
    const envia = (cmp: any) => x.f.vdf_salvar('t', { shortLink: x.c.shortLink, dados: { ...k.dados, ordem: '9999' }, novo: { tipo: 'SEGURADORA', carro: 'GOL', cor: 'BRANCO', seguradora: 'PORTO' }, basePecas: k.basePecas,
      pecas: k.pecas.concat(cmp.oficina.map((q: any) => ({ ...q, complemento: true, particular: false }))), obs: k.obs || '', fileIds: [], arquivos: [],
      complemento: { origem: 'SOMA', fo: cmp.fo, pareadas: cmp.pareadas, atualizar: cmp.atualizar, paraOficina: cmp.paraOficina, paraFo: cmp.paraFo } });
    const p = novos(x, () => ok(envia(r)));
    expect(p.r).toMatchObject({ comp: 2, foComp: 1, acao: 'peça nova → volta para EM COTAÇÃO' }); expect(lista(x)).toBe('EM COTAÇÃO');
    expect(p.txt).toMatch(/📄 \*\*ORÇAMENTO COMPLEMENTAR\*\* \(SOMA\) — JEZIEL\n➕ \*\*Oficina:\*\* 5U0807221 PARACHOQUE DIANTEIRO; 5U0853651 GRADE DO RADIADOR\n⚠️ [^\n]*\n📦 \*\*FO \(FORNECIMENTO COMPLEMENTO\):\*\* 5U0121407 CONDENSADOR/);
    expect(p.txt).toMatch(/🆕 \*\*PEÇA NOVA\*\* \(estava em ENTREGUES\) → \*\*EM COTAÇÃO\*\*: PARACHOQUE DIANTEIRO 5U0807221 \(ORIGINAL\); GRADE DO RADIADOR 5U0853651 \(ORIGINAL\)/);
    // o aviso fica na linha da peça (comprador e diretoria veem na tela)…
    expect(linhasPecas(x)).toHaveLength(4); expect(linhasPecas(x)[3]).toMatch(/^4\. 5U0853651 \| GRADE DO RADIADOR \| ORIGINAL \| COMPLEMENTO \d\d\/\d\d \| ORÇ R\$ 250,00 \| OBS: CONFERIR: já comprada no card ZZT9C32 GOL BRANCO RETORNO/);
    expect(tela(x).pecas[3]).toMatchObject({ chave: GRADE, complemento: true }); expect(tela(x).pecas[3].obs).toMatch(AVISO);
    // CORRIGIDO 31/12: …e o comentário do complemento traz o aviso, igual ao do robô (o servidor confere de novo no envio)
    expect(p.txt).toMatch(/⚠️ \*\*Já comprada em outro card da placa:\*\* 5U0853651 GRADE DO RADIADOR = 5U0853651 GRADE DO RADIADOR — AVENIDA R\$ 220,00, recebida · \[ZZT9C32 GOL BRANCO RETORNO\]\([^)]*\)\. Conferir: se for a mesma peça, marcar 🚫 não comprar/);
    expect((p.txt.match(/Já comprada em outro card/g) || []).length).toBe(1); expect(linhasPecas(x)[3].match(/CONFERIR/g)).toHaveLength(1);   // um aviso só; a linha não ganha o aviso em dobro
    // nada do que já estava comprado/recebido se perde ou duplica; a FO nova entra pendente
    semPerder(x, '✔ '); expect(itens(x, 'FORNECIMENTO')).toEqual(['✔ 5U0121253 RADIADOR']); expect(itens(x, 'FORNECIMENTO COMPLEMENTO')).toEqual(['☐ 5U0121407 CONDENSADOR']);
    expect(tela(x).totais.seg).toMatchObject({ aut: 810, comp: 810, nAut: 2, nComp: 2 });
    // reler o mesmo orçamento: nada novo (tudo "já pedida")
    const de2 = x.f.vdf_compararComplemento('t', x.c.shortLink, { oficina: OFICINA, fo: FO }, '');
    expect(de2).toMatchObject({ oficina: [], fo: [], jaTinha: 6 }); expect(de2.casadas).toEqual(['5U0941005', '5U0941006', PARA, GRADE]);
  });
  it('CORRIGIDO 31/12: o aviso do complemento pelo formulário não depende do que a tela manda (sem obs e sem jaEm no envio)', () => {
    const { x } = monta('ZZT9C33', { col: 'ENTREGUES', esqRecebido: true, foRecebido: true }); como(x, 'jeziel');
    const k = tela(x), r = x.f.vdf_compararComplemento('t', x.c.shortLink, { oficina: OFICINA, fo: FO }, '');
    const p = novos(x, () => ok(x.f.vdf_salvar('t', { shortLink: x.c.shortLink, dados: { ...k.dados, ordem: '9999' }, novo: { tipo: 'SEGURADORA', carro: 'GOL', cor: 'BRANCO', seguradora: 'PORTO' }, basePecas: k.basePecas,
      pecas: k.pecas.concat(r.oficina.map((q: any) => ({ codigo: q.codigo, descricao: q.descricao, tipos: q.tipos, qtd: q.qtd, complemento: true, particular: false, jaEm: { card: 'CARD FALSO', url: 'https://falso', item: 'ITEM FALSO' } }))), obs: '', fileIds: [], arquivos: [], complemento: { origem: 'SOMA', fo: r.fo, pareadas: [], atualizar: [], paraOficina: [], paraFo: [] } })));
    expect(p.txt).toMatch(/⚠️ \*\*Já comprada em outro card da placa:\*\* 5U0853651 GRADE DO RADIADOR = 5U0853651 GRADE DO RADIADOR — AVENIDA R\$ 220,00, recebida · \[ZZT9C33 GOL BRANCO RETORNO\]/);
    expect(p.txt).not.toMatch(/FALSO/); expect(p.txt).not.toMatch(/Já comprada[^\n]*PARACHOQUE/);
  });
});

// ───────────────────────────────── 4. KIT: COTAÇÃO INDISPONÍVEL DE UMA PEÇA DO KIT ─────────────────────────────────
// Especificação (27/10/2026): "Autorização: o kit é autorizado inteiro (todas as peças pelo kit) ou não é." Suspeita confirmada em
// 31/12: a "cotação indisponível" de UMA peça do kit tirava só a linha dela — a outra continuava autorizada pelo preço rateado e
// podia ser comprada sozinha; e, antes da autorização, a peça restante podia ser autorizada sozinha pelo kit (os membros eram
// contados pelas linhas que sobraram). CORRIGIDO 31/12: kit só sai inteiro, e kit desfeito não é autorizado nem comprado.
describe('4. kit: cotação indisponível de uma peça do kit', () => {
  const A = '5U0941005', B = '5U0941006', NA = '5U0941005 FAROL DIREITO', NB = '5U0941006 FAROL ESQUERDO';
  const novoKit = (placa: string) => {
    const { W, f } = mk({ patch: ROBO }); W.user('jeziel');
    ok(f.vdf_salvar('t', pedido(placa, 'SEGURADORA', 'HDI', [{ codigo: A, descricao: 'FAROL DIREITO', tipos: ['ORIGINAL'], qtd: '1' }, { codigo: B, descricao: 'FAROL ESQUERDO', tipos: ['ORIGINAL'], qtd: '1' }])));
    const c: any = Object.values(W.cards)[0], x = { W, f, c } as X; ordemAutorizada(c); como(x, 'comprasunity');
    ok(cotar(x, [], { kits: [{ chaves: [A, B], fornecedor: 'IMPERIAL', valor: '800,00', dias: '3' }] })); expect(lista(x)).toBe('PENDENTE AUTORIZAR');
    return x;
  };
  const indisp = (x: X, itens: object[]) => x.f.vdf_cotacaoIndisponivel('t', { shortLink: x.c.shortLink, itens });
  const it1 = (chave: string, nova: object | null = null) => ({ chave, fornecedor: 'IMPERIAL', valor: 400, motivo: 'acabou no fornecedor', nova });
  const KIT = /^Kit IMPERIAL R\$ 800,00 \(2 peças\): o kit só vale inteiro\. Marque a cotação indisponível também em 5U0941006 FAROL ESQUERDO, com o motivo, e envie tudo junto\. Nada foi gravado\.$/;

  it('kit já autorizado: indisponível de UMA peça é recusada (nada gravado); as duas juntas passam; a peça restante não fica comprável sozinha', () => {
    const x = novoKit('ZZT9K41'); como(x, 'timweslley');
    expect(ok(autorizar(x, { escolhas: [{ chave: A, fornecedor: 'IMPERIAL', valor: 400 }, { chave: B, fornecedor: 'IMPERIAL', valor: 400 }] })).lista).toBe('AUTORIZADO COMPRA');
    como(x, 'comprasunity'); const antes = completa(x), n = x.W.comentarios.length;
    const r = indisp(x, [it1(A)]); expect(r.ok).toBe(false); expect(r.faltas).toHaveLength(1); expect(r.faltas[0]).toMatch(KIT);
    expect(completa(x)).toBe(antes); expect(x.W.comentarios.length).toBe(n); expect(lista(x)).toBe('AUTORIZADO COMPRA');
    // a outra peça marcada sem motivo não conta
    expect(indisp(x, [it1(A), { ...it1(B), motivo: '' }]).ok).toBe(false); expect(completa(x)).toBe(antes);
    // as duas juntas: sai o kit inteiro; com cotação nova só para uma, o card volta para cotação (falta cotar a outra)
    const p = novos(x, () => ok(indisp(x, [it1(A, { fornecedor: 'ZULU', valor: '450,00', dias: '2' }), it1(B)])));
    expect(p.r).toMatchObject({ n: 2, nova: true, semNova: 1, lista: 'EM COTAÇÃO' }); expect(completa(x)).toMatch(/INDISPONÍVEL: IMPERIAL - 5U0941005 FAROL DIREITO - R\$ 400,00 - acabou no fornecedor\nINDISPONÍVEL: IMPERIAL - 5U0941006 FAROL ESQUERDO - R\$ 400,00 - acabou no fornecedor/);
    expect(tela(x).autorizadas).toEqual([]); expect(tela(x).cotacoes.cotacoes.map((q: any) => q.chave + ' ' + q.fornecedor)).toEqual([A + ' ZULU']);
    expect(comprar(x, [{ chave: B, fornecedor: 'IMPERIAL', valor: 400 }], { parcial: true }).ok).toBe(false); expect(checklists(x)).not.toContain('PAGAS');
  });
  const autKit = (x: X) => { como(x, 'timweslley'); ok(autorizar(x, { escolhas: [{ chave: A, fornecedor: 'IMPERIAL', valor: 400 }, { chave: B, fornecedor: 'IMPERIAL', valor: 400 }] })); como(x, 'comprasunity'); };
  it('3ª rodada (M2): kit só se compra inteiro — uma peça sozinha é recusada; as duas no mesmo envio passam', () => {
    const x = novoKit('ZZT9K42'); como(x, 'timweslley');
    // uma só pelo kit: a regra de sempre da autorização
    expect(autorizar(x, { escolhas: [{ chave: A, fornecedor: 'IMPERIAL', valor: 400 }] }).faltas.join()).toMatch(/Kit IMPERIAL R\$ 800,00 cobre .*autorize todas essas peças pelo kit/);
    autKit(x);
    // é o que a tela fazia no mesmo "Enviar compra" com A marcada indisponível: grava antes a compra de B como parcial
    const r = comprar(x, [{ chave: B, fornecedor: 'IMPERIAL', valor: 400 }], { parcial: true });
    expect(r.ok).toBe(false); expect(r.faltas).toHaveLength(1);
    expect(r.faltas[0]).toBe('compra 1 (' + NB + '): esta cotação é do kit IMPERIAL R$ 800,00 (2 peças) — o kit só se compra inteiro. Marque também a compra de ' + NA + ' pelo kit, neste mesmo envio. Se alguma peça do kit não está mais disponível, abra "cotação autorizada indisponível" em todas as peças do kit.');
    expect(checklists(x)).not.toContain('PAGAS'); expect(lista(x)).toBe('AUTORIZADO COMPRA');
    // as duas juntas: compra feita
    expect(ok(comprar(x, [{ chave: A, fornecedor: 'IMPERIAL', valor: 400 }, { chave: B, fornecedor: 'IMPERIAL', valor: 400 }])).lista).toBe('FALTA CHEGAR');
    expect(itens(x, 'PAGAS')).toEqual(['☐ ' + NA + ' - IMPERIAL - R$ 400,00', '☐ ' + NB + ' - IMPERIAL - R$ 400,00']);
  });
  it('3ª rodada (M2): com uma peça do kit já comprada (card de antes da regra), a outra é comprada sozinha ou fica indisponível sozinha', () => {
    const x = novoKit('ZZT9K46'); autKit(x);
    x.c.checklists.push({ id: 'pg', name: 'PAGAS', checkItems: [{ id: 'pa', name: NA + ' - IMPERIAL - R$ 400,00', state: 'incomplete' }] });
    expect(ok(indisp(x, [it1(B)])).n).toBe(1);
    const y = novoKit('ZZT9K47'); autKit(y);
    y.c.checklists.push({ id: 'pg', name: 'PAGAS', checkItems: [{ id: 'pa', name: NA + ' - IMPERIAL - R$ 400,00', state: 'incomplete' }] });
    ok(comprar(y, [{ chave: B, fornecedor: 'IMPERIAL', valor: 400 }])); expect(itens(y, 'PAGAS')).toHaveLength(2);
  });
  // estado que o fluxo antigo deixava: A indisponível (com ou sem cotação nova), B ainda "autorizada" pelo kit
  const DESF = (x: X, placa: string, nova = true) => completa(x).replace(/ZZT9K4\d/g, placa) + '\n\n**AUTORIZAÇÃO 29/12/2026 09:00 - X**\nAUTORIZADO: IMPERIAL - ' + NA + ' - R$ 400,00\nAUTORIZADO: IMPERIAL - ' + NB + ' - R$ 400,00' +
    '\n\n**RECOTAÇÃO 30/12/2026 - X**\nINDISPONÍVEL: IMPERIAL - ' + NA + ' - R$ 400,00 - acabou' + (nova ? '\n**ZULU**\n' + NA + ' - R$ 450,00 - 2 dias úteis' : '');
  const antigo = (placa: string, col: string, nova = true) => { const x0 = novoKit('ZZT9K43'), c = x0.W.novoCard(placa + ' GOL BRANCO HDI', DESF(x0, placa, nova), col), x = { W: x0.W, f: x0.f, c } as X; ordemAutorizada(c); x.W.props['VDF_AUT_ENV_' + c.id] = '29/12/2026 09:00'; return x; };
  it('3ª rodada (M1): kit desfeito pelo fluxo antigo — a diretoria autoriza só A (sem recusa) e B deixa de estar autorizada, com comentário', () => {
    const x = antigo('ZZT9K51', 'PENDENTE AUTORIZAR'); como(x, 'timweslley');
    expect(tela(x).autorizadas.map((a: any) => a.chave + ' ' + a.fornecedor)).toEqual([B + ' IMPERIAL']);
    const p = novos(x, () => ok(autorizar(x, { escolhas: [{ chave: A, fornecedor: 'ZULU', valor: 450 }] })));
    // B: a autorização pelo kit sai, a linha do kit deixa de ser cotação, e o card volta para cotação (A segue autorizada)
    expect(tela(x).autorizadas.map((a: any) => a.chave + ' ' + a.fornecedor)).toEqual([A + ' ZULU']);
    expect(tela(x).cotacoes.cotacoes.map((q: any) => q.chave + ' ' + q.fornecedor)).toEqual([A + ' ZULU']);
    expect(completa(x)).toMatch(/INDISPONÍVEL: IMPERIAL - 5U0941006 FAROL ESQUERDO - R\$ 400,00 - kit desfeito, a cotação de outra peça do kit não está mais disponível\nAUTORIZADO: ZULU - 5U0941005 FAROL DIREITO - R\$ 450,00/);
    expect(p.r.lista).toBe('EM COTAÇÃO'); expect(lista(x)).toBe('EM COTAÇÃO');
    expect(p.txt).toContain('\n🧩 **Kit desfeito** — ' + NB + ': estava autorizada pelo kit IMPERIAL R$ 800,00 (2 peças), que não vale mais: a cotação de outra peça do kit não está mais disponível. A autorização dela pelo kit foi retirada — a peça precisa de nova cotação e nova autorização (verificar compra do item ' + NB + ').');
    expect(p.txt).toMatch(/⏳ Aguarda: cotação do comprador: 5U0941006 FAROL ESQUERDO/);
    // A já pode ser comprada (card em EM COTAÇÃO com autorização enviada); B espera a cotação nova e a autorização
    como(x, 'comprasunity'); ok(comprar(x, [{ chave: A, fornecedor: 'ZULU', valor: 450, dias: 2 }], { parcial: true })); expect(itens(x, 'PAGAS')).toEqual(['☐ ' + NA + ' - ZULU - R$ 450,00']);
    ok(cotar(x, [{ chave: B, fornecedor: 'ZULU', tipo: '', marca: '', valor: '460,00', dias: '2' }]));
    como(x, 'timweslley'); ok(autorizar(x, { escolhas: [{ chave: B, fornecedor: 'ZULU', valor: 460 }] })); expect(lista(x)).toBe('AUTORIZADO COMPRA');
  });
  it('3ª rodada (M1): escolher AGORA a linha de um kit desfeito continua recusado; B com outra cotação espera nova autorização', () => {
    const x = antigo('ZZT9K52', 'PENDENTE AUTORIZAR'); como(x, 'timweslley');
    const a = autorizar(x, { escolhas: [{ chave: A, fornecedor: 'ZULU', valor: 450 }, { chave: B, fornecedor: 'IMPERIAL', valor: 400 }] });
    expect(a.ok).toBe(false); expect(a.faltas.join()).toMatch(/^Kit IMPERIAL R\$ 800,00 era de 2 peças e a cotação de uma delas não está mais disponível — o kit só vale inteiro\. Para 5U0941006 FAROL ESQUERDO, escolha outra cotação \(ou peça uma cotação nova ao comprador\)\.$/);
    expect(completa(x)).not.toMatch(/kit desfeito/);
    // B tem outra cotação (avulsa): a autorização pelo kit sai e o card fica onde está, esperando a escolha de B
    como(x, 'comprasunity'); ok(cotar(x, [{ chave: B, fornecedor: 'ZULU', tipo: '', marca: '', valor: '460,00', dias: '2' }], { parcial: true }));
    como(x, 'timweslley'); const p = novos(x, () => ok(autorizar(x, { escolhas: [{ chave: A, fornecedor: 'ZULU', valor: 450 }] })));
    expect(lista(x)).toBe('PENDENTE AUTORIZAR'); expect(p.txt).toMatch(/🧩 \*\*Kit desfeito\*\* — 5U0941006 FAROL ESQUERDO/); expect(p.txt).toMatch(/⏳ Aguarda: nova autorização \(kit desfeito\): 5U0941006 FAROL ESQUERDO/);
    expect(tela(x).autorizadas.map((q: any) => q.chave + ' ' + q.fornecedor)).toEqual([A + ' ZULU']);
    expect(ok(autorizar(x, { escolhas: [{ chave: B, fornecedor: 'ZULU', valor: 460 }] })).lista).toBe('AUTORIZADO COMPRA');
  });
  for (const col of ['PENDENTE AUTORIZAR', 'AUTORIZADO COMPRA']) for (const nova of [true, false]) it('4ª rodada (M1): "Enviar autorização" SEM escolha nova com órfã de kit desfeito — ok, comentário e EM COTAÇÃO (' + col + ', A ' + (nova ? 'com' : 'sem') + ' cotação nova)', () => {
    const x = antigo('ZZT9S' + (col[0] === 'P' ? '1' : '2') + (nova ? '1' : '2'), col, nova); como(x, 'timweslley');
    const p = novos(x, () => ok(autorizar(x, { escolhas: [] })));
    expect(completa(x)).toMatch(/INDISPONÍVEL: IMPERIAL - 5U0941006 FAROL ESQUERDO - R\$ 400,00 - kit desfeito/);
    expect(tela(x).autorizadas).toEqual([]); expect(lista(x)).toBe('EM COTAÇÃO'); expect(p.r.lista).toBe('EM COTAÇÃO');
    expect(p.txt).toContain('✏️ **AUTORIZAÇÃO** — '); expect(p.txt).toContain(' · nenhuma peça autorizada neste envio → **EM COTAÇÃO**'); expect(p.txt).not.toMatch(/AUTORIZADO\*\* — .* 0 peça/);
    expect(p.txt).toContain('🧩 **Kit desfeito** — ' + NB); expect(p.txt).toMatch(/⏳ Aguarda: cotação do comprador: [^\n]*5U0941006 FAROL ESQUERDO/);
    // enviar de novo não repete nada: a descrição não ganha outra linha de kit desfeito
    autorizar(x, { escolhas: [] }); expect(completa(x).match(/kit desfeito/g)).toHaveLength(1);
  });
  it('4ª rodada (a): quem não pode autorizar a peça órfã não tira a autorização dela nem move o card', () => {
    const x0 = novoKit('ZZT9K43'), desc = DESF(x0, 'ZZT9S31').replace('2. 5U0941006 | FAROL ESQUERDO | ORIGINAL', '2. 5U0941006 | FAROL ESQUERDO | ORIGINAL\n3. 5U0807217 | PARACHOQUE | ORIGINAL | PARTICULAR @jeziel') + '\n**ZULU**\n5U0807217 PARACHOQUE - R$ 300,00 - 2 dias úteis';
    const c = x0.W.novoCard('ZZT9S31 GOL BRANCO HDI', desc, 'PENDENTE AUTORIZAR'), x = { W: x0.W, f: x0.f, c } as X; ordemAutorizada(c); x.W.props['VDF_AUT_ENV_' + c.id] = '29/12/2026 09:00';
    como(x, 'jeziel'); const r = autorizar(x, { escolhas: [{ chave: '5U0807217', fornecedor: 'ZULU', valor: 300 }] });
    expect(r.ok, JSON.stringify(r)).toBe(true); expect(completa(x)).not.toMatch(/kit desfeito/); expect(lista(x)).not.toBe('EM COTAÇÃO');
    expect(tela(x).autorizadas.map((a: any) => a.chave)).toContain(B);
    // a diretoria, que pode, trata a órfã no envio dela
    como(x, 'timweslley'); ok(autorizar(x, { escolhas: [] })); expect(completa(x)).toMatch(/kit desfeito/);
  });
  it('3ª rodada (M1): peça de kit desfeito já comprada não perde a autorização; "Salvar parcial" não mexe', () => {
    const x = antigo('ZZT9K53', 'PENDENTE AUTORIZAR'); como(x, 'timweslley');
    ok(autorizar(x, { escolhas: [{ chave: A, fornecedor: 'ZULU', valor: 450 }], parcial: true })); expect(completa(x)).not.toMatch(/kit desfeito/);
    x.c.checklists.push({ id: 'pg', name: 'PAGAS', checkItems: [{ id: 'pb', name: NB + ' - IMPERIAL - R$ 400,00', state: 'incomplete' }] });
    ok(autorizar(x, { escolhas: [{ chave: A, fornecedor: 'ZULU', valor: 450 }] })); expect(completa(x)).not.toMatch(/kit desfeito/);
    expect(tela(x).autorizadas.map((q: any) => q.chave).sort()).toEqual([A, B]);
  });
  it('3ª rodada: kit desfeito já em AUTORIZADO COMPRA — a compra da peça que sobrou é recusada com a saída que a tela oferece', () => {
    const z = antigo('ZZT9K45', 'AUTORIZADO COMPRA', false); como(z, 'comprasunity');
    const b = comprar(z, [{ chave: B, fornecedor: 'IMPERIAL', valor: 400 }], { parcial: true });
    expect(b.ok).toBe(false); expect(b.faltas[0]).toBe('compra 1 (' + NB + '): esta cotação é parte do kit IMPERIAL R$ 800,00 (2 peças) e a cotação de outra peça do kit não está mais disponível — o kit só vale inteiro. Abra "cotação autorizada indisponível" nesta peça e lance a cotação nova, com o preço só dela.');
    expect(checklists(z)).not.toContain('PAGAS');
    // a saída: indisponível da que sobrou (sozinha — é o que resta do kit)
    expect(ok(indisp(z, [it1(B)])).lista).toBe('EM COTAÇÃO');
  });
  it('3ª rodada (pequeno): kit órfão SEM autorização — a recusa da compra manda lançar outra cotação (a tela não tem o botão de indisponível aí)', () => {
    const x0 = novoKit('ZZT9K43'), desc = completa(x0).replace(/ZZT9K43/g, 'ZZT9K54') + '\n\n**RECOTAÇÃO 30/12/2026 - X**\nINDISPONÍVEL: IMPERIAL - ' + NA + ' - R$ 400,00 - acabou\n**ZULU**\n' + NA + ' - R$ 450,00 - 2 dias úteis';
    const c = x0.W.novoCard('ZZT9K54 GOL BRANCO HDI', desc, 'PENDENTE AUTORIZAR'), x = { W: x0.W, f: x0.f, c } as X; ordemAutorizada(c); como(x, 'comprasunity');
    const r = comprar(x, [{ chave: B, fornecedor: 'IMPERIAL', valor: 400, just: 'urgente, cliente esperando' }], { parcial: true });
    expect(r.ok).toBe(false); expect(r.faltas[0]).toBe('compra 1 (' + NB + '): esta cotação é parte do kit IMPERIAL R$ 800,00 (2 peças) e a cotação de outra peça do kit não está mais disponível — o kit só vale inteiro. Lance outra cotação para esta peça na aba Cotação, com o preço só dela.');
  });
  it('3ª rodada (M3): kit autorizado e a outra peça saiu do pedido (removida ou 🚫) — texto próprio na compra e na autorização', () => {
    const TXT = 'compra 1 (' + NA + '): esta cotação é parte do kit IMPERIAL R$ 800,00 (2 peças) e outra peça do kit saiu do pedido (foi removida ou marcada 🚫 não comprar) — o kit só vale inteiro. Abra "cotação autorizada indisponível" nesta peça e lance a cotação nova, com o preço só dela.';
    // removida do pedido pela diretoria
    const x = novoKit('ZZT9K55'); autKit(x); como(x, 'timweslley'); const k = tela(x);
    ok(x.f.vdf_salvar('t', pedido('ZZT9K55', 'SEGURADORA', 'HDI', k.pecas.filter((q: any) => q.chave !== B), { shortLink: x.c.shortLink, basePecas: k.basePecas, orcamento: undefined })));
    como(x, 'comprasunity'); const r = comprar(x, [{ chave: A, fornecedor: 'IMPERIAL', valor: 400 }], { parcial: true });
    expect(r.ok).toBe(false); expect(r.faltas[0]).toBe(TXT); expect(checklists(x)).not.toContain('PAGAS');
    // a saída funciona: indisponível de A sozinha, com a cotação nova
    expect(ok(indisp(x, [it1(A, { fornecedor: 'IMPERIAL', valor: '430,00', dias: '3' })])).n).toBe(1);
    // marcada 🚫 depois de autorizada (a própria marcação é recusada enquanto A estiver pelo kit: regra de sempre)
    const y = novoKit('ZZT9K56'); autKit(y); como(y, 'timweslley');
    expect(autorizar(y, { marcas: [{ chave: B, naoComprar: true, motivo: 'cliente desistiu da peça' }] }).faltas.join()).toMatch(/Kit IMPERIAL R\$ 800,00 cobre .*autorize todas essas peças pelo kit, ou escolha outra cotação para cada uma/);
    // escolher AGORA o kit para A com B fora do pedido: recusa com o texto de "saiu do pedido"
    const w = novoKit('ZZT9K57'); como(w, 'timweslley'); const kw = tela(w);
    ok(w.f.vdf_salvar('t', pedido('ZZT9K57', 'SEGURADORA', 'HDI', kw.pecas.filter((q: any) => q.chave !== B), { shortLink: w.c.shortLink, basePecas: kw.basePecas, orcamento: undefined })));
    expect(autorizar(w, { escolhas: [{ chave: A, fornecedor: 'IMPERIAL', valor: 400 }] }).faltas.join()).toBe('Kit IMPERIAL R$ 800,00 era de 2 peças e outra peça do kit saiu do pedido (foi removida ou marcada 🚫 não comprar) — o preço do kit não vale para ' + NA + ' sem ela. Escolha outra cotação (ou peça uma cotação nova ao comprador).');
  });
});

// ─────────────────────────────────── 5. TELA (camada 2.0 / AJUSTES_FLUXO): kit partido e selo ───────────────────────────────────
describe('5. tela (camada 2.0): aviso do kit partido antes de enviar e selo de cotação única', () => {
  const html = fsTela.readFileSync(new URL('../../apps-script/Formulario.html', import.meta.url), 'utf8');
  const trecho = (ini: string, fim: string) => { const a = html.indexOf(ini), b = html.indexOf(fim, a); expect(a).toBeGreaterThan(0); expect(b).toBeGreaterThan(a); return html.slice(a, b + fim.length); };
  const K = { id: 'K1', total: 800, n: 2 }, cotA = [{ chave: 'A', fornecedor: 'IMPERIAL', valor: 400, kit: K }, { chave: 'A', fornecedor: 'ZULU', valor: 450 }], cotB = [{ chave: 'B', fornecedor: 'IMPERIAL', valor: 400, kit: K }, { chave: 'B', fornecedor: 'ZULU', valor: 460 }];
  const AUT = (ch: string) => ({ chave: ch, fornecedor: 'IMPERIAL', valor: 400 });
  it('3ª rodada (M2, tela): peça do kit marcada indisponível + outra do mesmo kit marcada para comprar = aviso; fora disso, nada', () => {
    const kitPartido = new Function(trecho('function kitPartido(itens) {', '\n  }\n') + '; return kitPartido;')() as (l: any[]) => any[];
    const a = { aberta: true, aut: AUT('A'), cots: cotA, sel: '' }, b = { aberta: false, aut: AUT('B'), cots: cotB, sel: '0' };
    const r = kitPartido([a, b]); expect(r).toHaveLength(1); expect(r[0]).toMatchObject({ id: 'K1', forn: 'IMPERIAL', total: 800, n: 2 }); expect(r[0].ind).toEqual([a]); expect(r[0].comprar).toEqual([b]);
    expect(kitPartido([a, { ...b, aberta: true, sel: '' }])).toEqual([]);            // as duas indisponíveis: é a saída certa
    expect(kitPartido([{ ...a, aberta: false, sel: '0' }, b])).toEqual([]);           // as duas compradas pelo kit
    expect(kitPartido([a, { ...b, sel: '1' }])).toEqual([]);                          // a outra comprada por cotação avulsa
    expect(kitPartido([a, { ...b, sel: '' }])).toEqual([]);                           // a outra sem compra marcada
    expect(kitPartido([{ ...a, aut: { chave: 'A', fornecedor: 'ZULU', valor: 450 } }, b])).toEqual([]);   // a indisponível não estava pelo kit
    expect(kitPartido([{ ...a, aut: null }, b])).toEqual([]);
    // o gancho do envio chama o aviso antes de qualquer outra pergunta da compra, nos dois botões, e o texto não repete a regra do servidor
    expect(html).toContain("if (k === 'compra') { var kp = []; try { kp = kitPartidoTela(); } catch (x) {} if (kp.length) { e.preventDefault(); e.stopImmediatePropagation(); return perguntaKitPartido(bt, kp); } }");
    expect(html.indexOf('return perguntaKitPartido(bt, kp)')).toBeLessThan(html.indexOf('return perguntaIndisp(bt, li)'));
    expect(html).toContain(": o kit só se compra inteiro</p>"); expect(html).toContain("como indisponíveis</button><button type=\"button\" class=\"secundario\" id=\"v2afKitPNao\">Cancelar</button>");
    expect(html.indexOf('function kitPartido(itens) {')).toBeGreaterThan(html.indexOf('CAMADA 2.0 — AJUSTES DO FLUXO'));   // só na camada 2.0
  });
  it('3ª rodada (pequeno): cotação única que é linha de kit não ganha o selo "menor preço"; com duas, a regra do kit continua', () => {
    const selo = new Function(trecho('function seloMenorKit(orig, ref)', '\n  }\n') + '; return seloMenorKit;')() as (o: any, r: any) => (l: any[]) => (q: any, t?: boolean) => string;
    const classico = (l: any[]) => (l.length < 2 ? () => '' : (q: any, t?: boolean) => { const m = Math.min(...l.map((x) => x.valor)); return q.valor === m ? (t ? ' 💲menor preço' : '<span class="selo preco">💲 menor preço</span>') : ''; });
    const f = selo(classico, () => ({ A: { v: 400, kit: 'K1' } }));
    expect(f([cotA[0]])(cotA[0])).toBe(''); expect(f([cotA[0]])(cotA[0], true)).toBe('');
    expect(f(cotA)(cotA[0])).toContain('menor preço'); expect(f(cotA)(cotA[1])).toBe('');
  });
});
