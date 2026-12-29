import { BANTUAN, TOPIK_BANTUAN } from "./bantuan";

// FAQ dari kendala nyata selama placement test (Oktober 2026), dikelompokkan per tahap.
// Dipakai di halaman FAQ, bantuan ruang tes, dan saran AI pada tiket (8.8).
export type FaqGroup = [string, [string, string][]];
/** Peserta: berbahasa Indonesia, isinya sama dengan halaman Bantuan (lib/bantuan). */
export const PARTICIPANT_FAQ: FaqGroup[] = TOPIK_BANTUAN.map(([k, nama]) => [nama, BANTUAN.filter((b) => b.topik === k).map((b) => [b.tanya, b.langkah.join(" ")])]);

// Institusi dan coach: pertanyaan umum seputar portal; dipakai di halaman Help & support.
export const INSTITUTION_FAQ: FaqGroup[] = [
  ["Participants", [
    ["How do I add participants?", "Open Participants & invitations → Add participants. You can invite by email or upload an Excel list. Each participant receives an invitation email to create an account."],
    ["A participant did not receive the invitation", "Ask them to check the spam folder first. You can resend the invitation from Participants & invitations. Make sure the email address is spelled correctly."],
    ["A participant cannot sign in", "They can sign in with their password or an email code (OTP), and reset the password themselves. If it still fails, send a request here with their email address."],
  ]],
  ["Tests and schedule", [
    ["How do participants pick a test session?", "Open Group test schedule to see the sessions and seats for your participants. Participants choose or are assigned a session; changes appear in the schedule."],
    ["How can I follow a test that is running?", "Monitoring & Proctoring shows who has not started, who is working, who lost connection, and who has finished."],
    ["A participant had a problem during the test", "Send a request with category “Problem during the test” and the participant's email. Our team can check the connection log and extend, reset, or reschedule if needed."],
  ]],
  ["Results and reports", [
    ["When are results visible?", "Results appear in Reports once they are released by the program organizer."],
    ["How do I download reports?", "Reports offers the participant report in Excel and the group report in PDF."],
  ]],
];

export const COACH_FAQ: FaqGroup[] = [
  ["Participants and sessions", [
    ["Where are my participants?", "My participants lists everyone assigned to you, with their latest result and progress."],
    ["How do I record attendance?", "Open Sessions & attendance, choose the session, and mark each participant. This menu is available when coaching is turned on for the institution."],
    ["How do I set my available slots?", "Open Slot schedule and add the times you are available. Participants can book from these slots."],
    ["A participant is assigned to the wrong coach", "Send a request with the participant's email; the admin can move them."],
  ]],
];
