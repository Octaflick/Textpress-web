import { useEffect, useId, useRef, useState } from 'react';
import HoldToConfirmButton from './HoldToConfirmButton.jsx';
import MagneticButton from './MagneticButton.jsx';

const MAX_FILE_BYTES = 25 * 1024 * 1024; // 26,214,400 bytes

const FORMAT_OPTIONS = [
  {
    id: 'hlz',
    ext: '.hlz',
    label: 'Hybrid',
    hint: 'Usually smallest, slowest',
  },
  {
    id: 'huff',
    ext: '.huff',
    label: 'Huffman',
    hint: 'Fastest',
  },
  {
    id: 'lz78',
    ext: '.lz78',
    label: 'LZ78',
    hint: 'For repetitive text; often rejected on ordinary prose',
  },
];

const RETRYABLE_CODES = new Set(['NEGATIVE-RATIO', 'BUSY', 'TIMEOUT', 'VERIFY_FAILED']);

function formatBytes(bytes) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getFormatOption(formatId) {
  return FORMAT_OPTIONS.find((option) => option.id === formatId) ?? FORMAT_OPTIONS[0];
}

function buildDownloadName(originalName, mode, formatId) {
  if (mode === 'compress') {
    return `${originalName}.${formatId}`;
  }
  const stripped = originalName.replace(/\.(huff|lz78|hlz)$/i, '');
  return stripped && stripped !== originalName ? stripped : `restored-${originalName}`;
}

function validateFile(file, mode) {
  if (file.size === 0) {
    return {
      title: 'File is empty',
      message: 'This file has 0 bytes. Choose a file with some content to continue.',
      canRetry: false,
    };
  }

  if (file.size > MAX_FILE_BYTES) {
    return {
      title: 'File is too large',
      message: 'Files must be 25 MB (26,214,400 bytes) or smaller. Choose a smaller file.',
      canRetry: false,
    };
  }

  if (mode === 'decompress' && !/\.(huff|lz78|hlz)$/i.test(file.name)) {
    return {
      title: 'Unsupported archive file',
      message: 'Choose a .huff, .lz78, or .hlz file created by Textpress.',
      canRetry: false,
    };
  }

  return null;
}

function mapApiError(code, serverMessage, mode, format) {
  if (code === 'NEGATIVE-RATIO') {
    return {
      title: 'Output larger than input',
      message:
        format === 'hlz'
          ? 'This format would make your file larger. The file is too small or too varied to shrink.'
          : 'This format would make your file larger. Try Hybrid or Huffman.',
      canRetry: true,
    };
  }

  if (code === 'NOT_UTF8') {
    return {
      title: 'File is not valid UTF-8 text',
      message: 'Textpress only compresses valid UTF-8 text files. Choose a UTF-8 text file.',
      canRetry: false,
    };
  }

  if (code === 'INVALID_ARCHIVE') {
    return {
      title: 'Invalid or corrupted archive',
      message:
        serverMessage ||
        'This file is not a valid Textpress archive or could not be restored as UTF-8 text.',
      canRetry: false,
    };
  }

  if (code === 'BUSY') {
    return {
      title: 'Server is busy',
      message: 'All compression workers are currently busy. Keep your file and try again in a moment.',
      canRetry: true,
    };
  }

  if (code === 'TIMEOUT') {
    return {
      title: 'Operation timed out',
      message:
        mode === 'compress'
          ? 'Processing exceeded 90 seconds. Keep your file and try Huffman for a faster pass.'
          : 'Decompression exceeded 90 seconds. Keep your file and try again.',
      canRetry: true,
    };
  }

  if (code === 'TOO_LARGE') {
    return {
      title: 'File is too large',
      message: 'Files must be 25 MB (26,214,400 bytes) or smaller. Choose a smaller file.',
      canRetry: false,
    };
  }

  if (code === 'EMPTY_FILE') {
    return {
      title: 'File is empty',
      message: 'This file has 0 bytes. Choose a file with some content to continue.',
      canRetry: false,
    };
  }

  return {
    title: 'Could not process file',
    message: serverMessage || 'Something went wrong while processing your file.',
    canRetry: RETRYABLE_CODES.has(code),
  };
}

