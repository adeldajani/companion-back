import { randomInt } from "crypto";

export function generateOtp(): string {
  return String(randomInt(100000, 999999));
}

export function isOtpExpired(expiresAt: Date): boolean {
  return new Date() > expiresAt;
}

export function getOtpExpiryTime(minutes: number = 10): Date {
  const expiry = new Date();
  expiry.setMinutes(expiry.getMinutes() + minutes);
  return expiry;
}
