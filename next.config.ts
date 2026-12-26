import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Versão desta publicação (Chama Acesa): a tela compara com /api/chama-versao e só atualiza quando o app volta do fundo.
  env: { CHAMA_VERSAO: (process.env.VERCEL_GIT_COMMIT_SHA || String(Date.now())).slice(0, 12) },
  // Só em desenvolvimento: deixa abrir a bancada pelo IP da rede local (iPhone na mesma Wi-Fi). Não afeta produção.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  // O Chromium do servidor vem compactado em node_modules/@sparticuz/chromium/bin; garante que vá junto na função.
  outputFileTracingIncludes: {
    "/api/generate/pdf": ["./node_modules/@sparticuz/chromium/bin/**", "./lib/pdf-fonts/**", "./public/produto/fotos/**"],
    // Conteúdo dos 21 dias do Chama Acesa (lido do disco no servidor).
    "/api/membros/chama": ["./lib/chama-acesa/*.json"],
    "/api/chama-dev": ["./lib/chama-acesa/*.json"],
  },
  // genio.brennolimaoficial.com abre direto na página de vendas do Método Gênio.
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/",
          has: [{ type: "host", value: "genio.brennolimaoficial.com" }],
          destination: "/metodo-genio",
        },
        {
          source: "/vsl",
          has: [{ type: "host", value: "genio.brennolimaoficial.com" }],
          destination: "/metodo-genio/vsl",
        },
        // membros.bagencymidia.site abre a área de membros (Gênio Play).
        {
          source: "/",
          has: [{ type: "host", value: "membros.bagencymidia.site" }],
          destination: "/membros",
        },
        {
          source: "/admin",
          has: [{ type: "host", value: "membros.bagencymidia.site" }],
          destination: "/membros/admin",
        },
        // Link do cadastro grátis (anúncios, bio, WhatsApp): abre direto na tela de criar acesso.
        {
          source: "/gratis",
          has: [{ type: "host", value: "membros.bagencymidia.site" }],
          destination: "/membros",
        },
        // Áreas de produtores: membros.bagencymidia.site/<area>, /<area>/admin e /<area>/gratis.
        // Chama Acesa tem casa própria (app/chama-acesa/page.tsx), fora da área de membros. Cadastro grátis também abre lá.
        {
          source: "/chama-acesa/gratis",
          has: [{ type: "host", value: "membros.bagencymidia.site" }],
          destination: "/chama-acesa?cadastro=1",
        },
        {
          source: "/:area((?!chama-acesa$)[a-z0-9][a-z0-9-]{1,59})",
          has: [{ type: "host", value: "membros.bagencymidia.site" }],
          destination: "/membros/:area",
        },
        {
          source: "/:area([a-z0-9][a-z0-9-]{1,59})/:page(admin|gratis|comece)",
          has: [{ type: "host", value: "membros.bagencymidia.site" }],
          destination: "/membros/:area/:page",
        },
      ],
    };
  },
};

export default nextConfig;
