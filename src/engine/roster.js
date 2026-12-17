export const HEROES = [
  {
    id: "anderson",
    name: "Andersao",
    displayName: "Anderson (Andersao)",
    tag: "1P • ESPECIALISTA EM ARMAS",
    spritePath: "../assets/sprites/sprite_anderson.jpg",
    cols: 3,
    rows: 2,
    rowOffset: 0,
    stats: { strength: 75, speed: 75, agility: 75, weapons: 100 },
    specialName: "Chinelada Sônica",
    defaultWeapon: "pistol",
    lore: "Cabelo baixo com twists, óculos nerd, cavanhaque longo, camisa branca dobrada, calça marfim, sapato marrom, mochila e Havaianas. Arma 100%."
  },
  {
    id: "priscila",
    name: "PriPedra",
    displayName: "Priscila (PriPedra)",
    tag: "2P • FORÇA & AGILIDADE TÁTICA",
    spritePath: "../assets/sprites/sprite_priscila_adrielly_cabelo_liso.jpg",
    cols: 4,
    rows: 2,
    rowOffset: 0,
    stats: { strength: 100, speed: 80, agility: 80, weapons: 85 },
    specialName: "Tiro Duplo Acrobático",
    defaultWeapon: "melee",
    lore: "Visual Lara Croft negra com tranças longas e coldres táticos. Força 100%, Velocidade 80% e Agilidade 80%."
  },
  {
    id: "andressa",
    name: "Andressarian's",
    displayName: "Andressa (Andressarian's)",
    tag: "3P • TESOURA & NAVALHA",
    spritePath: "../assets/sprites/sprite_andressa.jpg",
    cols: 3,
    rows: 2,
    rowOffset: 0,
    stats: { strength: 80, speed: 90, agility: 90, weapons: 75 },
    specialName: "Corte Supremo / Navalha",
    defaultWeapon: "melee",
    lore: "Estética Barbie negra estilosa, cabelo longo liso escuro e visual rosa. Combate com tesoura profissional e navalha."
  },
  {
    id: "adrielly",
    name: "Driellyx",
    displayName: "Adrielly (Driellyx)",
    tag: "4P • MUAY THAI & LIVROS",
    spritePath: "../assets/sprites/sprite_priscila_adrielly_cabelo_liso.jpg",
    cols: 4,
    rows: 2,
    rowOffset: 1,
    stats: { strength: 75, speed: 85, agility: 90, weapons: 70 },
    specialName: "Furacão Muay Thai",
    defaultWeapon: "melee",
    lore: "Estatura menor, pele mais clara, óculos, blusa rosa e jeans. Faixas de Muay Thai e enciclopédias pesadas."
  }
];

export const WEAPONS = {
  melee: {
    id: "melee",
    name: "Golpe Próprio",
    dmg: 18,
    range: 95,
    speed: 0,
    life: 0,
    ammoCost: 0,
    cooldown: 0.16,
    color: "#38bdf8",
    spread: 0,
    infinite: true
  },
  pistol: {
    id: "pistol",
    name: "Pistola .40",
    dmg: 28,
    range: 460,
    speed: 760,
    life: 0.70,
    ammoCost: 1,
    cooldown: 0.14,
    color: "#fbbf24",
    spread: 0,
    infinite: false
  },
  shotgun: {
    id: "shotgun",
    name: "Escopeta 12",
    dmg: 36,
    range: 280,
    speed: 620,
    life: 0.55,
    ammoCost: 2,
    cooldown: 0.28,
    color: "#fb923c",
    spread: 2,
    infinite: false
  },
  rifle: {
    id: "rifle",
    name: "Fuzil Longo Alcance",
    dmg: 44,
    range: 680,
    speed: 980,
    life: 0.80,
    ammoCost: 1,
    cooldown: 0.18,
    color: "#f87171",
    spread: 0,
    infinite: false
  }
};

export const SPECIAL_RELICS = {
  logan_2013: {
    id: "logan_2013",
    name: "Miniatura Logan 2013",
    desc: "Atropelamento turbo + buzina (Dano +45%)",
    duration: 8,
    effect: "damage",
    value: 1.45,
    color: "#fde047"
  },
  chinelao: {
    id: "chinelao",
    name: "Chinelão Reforçado",
    desc: "Impacto sônico em área + invulnerabilidade",
    duration: 7,
    effect: "invuln",
    value: 7,
    color: "#f472b6"
  },
  enciclopedia: {
    id: "enciclopedia",
    name: "Pacote de Enciclopédias",
    desc: "Arremesso pesado + regeneração de SP x3",
    duration: 9,
    effect: "sp_regen",
    value: 3.0,
    color: "#60a5fa"
  }
};