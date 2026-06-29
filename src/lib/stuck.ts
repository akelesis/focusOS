export type StuckReason = "start" | "large" | "tired" | "distracted" | "fear";

export const stuckReasons: Array<{ id: StuckReason; label: string }> = [
  { id: "start", label: "Nao sei por onde comecar" },
  { id: "large", label: "Esta muito grande" },
  { id: "tired", label: "Estou cansado" },
  { id: "distracted", label: "Estou distraido" },
  { id: "fear", label: "Estou com medo de errar" }
];

export function unstuckPlan(reason: StuckReason, stepTitle: string) {
  const plans: Record<StuckReason, string[]> = {
    start: [
      "Abra apenas o arquivo ou ferramenta relacionada ao passo.",
      `Escreva uma linha ruim sobre: ${stepTitle}.`,
      "Pare por 30 segundos e transforme essa linha na menor acao executavel."
    ],
    large: [
      "Reduza o passo para uma entrega de 10 minutos.",
      "Crie um rascunho sem tentar finalizar.",
      "Conclua somente a primeira parte visivel."
    ],
    tired: [
      "Escolha uma versao de baixa energia deste passo.",
      "Trabalhe por 8 minutos com permissao para parar.",
      "Ao terminar, registre uma nota curta em vez de otimizar."
    ],
    distracted: [
      "Feche uma aba ou janela que nao pertence a este passo.",
      "Ative um timer de 12 minutos.",
      "Volte para a frase: qual e a proxima acao fisica?"
    ],
    fear: [
      "Crie uma versao reversivel e pequena.",
      "Defina o criterio minimo de pronto antes de mexer no resto.",
      "Faça um commit ou nota de seguranca depois do primeiro avanço."
    ]
  };

  return plans[reason];
}
