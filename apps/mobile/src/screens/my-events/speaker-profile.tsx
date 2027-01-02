import { useRouter } from 'expo-router';
import { useState } from 'react';
import { errorMessage } from '@/api/errors';
import { useMyTalks, useSaveProfile } from '@/api/my-events';
import type { MyTalks } from '@/api/types';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { TextField } from '@/components/field';
import { Notice } from '@/components/notice';
import { QueryScreen } from '@/components/query-view';
import { Text } from '@/components/text';

export function SpeakerProfileScreen({ speakerId }: { speakerId: string }) {
  return (
    <QueryScreen query={useMyTalks()}>
      {(events) => {
        const profile = events.find(({ id }) => id === speakerId);
        return profile ? (
          <ProfileForm profile={profile} />
        ) : (
          <EmptyState icon="speaker" title="You no longer speak at this event">
            The organizer may have changed the speakers.
          </EmptyState>
        );
      }}
    </QueryScreen>
  );
}

function ProfileForm({ profile }: { profile: MyTalks }) {
  const router = useRouter();
  const save = useSaveProfile(profile.id);
  const [values, setValues] = useState({
    name: profile.name,
    designation: profile.designation ?? '',
    institution: profile.institution ?? '',
    country: profile.country ?? '',
    bio: profile.bio ?? '',
  });
  const [nameError, setNameError] = useState<string>();

  const field = (key: keyof typeof values, maxLength: number) => ({
    value: values[key],
    maxLength,
    onChangeText: (text: string) => setValues((current) => ({ ...current, [key]: text })),
  });

  function submit() {
    const name = values.name.trim();
    setNameError(name ? undefined : 'Enter your name.');
    if (name) {
      save.mutate({ ...values, name }, { onSuccess: () => router.back() });
    }
  }

  return (
    <>
      <Text color="muted">{`Everyone can see this in the programme of ${profile.conference.name}.`}</Text>
      {save.isError ? <Notice tone="danger">{errorMessage(save.error)}</Notice> : null}
      <TextField label="Name" autoComplete="name" error={nameError} {...field('name', 200)} />
      <TextField label="Designation (optional)" {...field('designation', 200)} />
      <TextField label="Institution (optional)" {...field('institution', 200)} />
      <TextField label="Country (optional)" autoComplete="country" {...field('country', 100)} />
      <TextField label="Bio (optional)" multiline {...field('bio', 3000)} />
      <Button title="Save profile" loading={save.isPending} onPress={submit} />
    </>
  );
}
