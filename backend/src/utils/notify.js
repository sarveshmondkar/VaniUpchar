import { createNotification } from "../modules/notifications/notification.service.js";

// Fire-and-forget wrapper around createNotification — a failure here should
// never break the calling request.
async function pushInAppNotification(data) {
  try {
    await createNotification(data);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("[notify] failed to create in-app notification:", err.message);
  }
}

// Fired when a case is allocated / re-allocated. Notifies both the therapist
// and the supervisor.
export async function notifyCaseAllocated({ instituteId, therapist, supervisor, caseRecord, patientName }) {
  await Promise.all([
    pushInAppNotification({
      instituteId,
      userId: therapist.id,
      type: "CASE_ALLOCATED",
      title: `New case allocated: ${caseRecord.caseNumber}`,
      message: patientName ? `Patient: ${patientName}. Please prepare the therapy plan.` : null,
      link: `/cases/${caseRecord.id}`,
    }),
    pushInAppNotification({
      instituteId,
      userId: supervisor.id,
      type: "CASE_ALLOCATED",
      title: `Case ${caseRecord.caseNumber} assigned to you for supervision`,
      message: patientName ? `Patient: ${patientName}. Therapist: ${therapist.name}.` : null,
      link: `/cases/${caseRecord.id}`,
    }),
  ]);
}

// Fired when a case reaches IMPROVED / DISCONTINUED.
export async function notifyCaseClosed({ instituteId, userIds, caseRecord, status }) {
  await Promise.all(
    userIds.map((userId) =>
      pushInAppNotification({
        instituteId,
        userId,
        type: "CASE_CLOSED",
        title: `Case ${caseRecord.caseNumber} marked ${status}`,
        link: `/cases/${caseRecord.id}`,
      })
    )
  );
}

// Generic fan-out used by the workflow modules (plans, sessions, reports,
// feedback, ratings). Duplicate / empty user ids are dropped.
export async function notifyUsers({ instituteId, userIds, type, title, message = null, link = null }) {
  const unique = [...new Set((userIds || []).filter(Boolean))];
  await Promise.all(unique.map((userId) => pushInAppNotification({ instituteId, userId, type, title, message, link })));
}
