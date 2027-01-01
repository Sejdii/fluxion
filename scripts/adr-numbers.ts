export function checkAdrNumbers(fileNames: string[]): string[] {
  const byNumber = new Map<string, string[]>();
  for (const name of [...fileNames].sort()) {
    const number = /^\d+/.exec(name)?.[0];
    if (number !== undefined) byNumber.set(number, [...(byNumber.get(number) ?? []), name]);
  }
  return [...byNumber]
    .filter(([, names]) => names.length > 1)
    .map(([number, names]) => `ADR number ${number} is repeated: ${names.join(', ')}`);
}
