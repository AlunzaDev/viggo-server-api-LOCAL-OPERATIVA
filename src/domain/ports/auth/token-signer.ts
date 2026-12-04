export interface TokenSigner {
  generateToken(payload: Record<string, unknown>, duration?: number): Promise<string | null>;
  validateToken(token: string): Promise<Record<string, unknown> | string | null>;
}
