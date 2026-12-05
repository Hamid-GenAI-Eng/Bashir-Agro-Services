import { httpClient, USE_MOCK_ADAPTER } from './httpClient';

export type AttachmentEntityType =
  | 'store_purchase'
  | 'store_sale'
  | 'aarat_purchase'
  | 'aarat_sale'
  | 'supplier_payment'
  | 'customer_payment'
  | 'farmer_payment';

export interface AttachmentRecord {
  id: string;
  entityType: AttachmentEntityType;
  entityId: string;
  objectKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  checksumSha256: string;
  createdAt: string;
}

export const attachmentService = {
  async listForEntity(
    entityType: AttachmentEntityType,
    entityId: string,
  ): Promise<AttachmentRecord[]> {
    if (USE_MOCK_ADAPTER) return [];
    const params = new URLSearchParams({ entityType, entityId });
    return httpClient.request<AttachmentRecord[]>(`/attachments?${params.toString()}`);
  },

  async uploadFile(
    entityType: AttachmentEntityType,
    entityId: string,
    file: File,
  ): Promise<AttachmentRecord> {
    if (USE_MOCK_ADAPTER) {
      throw new Error('Attachments require live backend and Cloudflare R2 configuration.');
    }
    const presign = await httpClient.request<{
      uploadUrl: string;
      objectKey: string;
      sanitizedFileName: string;
    }>('/attachments/upload-url', {
      method: 'POST',
      body: JSON.stringify({
        entityType,
        entityId,
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
      }),
    });

    const uploadRes = await fetch(presign.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.type },
      body: file,
    });
    if (!uploadRes.ok) {
      throw new Error('Failed to upload file to private storage.');
    }

    return httpClient.request<AttachmentRecord>('/attachments/confirm', {
      method: 'POST',
      body: JSON.stringify({
        entityType,
        entityId,
        objectKey: presign.objectKey,
        fileName: presign.sanitizedFileName,
        mimeType: file.type,
        sizeBytes: file.size,
      }),
    });
  },

  async getSignedDownloadUrl(attachmentId: string): Promise<string> {
    const res = await httpClient.request<{ downloadUrl: string }>(
      `/attachments/${attachmentId}/download-url`,
    );
    return res.downloadUrl;
  },

  async deleteAttachment(attachmentId: string): Promise<void> {
    await httpClient.request<void>(`/attachments/${attachmentId}`, {
      method: 'DELETE',
    });
  },
};
