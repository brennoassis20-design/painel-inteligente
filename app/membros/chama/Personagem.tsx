"use client";

// "Meu personagem" (19/12): editor do avatar do tempo de Jesus. Primeiro a pessoa escolhe homem ou mulher (uma vez só) e
// só vê as peças do seu sexo. Rosto, idade, cabelo, sobrancelha e barba são grátis; roupas, chapéus e óculos se compram
// com talentos (avatar-loja.ts). Dá para provar qualquer peça; para salvar precisa ter as pagas. Ao salvar, o servidor
// transforma o personagem na foto de perfil (aparece na Liga, nos amigos e no chat). Foto do celular é só Premium.
import { useMemo, useState } from "react";
import { avatarSVG, BARBAS, CABELOS, CABELOS_COR, CHAPEUS, IDADES, normalizarAvatar, OCULOS, PADRAO_SEXO, PELES, permitido, RARIDADE, ROSTOS, ROUPAS, SEXOS, SOBRANCELHAS, type Escolhas, type Sexo } from "@/lib/chama-acesa/avatar";
import { guardaRoupa, itemDaPeca, itensDoSexo, itensFaltando, sexoTravado, type ItemLoja, type TipoItem } from "@/lib/chama-acesa/avatar-loja";
import type { RespostaAcao } from "@/lib/chama-acesa/armazem";
import type { Acao, Estado } from "@/lib/chama-acesa/regras";
import { Talento } from "./Tesouro";

type Aba = "rosto" | "idade" | "cabelo" | "sobrancelha" | "barba" | "chapeu" | "oculos" | "roupa";
const ABAS: { id: Aba; nome: string; so?: Sexo }[] = [
  { id: "roupa", nome: "Roupa" }, { id: "rosto", nome: "Rosto" }, { id: "idade", nome: "Idade" }, { id: "cabelo", nome: "Cabelo" },
  { id: "sobrancelha", nome: "Sobrancelha" }, { id: "barba", nome: "Barba", so: "m" }, { id: "chapeu", nome: "Cabeça" }, { id: "oculos", nome: "Óculos" },
];

function Svg({ a, t }: { a: Partial<Escolhas>; t: number }) {
  const html = useMemo(() => avatarSVG(a, t), [a, t]);
  // SVG gerado por nós (avatar.ts), sem texto do usuário.
  return <span className="ch-pers-svg" style={{ width: t, height: t }} dangerouslySetInnerHTML={{ __html: html }} />;
}

const semFundo = (a: Escolhas): Record<string, string> => {
  const { fundo: _f, ...pecas } = a; // eslint-disable-line @typescript-eslint/no-unused-vars
  return pecas;
};

/** Primeira vez: homem ou mulher. Escolhido uma vez só. */
function EscolherSexo({ base, ocupado, onEscolher, onVoltar }: { base: Escolhas; ocupado: boolean; onEscolher: (s: Sexo) => void; onVoltar: () => void }) {
  const [marcado, setMarcado] = useState<Sexo | null>(null);
  return (
    <div className="ch-cheia ch-personagem ch-pers-sexo">
      <button type="button" className="ch-link ch-voltar-txt" onClick={onVoltar}>Voltar</button>
      <h1>Seu personagem é</h1>
      <p className="ch-suave">Você só vê as roupas e peças do seu personagem.</p>
      <div className="ch-pers-sexo-op">
        {(["m", "f"] as Sexo[]).map((s) => (
          <button key={s} type="button" className={marcado === s ? "on" : ""} aria-pressed={marcado === s} onClick={() => setMarcado(s)}>
            <Svg a={normalizarAvatar({ ...PADRAO_SEXO[s], pele: base.pele, rosto: base.rosto, sexo: s })} t={120} />
            <b>{SEXOS[s]}</b>
          </button>
        ))}
      </div>
      {marcado && (
        <div className="ch-pers-rodape">
          <p className="ch-nota"><b>Essa escolha é uma vez só.</b> Depois não dá para trocar entre homem e mulher.</p>
          <button type="button" className="ch-btn ch-btn-grande" disabled={ocupado} onClick={() => onEscolher(marcado)}>Confirmar: {SEXOS[marcado]}</button>
        </div>
      )}
    </div>
  );
}

