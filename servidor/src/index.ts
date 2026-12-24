/**
 * Compra de Peça — servidor próprio.
 * Rotas: GET /saude · HEAD|POST /trello/webhook · POST /tarefas/sincronizar · (fase 3) POST /api + login Google.
 * O Cloud Run só dá CPU durante uma requisição: todo trabalho (atualizar card, sincronizar) é feito DENTRO dela.
 */
import { estadoDelegacao, emailDaContaServico, tentarDelegacaoAgora } from './google/planilha.js';
import Fastify, { type FastifyRequest } from 'fastify';
import { CFG } from './config.js';
import { migrar, consulta } from './db.js';
import { assinaturaValida, guardarAcao, type AcaoTrello } from './trello/webhook.js';
import { guardarAcaoChecklist, estadoAcoesChecklist } from './trello/acoesChecklist.js';
import { garantirWebhook, chamadasTrello, trello } from './trello/api.js';
import { importarPlanilha } from './google/planilha.js';
import { conferirLeitores, lerAnexo, anexoLegivel, VERSAO_LEITOR, type AnexoCard } from './leitores/anexos.js';
import { classificar } from './leitores/leitura.js';
import { retratar, retratarTodos } from './retrato.js';
import { aquecerTrabalhadores, idDoQuadro, executarPost, executarLeituraPrincipal, executarGravacaoPrincipal, estadoPedido, executarTesteRemoto, LEITURAS_PRINCIPAL, ultimasExecucoes, ultimasExecucoesForm, usosDaMemoria, esquecerMemoria, estadoPropsPrincipal, resumoPendentes, refazerPropsPendentes, refazerPlanilhaPendentes, erroPlanilhaPendente, drenarPendencias, ehCardTesteDoPrincipal, rodarRobo, observacoesRobo, minutoRobo, testeDrive, compararRobo, tamanhoProps, resumoMemoria, pedirCicloRapido, estadoCicloRapido, batidaNoGoogle } from './gas/ponte.js';
import { atualizarCard, sincronizarQuadro, importarHistorico, lerMetaQuadro, mudaMetaQuadro, resumoEspelho } from './trello/espelho.js';

/* 21/10/2026 — últimas 24 h de ações do quadro principal recebidas pelo webhook, só o que o monitoramento precisa e nada
 * de dado de cliente: sem nome de card, sem texto de comentário (só o marcador do robô). Memória: zera a cada publicação. */
interface AtividadeResumida { em: string; tipo: string; quem: string; card: string; de?: string; para?: string; fechado?: boolean; marcador?: string }
const ATIVIDADE: AtividadeResumida[] = [];
const MARCADORES: Array<[RegExp, string]> = [
  [/ALTERA[ÇC][ÃA]O N[ÃA]O PERMITIDA/i, '🔒 ALTERAÇÃO NÃO PERMITIDA'], [/n[ãa]o pode ser movido/i, '🔒 O card não pode ser movido'],
  [/n[ãa]o volta/i, '🔒 Card que já passou da cotação não volta'], [/PE[ÇC]A NOVA/i, '🆕 PEÇA NOVA'], [/PE[ÇC]A SEM COTA[ÇC][ÃA]O/i, '🆕 PEÇA SEM COTAÇÃO'],
  [/Card em \*\*ENTREGUES|⏰/i, '⏰ lembrete'], [/Faturamento pendente/i, '🧾 Faturamento pendente'], [/Desarquivei|já \*\*faturado\*\*/i, '🧾 desarquivamento'],
  [/\*\*AUTORIZADO\*\*/, '✅ AUTORIZADO'], [/AUTORIZA[ÇC][ÃA]O PARCIAL/i, '💾 AUTORIZAÇÃO PARCIAL'], [/\*\*COTA[ÇC][ÃA]O\*\*/, '💰 COTAÇÃO'], [/COTA[ÇC][ÃA]O PARCIAL/i, '💾 COTAÇÃO PARCIAL'],
  [/\*\*COMPRA\*\*/, '🛒 COMPRA'], [/COMPRA CANCELADA/i, '❌ COMPRA CANCELADA'], [/\*\*RECEBIMENTO\*\*/, '📦 RECEBIMENTO'], [/\*\*RETIRADA\*\*/, '✋ RETIRADA'],
  [/ORÇAMENTO COMPLEMENTAR/i, '📄 ORÇAMENTO COMPLEMENTAR'], [/FALTA DADOS/i, '⚠️ FALTA DADOS'], [/↪️ Card →/, '↪️ Card →'], [/Anexo repetido/i, '🗑️ anexo repetido'],
  [/Encerrado sem peças/i, '🔒 Encerrado sem peças'], [/Compras do card antigo/i, '🔄 renomear PAGAS'], [/DEVOLU[ÇC][ÃA]O|devolvid/i, '↩️ devolução'],
];
function anotarAtividade(a: AcaoTrello): void {
  const d = (a.data || {}) as Record<string, any>;
  const x: AtividadeResumida = { em: a.date, tipo: a.type, quem: a.memberCreator?.username || '', card: d.card?.shortLink || '' };
  if (d.listBefore?.name && d.listAfter?.name) { x.de = d.listBefore.name; x.para = d.listAfter.name; }
  if (a.type === 'updateCard' && typeof d.card?.closed === 'boolean' && d.old && 'closed' in d.old) x.fechado = d.card.closed;
  if (a.type === 'commentCard') { const t = String(d.text || ''); x.marcador = (MARCADORES.find(([re]) => re.test(t)) || [null, 'comentário'])[1]; }
  if (a.type === 'updateCard' && !x.de && x.fechado === undefined) return;   // outras edições de card não interessam
  ATIVIDADE.push(x);
  const lim = Date.now() - 24 * 3_600_000;
  while (ATIVIDADE.length && Date.parse(ATIVIDADE[0].em) < lim) ATIVIDADE.shift();
  if (ATIVIDADE.length > 5000) ATIVIDADE.splice(0, ATIVIDADE.length - 5000);
}


/** ações que não mudam o card (o texto fica em trello_acao / view comentario) */
const SO_COMENTARIO = /^(commentCard|updateComment|deleteComment|addMemberToCard|removeMemberFromCard)$/;
/** retrato completo do quadro a cada 30 min, no máximo, aproveitando a chegada de uma ação */
const INTERVALO_SINC_MS = 30 * 60_000;
let sincEmAndamento: Promise<unknown> | null = null;
let ultimaSinc = 0;

