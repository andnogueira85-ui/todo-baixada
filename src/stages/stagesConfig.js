// Corredor de estações da SuperVia: Gramacho -> Corte Oito -> ... -> Central do Brasil
export const STAGES = [
  {
    id: "gramacho",
    number: "01",
    title: "ESTAÇÃO GRAMACHO",
    line: "Ramal Saracuruna • Duque de Caxias",
    backgroundPath: "../assets/stages/stage_01_gramacho_bg.jpg",
    introText: "O trem encosta em Gramacho. A família desce na plataforma para abrir caminho pelo ramal.",
    bossName: "Barão da Banca",
    nextStageId: "corte_oito",
    transitionImage: "../assets/transitions/stage1_to_stage2.jpg",
    transitionCaption: "Fim de tarde no Ramal Saracuruna: o grupo parte de Gramacho rumo a Corte Oito."
  },
  {
    id: "corte_oito",
    number: "02",
    title: "ESTAÇÃO CORTE OITO",
    line: "Ramal Saracuruna • Duque de Caxias",
    backgroundPath: "../assets/stages/stage_02_corte_oito_intro.jpg",
    introText: "Chegada a Corte Oito ao pôr do sol. Novos capangas fecham a passagem junto à linha.",
    bossName: "Capanga-Mor do Desvio",
    nextStageId: "central_do_brasil",
    transitionImage: "../assets/transitions/stage1_to_stage2.jpg",
    transitionCaption: "Avançando pelos trilhos rumo ao terminal da Central do Brasil."
  },
  {
    id: "central_do_brasil",
    number: "FINAL",
    title: "CENTRAL DO BRASIL",
    line: "Terminal Central • Confronto Final",
    backgroundPath: "../assets/stages/stage_final_central_do_brasil_bg.jpg",
    introText: "O relógio da Central marca o acerto final no saguão e nas plataformas.",
    bossName: "Comandante da Central",
    nextStageId: null,
    transitionImage: null,
    transitionCaption: "Vitória da família no terminal da Central do Brasil!"
  }
];
