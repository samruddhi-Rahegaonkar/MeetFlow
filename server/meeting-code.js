import { randomInt } from 'node:crypto';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const meetingCodeLength = 10;

export function generateMeetingCode() {
  return Array.from({ length: meetingCodeLength }, () => alphabet[randomInt(alphabet.length)]).join('');
}

export function normalizeMeetingCode(value) {
  return typeof value === 'string' ? value.replace(/[^a-z0-9]/gi, '').toUpperCase() : '';
}
