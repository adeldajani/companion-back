// Mint an access token for a given patient_user_id, for local smoke testing only.
// Usage: bun run scripts/mint-token.ts <user_id>
import { generateAccessToken } from "../src/middleware/auth";

const userId = process.argv[2] ?? "54bc58f8-550e-408f-812a-db47c04d656e"; // Alice
const email = process.argv[3] ?? "alice@example.com";

const token = await generateAccessToken(userId, email);
console.log(token);
