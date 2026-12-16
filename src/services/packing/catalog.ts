// Fallback labels for clients without translation resources.
export const labels = {
  documents: "Документы",
  charger: "Зарядное устройство",
  hygiene: "Набор для гигиены",
  personal: "Личные принадлежности",
  socks: "Носки (пары)",
  underwear: "Бельё",
  shirts: "Футболки",
  walkingShoes: "Удобная обувь",
  swimwear: "Купальный костюм",
  sunscreen: "Солнцезащитный крем",
  businessWear: "Деловая одежда",
  hikingBoots: "Треккинговые ботинки",
  backpack: "Рюкзак",
  coat: "Утеплённая куртка",
  hat: "Тёплая шапка",
  gloves: "Перчатки",
  sweater: "Джемпер",
  lightWear: "Лёгкая одежда",
  sunHat: "Панама",
  raincoat: "Дождевик",
  snowBoots: "Утеплённая непромокаемая обувь",
  windbreaker: "Ветровка",
};

export type ItemKey = keyof typeof labels;