export function PersonagemTela({ estado, nome, agir, toast, onVoltar, onTesouro }: {
  estado: Estado;
  nome: string;
  agir: (a: Acao) => Promise<RespostaAcao | null>;
  toast: (t: string) => void;
  onVoltar: () => void;
  onTesouro: () => void;
}) {
  const salvo = estado.extras?.avatar ?? null;
  const travado = sexoTravado(estado);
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

  if (!travado) {
    return (
      <EscolherSexo
        base={a}
        ocupado={ocupado}
        onVoltar={onVoltar}
        onEscolher={(s) => void rodar(async () => {
          // Grava já: trava o sexo e o personagem inicial vira a foto.
          const novo = normalizarAvatar({ ...semFundo(a), sexo: s });
          const r = await agir({ tipo: "salvarAvatar", avatar: semFundo(novo) });
          if (r) { setA(novo); toast(`Pronto! Agora monte o seu personagem.`); }
          return Boolean(r);
        })}
      />
    );
  }

  const comprar = (i: ItemLoja) => rodar(async () => {
    const r = await agir({ tipo: "comprarItem", item: i.id });
    if (r) toast(`${i.nome}: comprado!`);
    return Boolean(r);
  });

  const salvar = () => rodar(async () => {
    const r = await agir({ tipo: "salvarAvatar", avatar: semFundo(a) });
    if (!r) return false;
    toast("Personagem salvo. Ele agora é a sua foto.");
    onVoltar();
    return true;
  });

  // Opções da aba, só as do sexo do personagem.
  const opcoes = (): { k: keyof Escolhas; v: string; nome: string; item?: ItemLoja }[] => {
    const de = (k: keyof Escolhas, lista: Record<string, string>, tipo?: TipoItem) =>
      Object.entries(lista).filter(([v]) => permitido(a.sexo, k, v)).map(([v, nome]) => ({ k, v, nome, item: tipo ? itemDaPeca(tipo, v) : undefined }));
    switch (aba) {
      case "rosto": return [...Object.entries(ROSTOS).map(([v, r]) => ({ k: "rosto" as const, v, nome: r.nome })), ...Object.keys(PELES).map((v, i) => ({ k: "pele" as const, v, nome: `Pele ${i + 1}` }))];
      case "idade": return de("idade", IDADES);
      case "cabelo": return [...de("cabelo", CABELOS), ...Object.keys(CABELOS_COR).map((v) => ({ k: "corCabelo" as const, v, nome: (v.charAt(0).toUpperCase() + v.slice(1)).replace("_", " ") }))];
      case "sobrancelha": return de("sobrancelha", SOBRANCELHAS);
      case "barba": return de("barba", BARBAS);
      case "chapeu": return de("chapeu", CHAPEUS, "chapeu");
      case "oculos": return de("oculos", OCULOS, "oculos");
      case "roupa": return Object.entries(ROUPAS).filter(([v]) => permitido(a.sexo, "roupa", v)).map(([v, r]) => ({ k: "roupa" as const, v, nome: r.nome, item: itemDaPeca("roupa", v) }));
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
        {aba === "barba" && a.idade === "jovem" && <small className="ch-suave">A barba aparece no adulto e no idoso.</small>}
      </div>

      <div className="ch-pers-abas" role="tablist">
        {ABAS.filter((x) => !x.so || x.so === a.sexo).map((x) => <button key={x.id} type="button" role="tab" aria-selected={aba === x.id} className={aba === x.id ? "on" : ""} onClick={() => setAba(x.id)}>{x.nome}</button>)}
      </div>

      <div className="ch-pers-grade">
        {opcoes().map((o) => {
          const escolhido = a[o.k] === o.v;
          const pago = o.item && !tem.includes(o.item.id);
          const prev = { ...a, [o.k]: o.v, fundo: o.k === "roupa" } as Escolhas;
          if (o.k === "barba" && a.idade === "jovem") prev.idade = "adulto";
          return (
            <button key={`${o.k}-${o.v}`} type="button" className={`ch-pers-op${escolhido ? " on" : ""}${o.item ? ` r-${o.item.raridade}` : ""}`} onClick={() => mudar(o.k, o.v)} aria-pressed={escolhido} aria-label={`${o.nome}${pago ? `, ${o.item!.preco} talentos` : ""}`}>
              {o.k === "corCabelo" ? <i className="ch-pers-cor" style={{ background: CABELOS_COR[o.v] }} /> : <Svg a={prev} t={64} />}
              {pago && <span className="ch-pers-cadeado" aria-hidden="true">🔒</span>}
              <small>{pago ? <><Talento tam={11} /> {o.item!.preco}</> : o.nome}</small>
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
            <p className="ch-nota">{RARIDADE[faltando[0].raridade].nome}: você está provando. Compre para salvar com essa peça.</p>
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
  const a = normalizarAvatar(estado.extras?.avatar ?? null);
  const proxima = itensDoSexo(a.sexo).filter((i) => !guardaRoupa(estado).includes(i.id) && i.tipo === "roupa");
  const alvo = proxima.find((i) => i.preco > talentos) ?? proxima[proxima.length - 1];
  const podeJa = proxima.filter((i) => i.preco <= talentos);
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
