export const STAGES = [
  {
    id: "estacoes_trem",
    number: "01",
    title: "ESTAÇÕES DE TREM",
    line: "Gramacho ➔ Central do Brasil",
    zone: "Baixada / Ramal Saracuruna",
    mapX: 300,
    mapY: 205,
    backgroundPath: "../assets/stages/stage_01_gramacho_bg.jpg",
    introText: "O trem encosta na plataforma. A família abre caminho pelas estações rumo ao Centro.",
    bossName: "Barão da Banca",
    nextStageId: "parque_madureira",
    transitionImage: "../assets/transitions/stage1_to_stage2.jpg",
    waves: [
      { lockX: 420, enemies: [{ name: "Capanga da Linha", hp: 68, y: 520 }, { name: "Golpista do Calçadão", hp: 68, y: 580 }] },
      { lockX: 1120, enemies: [{ name: "Capanga da Linha", hp: 72, y: 500 }, { name: "Baderneiro", hp: 64, y: 560 }, { name: "Golpista do Calçadão", hp: 72, y: 610 }] },
      { lockX: 1850, isBossWave: true, enemies: [{ name: "Barão da Banca", hp: 190, y: 550, isBoss: true }, { name: "Capanga da Linha", hp: 60, y: 500 }] }
    ]
  },
  {
    id: "parque_madureira",
    number: "02",
    title: "PARQUE DE MADUREIRA",
    line: "Zona Norte • Capital",
    zone: "Zona Norte",
    mapX: 500,
    mapY: 295,
    backgroundPath: "../assets/stages/stage_02_corte_oito_intro.jpg",
    introText: "Pistas, praças e muito espaço aberto. Hora do controle de multidão!",
    bossName: "Rei do Passinho Malandro",
    nextStageId: "lapa",
    transitionImage: null,
    waves: [
      { lockX: 450, enemies: [{ name: "Baderneiro", hp: 76, y: 510 }, { name: "Golpista do Calçadão", hp: 82, y: 590 }] },
      { lockX: 1200, enemies: [{ name: "Capanga da Linha", hp: 85, y: 495 }, { name: "Baderneiro", hp: 78, y: 555 }, { name: "Segurança Corrupto", hp: 90, y: 615 }] },
      { lockX: 1900, isBossWave: true, enemies: [{ name: "Rei do Passinho Malandro", hp: 230, y: 550, isBoss: true }, { name: "Baderneiro", hp: 70, y: 510 }] }
    ]
  },
  {
    id: "lapa",
    number: "03",
    title: "LAPA",
    line: "Centro Histórico • Noite",
    zone: "Centro",
    mapX: 730,
    mapY: 365,
    backgroundPath: "../assets/stages/stage_final_central_do_brasil_bg.jpg",
    introText: "Sob os Arcos da Lapa, o combate fica fechado entre o calçamento e os sobrados.",
    bossName: "Capanga-Mor dos Arcos",
    nextStageId: "copacabana",
    transitionImage: null,
    waves: [
      { lockX: 460, enemies: [{ name: "Capanga da Linha", hp: 90, y: 520 }, { name: "Segurança Corrupto", hp: 95, y: 590 }] },
      { lockX: 1220, enemies: [{ name: "Baderneiro", hp: 88, y: 500 }, { name: "Golpista do Calçadão", hp: 94, y: 560 }, { name: "Segurança Corrupto", hp: 100, y: 610 }] },
      { lockX: 1920, isBossWave: true, enemies: [{ name: "Capanga-Mor dos Arcos", hp: 280, y: 550, isBoss: true }, { name: "Segurança Corrupto", hp: 85, y: 595 }] }
    ]
  },
  {
    id: "copacabana",
    number: "04",
    title: "COPACABANA",
    line: "Zona Sul • Orla",
    zone: "Zona Sul",
    mapX: 920,
    mapY: 475,
    backgroundPath: "../assets/stages/stage_01_gramacho_bg.jpg",
    introText: "Calçadão em pedras portuguesas, quiosques e disputas intensas à beira-mar.",
    bossName: "Magnata do Quiosque",
    nextStageId: "praia_barra",
    transitionImage: null,
    waves: [
      { lockX: 460, enemies: [{ name: "Golpista do Calçadão", hp: 96, y: 515 }, { name: "Segurança Corrupto", hp: 102, y: 585 }] },
      { lockX: 1240, enemies: [{ name: "Capanga da Linha", hp: 98, y: 500 }, { name: "Baderneiro", hp: 92, y: 555 }, { name: "Segurança Corrupto", hp: 105, y: 610 }] },
      { lockX: 1940, isBossWave: true, enemies: [{ name: "Magnata do Quiosque", hp: 320, y: 550, isBoss: true }, { name: "Golpista do Calçadão", hp: 90, y: 500 }] }
    ]
  },
  {
    id: "praia_barra",
    number: "FINAL",
    title: "PRAIA DA BARRA",
    line: "Barra da Tijuca • Litoral",
    zone: "Barra / Zona Oeste",
    mapX: 485,
    mapY: 535,
    backgroundPath: "../assets/stages/stage_final_central_do_brasil_bg.jpg",
    introText: "Faixa de areia extensa e confronto final na orla da Barra da Tijuca!",
    bossName: "Comandante da Orla",
    nextStageId: null,
    transitionImage: null,
    waves: [
      { lockX: 460, enemies: [{ name: "Segurança Corrupto", hp: 110, y: 510 }, { name: "Baderneiro", hp: 100, y: 585 }] },
      { lockX: 1240, enemies: [{ name: "Capanga da Linha", hp: 110, y: 495 }, { name: "Golpista do Calçadão", hp: 112, y: 555 }, { name: "Segurança Corrupto", hp: 118, y: 615 }] },
      { lockX: 1960, isBossWave: true, enemies: [{ name: "Comandante da Orla", hp: 390, y: 550, isBoss: true }, { name: "Segurança Corrupto", hp: 95, y: 505 }, { name: "Baderneiro", hp: 90, y: 605 }] }
    ]
  }
];