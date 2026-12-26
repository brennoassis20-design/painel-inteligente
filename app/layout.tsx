import type { Metadata, Viewport } from "next";
import { Figtree, Sora } from "next/font/google";
import "./globals.css";
import "./genio.css";
import "./painel.css";

const sora = Sora({
  subsets: ["latin"],
  variable: "--font-sora",
  display: "swap",
});

// Letra só do painel do aluno: sem preload para não pesar nas outras páginas.
const figtree = Figtree({
  subsets: ["latin"],
  variable: "--font-painel",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "Painel Inteligente",
  description: "Faça o pedido e receba o produto digital completo, com página de vendas e copy.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#07061a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${sora.variable} ${figtree.variable}`} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
