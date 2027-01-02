'use client';

import { ConferenceDetailsForm } from '@/components/conferences/conference-details-form';
import { ConferenceSettingsForm } from '@/components/conferences/conference-settings-form';
import { ConferenceStatusControl } from '@/components/conferences/conference-status-control';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useConferenceSettings } from '@/hooks/use-conference-settings';
import { useConference, useMyConferencePermissions } from '@/hooks/use-conferences';
import { hasPermission, PERMISSIONS } from '@/lib/api/permissions';

export function ConferenceSettings({ conferenceId }: { conferenceId: string }) {
  const conferenceQuery = useConference(conferenceId);
  const permissionsQuery = useMyConferencePermissions(conferenceId);

  return (
    <AsyncBoundary query={permissionsQuery}>
      {(permissions) =>
        hasPermission(permissions, PERMISSIONS.CONFERENCE_UPDATE) ? (
          <Tabs defaultValue="details" className="gap-6">
            <TabsList>
              <TabsTrigger value="details">Details</TabsTrigger>
              <TabsTrigger value="features">Features and dates</TabsTrigger>
              <TabsTrigger value="status">Status</TabsTrigger>
            </TabsList>
            {/* Kept mounted so switching tabs does not lose unsaved typing. */}
            <TabsContent value="details" keepMounted>
              <AsyncBoundary query={conferenceQuery}>
                {(conference) => <ConferenceDetailsForm conference={conference} />}
              </AsyncBoundary>
            </TabsContent>
            <TabsContent value="features" keepMounted>
              <Features conferenceId={conferenceId} />
            </TabsContent>
            <TabsContent value="status">
              <AsyncBoundary query={conferenceQuery}>
                {(conference) => <ConferenceStatusControl conferenceId={conferenceId} status={conference.status} />}
              </AsyncBoundary>
            </TabsContent>
          </Tabs>
        ) : (
          <p className="text-sm text-muted-foreground">
            You don&apos;t have permission to edit this conference. Ask an organization administrator for access.
          </p>
        )
      }
    </AsyncBoundary>
  );
}

function Features({ conferenceId }: { conferenceId: string }) {
  return (
    <AsyncBoundary query={useConferenceSettings(conferenceId)}>
      {(settings) => <ConferenceSettingsForm conferenceId={conferenceId} settings={settings} />}
    </AsyncBoundary>
  );
}
