// Corredor de cenários emblemáticos do Rio de Janeiro (Capital + Baixada)
// Inclui Estações de Trem como estágio dedicado + Lapa, Copacabana, Parque de Madureira e Praia da Barra
export const STAGES = [
  {
    id: "estacoes_trem",
    number: "01",
    title: "ESTAÇÕES DE TREM",
    line: "Baixada ➔ Central do Brasil",
    zone: "Baixada / Ramal Saracuruna",
    mapX: 300,
    mapY: 205,
    backgroundPath: "../assets/stages/stage_01_gramacho_bg.jpg",
    introText: "O trem encosta na plataforma. A família abre caminho pelas estações rumo ao Centro.",
    bossName: "Barão da Banca",
    nextStageId: "parque_madureira",
    transitionImage: "../assets/transitions/stage1_to_stage2.jpg"
  },
  {
    id: "parque_madureira",
    number: "02",
    title: "PARQUE DE MADUREIRA",
    line: "Zona Norte • Capital",
    zone: "Zona Norte",
    mapX: 500,
    mapY: 295,
    backgroundPath: "../assets/stages/stage_madureira_bg.jpg",
    introText: "Pistas, praças e muito espaço aberto em Madureira. Hora do controle de multidão!",
    bossName: "Rei do Passinho Malandro",
    nextStageId: "lapa",
    transitionImage: null
  },
  {
    id: "lapa",
    number: "03",
    title: "LAPA",
    line: "Centro Histórico • Noite",
    zone: "Centro",
    mapX: 730,
    mapY: 365,
    backgroundPath: "../assets/stages/stage_lapa_bg.jpg",
    introText: "Sob os Arcos da Lapa, o combate fica fechado entre o calçamento e os sobrados.",
    bossName: "Capanga-Mor dos Arcos",
    nextStageId: "copacabana",
    transitionImage: null
  },
  {
    id: "copacabana",
    number: "04",
    title: "COPACABANA",
    line: "Zona Sul • Orla",
    zone: "Zona Sul",
    mapX: 920,
    mapY: 475,
    backgroundPath: "../assets/stages/stage_copacabana_bg.jpg",
    introText: "Calçadão em pedras portuguesas, quiosques e disputas intensas à beira-mar.",
    bossName: "Magnata do Quiosque",
    nextStageId: "praia_barra",
    transitionImage: null
  },
  {
    id: "praia_barra",
    number: "FINAL",
    title: "PRAIA DA BARRA",
    line: "Barra da Tijuca • Litoral",
    zone: "Barra / Zona Oeste",
    mapX: 485,
    mapY: 535,
    backgroundPath: "../assets/stages/stage_praia_barra_bg.jpg",
    introText: "Faixa de areia extensa e confronto final na orla da Barra da Tijuca!",
    bossName: "Comandante da Orla",
    nextStageId: null,
    transitionImage: null
  }
];