/**
 * Interactive tool card rendered on Compress and Decompress screens.
 * Supports all six in-place states backed by real XHR upload progress and binary downloads.
 */
export default function ToolCard({
  mode = 'compress',
  cardAriaLabel,
  cardTitle,
  cardHint,
  buttonLabel,
}) {
  const isCompress = mode === 'compress';
  const formatGroupId = useId();
  const fileInputRef = useRef(null);
  const dragDepthRef = useRef(0);
  const xhrRef = useRef(null);

  const [cardState, setCardState] = useState('idle');
  const [selectedFile, setSelectedFile] = useState(null);
  const [format, setFormat] = useState('hlz');
  const [workingPhase, setWorkingPhase] = useState('uploading');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [errorInfo, setErrorInfo] = useState(null);
  const [announcement, setAnnouncement] = useState('');

  function abortActiveRequest() {
    if (xhrRef.current) {
      xhrRef.current.abort();
      xhrRef.current = null;
    }
  }

  useEffect(() => abortActiveRequest, []);

  function openFilePicker() {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  }

  function handleIncomingFile(file) {
    if (!file) {
      return;
    }

    abortActiveRequest();
    setResult(null);

    const validationError = validateFile(file, mode);
    if (validationError) {
      setSelectedFile(null);
      setErrorInfo(validationError);
      setCardState('error');
      setAnnouncement(`${validationError.title}. ${validationError.message}`);
      return;
    }

    setSelectedFile(file);
    setErrorInfo(null);
    setCardState('selected');
    setAnnouncement(`Selected ${file.name}, ${formatBytes(file.size)}.`);
  }

  function handleFileInputChange(event) {
    const file = event.target.files?.[0];
    handleIncomingFile(file);
  }

  function handleDragEnter(event) {
    if (cardState !== 'idle' && cardState !== 'dragover') {
      return;
    }
    event.preventDefault();
    dragDepthRef.current += 1;
    setCardState('dragover');
  }

  function handleDragOver(event) {
    if (cardState !== 'idle' && cardState !== 'dragover') {
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  }

  function handleDragLeave(event) {
    if (cardState !== 'dragover') {
      return;
    }
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setCardState('idle');
    }
  }

  function handleDrop(event) {
    if (cardState !== 'idle' && cardState !== 'dragover') {
      return;
    }
    event.preventDefault();
    dragDepthRef.current = 0;
    const file = event.dataTransfer.files?.[0];
    if (!file) {
      setCardState('idle');
      return;
    }
    handleIncomingFile(file);
  }

  function handleResetToIdle() {
    abortActiveRequest();
    dragDepthRef.current = 0;
    setSelectedFile(null);
    setResult(null);
    setErrorInfo(null);
    setUploadProgress(0);
    setCardState('idle');
    setAnnouncement('Ready for a new file.');
  }

  function handleBackToSelected() {
    abortActiveRequest();
    setErrorInfo(null);
    setResult(null);
    setUploadProgress(0);
    setCardState(selectedFile ? 'selected' : 'idle');
  }

  function handleStartJob() {
    if (!selectedFile) {
      return;
    }

    abortActiveRequest();
    setErrorInfo(null);
    setResult(null);
    setWorkingPhase('uploading');
    setUploadProgress(0);
    setCardState('working');
    setAnnouncement(
      isCompress ? 'Uploading file for compression.' : 'Uploading archive for decompression.'
    );

    const formData = new FormData();
    formData.append('file', selectedFile);
    if (isCompress) {
      formData.append('format', format);
    }

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;
    const endpoint = isCompress ? '/api/compress' : '/api/decompress';
    xhr.open('POST', endpoint);
    xhr.responseType = 'blob';

    xhr.upload.addEventListener('progress', (event) => {
      if (!event.lengthComputable) {
        return;
      }
      const percent = Math.min(100, Math.round((event.loaded / event.total) * 100));
      setUploadProgress(percent);
      if (percent >= 100) {
        setWorkingPhase('processing');
        setAnnouncement(isCompress ? 'Compressing file.' : 'Decompressing file.');
      }
    });

    xhr.upload.addEventListener('load', () => {
      setUploadProgress(100);
      setWorkingPhase('processing');
      setAnnouncement(isCompress ? 'Compressing file.' : 'Decompressing file.');
    });

    xhr.addEventListener('load', async () => {
      xhrRef.current = null;

      if (xhr.status >= 200 && xhr.status < 300) {
        const blob = xhr.response;
        const inputBytes = Number(xhr.getResponseHeader('X-Input-Bytes')) || selectedFile.size;
        const outputBytes = Number(xhr.getResponseHeader('X-Output-Bytes')) || blob.size;
        const durationMs = Number(xhr.getResponseHeader('X-Duration-Ms')) || 1;
        const algorithmHeader = xhr.getResponseHeader('X-Algorithm');
        const chosenFormat = getFormatOption(format);
        const algorithmLabel =
          algorithmHeader || (isCompress ? `${chosenFormat.label} (${chosenFormat.ext})` : 'Textpress');

        const savedPercent = isCompress
          ? (inputBytes > 0 ? ((inputBytes - outputBytes) / inputBytes) * 100 : 0).toFixed(1)
          : (outputBytes > 0 ? ((outputBytes - inputBytes) / outputBytes) * 100 : 0).toFixed(1);

        const downloadName = buildDownloadName(selectedFile.name, mode, format);

        setResult({
          originalSize: inputBytes,
          newSize: outputBytes,
          savedPercent,
          algorithmLabel,
          durationMs,
          downloadName,
          blob,
        });
        setCardState('result');
        setAnnouncement(
          isCompress
            ? `Compression complete. Saved ${savedPercent} percent.`
            : 'Decompression complete.'
        );
        return;
      }

      let code = 'INTERNAL_ERROR';
      let serverMessage = '';
      try {
        const text = await xhr.response.text();
        const parsed = JSON.parse(text);
        code = parsed?.error?.code || code;
        serverMessage = parsed?.error?.message || '';
      } catch {
        // Response was not JSON
      }

      const mapped = mapApiError(code, serverMessage, mode, format);
      if (!mapped.canRetry) {
        setSelectedFile(null);
      }
      setErrorInfo(mapped);
      setCardState('error');
      setAnnouncement(`${mapped.title}. ${mapped.message}`);
    });

    xhr.addEventListener('error', () => {
      xhrRef.current = null;
      const info = {
        title: 'Network error',
        message: 'Could not reach the server. Check your connection and try again.',
        canRetry: true,
      };
      setErrorInfo(info);
      setCardState('error');
      setAnnouncement(`${info.title}. ${info.message}`);
    });

    xhr.send(formData);
  }

  function handleCancelJob() {
    abortActiveRequest();
    setWorkingPhase('uploading');
    setUploadProgress(0);
    setCardState(selectedFile ? 'selected' : 'idle');
    setAnnouncement('Operation cancelled.');
  }

  function handleDownload() {
    if (!result?.blob) {
      return;
    }

    const url = URL.createObjectURL(result.blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = result.downloadName;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setAnnouncement(`Downloading ${result.downloadName}.`);
  }

  const dropzoneClasses =
    cardState === 'dragover'
      ? 'border-2 border-dashed border-primary bg-soft'
      : 'border-2 border-transparent bg-linear-to-b from-dropzone-top to-surface';

  return (
    <section
      className="w-full max-w-card bg-surface border border-card-border rounded-card p-[13px] shadow-card"
      aria-label={cardAriaLabel}
    >
      <input
        ref={fileInputRef}
        type="file"
        tabIndex={-1}
        accept={isCompress ? undefined : '.huff,.lz78,.hlz'}
        onChange={handleFileInputChange}
        className="sr-only"
      />

      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`min-h-[306px] max-[600px]:min-h-[280px] px-6 py-8 max-[600px]:px-[18px] max-[600px]:py-7 rounded-dropzone flex flex-col items-center justify-center text-center transition-[background-color,border-color] duration-150 ease-out motion-reduce:transition-none ${dropzoneClasses}`}
      >
        {(cardState === 'idle' || cardState === 'dragover') && (
          <>
            <div
              className="w-[68px] h-[68px] mb-6 rounded-icon bg-soft-icon text-primary flex items-center justify-center"
              aria-hidden="true"
            >
              <svg viewBox="944 498 30 30" width="30" height="30" fill="none">
                <path
                  d="M948 520V523C948 525 949 526 951 526H967C969 526 970 525 970 523V508L962 500H951C949 500 948 501 948 503V508M962 500V506C962 507.333 962.667 508 964 508H970M962 518L957 513L952 518M957 513V523"
                  stroke="currentColor"
                  strokeWidth="1.65"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <h2 className="m-0 mb-2 font-heading text-[clamp(1.375rem,2.6vw,1.625rem)] font-bold leading-[1.25] tracking-[-0.02em] text-ink">
              {cardState === 'dragover' ? 'Drop file to select' : cardTitle}
            </h2>
            <p className="m-0 mb-7 text-[0.9375rem] leading-[1.45] text-muted">{cardHint}</p>

            <MagneticButton
              onClick={openFilePicker}
              className="min-h-[52px] min-w-[149px] px-7 border-0 rounded-button bg-primary hover:bg-primary-hover text-surface font-sans text-base font-semibold leading-none cursor-pointer active:translate-y-px motion-reduce:active:translate-none"
            >
              {buttonLabel}
            </MagneticButton>
          </>
        )}

        {(cardState === 'selected' || cardState === 'working') && selectedFile && (() => {
          const isWorking = cardState === 'working';

          return (
            <div className="w-full max-w-[520px] flex flex-col items-stretch gap-5 text-left">
              <div className="flex items-center justify-between gap-3 p-4 rounded-button bg-surface border border-line">
                <div className="min-w-0">
                  <p className="m-0 font-semibold text-ink break-all">{selectedFile.name}</p>
                  <p className="m-0 mt-1 text-sm text-muted">{formatBytes(selectedFile.size)}</p>
                </div>
                {isWorking ? (
                  <span className="shrink-0 text-xs font-medium text-muted">Locked</span>
                ) : (
                  <HoldToConfirmButton
                    label="Remove"
                    holdingLabel="Hold…"
                    ariaLabel="Hold to remove selected file"
                    onConfirm={handleResetToIdle}
                    onEarlyRelease={() =>
                      setAnnouncement('Press and hold Remove briefly to confirm removing the file.')
                    }
                    className="shrink-0 min-h-[38px] min-w-[84px] px-3.5 rounded-nav border border-line bg-surface hover:bg-soft text-sm font-medium text-ink cursor-pointer transition-colors duration-150 motion-reduce:transition-none"
                  />
                )}
              </div>

              {isCompress && (
                <fieldset
                  disabled={isWorking}
                  className={`m-0 p-0 border-0 transition-opacity duration-200 motion-reduce:transition-none ${
                    isWorking ? 'opacity-55 pointer-events-none' : ''
                  }`}
                >
                  <legend
                    id={formatGroupId}
                    className="mb-2.5 text-sm font-semibold text-ink"
                  >
                    Compression format
                  </legend>
                  <div
                    role="radiogroup"
                    aria-labelledby={formatGroupId}
                    className="grid grid-cols-1 gap-2"
                  >
                    {FORMAT_OPTIONS.map((option) => {
                      const checked = format === option.id;
                      return (
                        <label
                          key={option.id}
                          className={`flex items-start gap-3 p-3 rounded-button border transition-colors duration-150 motion-reduce:transition-none ${
                            isWorking ? 'cursor-default' : 'cursor-pointer'
                          } ${
                            checked
                              ? 'bg-soft border-primary'
                              : 'bg-surface border-line hover:border-card-border'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`format-${formatGroupId}`}
                            value={option.id}
                            checked={checked}
                            onChange={() => setFormat(option.id)}
                            className="mt-1 accent-primary cursor-pointer"
                          />
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold text-ink">
                              {option.label}{' '}
                              <span className="font-normal text-muted">({option.ext})</span>
                            </span>
                            <span className="block text-xs text-muted mt-0.5">{option.hint}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              )}

              <div className="flex flex-col items-center gap-3.5 pt-1">
                {isWorking && (
                  <p className="m-0 text-sm font-semibold text-ink progress-reveal">
                    {workingPhase === 'uploading'
                      ? `Uploading… ${uploadProgress}%`
                      : isCompress
                        ? 'Compressing…'
                        : 'Decompressing…'}
                  </p>
                )}

                <div
                  role={isWorking ? 'progressbar' : undefined}
                  aria-valuemin={isWorking ? 0 : undefined}
                  aria-valuemax={isWorking ? 100 : undefined}
                  aria-valuenow={
                    isWorking && workingPhase === 'uploading' ? uploadProgress : undefined
                  }
                  aria-label={
                    isWorking
                      ? workingPhase === 'uploading'
                        ? 'Upload progress'
                        : 'Processing file'
                      : undefined
                  }
                  className={`transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                    isWorking
                      ? 'w-full h-3.5 rounded-full bg-soft border border-line overflow-hidden'
                      : 'w-full sm:w-[200px] h-[52px] rounded-button bg-primary'
                  }`}
                >
                  {isWorking ? (
                    <div
                      className={`h-full rounded-full bg-primary transition-[width] duration-150 ease-out motion-reduce:transition-none ${
                        workingPhase === 'processing' ? 'progress-bar-indeterminate' : ''
                      }`}
                      style={
                        workingPhase === 'uploading'
                          ? { width: `${uploadProgress}%` }
                          : undefined
                      }
                    />
                  ) : (
                    <MagneticButton
                      onClick={handleStartJob}
                      className="w-full h-full px-7 border-0 rounded-button bg-primary hover:bg-primary-hover text-surface font-sans text-base font-semibold leading-none cursor-pointer active:translate-y-px motion-reduce:active:translate-none"
                    >
                      {isCompress ? 'Compress file' : 'Decompress file'}
                    </MagneticButton>
                  )}
                </div>

                {isWorking && (
                  <button
                    type="button"
                    onClick={handleCancelJob}
                    className="min-h-[42px] px-6 rounded-button border border-line bg-surface hover:bg-soft text-sm font-semibold text-ink cursor-pointer transition-colors duration-150 motion-reduce:transition-none progress-reveal"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          );
        })()}

        {cardState === 'result' && result && (() => {
          const maxBytes = Math.max(result.originalSize, result.newSize, 1);
          const originalBarPct = isCompress
            ? 100
            : (result.originalSize / maxBytes) * 100;
          const newBarPct = isCompress
            ? Math.max(0.02, result.newSize / Math.max(result.originalSize, 1))
            : (result.newSize / maxBytes) * 100;

          return (
            <div className="w-full max-w-[520px] flex flex-col items-stretch gap-5 text-left">
              <div className="text-center">
                <h2 className="m-0 font-heading text-[clamp(1.375rem,2.6vw,1.625rem)] font-bold text-ink">
                  {isCompress ? 'File compressed' : 'File decompressed'}
                </h2>
              </div>

              <div
                className="p-4 rounded-button bg-surface border border-line space-y-3"
                aria-label="Size comparison"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-medium text-muted mb-1.5">
                    <span>{isCompress ? 'Original' : 'Archive'}</span>
                    <span className="text-ink font-semibold">{formatBytes(result.originalSize)}</span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-soft overflow-hidden">
                    <div
                      className="h-full rounded-full bg-muted"
                      style={{ width: `${originalBarPct}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-medium text-muted mb-1.5">
                    <span>{isCompress ? 'Compressed' : 'Restored'}</span>
                    <span className="text-primary font-semibold">{formatBytes(result.newSize)}</span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-soft overflow-hidden">
                    {isCompress ? (
                      <div
                        className="w-full h-full rounded-full bg-primary size-bar-squeeze"
                        style={{ '--bar-scale': String(Math.min(1, newBarPct)) }}
                      />
                    ) : (
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${newBarPct}%` }}
                      />
                    )}
                  </div>
                </div>
              </div>

              <dl className="m-0 grid grid-cols-2 max-[480px]:grid-cols-1 gap-3 p-4 rounded-button bg-surface border border-line">
                <div>
                  <dt className="text-xs text-muted">
                    {isCompress ? 'Original size' : 'Archive size'}
                  </dt>
                  <dd className="m-0 mt-0.5 text-base font-semibold text-ink">
                    {formatBytes(result.originalSize)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">
                    {isCompress ? 'New size' : 'Restored size'}
                  </dt>
                  <dd className="m-0 mt-0.5 text-base font-semibold text-ink">
                    {formatBytes(result.newSize)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">
                    {isCompress ? 'Saved' : 'Archive savings'}
                  </dt>
                  <dd className="m-0 mt-0.5 text-base font-semibold text-primary">
                    {result.savedPercent}%
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Algorithm &amp; time</dt>
                  <dd className="m-0 mt-0.5 text-sm font-medium text-ink">
                    {result.algorithmLabel} · {result.durationMs} ms
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="min-h-[52px] min-w-[160px] px-7 border-0 rounded-button bg-primary hover:bg-primary-hover text-surface font-sans text-base font-semibold leading-none cursor-pointer transition-[background-color,transform] duration-150 ease-out active:translate-y-px motion-reduce:transition-none motion-reduce:active:translate-none"
                >
                  Download
                </button>
                <button
                  type="button"
                  onClick={handleResetToIdle}
                  className="min-h-[52px] px-6 rounded-button border border-line bg-surface hover:bg-soft text-sm font-semibold text-ink cursor-pointer transition-colors duration-150 motion-reduce:transition-none"
                >
                  {isCompress ? 'Compress another file' : 'Decompress another file'}
                </button>
              </div>
            </div>
          );
        })()}

        {cardState === 'error' && errorInfo && (
          <div className="w-full max-w-[480px] flex flex-col items-center gap-4 text-center">
            <div
              className="w-14 h-14 rounded-icon bg-soft-icon text-primary flex items-center justify-center font-heading text-2xl font-bold"
              aria-hidden="true"
            >
              !
            </div>

            <div>
              <h2 className="m-0 mb-1.5 font-heading text-xl font-bold text-ink">
                {errorInfo.title}
              </h2>
              <p className="m-0 text-[0.9375rem] leading-[1.5] text-muted">{errorInfo.message}</p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {errorInfo.canRetry && selectedFile && (
                <button
                  type="button"
                  onClick={handleBackToSelected}
                  className="min-h-[48px] px-6 border-0 rounded-button bg-primary hover:bg-primary-hover text-surface font-sans text-sm font-semibold cursor-pointer transition-colors duration-150 motion-reduce:transition-none"
                >
                  {isCompress ? 'Choose another format' : 'Try again'}
                </button>
              )}
              <button
                type="button"
                onClick={handleResetToIdle}
                className="min-h-[48px] px-6 rounded-button border border-line bg-surface hover:bg-soft text-sm font-semibold text-ink cursor-pointer transition-colors duration-150 motion-reduce:transition-none"
              >
                Choose another file
              </button>
            </div>
          </div>
        )}

        <div className="sr-only" aria-live="polite">
          {announcement}
        </div>
      </div>
    </section>
  );
}
