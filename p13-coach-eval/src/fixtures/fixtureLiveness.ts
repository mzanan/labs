import type { ItemRef, Scenario } from "../scenarios/types";
import type { EvalSource } from "./syntheticUser";

function scenarioItems(scenario: Scenario): ItemRef[] {
  return [
    ...(scenario.seed?.meals ?? []).map((meal) => meal.item),
    ...(scenario.seed?.aliases ?? []).map((alias) => alias.item),
    ...scenario.turns.flatMap((turn) => (turn.expect.meals ?? []).flatMap((meal) => (meal.item ? [meal.item] : []))),
  ];
}

function itemLabel(item: ItemRef): string {
  return item.place ? `${item.name} @ ${item.place}` : item.name;
}

export function deadFixtureItems(source: EvalSource, scenarios: Scenario[]): string[] {
  const dead = new Set<string>();
  for (const scenario of scenarios) {
    for (const item of scenarioItems(scenario)) {
      const rows = source.catalog.filter(
        (row) => row.name === item.name && (item.place === undefined || row.place === item.place),
      );
      if (!rows.length) dead.add(`${scenario.id}: ${itemLabel(item)} (missing)`);
      else if (!rows.some((row) => row.archived !== true)) dead.add(`${scenario.id}: ${itemLabel(item)} (archived)`);
    }
  }
  return [...dead];
}

export function assertLiveFixtures(source: EvalSource, scenarios: Scenario[]): void {
  const dead = deadFixtureItems(source, scenarios);
  if (dead.length) {
    throw new Error(`Scenario items must be live catalog items of the source user:\n${dead.join("\n")}`);
  }
}
