-- 23/12/2026 (revisão do formulário): número do pedido de cada gravação do formulário (rid). Se a conexão cai no meio, a tela
-- pergunta por ele em vez de gravar de novo. Guarda só por 2 dias.
CREATE TABLE IF NOT EXISTS pedido_gravacao (
  rid      text PRIMARY KEY,
  estado   text NOT NULL,              -- rodando | feito | erro | descartado
  resposta text,
  em       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pedido_gravacao_em ON pedido_gravacao (em);
