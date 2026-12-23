/* O Google às vezes prende uma chamada ~2 min e devolve erro 500 (DEADLINE_EXCEEDED ao carregar o
 * projeto) — medido 10–17% das chamadas em 29/09/2026; as outras respondem em 1–4 s.
 * Em vez de esperar, se a chamada não responder em poucos segundos, dispara OUTRA em paralelo
 * (até 3 no total) e fica com a primeira que responder. A presa é abandonada.
 * Leituras: paralelo depois de 6 s. Gravações: só depois que o servidor passou a entender o rid
 * (PU_CFG.SERVIDOR_RID = true, Apps Script v23) — o rid faz a 2ª chamada devolver o resultado da 1ª
 * em vez de gravar de novo. Sem isso, gravação espera 45 s antes de repetir. */
var CHAMADA_LEITURA = { vdf_abrir: 1, vdf_iniciar: 1, vdf_buscarPlaca: 1, vdf_carregarCard: 1, vdf_lerDocumento: 1, vdf_lerAnexoCard: 1, vdf_lerFornecimento: 1, vdf_lerFornecimentoAnexo: 1 };
var CHAMADA_LONGA = { vdf_lerDocumento: 1, vdf_lerAnexoCard: 1, vdf_subirArquivo: 1, vdf_lerFornecimento: 1, vdf_lerFornecimentoAnexo: 1, vdf_padronizarAnexos: 1, vdf_textoAnexo: 1, vdf_removerRepetidos: 1, vdf_valoresOrcamento: 1 };
/* 07/10/2026: quadro de TESTE fala com o servidor próprio (Google Cloud); o Power-Up avisa com srv=1 no endereço.
 * Sem srv=1 (quadro principal, links antigos) continua no Apps Script — nada muda para o principal. */
var URL_CHAMADA = (/[?&]srv=1(&|$)/.test(location.search) && window.PU_CFG && PU_CFG.URL_SERVIDOR) ? PU_CFG.URL_SERVIDOR : PU_CFG.URL_APP;
function novoRid() { return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); }
/* 07/10/2026 (Weslley: "a velocidade tem impactado o uso"): no quadro PRINCIPAL, as leituras de navegação (abrir, carregar
 * card, buscar placa) podem ir ao servidor próprio, que responde sem a fila do Google. Gravações e OCR continuam no Apps
 * Script. Ligado por usuário em PU_CFG.LEITURA_SERVIDOR (lista de usuários ou 'todos'); se o servidor não responder em
 * 8 s, recusar ou errar, a chamada cai no Google como sempre — a pessoa não percebe. */
