"use client";

// "Meu personagem" (19/12): editor do avatar do tempo de Jesus. Rosto, idade, cabelo, sobrancelha e barba são grátis;
// roupas, chapéus e óculos se compram com talentos (avatar-loja.ts). A pessoa pode provar qualquer peça; para salvar
// precisa ter as pagas. Ao salvar, o avatar vira a foto de perfil (mesmo envio da foto), então aparece na Liga, nos amigos e no chat.
import { useMemo, useState } from "react";
import { avatarSVG, BARBAS, CABELOS, CABELOS_COR, CHAPEUS, IDADES, normalizarAvatar, OCULOS, PELES, RARIDADE, ROSTOS, ROUPAS, SOBRANCELHAS, type Escolhas } from "@/lib/chama-acesa/avatar";
import { guardaRoupa, itemDaPeca, itensFaltando, ITENS_LOJA, type ItemLoja, type TipoItem } from "@/lib/chama-acesa/avatar-loja";
import { avatarParaFoto } from "@/lib/chama-acesa/foto";
import type { RespostaAcao } from "@/lib/chama-acesa/armazem";
import type { Acao, Estado } from "@/lib/chama-acesa/regras";
import { Talento } from "./Tesouro";

type Aba = "rosto" | "idade" | "cabelo" | "sobrancelha" | "barba" | "chapeu" | "oculos" | "roupa";
const ABAS: { id: Aba; nome: string }[] = [
  { id: "roupa", nome: "Roupa" }, { id: "rosto", nome: "Rosto" }, { id: "idade", nome: "Idade" }, { id: "cabelo", nome: "Cabelo" },
  { id: "sobrancelha", nome: "Sobrancelha" }, { id: "barba", nome: "Barba" }, { id: "chapeu", nome: "Cabeça" }, { id: "oculos", nome: "Óculos" },
];

