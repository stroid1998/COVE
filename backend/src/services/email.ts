import { Resend } from 'resend';
import { env } from '../config.js';

let resendClient: Resend | null = null;

if (env.RESEND_API_KEY) {
  resendClient = new Resend(env.RESEND_API_KEY);
}

interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

/**
 * Universal email dispatcher for Cove.
 * If RESEND_API_KEY is configured, sends a real transactional email.
 * If running in development/test without an API key, logs the code securely to stdout.
 */
export async function sendEmail({ to, subject, html, text }: SendEmailParams): Promise<{ success: boolean; error?: string }> {
  try {
    if (!resendClient) {
      console.log(`\n========================================`);
      console.log(`[EMAIL DISPATCH - DEV SIMULATION]`);
      console.log(`To: ${to}`);
      console.log(`Subject: ${subject}`);
      console.log(`Body:\n${text || html}`);
      console.log(`========================================\n`);
      return { success: true };
    }

    const fromAddress = env.EMAIL_FROM || 'Cove <onboarding@resend.dev>';

    const { error } = await resendClient.emails.send({
      from: fromAddress,
      to,
      subject,
      html,
      text: text || html.replace(/<[^>]*>?/gm, '')
    });

    if (error) {
      console.error('[sendEmail] Resend API error:', error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err: any) {
    console.error('[sendEmail] Unexpected dispatch error:', err);
    return { success: false, error: err?.message || 'Email delivery failed' };
  }
}

/**
 * Sends a calming email verification link to new registrants.
 */
export async function sendVerificationEmail(to: string, rawToken: string): Promise<{ success: boolean; error?: string }> {
  // The verification link points to the web app's /verify-email route with the raw token
  const verificationUrl = `${process.env.APP_PUBLIC_URL || 'http://localhost:8081'}/verify-email?token=${encodeURIComponent(rawToken)}`;

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0F172A; color: #F8FAFC; padding: 40px 20px; margin: 0;">
        <div style="max-width: 480px; margin: 0 auto; background-color: #1E293B; border-radius: 16px; border: 1px solid #334155; padding: 32px; text-align: center;">
          <div style="font-size: 38px; margin-bottom: 12px;">🌿</div>
          <h1 style="color: #F8FAFC; font-size: 24px; font-weight: 700; margin: 0 0 8px 0;">Welcome to Cove</h1>
          <p style="color: #94A3B8; font-size: 14px; line-height: 22px; margin: 0 0 28px 0;">
            Thank you for joining. Please verify your email address to activate your account and begin pacing your day at your own rhythm.
          </p>
          <a href="${verificationUrl}" style="display: inline-block; background-color: #9CAF88; color: #0F172A; font-weight: 700; font-size: 15px; text-decoration: none; padding: 14px 32px; border-radius: 10px; margin-bottom: 24px;">
            Verify My Email
          </a>
          <p style="color: #64748B; font-size: 13px; line-height: 20px; margin: 0 0 20px 0;">
            This link expires in <strong>24 hours</strong>. If you did not create a Cove account, you can safely ignore this email.
          </p>
          <hr style="border: none; border-top: 1px solid #334155; margin: 24px 0;" />
          <p style="color: #475569; font-size: 11px; margin: 0;">
            Cove • The neurodivergent daily pacing engine
          </p>
        </div>
      </body>
    </html>
  `;

  return sendEmail({
    to,
    subject: 'Verify your Cove account email',
    html,
    text: `Welcome to Cove! Verify your email here: ${verificationUrl}\n\nThis link expires in 24 hours.`
  });
}

/**
 * Sends a calming 6-digit password reset OTP email.
 */
export async function sendPasswordResetOtpEmail(to: string, otpCode: string): Promise<{ success: boolean; error?: string }> {
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0F172A; color: #F8FAFC; padding: 40px 20px; margin: 0;">
        <div style="max-width: 480px; margin: 0 auto; background-color: #1E293B; border-radius: 16px; border: 1px solid #334155; padding: 32px; text-align: center;">
          <div style="font-size: 38px; margin-bottom: 12px;">🌿</div>
          <h1 style="color: #F8FAFC; font-size: 24px; font-weight: 700; margin: 0 0 8px 0;">Reset Your Password</h1>
          <p style="color: #94A3B8; font-size: 14px; line-height: 22px; margin: 0 0 28px 0;">
            We received a request to reset your Cove account password. Use this verification code to complete the process.
          </p>
          <div style="background-color: #0F172A; border: 1px solid #334155; border-radius: 12px; padding: 20px; margin-bottom: 24px; letter-spacing: 8px; font-size: 32px; font-weight: 800; color: #38BDF8; font-family: monospace;">
            ${otpCode}
          </div>
          <p style="color: #64748B; font-size: 13px; line-height: 20px; margin: 0 0 20px 0;">
            This code will expire in <strong>15 minutes</strong> for your security. If you did not make this request, you can safely ignore this email.
          </p>
          <hr style="border: none; border-top: 1px solid #334155; margin: 24px 0;" />
          <p style="color: #475569; font-size: 11px; margin: 0;">
            Cove • The neurodivergent daily pacing engine
          </p>
        </div>
      </body>
    </html>
  `;

  return sendEmail({
    to,
    subject: `${otpCode} is your Cove password reset code`,
    html,
    text: `Your Cove password reset code is: ${otpCode}. This code expires in 15 minutes.`
  });
}
