export interface RepositoryOption {
  path: string;
  name: string;
  host?: string;
}

export interface RepositoryLocator {
  directory: string;
  resolve(path: string): string;
  isInside(path: string): boolean;
  locate(paths?: string[]): Promise<RepositoryOption[]>;
}

export type CheckoutFolder = Pick<RepositoryLocator, 'directory' | 'resolve' | 'isInside'>;
