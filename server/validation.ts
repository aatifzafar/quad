export const MAX_TEXT_LENGTH = 15000;
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB
export const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const DATA_URL_REGEX = /^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=]+)$/;

export interface ValidatedEvidenceInput {
  caseId: string;
  title: string;
  text: string;
  sourceType: string;
  image: { mimeType: string; data: string } | null;
  imageName?: string;
  moneyTransferred: boolean;
  isSimulated: boolean;
}

export function validateInvestigateInput(
  body: unknown
): { valid: true; value: ValidatedEvidenceInput } | { valid: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, error: 'Request body must be a JSON object.' };
  }

  const raw = body as Record<string, unknown>;
  const text = typeof raw.text === 'string' ? raw.text.trim() : '';
  const sourceType =
    typeof raw.sourceType === 'string' && raw.sourceType.trim()
      ? raw.sourceType.trim().slice(0, 60)
      : 'Suspicious Communication';
  const title =
    typeof raw.title === 'string' && raw.title.trim()
      ? raw.title.trim().slice(0, 120)
      : 'Custom Fraud Investigation';
  const caseId =
    typeof raw.caseId === 'string' && raw.caseId.trim()
      ? raw.caseId.trim().slice(0, 40)
      : `OZ-${Date.now().toString(36).toUpperCase()}`;
  const moneyTransferred = Boolean(raw.moneyTransferred);
  const isSimulated = Boolean(raw.isSimulated);
  const imageName =
    typeof raw.imageName === 'string' ? raw.imageName.trim().slice(0, 120) : undefined;

  if (text.length > MAX_TEXT_LENGTH) {
    return {
      valid: false,
      error: `Evidence text exceeds maximum length of ${MAX_TEXT_LENGTH} characters.`,
    };
  }

  let parsedImage: { mimeType: string; data: string } | null = null;
  if (typeof raw.imageBase64 === 'string' && raw.imageBase64.trim() !== '') {
    const match = DATA_URL_REGEX.exec(raw.imageBase64.trim());
    if (!match) {
      return {
        valid: false,
        error: 'Uploaded image must be a valid base64 data URL (JPEG, PNG, WebP, or GIF).',
      };
    }

    const mimeType = match[1].toLowerCase();
    const base64Data = match[2];

    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return {
        valid: false,
        error: 'Unsupported file type. Only JPEG, PNG, WebP, and GIF images are allowed.',
      };
    }

    const estimatedBytes = Math.ceil((base64Data.length * 3) / 4);
    if (estimatedBytes > MAX_IMAGE_BYTES) {
      return {
        valid: false,
        error: 'Uploaded image exceeds the 4 MB limit.',
      };
    }

    parsedImage = { mimeType, data: base64Data };
  }

  if (!text && !parsedImage) {
    return {
      valid: false,
      error: 'Please provide suspicious text or upload a screenshot image to investigate.',
    };
  }

  return {
    valid: true,
    value: {
      caseId,
      title,
      text,
      sourceType,
      image: parsedImage,
      imageName,
      moneyTransferred,
      isSimulated,
    },
  };
}
