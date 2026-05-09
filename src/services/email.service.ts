import { EmailClient } from "@azure/communication-email";
import { env } from "../config/env";
import { createChildLogger } from "../config/logger";

const log = createChildLogger("email");

const emailClient = new EmailClient(env.AZURE_COMMUNICATION_EMAIL_CONNECTION_STRING);

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail(options: SendEmailOptions): Promise<boolean> {
  try {
    const message = {
      senderAddress: env.SENDER_ADDRESS,
      content: {
        subject: options.subject,
        html: options.html,
        plainText: options.text || options.html.replace(/<[^>]*>/g, ""),
      },
      recipients: {
        to: [{ address: options.to }],
      },
    };

    const poller = await emailClient.beginSend(message);
    await poller.pollUntilDone();

    return true;
  } catch (error) {
    log.error({ error }, "Email send failed");
    return false;
  }
}

export async function sendOtpEmail(email: string, otp: string, purpose: string): Promise<boolean> {
  const purposeText = {
    login: "login verification",
    signup: "account verification",
    reset_password: "password reset",
    delete_account: "account deletion",
  }[purpose] || "verification";

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #1f2937; margin: 0; padding: 0; background-color: #f3f4f6; }
          .wrapper { padding: 40px 20px; }
          .container { max-width: 480px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06); }
          .header { background: linear-gradient(135deg, #164E63 0%, #0891B2 100%); padding: 32px 24px; text-align: center; }
          .header h1 { color: #ffffff; margin: 0; font-size: 24px; font-weight: 600; letter-spacing: -0.5px; }
          .content { padding: 40px 32px; text-align: center; }
          .content h2 { color: #0891B2; margin: 0 0 16px 0; font-size: 20px; font-weight: 600; }
          .content p { color: #4b5563; margin: 0 0 24px 0; font-size: 15px; }
          .otp-container { background: linear-gradient(135deg, #ECFEFF 0%, #CFFAFE 100%); border: 2px solid #0891B2; border-radius: 12px; padding: 24px; margin: 24px 0; }
          .otp-code { font-size: 36px; font-weight: 700; color: #164E63; letter-spacing: 8px; font-family: 'SF Mono', SFMono-Regular, Consolas, 'Liberation Mono', Menlo, monospace; }
          .expiry { background: #fef3c7; border-radius: 8px; padding: 12px 16px; margin: 24px 0 0 0; }
          .expiry p { color: #92400e; margin: 0; font-size: 13px; font-weight: 500; }
          .footer { background: #f9fafb; padding: 24px; text-align: center; border-top: 1px solid #e5e7eb; }
          .footer p { color: #9ca3af; margin: 0; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="wrapper">
          <div class="container">
            <div class="header">
              <h1>Dawn</h1>
            </div>
            <div class="content">
              <h2>Your ${purposeText} code</h2>
              <p>Use the following code to complete your ${purposeText}. Do not share this code with anyone.</p>
              <div class="otp-container">
                <div class="otp-code">${otp}</div>
              </div>
              <div class="expiry">
                <p>This code will expire in 10 minutes</p>
              </div>
            </div>
            <div class="footer">
              <p>If you didn't request this code, you can safely ignore this email.</p>
              <p style="margin-top: 12px;">&copy; ${new Date().getFullYear()} Dawn Health Intelligence. All rights reserved.</p>
            </div>
          </div>
        </div>
      </body>
    </html>
  `;

  return await sendEmail({
    to: email,
    subject: `Your Dawn verification code: ${otp}`,
    html,
  });
}
