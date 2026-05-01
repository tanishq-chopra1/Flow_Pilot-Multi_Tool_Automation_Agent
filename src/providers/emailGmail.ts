import nodemailer from "nodemailer";
import { google } from "googleapis";

export type EmailPayload = {
  to: string;
  subject: string;
  text?: string;
  html?: string;
};

export async function sendEmail(payload: EmailPayload) {
  // Validate required fields
  if (!payload.to?.trim()) {
    throw new Error('Email recipient (to) is required');
  }
  if (!payload.subject?.trim()) {
    throw new Error('Email subject is required');
  }
  if (!payload.text?.trim() && !payload.html?.trim()) {
    throw new Error('Email body (text or html) is required');
  }

  const {
    GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI, GOOGLE_REFRESH_TOKEN,
    SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM_NAME, SMTP_FROM_EMAIL
  } = process.env;

  const oauthUser = process.env.GMAIL_EMAIL || SMTP_FROM_EMAIL || SMTP_USER || '';
  const hasOAuthConfig = !!(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET && GOOGLE_REFRESH_TOKEN && oauthUser);

  const hasUsableSmtpConfig = !!(
    SMTP_HOST && SMTP_PORT && SMTP_USER && SMTP_PASS &&
    !SMTP_HOST.includes('example.com') && !SMTP_USER.includes('example.com')
  );

  if (hasOAuthConfig) {
    try {
      console.log(`[Email] Sending via OAuth2 for: ${oauthUser}`);

      // Explicitly exchange the refresh token for a fresh access token
      const oAuth2Client = new google.auth.OAuth2(
        GOOGLE_CLIENT_ID,
        GOOGLE_CLIENT_SECRET,
        GOOGLE_REDIRECT_URI || 'https://developers.google.com/oauthplayground'
      );

      oAuth2Client.setCredentials({ refresh_token: GOOGLE_REFRESH_TOKEN });

      const { token: accessToken } = await oAuth2Client.getAccessToken();
      console.log('[Email] Access token retrieved:', accessToken ? `YES (${accessToken.substring(0, 20)}...)` : 'NULL - THIS IS THE PROBLEM');

      if (!accessToken) {
        throw new Error('Failed to obtain access token from refresh token.');
      }

      const transport = nodemailer.createTransport({
        service: "gmail",
        auth: {
          type: "OAuth2",
          user: oauthUser,
          clientId: GOOGLE_CLIENT_ID,
          clientSecret: GOOGLE_CLIENT_SECRET,
          refreshToken: GOOGLE_REFRESH_TOKEN,
          accessToken, // <-- this is what was missing
        }
      });

      const info = await transport.sendMail({
        from: `${SMTP_FROM_NAME || "Me"} <${oauthUser}>`,
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
        html: payload.html,
      });

      return { messageId: info.messageId };

    } catch (error) {
      const oauthErr = error instanceof Error ? error.message : String(error);
      console.error('[Email] OAuth2 failure:', error);

      if (oauthErr.includes('invalid_grant')) {
        throw new Error('Google connection expired. Please reset Google SSO in Settings and reconnect.');
      }

      if (!hasUsableSmtpConfig) {
        throw new Error(`Gmail OAuth failed: ${oauthErr}. Please check Gmail API is enabled in Google Cloud Console.`);
      }

      console.log('[Email] OAuth failed, attempting SMTP fallback...');
    }
  }

  // SMTP fallback
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS || !SMTP_FROM_EMAIL) {
    throw new Error("Email not configured. Provide Gmail OAuth or SMTP in .env");
  }

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });

  const info = await transporter.sendMail({
    from: `${SMTP_FROM_NAME || "Me"} <${SMTP_FROM_EMAIL}>`,
    to: payload.to,
    subject: payload.subject,
    text: payload.text,
    html: payload.html,
  });

  return { messageId: info.messageId };
}