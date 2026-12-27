export interface FlaggedCommand {
  option(syntax: string, help: string): unknown;
}

export interface CommandFlag {
  name: string;
  syntax: string;
  help: string;
}

export function addFlags(command: FlaggedCommand, flags: readonly CommandFlag[]): void {
  flags.forEach(({ syntax, help }) => command.option(syntax, help));
}

export function givenFlags(flags: readonly CommandFlag[], parsed: object): Record<string, string> {
  const values = parsed as Record<string, string | undefined>;
  return Object.fromEntries(
    flags.flatMap(({ name }) => (values[name] === undefined ? [] : [[name, values[name]] as const])),
  );
}
