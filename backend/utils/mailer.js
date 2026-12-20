
const { Resend } = require('resend');

const resendApiKey = process.env.RESEND_API_KEY;
const resend = resendApiKey ? new Resend(resendApiKey) : null;

const SAFE_NETWORK_ERROR_CODES = new Set([
  'ENOTFOUND',
  'EAI_AGAIN',
  'ENETUNREACH',
  'EHOSTUNREACH',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'UND_ERR_CONNECT_TIMEOUT',
]);

function getSafeErrorCode(err) {
  const code = err && err.cause && err.cause.code || err && err.code;
  if (SAFE_NETWORK_ERROR_CODES.has(code)) return code;
  if (err && err.name === 'TimeoutError') return 'TIMEOUT';
  if (err && err.name === 'AbortError') return 'ABORTED';
  return code === 'RESEND_API_REJECTED' || code === 'RESEND_API_KEY_MISSING'
    ? code
    : 'UNKNOWN';
}

/**
 * Send a 6-digit OTP to the specified email address.
 * @param {string} email - Recipient email
 * @param {string} otp - 6-digit OTP
 * @param {string} role - 'driver' or 'police'
 */
async function sendOTP(email, otp, role = 'user') {
  const roleLabel =
    role === 'police' ? '🚔 Police Officer' : '🚑 Ambulance Driver';

  try {
    if (!resend) {
      const error = new Error('Resend API key is not configured');
      error.code = 'RESEND_API_KEY_MISSING';
      throw error;
    }

    const { data, error } = await resend.emails.send({
      from: 'SmartAmbulance <onboarding@resend.dev>',
      to: 'shrikantengle3@gmail.com',
      subject: 'Your SmartAmbulance Verification Code',

      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; background: #f4f7ff; padding: 32px; border-radius: 12px;">

          <div style="text-align: center; margin-bottom: 24px;">
            <h1 style="color: #1a56db; font-size: 24px; margin: 0;">
              🚑 SmartAmbulance
            </h1>
            <p style="color: #6b7280; font-size: 14px; margin-top: 4px;">
              Context-Aware Emergency Routing System
            </p>
          </div>

          <div style="background: white; border-radius: 10px; padding: 24px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">

            <p style="color: #374151; font-size: 16px; margin-top: 0;">
              Hello ${roleLabel},
            </p>

            <p style="color: #374151;">
              Your one-time verification code is:
            </p>

            <div style="text-align: center; margin: 24px 0;">
              <span style="display: inline-block; font-size: 40px; font-weight: bold; letter-spacing: 12px; color: #1a56db; background: #eff6ff; padding: 16px 28px; border-radius: 10px; border: 2px dashed #93c5fd;">
                ${otp}
              </span>
            </div>

            <p style="color: #6b7280; font-size: 13px;">
              ⏰ This code expires in <strong>10 minutes</strong>.<br/>
              Do not share this code with anyone.
            </p>

          </div>

          <p style="text-align: center; color: #9ca3af; font-size: 12px; margin-top: 20px;">
            If you didn't request this, please ignore this email.
          </p>

        </div>
      `,
    });

    if (error) {
      const sendError = new Error('Resend rejected the email request');
      sendError.code = 'RESEND_API_REJECTED';
      if (Number.isInteger(error.statusCode)) {
        sendError.statusCode = error.statusCode;
      }
      throw sendError;
    }

    console.log('OTP email sent successfully.');
    console.log('Resend Message ID:', data.id);

    return data;

  } catch (err) {
    console.error('[mailer] Resend send failed', {
      code: getSafeErrorCode(err),
      statusCode: Number.isInteger(err.statusCode) ? err.statusCode : undefined,
    });
    throw err;
  }
}

/**
 * Generate a random 6-digit OTP string.
 */
function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

module.exports = { sendOTP, generateOTP };
