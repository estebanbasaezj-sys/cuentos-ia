import { put } from '@vercel/blob';
import fs from 'fs/promises';
import path from 'path';

/**
 * Guarda un archivo generado y devuelve su URL pública.
 * Cada guardado produce una URL distinta: así se puede regenerar una imagen o un
 * audio sin chocar con el archivo anterior ni quedar con la copia vieja en caché.
 */
export async function saveMedia(pathname: string, data: Buffer, contentType: string): Promise<string> {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(pathname, data, { access: 'public', contentType, addRandomSuffix: true });
    return blob.url;
  }

  if (process.env.VERCEL) {
    throw new Error('Falta BLOB_READ_WRITE_TOKEN: no hay dónde guardar los archivos');
  }

  // Desarrollo local: carpeta public/ (ignorada por git)
  const ext = path.extname(pathname);
  const unique = `${pathname.slice(0, -ext.length)}-${Date.now()}${ext}`;
  const filePath = path.join(process.cwd(), 'public', unique);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, data);
  return `/${unique}`;
}
