import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import { CHAMA_ICONES, CHAMA_NOME } from "@/lib/chama-acesa/acesso-regra";
import { COR_DO_TEMA, SCRIPT_TEMA, TEMA_PADRAO } from "@/lib/chama-acesa/tema";
import "../../membros/membros.css";

// Casa própria do Chama Acesa (membros.bagencymidia.site/chama-acesa): o app abre direto aqui, sem passar pela área de membros (Gênio Play).
// A tela de login usa os mesmos estilos da área (membros.css + fonte Figtree), por isso vêm junto.
const figtree = Figtree({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800", "900"], variable: "--font-gp", display: "swap" });

export const metadata: Metadata = {
  title: CHAMA_NOME,
  robots: { index: false, follow: false },
  manifest: "/api/membros/manifest?area=chama-acesa",
  icons: { icon: CHAMA_ICONES.i192, shortcut: CHAMA_ICONES.i192, apple: [{ url: CHAMA_ICONES.i180, sizes: "180x180", type: "image/png" }] },
  appleWebApp: { capable: true, title: CHAMA_NOME, statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  other: { "apple-mobile-web-app-capable": "yes", "mobile-web-app-capable": "yes" },
};

export const viewport: Viewport = { themeColor: COR_DO_TEMA[TEMA_PADRAO], viewportFit: "cover" };

export default function ChamaCasaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={figtree.variable}>
      {/* Tema salvo aplicado antes da primeira pintura: a tela não pisca. */}
      <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      {children}
    </div>
  );
}
