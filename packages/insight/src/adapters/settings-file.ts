export interface SettingsFile {
  path: string;
  read(): Promise<Record<string, unknown>>;
  change(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
}
