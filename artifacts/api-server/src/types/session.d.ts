import "express-session";

declare module "express-session" {
  interface SessionData {
    userId: number;
    username: string;
    displayName: string;
    role: "admin" | "spouse";
    visibleEntityIds: number[] | null;
  }
}
