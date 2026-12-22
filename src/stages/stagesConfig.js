// stagesConfig.js â€” Campanha Rio (Capital + Baixada) com novos inimigos e cenÃ¡rios 16-bit
export const STAGES = [
  {
    id: "estacoes_trem",
    number: "01",
    title: "ESTAÃ‡Ã•ES DE TREM",
    line: "Gramacho âž” Central do Brasil",
    zone: "Baixada / Ramal Saracuruna",
    mapX: 300,
    mapY: 205,
    backgroundPath: "../assets/stages/stage_gramacho_bg.jpg",
    introText: "O trem encosta na plataforma. A famÃ­lia abre caminho pelas estaÃ§Ãµes rumo ao Centro.",
    bossName: "BarÃ£o da Banca",
    nextStageId: "duque_caxias",
    waves: [
      { lockX: 420, enemies: [{ name: "Capanga da Linha", hp: 68, y: 520, sheet: "enemy" }, { name: "Guarda de TrÃ¢nsito", hp: 72, y: 580, sheet: "autoridades", rowOffset: 1 }] },
      { lockX: 1120, enemies: [{ name: "Policial Corrupto", hp: 85, y: 500, sheet: "autoridades", rowOffset: 0 }, { name: "Baderneiro", hp: 64, y: 560, sheet: "enemy" }, { name: "Guarda de TrÃ¢nsito", hp: 76, y: 610, sheet: "autoridades", rowOffset: 1 }] },
      { lockX: 1850, isBossWave: true, enemies: [{ name: "BarÃ£o da Banca", hp: 190, y: 550, isBoss: true, sheet: "boss" }, { name: "Policial Corrupto", hp: 75, y: 500, sheet: "autoridades", rowOffset: 0 }] }
    ]
  },
  {
    id: "duque_caxias",
    number: "02",
    title: "CALÃ‡ADÃƒO DE CAXIAS",
    line: "Duque de Caxias â€¢ Baixada",
    zone: "Baixada Fluminense",
    mapX: 390,
    mapY: 250,
    backgroundPath: "../assets/stages/stage_duque_caxias_bg.jpg",
    introText: "No fim de tarde do calÃ§adÃ£o, a fiscalizaÃ§Ã£o corrupta tenta bloquear a passagem.",
    bossName: "Chefe do CalÃ§adÃ£o",
    nextStageId: "parque_madureira",
    waves: [
      { lockX: 440, enemies: [{ name: "Guarda de TrÃ¢nsito", hp: 76, y: 515, sheet: "autoridades", rowOffset: 1 }, { name: "Policial Corrupto", hp: 88, y: 585, sheet: "autoridades", rowOffset: 0 }] },
      { lockX: 1180, enemies: [{ name: "Capanga da Linha", hp: 78, y: 505, sheet: "enemy" }, { name: "Guarda de TrÃ¢nsito", hp: 82, y: 560, sheet: "autoridades", rowOffset: 1 }, { name: "Policial Corrupto", hp: 90, y: 615, sheet: "autoridades", rowOffset: 0 }] },
      { lockX: 1900, isBossWave: true, enemies: [{ name: "Chefe do CalÃ§adÃ£o", hp: 220, y: 550, isBoss: true, sheet: "boss" }, { name: "Guarda de TrÃ¢nsito", hp: 80, y: 505, sheet: "autoridades", rowOffset: 1 }] }
    ]
  },
  {
    id: "parque_madureira",
    number: "03",
    title: "PARQUE DE MADUREIRA",
    line: "Zona Norte â€¢ Capital",
    zone: "Zona Norte",
    mapX: 500,
    mapY: 295,
    backgroundPath: "../assets/stages/stage_parque_madureira_bg.jpg",
    introText: "Pistas, praÃ§as e muito espaÃ§o aberto. Hora do controle de multidÃ£o!",
    bossName: "Rei do Passinho Malandro",
    nextStageId: "central_brasil",
    waves: [
      { lockX: 450, enemies: [{ name: "Guarda de TrÃ¢nsito", hp: 78, y: 510, sheet: "autoridades", rowOffset: 1 }, { name: "Golpista do CalÃ§adÃ£o", hp: 82, y: 590, sheet: "enemy" }] },
      { lockX: 1200, enemies: [{ name: "Policial Corrupto", hp: 92, y: 495, sheet: "autoridades", rowOffset: 0 }, { name: "Baderneiro", hp: 78, y: 555, sheet: "enemy" }, { name: "Guarda de TrÃ¢nsito", hp: 86, y: 615, sheet: "autoridades", rowOffset: 1 }] },
      { lockX: 1900, isBossWave: true, enemies: [{ name: "Rei do Passinho Malandro", hp: 240, y: 550, isBoss: true, sheet: "boss" }, { name: "Policial Corrupto", hp: 82, y: 510, sheet: "autoridades", rowOffset: 0 }] }
    ]
  },
  {
    id: "central_brasil",
    number: "04",
    title: "CENTRAL DO BRASIL",
    line: "Terminal Central â€¢ Torre do RelÃ³gio",
    zone: "Centro",
    mapX: 640,
    mapY: 340,
    backgroundPath: "../assets/stages/stage_final_central_do_brasil_bg.jpg",
    introText: "O grande terminal ferroviÃ¡rio ao entardecer. A torre do relÃ³gio testemunha o confronto!",
    bossName: "Inspetor de Ferro",
    nextStageId: "lapa",
    waves: [
      { lockX: 460, enemies: [{ name: "Policial Corrupto", hp: 94, y: 515, sheet: "autoridades", rowOffset: 0 }, { name: "Guarda de TrÃ¢nsito", hp: 88, y: 585, sheet: "autoridades", rowOffset: 1 }] },
      { lockX: 1210, enemies: [{ name: "Policial Corrupto", hp: 96, y: 500, sheet: "autoridades", rowOffset: 0 }, { name: "Capanga da Linha", hp: 86, y: 555, sheet: "enemy" }, { name: "Guarda de TrÃ¢nsito", hp: 92, y: 610, sheet: "autoridades", rowOffset: 1 }] },
      { lockX: 1920, isBossWave: true, enemies: [{ name: "Inspetor de Ferro", hp: 265, y: 550, isBoss: true, sheet: "boss" }, { name: "Policial Corrupto", hp: 86, y: 595, sheet: "autoridades", rowOffset: 0 }] }
    ]
  },
  {
    id: "lapa",
    number: "05",
    title: "ARCOS DA LAPA",
    line: "Centro HistÃ³rico â€¢ Noite",
    zone: "Centro",
    mapX: 730,
    mapY: 365,
    backgroundPath: "../assets/stages/stage_lapa_bg.jpg",
    introText: "Sob os Arcos da Lapa, o combate fica fechado entre o calÃ§amento e os sobrados.",
    bossName: "Capanga-Mor dos Arcos",
    nextStageId: "copacabana",
    waves: [
      { lockX: 460, enemies: [{ name: "Policial Corrupto", hp: 95, y: 520, sheet: "autoridades", rowOffset: 0 }, { name: "Guarda de TrÃ¢nsito", hp: 90, y: 590, sheet: "autoridades", rowOffset: 1 }] },
      { lockX: 1220, enemies: [{ name: "Baderneiro", hp: 88, y: 500, sheet: "enemy" }, { name: "Policial Corrupto", hp: 98, y: 560, sheet: "autoridades", rowOffset: 0 }, { name: "SeguranÃ§a Corrupto", hp: 100, y: 610, sheet: "enemy" }] },
      { lockX: 1920, isBossWave: true, enemies: [{ name: "Capanga-Mor dos Arcos", hp: 290, y: 550, isBoss: true, sheet: "boss" }, { name: "Policial Corrupto", hp: 88, y: 595, sheet: "autoridades", rowOffset: 0 }] }
    ]
  },
  {
    id: "copacabana",
    number: "06",
    title: "COPACABANA",
    line: "Zona Sul â€¢ Orla",
    zone: "Zona Sul",
    mapX: 920,
    mapY: 475,
    backgroundPath: "../assets/stages/stage_copacabana_bg.jpg",
    introText: "CalÃ§adÃ£o em pedras portuguesas, quiosques e disputas intensas Ã  beira-mar.",
    bossName: "Magnata do Quiosque",
    nextStageId: "praia_barra",
    waves: [
      { lockX: 460, enemies: [{ name: "Guarda de TrÃ¢nsito", hp: 96, y: 515, sheet: "autoridades", rowOffset: 1 }, { name: "Policial Corrupto", hp: 104, y: 585, sheet: "autoridades", rowOffset: 0 }] },
      { lockX: 1240, enemies: [{ name: "Capanga da Linha", hp: 98, y: 500, sheet: "enemy" }, { name: "Guarda de TrÃ¢nsito", hp: 94, y: 555, sheet: "autoridades", rowOffset: 1 }, { name: "Policial Corrupto", hp: 108, y: 610, sheet: "autoridades", rowOffset: 0 }] },
      { lockX: 1940, isBossWave: true, enemies: [{ name: "Magnata do Quiosque", hp: 330, y: 550, isBoss: true, sheet: "boss" }, { name: "Golpista do CalÃ§adÃ£o", hp: 90, y: 500, sheet: "enemy" }] }
    ]
  },
  {
    id: "praia_barra",
    number: "FINAL",
    title: "PRAIA DA BARRA",
    line: "Barra da Tijuca â€¢ Litoral",
    zone: "Barra / Zona Oeste",
    mapX: 485,
    mapY: 535,
    backgroundPath: "../assets/stages/stage_barra_bg.jpg",
    introText: "Faixa de areia extensa e confronto final na orla da Barra da Tijuca!",
    bossName: "Comandante da Orla",
    nextStageId: null,
    waves: [
      { lockX: 460, enemies: [{ name: "Policial Corrupto", hp: 112, y: 510, sheet: "autoridades", rowOffset: 0 }, { name: "Guarda de TrÃ¢nsito", hp: 102, y: 585, sheet: "autoridades", rowOffset: 1 }] },
      { lockX: 1240, enemies: [{ name: "Capanga da Linha", hp: 110, y: 495, sheet: "enemy" }, { name: "Policial Corrupto", hp: 115, y: 555, sheet: "autoridades", rowOffset: 0 }, { name: "Guarda de TrÃ¢nsito", hp: 112, y: 615, sheet: "autoridades", rowOffset: 1 }] },
      { lockX: 1960, isBossWave: true, enemies: [{ name: "Comandante da Orla", hp: 400, y: 550, isBoss: true, sheet: "boss" }, { name: "Policial Corrupto", hp: 95, y: 505, sheet: "autoridades", rowOffset: 0 }, { name: "Guarda de TrÃ¢nsito", hp: 90, y: 605, sheet: "autoridades", rowOffset: 1 }] }
    ]
  }
];
