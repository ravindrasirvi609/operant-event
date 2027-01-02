import { Stack, useNavigation, useRouter } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import { useMyAbstract, useSaveDraft, useSubmissionForm } from '@/api/abstracts';
import { errorMessage } from '@/api/errors';
import { SUBMISSION_TYPES, type FormField, type MyAbstractDetail, type Track } from '@/api/types';
import { Button } from '@/components/button';
import { Choices } from '@/components/choices';
import { TextField } from '@/components/field';
import { Notice } from '@/components/notice';
import { QueryScreen } from '@/components/query-view';
import { SelectField } from '@/components/select-field';
import {
  checkAnswers,
  checkAuthors,
  newAuthor,
  toAnswers,
  toAuthors,
  toFormData,
  type Answer,
  type AuthorDraft,
} from '@/lib/abstract-form';
import { confirm } from '@/lib/confirm';
import { hasErrors, type Errors } from '@/lib/form';
import { optionsOf, SUBMISSION_TYPE } from '@/lib/labels';
import { spacing } from '@/theme';
import { AuthorsField } from './authors-field';
import { FormFieldInput } from './form-field';

/** A new abstract for an event, or one that was started before. */
export function EditAbstractScreen({
  conferenceId,
  conferenceName,
  abstractId,
}: {
  conferenceId?: string;
  conferenceName?: string;
  abstractId?: string;
}) {
  const saved = useMyAbstract(abstractId);
  const eventId = conferenceId ?? saved.data?.conferenceId;
  const form = useSubmissionForm(eventId);
  const isReady = eventId !== undefined && (!abstractId || saved.data !== undefined);

  return (
    <QueryScreen query={abstractId && !saved.data ? { ...saved, data: undefined } : form}>
      {({ fields, tracks }) =>
        isReady ? (
          <AbstractForm
            conferenceId={eventId}
            conferenceName={conferenceName}
            abstract={saved.data}
            fields={fields}
            tracks={tracks}
          />
        ) : null
      }
    </QueryScreen>
  );
}

