import type { GroupAvailability } from '@fluxion/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Chooser, GroupTabs, NoGroupAvailable } from '../src/GroupPicker.js';

const pullRequests: GroupAvailability = {
  id: 'pr',
  label: 'Pull requests',
  description: 'Merged pull requests from GitHub',
  chartCount: 7,
  available: true,
};
const git: GroupAvailability = {
  id: 'git',
  label: 'Git',
  description: 'Commits from local history',
  chartCount: 7,
  available: false,
  reason: 'acme/lib has no git history',
};

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('aSingleGroupDrawsNoTabs', () => {
  const html = renderToStaticMarkup(<GroupTabs groups={[pullRequests]} activeGroup={null} onOpen={() => undefined} />);

  expect(html).toBe('');
});

test('anUnavailableGroupIsADisabledTabWithItsReasonOnHover', () => {
  const html = renderToStaticMarkup(
    <GroupTabs groups={[pullRequests, git]} activeGroup="pr" onOpen={() => undefined} />,
  );

  expect(html).toContain('aria-disabled="true" title="acme/lib has no git history"');
});

test('anUnavailableGroupHasANoteUnderTheTabs', () => {
  const html = renderToStaticMarkup(
    <GroupTabs groups={[pullRequests, git]} activeGroup="pr" onOpen={() => undefined} />,
  );

  expect(text(html)).toContain('Git unavailable: acme/lib has no git history');
});

test('theOpenGroupIsTheSelectedTab', () => {
  const html = renderToStaticMarkup(
    <GroupTabs groups={[pullRequests, git]} activeGroup="pr" onOpen={() => undefined} />,
  );

  expect(html).toContain('aria-selected="true"');
});

test('theChooserHasACardPerGroupSayingItFetchesOnlyWhenOpened', () => {
  const html = renderToStaticMarkup(<Chooser groups={[pullRequests, git]} onOpen={() => undefined} />);

  expect(text(html)).toContain('Pull requests Merged pull requests from GitHub Fetches only when opened');
});

test('theChooserShowsTheReasonOnAnUnavailableCard', () => {
  const html = renderToStaticMarkup(<Chooser groups={[pullRequests, git]} onOpen={() => undefined} />);

  expect(text(html)).toContain('Commits from local history acme/lib has no git history');
});

test('theEmptyStateExplainsAGitRepositoryIsNeeded', () => {
  const html = renderToStaticMarkup(<NoGroupAvailable groups={[git]} onRetry={() => undefined} />);

  expect(text(html)).toContain('Fluxion needs a git repository');
  expect(text(html)).toContain('acme/lib has no git history');
});
