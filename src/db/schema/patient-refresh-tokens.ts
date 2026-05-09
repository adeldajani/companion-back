import { pgTable, uuid, varchar, text, timestamp, index } from "drizzle-orm/pg-core";
import { patientUsers } from "./patient-users";

export const patientRefreshTokens = pgTable("patient_refresh_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  patientUserId: uuid("patient_user_id").notNull().references(() => patientUsers.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 255 }).notNull(),
  tokenPrefix: varchar("token_prefix", { length: 32 }),
  deviceInfo: text("device_info"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
}, (table) => ({
  patientUserIdIdx: index("idx_patient_refresh_tokens_user_id").on(table.patientUserId),
  tokenPrefixIdx: index("idx_patient_refresh_tokens_prefix").on(table.tokenPrefix),
  userRevokedIdx: index("idx_patient_refresh_tokens_user_revoked").on(table.patientUserId, table.revokedAt),
}));

export type PatientRefreshToken = typeof patientRefreshTokens.$inferSelect;
export type NewPatientRefreshToken = typeof patientRefreshTokens.$inferInsert;
