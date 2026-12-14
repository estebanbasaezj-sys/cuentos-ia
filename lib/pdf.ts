import { jsPDF, GState } from 'jspdf';
import fs from 'fs/promises';
import path from 'path';
import type { Story, Page } from '@/types';

async function loadImage(url: string): Promise<{ data: Uint8Array; format: string } | null> {
  try {
    let data: Buffer;
    if (url.startsWith('/')) {
      data = await fs.readFile(path.join(process.cwd(), 'public', url)); // desarrollo local
    } else {
      const response = await fetch(url);
      if (!response.ok) return null;
      data = Buffer.from(await response.arrayBuffer());
    }
    const isJpeg = data[0] === 0xff && data[1] === 0xd8;
    const isWebp = data.toString('latin1', 8, 12) === 'WEBP';
    return { data: new Uint8Array(data), format: isJpeg ? 'JPEG' : isWebp ? 'WEBP' : 'PNG' };
  } catch {
    return null;
  }
}

function addWatermark(doc: jsPDF) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.saveGraphicsState();
  doc.setGState(new GState({ opacity: 0.08 }));
  doc.setFontSize(48);
  doc.setTextColor(120, 80, 160);
  doc.text('Sofia - Versión gratuita', pageWidth / 2, pageHeight / 2, {
    align: 'center',
    angle: 45,
  });
  doc.restoreGraphicsState();
}

export async function generateStoryPDF(
  story: Story,
  pages: Page[],
  options?: { watermark?: boolean }
): Promise<Buffer> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const showWatermark = options?.watermark ?? false;

  // Cover page
  doc.setFillColor(255, 248, 240);
  doc.rect(0, 0, 210, 297, 'F');

  doc.setFontSize(32);
  doc.setTextColor(80, 60, 120);
  doc.text(story.title || 'Mi Cuento', 105, 100, { align: 'center', maxWidth: 170 });

  doc.setFontSize(18);
  doc.setTextColor(120, 100, 160);
  doc.text(`Un cuento para ${story.child_name}`, 105, 140, { align: 'center' });

  const traits = story.traits ? JSON.parse(story.traits) : {};
  doc.setFontSize(13);
  if (traits.authorName) doc.text(`Por ${traits.authorName}`, 105, 152, { align: 'center', maxWidth: 170 });
  if (traits.dedication) doc.text(`«${traits.dedication}»`, 105, 170, { align: 'center', maxWidth: 150 });

  doc.setFontSize(12);
  doc.setTextColor(160, 140, 180);
  doc.text('Creado con Sofia', 105, 270, { align: 'center' });

  if (showWatermark) {
    addWatermark(doc);
  }

  // Story pages
  for (const page of pages) {
    doc.addPage();
    doc.setFillColor(255, 252, 248);
    doc.rect(0, 0, 210, 297, 'F');

    // Fetch image from URL and embed in PDF
    if (page.image_url) {
      try {
        const image = await loadImage(page.image_url);
        if (image) {
          // Los cuentos antiguos tienen ilustraciones cuadradas y los nuevos, apaisadas
          const { width, height } = doc.getImageProperties(image.data);
          const scale = Math.min(170 / width, 125 / height);
          const [w, h] = [width * scale, height * scale];
          doc.addImage(image.data, image.format, (210 - w) / 2, 15 + (125 - h) / 2, w, h);
        }
      } catch {
        // Skip image if it fails
      }
    }

    // Text
    doc.setFontSize(14);
    doc.setTextColor(60, 50, 80);
    const splitText = doc.splitTextToSize(page.text, 170);
    doc.text(splitText, 20, 150);

    // Page number
    doc.setFontSize(10);
    doc.setTextColor(180, 170, 200);
    doc.text(`${page.page_number}`, 105, 285, { align: 'center' });

    if (showWatermark) {
      addWatermark(doc);
    }
  }

  return Buffer.from(doc.output('arraybuffer'));
}
