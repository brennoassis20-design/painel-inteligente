"use client";

// "Meu personagem" (19/12): editor do avatar do tempo de Jesus. Primeiro a pessoa escolhe homem ou mulher (uma vez só) e
// só vê as peças do seu sexo. Rosto, idade, cabelo, sobrancelha e barba são grátis; roupas, chapéus e óculos se compram
// com talentos (avatar-loja.ts). Dá para provar qualquer peça; para salvar precisa ter as pagas. Ao salvar, o servidor
// transforma o personagem na foto de perfil (aparece na Liga, nos amigos e no chat). Foto do celular é só Premium.
import { useState } from "react";
import { RARIDADE, ROUPAS, SEXOS, type Sexo } from "@/lib/chama-acesa/avatar";
import { BARBAS3, CABELOS3, CORES_CABELO3, normalizarAvatar3, PADRAO3, PELES3, ROSTOS3, serializarAvatar3, type Avatar3 } from "@/lib/chama-acesa/avatar3d";
import { guardaRoupa, itemDaPeca, itensDoSexo, itensFaltando, sexoTravado, type ItemLoja } from "@/lib/chama-acesa/avatar-loja";
import type { RespostaAcao } from "@/lib/chama-acesa/armazem";
import type { Acao, Estado } from "@/lib/chama-acesa/regras";
import { Boneco3 } from "./Boneco3";
import { Talento } from "./Tesouro";

// Avatar 3D (22/12): personagem estilo animação em camadas. Roupa fixa (imagem), e rosto, pele, cabelo, cor e barba trocam.
type Aba = "roupa" | "rosto" | "pele" | "cabelo" | "cor" | "barba";
const ABAS: { id: Aba; nome: string; so?: Sexo }[] = [
  { id: "roupa", nome: "Roupa" }, { id: "rosto", nome: "Rosto" }, { id: "pele", nome: "Pele" },
  { id: "cabelo", nome: "Cabelo" }, { id: "cor", nome: "Cor do cabelo" }, { id: "barba", nome: "Barba", so: "m" },
];

/** Primeira vez: homem ou mulher. Escolhido uma vez só. */
function EscolherSexo({ base, ocupado, onEscolher, onVoltar }: { base: Avatar3; ocupado: boolean; onEscolher: (s: Sexo) => void; onVoltar: () => void }) {
  const [marcado, setMarcado] = useState<Sexo | null>(null);
  return (
    <div className="ch-cheia ch-personagem ch-pers-sexo">
      <button type="button" className="ch-link ch-voltar-txt" onClick={onVoltar}>Voltar</button>
      <h1>Seu personagem é</h1>
      <p className="ch-suave">Você só vê as roupas e peças do seu personagem.</p>
      <div className="ch-pers-sexo-op">
        {(["m", "f"] as Sexo[]).map((s) => (
          <button key={s} type="button" className={marcado === s ? "on" : ""} aria-pressed={marcado === s} onClick={() => setMarcado(s)}>
            <Boneco3 a={{ ...PADRAO3[s], pele: base.pele }} largura={110} />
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
  const [a, setA] = useState<Avatar3>(() => normalizarAvatar3(salvo));
  const [aba, setAba] = useState<Aba>("roupa");
  const [ocupado, setOcupado] = useState(false);
  const talentos = estado.talentos ?? 0;
  const tem = guardaRoupa(estado);
  const faltando = itensFaltando(estado, a);
  const mudar = (k: keyof Avatar3, v: string) => setA((x) => ({ ...x, [k]: v }));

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
          const novo: Avatar3 = { ...PADRAO3[s], pele: a.pele };
          const r = await agir({ tipo: "salvarAvatar", avatar: serializarAvatar3(novo) });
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
    const r = await agir({ tipo: "salvarAvatar", avatar: serializarAvatar3(a) });
    if (!r) return false;
    toast("Personagem salvo. Ele agora é a sua foto.");
    onVoltar();
    return true;
  });

  type Op = { k: keyof Avatar3; v: string; nome: string; item?: ItemLoja; cor?: string; modo?: "corpo" | "rosto" };
  const opcoes = (): Op[] => {
    const lista = (k: keyof Avatar3, o: Record<string, string>): Op[] => Object.entries(o).map(([v, nome]) => ({ k, v, nome, modo: "rosto" }));
    switch (aba) {
      case "roupa": return Object.entries(ROUPAS).filter(([, r]) => !r.sexo || r.sexo === a.sexo).map(([v, r]) => ({ k: "roupa", v, nome: r.nome, item: itemDaPeca("roupa", v), modo: "corpo" }));
      case "rosto": return lista("rosto", ROSTOS3[a.sexo]);
      case "cabelo": return lista("cabelo", CABELOS3[a.sexo]);
      case "barba": return lista("barba", BARBAS3);
      case "pele": return Object.entries(PELES3).map(([v, p]) => ({ k: "pele", v, nome: p.nome, cor: p.cor }));
      case "cor": return Object.entries(CORES_CABELO3).map(([v, p]) => ({ k: "corCabelo", v, nome: p.nome, cor: p.cor }));
    }
  };

  return (
    <div className="ch-cheia ch-personagem">
      <div className="ch-pers-topo">
        <button type="button" className="ch-link ch-voltar-txt" onClick={onVoltar}>Voltar</button>
        <button type="button" className="ch-pers-saldo" onClick={onTesouro} aria-label={`${talentos} talentos. Abrir o Tesouro`}><Talento tam={16} /> {talentos}</button>
      </div>
      <div className="ch-pers-palco v3">
        <Boneco3 a={a} largura={176} alt={nome || "Meu personagem"} />
        <b>{nome || "Meu personagem"}</b>
      </div>

      <div className="ch-pers-abas v3" role="tablist">
        {ABAS.filter((x) => !x.so || x.so === a.sexo).map((x) => <button key={x.id} type="button" role="tab" aria-selected={aba === x.id} className={aba === x.id ? "on" : ""} onClick={() => setAba(x.id)}>{x.nome}</button>)}
      </div>

      <div className="ch-pers-grade">
        {opcoes().map((o) => {
          const escolhido = a[o.k] === o.v;
          const pago = o.item && !tem.includes(o.item.id);
          const prev = { ...a, [o.k]: o.v } as Avatar3;
          return (
            <button key={`${o.k}-${o.v}`} type="button" className={`ch-pers-op${escolhido ? " on" : ""}${o.modo === "rosto" ? " rosto" : ""}${o.item ? ` r-${o.item.raridade}` : ""}`} onClick={() => mudar(o.k, o.v)} aria-pressed={escolhido} aria-label={`${o.nome}${pago ? `, ${o.item!.preco} talentos` : ""}`}>
              {o.cor ? <i className="ch-pers-cor" style={{ background: o.cor }} /> : <Boneco3 a={prev} modo={o.modo} largura={o.modo === "corpo" ? 64 : 64} />}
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
  const a = normalizarAvatar3(estado.extras?.avatar ?? null);
  const proxima = itensDoSexo(a.sexo).filter((i) => !guardaRoupa(estado).includes(i.id) && i.tipo === "roupa");
  const alvo = proxima.find((i) => i.preco > talentos) ?? proxima[proxima.length - 1];
  const podeJa = proxima.filter((i) => i.preco <= talentos);
  return (
    <section className="ch-card ch-loja-pers">
      <h2>Roupas do tempo de Jesus</h2>
      <div className="ch-loja-pers-linha">
        {alvo && <Boneco3 a={{ ...a, roupa: alvo.peca }} largura={56} />}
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
