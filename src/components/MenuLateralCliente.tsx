"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  KanbanSquare,
  CalendarDays,
  BarChart3,
  MessagesSquare,
  LayoutDashboard,
  Users,
  FileText,
  UserRound,
  ListChecks,
  Settings,
  Gauge,
  Smartphone,
} from "lucide-react";
import LogoHerval from "@/components/LogoHerval";
import MenuGaveta from "@/components/MenuGaveta";

/**
 * O menu de quem é cliente (`cliente_admin` ou `cliente_operacional`).
 *
 * É o `MenuLateral` da Herval, só que cortado para as telas do cliente:
 * visão geral, leads (Funil), conversas (Atendimento, de onde também sai a
 * mensagem manual), fila de tarefas (só as da própria clínica — quem recorta
 * é o banco), relatórios e agenda. Fora daqui:
 * Teste da IA, Régua de Automação, Clientes, Procedimentos,
 * Estratégia do Cliente, Quebra de Objeções e Integrações — tudo isso é
 * operação da Herval sobre VÁRIOS clientes, não ferramenta de um cliente
 * sobre a própria conta.
 *
 * Templates de WhatsApp é a exceção, e entrou depois: o mesmo endereço mostra
 * duas telas diferentes, e o cliente cai na versão que só mostra (ver
 * `VisaoDeTemplates` e a página de `/templates-whatsapp`). Ele não escreve
 * nem reordena nada ali — nem pela tela, nem pelo banco, que dá ao papel de
 * cliente apenas o SELECT da própria clínica. Vale para os dois papéis de
 * cliente e não entra na permissão por tela do colaborador: é texto que a
 * clínica mandou enviar em nome dela, não dado de lead.
 *
 * Equipe é a sexta, e só aparece para `cliente_admin` — é de lá que ela
 * convida colaborador para a própria clínica. `cliente_operacional` não vê o
 * link porque não é quem convida (ver `exigirClienteAdmin`): se entrasse na
 * tela, só cairia de volta na Visão Geral.
 *
 * Das quatro telas opcionais (Leads, Conversas, Relatórios, Agenda), um
 * colaborador só vê as que o `cliente_admin` liberou para ele, em Equipe —
 * `telasPermitidas` chega como `null` (sem restrição, mostra as quatro) para
 * todo mundo que não é colaborador, e como vetor (possivelmente vazio) só
 * para `cliente_operacional`. Visão Geral nunca é filtrada: é a única tela
 * que todo cliente sempre vê.
 *
 * Note que este arquivo não importa nada de `@/lib/autorizacao`, de
 * propósito: aquele módulo carrega `next/headers` por baixo (via
 * `criarClienteServidor`), e um Client Component que importasse dali
 * quebraria o build. Por isso as chaves de tela aparecem aqui como texto
 * literal, repetindo `TELAS_CONTROLAVEIS` daquele arquivo em vez de
 * reaproveitá-la.
 *
 * Esconder o link aqui não é a tranca de verdade — é só não oferecer o
 * caminho. Quem impede de fato é `exigirHervalAdmin` (para as telas da
 * Herval), `exigirClienteAdmin` (para Equipe) e `exigirTela` (para as quatro
 * telas opcionais), chamados na primeira linha de cada uma daquelas páginas:
 * são eles que fazem digitar o endereço na mão não servir de nada.
 */
