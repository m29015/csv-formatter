import { useState, useEffect, useRef } from 'react';
import { Clipboard, ChevronRight, Settings, Upload, FileSpreadsheet, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { ParseOptions, Student } from '../types';
import { parsePastedText } from '../utils/parser';
import * as XLSXModule from 'xlsx';

// Handle CommonJS / ES Module interop for sheetjs XLSX package in Vite
const XLSX = (XLSXModule as any).default || XLSXModule;

interface PasteAreaProps {
  onParsed: (students: Student[]) => void;
}

type ActiveTab = 'upload' | 'paste';

export default function PasteArea({ onParsed }: PasteAreaProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>('upload');
  const [pasteText, setPasteText] = useState('');
  const [options, setOptions] = useState<ParseOptions>({
    format: 'csv-tsv',
    delimiter: 'auto',
    mapFirstName: 0,
    mapLastName: 1,
    mapUserId: 2,
    mapFullName: -1, // -1 means separate columns
    hasHeader: true,
    appendSTCExtension: false
  });

  const [uploadStatus, setUploadStatus] = useState<string>('');
  const [columnsPreview, setColumnsPreview] = useState<string[]>([]);
  const [rowsPreview, setRowsPreview] = useState<string[][]>([]);
  
  // File upload state info
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [uploadedFileSize, setUploadedFileSize] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Analyze pasted/parsed text in real-time
  useEffect(() => {
    if (!pasteText.trim()) {
      setUploadStatus('');
      setColumnsPreview([]);
      setRowsPreview([]);
      return;
    }

    const lines = pasteText.split(/\r?\n/).filter(line => line.trim());
    if (lines.length === 0) return;

    // Detect delimiter
    let delim = '\t';
    let tabs = 0;
    let commas = 0;
    let semicolons = 0;
    for (let i = 0; i < Math.min(lines.length, 10); i++) {
      tabs += (lines[i].match(/\t/g) || []).length;
      commas += (lines[i].match(/,/g) || []).length;
      semicolons += (lines[i].match(/;/g) || []).length;
    }
    if (commas > tabs && commas > semicolons) delim = ',';
    else if (semicolons > tabs && semicolons > commas) delim = ';';
    else delim = '\t';

    const parsedGrid: string[][] = [];
    lines.forEach(line => {
      let cells: string[] = [];
      if (delim === ',') {
        const matches = line.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || line.split(',');
        cells = matches.map(c => c.trim().replace(/^"|"$/g, ''));
      } else {
        cells = line.split(delim).map(c => c.trim());
      }
      if (cells.length > 0 && cells.some(Boolean)) {
        parsedGrid.push(cells);
      }
    });

    if (parsedGrid.length === 0) return;

    // Smart Table Header Auto-Detection & Metadata Filtering
    let headerRowIndex = -1;
    let tempFn = -1;
    let tempLn = -1;
    let tempId = -1;
    let tempFullName = -1;

    // Scan up to first 30 rows of the grid to skip banner info, CRNs, metadata etc.
    const scanLimit = Math.min(parsedGrid.length, 30);
    for (let r = 0; r < scanLimit; r++) {
      const row = parsedGrid[r];

      let foundName = false;
      let foundIdOrEmail = false;

      row.forEach((cell, idx) => {
        const cleaned = cell.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
        
        // Match first name
        if (cleaned === 'firstname' || cleaned === 'fn' || cleaned === 'givenname' || cleaned === 'first') {
          tempFn = idx;
          foundName = true;
        }
        // Match last name
        else if (cleaned === 'lastname' || cleaned === 'ln' || cleaned === 'surname' || cleaned === 'last' || cleaned === 'familyname') {
          tempLn = idx;
          foundName = true;
        }
        // Match combined Name / Full Name
        else if (
          cleaned === 'fullname' || 
          cleaned === 'studentname' || 
          cleaned === 'student' ||
          (cleaned.includes('name') && !cleaned.includes('first') && !cleaned.includes('last') && !cleaned.includes('user') && !cleaned.includes('id') && !cleaned.includes('email'))
        ) {
          tempFullName = idx;
          foundName = true;
        }
        // Match Email/User Account Identifier
        else if (
          cleaned.includes('email') || 
          cleaned.includes('mail') || 
          cleaned.includes('id') || 
          cleaned.includes('user') || 
          cleaned.includes('login') || 
          cleaned === 'uid' || 
          cleaned.includes('credential') ||
          cleaned.includes('account')
        ) {
          tempId = idx;
          foundIdOrEmail = true;
        }
      });

      // Special fallback check: if cell has exactly "name"
      if (tempFullName === -1 && tempFn === -1 && tempLn === -1) {
        const nameIdx = row.findIndex(c => c.trim().toLowerCase() === 'name');
        if (nameIdx !== -1) {
          tempFullName = nameIdx;
          foundName = true;
        }
      }

      // If we found both a header identifier for Name (either separate or combined) AND Username/Email
      if (foundIdOrEmail && foundName) {
        headerRowIndex = r;
        break;
      }
    }

    const finalHeaderIdx = headerRowIndex !== -1 ? headerRowIndex : 0;
    const headerRow = parsedGrid[finalHeaderIdx] || [];
    
    // Generate Column Names (A, B, C...) + Preview Text
    const colNames = headerRow.map((cell, idx) => {
      const letter = String.fromCharCode(65 + idx);
      const cellLabel = cell ? `"${cell}"` : `Col ${letter}`;
      return `${letter} (${cellLabel})`;
    });

    setColumnsPreview(colNames);
    setRowsPreview(parsedGrid.slice(finalHeaderIdx + 1, finalHeaderIdx + 6)); // Preview 5 rows

    // If we've detected dual-match headers, apply the auto-mapping
    if (headerRowIndex !== -1) {
      setOptions(prev => ({
        ...prev,
        mapFirstName: tempFn >= 0 ? tempFn : 0,
        mapLastName: tempLn >= 0 ? tempLn : 1,
        mapUserId: tempId >= 0 ? tempId : (tempFn >= 0 ? tempFn + 1 : 1),
        mapFullName: tempFullName >= 0 ? tempFullName : -1,
        hasHeader: true
      }));

      const parts = [];
      if (tempFullName >= 0) {
        parts.push(`FullName ➔ Col ${String.fromCharCode(65 + tempFullName)}`);
      } else {
        if (tempFn >= 0) parts.push(`FirstName ➔ Col ${String.fromCharCode(65 + tempFn)}`);
        if (tempLn >= 0) parts.push(`LastName ➔ Col ${String.fromCharCode(65 + tempLn)}`);
      }
      parts.push(`UserID/Email ➔ Col ${String.fromCharCode(65 + tempId)}`);

      setUploadStatus(
        `⚡ Structured table header auto-detected at row ${headerRowIndex + 1}! Filtered out top metadata rows. Smart-mapped: ${parts.join(', ')}.`
      );
    } else {
      setUploadStatus(
        `📋 Standard file content parsed. If there are course metadata headers/banners on top, use the column mapping below to adjust columns manually.`
      );
    }
  }, [pasteText]);

  // Handle files (File Drag-and-Drop or manual selection)
  const processUploadedFile = (file: File) => {
    setFileError('');
    if (!file) return;

    const extension = file.name.split('.').pop()?.toLowerCase();
    const isExcel = extension === 'xlsx' || extension === 'xls';
    const isTxtOrCsv = extension === 'csv' || extension === 'tsv' || extension === 'txt';

    if (!isExcel && !isTxtOrCsv) {
      setFileError('Unsupported file type. Please upload an Excel (.xlsx, .xls), CSV, TSV, or TXT file.');
      return;
    }

    setUploadedFileName(file.name);
    // Format filesize
    const sizeInKb = file.size / 1024;
    setUploadedFileSize(sizeInKb > 1024 ? `${(sizeInKb / 1024).toFixed(1)} MB` : `${sizeInKb.toFixed(0)} KB`);

    const reader = new FileReader();

    if (isExcel) {
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          
          // Convert sheet to tab-separated text to integrate directly with our smart mapping preview!
          const tsvContent = XLSX.utils.sheet_to_txt(worksheet);
          setPasteText(tsvContent);
        } catch (err) {
          console.error(err);
          setFileError('Failed to parse Excel file rows. Please check file integrity.');
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      reader.onload = (e) => {
        try {
          const text = e.target?.result as string;
          setPasteText(text);
        } catch (err) {
          console.error(err);
          setFileError('Failed to read text file contents.');
        }
      };
      reader.readAsText(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processUploadedFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processUploadedFile(e.target.files[0]);
    }
  };

  const clearFile = () => {
    setUploadedFileName('');
    setUploadedFileSize('');
    setPasteText('');
    setFileError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleParseSubmit = () => {
    if (!pasteText.trim()) return;
    const students = parsePastedText(pasteText, options);
    onParsed(students);
  };

  return (
    <div className="bg-white rounded border border-slate-200 p-5 shadow-xs space-y-5" id="paste-uploader-component">
      
      {/* Header and Smart Tab Selectors */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-0.5">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5" id="uploader-headline">
            <Clipboard size={16} className="text-blue-500 animate-pulse" />
            Smart Students Roster Importer
          </h3>
          <p className="text-xs text-slate-500">
            Select an Excel file, drop a CSV, or paste tabular spreadsheet rows directly.
          </p>
        </div>

        {/* Tab Buttons */}
        <div className="flex items-center bg-slate-100 p-1 rounded-md" id="uploader-tabs">
          <button
            onClick={() => {
              setActiveTab('upload');
              clearFile();
            }}
            className={`px-3 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'upload' 
                ? 'bg-white text-blue-600 shadow-xs' 
                : 'text-slate-600 hover:text-slate-800'
            }`}
          >
            <Upload size={13} />
            File Uploader
          </button>
          <button
            onClick={() => {
              setActiveTab('paste');
              clearFile();
            }}
            className={`px-3 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'paste' 
                ? 'bg-white text-blue-600 shadow-xs' 
                : 'text-slate-600 hover:text-slate-800'
            }`}
          >
            <Clipboard size={13} />
            Paste Cells / Text
          </button>
        </div>
      </div>

      {/* Main Tab Space */}
      <div className="space-y-2">
        {activeTab === 'upload' ? (
          /* Tab A: Drag and Drop Spreadsheet Area */
          <div className="space-y-3">
            {!uploadedFileName ? (
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center space-y-3 ${
                  isDragging 
                    ? 'border-blue-500 bg-blue-50/50' 
                    : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-355'
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileInputChange}
                  accept=".xlsx,.xls,.csv,.tsv,.txt"
                  className="hidden"
                />
                <div className="p-3 bg-blue-50 text-blue-600 rounded-full">
                  <Upload size={22} className="animate-bounce" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-700">
                    Drag and drop your spreadsheet file here
                  </p>
                  <p className="text-[11px] text-slate-450">
                    Supports <span className="font-semibold text-slate-600">Microsoft Excel (.xlsx, .xls)</span>, <span className="font-semibold text-slate-600">CSV</span>, <span className="font-semibold text-slate-600">TSV</span>, or <span className="font-semibold text-slate-600">TXT</span>
                  </p>
                </div>
                <span className="text-[10px] bg-white border border-slate-200 rounded px-2.5 py-1 text-slate-500 font-semibold hover:border-slate-300 transition-colors">
                  Browse Files
                </span>
              </div>
            ) : (
              /* If file loaded: display file status badge card */
              <div className="p-4 bg-emerald-50/40 border border-emerald-150 rounded-lg flex items-center justify-between gap-4 animate-fade-in">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-emerald-500 text-white rounded">
                    <FileSpreadsheet size={20} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 leading-tight truncate max-w-[250px] sm:max-w-md">
                      {uploadedFileName}
                    </h4>
                    <p className="text-[10px] text-slate-450 mt-0.5">
                      File Size: <span className="font-bold text-slate-600">{uploadedFileSize}</span> • Loaded Successfully
                    </p>
                  </div>
                </div>
                <button
                  onClick={clearFile}
                  className="p-1 px-2 border border-slate-200 hover:border-red-200 text-slate-400 hover:text-red-500 hover:bg-red-50/50 bg-white rounded text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                  title="Remove file"
                  id="btn-remove-file"
                >
                  <X size={13} />
                  <span>Clear</span>
                </button>
              </div>
            )}

            {fileError && (
              <div className="p-3 bg-red-50 border border-red-150 rounded flex items-center gap-2" id="file-error-alert">
                <AlertCircle size={14} className="text-red-650 shrink-0" />
                <p className="text-[11px] text-red-700 font-medium leading-normal">{fileError}</p>
              </div>
            )}
          </div>
        ) : (
          /* Tab B: The Classic Paste Area Textarea */
          <textarea
            rows={7}
            id="textarea-raw-paste"
            placeholder="Course Information&#10;Course Title: Introduction to Computing&#10;Term: Summer 2026&#10;...&#10;Student Name	Email&#10;Jerry Jaguar	jag123@stu.southtexascollege.edu&#10;Jesus J. Alvarez	jalva504@stu.southtexascollege.edu"
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            className="w-full font-mono text-xs p-3 border border-slate-200 rounded focus:border-blue-500 focus:outline-hidden bg-slate-50 placeholder:text-slate-400 focus:bg-white transition-all whitespace-pre"
          />
        )}

        {/* Real-time Status Alert Banner (both file parser and paste area use this) */}
        {pasteText.trim() && uploadStatus && (
          <div className="p-3 bg-blue-50 border border-blue-150 rounded flex items-start gap-2.5 animate-fade-in" id="upload-status-info">
            <CheckCircle2 size={14} className="text-blue-600 shrink-0 mt-0.5" />
            <p className="text-[11px] text-blue-700 leading-normal font-medium">{uploadStatus}</p>
          </div>
        )}
      </div>

      {/* Advanced dynamic mapping menu - shown automatically when pasteText contains elements */}
      {pasteText.trim() && (
        <div className="border border-slate-150 rounded-md p-4 bg-slate-50/50 space-y-4 animate-fade-in" id="parser-advanced-options">
          <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
            <div className="flex items-center gap-1.5 text-slate-700">
              <Settings size={13} />
              <span className="text-[11px] font-bold uppercase tracking-wider">Dynamic Column Settings</span>
            </div>
            <span className="text-[9px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-bold font-mono">
              Auto-tuning enabled
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {/* Delimiter Selection */}
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600">Delimiter</label>
              <select
                id="select-delimiter"
                value={options.delimiter}
                onChange={(e: any) => setOptions(prev => ({ ...prev, delimiter: e.target.value }))}
                className="w-full p-1.5 bg-white border border-slate-200 rounded text-xs text-slate-700 focus:outline-hidden"
              >
                <option value="auto">Auto-Detect</option>
                <option value="tab">Tab (Excel Sheet)</option>
                <option value="comma">Comma (CSV)</option>
                <option value="semicolon">Semicolon</option>
              </select>
            </div>

            {/* Combined Name Column Toggle */}
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600">Name Layout</label>
              <select
                id="select-name-layout"
                value={options.mapFullName >= 0 ? "combined" : "separate"}
                onChange={(e) => {
                  const val = e.target.value;
                  setOptions(prev => ({
                    ...prev,
                    mapFullName: val === "combined" ? 0 : -1,
                    mapFirstName: val === "separate" ? 0 : -1,
                    mapLastName: val === "separate" ? 1 : -1
                  }));
                }}
                className="w-full p-1.5 bg-white border border-slate-200 rounded text-xs text-slate-700 focus:outline-hidden"
              >
                <option value="separate">Separate First & Last Names</option>
                <option value="combined">Combined / Single Full Name</option>
              </select>
            </div>

            {/* User ID Mapping Column */}
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600">User ID Column</label>
              <select
                id="select-map-userid"
                value={options.mapUserId}
                onChange={(e) => setOptions(prev => ({ ...prev, mapUserId: parseInt(e.target.value) }))}
                className="w-full p-1.5 bg-white border border-slate-200 rounded text-xs text-slate-700 focus:outline-hidden font-medium"
              >
                {columnsPreview.map((col, idx) => (
                  <option key={idx} value={idx}>{col}</option>
                ))}
              </select>
            </div>

            {/* Dynamic Name Columns */}
            {options.mapFullName >= 0 ? (
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">Full Name Column</label>
                <select
                  id="select-map-fullname"
                  value={options.mapFullName}
                  onChange={(e) => setOptions(prev => ({ ...prev, mapFullName: parseInt(e.target.value) }))}
                  className="w-full p-1.5 bg-white border border-slate-200 rounded text-xs text-slate-700 focus:outline-hidden"
                >
                  {columnsPreview.map((col, idx) => (
                    <option key={idx} value={idx}>{col}</option>
                  ))}
                </select>
              </div>
            ) : (
              <>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-600">First Name Col</label>
                  <select
                    id="select-map-firstname"
                    value={options.mapFirstName}
                    onChange={(e) => setOptions(prev => ({ ...prev, mapFirstName: parseInt(e.target.value) }))}
                    className="w-full p-1.5 bg-white border border-slate-200 rounded text-xs text-slate-700 focus:outline-hidden"
                  >
                    {columnsPreview.map((col, idx) => (
                      <option key={idx} value={idx}>{col}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-600">Last Name Col</label>
                  <select
                    id="select-map-lastname"
                    value={options.mapLastName}
                    onChange={(e) => setOptions(prev => ({ ...prev, mapLastName: parseInt(e.target.value) }))}
                    className="w-full p-1.5 bg-white border border-slate-200 rounded text-xs text-slate-700 focus:outline-hidden"
                  >
                    {columnsPreview.map((col, idx) => (
                      <option key={idx} value={idx}>{col}</option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>

          {/* Email Domain Suffix Extension Option */}
          <div className="pt-3.5 border-t border-slate-200/60 flex items-center gap-2.5">
            <input
              type="checkbox"
              id="checkbox-append-domain"
              checked={!!options.appendSTCExtension}
              onChange={(e) => setOptions(prev => ({ ...prev, appendSTCExtension: e.target.checked }))}
              className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500 bg-white cursor-pointer"
            />
            <label htmlFor="checkbox-append-domain" className="text-xs font-semibold text-slate-700 cursor-pointer select-none flex flex-wrap items-center gap-1.5 leading-normal">
              Auto-append <span className="font-mono text-[10px] bg-blue-50 text-blue-600 px-1 py-0.5 rounded font-bold border border-blue-100">@stu.southtexascollege.edu</span> domain suffix if cell contains only a student ID / username (no "@" domain present)
            </label>
          </div>

          {/* Row Preview Block */}
          {rowsPreview.length > 0 && (
            <div className="space-y-1.5" id="grid-preview-container">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Real-Time Data Row Previews</span>
              <div className="border border-slate-200 rounded overflow-x-auto bg-white">
                <table className="w-full text-left text-[10px] font-mono border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200">
                      {columnsPreview.map((col, idx) => (
                        <th key={idx} className="p-1 px-2 border-r border-slate-200 text-slate-500 font-bold whitespace-nowrap">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rowsPreview.map((row, rIdx) => (
                      <tr key={rIdx} className="border-b border-slate-150 hover:bg-slate-50 transition-colors">
                        {columnsPreview.map((_, cIdx) => (
                          <td key={cIdx} className="p-1 px-2 border-r border-slate-150 text-slate-600 truncate max-w-[150px]">
                            {row[cIdx] || <span className="text-slate-350 italic">empty</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Upload button */}
      <button
        onClick={handleParseSubmit}
        id="btn-trigger-parse-uploaded"
        disabled={!pasteText.trim()}
        className="w-full py-2.5 bg-blue-600 hover:bg-blue-750 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white rounded text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-[0.99]"
      >
        <span>Upload & Process Students List</span>
        <ChevronRight size={14} />
      </button>
    </div>
  );
}
