'use client';

import { useId } from 'react';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { useConferences } from '@/hooks/use-conferences';
import { useTracks } from '@/hooks/use-tracks';
import type { EventChoice, RoleChoice } from '@/lib/organizations/role-choices';
import type { Role } from '@/lib/organizations/types';

const SELECT_CLASS = 'h-8 rounded-md border border-input bg-background px-2 text-sm';

function Checkbox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        className="size-4 rounded border-input"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}

/** "Everywhere" or "only chosen ones"; the chosen ones are `children`. */
function LimitSelect({
  label,
  all,
  some,
  limited,
  onChange,
  children,
}: {
  label: string;
  all: string;
  some: string;
  limited: boolean;
  onChange: (limited: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="ml-6 space-y-1.5">
      <select
        aria-label={label}
        className={SELECT_CLASS}
        value={limited ? 'some' : 'all'}
        onChange={(event) => onChange(event.target.value === 'some')}
      >
        <option value="all">{all}</option>
        <option value="some">{some}</option>
      </select>
      {limited ? children : null}
    </div>
  );
}

function TrackChoices({
  conferenceId,
  trackIds,
  onChange,
}: {
  conferenceId: string;
  trackIds: string[];
  onChange: (trackIds: string[]) => void;
}) {
  const tracksQuery = useTracks(conferenceId);
  return (
    <AsyncBoundary query={tracksQuery} empty={<p className="text-sm text-muted-foreground">This event has no tracks yet.</p>}>
      {(tracks) => (
        <>
          {tracks.map(({ id, name }) => (
            <Checkbox
              key={id}
              label={name}
              checked={trackIds.includes(id)}
              onChange={(checked) => onChange(checked ? [...trackIds, id] : trackIds.filter((other) => other !== id))}
            />
          ))}
        </>
      )}
    </AsyncBoundary>
  );
}

function EventChoices({
  byTrack,
  events,
  onChange,
}: {
  byTrack: boolean;
  events: EventChoice[];
  onChange: (events: EventChoice[]) => void;
}) {
  const conferencesQuery = useConferences();
  const setTracks = (conferenceId: string, trackIds: string[] | null) =>
    onChange(events.map((event) => (event.conferenceId === conferenceId ? { conferenceId, trackIds } : event)));

  return (
    <AsyncBoundary query={conferencesQuery} empty={<p className="text-sm text-muted-foreground">No events yet.</p>}>
      {(conferences) => (
        <>
          {conferences.map(({ id, name }) => {
            const chosen = events.find(({ conferenceId }) => conferenceId === id);
            return (
              <div key={id} className="space-y-1.5">
                <Checkbox
                  label={name}
                  checked={chosen !== undefined}
                  onChange={(checked) =>
                    onChange(
                      checked
                        ? [...events, { conferenceId: id, trackIds: null }]
                        : events.filter(({ conferenceId }) => conferenceId !== id),
                    )
                  }
                />
                {chosen && byTrack ? (
                  <LimitSelect
                    label={`${name}: tracks`}
                    all="All tracks"
                    some="Only chosen tracks"
                    limited={chosen.trackIds !== null}
                    onChange={(limited) => setTracks(id, limited ? [] : null)}
                  >
                    <TrackChoices
                      conferenceId={id}
                      trackIds={chosen.trackIds ?? []}
                      onChange={(trackIds) => setTracks(id, trackIds)}
                    />
                  </LimitSelect>
                ) : null}
              </div>
            );
          })}
        </>
      )}
    </AsyncBoundary>
  );
}

/** Ticks roles and, where the role allows it, limits them to events or tracks. */
export function RolePicker({
  roles,
  value,
  onChange,
}: {
  roles: Role[];
  value: RoleChoice[];
  onChange: (value: RoleChoice[]) => void;
}) {
  const headingId = useId();
  const setEvents = (roleId: string, events: EventChoice[] | null) =>
    onChange(value.map((choice) => (choice.roleId === roleId ? { roleId, events } : choice)));

  return (
    <div role="group" aria-labelledby={headingId} className="space-y-2">
      <span id={headingId} className="text-sm font-medium">
        Roles
      </span>
      {roles.map(({ id, name, limit }) => {
        const choice = value.find(({ roleId }) => roleId === id);
        return (
          <div key={id} className="space-y-1.5">
            <Checkbox
              label={name}
              checked={choice !== undefined}
              onChange={(checked) =>
                onChange(
                  checked ? [...value, { roleId: id, events: null }] : value.filter(({ roleId }) => roleId !== id),
                )
              }
            />
            {choice && limit !== 'NONE' ? (
              <LimitSelect
                label={`${name}: where`}
                all="Whole organization"
                some="Only chosen events"
                limited={choice.events !== null}
                onChange={(limited) => setEvents(id, limited ? [] : null)}
              >
                <EventChoices
                  byTrack={limit === 'TRACK'}
                  events={choice.events ?? []}
                  onChange={(events) => setEvents(id, events)}
                />
              </LimitSelect>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
