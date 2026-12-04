export interface InstallationTokenCipher {
  encrypt(token: string): string;
  decrypt(value: string): string;
}
