import { settingsFile } from '#src/adapters/settings-file.ts';

export function fileFlagSetting(home: string, key: string) {
  const file = settingsFile(home);
  return {
    isOn: async () => (await file.read())[key] === true,
    turn: (on: boolean) => file.change(key, on),
  };
}
