export const HEROES = [
  {
    id: "anderson",
    name: "Anderson",
    tag: "1P • ESPECIALISTA EM ARMAS",
    spritePath: "../assets/sprites/sprite_anderson.jpg",
    cols: 3,
    rows: 2,
    stats: { strength: 75, speed: 75, agility: 75, weapons: 100 },
    specialName: "Chinelada Sônica",
    defaultWeapon: "pistol"
  },
  {
    id: "priscila",
    name: "Priscila",
    tag: "2P • FORÇA & AGILIDADE TÁTICA",
    spritePath: "../assets/sprites/sprite_priscila_adrielly_cabelo_liso.jpg",
    rowOffset: 0,
    cols: 4,
    rows: 2,
    stats: { strength: 100, speed: 80, agility: 80, weapons: 85 },
    specialName: "Tiro Duplo Acrobático",
    defaultWeapon: "melee"
  },
  {
    id: "andressa",
    name: "Andressa",
    tag: "3P • TESOURA & NAVALHA",
    spritePath: "../assets/sprites/sprite_andressa.jpg",
    cols: 3,
    rows: 2,
    stats: { strength: 80, speed: 90, agility: 90, weapons: 75 },
    specialName: "Corte Supremo / Navalha",
    defaultWeapon: "melee"
  },
  {
    id: "adrielly",
    name: "Adrielly",
    tag: "4P • MUAY THAI & LIVROS",
    spritePath: "../assets/sprites/sprite_priscila_adrielly_cabelo_liso.jpg",
    rowOffset: 1,
    cols: 4,
    rows: 2,
    stats: { strength: 75, speed: 85, agility: 90, weapons: 70 },
    specialName: "Furacão Muay Thai",
    defaultWeapon: "melee"
  }
];

export const WEAPONS = {
  melee: { label: "Golpe Próprio", ammo: Infinity, damage: 18, range: 95 },
  pistol: { label: "Pistola .40", ammo: 24, damage: 28, range: 460 },
  shotgun: { label: "Escopeta 12", ammo: 10, damage: 55, range: 280 },
  rifle: { label: "Fuzil Longo Alcance", ammo: 30, damage: 38, range: 680 }
};

export const SPECIAL_RELICS = [
  { id: "logan_2013", name: "Miniatura Carro Logan 2013", effect: "Atropelamento turbo com buzina" },
  { id: "chinelao", name: "Chinelão Reforçado", effect: "Impacto sônico em área" },
  { id: "enciclopedia", name: "Pacote de Enciclopédias", effect: "Arremesso pesado de alto impacto" }
];
