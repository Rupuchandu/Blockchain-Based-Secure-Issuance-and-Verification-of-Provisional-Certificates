const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');

async function generateCertificatePdfBuffer(credential, verificationUrl) {
  const claims = credential.credential_claims || {};
  const templateSnap = credential.template_snapshot || {};

  const qrDataUrl = await QRCode.toDataURL(
    JSON.stringify({
      type: 'CERTVERIFY_CREDENTIAL',
      credentialIdentifier: credential.credential_identifier,
      verificationUrl,
    }),
    { width: 180, margin: 1 }
  );
  const qrBuffer = Buffer.from(qrDataUrl.split(',')[1], 'base64');

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 45 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Outer institutional border
    doc.rect(24, 24, doc.page.width - 48, doc.page.height - 48).lineWidth(2).strokeColor('#1E40AF').stroke();
    doc.rect(30, 30, doc.page.width - 60, doc.page.height - 60).lineWidth(0.75).strokeColor('#93C5FD').stroke();

    // Header band
    doc.rect(30, 30, doc.page.width - 60, 92).fill('#1E40AF');

    doc.fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(20)
      .text(claims.institutionName || credential.institution_name || 'Educational Institution', 48, 48, {
        width: doc.page.width - 96,
        align: 'center',
      });

    doc.font('Helvetica')
      .fontSize(10)
      .fillColor('#DBEAFE')
      .text(templateSnap.institutionAddress || credential.institution_address || '', 48, 76, {
        width: doc.page.width - 96,
        align: 'center',
      });

    doc.font('Helvetica-Bold')
      .fontSize(11)
      .fillColor('#FFFFFF')
      .text('HYPERLEDGER INDY / BCOVRIN VERIFIABLE PROVISIONAL CERTIFICATE', 48, 98, {
        width: doc.page.width - 96,
        align: 'center',
      });

    // Title
    doc.fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(22)
      .text(templateSnap.certificateTitle || 'PROVISIONAL CERTIFICATE', 48, 148, {
        align: 'center',
      });

    doc.font('Helvetica')
      .fontSize(10)
      .fillColor('#64748B')
      .text(`Certificate Identifier: ${credential.credential_identifier}`, 48, 178, {
        align: 'center',
      });

    // Body text
    doc.font('Helvetica')
      .fontSize(11.5)
      .fillColor('#0F172A')
      .text(
        templateSnap.description ||
          'This is to certify that the undermentioned candidate has satisfied all academic requirements prescribed for the award of the degree pending official convocation.',
        54,
        210,
        { width: doc.page.width - 108, align: 'justify', lineGap: 4 }
      );

    // Structured academic metadata box
    const boxTop = 270;
    doc.roundedRect(50, boxTop, doc.page.width - 100, 235, 8).fillAndStroke('#F8FAFC', '#CBD5E1');

    const rows = [
      ['Student Name', claims.studentName || credential.holder_name || '-'],
      ['Roll Number', claims.rollNumber || '-'],
      ['Registration Number', claims.registrationNumber || '-'],
      ['Degree', claims.degree || '-'],
      ['Branch / Specialization', claims.branch || '-'],
      ['Academic Year', claims.academicYear || '-'],
      ['Graduation Year', String(claims.graduationYear || '-')],
      ['CGPA', String(claims.cgpa || '-')],
      ['Issuance Date (UTC)', credential.issued_at ? new Date(credential.issued_at).toISOString().slice(0, 10) : '-'],
      ['Valid Until (UTC)', credential.expires_at ? new Date(credential.expires_at).toISOString().slice(0, 10) : 'No Expiration'],
    ];

    let y = boxTop + 16;
    rows.forEach(([label, value]) => {
      doc.font('Helvetica-Bold').fontSize(10).fillColor('#475569').text(label, 68, y, { width: 170 });
      doc.font('Helvetica').fontSize(10.5).fillColor('#0F172A').text(String(value), 245, y, { width: 280 });
      y += 21;
    });

    // QR Code & Signature block
    const footerTop = 535;
    doc.image(qrBuffer, 54, footerTop, { width: 110 });
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#1E40AF').text('Scan to Verify Credential', 54, footerTop + 115, {
      width: 110,
      align: 'center',
    });

    // Cryptographic metadata summary
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#0F172A').text('Blockchain & Cryptographic References', 185, footerTop);
    doc.font('Helvetica').fontSize(8).fillColor('#475569')
      .text(`Issuer DID: ${credential.issuer_did}`, 185, footerTop + 16, { width: 220 })
      .text(`Schema Ref: ${credential.schema_reference}`, 185, footerTop + 40, { width: 220 })
      .text(`SHA-256 Digest: ${credential.credential_hash}`, 185, footerTop + 64, { width: 220 });

    // Institutional signature representation
    doc.moveTo(415, footerTop + 72).lineTo(538, footerTop + 72).lineWidth(1).strokeColor('#0F172A').stroke();
    doc.font('Helvetica-Bold')
      .fontSize(10)
      .fillColor('#0F172A')
      .text(claims.issuerName || credential.issuer_name || 'Authorized Signatory', 405, footerTop + 78, {
        width: 145,
        align: 'center',
      });
    doc.font('Helvetica')
      .fontSize(8.5)
      .fillColor('#64748B')
      .text(claims.issuerDesignation || templateSnap.issuerDesignation || 'Controller of Examinations', 405, footerTop + 92, {
        width: 145,
        align: 'center',
      });

    // Disclaimer footer
    doc.font('Helvetica')
      .fontSize(7.5)
      .fillColor('#64748B')
      .text(
        'Notice: This PDF is a human-readable representation of an issued digital Verifiable Credential. Official verification requires validating the digital credential proof via the CertVerify portal or QR deep link.',
        45,
        doc.page.height - 62,
        { width: doc.page.width - 90, align: 'center' }
      );

    doc.end();
  });
}

module.exports = {
  generateCertificatePdfBuffer,
};
