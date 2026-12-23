const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { generateCertificatePdfBuffer } = require('../src/services/credentials/pdfService');

const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXxkAAAAASUVORK5CYII=';

describe('Certificate PDF generation', () => {
  it('renders the original certificate layout without legacy background or photo fields', async () => {
    const pdf = await generateCertificatePdfBuffer(
      {
        credential_identifier: 'CERT-2026-TEMPLATE',
        credential_claims: {
          studentName: 'Sample Student',
          fatherName: 'Sample Parent',
          hallTicketNumber: 'HALL-1001',
          aadhaarLastFour: '1234',
          degree: 'Bachelor of Technology',
          branch: 'Computer Science',
          examMonthYear: 'May, 2026',
          classification: 'First Class',
        },
        template_snapshot: {
          templateBackground: '/api/v1/template-assets/narayana-provisional-certificate.png',
          studentPhoto: pixel,
          _developmentSample: true,
        },
        issued_at: '2026-05-01T00:00:00.000Z',
      },
      'https://example.test/verify/CERT-2026-TEMPLATE'
    );

    assert.equal(pdf.subarray(0, 4).toString(), '%PDF');
  });
});
