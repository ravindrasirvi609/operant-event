import {
  NOTIFICATION_EVENTS,
  type NotificationEventName,
} from './notification.events';
import { templateVariables } from './template-renderer.service';

interface EmailText {
  subject: string;
  body: string;
}

/**
 * Sent until an organization saves its own text. Each one uses every variable
 * its event provides, so they also define which variables a text may use.
 */
const DEFAULT_EMAIL_TEMPLATES: Record<NotificationEventName, EmailText> = {
  [NOTIFICATION_EVENTS.ABSTRACT_SUBMITTED]: {
    subject: 'Abstract received: {{abstractTitle}}',
    body: 'We have received your abstract "{{abstractTitle}}". You will hear from us once it has been reviewed.',
  },
  [NOTIFICATION_EVENTS.REVIEW_ASSIGNED]: {
    subject: 'New abstract to review: {{abstractTitle}}',
    body: 'You have been asked to review "{{abstractTitle}}". Open My reviews to read it and submit your review.',
  },
  [NOTIFICATION_EVENTS.REVIEW_DUE]: {
    subject: 'Review due on {{dueDate}}: {{abstractTitle}}',
    body: 'Your review of "{{abstractTitle}}" is due on {{dueDate}}.',
  },
  [NOTIFICATION_EVENTS.ABSTRACT_REVISION_REQUIRED]: {
    subject: 'Please revise your abstract: {{abstractTitle}}',
    body: 'Your abstract "{{abstractTitle}}" needs changes before a decision can be made.\n\n{{reason}}\n\nOpen My abstracts to revise and resubmit it.',
  },
  [NOTIFICATION_EVENTS.ABSTRACT_ACCEPTED]: {
    subject: 'Abstract accepted: {{abstractTitle}}',
    body: 'Congratulations! Your abstract "{{abstractTitle}}" has been accepted.',
  },
  [NOTIFICATION_EVENTS.ABSTRACT_WAITLISTED]: {
    subject: 'Abstract on the waiting list: {{abstractTitle}}',
    body: 'Your abstract "{{abstractTitle}}" is on the waiting list. You will hear from us if it is accepted.\n\n{{reason}}',
  },
  [NOTIFICATION_EVENTS.ABSTRACT_REJECTED]: {
    subject: 'Decision on your abstract: {{abstractTitle}}',
    body: 'Thank you for submitting "{{abstractTitle}}". We are sorry to tell you that it has not been accepted.\n\n{{reason}}',
  },
  [NOTIFICATION_EVENTS.PAYMENT_SUCCEEDED]: {
    subject: 'Payment received for order {{orderNumber}}',
    body: 'We have received your payment for order {{orderNumber}}. Thank you.',
  },
  [NOTIFICATION_EVENTS.PAYMENT_REJECTED]: {
    subject: 'We could not confirm your payment for order {{orderNumber}}',
    body: 'We could not confirm your payment for order {{orderNumber}}.\n\n{{reason}}\n\nOpen My registrations to check your payment details and send them again.',
  },
  [NOTIFICATION_EVENTS.PAYMENT_REFUNDED]: {
    subject: 'Order {{orderNumber}} has been refunded',
    body: 'Order {{orderNumber}} has been refunded and your registration is no longer active. Contact the organizers if the money has not reached you.',
  },
  [NOTIFICATION_EVENTS.CERTIFICATE_ISSUED]: {
    subject: 'Your certificate is ready',
    body: 'Your {{certificateType}} certificate ({{certificateNumber}}) is ready. Open Certificates to download it.',
  },
  [NOTIFICATION_EVENTS.CONFERENCE_FEEDBACK_SUBMITTED]: {
    subject: 'Thank you for your feedback on {{conferenceName}}',
    body: 'Thank you for your feedback on {{conferenceName}}.\n\nCheck your eligibility and download your certificate here: {{certificatesUrl}}',
  },
  [NOTIFICATION_EVENTS.CONFERENCE_REMINDER]: {
    subject: '{{conferenceName}} starts on {{startDate}}',
    body: 'A reminder that {{conferenceName}} starts on {{startDate}}. We look forward to seeing you.',
  },
};

export const NOTIFICATION_EVENT_NAMES = Object.values(NOTIFICATION_EVENTS);

export function isNotificationEvent(
  event: string,
): event is NotificationEventName {
  return Object.hasOwn(DEFAULT_EMAIL_TEMPLATES, event);
}

export function defaultEmailTemplate(event: NotificationEventName): EmailText {
  return DEFAULT_EMAIL_TEMPLATES[event];
}

/** The {{variables}} that can be used in the text for this event. */
export function eventVariables(event: NotificationEventName): string[] {
  const { subject, body } = DEFAULT_EMAIL_TEMPLATES[event];
  return templateVariables(`${subject}\n${body}`).sort();
}