function AbstractForm({
  conferenceId,
  conferenceName,
  abstract,
  fields,
  tracks,
}: {
  conferenceId: string;
  conferenceName?: string;
  abstract?: MyAbstractDetail;
  fields: FormField[];
  tracks: Track[];
}) {
  const router = useRouter();
  const navigation = useNavigation();
  const [abstractId, setAbstractId] = useState(abstract?.id);
  const [title, setTitle] = useState(abstract?.title ?? '');
  const [submissionType, setSubmissionType] = useState(abstract?.submissionType);
  const [trackId, setTrackId] = useState(abstract?.trackId ?? undefined);
  const [answers, setAnswers] = useState(() => toAnswers(fields, abstract?.formData ?? null));
  const [authors, setAuthors] = useState<AuthorDraft[]>(() => savedAuthors(abstract));
  const [errors, setErrors] = useState<Errors<string>>({});
  const [uploads, setUploads] = useState(0);
  const [changed, setChanged] = useState(false);
  const save = useSaveDraft({ conferenceId, abstractId, onCreated: setAbstractId });

  const authorField = fields.find(({ fieldType }) => fieldType === 'AUTHOR_BLOCK');

  usePreventRemove(changed && !save.isPending, ({ data }) => {
    void confirm({
      title: 'Leave without saving?',
      message: 'What you changed since the last save is lost.',
      action: 'Leave',
      destructive: true,
    }).then((sure) => {
      if (sure) {
        navigation.dispatch(data.action);
      }
    });
  });

  /**
   * Every change goes through here, so that leaving the screen can warn about it. While saving there
   * are none: they would miss the save and still count as saved.
   */
  function edit<T>(set: (value: T) => void) {
    return (value: T) => {
      if (save.isPending) {
        return;
      }
      setChanged(true);
      set(value);
    };
  }

  const answer = (key: string) =>
    edit((value: Answer) => setAnswers((current) => ({ ...current, [key]: value })));

  async function send(submit: boolean) {
    const found: Errors<string> = {
      title: title.trim() ? undefined : 'Enter a title.',
      submissionType: submissionType ? undefined : 'Choose one.',
      authors: authorField ? checkAuthors(authors, submit && authorField.isRequired) : undefined,
      ...prefixed(checkAnswers(fields, answers, submit)),
    };
    setErrors(found);
    if (hasErrors(found) || !submissionType) {
      return;
    }
    if (submit) {
      const sure = await confirm({
        title: 'Submit this abstract?',
        message: 'You can no longer change it, unless the organizer asks for a revision.',
        action: 'Submit',
      });
      if (!sure) {
        return;
      }
    }
    Keyboard.dismiss();
    const id = await save
      .mutateAsync({
        draft: {
          title: title.trim(),
          submissionType,
          trackId,
          presentationPreference: abstract?.presentationPreference ?? undefined,
          formData: toFormData(fields, answers),
          authors: authorField ? toAuthors(authors) : undefined,
        },
        submit,
      })
      .catch(() => null);
    if (id) {
      setChanged(false);
      if (submit) {
        router.dismissTo({ pathname: '/my-abstracts/[abstractId]', params: { abstractId: id } });
      }
    }
  }

  const problems = Object.values(errors).filter(Boolean).length;

  return (
    <View style={{ gap: spacing.xl }}>
      <Stack.Screen options={{ title: abstract ? 'Edit abstract' : 'New abstract' }} />
      {conferenceName ? <Notice icon="calendar">{`For ${conferenceName}`}</Notice> : null}
      <View
        pointerEvents={save.isPending ? 'none' : 'auto'}
        style={{ gap: spacing.xl, opacity: save.isPending ? 0.5 : 1 }}
      >
        <TextField
          label="Title"
          value={title}
          onChangeText={edit(setTitle)}
          error={errors.title}
          multiline
          style={{ minHeight: 76 }}
        />
        <Choices
          label="How would you like to present?"
          options={optionsOf(SUBMISSION_TYPE, SUBMISSION_TYPES)}
          selected={submissionType ? [submissionType] : []}
          onToggle={edit(setSubmissionType)}
          error={errors.submissionType}
        />
        {tracks.length > 0 ? (
          <SelectField
            label="Track (optional)"
            options={tracks.map(({ id, name }) => ({ value: id, label: name }))}
            value={trackId}
            onChange={edit(setTrackId)}
          />
        ) : null}
        {fields.map((field) =>
          field === authorField ? (
            <AuthorsField
              key={field.id}
              authors={authors}
              onChange={edit(setAuthors)}
              error={errors.authors}
            />
          ) : (
            <FormFieldInput
              key={field.id}
              field={field}
              answer={answers[field.fieldKey]}
              error={errors[answerKey(field.fieldKey)]}
              onChange={answer(field.fieldKey)}
              onBusy={(busy) => setUploads((count) => count + (busy ? 1 : -1))}
            />
          ),
        )}
      </View>

      {problems ? (
        <Notice tone="danger">
          {problems === 1 ? 'One answer needs another look.' : `${problems} answers need another look.`}
        </Notice>
      ) : save.isError ? (
        <Notice tone="danger">{errorMessage(save.error)}</Notice>
      ) : save.isSuccess && !changed ? (
        <Notice tone="success">Draft saved.</Notice>
      ) : null}
      <View style={{ gap: spacing.md }}>
        <Button
          title="Submit abstract"
          loading={save.isPending && save.variables.submit}
          disabled={save.isPending || uploads > 0}
          onPress={() => void send(true)}
        />
        <Button
          title="Save draft"
          variant="secondary"
          loading={save.isPending && !save.variables.submit}
          disabled={save.isPending || uploads > 0}
          onPress={() => void send(false)}
        />
      </View>
    </View>
  );
}

/** Kept apart from the form's own fields: an organizer may call a question "title". */
const answerKey = (fieldKey: string) => `answer:${fieldKey}`;
const prefixed = (errors: Errors<string>) =>
  Object.fromEntries(Object.entries(errors).map(([key, error]) => [answerKey(key), error]));

function savedAuthors(abstract: MyAbstractDetail | undefined): AuthorDraft[] {
  if (!abstract?.authors.length) {
    return [newAuthor(true)];
  }
  return abstract.authors.map(({ author, isPresenting, isCorresponding }) => ({
    firstName: author.firstName,
    lastName: author.lastName,
    email: author.email ?? '',
    institution: author.institution ?? '',
    isPresenting,
    isCorresponding,
  }));
}
