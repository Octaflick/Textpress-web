import { useEffect, useId, useRef, useState } from 'react';

const MAX_FILE_BYTES = 25 * 1024 * 1024; // 26,214,400 bytes

const FORMAT_OPTIONS = [
  {
    id: 'hlz',
    ext: '.hlz',
    label: 'Hybrid',
    hint: 'Usually smallest, slowest',
    fakeFactor: 0.42,
  },
  {
    id: 'huff',
    ext: '.huff',
    label: 'Huffman',
    hint: 'Fastest',
    fakeFactor: 0.55,
  },
  {
    id: 'lz78',
    ext: '.lz78',
    label: 'LZ78',
    hint: 'For repetitive text; often rejected on ordinary prose',
    fakeFactor: 0.62,
  },
];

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

function detectArchiveFormat(fileName) {
  const match = /\.(huff|lz78|hlz)$/i.exec(fileName);
  return match ? getFormatOption(match[1].toLowerCase()) : FORMAT_OPTIONS[0];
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

/**
 * Interactive tool card rendered on Compress and Decompress screens.
 * Step 4 implements all six in-place states (idle, dragover, selected, working, result, error)
 * using a simulated timer before backend wiring in later steps.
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
  const timersRef = useRef({ intervalId: null, timeoutId: null });

  const [cardState, setCardState] = useState('idle');
  const [selectedFile, setSelectedFile] = useState(null);
  const [format, setFormat] = useState('hlz');
  const [workingPhase, setWorkingPhase] = useState('uploading');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [errorInfo, setErrorInfo] = useState(null);
  const [announcement, setAnnouncement] = useState('');

  function clearJobTimers() {
    if (timersRef.current.intervalId !== null) {
      clearInterval(timersRef.current.intervalId);
      timersRef.current.intervalId = null;
    }
    if (timersRef.current.timeoutId !== null) {
      clearTimeout(timersRef.current.timeoutId);
      timersRef.current.timeoutId = null;
    }
  }

  useEffect(() => clearJobTimers, []);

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

    clearJobTimers();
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
    clearJobTimers();
    dragDepthRef.current = 0;
    setSelectedFile(null);
    setResult(null);
    setErrorInfo(null);
    setUploadProgress(0);
    setCardState('idle');
    setAnnouncement('Ready for a new file.');
  }

  function handleBackToSelected() {
    clearJobTimers();
    setErrorInfo(null);
    setResult(null);
    setUploadProgress(0);
    setCardState(selectedFile ? 'selected' : 'idle');
  }

  function handleStartJob() {
    if (!selectedFile) {
      return;
    }

    clearJobTimers();
    setErrorInfo(null);
    setResult(null);
    setWorkingPhase('uploading');
    setUploadProgress(0);
    setCardState('working');
    setAnnouncement(
      isCompress ? 'Uploading file for compression.' : 'Uploading archive for decompression.'
    );

    const startedAt = Date.now();
    let progress = 0;

    timersRef.current.intervalId = setInterval(() => {
      progress = Math.min(100, progress + 20);
      setUploadProgress(progress);

      if (progress >= 100) {
        clearInterval(timersRef.current.intervalId);
        timersRef.current.intervalId = null;
        setWorkingPhase('processing');
        setAnnouncement(isCompress ? 'Compressing file.' : 'Decompressing file.');

        timersRef.current.timeoutId = setTimeout(() => {
          timersRef.current.timeoutId = null;

          // Allow easy manual testing of post-upload errors while keeping the selected file.
          if (isCompress && /negative/i.test(selectedFile.name)) {
            const suggestion =
              format === 'hlz'
                ? 'This format would make your file larger. The file is too small or too varied to shrink.'
                : 'This format would make your file larger. Try Hybrid (.hlz) or Huffman (.huff).';
            setErrorInfo({
              title: 'Output larger than input',
              message: suggestion,
              canRetry: true,
            });
            setCardState('error');
            setAnnouncement(suggestion);
            return;
          }

          if (/error|fail/i.test(selectedFile.name)) {
            const message =
              'Simulated processing failure. Keep this file to retry or choose another file.';
            setErrorInfo({
              title: 'Could not process file',
              message,
              canRetry: true,
            });
            setCardState('error');
            setAnnouncement(`Could not process file. ${message}`);
            return;
          }

          const chosenFormat = isCompress
            ? getFormatOption(format)
            : detectArchiveFormat(selectedFile.name);
          const originalSize = selectedFile.size;
          const newSize = isCompress
            ? Math.max(1, Math.round(originalSize * chosenFormat.fakeFactor))
            : Math.max(1, Math.round(originalSize * 1.85));
          const savedPercent = isCompress
            ? (((originalSize - newSize) / originalSize) * 100).toFixed(1)
            : (((newSize - originalSize) / newSize) * 100).toFixed(1);
          const durationMs = Math.max(1, Date.now() - startedAt);
          const downloadName = buildDownloadName(selectedFile.name, mode, chosenFormat.id);

          setResult({
            originalSize,
            newSize,
            savedPercent,
            algorithmLabel: `${chosenFormat.label} (${chosenFormat.ext})`,
            durationMs,
            downloadName,
          });
          setCardState('result');
          setAnnouncement(
            isCompress
              ? `Compression complete. Saved ${savedPercent} percent.`
              : 'Decompression complete.'
          );
        }, 700);
      }
    }, 90);
  }

  function handleCancelJob() {
    clearJobTimers();
    setWorkingPhase('uploading');
    setUploadProgress(0);
    setCardState(selectedFile ? 'selected' : 'idle');
    setAnnouncement('Operation cancelled.');
  }

  function handleFakeDownload() {
    if (!result) {
      return;
    }

    const placeholderText = isCompress
      ? `Placeholder compressed output for ${result.downloadName} (${result.algorithmLabel}). Real binary output arrives in Step 9.`
      : `Placeholder restored text for ${result.downloadName}. Real decompressed output arrives in Step 10.`;
    const blob = new Blob([placeholderText], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = result.downloadName;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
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

            <button
              type="button"
              onClick={openFilePicker}
              className="min-h-[52px] min-w-[149px] px-7 border-0 rounded-button bg-primary hover:bg-primary-hover text-surface font-sans text-base font-semibold leading-none cursor-pointer transition-[background-color,transform] duration-150 ease-out active:translate-y-px motion-reduce:transition-none motion-reduce:active:translate-none"
            >
              {buttonLabel}
            </button>
          </>
        )}

        {cardState === 'selected' && selectedFile && (
          <div className="w-full max-w-[520px] flex flex-col items-stretch gap-5 text-left">
            <div className="flex items-center justify-between gap-3 p-4 rounded-button bg-surface border border-line">
              <div className="min-w-0">
                <p className="m-0 font-semibold text-ink break-all">{selectedFile.name}</p>
                <p className="m-0 mt-1 text-sm text-muted">{formatBytes(selectedFile.size)}</p>
              </div>
              <button
                type="button"
                onClick={handleResetToIdle}
                className="shrink-0 min-h-[38px] px-3.5 rounded-nav border border-line bg-surface hover:bg-soft text-sm font-medium text-ink cursor-pointer transition-colors duration-150 motion-reduce:transition-none"
              >
                Remove
              </button>
            </div>

            {isCompress && (
              <fieldset className="m-0 p-0 border-0">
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
                        className={`flex items-start gap-3 p-3 rounded-button border cursor-pointer transition-colors duration-150 motion-reduce:transition-none ${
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

            <div className="flex items-center justify-center pt-1">
              <button
                type="button"
                onClick={handleStartJob}
                className="w-full sm:w-auto min-h-[52px] min-w-[180px] px-7 border-0 rounded-button bg-primary hover:bg-primary-hover text-surface font-sans text-base font-semibold leading-none cursor-pointer transition-[background-color,transform] duration-150 ease-out active:translate-y-px motion-reduce:transition-none motion-reduce:active:translate-none"
              >
                {isCompress ? 'Compress file' : 'Decompress file'}
              </button>
            </div>
          </div>
        )}

        {cardState === 'working' && selectedFile && (
          <div className="w-full max-w-[460px] flex flex-col items-center gap-5">
            <div className="w-full text-center">
              <h2 className="m-0 mb-1 font-heading text-xl font-bold text-ink">
                {workingPhase === 'uploading'
                  ? `Uploading… ${uploadProgress}%`
                  : isCompress
                    ? 'Compressing…'
                    : 'Decompressing…'}
              </h2>
              <p className="m-0 text-sm text-muted break-all">
                {selectedFile.name} ({formatBytes(selectedFile.size)})
              </p>
            </div>

            <div
              className="w-full h-2.5 rounded-full bg-soft overflow-hidden border border-line"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={workingPhase === 'uploading' ? uploadProgress : undefined}
              aria-label={workingPhase === 'uploading' ? 'Upload progress' : 'Processing file'}
            >
              <div
                className={`h-full bg-primary transition-[width] duration-150 ease-out motion-reduce:transition-none ${
                  workingPhase === 'processing' ? 'w-2/3 animate-pulse motion-reduce:animate-none' : ''
                }`}
                style={workingPhase === 'uploading' ? { width: `${uploadProgress}%` } : undefined}
              />
            </div>

            <button
              type="button"
              onClick={handleCancelJob}
              className="min-h-[44px] px-6 rounded-button border border-line bg-surface hover:bg-soft text-sm font-semibold text-ink cursor-pointer transition-colors duration-150 motion-reduce:transition-none"
            >
              Cancel
            </button>
          </div>
        )}

        {cardState === 'result' && result && (
          <div className="w-full max-w-[520px] flex flex-col items-stretch gap-5 text-left">
            <div className="text-center">
              <p className="m-0 mb-1 text-xs font-semibold uppercase tracking-wider text-primary">
                Demo result (fake timer)
              </p>
              <h2 className="m-0 font-heading text-[clamp(1.375rem,2.6vw,1.625rem)] font-bold text-ink">
                {isCompress ? 'File compressed' : 'File decompressed'}
              </h2>
            </div>

            <dl className="m-0 grid grid-cols-2 max-[480px]:grid-cols-1 gap-3 p-4 rounded-button bg-surface border border-line">
              <div>
                <dt className="text-xs text-muted">Original size</dt>
                <dd className="m-0 mt-0.5 text-base font-semibold text-ink">
                  {formatBytes(result.originalSize)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">New size</dt>
                <dd className="m-0 mt-0.5 text-base font-semibold text-ink">
                  {formatBytes(result.newSize)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{isCompress ? 'Saved' : 'Archive savings'}</dt>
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
                onClick={handleFakeDownload}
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
        )}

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
