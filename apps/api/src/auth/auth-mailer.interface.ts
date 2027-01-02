
export interface AuthMailerRecipient {
  email: string;
  firstName: string;
}

export interface AuthInvitationDetails {
  organizationName: string;
  roleName: string;
}

export interface AuthMailer {
  sendEmailVerification(
    recipient: AuthMailerRecipient,
    rawToken: string,
  ): Promise<void>;

  sendPasswordReset(
    recipient: AuthMailerRecipient,
    rawToken: string,
  ): Promise<void>;

  sendOrganizationInvitation(
    recipient: AuthMailerRecipient,
    rawToken: string,
    details: AuthInvitationDetails,
  ): Promise<void>;

  /** For someone who already has a password: they sign in to answer. */
  sendMembershipInvitation(
    recipient: AuthMailerRecipient,
    details: AuthInvitationDetails,
    invitationId: string,
  ): Promise<void>;

  /** Until `deletesAt` they can log in and keep the account. */
  sendAccountDeletion(
    recipient: AuthMailerRecipient,
    deletesAt: Date,
  ): Promise<void>;
}

export const AUTH_MAILER = Symbol('AUTH_MAILER');
