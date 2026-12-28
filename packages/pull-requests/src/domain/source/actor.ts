import type { AgentIdentity } from '@fluxion/people';

export interface ActorRule {
  isAgent(identity: AgentIdentity): boolean;
  includeAgents: boolean;
}

export interface Actor {
  readonly name: string;
  countsAsHuman(rule: ActorRule): boolean;
  isAgent(rule: ActorRule): boolean;
  hasLogin(login: string): boolean;
  isSameAccountAs(other: Actor): boolean;
}

export class Account implements Actor {
  readonly login: string;
  readonly isBot: boolean;

  constructor(login: string, isBot: boolean) {
    this.login = login;
    this.isBot = isBot;
  }

  get name(): string {
    return this.login;
  }

  countsAsHuman(rule: ActorRule): boolean {
    return this.isAgent(rule) ? rule.includeAgents : !this.isBot;
  }

  isAgent({ isAgent }: ActorRule): boolean {
    return isAgent({ login: this.login });
  }

  hasLogin(login: string): boolean {
    return this.login === login;
  }

  isSameAccountAs(other: Actor): boolean {
    return other.hasLogin(this.login);
  }
}

class DeletedAccount implements Actor {
  readonly name = '(deleted account)';

  countsAsHuman(): boolean {
    return true;
  }

  isAgent(): boolean {
    return false;
  }

  hasLogin(): boolean {
    return false;
  }

  isSameAccountAs(): boolean {
    return false;
  }
}

export const deletedAccount: Actor = new DeletedAccount();
