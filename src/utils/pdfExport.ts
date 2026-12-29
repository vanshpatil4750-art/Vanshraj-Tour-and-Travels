import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { BookingRecord, CoachRecord, ManifestPassenger } from '../shared/types';
import { formatINR, formatReadableDate, safeCsvCell } from './formatters';

export function downloadETicketPdf(booking: BookingRecord) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });

  // Navy + Gold branded header
  doc.setFillColor(11, 25, 44);
  doc.rect(0, 0, 595, 96, 'F');
  doc.setFillColor(212, 175, 55);
  doc.rect(0, 94, 595, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('VANSHRAJ TOURS & TRAVELS', 40, 44);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(226, 232, 240);
  doc.text('Travel Beyond Expectations  |  2+1 Luxury AC Sleeper Fleet (70 Coaches)', 40, 64);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(212, 175, 55);
  doc.text(`PNR: ${booking.pnr}`, 420, 44);
  doc.setTextColor(134, 239, 172);
  doc.text(`STATUS: ${booking.status.toUpperCase()}`, 420, 64);

  // Journey Details Box
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`${booking.fromCity}  to  ${booking.toCity}`, 40, 134);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Date: ${formatReadableDate(booking.journeyDate)}   |   Duration: ${booking.duration}`, 40, 152);
  doc.text(`Coach: ${booking.coachCode} — ${booking.operatorName} (${booking.coachNumber})`, 40, 168);
  doc.text(`Coach Type: ${booking.busType}`, 40, 184);

  // Boarding / Dropping Summary
  autoTable(doc, {
    startY: 204,
    theme: 'grid',
    headStyles: { fillColor: [216, 43, 57], textColor: [255, 255, 255], fontSize: 10 },
    bodyStyles: { fontSize: 9.5, textColor: [15, 23, 42] },
    head: [['Boarding Point', 'Boarding Time', 'Dropping Point', 'Dropping Time']],
    body: [[booking.boardingPoint, booking.boardingTime, booking.droppingPoint, booking.droppingTime]],
  });

  const afterPointsY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 260;

  // Passengers table
  autoTable(doc, {
    startY: afterPointsY + 20,
    theme: 'striped',
    headStyles: { fillColor: [11, 25, 44], textColor: [255, 255, 255], fontSize: 10 },
    bodyStyles: { fontSize: 9.5, textColor: [15, 23, 42] },
    head: [['#', 'Passenger Name', 'Age', 'Gender', 'Berth', 'Fare']],
    body: booking.passengers.map((p, idx) => [
      String(idx + 1),
      p.fullName,
      String(p.age),
      p.gender,
      p.berthCode,
      formatINR(p.fare),
    ]),
  });

  const afterPaxY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 360;

  // Total & Contact
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(40, afterPaxY + 18, 515, 64, 6, 6, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(40, afterPaxY + 18, 515, 64, 6, 6, 'S');

  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'normal');
  doc.text(`Mobile: ${booking.countryCode} ${booking.mobile}`, 56, afterPaxY + 42);
  doc.text(`Email: ${booking.email}`, 56, afterPaxY + 60);
  doc.text(`State: ${booking.stateOfResidence}`, 260, afterPaxY + 60);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(11, 25, 44);
  doc.text(`Total Fare: ${formatINR(booking.totalFare)}`, 400, afterPaxY + 52);

  // Terms Footer
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Please carry a valid government photo ID (Aadhaar/PAN/Passport/DL) and report 20 minutes before departure.',
    40,
    afterPaxY + 114
  );
  doc.text(
    'Luggage allowance: 15 kg per passenger in under-chassis bay. Smoking and alcohol are strictly prohibited.',
    40,
    afterPaxY + 128
  );

  doc.save(`Vanshraj-ETicket-${booking.pnr}.pdf`);
}

export function downloadManifestPdf(
  coach: CoachRecord,
  passengers: ManifestPassenger[],
  journeyDate: string
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const lower = passengers.filter((p) => p.deck === 'lower');
  const upper = passengers.filter((p) => p.deck === 'upper');
  const presentCount = passengers.filter((p) => p.attendance === 'present').length;
  const absentCount = passengers.filter((p) => p.attendance === 'absent').length;

  doc.setFillColor(11, 25, 44);
  doc.rect(0, 0, 595, 84, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(`${coach.coachCode} — ${coach.operatorName}`, 36, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(226, 232, 240);
  doc.text(
    `Coach No: ${coach.coachNumber}  |  Route: ${coach.fromCity} → ${coach.toCity}  |  Date: ${journeyDate}`,
    36,
    56
  );
  doc.text(
    `Total Booked: ${passengers.length}/36   |   Available: ${36 - passengers.length}   |   Present: ${presentCount}   |   Absent: ${absentCount}`,
    36,
    72
  );

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`Lower Deck Passengers (${lower.length})`, 36, 110);

  autoTable(doc, {
    startY: 118,
    theme: 'grid',
    headStyles: { fillColor: [11, 25, 44], fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    head: [['Berth', 'Passenger Name', 'Age', 'Source', 'Attendance']],
    body:
      lower.length > 0
        ? lower.map((p) => [p.berthCode, p.passengerName, String(p.age), p.source, p.attendance.toUpperCase()])
        : [['—', 'No lower deck passengers', '—', '—', '—']],
  });

  const afterLower = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 220;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`Upper Deck Passengers (${upper.length})`, 36, afterLower + 26);

  autoTable(doc, {
    startY: afterLower + 34,
    theme: 'grid',
    headStyles: { fillColor: [216, 43, 57], fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    head: [['Berth', 'Passenger Name', 'Age', 'Source', 'Attendance']],
    body:
      upper.length > 0
        ? upper.map((p) => [p.berthCode, p.passengerName, String(p.age), p.source, p.attendance.toUpperCase()])
        : [['—', 'No upper deck passengers', '—', '—', '—']],
  });

  doc.save(`Manifest-Coach-${coach.id}-${coach.operatorName.replace(/\s+/g, '-')}.pdf`);
}

export function downloadManifestCsv(
  coach: CoachRecord,
  passengers: ManifestPassenger[],
  journeyDate: string
) {
  const headers = ['Coach ID', 'Coach Name', 'Route', 'Journey Date', 'Deck', 'Berth', 'Passenger Name', 'Age', 'Gender', 'PNR', 'Source', 'Attendance'];
  const rows = passengers.map((p) => [
    safeCsvCell(coach.id),
    safeCsvCell(coach.operatorName),
    safeCsvCell(`${coach.fromCity} -> ${coach.toCity}`),
    safeCsvCell(journeyDate),
    safeCsvCell(p.deck.toUpperCase()),
    safeCsvCell(p.berthCode),
    safeCsvCell(p.passengerName),
    safeCsvCell(p.age),
    safeCsvCell(p.gender),
    safeCsvCell(p.pnr || ''),
    safeCsvCell(p.source),
    safeCsvCell(p.attendance.toUpperCase()),
  ]);

  const csvContent = [headers.map(safeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Vanshraj-Manifest-Coach-${coach.id}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
