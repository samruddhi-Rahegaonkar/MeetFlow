//sends meeting invitation emails to participants using Nodemailer and SMTP credentials.
import nodemailer from 'nodemailer';

export async function sendMeetingInvite({ to, title, startsAt, code }) {
  if (!process.env.SMTP_HOST) {
    throw new Error('SMTP is not configured');
  }

  const port = Number(process.env.SMTP_PORT || 587);

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });

  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to,
    subject: `Meeting invitation: ${title}`,
    text: [
      `You have been invited to ${title}.`,
      `Scheduled time: ${new Date(startsAt).toLocaleString()}`,
      `Meeting code: ${code}`,
      `Open MeetFlow: ${process.env.APP_URL}`
    ].join('\n\n')
  });
}