async function sincronizarTudo(log: { error: (e: unknown, m: string) => void }, comHistorico: boolean) {
  if (sincEmAndamento) return sincEmAndamento;
  sincEmAndamento = (async () => {
    const quadro = await sincronizarQuadro(CFG.trello.quadro, CFG.permitirPrincipal);
    let historico: unknown = null;
    if (comHistorico) historico = await importarHistorico(CFG.trello.quadro, CFG.permitirPrincipal);
    // planilha do robô (descrição completa + eventos): erro aqui não derruba o resto
    let planilha: unknown = null;
    if (CFG.planilhaId) {
      try { planilha = await importarPlanilha(CFG.planilhaId); } catch (e) { planilha = { erro: (e as Error).message }; }
    }
    ultimaSinc = Date.now();
    return { quadro, historico, planilha };
  })().catch((e) => { log.error(e, 'sincronização falhou'); throw e; }).finally(() => { sincEmAndamento = null; });
  return sincEmAndamento;
}

function trelloPronto(): boolean {
  return !!(CFG.bancoUrl && CFG.trello.chave && CFG.trello.token);
}

/** Usuário da diretoria dono deste token do Trello ('' = não é). Sem token NÃO cai no token do robô. */
async function diretoriaDoToken(token: unknown): Promise<string> {
  if (!token || String(token).length < 20) return '';
  const lista = (process.env.EXPORTAR_USUARIOS || 'timweslley,comercialunity,christianfarias23').toLowerCase().split(/[,;\s]+/).filter(Boolean);
  try { const me = await trello<{ username: string }>('/members/me', { token: String(token), query: { fields: 'username' }, tentativas: 1 }); const u = String(me.username || '').toLowerCase(); return lista.includes(u) ? u : ''; } catch { return ''; }
}
/** 24/12/2026 (revisão): rotas que gravam em card, leem anexo ou mandam e-mail com a conta do robô pedem o login da diretoria
 *  (cabeçalho Authorization: Bearer <token do Trello>); o endereço do servidor é público. */
async function ehDiretoria(req: FastifyRequest): Promise<boolean> { return !!(await diretoriaDoToken(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''))); }
const SO_DIRETORIA = { ok: false, erro: 'só a diretoria (Authorization: Bearer <token do Trello>)' };
/** O número do pedido abre a resposta guardada dele (vdf_estadoPedido): não aparece no diagnóstico público. */
const semRid = <T extends { rid?: string }>(e: T): Omit<T, 'rid'> => { const { rid: _r, ...resto } = e; return resto; };

const INICIO = Date.now();
const VERSAO = process.env.GIT_SHA || process.env.K_REVISION || 'dev';
/** o que aconteceu na subida (aparece no /saude) */
const ESTADO = { migracao: 'não rodou', webhook: 'não configurado', webhookRobo: 'não configurado' };
/** resolve quando as migrações terminam (a /api espera: o trabalhador lê tabelas criadas por elas) */
let bancoPronto!: () => void;
const BANCO_PRONTO = new Promise<void>((ok) => { bancoPronto = ok; });