var LEITURA_SRV_FN = { vdf_iniciar: 1, vdf_abrir: 1, vdf_buscarPlaca: 1, vdf_carregarCard: 1 };
function leituraServidorLigada() {
  if (!(window.PU_CFG && PU_CFG.URL_SERVIDOR) || URL_CHAMADA === PU_CFG.URL_SERVIDOR) return false;   // já é o servidor (srv=1)
  try { return localStorage.getItem('vd_leitura_srv') === '1'; } catch (e) { return false; }
}
/* chamado depois do login (vdf_iniciar devolve o usuário): guarda a decisão para as próximas aberturas */
function ligarLeituraServidor(usuario) {
  var cfg = window.PU_CFG && PU_CFG.LEITURA_SERVIDOR, liga = false;
  if (cfg === 'todos') liga = true;
  else if (cfg && cfg.usuarios) liga = cfg.usuarios.map(function (u) { return String(u).toLowerCase(); }).indexOf(String(usuario || '').toLowerCase()) >= 0;
  try { localStorage.setItem('vd_leitura_srv', liga ? '1' : '0'); } catch (e) {}
  /* 10/10/2026: leituras guardadas e conferidas no servidor (abrir card < 1 s) — ligadas por usuário em PU_CFG.LEITURA_GUARDADA */
  var cg = window.PU_CFG && PU_CFG.LEITURA_GUARDADA, guard = false;
  if (cg === 'todos') guard = true;
  else if (cg && cg.usuarios) guard = cg.usuarios.map(function (u) { return String(u).toLowerCase(); }).indexOf(String(usuario || '').toLowerCase()) >= 0;
  try { localStorage.setItem('vd_leitura_guardada', guard ? '1' : '0'); } catch (e) {}
  /* 17/10/2026: gravações do principal pelo servidor (passo 2 da virada) — por usuário em PU_CFG.GRAVACAO_SERVIDOR */
  var cw = window.PU_CFG && PU_CFG.GRAVACAO_SERVIDOR, grava = false;
  if (cw === 'todos') grava = true;
  else if (cw && cw.usuarios) grava = cw.usuarios.map(function (u) { return String(u).toLowerCase(); }).indexOf(String(usuario || '').toLowerCase()) >= 0;
  try { localStorage.setItem('vd_grava_srv', grava ? '1' : '0'); } catch (e) {}
  return liga;
}
/* medição local (últimas 60 chamadas): fn, por onde foi, ms, ok — para diagnóstico pelo console (vd_tempos) */
function anotarTempo(fn, via, ms, ok) {
  try { var l = JSON.parse(localStorage.getItem('vd_tempos') || '[]'); l.push([new Date().toISOString().slice(11, 19), fn, via, ms, ok ? 1 : 0]); localStorage.setItem('vd_tempos', JSON.stringify(l.slice(-60))); } catch (e) {}
}
function chamarServidorLeitura(corpo, fn) {
  var t0 = Date.now();
  return new Promise(function (resolver, rejeitar) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var rel = setTimeout(function () { try { ctl && ctl.abort(); } catch (e) {} rejeitar(new Error('servidor: 8 s')); }, 8000);
    var guardada = false; try { guardada = localStorage.getItem('vd_leitura_guardada') === '1'; } catch (e) {}
    fetch(PU_CFG.URL_SERVIDOR + '?quadro=principal' + (guardada ? '&guardado=1' : ''), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: corpo, signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (r.status >= 400) throw new Error('servidor: ' + r.status); return r.text(); })
      .then(function (t) {
        clearTimeout(rel);
        var j; try { j = JSON.parse(t); } catch (e) { throw new Error('servidor: resposta inválida'); }
        if (j.ok) { anotarTempo(fn, 'srv', Date.now() - t0, true); resolver(j.r); return; }
        throw new Error('servidor: ' + (j.erro || 'erro'));   // erro de negócio ou recusa: o Google responde (e explica)
      })
      .catch(function (e) { clearTimeout(rel); anotarTempo(fn, 'srv', Date.now() - t0, false); rejeitar(e); });
  });
}
function avisoLento(txt) {
  var d = $('avisoLento');
  if (!d) {
    if (!txt) return;
    d = document.createElement('div'); d.id = 'avisoLento';
    d.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:9999;max-width:92vw;padding:10px 16px;border-radius:8px;background:#333;color:#fff;font-size:14px;box-shadow:0 2px 8px rgba(0,0,0,.3)';
    document.body.appendChild(d);
  }
  d.textContent = txt || ''; d.style.display = txt ? 'block' : 'none';
}
function gravacaoServidorLigada() {
  if (!leituraServidorLigada()) return false;   // só no principal (no TESTE, srv=1, tudo já vai ao servidor)
  try { return localStorage.getItem('vd_grava_srv') === '1'; } catch (e) { return false; }
}
/* 17/10/2026: gravação pelo servidor — uma tentativa só (sem repetir em paralelo, para não gravar duas vezes). Volta para o
 * Google apenas quando o servidor diz que nada foi gravado ("nada gravado") ou nem respondeu ao pedido (falha de rede antes). */
/* 23/12/2026 (revisão do formulário): queda de conexão no meio da gravação era lida como "nada gravado" e tudo ia de novo pelo
 * Google — a cotação podia entrar duas vezes. Agora, na dúvida, a tela PERGUNTA ao servidor pelo número do pedido (rid):
 * gravou → usa o resultado; ainda gravando → espera; nunca chegou → o servidor descarta aquele número e só então vai ao Google.
 * Sem resposta nenhuma em ~40 s, pede para conferir o card; no próximo envio, servidor ainda fora → direto ao Google. */
