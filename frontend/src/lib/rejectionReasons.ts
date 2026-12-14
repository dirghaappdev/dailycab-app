export const REJECTION_REASONS = [
  'Passenger Not Reachable',
  'Duplicate Booking',
  'Travel Plan Cancelled',
  'Seats / Cab Unavailable',
  'Pickup Point Out of Route',
  'Other',
] as const;

export function formatRejectionNote(reason: string, extraNote = ''): string {
  const cleanReason = reason.trim();
  const cleanExtra = extraNote.trim();
  if (cleanReason === 'Other') {
    return `Rejected: ${cleanExtra}`;
  }
  return cleanExtra ? `Rejected: ${cleanReason} — ${cleanExtra}` : `Rejected: ${cleanReason}`;
}
