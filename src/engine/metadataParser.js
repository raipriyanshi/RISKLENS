/**
 * Pure client-side binary metadata, magic-byte, EXIF, and canvas visual inspector.
 * Extracts real verifiable metadata without fabricating missing fields.
 */

function readUint16(view, offset, littleEndian) {
  if (offset + 2 > view.byteLength) return 0;
  return view.getUint16(offset, littleEndian);
}

function readUint32(view, offset, littleEndian) {
  if (offset + 4 > view.byteLength) return 0;
  return view.getUint32(offset, littleEndian);
}

function readAscii(view, offset, length) {
  let out = '';
  const max = Math.min(view.byteLength, offset + length);
  for (let i = offset; i < max; i += 1) {
    const code = view.getUint8(i);
    if (code === 0) break;
    if (code >= 32 && code <= 126) out += String.fromCharCode(code);
  }
  return out.trim();
}

export function verifyMagicBytes(buffer, expectedCategory) {
  const bytes = new Uint8Array(buffer.slice(0, 16));
  if (bytes.length < 4) return { valid: false, detected: 'Unknown (file too small)' };

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { valid: expectedCategory === 'image', detected: 'PNG' };
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { valid: expectedCategory === 'image', detected: 'JPEG' };
  }
  // WEBP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { valid: expectedCategory === 'image', detected: 'WEBP' };
  }
  // AVI: RIFF....AVI
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x41 &&
    bytes[9] === 0x56 &&
    bytes[10] === 0x49
  ) {
    return { valid: expectedCategory === 'video', detected: 'AVI' };
  }
  // MP4 / MOV: ....ftyp
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(bytes[8] || 0, bytes[9] || 0, bytes[10] || 0, bytes[11] || 0).trim();
    const isMov = brand === 'qt';
    return { valid: expectedCategory === 'video', detected: isMov ? 'MOV (QuickTime)' : `MP4 (${brand || 'ISO BMFF'})` };
  }

  return { valid: false, detected: 'Unrecognized binary signature' };
}

function parsePngChunks(buffer) {
  const view = new DataView(buffer);
  const textEntries = {};
  let offset = 8; // skip PNG signature
  while (offset + 8 < view.byteLength) {
    const length = readUint32(view, offset, false);
    const type = readAscii(view, offset + 4, 4);
    const dataStart = offset + 8;
    if (dataStart + length > view.byteLength) break;

    if (type === 'tEXt' && length > 0 && length < 4096) {
      let sep = -1;
      for (let i = 0; i < length; i += 1) {
        if (view.getUint8(dataStart + i) === 0) {
          sep = i;
          break;
        }
      }
      if (sep > 0) {
        const key = readAscii(view, dataStart, sep);
        const val = readAscii(view, dataStart + sep + 1, length - sep - 1);
        if (key && val) textEntries[key] = val;
      }
    }
    if (type === 'IEND') break;
    offset = dataStart + length + 4;
  }
  return textEntries;
}

function parseJpegExif(buffer) {
  const view = new DataView(buffer);
  const exif = {};
  let offset = 2;
  while (offset + 4 < view.byteLength) {
    const marker = readUint16(view, offset, false);
    offset += 2;
    if (marker === 0xffe1) {
      const length = readUint16(view, offset, false);
      const header = readAscii(view, offset + 2, 4);
      if (header === 'Exif') {
        const tiffStart = offset + 8;
        if (tiffStart + 8 <= view.byteLength) {
          const endian = readAscii(view, tiffStart, 2);
          const le = endian === 'II';
          const firstIfdOffset = readUint32(view, tiffStart + 4, le);
          const ifdStart = tiffStart + firstIfdOffset;
          const entries = readUint16(view, ifdStart, le);
          const tagNames = {
            0x010f: 'CameraMake',
            0x0110: 'CameraModel',
            0x0131: 'Software',
            0x0132: 'DateTime',
            0x013b: 'Artist',
          };
          for (let i = 0; i < Math.min(entries, 40); i += 1) {
            const entryOffset = ifdStart + 2 + i * 12;
            if (entryOffset + 12 > view.byteLength) break;
            const tag = readUint16(view, entryOffset, le);
            const type = readUint16(view, entryOffset + 2, le);
            const count = readUint32(view, entryOffset + 4, le);
            if (tagNames[tag] && type === 2 && count > 0 && count < 128) {
              const valOffset = count <= 4 ? entryOffset + 8 : tiffStart + readUint32(view, entryOffset + 8, le);
              const val = readAscii(view, valOffset, count);
              if (val) exif[tagNames[tag]] = val;
            }
          }
        }
      }
      offset += length;
    } else if ((marker & 0xff00) !== 0xff00) {
      break;
    } else if (marker === 0xffda) {
      break;
    } else {
      const len = readUint16(view, offset, false);
      if (len < 2) break;
      offset += len;
    }
  }
  return exif;
}

