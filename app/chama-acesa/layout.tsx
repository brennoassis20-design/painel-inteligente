import type { Metadata, Viewport } from "next";

// Páginas públicas do Chama Acesa (política de privacidade e exclusão de conta). Sem login.
export const metadata: Metadata = { title: "Chama Acesa", robots: { index: true, follow: true } };
export const viewport: Viewport = { themeColor: "#0B0D14" };

export default function ChamaPublicoLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ background: "#0B0D14", color: "#E8E9EF", minHeight: "100dvh", fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", lineHeight: 1.65, fontSize: 16 }}>
      <style>{`.ca-doc{max-width:720px;margin:0 auto;padding:32px 20px 64px}.ca-doc h1{font-size:28px;line-height:1.2;margin:0 0 6px;color:#fff}.ca-doc h2{font-size:19px;margin:30px 0 8px;color:#FF9A3C}.ca-doc p,.ca-doc li{color:#C9CBD6}.ca-doc ul{padding-left:20px}.ca-doc a{color:#FFB366}.ca-doc .ca-nota{font-size:14px;color:#8E91A3}.ca-doc .ca-rev{border:1px dashed #FF9A3C;border-radius:10px;padding:10px 14px;background:#161922}`}</style>
      <main className="ca-doc">{children}</main>
    </div>
  );
}
