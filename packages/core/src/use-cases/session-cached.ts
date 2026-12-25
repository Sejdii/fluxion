export function sessionCached<T>(load: () => Promise<T>) {
  let value: Promise<T> | undefined;
  const get = () => {
    if (value) return value;
    const loading: Promise<T> = load().catch((error: unknown) => {
      if (value === loading) value = undefined;
      throw error;
    });
    value = loading;
    return loading;
  };
  return {
    get,
    clear: () => {
      value = undefined;
    },
  };
}
