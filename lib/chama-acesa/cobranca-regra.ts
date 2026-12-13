// Regra pura: quem NÃO recebe a cobrança do dia 4. Quem abriu o app Android (extras.plataforma = "android") tem o núcleo grátis.
export const pulaCobrancaDia4 = (extras: { plataforma?: string } | null | undefined): boolean => extras?.plataforma === "android";