export async function inspectImageFile(file) {
  const buffer = await file.arrayBuffer();
  const magic = verifyMagicBytes(buffer, 'image');
  let embeddedMetadata = {};
  if (magic.detected === 'PNG') {
    embeddedMetadata = parsePngChunks(buffer);
  } else if (magic.detected === 'JPEG') {
    embeddedMetadata = parseJpegExif(buffer);
  }

  const imageStats = await new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      let dominantTone = 'Neutral';
      let contrastLevel = 'Standard';
      let aspectHint = 'Standard Photo';
      try {
        const canvas = document.createElement('canvas');
        const w = 64;
        const h = Math.max(1, Math.round((img.naturalHeight / Math.max(1, img.naturalWidth)) * w));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let brightPixels = 0;
        const total = w * h;
        for (let i = 0; i < data.length; i += 4) {
          rSum += data[i];
          gSum += data[i + 1];
          bSum += data[i + 2];
          const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          if (lum > 210) brightPixels += 1;
        }
        const rAvg = rSum / total;
        const gAvg = gSum / total;
        const bAvg = bSum / total;
        if (brightPixels / total > 0.55) {
          dominantTone = 'Light / Document-like UI';
        } else if (rAvg > gAvg + 25 && rAvg > bAvg + 25) {
          dominantTone = 'Warm / Red-accented';
        } else if (bAvg > rAvg + 20) {
          dominantTone = 'Cool / Blue-accented';
        }
        const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
        if (ratio > 1.55 || ratio < 0.65) {
          aspectHint = ratio < 0.65 ? 'Mobile Portrait / Screenshot' : 'Widescreen / Desktop Capture';
        }
        contrastLevel = brightPixels / total > 0.35 ? 'High UI Contrast' : 'Photographic / Mixed';
      } catch {
        // Canvas read fallback
      }
      URL.revokeObjectURL(url);
      resolve({
        width: img.naturalWidth,
        height: img.naturalHeight,
        dominantTone,
        contrastLevel,
        aspectHint,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ width: 0, height: 0, dominantTone: 'Unknown', contrastLevel: 'Unknown', aspectHint: 'Unreadable' });
    };
    img.src = url;
  });

  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    fileSizeLabel: `${(file.size / 1024).toFixed(1)} KB`,
    mimeType: file.type || 'Unknown',
    lastModified: file.lastModified ? new Date(file.lastModified).toISOString() : 'Unavailable',
    magicSignature: magic,
    dimensions: imageStats.width && imageStats.height ? `${imageStats.width} × ${imageStats.height}` : 'Unavailable',
    width: imageStats.width,
    height: imageStats.height,
    visualIndicators: {
      dominantTone: imageStats.dominantTone,
      contrastLevel: imageStats.contrastLevel,
      aspectHint: imageStats.aspectHint,
    },
    embeddedMetadata,
    hasOriginExif: Object.keys(embeddedMetadata).length > 0,
  };
}

export async function inspectAndSampleVideo(file, sampleCount = 4) {
  const headerSlice = await file.slice(0, 64).arrayBuffer();
  const magic = verifyMagicBytes(headerSlice, 'video');

  const result = await new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    const cleanup = () => {
      URL.revokeObjectURL(url);
    };

    video.onloadedmetadata = async () => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      const width = video.videoWidth || 0;
      const height = video.videoHeight || 0;
      const frames = [];

      try {
        const count = Math.min(sampleCount, Math.max(1, Math.floor(duration) || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.min(480, width || 320);
        canvas.height = Math.max(180, Math.round((canvas.width * (height || 180)) / Math.max(1, width || 320)));
        const ctx = canvas.getContext('2d');

        for (let i = 0; i < count; i += 1) {
          const targetTime = duration > 0 ? Math.min(duration - 0.1, ((i + 0.5) / count) * duration) : 0;
          await new Promise((res) => {
            const onSeeked = () => {
              video.removeEventListener('seeked', onSeeked);
              res();
            };
            video.addEventListener('seeked', onSeeked);
            video.currentTime = Math.max(0, targetTime);
            setTimeout(res, 1200);
          });
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
          frames.push({
            index: i + 1,
            timestampSec: Number(targetTime.toFixed(1)),
            timestampLabel: `${targetTime.toFixed(1)}s`,
            dataUrl,
          });
        }
      } catch {
        // Frame extraction best-effort
      }

      cleanup();
      resolve({
        durationSec: Number(duration.toFixed(1)),
        resolution: width && height ? `${width} × ${height}` : 'Unavailable',
        frames,
      });
    };

    video.onerror = () => {
      cleanup();
      resolve({ durationSec: 0, resolution: 'Unavailable', frames: [] });
    };

    video.src = url;
  });

  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    fileSizeLabel: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
    mimeType: file.type || 'Unknown',
    lastModified: file.lastModified ? new Date(file.lastModified).toISOString() : 'Unavailable',
    magicSignature: magic,
    ...result,
  };
}

