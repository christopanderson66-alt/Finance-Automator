import { db, entitiesTable } from "@workspace/db";
import { logger } from "./logger";

const DEFAULT_ENTITIES = [
  { name: "Amazing Blue Inc", color: "#3b82f6", spouseVisible: false },
  { name: "Amazing Blue Services LLC", color: "#06b6d4", spouseVisible: false },
  { name: "Amazing Blue Express LLC", color: "#8b5cf6", spouseVisible: false },
  { name: "Anderson Leasing LLC", color: "#f59e0b", spouseVisible: true },
  { name: "Fargo Fluids LLC", color: "#10b981", spouseVisible: false },
];

export async function seedEntities(): Promise<void> {
  const existing = await db.select().from(entitiesTable);
  if (existing.length > 0) return;
  await db.insert(entitiesTable).values(DEFAULT_ENTITIES);
  logger.info({ count: DEFAULT_ENTITIES.length }, "Seeded default entities");
}
