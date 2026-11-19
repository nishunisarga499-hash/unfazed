const PDFDocument = require('pdfkit');

/**
 * Formats an invoice number from a payment ID and date.
 * Example: INV-2026-081A4F
 */
const formatInvoiceNumber = (payment) => {
  if (payment.invoiceNumber) return payment.invoiceNumber;
  const year = new Date().getFullYear();
  const suffix = (payment._id || Date.now()).toString().slice(-6).toUpperCase();
  return `INV-${year}-${suffix}`;
};

/**
 * Generates a clean, professional PDF invoice and pipes it into a writable stream (like an Express res).
 *
 * @param {Object} payment - Populated Payment model instance
 * @param {Object} therapist - Therapist record
 * @param {Object} client - Client record
 * @param {WritableStream} outStream - Stream to pipe PDF chunks into (e.g. Express res)
 */
const generateInvoicePDF = (payment, therapist, client, outStream) => {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 45, size: 'A4' });

      doc.on('error', reject);
      outStream.on('finish', resolve);
      outStream.on('error', reject);

      doc.pipe(outStream);

      const invoiceNum = formatInvoiceNumber(payment);
      const invoiceDate = payment.invoiceGeneratedAt || payment.createdAt || new Date();
      const dateStr = new Date(invoiceDate).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });

      // ── Header & Brand ───────────────────────────────────────────────────
      doc
        .fontSize(22)
        .font('Helvetica-Bold')
        .fillColor('#4338CA') // Primary indigo
        .text('UNFAZED', 45, 45);

      doc
        .fontSize(9)
        .font('Helvetica')
        .fillColor('#6B7280')
        .text('Therapist Practice Management SaaS • unfazed.in', 45, 70);

      doc
        .fontSize(16)
        .font('Helvetica-Bold')
        .fillColor('#111827')
        .text('TAX INVOICE / RECEIPT', 350, 45, { align: 'right' });

      doc
        .fontSize(9)
        .font('Helvetica')
        .fillColor('#4B5563')
        .text(`Invoice No: ${invoiceNum}`, 350, 68, { align: 'right' })
        .text(`Date: ${dateStr}`, 350, 82, { align: 'right' })
        .text(`Status: PAID (Verified)`, 350, 96, { align: 'right' });

      doc.moveTo(45, 120).lineTo(550, 120).strokeColor('#E5E7EB').stroke();

      // ── Therapist (Provider) & Client (Billed To) ───────────────────────
      const colTop = 135;

      // Provider Column (Left)
      doc
        .fontSize(10)
        .font('Helvetica-Bold')
        .fillColor('#111827')
        .text('PRACTICE / PROVIDER:', 45, colTop);

      doc
        .fontSize(11)
        .font('Helvetica-Bold')
        .fillColor('#4338CA')
        .text(therapist?.name || 'Licensed Clinical Therapist', 45, colTop + 16);

      doc
        .fontSize(9)
        .font('Helvetica')
        .fillColor('#4B5563')
        .text(therapist?.city ? `Clinic: ${therapist.city}, India` : 'India', 45, colTop + 32)
        .text(`Practice URL: unfazed.in/${therapist?.slug || ''}`, 45, colTop + 46)
        .text(`Email: ${therapist?.email || 'support@unfazed.in'}`, 45, colTop + 60);

      // Client Column (Right)
      doc
        .fontSize(10)
        .font('Helvetica-Bold')
        .fillColor('#111827')
        .text('BILLED TO (CLIENT):', 320, colTop);

      doc
        .fontSize(11)
        .font('Helvetica-Bold')
        .fillColor('#111827')
        .text(client?.name || payment.metadata?.clientName || 'Client', 320, colTop + 16);

      doc
        .fontSize(9)
        .font('Helvetica')
        .fillColor('#4B5563')
        .text(`Email: ${client?.email || payment.metadata?.clientEmail || 'N/A'}`, 320, colTop + 32)
        .text(`Phone: ${client?.phone || payment.metadata?.clientPhone || 'N/A'}`, 320, colTop + 46);

      doc.moveTo(45, 230).lineTo(550, 230).strokeColor('#E5E7EB').stroke();

      // ── Line Items Table Header ──────────────────────────────────────────
      const tableTop = 245;

      doc
        .rect(45, tableTop, 505, 24)
        .fillColor('#F3F4F6')
        .fill();

      doc
        .fontSize(9)
        .font('Helvetica-Bold')
        .fillColor('#374151')
        .text('ITEM & DESCRIPTION', 55, tableTop + 7)
        .text('QTY', 360, tableTop + 7, { width: 40, align: 'center' })
        .text('RATE (INR)', 410, tableTop + 7, { width: 60, align: 'right' })
        .text('AMOUNT (INR)', 480, tableTop + 7, { width: 60, align: 'right' });

      // ── Item Row ─────────────────────────────────────────────────────────
      let itemDescription = 'Therapy Consultation Session';
      if (payment.paymentType === 'package_purchase') {
        itemDescription = payment.metadata?.packageName || 'Session Package (Multi-Session Bundle)';
      } else if (payment.paymentType === 'package_redemption') {
        itemDescription = `Package Session Credit Redemption (${payment.metadata?.serviceName || 'Consultation'})`;
      } else if (payment.metadata?.serviceName) {
        itemDescription = `${payment.metadata.serviceName} (${payment.metadata.duration || 50} mins)`;
      }

      const rowTop = tableTop + 32;

      doc
        .fontSize(9)
        .font('Helvetica-Bold')
        .fillColor('#111827')
        .text(itemDescription, 55, rowTop);

      doc
        .fontSize(8)
        .font('Helvetica')
        .fillColor('#6B7280')
        .text(
          payment.metadata?.sessionDate
            ? `Scheduled: ${new Date(payment.metadata.sessionDate).toLocaleString('en-IN')}`
            : `Reference ID: ${payment._id}`,
          55,
          rowTop + 14
        );

      doc
        .fontSize(9)
        .font('Helvetica')
        .fillColor('#111827')
        .text('1', 360, rowTop, { width: 40, align: 'center' })
        .text(`Rs. ${payment.amount}`, 410, rowTop, { width: 60, align: 'right' })
        .text(`Rs. ${payment.amount}`, 480, rowTop, { width: 60, align: 'right' });

      doc.moveTo(45, rowTop + 36).lineTo(550, rowTop + 36).strokeColor('#E5E7EB').stroke();

      // ── Totals & Summary ─────────────────────────────────────────────────
      const summaryTop = rowTop + 50;

      doc
        .fontSize(9)
        .font('Helvetica')
        .fillColor('#4B5563')
        .text('Subtotal:', 380, summaryTop, { width: 80, align: 'right' })
        .text(`Rs. ${payment.amount}`, 470, summaryTop, { width: 70, align: 'right' });

      doc
        .text('GST / Taxes (0%):', 380, summaryTop + 16, { width: 80, align: 'right' })
        .text('Rs. 0', 470, summaryTop + 16, { width: 70, align: 'right' });

      doc
        .fontSize(11)
        .font('Helvetica-Bold')
        .fillColor('#111827')
        .text('Total Paid:', 380, summaryTop + 36, { width: 80, align: 'right' })
        .fillColor('#4338CA')
        .text(`Rs. ${payment.amount}`, 470, summaryTop + 36, { width: 70, align: 'right' });

      // ── Payment Details Box ──────────────────────────────────────────────
      const payBoxTop = summaryTop + 80;

      doc
        .rect(45, payBoxTop, 505, 55)
        .strokeColor('#E5E7EB')
        .stroke();

      doc
        .fontSize(8)
        .font('Helvetica-Bold')
        .fillColor('#374151')
        .text('TRANSACTION VERIFICATION', 55, payBoxTop + 10);

      doc
        .fontSize(8)
        .font('Helvetica')
        .fillColor('#4B5563')
        .text(`Payment Gateway: Razorpay (Test Mode)`, 55, payBoxTop + 24)
        .text(`Razorpay Payment ID: ${payment.razorpayPaymentId || 'N/A (Package Credit)'}`, 55, payBoxTop + 36)
        .text(`Payment Mode: ${payment.method?.toUpperCase() || 'ONLINE'}`, 320, payBoxTop + 24)
        .text(
          `Captured At: ${payment.paidAt ? new Date(payment.paidAt).toISOString() : new Date().toISOString()}`,
          320,
          payBoxTop + 36
        );

      // ── Footer ───────────────────────────────────────────────────────────
      doc
        .fontSize(8)
        .font('Helvetica')
        .fillColor('#9CA3AF')
        .text(
          'Thank you for your payment. This is a computer-generated tax invoice issued via Unfazed Platform.',
          45,
          720,
          { align: 'center', width: 505 }
        )
        .text(
          'In case of questions regarding clinical services or rescheduling, contact your therapist directly.',
          45,
          732,
          { align: 'center', width: 505 }
        );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
};

module.exports = {
  generateInvoicePDF,
  formatInvoiceNumber,
};
