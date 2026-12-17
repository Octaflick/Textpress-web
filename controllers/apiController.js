import { compressBuffer, normalizeFormat } from '../models/compressionModel.js';

/**
 * Returns server health status.
 */
export function getHealth(req, res) {
  res.status(200).json({ ok: true });
}

/**
 * Compresses an uploaded in-memory file using the requested format.
 */
export async function postCompress(req, res) {
  if (!req.file) {
    res.status(400).json({
      error: {
        code: 'NO_FILE',
        message: 'No file was uploaded under field "file".',
      },
    });
    return;
  }

  const format = req.body?.format === undefined || req.body.format === '' ? 'hlz' : req.body.format;
  if (!normalizeFormat(format)) {
    res.status(400).json({
      error: {
        code: 'BAD_FORMAT',
        message: 'Format must be one of: huff, lz78, hlz.',
      },
    });
    return;
  }

  const result = await compressBuffer(req.file.buffer, format);

  res.set({
    'X-Algorithm': result.algorithm,
    'X-Input-Bytes': String(result.originalSize),
    'X-Output-Bytes': String(result.compressedSize),
    'X-Duration-Ms': String(result.durationMs),
  });
  res.status(200).type('application/octet-stream').send(result.data);
}