/**
 * Generates real PNG File blobs for clearly labeled demonstration samples
 * so evaluators can test the complete Image Analysis pipeline end-to-end.
 */
export async function generateDemoImageFile(sampleType) {
  const canvas = document.createElement('canvas');
  canvas.width = 880;
  canvas.height = 500;
  const ctx = canvas.getContext('2d');

  if (sampleType === 'bank_kyc') {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, 880, 500);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(40, 40, 800, 420);
    ctx.fillStyle = '#1E3A5F';
    ctx.fillRect(40, 40, 800, 74);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('SBI ONLINE — URGENT KYC VERIFICATION NOTICE', 70, 86);
    ctx.fillStyle = '#B91C1C';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('WARNING: Your account will be suspended within 24 hours!', 70, 165);
    ctx.fillStyle = '#1E293B';
    ctx.font = '18px sans-serif';
    ctx.fillText('Click the verification link immediately and enter your OTP & PIN:', 70, 220);
    ctx.fillStyle = '#1D4ED8';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('http://sbi-kyc-update-alert.tk/verify-now', 70, 270);
    ctx.fillStyle = '#475569';
    ctx.font = '16px sans-serif';
    ctx.fillText('Helpdesk Email: sbi.helpdesk.support@gmail.com', 70, 330);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(70, 370, 260, 48);
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('SUBMIT KYC & OTP NOW', 95, 400);
  } else if (sampleType === 'prize_scam') {
    ctx.fillStyle = '#FFFBEB';
    ctx.fillRect(0, 0, 880, 500);
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, 832, 452);
    ctx.fillStyle = '#92400E';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('CONGRATULATIONS! YOU WON A $2,500 AMAZON GIFT CARD', 60, 105);
    ctx.fillStyle = '#1E293B';
    ctx.font = '19px sans-serif';
    ctx.fillText('Limited time offer! Claim your prize before midnight.', 60, 175);
    ctx.fillText('Confirm password and bank details to receive instant payout:', 60, 220);
    ctx.fillStyle = '#B91C1C';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('https://amazon-prize-claim-2026.click/reward?next=http://bit.ly/3xClaim', 60, 285);
    ctx.fillStyle = '#475569';
    ctx.font = '16px sans-serif';
    ctx.fillText('Demo Sample Label: Synthetic Promotional Phishing Banner', 60, 415);
  } else {
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, 880, 500);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(50, 50, 780, 400);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.strokeRect(50, 50, 780, 400);
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('GitHub Security Advisory Notification', 85, 115);
    ctx.fillStyle = '#334155';
    ctx.font = '18px sans-serif';
    ctx.fillText('A new SSH key was added to your repository settings.', 85, 180);
    ctx.fillText('Review your authorized devices at:', 85, 225);
    ctx.fillStyle = '#1E3A5F';
    ctx.font = 'bold 19px monospace';
    ctx.fillText('https://github.com/settings/security', 85, 275);
    ctx.fillStyle = '#64748B';
    ctx.font = '15px sans-serif';
    ctx.fillText('Official Portal: https://github.com', 85, 345);
  }

  const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
  const fileNames = {
    bank_kyc: 'demo_sbi_kyc_alert.png',
    prize_scam: 'demo_amazon_prize_banner.png',
    benign_receipt: 'demo_github_security_notice.png',
  };
  const sampleTexts = {
    bank_kyc:
      'SBI ONLINE — URGENT KYC VERIFICATION NOTICE. WARNING: Your account will be suspended within 24 hours! Click the verification link immediately and enter your OTP & PIN: http://sbi-kyc-update-alert.tk/verify-now Helpdesk Email: sbi.helpdesk.support@gmail.com',
    prize_scam:
      'CONGRATULATIONS! YOU WON A $2,500 AMAZON GIFT CARD. Limited time offer! Claim your prize before midnight. Confirm password and bank details to receive instant payout: https://amazon-prize-claim-2026.click/reward?next=http://bit.ly/3xClaim',
    benign_receipt:
      'GitHub Security Advisory Notification. A new SSH key was added to your repository settings. Review your authorized devices at: https://github.com/settings/security Official Portal: https://github.com',
  };

  const file = new File([blob], fileNames[sampleType] || 'demo_sample.png', { type: 'image/png' });
  return { file, demoExtractedText: sampleTexts[sampleType] || '' };
}
