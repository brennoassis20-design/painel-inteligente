// Monta o que a tela precisa (estado + conteúdo liberado). Usado pela rota do servidor e pelo armazém local.
import type { Dia } from "./dias";
import type { AmigoChama } from "./extras";
import type { PlanoChama } from "./conta";
import type { ConfigLigas, Linha } from "./ligas";
import type { Meta } from "./marcos";
import type { Versiculo } from "./pratica";
import type { OfertasChama } from "./precos";
import type { GratidaoChama } from "./premium";
import type { Estado } from "./regras.ts";
import type { Plataforma } from "./plataforma.ts";

export interface Painel {
  estado: Estado;
  /** Pedidos de amizade esperando resposta (selo da aba Comunidade). */
  pedidosAmizade?: number;
  hoje: string;
  /** Hora do dia em São Paulo (0 a 24, fracionária): a liga cresce ao longo do dia. */
  hora: number;
  pago: boolean;
  dias: Dia[];
  versiculos: Versiculo[];
  ligas: ConfigLigas;
  /** Semente do grupo fictício da liga (user_id). */
  semente: string;
  nome: string;
  /** Foto, preferência do ranking e plano da própria pessoa (e-mail e dados de conta ficam em /api/membros/chama-conta). */
  /** Ninguém sabe o nome desta pessoa (cai em "Membro" no feed e no chat): a tela pede o nome. */
  semNome?: boolean;
  perfil: { foto: string | null; mostrarNoRanking: boolean; plano: PlanoChama };
  /** Ranking real da semana (só primeiro nome, foto e XP) quando há membros suficientes na liga; null = ranking fictício. */
  ranking: Linha[] | null;
  /** Liga mista: outros membros reais ativos da liga (abaixo do mínimo do ranking real), no lugar de fictícios. Opcional p/ painéis antigos. */
  outrosReais?: Linha[] | null;
  /** Código de convite da pessoa e endereço do cadastro grátis (sem o ?ref=). */
  codigo: string;
  conviteBase: string;
  /** Link antigo (pagamento único); só aparece se `ofertas` estiver sem links. */
  checkoutUrl: string | null;
  ofertas: OfertasChama;
  /** Metas da chama. O estudo só vem preenchido nas metas que a pessoa já alcançou (marcosLiberados). */
  marcos: Meta[];
  /** Banco de missões dos dias depois do 21. */
  missoes: string[];
  oferta365Url: string | null;
  /** Links da oferta de gratidão; opcional p/ painéis antigos. (Desligada: TODO Play Billing.) */
  gratidao?: GratidaoChama;
  /** "web" (padrão) ou "android" (app da Google Play). Define paywall, preços e telas. */
  plataforma?: Plataforma;
  /** true = ainda é o conteúdo de exemplo (dias.json não existe). */
  exemplo: boolean;
  /** Amigos convidados pela pessoa (Brasa de irmão). Só o servidor preenche; opcional p/ painéis antigos e a bancada. */
  amigosLista?: AmigoChama[];
  /** Brasa de irmão (21/12): amigos aceitos + convidados, com nome completo e foto. */
  amigosBrasa?: AmigoChama[];
}

/** Todos os 21 dias são grátis em todas as plataformas (o Premium não trava conteúdo). Parâmetros mantidos por compatibilidade. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- parâmetros mantidos por compatibilidade
export function diasLiberados(todos: Dia[], _pago = true, _plataforma: Plataforma = "web"): Dia[] {
  return todos;
}
