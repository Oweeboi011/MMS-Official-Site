// Why an upload failed, in plain words (Firebase Storage codes), so people never see a bare "try again".
const REASONS: Record<string, string> = {
  'storage/unauthorized': 'Storage refused it: the file may be too big (posters 5 MB, receipts and documents 10 MB), or you were signed out. Sign in again or use a smaller file.',
  'storage/unauthenticated': 'You were signed out. Sign in again, then retry.',
  'storage/retry-limit-exceeded': 'The upload stalled: check your connection, then try again.',
  'storage/canceled': 'The upload was cancelled.',
  'storage/quota-exceeded': 'Storage is full for now. Tell an admin.',
  'storage/invalid-checksum': 'The file got damaged on the way. Try again.',
};

export function uploadErrorText(e: unknown): string {
  const code = (e as { code?: string } | undefined)?.code ?? '';
  return REASONS[code] ?? ((e as Error | undefined)?.message || 'Try again.');
}
