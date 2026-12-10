export const isUsableTrackingUrl = (value?: string | null) => {
  if (!value) return false;

  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    return ['http:', 'https:'].includes(url.protocol)
      && hostname !== 'example.com'
      && !hostname.endsWith('.example.com');
  } catch {
    return false;
  }
};
