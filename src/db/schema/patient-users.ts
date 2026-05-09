import { pgTable, uuid, varchar, boolean, timestamp, text, pgEnum, index } from "drizzle-orm/pg-core";

export const patientSignupMethodEnum = pgEnum("patient_signup_method", ["email", "google", "apple"]);
export const patientUserStatusEnum = pgEnum("patient_user_status", ["active", "inactive", "deleted"]);

export const patientUsers = pgTable("patient_users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 255 }).unique(),
  phoneNumber: varchar("phone_number", { length: 20 }).unique(),
  passwordHash: varchar("password_hash", { length: 255 }),
  fullName: varchar("full_name", { length: 200 }).notNull(),
  signupMethod: patientSignupMethodEnum("signup_method").notNull().default("email"),
  status: patientUserStatusEnum("status").notNull().default("active"),
  isVerified: boolean("is_verified").notNull().default(false),
  googleId: varchar("google_id", { length: 255 }),
  appleId: varchar("apple_id", { length: 255 }),
  avatarUrl: text("avatar_url"),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
}, (table) => ({
  emailIdx: index("idx_patient_users_email").on(table.email),
  phoneNumberIdx: index("idx_patient_users_phone").on(table.phoneNumber),
  googleIdIdx: index("idx_patient_users_google_id").on(table.googleId),
  appleIdIdx: index("idx_patient_users_apple_id").on(table.appleId),
  statusIdx: index("idx_patient_users_status").on(table.status),
}));

export type PatientUser = typeof patientUsers.$inferSelect;
export type NewPatientUser = typeof patientUsers.$inferInsert;
