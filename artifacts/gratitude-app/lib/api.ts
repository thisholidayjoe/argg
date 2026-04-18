export function getApiBase(): string {
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  if (domain) return `https://${domain}/api`;
  return "/api";
}

export function getApiUrl(path: string): string {
  return `${getApiBase()}/${path}`;
}
