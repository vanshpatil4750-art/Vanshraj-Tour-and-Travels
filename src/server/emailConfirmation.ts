import nodemailer from 'nodemailer';
import type { BookingRecord } from '../shared/types.ts';

export interface EmailNotificationResult {
  requested: boolean;
  sent: boolean;
  mode: 'gmail_sent' | 'not_configured' | 'failed';
  recipient: string;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendBookingConfirmationEmail(
  booking: BookingRecord
): Promise<EmailNotificationResult> {
  const recipient = (booking.email || '').trim().toLowerCase();
  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    return { requested: false, sent: false, mode: 'not_configured', recipient: '' };
  }

  const gmailUser = (process.env.GMAIL_USER || '').trim();
  const gmailPass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
  const fromName = (process.env.GMAIL_FROM_NAME || 'Vanshraj Tours & Travels').trim();

  if (!gmailUser || !gmailPass) {
    return { requested: true, sent: false, mode: 'not_configured', recipient };
  }

  const passengerRows = booking.passengers
    .map(
      (p) =>
        `<tr>
          <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(p.fullName)}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(p.age)} / ${escapeHtml(p.gender)}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-weight:700;">${escapeHtml(p.berthCode)}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;text-align:right;">&#8377;${escapeHtml(p.fare)}</td>
        </tr>`
    )
    .join('');

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #cbd5e1;border-radius:12px;overflow:hidden;color:#0f172a;">
      <div style="background:#071426;color:#ffffff;padding:20px 24px;border-bottom:3px solid #d4af37;">
        <h2 style="margin:0;font-size:20px;">${escapeHtml(fromName)}</h2>
        <p style="margin:4px 0 0;color:#f0d77b;font-size:13px;">Booking Confirmed &middot; PNR ${escapeHtml(booking.pnr)}</p>
      </div>
      <div style="padding:20px 24px;">
        <p style="margin:0 0 12px;font-size:14px;">
          <strong>${escapeHtml(booking.operatorName)}</strong> (${escapeHtml(booking.coachCode)} &middot; ${escapeHtml(booking.coachNumber)})
        </p>
        <p style="margin:0 0 12px;font-size:14px;">
          <strong>Route:</strong> ${escapeHtml(booking.fromCity)} &rarr; ${escapeHtml(booking.toCity)}<br/>
          <strong>Journey Date:</strong> ${escapeHtml(booking.journeyDate)}<br/>
          <strong>Boarding:</strong> ${escapeHtml(booking.boardingPoint)} (${escapeHtml(booking.boardingTime)})<br/>
          <strong>Dropping:</strong> ${escapeHtml(booking.droppingPoint)} (${escapeHtml(booking.droppingTime)})
        </p>
        <table style="width:100%;border-collapse:collapse;font-size:13px;margin:12px 0;">
          <thead>
            <tr style="background:#f1f5f9;text-align:left;">
              <th style="padding:6px 8px;">Passenger</th>
              <th style="padding:6px 8px;">Age / Gender</th>
              <th style="padding:6px 8px;">Seat</th>
              <th style="padding:6px 8px;text-align:right;">Fare</th>
            </tr>
          </thead>
          <tbody>${passengerRows}</tbody>
        </table>
        <p style="margin:14px 0 0;font-size:16px;font-weight:700;text-align:right;">
          Total Fare: &#8377;${escapeHtml(booking.totalFare)}
        </p>
      </div>
    </div>
  `;

  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: gmailUser, pass: gmailPass },
    });
    await transporter.sendMail({
      from: `"${fromName.replace(/["\r\n]/g, '')}" <${gmailUser}>`,
      to: recipient,
      subject: `Ticket Confirmed — PNR ${booking.pnr} | ${booking.fromCity} to ${booking.toCity}`,
      html,
    });
    return { requested: true, sent: true, mode: 'gmail_sent', recipient };
  } catch (err) {
    console.warn(
      '[email] Booking confirmation send failed:',
      err instanceof Error ? err.message.slice(0, 180) : String(err)
    );
    return { requested: true, sent: false, mode: 'failed', recipient };
  }
}