var SRV_FORA = false;
var SRV_ESPERA = { passo: 3000, semResposta: 40000, total: 240000, consulta: 8000, mudo: 60000 };
function postServidor(corpo, ms) {
  var ctl = ms && typeof AbortController !== 'undefined' ? new AbortController() : null, rel = null;
  if (ctl) rel = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, ms);
  return fetch(PU_CFG.URL_SERVIDOR + '?quadro=principal&grava=1', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corpo), signal: ctl ? ctl.signal : undefined })
    .then(function (r) { return r.text().then(function (t) { clearTimeout(rel); return { status: r.status, texto: t }; }); }, function (e) { clearTimeout(rel); throw e; });
}
/* acesso ao Trello vencido abre a tela de entrar, venha a resposta do Google ou do servidor (23/12/2026: na gravação pelo
 * servidor a pessoa só via "seu acesso expirou", sem ter onde entrar) */
function erroDaChamada(msg) {
  if (/^(Error:\s*)?LOGIN:/.test(msg)) { guardar('vd_token', null); TOKEN = ''; if (PU) avisarPai({ vd: 'login' }); telaLogin(); }
  return new Error(msg.replace(/^(Error:\s*)?(LOGIN:\s*)?/, ''));
}
function chamarServidorGravacao(fn, args) {
  var t0 = Date.now(), rid = novoRid();
  function google() { anotarTempo(fn, 'srv-grava→google', Date.now() - t0, false); return chamarGoogle(fn, args); }
  function entender(t) {   // resposta do servidor; null = não dá para entender (na dúvida, pergunta)
    var j; try { j = JSON.parse(t); } catch (e) { return null; }
    if (!j || typeof j !== 'object' || !('ok' in j)) return null;
    anotarTempo(fn, 'srv-grava', Date.now() - t0, !!j.ok);
    if (j.ok) return Promise.resolve(j.r);
    if (/nada gravado/i.test(j.erro || '')) return google();
    return Promise.reject(erroDaChamada(String(j.erro || 'erro')));
  }
  function perguntar() {
    var ini = Date.now(), ultima = Date.now();
    avisoLento('O servidor demorou ou a conexão falhou. Conferindo se a gravação entrou…');
    function passo() {
      return postServidor({ fn: 'vdf_estadoPedido', rid: rid }, SRV_ESPERA.consulta).then(function (x) {
        var j = null; try { j = JSON.parse(x.texto); } catch (e) {}
        var est = j && j.ok && j.r && j.r.estado;
        if (est === 'rodando') ultima = Date.now();
        if (est === 'feito') { var f = entender(j.r.resposta); if (f) return { fim: f }; }
        if (est === 'nada') return { fim: google() };
        return null;
      }, function () { return null; }).then(function (r) {
        if (r) { avisoLento(''); return r.fim; }
        if (Date.now() - ultima >= SRV_ESPERA.semResposta || Date.now() - ini >= SRV_ESPERA.total) {
          avisoLento(''); SRV_FORA = true; anotarTempo(fn, 'srv-grava?', Date.now() - t0, false);
          throw new Error('Não consegui confirmar se a gravação entrou (conexão ou servidor sem resposta). O que você digitou continua aqui: confira o card no Trello antes de enviar de novo.');
        }
        return new Promise(function (ok) { setTimeout(ok, SRV_ESPERA.passo); }).then(passo);
      });
    }
    return passo();
  }
  function enviar() {
    var perguntou = null, acabou = false, corpo = { fn: fn, args: args, rid: rid };
    var duvida = function () { return perguntou || (perguntou = perguntar()); };
    var resposta = postServidor(corpo).then(function (x) {
      if (perguntou) return perguntou;   // a pergunta já está resolvendo (não decide duas vezes)
      acabou = true;
      if (x.status === 413) return google();   // arquivo grande demais para o servidor (03/11/2026): nada gravado
      return (x.status < 500 && entender(x.texto)) || duvida();
    }, function () { acabou = true; return duvida(); });
    // servidor recebeu e ficou mudo: a tela ficava em "Enviando…" até 10 min. Envio com arquivo fica de fora (internet lenta).
    if (JSON.stringify(corpo).length > 200000) return resposta;
    var rel, mudo = new Promise(function (ok) { rel = setTimeout(function () { if (!acabou) ok(duvida()); }, SRV_ESPERA.mudo); });
    var fim = function () { clearTimeout(rel); };
    resposta.then(fim, fim);
    return Promise.race([resposta, mudo]);
  }
  if (!SRV_FORA) return enviar();
  // o servidor não respondeu no último envio: confere se voltou ANTES de mandar (aqui ainda não há nada em dúvida)
  return postServidor({ fn: 'vdf_estadoPedido', rid: novoRid() }, SRV_ESPERA.consulta).then(function (x) { if (x.status >= 500) throw new Error('fora'); SRV_FORA = false; }).then(enviar, google);
}
function chamar(fn) {
  var args = Array.prototype.slice.call(arguments, 1);
  if (!LEITURA_SRV_FN[fn] && gravacaoServidorLigada()) return chamarServidorGravacao(fn, args);
  if (LEITURA_SRV_FN[fn] && leituraServidorLigada()) {
    var corpoSrv = JSON.stringify({ fn: fn, args: args });
    return chamarServidorLeitura(corpoSrv, fn).catch(function () { return chamarGoogle(fn, args); });
  }
  return chamarGoogle(fn, args);
}
function chamarGoogle(fn, args) {
  var leitura = !!CHAMADA_LEITURA[fn], longa = !!CHAMADA_LONGA[fn], tIni = Date.now();
  var ridOk = !!(window.PU_CFG && PU_CFG.SERVIDOR_RID);
  var paralelo = leitura || ridOk;
  /* espera antes de disparar a próxima tentativa */
  var espera = paralelo ? (longa ? 25000 : (leitura ? 6000 : 15000)) : (longa ? 75000 : 45000);
  /* 05/10/2026: gravação de card com peça nova levou 23 s no servidor DEPOIS de o Google segurar o pedido
   * ~2 min — o formulário desistiu em 90 s ("não confirmou") e o card atualizou em seguida. Gravação agora
   * espera até 4 min, avisando o tempo; repetir é seguro (rid: o servidor não grava duas vezes). */
  var limiteTotal = longa ? 150000 : (leitura ? 90000 : 240000), maxTent = 3, t0 = Date.now();
  var corpo = { fn: fn, args: args };
  if (!leitura) corpo.rid = novoRid();
  corpo = JSON.stringify(corpo);

  return new Promise(function (resolver, rejeitar) {
    var fim = false, disparadas = 0, falhas = 0, ctls = [], relogios = [], ultimoErro = null, congest = false;
    function encerrar() {
      fim = true; avisoLento('');
      relogios.forEach(clearTimeout);
      ctls.forEach(function (c) { try { c && c.abort(); } catch (e) {} });
    }
    function erroFinal(msg) {
      if (fim) return; encerrar();
      rejeitar(erroDaChamada(msg));
    }
    function falhaDeRede(e) {
      falhas++; ultimoErro = e;
      if (fim) return;
      if (disparadas < maxTent) { if (paralelo || falhas >= disparadas) disparar(); return; }
      if (falhas >= disparadas) {
        erroFinal(longa ? 'O servidor do Google falhou ao ler o documento (3 tentativas). Espere um instante e tente de novo.'
          : leitura ? 'Sem conexão com o servidor. Tente de novo.'
          : 'O servidor não confirmou a gravação. Confira o card antes de repetir — repetir é seguro, o sistema não grava duas vezes.');
      }
    }
    function disparar() {
      if (fim || disparadas >= maxTent) return;
      disparadas++;
      if (disparadas > 1) avisoLento('O servidor ' + (typeof URL_CHAMADA !== 'undefined' && window.PU_CFG && URL_CHAMADA === PU_CFG.URL_SERVIDOR ? '' : 'do Google ') + 'demorou a responder. Tentando de novo (' + disparadas + '/' + maxTent + ')…');
      var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      ctls.push(ctl);
      var eu = disparadas;
      fetch(URL_CHAMADA, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: corpo, signal: ctl ? ctl.signal : undefined })
        .then(function (r) {
          if (r.status >= 500) throw new Error('500');
          if (r.status === 429) { var e429 = new Error('429'); e429.congestionado = true; throw e429; }
          return r.text();
        })
        .then(function (t) {
          if (fim) return;
          var j; try { j = JSON.parse(t); } catch (e) {
            /* 03/11/2026: o Google recusou por excesso de execuções simultâneas (página de erro, não JSON): não disparar em
             * paralelo — esperar 15 s e repetir uma vez só; mais chamadas só engrossam a fila (e-mail do Google de 28/10) */
            if (/simult|too many|muitas (vezes|execu)|limite de execu|excedeu|exceeded/i.test(t)) { var ec = new Error('congestionado'); ec.congestionado = true; throw ec; }
            throw new Error('resposta inválida');
          }
          if (j.ok) { encerrar(); anotarTempo(fn, 'google', Date.now() - tIni, true); resolver(j.r); return; }
          anotarTempo(fn, 'google', Date.now() - tIni, false);
          erroFinal(j.erro || 'Erro no servidor');
        })
        .catch(function (e) {
          if (fim) return;
          if (e && e.congestionado) {
            congest = true; ultimoErro = e;
            if (disparadas < maxTent) { avisoLento('O servidor do Google está com fila agora. Esperando 15 s para tentar de novo…'); relogios.push(setTimeout(disparar, 15000)); return; }
            erroFinal('O servidor do Google está com fila de execuções agora. Espere um minuto e tente de novo' + (leitura ? '.' : ' — confira o card antes: o pedido pode não ter sido gravado.'));
            return;
          }
          falhaDeRede(e);
        });
      /* sem resposta a tempo: paralelo dispara outra e deixa esta correr; sequencial aborta e repete (com fila no Google, não) */
      relogios.push(setTimeout(function () {
        if (fim || congest) return;
        if (paralelo) disparar();
        else { try { ctl && ctl.abort(); } catch (e) {} }
      }, espera));
    }
    relogios.push(setTimeout(function () {
      erroFinal(longa && leitura ? 'O servidor do Google não terminou de ler o documento em 2,5 min. Tente de novo em instantes.'
        : leitura ? 'Sem conexão com o servidor. Tente de novo.'
        : 'O servidor do Google não respondeu em 4 minutos. O pedido PODE ter sido gravado: abra o card e confira. Se não estiver lá, repita — é seguro, o sistema não grava duas vezes.');
    }, limiteTotal));
    if (!leitura) {
      /* gravação demorando: mostra o tempo para a pessoa não achar que travou */
      var relAviso = setInterval(function () {
        if (fim) { clearInterval(relAviso); return; }
        var seg = Math.round((Date.now() - t0) / 1000);
        if (seg >= 40) avisoLento('O servidor do Google está demorando (' + Math.floor(seg / 60) + ' min ' + (seg % 60) + ' s). Aguardando até 4 min — não feche; o pedido não é gravado duas vezes.');
      }, 5000);
      relogios.push(relAviso);
    }
    disparar();
  });
}
function lerLocal() {
  var p = {};
  location.search.replace(/^\?/, '').split('&').forEach(function (kv) {
    if (!kv) return; var i = kv.indexOf('=');
    var k = decodeURIComponent(i < 0 ? kv : kv.slice(0, i)), v = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
    p[k] = v;
  });
  return { parameter: p, hash: location.hash.replace(/^#/, '') };
}