function Svg({ a, t }: { a: Partial<Escolhas>; t: number }) {
  const html = useMemo(() => avatarSVG(a, t), [a, t]);
  // SVG gerado por nós (avatar.ts), sem texto do usuário.
  return <span className="ch-pers-svg" style={{ width: t, height: t }} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function PersonagemTela({ estado, nome, agir, toast, onFoto, onVoltar, onTesouro }: {
  estado: Estado;
  nome: string;
  agir: (a: Acao) => Promise<RespostaAcao | null>;
  toast: (t: string) => void;
  /** Grava a foto de perfil (null = sem conta, só salva o avatar). */
  onFoto: ((dados: string, mime: string) => Promise<unknown>) | null;
  onVoltar: () => void;
  onTesouro: () => void;
}) {
  const salvo = estado.extras?.avatar ?? null;
  const [a, setA] = useState<Escolhas>(() => normalizarAvatar(salvo));
  const [aba, setAba] = useState<Aba>("roupa");
  const [ocupado, setOcupado] = useState(false);
  const talentos = estado.talentos ?? 0;
  const tem = guardaRoupa(estado);
  const faltando = itensFaltando(estado, a);
  const mudar = (k: keyof Escolhas, v: string) => setA((x) => ({ ...x, [k]: v }));

  const rodar = async (f: () => Promise<boolean>) => {
    if (ocupado) return;
    setOcupado(true);
    try { await f(); } finally { setOcupado(false); }
  };

  const comprar = (i: ItemLoja) => rodar(async () => {
    const r = await agir({ tipo: "comprarItem", item: i.id });
    if (r) toast(`${i.nome} é sua!`);
    return Boolean(r);
  });

  const salvar = () => rodar(async () => {
    const { fundo: _semFundo, ...pecas } = a; // eslint-disable-line @typescript-eslint/no-unused-vars
    const r = await agir({ tipo: "salvarAvatar", avatar: pecas });
    if (!r) return false;
    if (onFoto) {
      try {
        const f = await avatarParaFoto(avatarSVG(a, 256));
        await onFoto(f.dados, f.mime);
      } catch {
        toast("Personagem salvo. Não deu para trocar a foto agora; tente salvar de novo.");
        return true;
      }
    }
    toast("Personagem salvo. Ele agora é a sua foto.");
    onVoltar();
    return true;
  });

  // Opções da aba: [valor, rótulo, prévia, item pago (se houver)]
  const opcoes = (): { k: keyof Escolhas; v: string; nome: string; item?: ItemLoja }[] => {
    const de = (k: keyof Escolhas, lista: Record<string, string>, tipo?: TipoItem) => Object.entries(lista).map(([v, nome]) => ({ k, v, nome, item: tipo ? itemDaPeca(tipo, v) : undefined }));
    switch (aba) {
      case "rosto": return [...Object.entries(ROSTOS).map(([v, r]) => ({ k: "rosto" as const, v, nome: r.nome })), ...Object.keys(PELES).map((v, i) => ({ k: "pele" as const, v, nome: `Pele ${i + 1}` }))];
      case "idade": return de("idade", IDADES);
      case "cabelo": return [...de("cabelo", CABELOS), ...Object.keys(CABELOS_COR).map((v) => ({ k: "corCabelo" as const, v, nome: (v.charAt(0).toUpperCase() + v.slice(1)).replace("_", " ") }))];
      case "sobrancelha": return de("sobrancelha", SOBRANCELHAS);
      case "barba": return de("barba", BARBAS);
      case "chapeu": return de("chapeu", CHAPEUS, "chapeu");
      case "oculos": return de("oculos", OCULOS, "oculos");
      case "roupa": return Object.entries(ROUPAS).map(([v, r]) => ({ k: "roupa" as const, v, nome: r.nome, item: itemDaPeca("roupa", v) }));
    }
  };

  return (
    <div className="ch-cheia ch-personagem">
      <div className="ch-pers-topo">
        <button type="button" className="ch-link ch-voltar-txt" onClick={onVoltar}>Voltar</button>
        <button type="button" className="ch-pers-saldo" onClick={onTesouro} aria-label={`${talentos} talentos. Abrir o Tesouro`}><Talento tam={16} /> {talentos}</button>
      </div>
      <div className="ch-pers-palco">
        <Svg a={a} t={168} />
        <b>{nome || "Meu personagem"}</b>
        {a.idade === "jovem" && a.barba !== "nenhuma" && <small className="ch-suave">Barba aparece no adulto e no idoso.</small>}
      </div>

      <div className="ch-pers-abas" role="tablist">
        {ABAS.map((x) => <button key={x.id} type="button" role="tab" aria-selected={aba === x.id} className={aba === x.id ? "on" : ""} onClick={() => setAba(x.id)}>{x.nome}</button>)}
      </div>

      <div className="ch-pers-grade">
        {opcoes().map((o) => {
          const escolhido = a[o.k] === o.v;
          const pago = o.item && !tem.includes(o.item.id);
          const prev = { ...a, [o.k]: o.v, fundo: o.k === "roupa" ? true : false } as Escolhas;
          const corCabelo = o.k === "corCabelo";
          return (
            <button key={`${o.k}-${o.v}`} type="button" className={`ch-pers-op${escolhido ? " on" : ""}${o.item ? ` r-${o.item.raridade}` : ""}`} onClick={() => mudar(o.k, o.v)} aria-pressed={escolhido} aria-label={`${o.nome}${pago ? `, ${o.item!.preco} talentos` : ""}`}>
              {corCabelo ? <i className="ch-pers-cor" style={{ background: CABELOS_COR[o.v] }} /> : <Svg a={prev} t={64} />}
              {pago && <span className="ch-pers-cadeado" aria-hidden="true">🔒</span>}
              <small>{pago ? <><Talento tam={11} /> {o.item!.preco}</> : o.item ? "Seu" : o.nome}</small>
            </button>
          );
        })}
      </div>

      <div className="ch-rodape ch-pers-rodape">
        {faltando.length > 0 ? (
          <>
            {faltando.map((i) => (
              <button key={i.id} type="button" className="ch-btn ch-btn-grande" disabled={ocupado || talentos < i.preco} onClick={() => void comprar(i)}>
                {talentos >= i.preco ? `Comprar ${i.nome} · ${i.preco} talentos` : `${i.nome}: faltam ${i.preco - talentos} talentos`}
              </button>
            ))}
            <p className="ch-nota">{RARIDADE[faltando[0].raridade].nome}: provando. Compre para salvar com essa peça.</p>
          </>
        ) : (
          <button type="button" className="ch-btn ch-btn-grande" disabled={ocupado} onClick={() => void salvar()}>Salvar personagem</button>
        )}
      </div>
    </div>
  );
}

/** Cartão no Tesouro: próxima peça do personagem e quanto falta (faz juntar e gastar talentos). */
export function LojaPersonagemCard({ estado, onAbrir }: { estado: Estado; onAbrir: () => void }) {
  const talentos = estado.talentos ?? 0;
  const proxima = ITENS_LOJA.filter((i) => !guardaRoupa(estado).includes(i.id) && i.tipo === "roupa");
  const alvo = proxima.find((i) => i.preco > talentos) ?? proxima[proxima.length - 1];
  const podeJa = proxima.filter((i) => i.preco <= talentos);
  const a = normalizarAvatar(estado.extras?.avatar ?? null);
  return (
    <section className="ch-card ch-loja-pers">
      <h2>Roupas do tempo de Jesus</h2>
      <div className="ch-loja-pers-linha">
        {alvo && <Svg a={{ ...a, roupa: alvo.peca }} t={72} />}
        <p className="ch-suave" style={{ margin: 0 }}>
          {podeJa.length > 0
            ? <>Você já pode comprar <b>{podeJa[podeJa.length - 1].nome}</b>{podeJa.length > 1 ? ` e mais ${podeJa.length - 1}` : ""}.</>
            : alvo ? <>Próxima: <b>{alvo.nome}</b> ({RARIDADE[alvo.raridade].nome}). Faltam <b>{alvo.preco - talentos}</b> talentos.</> : "Você já tem todas as roupas!"}
        </p>
      </div>
      <button type="button" className="ch-btn ch-btn-claro" onClick={onAbrir}>Abrir meu personagem</button>
    </section>
  );
}