const itensFixos = [
  {
    href: "/visao-geral",
    rotulo: "Visão Geral",
    Icone: LayoutDashboard,
    tela: null,
  },
  {
    href: "/funil",
    rotulo: "Leads",
    Icone: KanbanSquare,
    tela: "funil" as const,
  },
  {
    href: "/atendimento",
    rotulo: "Conversas",
    Icone: MessagesSquare,
    tela: "atendimento" as const,
  },
  {
    // Mesma tela da Herval, recortada pelo banco para a clínica de quem está
    // logado. Segue a liberação de Conversas porque abrir a tarefa mostra a
    // conversa do lead (ver a página de `/fila-de-tarefas`).
    href: "/fila-de-tarefas",
    rotulo: "Fila de Tarefas",
    Icone: ListChecks,
    tela: "atendimento" as const,
  },
  {
    href: "/relatorios",
    rotulo: "Relatórios",
    Icone: BarChart3,
    tela: "relatorios" as const,
  },
  {
    href: "/agenda",
    rotulo: "Agenda",
    Icone: CalendarDays,
    tela: "agenda" as const,
  },
  {
    // Seção própria, com liberação própria em Equipe (`pacientes`).
    href: "/pacientes",
    rotulo: "Pacientes",
    Icone: UserRound,
    tela: "pacientes" as const,
  },
  {
    href: "/templates-whatsapp",
    rotulo: "Templates de WhatsApp",
    Icone: FileText,
    tela: null,
  },
  {
    // Conexão self-service via QR Code (Evolution API). Sempre visível, como
    // Visão Geral: não é uma das quatro telas controláveis por Equipe, porque
    // o dono decidiu que cliente_admin E cliente_operacional administram a
    // própria conexão sem depender de ninguém liberar isso por colaborador.
    href: "/whatsapp",
    rotulo: "WhatsApp",
    Icone: Smartphone,
    tela: null,
  },
];

const itemDeEquipe = {
  href: "/equipe",
  rotulo: "Equipe",
  Icone: Users,
};

// Exclusivos do colaborador_crc — nenhum cliente (admin ou operacional) vê
// estes dois, por isso não entram em `itensFixos` nem em `telasPermitidas`.
const itemDeConfiguracoesClinica = {
  href: "/configuracoes-clinica",
  rotulo: "Configurações da clínica",
  Icone: Settings,
};

const itemDeMetricas = {
  href: "/metricas",
  rotulo: "Métricas",
  Icone: Gauge,
};

export default function MenuLateralCliente({
  mostrarEquipe = false,
  mostrarConfiguracoesClinica = false,
  mostrarMetricas = false,
  telasPermitidas = null,
}: {
  mostrarEquipe?: boolean;
  /** Só `true` para `colaborador_crc` — ver o comentário em `layout.tsx`. */
  mostrarConfiguracoesClinica?: boolean;
  /** Só `true` para `colaborador_crc` — ver o comentário em `layout.tsx`. */
  mostrarMetricas?: boolean;
  /**
   * `null` é "sem restrição" — mostra as quatro telas opcionais. Um vetor
   * (mesmo vazio) só chega aqui para `cliente_operacional`; o restante dos
   * itens (`tela: null`, como Visão Geral) nunca é filtrado por ele.
   */
  telasPermitidas?: string[] | null;
}) {
  const caminho = usePathname();

  const itensLiberados = itensFixos.filter(
    (item) =>
      item.tela === null ||
      telasPermitidas === null ||
      telasPermitidas.includes(item.tela),
  );

  const itens = [
    ...itensLiberados,
    ...(mostrarEquipe ? [itemDeEquipe] : []),
    ...(mostrarConfiguracoesClinica ? [itemDeConfiguracoesClinica] : []),
    ...(mostrarMetricas ? [itemDeMetricas] : []),
  ];

  return (
    <MenuGaveta>
      <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-6">
        {itens.map(({ href, rotulo, Icone }) => {
          const ativo =
            caminho === href ||
            (href !== "/" && caminho.startsWith(`${href}/`));
          return (
            <Link
              key={href}
              href={href}
              aria-current={ativo ? "page" : undefined}
              className={[
                "flex items-center gap-3 rounded-controle px-3.5 py-3 text-sm transition-colors",
                ativo
                  ? "bg-herval-verde font-bold text-herval-preto"
                  : "font-medium text-white/70 hover:bg-white/10 hover:text-herval-branco",
              ].join(" ")}
            >
              <Icone className="h-4 w-4 shrink-0" />
              {rotulo}
            </Link>
          );
        })}
      </nav>

      <div className="flex shrink-0 items-center gap-2.5 border-t border-white/10 px-5 py-5">
        <LogoHerval className="h-8 w-8 shrink-0 rounded-controle" />
        <div className="min-w-0">
          <p className="text-xs font-medium text-white/50">Helô - Herval AI</p>
          <p className="mt-0.5 text-[11px] font-medium leading-tight text-white/35">
            Desenvolvido por Herval Marketing®
          </p>
        </div>
      </div>
    </MenuGaveta>
  );
}
