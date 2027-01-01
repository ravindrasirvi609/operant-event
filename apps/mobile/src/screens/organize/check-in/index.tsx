import { onlineManager, useQueryClient } from '@tanstack/react-query';
import { notificationAsync, NotificationFeedbackType } from 'expo-haptics';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Platform, View } from 'react-native';
import { useMe } from '@/api/account';
import { useProgram } from '@/api/events';
import { sendCheckin, useConference } from '@/api/organizer';
import { CHECKIN_TYPES, type CheckinInput, type CheckinType } from '@/api/types';
import { Button } from '@/components/button';
import { Chips } from '@/components/choices';
import { TextField } from '@/components/field';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Row, Section } from '@/components/section';
import { SelectField } from '@/components/select-field';
import { checkIn, scanFilter, typedTicket, type Outcome } from '@/lib/check-in';
import { deviceId } from '@/lib/device-id';
import { countOf, formatDateTime, formatDay, formatTime } from '@/lib/format';
import { CHECKIN_TYPE, optionsOf } from '@/lib/labels';
import { scanQueue } from '@/lib/scan-queue';
import { useOrganization } from '@/session/organization-provider';
import { spacing } from '@/theme';
import { OutcomeCard } from './outcome';
import { Scanner } from './scanner';

const BUZZ: Record<Outcome['kind'], NotificationFeedbackType> = {
  done: NotificationFeedbackType.Success,
  saved: NotificationFeedbackType.Success,
  repeated: NotificationFeedbackType.Warning,
  refused: NotificationFeedbackType.Error,
};

export function CheckInScreen({ conferenceId }: { conferenceId: string }) {
  const userId = useMe().data?.id;
  const organizationId = useOrganization().active?.id;
  const queryClient = useQueryClient();
  const timezone = useConference(conferenceId).data?.timezone;
  const sessions = useProgram(conferenceId).data ?? [];
  const [checkinType, setCheckinType] = useState<CheckinType>('MAIN_EVENT');
  const [sessionId, setSessionId] = useState<string>();
  const [typed, setTyped] = useState('');
  const [outcome, setOutcome] = useState<Outcome>();
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const isNewCode = useMemo(() => scanFilter(), []);

  const { waiting } = useSyncExternalStore(scanQueue.subscribe, scanQueue.snapshot, scanQueue.snapshot);
  // Once the saved scans are sent, "saved on this phone" is no longer true.
  const shown = outcome?.kind === 'saved' && waiting.length === 0 ? undefined : outcome;

  const needsSession = checkinType === 'SESSION' && !sessionId;
  const isReady = userId !== undefined && organizationId !== undefined && !needsSession;

  async function admit(ticket: Pick<CheckinInput, 'qrCode' | 'email' | 'registrationNumber'>) {
    if (!isReady || sending.current) {
      return;
    }
    sending.current = true;
    setBusy(true);
    try {
      const next = await checkIn(
        {
          conferenceId,
          checkinType,
          deviceId: await deviceId(),
          ...(checkinType === 'SESSION' && { sessionId }),
          ...ticket,
        },
        {
          userId,
          organizationId,
          isOnline: () => onlineManager.isOnline(),
          send: sendCheckin,
          save: (scan) => scanQueue.add(scan),
        },
      );
      setOutcome(next);
      if (Platform.OS !== 'web') {
        void notificationAsync(BUZZ[next.kind]).catch(() => undefined);
      }
      if (next.kind === 'done' || next.kind === 'saved') {
        setTyped('');
      }
      if (next.kind === 'done') {
        void queryClient.invalidateQueries({
          queryKey: ['organizer', organizationId, 'conference', conferenceId],
        });
      }
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <Screen>
      <View style={{ gap: spacing.md }}>
        <Chips
          label="What are people checking in to?"
          options={optionsOf(CHECKIN_TYPE, CHECKIN_TYPES)}
          selected={checkinType}
          onSelect={setCheckinType}
        />
        {checkinType === 'SESSION' ? (
          <SelectField
            label="Session"
            placeholder="Choose a session to start"
            hint={sessions.length === 0 ? 'Only published sessions are listed.' : undefined}
            options={sessions.map(({ id, title, startTime, room }) => ({
              value: id,
              label: title,
              detail: [`${formatDay(startTime, timezone)}, ${formatTime(startTime, timezone)}`, room]
                .filter(Boolean)
                .join(', '),
            }))}
            value={sessionId}
            onChange={setSessionId}
          />
        ) : null}
      </View>

      {needsSession ? null : (
        <Scanner
          onCode={(code) => {
            // Codes seen while another one is being sent are read again a moment later.
            if (!sending.current && isNewCode(code)) {
              void admit({ qrCode: code });
            }
          }}
        />
      )}

      {shown ? <OutcomeCard outcome={shown} /> : null}

      <View style={{ gap: spacing.md }}>
        <TextField
          label="No code to scan?"
          hint="Enter their registration number or email address."
          value={typed}
          onChangeText={setTyped}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={() => typed.trim() && void admit(typedTicket(typed))}
        />
        <Button
          title="Check in"
          variant="secondary"
          loading={busy}
          disabled={!typed.trim() || !isReady}
          onPress={() => void admit(typedTicket(typed))}
        />
      </View>

      {userId ? <SavedScans userId={userId} /> : null}
    </Screen>
  );
}

/** Check-ins that still have to be sent, and those the server turned down afterwards. */
function SavedScans({ userId }: { userId: string }) {
  const { waiting, rejected } = useSyncExternalStore(
    scanQueue.subscribe,
    scanQueue.snapshot,
    scanQueue.snapshot,
  );
  useEffect(() => void scanQueue.load(), []);
  const unsent = waiting.filter((scan) => scan.userId === userId).length;
  const refused = rejected.filter((scan) => scan.userId === userId);
  return (
    <>
      {unsent ? (
        <Notice tone="warning" icon="offline">
          {`${countOf(unsent, 'check-in')} saved on this phone. ${unsent === 1 ? 'It is' : 'They are'} sent when you are back online.`}
        </Notice>
      ) : null}
      {refused.length > 0 ? (
        <View style={{ gap: spacing.md }}>
          <Section title="Turned down after they were sent">
            {refused.map(({ input, reason, scannedAt }) => (
              <Row
                key={`${scannedAt}-${input.qrCode ?? input.registrationNumber ?? input.email}`}
                title={input.registrationNumber ?? input.email ?? 'Scanned ticket'}
                detail={`${reason}\nScanned ${formatDateTime(scannedAt)}`}
              />
            ))}
          </Section>
          <Button
            title="Clear this list"
            variant="secondary"
            onPress={() => void scanQueue.dismissRejected(userId)}
          />
        </View>
      ) : null}
    </>
  );
}
