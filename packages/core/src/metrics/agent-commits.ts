import type { CommitActivity } from '../source/git-history-source.js';
import type { AgentRule } from './agent-prs.js';
import { percentShare } from '../insight/percent-share.js';

const GITHUB_NOREPLY = /^(?:\d+\+)?([^@]+)@users\.noreply\.github\.com$/i;

function isAgentEmail(email: string, { isAgent }: AgentRule): boolean {
  return isAgent({ email, login: GITHUB_NOREPLY.exec(email)?.[1] ?? null });
}

export function agentCommitCount(commits: readonly CommitActivity[], rule: AgentRule): number {
  return commits.filter(({ authorEmail, coAuthorEmails }) => {
    const emails = rule.onlyAuthor ? [authorEmail] : [authorEmail, ...coAuthorEmails];
    return emails.some((email) => isAgentEmail(email, rule));
  }).length;
}

export function agentCommitShare(commits: readonly CommitActivity[], rule: AgentRule): number | null {
  return percentShare(agentCommitCount(commits, rule), commits.length);
}

export function agentCommitDetail(commits: readonly CommitActivity[], rule: AgentRule): string | undefined {
  return commits.length === 0 ? undefined : `${agentCommitCount(commits, rule)} of ${commits.length} commits`;
}
