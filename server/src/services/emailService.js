import { Resend } from 'resend';

// Initialize Resend client safely
const getResendClient = () => {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || apiKey === 're_your_api_key_here' || apiKey.trim() === '') {
    return null;
  }
  return new Resend(apiKey);
};

const getFromEmail = () => {
  return process.env.RESEND_FROM_EMAIL || 'Yasha Naturals <onboarding@resend.dev>';
};

const getClientUrl = () => {
  return process.env.CLIENT_URL || 'http://localhost:5174';
};

/**
 * Common HTML email shell styled with Yasha Naturals warm artisanal aesthetics
 */
const wrapEmailTemplate = ({ title, preheader, bodyContent }) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #FFF9F0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #4A3B32;">
  <div style="display: none; max-height: 0px; overflow: hidden;">
    ${preheader}
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #FFF9F0; padding: 40px 15px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 520px; background-color: #FFFFFF; border: 1px solid #ECDDCF; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(78, 60, 51, 0.06);">
          <!-- Header -->
          <tr>
            <td style="background-color: #FFFFFF; padding: 32px 32px 20px 32px; text-align: center; border-bottom: 1px solid #F4ECE2;">
              <div style="font-family: Georgia, serif; font-size: 26px; color: #4E3C33; letter-spacing: -0.02em; font-weight: normal;">
                YASHA NATURALS
              </div>
              <div style="font-size: 10px; color: #9E5D47; text-transform: uppercase; letter-spacing: 0.25em; font-weight: 600; margin-top: 4px;">
                Handmade • Artisanal • Pure
              </div>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding: 32px 32px 28px 32px; font-size: 15px; line-height: 1.6; color: #4A3B32;">
              ${bodyContent}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background-color: #FAF7F2; padding: 24px 32px; text-align: center; font-size: 12px; color: #8C7A70; border-top: 1px solid #ECDDCF;">
              <p style="margin: 0 0 6px 0;">Need help? Reach our kitchen team at <a href="mailto:care@yashanaturals.com" style="color: #A6634B; text-decoration: underline;">care@yashanaturals.com</a></p>
              <p style="margin: 0; font-size: 11px; color: #A89B91;">© ${new Date().getFullYear()} Yasha Naturals Artisanal Foods. All rights reserved.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

/**
 * Send email verification link
 */
export async function sendVerificationEmail({ to, name, token }) {
  const client = getResendClient();
  const verifyUrl = `${getClientUrl()}?verify_token=${token}`;

  const bodyContent = `
    <h2 style="font-family: Georgia, serif; font-size: 22px; color: #4E3C33; margin: 0 0 16px 0; font-weight: normal;">
      Welcome to the Yasha Table, ${name || 'Friend'}!
    </h2>
    <p style="margin: 0 0 18px 0; color: #5D4336;">
      Thank you for joining Yasha Naturals. Please verify your email address to confirm your account and unlock your artisanal member benefits.
    </p>
    <div style="text-align: center; margin: 28px 0;">
      <a href="${verifyUrl}" style="background-color: #4E3C33; color: #FFFFFF; display: inline-block; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-size: 13px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase;">
        Verify Email Address &rarr;
      </a>
    </div>
    <p style="font-size: 12px; color: #8C7A70; margin: 20px 0 0 0; line-height: 1.5;">
      If the button above doesn't work, copy and paste this link into your browser:<br>
      <a href="${verifyUrl}" style="color: #A6634B; word-break: break-all;">${verifyUrl}</a>
    </p>
    <p style="font-size: 11px; color: #A89B91; margin: 20px 0 0 0;">
      This verification link is valid for 24 hours. If you did not create this account, you can safely ignore this email.
    </p>
  `;

  const html = wrapEmailTemplate({
    title: 'Verify Your Yasha Naturals Account',
    preheader: 'Please verify your email address to complete your Yasha Naturals membership.',
    bodyContent,
  });

  if (!client) {
    console.log(`\n📬 [Resend Preview] Email Verification Link for ${to}:`);
    console.log(`👉 Link: ${verifyUrl}\n`);
    return { success: true, preview: true, url: verifyUrl };
  }

  try {
    const result = await client.emails.send({
      from: getFromEmail(),
      to: [to],
      subject: 'Verify your Yasha Naturals Account',
      html,
    });

    if (result.error) {
      console.error(`\n❌ [Resend Error] ${result.error.message} (code: ${result.error.name})`);
      console.log(`📬 [Fallback Link for Testing]: ${verifyUrl}\n`);
      return { success: false, error: result.error, url: verifyUrl };
    }

    console.log(`\n✅ [Resend Success] Verification email sent to ${to} (ID: ${result.data?.id})\n`);
    return { success: true, data: result.data };
  } catch (err) {
    console.error('❌ [Resend Exception] Failed to send verification email:', err);
    console.log(`📬 [Fallback Link for Testing]: ${verifyUrl}\n`);
    return { success: false, error: err, url: verifyUrl };
  }
}

/**
 * Send password reset link
 */
