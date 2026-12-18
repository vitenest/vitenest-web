import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { uploadFile } from '../common/api';

/** Uploads one or more files. onUploaded is called once per file with { url, kind }. */
export default function UploadButton({ path = '/api/admin/upload', accept, multiple, onUploaded, children = 'Upload' }) {
  const input = useRef(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');

  async function handleFiles(event) {
    const files = [...event.target.files];
    event.target.value = '';
    setIsUploading(true);
    setError('');
    try {
      for (const file of files) onUploaded(await uploadFile(path, file));
    } catch (err) {
      setError(err.message);
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <>
      <input ref={input} type="file" hidden accept={accept} multiple={multiple} onChange={handleFiles} />
      <button type="button" className="btn-secondary" disabled={isUploading} onClick={() => input.current.click()}>
        <Upload size={16} /> {isUploading ? 'Uploading…' : children}
      </button>
      {error && <small role="alert" style={{ color: 'var(--danger)' }}>{error}</small>}
    </>
  );
}
