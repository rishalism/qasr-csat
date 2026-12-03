import "server-only";
import QRCode from "qrcode";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { feedbackUrl } from "@/lib/utils";
import { PLACEMENT_LABEL, type Placement } from "@/lib/types";

const INK = "#0f1b33";

export function qrSvg(token: string, opts: { margin?: number } = {}) {
  return QRCode.toString(feedbackUrl(token), {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: opts.margin ?? 1,
    color: { dark: INK, light: "#ffffff" },
  });
}

export function qrPng(token: string, width = 1024) {
  return QRCode.toBuffer(feedbackUrl(token), {
    type: "png",
    errorCorrectionLevel: "M",
    margin: 2,
    width,
    color: { dark: INK, light: "#ffffff" },
  });
}

const PLACEMENT_CTA: Record<Placement, string> = {
  table: "Enjoying your dessert?",
  counter: "How was your treat?",
  takeaway: "How did it taste at home?",
  delivery: "How was your delivery?",
  other: "How was your treat?",
};

/** A6 printable card: brand band, headline, QR, outlet + placement. */
export async function qrPrintCard(input: { token: string; outletName: string; placement: Placement; label: string | null }) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${input.outletName} feedback QR`);
  pdf.setCreator("Qasr Laban Feedback");
  const page = pdf.addPage([298, 420]); // A6 in points
  const { width, height } = page.getSize();
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const blue = rgb(0, 10 / 255, 222 / 255); // logo blue #000ADE
  const ink = rgb(15 / 255, 27 / 255, 51 / 255);
  const muted = rgb(93 / 255, 106 / 255, 133 / 255);

  // Brand band
  page.drawRectangle({ x: 0, y: height - 74, width, height: 74, color: blue });
  page.drawText("Qasr Laban", { x: 24, y: height - 46, size: 20, font: bold, color: rgb(1, 1, 1) });
  const outletShort = input.outletName.replace(/^Qasa?r Laban\s*/i, "");
  page.drawText(outletShort, { x: 24, y: height - 63, size: 10.5, font: regular, color: rgb(0.85, 0.9, 1) });

  // Headline
  const headline = PLACEMENT_CTA[input.placement];
  const hw = bold.widthOfTextAtSize(headline, 17);
  page.drawText(headline, { x: (width - hw) / 2, y: height - 112, size: 17, font: bold, color: ink });
  const sub = "Scan and rate us in 20 seconds";
  const sw = regular.widthOfTextAtSize(sub, 10.5);
  page.drawText(sub, { x: (width - sw) / 2, y: height - 130, size: 10.5, font: regular, color: muted });

  // QR
  const png = await pdf.embedPng(await qrPng(input.token, 900));
  const size = 178;
  const qx = (width - size) / 2;
  const qy = 88;
  page.drawRectangle({ x: qx - 10, y: qy - 10, width: size + 20, height: size + 20, borderColor: blue, borderWidth: 2, color: rgb(1, 1, 1) });
  page.drawImage(png, { x: qx, y: qy, width: size, height: size });

  // Footer
  const place = input.label || PLACEMENT_LABEL[input.placement];
  const pw = bold.widthOfTextAtSize(place, 10);
  page.drawText(place, { x: (width - pw) / 2, y: 56, size: 10, font: bold, color: ink });
  const url = `/r/${input.token}`;
  const uw = regular.widthOfTextAtSize(url, 8.5);
  page.drawText(url, { x: (width - uw) / 2, y: 40, size: 8.5, font: regular, color: muted });
  const honest = "Every honest review helps, good or bad.";
  const ow = regular.widthOfTextAtSize(honest, 8.5);
  page.drawText(honest, { x: (width - ow) / 2, y: 22, size: 8.5, font: regular, color: muted });

  return pdf.save();
}
