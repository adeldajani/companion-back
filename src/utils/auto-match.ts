import { eq, and, isNull, or } from "drizzle-orm";
import { db } from "../config/database";
import { patientDoctorLinks, patients } from "../db/schema";
import { createChildLogger } from "../config/logger";

const log = createChildLogger("auto-match");

/**
 * Auto-match patient with doctors based on email/phone.
 * Returns the number of new links created.
 */
export async function autoMatchDoctors(
  patientUserId: string,
  email: string | null,
  phoneNumber: string | null
): Promise<number> {
  try {
    if (!email && !phoneNumber) return 0;

    const conditions = [];
    if (email) conditions.push(eq(patients.email, email.toLowerCase()));
    if (phoneNumber) conditions.push(eq(patients.phoneNumber, phoneNumber));

    const matchingRecords = await db
      .select()
      .from(patients)
      .where(and(isNull(patients.deletedAt), or(...conditions)));

    let newLinks = 0;
    for (const record of matchingRecords) {
      const existingLink = await db.query.patientDoctorLinks.findFirst({
        where: and(
          eq(patientDoctorLinks.patientUserId, patientUserId),
          eq(patientDoctorLinks.patientRecordId, record.id)
        ),
      });

      if (!existingLink) {
        await db.insert(patientDoctorLinks).values({
          patientUserId,
          patientRecordId: record.id,
          doctorId: record.doctorId,
          status: "active",
          linkedVia: "auto_match",
          linkedAt: new Date(),
        });
        newLinks++;
      }
    }

    return newLinks;
  } catch (error) {
    log.error({ err: error }, "Auto-match failed");
    return 0;
  }
}
