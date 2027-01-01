import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { errorMessage } from '@/api/errors';
import { useFeedback, useSendFeedback } from '@/api/registrations';
import { CONTENT_RATINGS, type FeedbackInput } from '@/api/types';
import { Button } from '@/components/button';
import { Choices, Rating } from '@/components/choices';
import { TextField } from '@/components/field';
import { Notice } from '@/components/notice';
import { QueryScreen } from '@/components/query-view';
import { hasErrors, optional, type Errors } from '@/lib/form';
import { spacing } from '@/theme';

export function FeedbackScreen({ conferenceId }: { conferenceId: string }) {
  const router = useRouter();
  const query = useFeedback(conferenceId);
  const send = useSendFeedback(conferenceId);
  const [rating, setRating] = useState<number>();
  const [contentRating, setContentRating] = useState<FeedbackInput['contentRating']>();
  const [comments, setComments] = useState('');
  const [errors, setErrors] = useState<Errors<'rating' | 'contentRating'>>({});

  function submit() {
    const found = {
      rating: rating ? undefined : 'Choose a number.',
      contentRating: contentRating ? undefined : 'Choose one.',
    };
    setErrors(found);
    if (!hasErrors(found) && rating && contentRating) {
      send.mutate({ rating, contentRating, comments: optional(comments) });
    }
  }

  return (
    <QueryScreen query={query}>
      {(given) =>
        given ? (
          <Notice
            tone="success"
            action={
              <Button
                title="Open your certificates"
                variant="secondary"
                onPress={() => router.replace('/certificates')}
              />
            }
          >
            Thank you, your feedback was sent.
          </Notice>
        ) : (
          <View style={{ gap: spacing.xl }}>
            {send.isError ? <Notice tone="danger">{errorMessage(send.error)}</Notice> : null}
            <Rating
              label="How was the event?"
              low="Poor"
              high="Excellent"
              value={rating}
              onChange={setRating}
              error={errors.rating}
            />
            <Choices
              label="How was the content?"
              options={CONTENT_RATINGS.map((value) => ({ value, label: value }))}
              selected={contentRating ? [contentRating] : []}
              onToggle={setContentRating}
              error={errors.contentRating}
            />
            <TextField
              label="Anything else? (optional)"
              multiline
              value={comments}
              onChangeText={setComments}
            />
            <Button title="Send feedback" loading={send.isPending} onPress={submit} />
          </View>
        )
      }
    </QueryScreen>
  );
}
