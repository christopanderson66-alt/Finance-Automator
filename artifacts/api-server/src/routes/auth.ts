import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable, entitiesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
const router: IRouter = Router();

router.get("/auth/me", (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  res.json({
    id: req.session.userId,
    username: req.session.username,
    displayName: req.session.displayName,
    role: req.session.role,
    visibleEntityIds: req.session.visibleEntityIds,
  });
});

router.post("/auth/login", async (req, res) => {
  const { username, password } = req.body as { username?: string; password?: string };
  if (!username || !password) {
    res.status(400).json({ error: "Username and password required" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.username, username.toLowerCase().trim()));
  if (!user) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  let visibleEntityIds: number[] | null = null;
  if (user.role === "spouse") {
    const entities = await db.select().from(entitiesTable).where(eq(entitiesTable.spouseVisible, true));
    visibleEntityIds = entities.map((e) => e.id);
  }

  req.session.userId = user.id;
  req.session.username = user.username;
  req.session.displayName = user.displayName;
  req.session.role = user.role as "admin" | "spouse";
  req.session.visibleEntityIds = visibleEntityIds;

  res.json({
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    visibleEntityIds,
  });
});

router.post("/auth/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("ft.sid");
    res.json({ ok: true });
  });
});

router.post("/auth/setup", async (req, res) => {
  const existing = await db.select().from(usersTable);
  if (existing.length > 0) {
    res.status(400).json({ error: "Setup already complete" });
    return;
  }

  const { username, password, displayName } = req.body as {
    username?: string;
    password?: string;
    displayName?: string;
  };

  if (!username || !password || !displayName) {
    res.status(400).json({ error: "username, password, and displayName required" });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: "Password must be at least 8 characters" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const [user] = await db
    .insert(usersTable)
    .values({ username: username.toLowerCase().trim(), passwordHash, displayName, role: "admin" })
    .returning();

  req.session.userId = user.id;
  req.session.username = user.username;
  req.session.displayName = user.displayName;
  req.session.role = "admin";
  req.session.visibleEntityIds = null;

  res.status(201).json({ id: user.id, username: user.username, displayName: user.displayName, role: user.role });
});

router.post("/auth/invite", async (req, res) => {
  if (req.session.role !== "admin") {
    res.status(403).json({ error: "Admin only" });
    return;
  }
  const { username, password, displayName, role } = req.body as {
    username?: string;
    password?: string;
    displayName?: string;
    role?: string;
  };
  if (!username || !password || !displayName) {
    res.status(400).json({ error: "username, password, and displayName required" });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: "Password must be at least 8 characters" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const [user] = await db
    .insert(usersTable)
    .values({
      username: username.toLowerCase().trim(),
      passwordHash,
      displayName,
      role: role === "admin" ? "admin" : "spouse",
    })
    .returning();

  res.status(201).json({ id: user.id, username: user.username, displayName: user.displayName, role: user.role });
});

router.post("/auth/change-password", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const { currentPassword, newPassword } = req.body as { currentPassword?: string; newPassword?: string };
  if (!currentPassword || !newPassword) {
    res.status(400).json({ error: "currentPassword and newPassword required" });
    return;
  }
  if (newPassword.length < 8) {
    res.status(400).json({ error: "Password must be at least 8 characters" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.session.userId));
  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Current password is incorrect" });
    return;
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await db.update(usersTable).set({ passwordHash }).where(eq(usersTable.id, req.session.userId));
  res.json({ ok: true });
});

router.get("/auth/setup-status", async (_req, res) => {
  const users = await db.select({ id: usersTable.id }).from(usersTable);
  res.json({ needsSetup: users.length === 0 });
});

router.get("/auth/users", async (req, res) => {
  if (req.session.role !== "admin") {
    res.status(403).json({ error: "Admin only" });
    return;
  }
  const users = await db.select({
    id: usersTable.id,
    username: usersTable.username,
    displayName: usersTable.displayName,
    role: usersTable.role,
    createdAt: usersTable.createdAt,
  }).from(usersTable);
  res.json(users);
});

export default router;