export async function sendPasswordResetEmail({ to, name, token }) {
  const client = getResendClient();
  const resetUrl = `${getClientUrl()}?reset_token=${token}`;

  const bodyContent = `
    <h2 style="font-family: Georgia, serif; font-size: 22px; color: #4E3C33; margin: 0 0 16px 0; font-weight: normal;">
      Password Reset Request
    </h2>
    <p style="margin: 0 0 16px 0; color: #5D4336;">
      Hello ${name || 'there'}, we received a request to reset the password for your Yasha Naturals account.
    </p>
    <div style="text-align: center; margin: 28px 0;">
      <a href="${resetUrl}" style="background-color: #4E3C33; color: #FFFFFF; display: inline-block; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-size: 13px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase;">
        Reset Your Password &rarr;
      </a>
    </div>
    <p style="font-size: 12px; color: #8C7A70; margin: 20px 0 0 0; line-height: 1.5;">
      If the button above doesn't work, copy and paste this link into your browser:<br>
      <a href="${resetUrl}" style="color: #A6634B; word-break: break-all;">${resetUrl}</a>
    </p>
    <p style="font-size: 11px; color: #A89B91; margin: 20px 0 0 0;">
      For security reasons, this link is valid for 15 minutes and can only be used once. If you did not request this change, please ignore this email.
    </p>
  `;

  const html = wrapEmailTemplate({
    title: 'Reset Your Yasha Naturals Password',
    preheader: 'Instructions to reset your Yasha Naturals password.',
    bodyContent,
  });

  if (!client) {
    console.log(`\n📬 [Resend Preview] Password Reset Link for ${to}:`);
    console.log(`👉 Link: ${resetUrl}\n`);
    return { success: true, preview: true, url: resetUrl };
  }

  try {
    const result = await client.emails.send({
      from: getFromEmail(),
      to: [to],
      subject: 'Reset your Yasha Naturals Password',
      html,
    });

    if (result.error) {
      console.error(`\n❌ [Resend Error] ${result.error.message} (code: ${result.error.name})`);
      console.log(`📬 [Fallback Reset Link]: ${resetUrl}\n`);
      return { success: false, error: result.error, url: resetUrl };
    }

    console.log(`\n✅ [Resend Success] Password reset email sent to ${to} (ID: ${result.data?.id})\n`);
    return { success: true, data: result.data };
  } catch (err) {
    console.error('❌ [Resend Exception] Failed to send password reset email:', err);
    console.log(`📬 [Fallback Reset Link]: ${resetUrl}\n`);
    return { success: false, error: err, url: resetUrl };
  }
}

/**
 * Send order confirmation email
 */
export async function sendOrderConfirmationEmail({ to, name, order }) {
  const client = getResendClient();

  const itemsHtml = (order.items || [])
    .map(
      (item) => `
      <tr>
        <td style="padding: 10px 0; border-bottom: 1px solid #F4ECE2; color: #4A3B32;">
          ${item.name} <span style="color: #8C7A70; font-size: 13px;">&times; ${item.qty}</span>
        </td>
        <td align="right" style="padding: 10px 0; border-bottom: 1px solid #F4ECE2; font-weight: 600; color: #4E3C33;">
          ₹${item.price * item.qty}
        </td>
      </tr>
    `
    )
    .join('');

  const bodyContent = `
    <h2 style="font-family: Georgia, serif; font-size: 22px; color: #4E3C33; margin: 0 0 12px 0; font-weight: normal;">
      Thank You for Your Order!
    </h2>
    <p style="margin: 0 0 20px 0; color: #5D4336;">
      Dear ${name || 'Customer'}, we have received your order <strong style="color: #A6634B;">#${order.orderNumber}</strong>. Our kitchen is carefully packing your fresh artisanal goods.
    </p>

    <table width="100%" cellspacing="0" cellpadding="0" style="margin: 18px 0; font-size: 14px;">
      ${itemsHtml}
      <tr>
        <td style="padding: 14px 0 0 0; font-size: 15px; font-weight: bold; color: #4E3C33;">Total Paid</td>
        <td align="right" style="padding: 14px 0 0 0; font-size: 16px; font-weight: bold; color: #A6634B;">₹${order.pricing?.total}</td>
      </tr>
    </table>

    <div style="background-color: #FAF7F2; border: 1px solid #ECDDCF; border-radius: 8px; padding: 14px 18px; margin-top: 20px; font-size: 13px;">
      <strong style="color: #4E3C33;">Delivery to:</strong><br>
      ${order.customer?.name || name}<br>
      ${order.customer?.address || ''}<br>
      ${order.customer?.city || ''} ${order.customer?.pincode ? '— ' + order.customer.pincode : ''}
    </div>
  `;

  const html = wrapEmailTemplate({
    title: `Order Confirmation #${order.orderNumber}`,
    preheader: `We've received your order #${order.orderNumber}!`,
    bodyContent,
  });

  if (!client) {
    console.log(`\n📬 [Resend Preview] Order Confirmation #${order.orderNumber} for ${to}: Total ₹${order.pricing?.total}`);
    return { success: true, preview: true };
  }

  try {
    const result = await client.emails.send({
      from: getFromEmail(),
      to: [to],
      subject: `Order Confirmed: #${order.orderNumber} — Yasha Naturals`,
      html,
    });

    if (result.error) {
      console.error(`\n❌ [Resend Error] Order confirmation failed: ${result.error.message}`);
      return { success: false, error: result.error };
    }

    console.log(`\n✅ [Resend Success] Order confirmation sent to ${to} (ID: ${result.data?.id})\n`);
    return { success: true, data: result.data };
  } catch (err) {
    console.error('❌ [Resend Error] Failed to send order confirmation email:', err);
    return { success: false, error: err };
  }
}

