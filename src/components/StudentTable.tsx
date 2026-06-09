import { useState } from 'react';
import { Search, Edit2, Trash2, Check, X, AlertCircle, Copy, FileSpreadsheet, Trash, FileText } from 'lucide-react';
import { Student } from '../types';

interface StudentTableProps {
  students: Student[];
  onUpdateStudent: (student: Student) => void;
  onDeleteStudent: (id: string) => void;
  onClearAll: () => void;
  showNotification: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export default function StudentTable({
  students,
  onUpdateStudent,
  onDeleteStudent,
  onClearAll,
  showNotification
}: StudentTableProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showCsvPreview, setShowCsvPreview] = useState(false);

  // Inline edit state
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editUserId, setEditUserId] = useState('');

  const startEdit = (student: Student) => {
    setEditingId(student.id);
    setEditFirstName(student.firstName);
    setEditLastName(student.lastName);
    setEditUserId(student.userId);
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const saveEdit = (id: string) => {
    if (!editFirstName.trim() || !editUserId.trim()) {
      showNotification('First Name and User ID cannot be blank.', 'error');
      return;
    }
    onUpdateStudent({
      id,
      firstName: editFirstName.trim(),
      lastName: editLastName.trim(),
      userId: editUserId.trim()
    });
    setEditingId(null);
    showNotification('Student record updated successfully.', 'success');
  };

  // Export/Copy features
  const copyToClipboard = () => {
    if (students.length === 0) return;
    const tsvContent = students
      .map(s => `${s.firstName}\t${s.lastName}\t${s.userId}`)
      .join('\n');
    
    navigator.clipboard.writeText(tsvContent)
      .then(() => showNotification('Copied student list to clipboard in TSV format!', 'success'))
      .catch(() => showNotification('Could not copy list to clipboard.', 'error'));
  };

  const exportCSV = () => {
    if (students.length === 0) return;
    const header = 'First Name,Last Name,User ID\n';
    const csvContent = students
      .map(s => `"${s.firstName}","${s.lastName}","${s.userId}"`)
      .join('\n');
    
    const blob = new Blob([header + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'students_roster.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showNotification('Student roster downloaded successfully.', 'success');
  };

  const filteredStudents = students.filter(s => {
    const term = searchTerm.toLowerCase();
    return (
      s.firstName.toLowerCase().includes(term) ||
      s.lastName.toLowerCase().includes(term) ||
      s.userId.toLowerCase().includes(term)
    );
  });

  return (
    <div className="bg-white rounded border border-slate-200 shadow-xs overflow-hidden" id="student-table-container">
      {/* Clear Confirmation Modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4" id="clear-confirm-modal-overlay">
          <div className="bg-white rounded-lg border border-slate-200 p-5 max-w-sm w-full shadow-xl space-y-4 animate-fade-in animate-duration-250">
            <div className="flex items-start gap-3">
              <div className="bg-red-50 text-red-650 p-2 rounded-full mt-0.5 shrink-0">
                <Trash2 size={18} />
              </div>
              <div className="space-y-1">
                <h4 className="font-bold text-slate-800 text-sm">Clear Template?</h4>
                <p className="text-xs text-slate-500 leading-normal">
                  Are you sure you want to delete all student records from your active list? This action cannot be undone.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="px-3.5 py-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 rounded text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setShowClearConfirm(false);
                }}
                className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-semibold cursor-pointer"
                id="modal-confirm-clear-btn"
              >
                Yes, Clear All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header and Actions bar */}
      <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap justify-between items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Active Students Roster</span>
          <span className="bg-blue-100 text-blue-700 text-[10px] font-bold px-2 py-0.5 rounded-full" id="student-count-badge">
            {students.length} record(s) loaded
          </span>
        </div>

        {students.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowCsvPreview(!showCsvPreview)}
              className={`text-xs border transition-colors py-1.5 px-2.5 rounded font-semibold cursor-pointer flex items-center gap-1 ${
                showCsvPreview
                  ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
              }`}
              title="Toggle Live CSV Preview on screen"
              id="btn-toggle-csv-preview"
            >
              <FileText size={13} /> {showCsvPreview ? 'Hide CSV Preview' : 'Show CSV Preview'}
            </button>
            <button
              onClick={copyToClipboard}
              className="text-xs bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 transition-colors py-1.5 px-2.5 rounded font-semibold cursor-pointer flex items-center gap-1"
              title="Copy list as tab-separated values"
              id="btn-copy-roster"
            >
              <Copy size={13} /> Copy TSV
            </button>
            <button
              onClick={exportCSV}
              className="text-xs bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 transition-colors py-1.5 px-2.5 rounded font-semibold cursor-pointer flex items-center gap-1"
              title="Export to CSV Spreadsheet"
              id="btn-export-csv"
            >
              <FileSpreadsheet size={13} /> Export CSV
            </button>
            <button
              onClick={() => setShowClearConfirm(true)}
              className="text-xs bg-red-50 hover:bg-red-100 text-red-650 border border-red-100 transition-colors py-1.5 px-2.5 rounded font-semibold cursor-pointer flex items-center gap-1"
              id="clear-all-students-btn"
            >
              <Trash size={13} /> Clear All
            </button>
          </div>
        )}
      </div>

      {showCsvPreview && students.length > 0 && (
        <div className="p-4 bg-slate-900 border-b border-slate-850 text-white space-y-2.5 animate-fade-in" id="csv-preview-pane">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="p-1 px-1.5 bg-blue-500/10 text-blue-400 border border-blue-500/25 rounded">
                <FileText size={13} />
              </span>
              <div>
                <h4 className="text-xs font-bold leading-none text-slate-100 font-sans">Live CSV Stream Preview</h4>
                <p className="text-[10px] text-slate-450 mt-1">Direct representation of active students formatted as RFC 4180 standard CSV.</p>
              </div>
            </div>
            <button
              onClick={() => {
                const csvStr = students.map(s => `"${(s.firstName || '').replace(/"/g, '""')}","${(s.lastName || '').replace(/"/g, '""')}","${(s.userId || '').replace(/"/g, '""')}"`).join('\n');
                const header = 'First Name,Last Name,User ID\n';
                navigator.clipboard.writeText(header + csvStr)
                  .then(() => showNotification('Copied live CSV text stream to clipboard!', 'success'))
                  .catch(() => showNotification('Could not copy CSV stream.', 'error'));
              }}
              className="text-[10px] bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 hover:border-slate-600 transition-all py-1 px-2.5 rounded font-semibold cursor-pointer flex items-center gap-1 active:scale-95"
              title="Copy CSV to Clipboard"
              id="btn-copy-live-csv"
            >
              <Copy size={11} /> Copy Raw CSV
            </button>
          </div>
          <div className="bg-slate-950 border border-slate-800/80 rounded p-3 max-h-40 overflow-y-auto font-mono text-[10.5px] text-emerald-400 whitespace-pre scrollbar-thin select-all">
{`First Name,Last Name,User ID
` + students.map(s => `"${s.firstName.replace(/"/g, '""')}","${(s.lastName || '').replace(/"/g, '""')}","${s.userId.replace(/"/g, '""')}"`).join('\n')}
          </div>
        </div>
      )}

      {students.length > 0 ? (
        <div className="divide-y divide-slate-200/80">
          {/* Quick Search Filtering bar */}
          <div className="p-3 bg-white flex items-center border-b border-slate-100">
            <div className="relative w-full max-w-sm">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 pointer-events-none">
                <Search size={14} />
              </span>
              <input
                type="text"
                id="input-roster-search"
                placeholder="Filter loaded list (by name or username)..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs pl-9 pr-3 py-1.5 border border-slate-200 rounded focus:border-blue-500 focus:outline-hidden transition-colors"
              />
            </div>
          </div>

          {/* Table display */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/50 text-slate-600 font-bold border-b border-slate-200 text-[11px] uppercase tracking-wider">
                  <th className="p-3 pl-4">First Name</th>
                  <th className="p-3">Last Name</th>
                  <th className="p-3">User ID / Email / Username</th>
                  <th className="p-3 text-right pr-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 select-none">
                {filteredStudents.length > 0 ? (
                  filteredStudents.map(student => (
                    <tr
                      key={student.id}
                      className={`hover:bg-slate-50/65 transition-colors ${editingId === student.id ? 'bg-blue-50/30' : ''}`}
                    >
                      {editingId === student.id ? (
                        <>
                          <td className="p-2 pl-4">
                            <input
                              type="text"
                              value={editFirstName}
                              onChange={(e) => setEditFirstName(e.target.value)}
                              className="w-full text-xs p-1.5 px-2 border border-blue-400 rounded focus:outline-hidden focus:bg-white"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={editLastName}
                              onChange={(e) => setEditLastName(e.target.value)}
                              className="w-full text-xs p-1.5 px-2 border border-blue-400 rounded focus:outline-hidden focus:bg-white"
                            />
                          </td>
                          <td className="p-2" colSpan={1}>
                            <input
                              type="text"
                              value={editUserId}
                              onChange={(e) => setEditUserId(e.target.value)}
                              className="w-full text-xs p-1.5 px-2 border border-blue-400 rounded focus:outline-hidden focus:bg-white font-mono"
                            />
                          </td>
                          <td className="p-2 text-right pr-4 whitespace-nowrap">
                            <div className="flex justify-end gap-1">
                              <button
                                onClick={() => saveEdit(student.id)}
                                className="p-1 px-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-[10px] font-bold cursor-pointer flex items-center gap-1"
                                title="Save changes"
                              >
                                <Check size={11} /> Save
                              </button>
                              <button
                                onClick={cancelEdit}
                                className="p-1 px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded text-[10px] font-bold cursor-pointer flex items-center gap-1"
                                title="Cancel edit"
                              >
                                <X size={11} /> Cancel
                              </button>
                            </div>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="p-3 pl-4 text-slate-800 font-semibold">{student.firstName}</td>
                          <td className="p-3 text-slate-800 font-semibold">{student.lastName || <span className="text-slate-350 italic">None</span>}</td>
                          <td className="p-3 text-slate-600 font-mono text-[11px] font-medium">{student.userId}</td>
                          <td className="p-3 text-right pr-4 whitespace-nowrap">
                            <div className="flex justify-end gap-1.5">
                              <button
                                onClick={() => startEdit(student)}
                                className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                                title="Edit student record"
                              >
                                <Edit2 size={13} />
                              </button>
                              <button
                                onClick={() => {
                                  onDeleteStudent(student.id);
                                  showNotification('Student record removed.', 'info');
                                }}
                                className="p-1.5 text-slate-500 hover:text-red-650 hover:bg-red-50 rounded transition-colors cursor-pointer"
                                title="Delete student record"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="p-8 text-center text-slate-450 text-[11px]">
                      No records match "<span className="font-semibold">{searchTerm}</span>" helper filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="p-12 text-center text-slate-400 space-y-2 flex flex-col items-center justify-center">
          <AlertCircle size={28} className="text-slate-300 animate-bounce" />
          <p className="text-xs font-semibold text-slate-500">Your student roster is currently empty</p>
          <p className="text-[10px] text-slate-400 max-w-xs leading-normal">
            Quickly add a student using the left panel or copy-paste columns from spreadsheets and uploader tools above.
          </p>
        </div>
      )}
    </div>
  );
}
