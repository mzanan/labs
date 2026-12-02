import type { ItemRef } from "./types";

export const ITEM = {
  banana: { name: "Banana" },
  cafeAmericano: { name: "Café americano" },
  batidoAgua: { name: "Batido con agua (ZProtein)" },
  desayunoFijoGym: { name: "Desayuno fijo (banana + 3 huevos + avena ~68g + leche descremada ~125ml)" },
  edamame: { name: "Edamame" },
  huevoDuro: { name: "Huevo duro" },
  latteEntera: { name: "Latte con leche entera" },
  latteOat: { name: "Latte con oat milk" },
  mesalaA: { name: "Mesala A (210g chicken + 200g batata + brócoli + cherry + lime)" },
  mesalaJazmin: { name: "Mesala jazmín (210g chicken + 200g jasmine + brócoli + cherry + lime)" },
  shawarmaPollo: { name: "Shawarma large de pollo (160g, pan clásico fino)" },
  shawarmaRes: { name: "Shawarma large de res" },
  shoyuHuevoExtra: { name: "Shoyu Ramen + huevo extra", place: "Sakura" },
  shrimpFriedRice: { name: "Shrimp Fried Rice", place: "Lighthouse" },
  teriyaki: { name: "Teriyaki Chicken Rice (hotplate)" },
  lecheDescremada: { name: "Vaso de leche descremada (250ml)" },
} satisfies Record<string, ItemRef>;
