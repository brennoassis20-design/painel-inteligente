// Regra pura: quem NÃO recebe a cobrança do dia 4. Desde dez/2026 o núcleo é grátis em todas as plataformas (web, iPhone e Android):
// ninguém recebe mais a cobrança do dia 4. A função continua existindo para o cron (cobranca.ts) ficar desligado sem apagar o código.
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- parâmetro mantido por compatibilidade
export const pulaCobrancaDia4 = (_extras?: { plataforma?: string } | null): boolean => true;
