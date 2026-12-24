import type { GithubApi, GraphqlVariables } from '../../src/github/github-api.js';

export interface GithubRequest {
  host: string;
  document: string;
  variables: GraphqlVariables;
}

export function githubAnswering(answer: (request: GithubRequest) => unknown) {
  const asked: GithubRequest[] = [];
  const api: GithubApi = {
    executeApi: async (host, document, variables) => {
      const request = { host, document, variables };
      asked.push(request);
      return answer(request);
    },
  };
  return { api, asked };
}
