import { describe, expect, it } from 'vitest';
import { conferenceIdFromPath, conferenceNav, findActiveItem, isActiveItem } from './organizer-nav';

const all = () => true;
const items = (can: () => boolean) => conferenceNav('c-1', can).flatMap((group) => group.items);

describe('conferenceIdFromPath', () => {
  it('finds the conference on its own pages only', () => {
    expect(conferenceIdFromPath('/conferences/c-1')).toBe('c-1');
    expect(conferenceIdFromPath('/conferences/c-1/program/s-1')).toBe('c-1');
    expect(conferenceIdFromPath('/conferences/new')).toBeNull();
    expect(conferenceIdFromPath('/organizations/o-1/members')).toBeNull();
  });
});

describe('conferenceNav', () => {
  it('leaves out groups with nothing the member may open', () => {
    const groups = conferenceNav('c-1', (key) => key === 'abstract.read');
    expect(groups.map((group) => group.label)).toEqual([null, 'Submissions']);
    expect(groups.flatMap((group) => group.items).map((item) => item.label)).toEqual(['Overview', 'Abstracts']);
  });

  it('links to all nineteen pages, each once', () => {
    const hrefs = items(all).map((item) => item.href);
    expect(hrefs).toHaveLength(19);
    expect(new Set(hrefs).size).toBe(19);
  });
});

describe('active item', () => {
  it('marks the parent of a nested page, and the overview only on itself', () => {
    const nested = '/conferences/c-1/abstracts/a-1/decision';
    expect(findActiveItem(nested, items(all))?.label).toBe('Abstracts');
    expect(items(all).filter((item) => isActiveItem(nested, item))).toHaveLength(1);
    expect(findActiveItem('/conferences/c-1', items(all))?.label).toBe('Overview');
  });

  it('does not confuse registrations with registration categories', () => {
    expect(findActiveItem('/conferences/c-1/registration-categories', items(all))?.label).toBe('Registration categories');
  });
});
