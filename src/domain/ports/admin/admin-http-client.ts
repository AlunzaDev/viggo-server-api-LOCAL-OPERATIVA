export interface AdminHttpClient {
  request(url: string, init?: RequestInit): Promise<Response>;
}
