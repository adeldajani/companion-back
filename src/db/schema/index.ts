// Patient tables (managed by migrations)
export * from "./patient-users";
export * from "./patient-refresh-tokens";
export * from "./patient-otp-codes";
export * from "./patient-doctor-links";
export * from "./patient-invite-codes";
export * from "./patient-chat-conversations";
export * from "./patient-chat-messages";
export * from "./patient-medications";
export * from "./patient-allergies";
export * from "./patient-notes";
export * from "./patient-lab-files";
export * from "./patient-lab-values";

// Doctor tables (read-only references, NOT included in migrations)
export * from "./doctor-refs";
