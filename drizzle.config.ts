import type { Config } from "drizzle-kit";

export default {
  schema: "./src/db/schema/patient-*.ts",
  out: "./migrations",
  dialect: "postgresql",
  tablesFilter: ["patient_*"],
  dbCredentials: {
    host: process.env.POSTGRES_HOST!,
    port: parseInt(process.env.POSTGRES_PORT || "5432"),
    user: process.env.POSTGRES_USER!,
    password: process.env.POSTGRES_PASSWORD!,
    database: process.env.POSTGRES_DB!,
    ssl: process.env.POSTGRES_SSL_MODE === "require" ? "require" : false,
  },
} satisfies Config;
