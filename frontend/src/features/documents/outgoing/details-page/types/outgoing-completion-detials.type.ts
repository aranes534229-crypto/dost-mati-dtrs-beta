/** What the backend requires on the transition to "completed". */
export interface OutgoingCompletionDetails {
  received_by: string;
  /** "YYYY-MM-DD" (the backend validates with IsDateString strict). */
  date_received: string;
}