export function criarApp() {
  // 03/11/2026 (DPJ2D42, Weslley: "colei a foto e o robô nem anexou"): o limite padrão do Fastify é 1 MB — foto de celular
  // colada no formulário (base64 de ~1,3× o arquivo) voltava 413 e o formulário seguia sem o anexo. O formulário aceita
  // arquivos até 15 MB; em base64 + JSON dá ~21 MB.
  const app = Fastify({ logger: { level: process.env.LOG_NIVEL || 'info' }, bodyLimit: 22 * 1024 * 1024 });

  // o webhook precisa do corpo cru (texto) para conferir a assinatura
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, corpo, done) => done(null, corpo));
  // o formulário manda text/plain (assim o navegador não faz a consulta prévia de CORS)
  app.addContentTypeParser('text/plain', { parseAs: 'string' }, (_req, corpo, done) => done(null, corpo));

  app.get('/saude', async () => {
    let banco = 'sem DATABASE_URL';
    let acoes: { recebidas: number; ultima: string | null; ultimoTipo: string | null } | null = null;
    let espelho: unknown = null;
    if (CFG.bancoUrl) {
      try { await consulta('SELECT 1'); banco = 'ok'; } catch (e) { banco = 'erro: ' + (e as Error).message; }
      if (banco === 'ok') {
        try {
          const [r] = await consulta<{ total: string; ultima: string | null; ultimo_tipo: string | null }>(
            `SELECT count(*)::text AS total, max(recebida_em)::text AS ultima,
                    (SELECT tipo FROM trello_acao ORDER BY recebida_em DESC LIMIT 1) AS ultimo_tipo FROM trello_acao`);
          acoes = { recebidas: Number(r.total), ultima: r.ultima, ultimoTipo: r.ultimo_tipo };
          espelho = await resumoEspelho();
          // 17/10/2026: gravações do principal pelo servidor — o que falhou ao devolver ao Apps Script / à planilha
          const [pend] = await consulta<{ props: string; planilha: string }>(`SELECT count(*) FILTER (WHERE nome LIKE 'props_pendentes_%' AND em < now() - interval '3 minutes')::text AS props,
            count(*) FILTER (WHERE nome LIKE 'planilha_pendente_%')::text AS planilha FROM guardado`).catch(() => [] as Array<{ props: string; planilha: string }>);
          if (pend) (espelho as Record<string, unknown>) && Object.assign(espelho as Record<string, unknown>, { pendentesGravacao: { props: Number(pend.props), planilha: Number(pend.planilha) } });
        } catch { /* tabela ainda não existe */ }
      }
    }
    const falta = [
      !CFG.bancoUrl && 'DATABASE_URL',
      !CFG.trello.chave && 'TRELLO_KEY',
      !CFG.trello.token && 'TRELLO_TOKEN',
      !CFG.trello.segredo && 'TRELLO_SEGREDO',
      !CFG.urlPublica && 'URL_PUBLICA',
    ].filter(Boolean);
    return {
      google: estadoDelegacao(), ok: true, versao: VERSAO, modo: CFG.modo, quadro: CFG.trello.quadro, banco, migracao: ESTADO.migracao, webhook: ESTADO.webhook, acoes, espelho,
      falta, chamadasTrello: chamadasTrello(), ativoHaSeg: Math.round((Date.now() - INICIO) / 1000) };
  });

  app.head('/trello/webhook', async (_req, resp) => { resp.code(200).send(); });

  app.post('/trello/webhook', async (req, resp) => {
    const corpo = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
    const url = CFG.urlPublica.replace(/\/$/, '') + '/trello/webhook';
    if (!assinaturaValida(corpo, url, req.headers['x-trello-webhook'] as string | undefined, CFG.trello.segredo)) {
      req.log.warn('webhook com assinatura inválida');
      return resp.code(401).send({ ok: false });
    }
    let dados: { action?: AcaoTrello };
    try { dados = JSON.parse(corpo); } catch { return resp.code(400).send({ ok: false }); }
    const a = dados.action;
    if (a?.id) {
      guardarAcaoChecklist(a);   // item apagado/renomeado: só o webhook conta (06/11/2026)
      try {
        const nova = await guardarAcao(a, 'webhook', CFG.trello.quadro);
        req.log.info({ acao: a.type, card: a.data?.card?.id, nova }, 'ação do Trello');
        if (nova && trelloPronto()) {
          // espelho: relê o que a ação mudou (dentro da requisição — é quando o Cloud Run dá CPU)
          if (mudaMetaQuadro(a.type)) { esquecerMemoria(); await lerMetaQuadro(CFG.trello.quadro, CFG.permitirPrincipal, true); }
          const cardId = a.data?.card?.id;
          if (cardId && !SO_COMENTARIO.test(a.type)) {
            await atualizarCard(cardId, CFG.trello.quadro, CFG.permitirPrincipal);
            // versão 2.0: retrato do pedido no banco, em paralelo ao Trello (falha aqui não atrapalha o webhook)
            await retratar(cardId).catch((e) => req.log.warn(e, 'retrato'));
          }
          if (Date.now() - ultimaSinc > INTERVALO_SINC_MS) await sincronizarTudo(req.log, false);
          await consulta(`UPDATE trello_acao SET processada_em = now() WHERE id = $1`, [a.id]);
        }
      } catch (e) {
        req.log.error(e, 'falha ao processar ação');   // responde 200 mesmo assim: o Trello não deve desativar o webhook
      }
    }
    return { ok: true };
  });

  /**
   * 19/10/2026: webhook do quadro PRINCIPAL só para acordar o robô (não guarda a ação nem o conteúdo do card).
   * Responde na hora; o ciclo roda depois (CPU sempre ligada no Cloud Run).
   */
  app.head('/trello/robo', async (_req, resp) => { resp.code(200).send(); });
  app.post('/trello/robo', async (req, resp) => {
    const corpo = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
    const url = CFG.urlPublica.replace(/\/$/, '') + '/trello/robo';
    if (!assinaturaValida(corpo, url, req.headers['x-trello-webhook'] as string | undefined, CFG.trello.segredo)) return resp.code(401).send({ ok: false });
    try { const a = (JSON.parse(corpo) as { action?: AcaoTrello }).action; if (a?.data?.card?.id) { pedirCicloRapido(); anotarAtividade(a); guardarAcaoChecklist(a); } } catch { /* corpo inválido: ignora */ }
    return { ok: true };
  });
  app.get('/tarefas/robo/rapido', async () => ({ ok: true, webhook: ESTADO.webhookRobo, ...estadoCicloRapido(), acoesChecklist: estadoAcoesChecklist() }));
  /** 21/10/2026 — atividade recente do quadro principal SEM dados de cliente (para o monitoramento quando o conector do
   *  Trello falha): tipo, quem, card (shortLink), coluna de/para, marcador do comentário do robô. ?horas=1 (máx. 24). */
  app.get('/tarefas/robo/atividade', async (req) => {
    const horas = Math.min(24, Math.max(0.1, Number((req.query as Record<string, string>)?.horas || 1)));
    const desde = Date.now() - horas * 3_600_000;
    return { ok: true, horas, guardadoDesde: ATIVIDADE[0]?.em || null, acoes: ATIVIDADE.filter((x) => Date.parse(x.em) >= desde) };
  });
  app.get('/tarefas/robo/batida', async () => batidaNoGoogle());

  /**
   * Retrato completo do quadro (+ histórico de ações com ?historico=1). Só LÊ o Trello e grava no banco;
   * no máximo uma vez a cada 2 minutos. Usado depois de publicar e por um agendador (fase 1, parte 2).
   */
  app.post('/tarefas/sincronizar', async (req, resp) => {
    if (!trelloPronto()) return resp.code(503).send({ ok: false, erro: 'falta configuração (ver /saude)' });
    if (!sincEmAndamento && Date.now() - ultimaSinc < 2 * 60_000) return resp.code(429).send({ ok: false, erro: 'sincronizado há menos de 2 minutos' });
    const historico = (req.query as Record<string, string>)?.historico === '1';
    try {
      const r = await sincronizarTudo(req.log, historico);
      return { ok: true, ...(r as object) };
    } catch (e) {
      return resp.code(500).send({ ok: false, erro: (e as Error).message });
    }
  });

  /**
   * Fase 3 — o formulário: mesmo pedido que ia ao Apps Script ({fn, args, rid}), mesma resposta ({ok, r} | {ok:false, erro}).
   * Quem responde é o próprio código do robô (recursos/formulario.gs.js) rodando com os serviços do Google imitados.
   */
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type' };
  app.options('/api', async (_req, resp) => resp.headers(cors).code(204).send());
  app.post('/api', async (req, resp) => {
    resp.headers(cors).type('application/json; charset=utf-8');
    if (!trelloPronto()) return JSON.stringify({ ok: false, erro: 'Servidor sem configuração (ver /saude).' });
    try {
      await Promise.race([BANCO_PRONTO, new Promise((_, n) => setTimeout(() => n(new Error('banco ainda iniciando, tente de novo')), 20_000))]);
      const corpo = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
      // quadro principal (07/10/2026): só as leituras de navegação; o formulário marca com ?quadro=principal
      let pedido: { fn?: string; quadro?: string } = {};
      try { pedido = JSON.parse(corpo); } catch { /* o robô responde o erro */ }
      const qy = (req.query as Record<string, string>) || {};
      // 17/10/2026 — gravações pelo servidor com as propriedades e a planilha do robô do Google: ?quadro=testeremoto (conferência
      // no TESTE) e ?quadro=principal&grava=1 (principal; o formulário liga por usuário em PU_CFG.GRAVACAO_SERVIDOR)
      if (qy.quadro === 'testeremoto') return await executarTesteRemoto(corpo);
      // 23/12/2026: a conexão caiu no meio de uma gravação — a tela pergunta se ela entrou (pedidos.ts); não chama o robô
      if (qy.quadro === 'principal' && qy.grava === '1' && pedido.fn === 'vdf_estadoPedido') return JSON.stringify({ ok: true, r: await estadoPedido((pedido as { rid?: unknown }).rid) });
      if ((qy.quadro === 'principal' || pedido.quadro === 'principal') && qy.grava === '1' && !LEITURAS_PRINCIPAL.includes(String(pedido.fn))) {
        // 17/10/2026: interruptor de emergência — variável GRAVACAO_PRINCIPAL=NAO no Cloud Run desliga (religado 08h35, Weslley).
        // "nada gravado" faz o formulário refazer a chamada pelo Google na hora (navegador com o config.js antigo em cache).
        const slP = String(((pedido as { args?: unknown[] }).args?.[1] as { shortLink?: string } | undefined)?.shortLink || '');
        if (process.env.GRAVACAO_PRINCIPAL === 'NAO' && !(await ehCardTesteDoPrincipal(slP))) return JSON.stringify({ ok: false, erro: 'servidor (nada gravado): gravação do principal pelo servidor desligada' });
        return await executarGravacaoPrincipal(corpo);
      }
      if (qy.quadro === 'principal' || pedido.quadro === 'principal') {
        if (!LEITURAS_PRINCIPAL.includes(String(pedido.fn))) return JSON.stringify({ ok: false, erro: 'servidor: no quadro principal o servidor só faz leitura (' + String(pedido.fn) + ' fica no Apps Script)' });
        // 10/10/2026: ?guardado=1 → leituras do Trello/planilha guardadas e conferidas (mais rápido); o formulário liga por usuário
        return await executarLeituraPrincipal(corpo, (req.query as Record<string, string>)?.guardado === '1' || process.env.GUARDADO_PRINCIPAL === 'todos');
      }
      return await executarPost(corpo);
    } catch (e) {
      req.log.error(e, 'api');
      // 24/12/2026: "nada gravado" vai sem prefixo — quem repassou grava pelo Google na hora, em vez de esperar 40 s e desistir
      const msg = (e as Error).message;
      return JSON.stringify({ ok: false, erro: /^servidor \(nada gravado\)/.test(msg) ? msg : 'Erro no servidor: ' + msg });
    }
  });

  /**
   * Fase 2 — conferência dos leitores: lê os anexos dos cards do quadro e compara as peças lidas com o que o robô
   * gravou (descrição completa e checklist FORNECIMENTO). Resposta só com contagens e códigos de card.
   * Processa até ?segundos=N (padrão 200) e para; chamar de novo continua (o que já foi lido vem do banco).
   */
  let conferindo = false;
  app.post('/tarefas/conferir-leitores', async (req, resp) => {
    if (!trelloPronto()) return resp.code(503).send({ ok: false, erro: 'falta configuração (ver /saude)' });
    if (conferindo) return resp.code(429).send({ ok: false, erro: 'conferência em andamento' });
    const seg = Math.min(250, Math.max(10, Number((req.query as Record<string, string>)?.segundos) || 200));
    conferindo = true;
    try { return { ok: true, versaoLeitor: VERSAO_LEITOR, ...(await conferirLeitores(seg * 1000)) }; }
    catch (e) { return resp.code(500).send({ ok: false, erro: (e as Error).message }); }
    finally { conferindo = false; }
  });

  /** Tempo de ida e volta daqui até o Trello e até o banco (mediana de N chamadas seguidas) — para escolher a região. */
  app.get('/tarefas/latencia', async () => {
    const n = 8;
    const medir = async (f: () => Promise<unknown>) => {
      const t: number[] = [];
      for (let i = 0; i < n; i++) { const t0 = performance.now(); try { await f(); } catch { /* conta o tempo mesmo assim */ } t.push(Math.round(performance.now() - t0)); }
      const o = [...t].sort((a, b) => a - b);
      return { mediana: o[Math.floor(n / 2)], min: o[0], max: o[n - 1] };
    };
    const regiao = process.env.K_SERVICE ? (await fetch('http://metadata.google.internal/computeMetadata/v1/instance/region', { headers: { 'Metadata-Flavor': 'Google' } }).then((r) => r.text()).catch(() => '?')) : 'local';
    return {
      ok: true, regiao,
      trello: trelloPronto() ? await medir(() => trello(`/boards/${CFG.trello.quadro}`, { query: { fields: 'id' }, tentativas: 1 })) : null,
      banco: CFG.bancoUrl ? await medir(() => consulta('SELECT 1')) : null,
    };
  });

  /** Versão 2.0: retrata no banco os pedidos abertos do TESTE (os sem retrato primeiro), por até ?segundos=N (padrão 200). */
  let retratando = false;
  app.post('/tarefas/retratar', async (req, resp) => {
    if (!trelloPronto()) return resp.code(503).send({ ok: false });
    if (retratando) return resp.code(429).send({ ok: false, erro: 'em andamento' });
    const seg = Math.min(250, Math.max(10, Number((req.query as Record<string, string>)?.segundos) || 200));
    retratando = true;
    try { return { ok: true, ...(await retratarTodos(await idDoQuadro(), seg * 1000)) }; }
    catch (e) { return resp.code(500).send({ ok: false, erro: (e as Error).message }); }
    finally { retratando = false; }
  });
  /** Resumo dos pedidos retratados (sem dados de cliente): por lista, quantos, peças e erros. */
  app.get('/tarefas/pedidos', async () => ({
    ok: true,
    porLista: await consulta(`SELECT lista, count(*)::int AS pedidos, sum(jsonb_array_length(COALESCE(pecas,'[]')))::int AS pecas, count(erro)::int AS erros,
                                     max(retratado_em) AS ultimo FROM pedido_retrato GROUP BY lista ORDER BY 2 DESC`),
    mudancas24h: (await consulta<{ n: number }>(`SELECT count(*)::int AS n FROM pedido_historico WHERE quando > now() - interval '24 hours'`))[0]?.n ?? 0,
    erros: await consulta(`SELECT short_link, erro FROM pedido_retrato WHERE erro IS NOT NULL LIMIT 20`),
  }));

  /** Painel de saúde (só números, sem dados de cliente): versão, webhook, tempos das ações, erros, pedidos por etapa. */
  app.get('/painel', async (_req, resp) => {
    const ex = ultimasExecucoes().slice(0, 30);
    const porLista = await consulta<{ lista: string; pedidos: number; erros: number }>(
      `SELECT COALESCE(lista,'?') lista, count(*)::int pedidos, count(erro)::int erros FROM pedido_retrato GROUP BY 1 ORDER BY 2 DESC`).catch(() => []);
    const principal = await consulta<{ fn: string; n: number; mediana: number; p90: number; frios: number; erros: number }>(
      `SELECT fn, count(*)::int n, percentile_cont(0.5) WITHIN GROUP (ORDER BY ms)::int mediana, percentile_cont(0.9) WITHIN GROUP (ORDER BY ms)::int p90,
              count(*) FILTER (WHERE frio)::int frios, count(*) FILTER (WHERE ok IS FALSE)::int erros
       FROM execucao WHERE quadro = 'principal' AND quando > now() - interval '7 days' GROUP BY fn ORDER BY n DESC`).catch(() => []);
    const h = (t: unknown) => String(t ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));
    const ms = (n?: number) => n == null ? '—' : n < 1000 ? n + ' ms' : (n / 1000).toFixed(1) + ' s';
    const lentas = ex.filter((e) => (e.ms || 0) > 5000).length, falhas = ex.filter((e) => e.ok === false).length;
    resp.type('text/html; charset=utf-8');
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Painel do servidor</title>
<style>body{margin:0;font:15px/1.4 -apple-system,Segoe UI,Roboto,sans-serif;background:#f1f2f4;color:#172b4d}main{max-width:900px;margin:0 auto;padding:12px}
h1{font-size:20px;margin:8px 0}h2{font-size:16px;margin:18px 0 8px}.c{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
.k{background:#fff;border-radius:10px;padding:10px 12px;box-shadow:0 1px 2px #091e4226}.k b{display:block;font-size:22px}.k span{font-size:13px;color:#626f86}
table{width:100%;border-collapse:collapse;background:#fff;border-radius:10px;overflow:hidden;font-size:14px}td,th{padding:6px 8px;border-bottom:1px solid #dcdfe4;text-align:left}
.ruim{color:#ae2e24;font-weight:700}.ok{color:#216e4e}</style></head><body><main>
<h1>Painel do servidor · ${h(VERSAO)}</h1>
<div class="c"><div class="k"><b>${h(CFG.modo)}</b><span>modo · quadro ${h(CFG.trello.quadro)}</span></div>
<div class="k"><b>${h(String(ESTADO.webhook).split(' ')[0])}</b><span>webhook do Trello</span></div>
<div class="k"><b class="${lentas ? 'ruim' : 'ok'}">${lentas}</b><span>ações acima de 5 s (últimas 30)</span></div>
<div class="k"><b class="${falhas ? 'ruim' : 'ok'}">${falhas}</b><span>ações com erro (últimas 30)</span></div></div>
<h2>Leitura do quadro principal pelo servidor (últimos 7 dias)</h2><table><tr><th>Ação</th><th>Vezes</th><th>Mediana</th><th>90% abaixo de</th><th>Partida a frio</th><th>Erros</th></tr>
${principal.map((p) => `<tr><td>${h(String(p.fn).replace(/^vdf_/, ''))}</td><td>${p.n}</td><td>${ms(p.mediana)}</td><td>${ms(p.p90)}</td><td>${p.frios}</td><td class="${p.erros ? 'ruim' : ''}">${p.erros}</td></tr>`).join('') || '<tr><td colspan="6">nenhuma ainda</td></tr>'}</table>
<h2>Pedidos no banco (TESTE), por etapa</h2><table><tr><th>Etapa</th><th>Pedidos</th><th>Com erro no retrato</th></tr>
${porLista.map((l) => `<tr><td>${h(l.lista)}</td><td>${l.pedidos}</td><td class="${l.erros ? 'ruim' : ''}">${l.erros}</td></tr>`).join('')}</table>
<h2>Últimas ações do formulário</h2><table><tr><th>Hora</th><th>Quadro</th><th>Ação</th><th>Tempo</th><th>Espera</th><th></th></tr>
${ex.map((e) => `<tr><td>${h(new Date(e.chegou).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo' }))}</td><td>${h(e.quadro)}</td><td>${h(e.fn.replace(/^vdf_/, ''))}</td><td class="${(e.ms || 0) > 5000 ? 'ruim' : ''}">${ms(e.ms)}</td><td>${ms(e.filaMs)}</td><td class="${e.ok === false ? 'ruim' : 'ok'}">${e.ok === false ? 'erro' : e.ok ? 'ok' : '…'}</td></tr>`).join('')}</table>
</main></body></html>`;
  });

  /** Últimas execuções do código do formulário: função, espera na fila, duração e chamadas por destino (sem dados de card). */
  app.get('/tarefas/execucoes', async () => ({ ok: true, memoria: usosDaMemoria(), propsPrincipal: estadoPropsPrincipal(), execucoes: ultimasExecucoes().map(semRid), formulario: ultimasExecucoesForm().map(semRid) }));

  /** 17/10/2026 — robô no servidor (agendador a cada minuto): POST /tarefas/robo?fn=validarDadosPedido; GET mostra o que ele fez/faria. */
  app.post('/tarefas/robo', async (req, resp) => {
    const fn = String((req.query as Record<string, string>)?.fn || 'validarDadosPedido');
    if (fn !== 'validarDadosPedido' && !(await ehDiretoria(req))) return resp.code(403).send(SO_DIRETORIA);   // relatório/e-mail: não é para qualquer um disparar
    return rodarRobo(fn);
  });
  app.get('/tarefas/robo', async () => ({ ok: true, execucoes: observacoesRobo() }));
  app.post('/tarefas/minuto', async () => minutoRobo());
  /** 19/10/2026: limpa card aberto pela Rotina (serviço como peça, acento quebrado) — pela conta do robô, via vdf_limparCardRotina. */
  app.post('/tarefas/limpar-rotina', async (req, resp) => {
    if (!(await ehDiretoria(req))) return resp.code(403).send(SO_DIRETORIA);
    const q = (req.query as Record<string, string>) || {};
    if (!/^[A-Za-z0-9]{8}$/.test(q.sl || '')) return { ok: false, erro: 'sl inválido' };
    return JSON.parse(await executarGravacaoPrincipal(JSON.stringify({ fn: 'vdf_limparCardRotina', args: [CFG.trello.token, { shortLink: q.sl, simular: q.simular === '1', forcar: q.forcar === '1', manter: q.manter ? String(q.manter).split(',').filter(Boolean) : undefined }] })));
  });
  /** 19/10/2026: prévia das peças que a Rotina levaria ao card (base do robô: Cilia/HDI, só troca). */
  app.get('/tarefas/rotina-base', async (req, resp) => {
    if (!(await ehDiretoria(req))) return resp.code(403).send(SO_DIRETORIA);
    const q = (req.query as Record<string, string>) || {};
    return JSON.parse(await executarGravacaoPrincipal(JSON.stringify({ fn: 'vdf_rotinaPecasBase', args: [CFG.trello.token, { placa: q.placa || '', sinistro: q.sinistro || '' }] })));
  });
  /** 19/10/2026: diagnóstico — lê um anexo de fornecimento (print/PDF) do card como o botão "Ler" da aba 🚚 Fornecimento. */
  app.get('/tarefas/ler-forn', async (req, resp) => {
    if (!(await ehDiretoria(req))) return resp.code(403).send(SO_DIRETORIA);
    const q = (req.query as Record<string, string>) || {};
    if (!/^[A-Za-z0-9]{8}$/.test(q.sl || '') || !/^[0-9a-f]{24}$/.test(q.id || '')) return { ok: false, erro: 'sl/id inválido' };
    return JSON.parse(await executarGravacaoPrincipal(JSON.stringify({ fn: 'vdf_lerFornecimentoAnexo', args: [CFG.trello.token, q.sl, q.id] })));
  });
  /** Confere o acesso ao Drive (bases de orçamento) com a conta do servidor — só nomes e datas. */
  app.get('/tarefas/drive-teste', async () => testeDrive());
  /** 10/11/2026: identidade do servidor no Google — conta de serviço, usuário delegado e se a delegação está funcionando (sem segredos). */
  app.get('/tarefas/google-identidade', async (req) => {
    if ((req.query as Record<string, string>)?.tentar === '1') tentarDelegacaoAgora();
    let conta = ''; try { conta = await emailDaContaServico(); } catch (e) { conta = 'erro: ' + (e as Error).message.slice(0, 120); }
    let drive: unknown = null; try { drive = await testeDrive(); } catch (e) { drive = 'erro: ' + (e as Error).message.slice(0, 160); }
    return { ok: true, contaServico: conta, delegacao: estadoDelegacao(), drive };
  });
  app.get('/tarefas/robo/comparar', async (req) => compararRobo(Math.min(48, Math.max(1, +((req.query as Record<string, string>)?.horas || 1))), String((req.query as Record<string, string>)?.detalhe || '')));
  app.get('/tarefas/robo/props', async () => tamanhoProps());
  /** 23/12/2026: memória do robô no banco × Google (etapa 1) — só contagens. */
  app.get('/tarefas/robo/memoria', async () => resumoMemoria());

  /** 20/10/2026 — exportação dos dados para o unityOS (pacote de entrega, docs/HANDOFF-UNITYOS.md).
   *  POST { token, tabela, quadro?, desde? } — token do Trello de alguém da diretoria (VD_AUTORIZADORES do robô);
   *  devolve a tabela em NDJSON (uma linha por registro). Sem token válido: 403. Nada é gravado. */
  app.options('/tarefas/exportar', async (_req, resp) => resp.headers(cors).code(204).send());
  app.post('/tarefas/exportar', async (req, resp) => {
    resp.headers(cors);
    let b: { token?: string; tabela?: string; quadro?: string; desde?: string } = {};
    try { b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : ((req.body as typeof b) || {}); } catch { return resp.code(400).send({ ok: false, erro: 'corpo inválido' }); }
    // sem token NÃO cai no token do robô (seria a diretoria sem login)
    if (!b.token || String(b.token).length < 20) return resp.code(403).send({ ok: false, erro: 'informe o token do Trello (diretoria)' });
    const usuario = await diretoriaDoToken(b.token);
    if (!usuario) return resp.code(403).send({ ok: false, erro: 'só a diretoria exporta (login do Trello)' });
    const TABELAS: Record<string, string> = {
      trello_quadro: 'SELECT * FROM trello_quadro',
      trello_card: 'SELECT * FROM trello_card WHERE ($1::text IS NULL OR quadro = $1)',
      trello_acao: 'SELECT * FROM trello_acao WHERE ($1::text IS NULL OR quadro = $1) AND ($2::timestamptz IS NULL OR data >= $2) ORDER BY data',
      evento: 'SELECT * FROM evento WHERE ($1::timestamptz IS NULL OR quando >= $1) ORDER BY quando',
      planilha_trava: 'SELECT * FROM planilha_trava',
      anexo_leitura: 'SELECT anexo_id, card_id, nome, bytes, hash, tipo, metodo, versao_texto, leitura, versao_leitor, erro, lido_em FROM anexo_leitura',
      pedido_retrato: 'SELECT * FROM pedido_retrato WHERE ($1::text IS NULL OR quadro = $1)',
      pedido_historico: 'SELECT * FROM pedido_historico WHERE ($1::timestamptz IS NULL OR quando >= $1) ORDER BY quando',
      gas_aba: 'SELECT * FROM gas_aba',
      gas_linha: 'SELECT * FROM gas_linha ORDER BY aba, linha',
      gas_propriedade: 'SELECT chave, valor, alterada_em FROM gas_propriedade',
      config: 'SELECT * FROM config',
      // 27/10/2026: tempos das chamadas (sem conteúdo de card) — para conferir o salvamento mais rápido
      execucao: 'SELECT quando, quadro, fn, ms, fila_ms, ok, erro, frio, rede FROM execucao WHERE ($1::timestamptz IS NULL OR quando >= $1) ORDER BY quando',
    };
    const sql = TABELAS[String(b.tabela || '')];
    if (!sql) return resp.code(400).send({ ok: false, erro: 'tabela inválida', tabelas: Object.keys(TABELAS) });
    // quadro: id longo ou shortLink (ZX4gRmnX / oH4TbTqb) — a tabela guarda o id longo
    let quadro: string | null = null;
    if (b.quadro) { const [q] = await consulta<{ id: string }>(`SELECT id FROM trello_quadro WHERE short_link = $1 OR id = $1`, [String(b.quadro)]); quadro = q ? q.id : String(b.quadro); }
    const desde = b.desde ? new Date(String(b.desde)).toISOString() : null;
    const soData = /^SELECT \* FROM (evento|pedido_historico)/.test(sql) || sql.includes('FROM execucao');
    const params = sql.includes('$2') ? [quadro, desde] : sql.includes('$1') ? [soData ? desde : quadro] : [];
    const linhas = await consulta<Record<string, unknown>>(sql, params);
    console.log(`[exportar] ${usuario} ${b.tabela} ${linhas.length} linhas`);
    resp.header('content-type', 'application/x-ndjson; charset=utf-8');
    return resp.send(linhas.map((l) => JSON.stringify(l)).join('\n') + '\n');
  });
  // 17/10/2026: despertador próprio (CPU sempre ligada no Cloud Run, sem Cloud Scheduler) — a cada minuto
  // 11/11/2026 (ATV4G70): o 1º tique só 150 s depois de subir — tempo de o Cloud Run encerrar a instância antiga, que ainda
  // está rodando o robô (duas instâncias julgando o mesmo quadro desfizeram compra do formulário)
  if (process.env.ROBO_TICK === 'SIM') {
    setTimeout(() => setInterval(() => { minutoRobo().catch((e) => console.error('[robô] minuto:', (e as Error).message)); }, 60_000), 150_000);
  }

  /** 27/10/2026 (Weslley: "cada montadora tem um padrão de código"): padrões de código de peça nos orçamentos Cilia já lidos —
   *  por montadora, tamanhos/classes dos códigos e os casos de linha com DOIS códigos (antigo riscado + novo). Só códigos e marca,
   *  nenhum dado de cliente. Diretoria (token do Trello). */
  app.options('/tarefas/padroes-codigo', async (_req, resp) => resp.headers(cors).code(204).send());
  app.post('/tarefas/padroes-codigo', async (req, resp) => {
    resp.headers(cors);
    let b: Record<string, unknown> = {};
    try { b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : ((req.body as Record<string, unknown>) || {}); } catch { return resp.code(400).send({ ok: false, erro: 'corpo inválido' }); }
    if (!b.token || String(b.token).length < 20) return resp.code(403).send({ ok: false, erro: 'informe o token do Trello (diretoria)' });
    const usuario = await diretoriaDoToken(b.token);
    if (!usuario) return resp.code(403).send({ ok: false, erro: 'só a diretoria' });
    const rows = await consulta<{ anexo_id: string; nome: string; texto: string }>(
      `SELECT anexo_id, nome, texto FROM anexo_leitura WHERE texto IS NOT NULL AND texto ILIKE '%FORNECIMENTO%' AND (nome ILIKE '%cilia%' OR texto ILIKE '%cilia%')`);
    const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    const classe = (c: string) => /^\d+$/.test(c) ? 'num' : /^[A-Z]+$/.test(c) ? 'letras' : 'alnum';
    const reLinha = /\bT (?:-|\d+,\d{2})(?: P (?:-|\d+,\d{2}))? (\d{1,3}) ([A-Z0-9][A-Z0-9.\-\/]{3,29})\.? (?:(?!(?:GENUINA|ORIGINAL|PPOI|PRO|PPO|PPG|PPC|PAR|OR|GE|PG|PO|USADA|RECONDICIONADA|VERDE)\b)([A-Z0-9][A-Z0-9.\-\/]{3,29}) )?(?=(?:GENUINA|ORIGINAL|PPOI|PRO|PPO|PPG|PPC|PAR|OR|GE|PG|PO|USADA|RECONDICIONADA|VERDE)\b|[A-Z]{3,})/g;
    const porMarca: Record<string, { orcamentos: number; codigos: number; tamanhos: Record<string, number>; classes: Record<string, number>; exemplos: string[]; duplos: Array<{ a: string; b: string; ta: number; tb: number; ca: string; cb: string; desc: string; ctx: string; nome: string }> }> = {};
    for (const r of rows) {
      const U = semAcento(String(r.texto || '')).replace(/\s+/g, ' ');   // o texto do PDF tem quebras de linha; o leitor do robô também achata
      const mMarca = U.match(/CASCO\s*-\s*([A-Z][A-Z .]{1,20}?)\s*-\s*/) || U.match(/\b(VOLKSWAGEN|VW|CHEVROLET|GM|FIAT|FORD|TOYOTA|HONDA|HYUNDAI|RENAULT|NISSAN|JEEP|PEUGEOT|CITROEN|MITSUBISHI|KIA|BMW|AUDI|MERCEDES|VOLVO|CHERY|CAOA|BYD|GWM|RAM|DODGE|SUZUKI|SUBARU|JAC|PORSCHE|MINI|IVECO|SCANIA)\b/);
      const marca = mMarca ? mMarca[1].trim().replace(/\s+/g, ' ') : '?';
      const g = (porMarca[marca] ||= { orcamentos: 0, codigos: 0, tamanhos: {}, classes: {}, exemplos: [], duplos: [] });
      g.orcamentos++;
      let m: RegExpExecArray | null; const vistos = new Set<string>();
      while ((m = reLinha.exec(U))) {
        const a = m[2].replace(/\.$/, ''), bb = m[3];
        if (/^0+\d?$/.test(a) || /^(SOMA|CIL)/.test(a)) continue;   // código interno
        if (!vistos.has(a)) { vistos.add(a); g.codigos++; g.tamanhos[String(a.length)] = (g.tamanhos[String(a.length)] || 0) + 1; g.classes[classe(a)] = (g.classes[classe(a)] || 0) + 1; if (g.exemplos.length < 6 && !g.exemplos.includes(a)) g.exemplos.push(a); }
        if (bb && !/^\d{1,3}$/.test(bb) && /\d/.test(bb) && /\d/.test(a)) {   // os dois precisam ter dígito (senão é palavra da descrição)
          const descM = U.slice(m.index + m[0].length).match(/^(?:GENUINA|ORIGINAL|PPOI|PRO|PPO|PPG|PPC|PAR|OR|GE|PG|PO|USADA|RECONDICIONADA|VERDE)?\s*([A-Z][A-Z ]{2,40})/);
          if (g.duplos.length < 80) g.duplos.push({ a, b: bb, ta: a.length, tb: bb.length, ca: classe(a), cb: classe(bb), desc: (descM ? descM[1] : '').trim().slice(0, 30), ctx: U.slice(Math.max(0, m.index - 40), m.index + m[0].length + 60), nome: String(r.nome || '').slice(0, 40) });
        }
      }
    }
    return { ok: true, orcamentos: rows.length, porMarca };
  });

  /** Gravações do principal que ficaram pendentes (sem conteúdo de card). POST refaz as de propriedades. */
  app.get('/tarefas/pendentes', async () => ({ ok: true, pendentes: await resumoPendentes() }));
  app.post('/tarefas/pendentes', async () => ({ ok: true, refeitas: await refazerPropsPendentes(), planilhaRefeitas: await refazerPlanilhaPendentes(), planilhaErro: erroPlanilhaPendente || null, pendentes: await resumoPendentes() }));

  /** Leitura dos anexos de UM card (pelo código do link): só dados de peças, sem placa/chassi/nomes. ?forcar=1 relê. */
  app.get('/tarefas/leitura/:card', async (req, resp) => {
    if (!trelloPronto()) return resp.code(503).send({ ok: false });
    const { card } = req.params as { card: string };
    const forcar = (req.query as Record<string, string>)?.forcar === '1';
    const [c] = await consulta<{ id: string; anexos: AnexoCard[]; checklists: Array<{ nome: string; itens: Array<{ nome: string; feito: boolean }> }> }>(
      `SELECT id, anexos, checklists FROM trello_card WHERE short_link = $1`, [card]);
    if (!c) return resp.code(404).send({ ok: false, erro: 'card não está no espelho' });
    const saida = [];
    for (const a of c.anexos.filter(anexoLegivel).slice(-6)) {
      const r = await lerAnexo(c.id, a, forcar);
      const l = r.leitura;
      const [info] = await consulta<{ metodo: string; versao_texto: string; tipo: string; ms: number; texto: string | null }>(
        `SELECT metodo, versao_texto, tipo, ms, texto FROM anexo_leitura WHERE anexo_id = $1`, [a.id]);
      const { texto, ...semTexto } = info || ({} as typeof info);
      saida.push({
        anexo: a.id, ...semTexto, classe: classificar(texto || '', l), doCache: r.doCache, erro: r.erro, pontos: r.pontos,
        orcamento: l?.orcamento || '', documento: l?.docNome || '', seguradora: l?.seguradora || '',
        oficina: (l?.oficina || []).map((i) => (i.pneu ? ['PNEU', i.medida, i.marca, i.qtd] : [i.codigo, i.descricao, i.qtd, i.valorOrc ?? null])),
        fo: (l?.fo || []).map((i) => [i.codigo, i.descricao, i.qtd, i.fornecedor || '', i.previsao || '']),
      });
    }
    return {
      ok: true, versaoLeitor: VERSAO_LEITOR, anexos: saida,
      checklistFornecimento: (c.checklists || []).filter((cl) => /FORNEC/i.test(cl.nome)).flatMap((cl) => cl.itens.map((i) => i.nome)),
    };
  });

  return app;
}

async function principal() {
  const app = criarApp();
  // escuta primeiro: o Cloud Run só considera a revisão no ar quando a porta responde
  await app.listen({ port: CFG.porta, host: '0.0.0.0' });
  // 27/10/2026: deploy/reinício — termina o que ficou para depois da resposta (licenças, propriedades, planilha) antes de sair
  process.once('SIGTERM', () => { drenarPendencias(8_000).catch(() => undefined).finally(() => { app.close().catch(() => undefined).finally(() => process.exit(0)); }); });
  if (!CFG.bancoUrl) {
    app.log.warn('sem DATABASE_URL: no ar só com /saude');
    return;
  }
  // 20/11/2026: o banco (Neon) ficou sem cota e a instância que subiu nesse meio-tempo marcou "migração falhou" e nunca mais
  // tentou — mesmo com o banco de volta, o formulário respondia "banco ainda iniciando" até alguém reiniciar o servidor.
  // Agora tenta de novo a cada 30 s até conseguir.
  for (let tentativa = 1; ; tentativa++) {
    try {
      const feitas = await migrar();
      ESTADO.migracao = feitas.length ? 'aplicadas: ' + feitas.join(', ') : 'em dia';
      bancoPronto();
      if (trelloPronto()) aquecerTrabalhadores();   // a primeira ação de quem abre o formulário não paga a partida
      break;
    } catch (e) {
      ESTADO.migracao = 'erro (tentativa ' + tentativa + '): ' + (e as Error).message;
      if (tentativa === 1 || tentativa % 20 === 0) app.log.error(e, 'migração falhou — tento de novo em 30 s');
      await new Promise((ok) => setTimeout(ok, 30_000));
    }
  }
  if (!CFG.trello.segredo) app.log.warn('TRELLO_SEGREDO vazio: webhook aceita chamadas sem assinatura');
  if (CFG.urlPublica && CFG.trello.chave && CFG.trello.token) {
    try {
      const w = await garantirWebhook(CFG.trello.quadro, CFG.urlPublica, CFG.permitirPrincipal);
      await consulta(`INSERT INTO trello_webhook (id, quadro, url) VALUES ($1,$2,$3) ON CONFLICT (id) DO NOTHING`, [w.id, w.quadroId, CFG.urlPublica + '/trello/webhook']);
      ESTADO.webhook = (w.novo ? 'criado ' : 'ativo ') + w.id;
      app.log.info({ webhook: w.id, novo: w.novo }, 'webhook do Trello garantido');
    } catch (e) {
      ESTADO.webhook = 'erro: ' + (e as Error).message;
      app.log.error(e, 'não consegui garantir o webhook do Trello');
    }
    // 19/10/2026: com o robô do principal ATIVO no servidor, um webhook do principal acorda o ciclo na hora
    // (o Trello confere a URL na criação: logo na partida o tráfego ainda vai para a revisão anterior → tenta de novo, de minuto em minuto)
    if (process.env.ROBO_SERVIDOR === 'ATIVO') {
      const tentar = async (n: number): Promise<void> => {
        try {
          const w = await garantirWebhook('oH4TbTqb', CFG.urlPublica, true, '/trello/robo', 'robô no servidor');
          ESTADO.webhookRobo = (w.novo ? 'criado ' : 'ativo ') + w.id;
        } catch (e) {
          ESTADO.webhookRobo = 'erro (tentativa ' + n + '): ' + (e as Error).message.slice(0, 200);
          if (n < 10) setTimeout(() => { tentar(n + 1).catch(() => null); }, 60_000);
        }
      };
      setTimeout(() => { tentar(1).catch(() => null); }, 45_000);
    }
  }
}

const ehPrincipal = process.argv[1] && /index\.(ts|js)$/.test(process.argv[1]);
if (ehPrincipal) principal().catch((e) => { console.error(e); process.exit(1); });
