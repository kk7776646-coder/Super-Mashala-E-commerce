import React, { useState, useRef } from 'react';
import { X, Download, FileText } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

export const OrderInvoiceModal = ({ order, onClose }) => {
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const invoiceRef = useRef(null);

  if (!order) return null;

  const invoiceNumber = `INV-${order.id}`;
  const invoiceDate = new Date(order.createdAt).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  // Download Invoice PDF scaled cleanly to A4
  const handleDownloadPdf = async () => {
    if (!invoiceRef.current) return;
    setIsGeneratingPdf(true);

    try {
      const element = invoiceRef.current;
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#FFFFFF',
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      let drawWidth = pageWidth;
      let drawHeight = (canvas.height * drawWidth) / canvas.width;
      let offsetX = 0;

      if (drawHeight > pageHeight) {
        const fitScale = pageHeight / drawHeight;
        drawHeight = pageHeight;
        drawWidth = drawWidth * fitScale;
        offsetX = (pageWidth - drawWidth) / 2;
      }

      pdf.addImage(imgData, 'JPEG', offsetX, 0, drawWidth, drawHeight);
      pdf.save(`SuperMashala_Invoice_${order.id}.pdf`);
    } catch (err) {
      console.error('PDF generation error:', err);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-xs">
      <div className="relative bg-white text-gray-900 w-full max-w-3xl max-h-[92dvh] rounded-2xl shadow-modal border border-gray-300 flex flex-col overflow-hidden animate-fadeIn">
        {/* Pinned Top Toolbar (Always visible at 100% zoom & mobile) */}
        <div className="flex-shrink-0 bg-brand-surface border-b border-brand-border/80 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-brand-secondary uppercase tracking-wider flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-brand-primary" />
            <span>Wholesale Invoice</span>
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isGeneratingPdf}
              className="px-3.5 py-1.5 bg-brand-primary text-white text-xs font-bold rounded-lg flex items-center gap-1.5 hover:bg-brand-primary-light transition-all shadow-xs cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isGeneratingPdf ? 'Downloading...' : 'Download Invoice'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Scrollable Invoice Document Wrapper */}
        <div className="flex-1 overflow-y-auto bg-white">
          <div
            id="invoice-document"
            ref={invoiceRef}
            className="p-5 sm:p-7 space-y-4 bg-white"
          >
            {/* Header Bar */}
            <div className="flex flex-col sm:flex-row justify-between items-start gap-3 pb-4 border-b-2 border-brand-primary">
              {/* Left: Brand Identity */}
              <div className="space-y-1">
                <BrandLogo variant="invoice" size="lg" />
                <p className="text-xs text-gray-600 pt-1 font-medium leading-snug">
                  Wholesale Spices &amp; Dry Fruits Distribution<br />
                  Ulhasnagar-05, Thane, Mumbai, Maharashtra, Pin Code 421005<br />
                  Wholesale Helpline: <strong>+91 9527898176</strong>
                </p>
              </div>

              {/* Right: Invoice Metadata */}
              <div className="text-left sm:text-right space-y-0.5">
                <span className="inline-block px-3 py-1 bg-brand-cream text-brand-primary border border-brand-border font-sans text-xs font-bold uppercase tracking-wider rounded mb-1">
                  WHOLESALE TAX INVOICE
                </span>

                <p className="font-mono text-xs font-bold text-gray-900">
                  Invoice No: <strong>{invoiceNumber}</strong>
                </p>
                <p className="font-mono text-xs text-gray-600">
                  Order ID: #{order.id}
                </p>
                <p className="text-xs text-gray-600">
                  Date: {invoiceDate}
                </p>
                <p className="text-xs font-bold text-brand-primary">
                  Status: {order.status}
                </p>
              </div>
            </div>

            {/* Billed To / Shopkeeper Destination */}
            <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[10px] uppercase font-bold text-gray-400 block mb-0.5">
                  Billed To (Retail Store):
                </span>
                <p className="font-sans font-bold text-gray-900 text-sm">
                  {order.shopName || order.customerName}
                </p>
                <p className="text-gray-700">Proprietor: {order.customerName}</p>
                <p className="text-gray-700">Phone: {order.contactNumber || '9527898176'}</p>
              </div>

              <div>
                <span className="text-[10px] uppercase font-bold text-gray-400 block mb-0.5">
                  Delivery Destination:
                </span>
                <p className="text-gray-800 leading-snug font-medium">
                  {order.deliveryAddress || 'Ulhasnagar-05, Thane, Mumbai, Maharashtra, Pin Code 421005'}
                </p>
                <p className="text-gray-600 text-[11px] mt-1">
                  Supply: Direct Owner Local Delivery
                </p>
              </div>
            </div>

            {/* Itemized Products Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-gray-200 rounded-lg overflow-hidden">
                <thead className="bg-brand-primary text-white text-[11px] uppercase tracking-wider font-bold">
                  <tr>
                    <th className="py-2 px-3">Item Description</th>
                    <th className="py-2 px-3 text-center">Packaging / Pieces</th>
                    <th className="py-2 px-3 text-center">Packets</th>
                    <th className="py-2 px-3 text-right">Packet Rate</th>
                    <th className="py-2 px-3 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-xs">
                  {order.items.map((item, idx) => (
                    <tr key={idx} className="hover:bg-gray-50/60">
                      <td className="py-2 px-3 font-semibold text-gray-900">
                        {item.name}
                      </td>
                      <td className="py-2 px-3 text-center font-medium text-gray-700">
                        {item.piecesPerPacket ? `${item.piecesPerPacket} Pieces/Pkt` : (item.packetWeight || 'Standard Packet')}
                      </td>
                      <td className="py-2 px-3 text-center font-mono font-bold text-gray-900">
                        {item.quantity} {item.quantity === 1 ? 'Packet' : 'Packets'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-gray-700">
                        ₹{Number(item.price || 0).toFixed(2)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-gray-900">
                        ₹{Number(item.itemTotal || (item.price * item.quantity) || 0).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals & Payment Breakdown */}
            <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pt-1">
              <div className="text-xs space-y-1 text-gray-600 max-w-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-gray-800">
                    Payment Method: {(order.paymentMethod || 'COD').toUpperCase() === 'COD' || (order.paymentMethod || '').toLowerCase() === 'cash on delivery' ? 'Cash on Delivery (COD)' : order.paymentMethod}
                  </span>
                  {(order.paymentStatus || '').toUpperCase() === 'PAID' || (order.paymentStatus || '').toUpperCase() === 'COMPLETED' ? (
                    <span className="bg-emerald-100 text-emerald-800 font-black text-[9px] px-1.5 py-0.5 rounded uppercase">
                      Paid
                    </span>
                  ) : (
                    <span className="bg-amber-100 text-amber-800 font-bold text-[9px] px-1.5 py-0.5 rounded uppercase">
                      Pay on Delivery
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-gray-500 leading-snug pt-0.5">
                  Terms: Fixed wholesale pricing. Strictly no Udhaar or outstanding credit. Cash on Delivery (COD) only.
                </p>
              </div>

              <div className="w-full sm:w-64 space-y-1 text-xs text-right">
                <div className="flex justify-between text-gray-600">
                  <span>Subtotal:</span>
                  <span className="font-mono font-semibold">₹{Number(order.subtotal ?? order.totalAmount ?? 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Local Store Delivery:</span>
                  <span className="font-mono font-semibold">
                    {Number(order.deliveryFee || 0) === 0 ? <strong className="text-green-700">FREE</strong> : `₹${Number(order.deliveryFee).toFixed(2)}`}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold text-brand-primary border-t-2 border-gray-300 pt-1.5">
                  <span>Final Payable Amount:</span>
                  <span className="font-sans text-lg font-black font-mono">
                    ₹{Number(order.totalAmount || 0).toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            {/* Signatures */}
            <div className="pt-5 border-t border-gray-200 flex justify-between items-end text-xs text-gray-600">
              <div>
                <p className="font-semibold text-gray-800">Shopkeeper Receiver Signature</p>
                <div className="w-36 border-b border-gray-400 mt-5" />
              </div>
              <div className="text-right">
                <p className="font-bold text-gray-900">For SUPER MASHALA &amp; DRY FRUITS</p>
                <p className="text-[11px] text-gray-500">Authorized Signatory / Depot</p>
                <div className="w-44 border-b border-gray-400 mt-5 ml-auto" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
