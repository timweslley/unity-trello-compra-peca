-- 23/12/2026 (Weslley: "passar para o banco"): memória do robô (Propriedades do Script, limite de 500 KB do Google) também aqui.
-- ETAPA 1: só cópia — quem vale continua sendo o Google. Tokens, chaves e senhas nunca entram (ver src/gas/memoria.ts).
CREATE TABLE IF NOT EXISTS memoria_robo (
  chave       text PRIMARY KEY,
  valor       text NOT NULL,
  alterada_em timestamptz NOT NULL DEFAULT now()
);
-- Conferências banco × Google: só contagens e nomes de grupo (nunca valor nem id de card).
CREATE TABLE IF NOT EXISTS memoria_conferencia (
  em         timestamptz PRIMARY KEY DEFAULT now(),
  chaves     integer NOT NULL,
  suspeitas  integer NOT NULL,
  diferencas integer NOT NULL,
  detalhe    jsonb
);
