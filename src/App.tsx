import { useState, useEffect } from 'react';
import { ClipboardList, CheckCircle2, AlertCircle, Info, GraduationCap } from 'lucide-react';
import { Student } from './types';
import ManualEntryForm from './components/ManualEntryForm';
import PasteArea from './components/PasteArea';
import StudentTable from './components/StudentTable';

export default function App() {
  const [students, setStudents] = useState<Student[]>([]);
  const [pendingStudents, setPendingStudents] = useState<Student[] | null>(null);
  
  // Notification banner
  const [notification, setNotification] = useState<{
    msg: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);

  // Load from LocalStorage
  useEffect(() => {
    try {
      const cached = localStorage.getItem('active_students_roster');
      if (cached) {
        setStudents(JSON.parse(cached));
      }
    } catch (e) {
      console.error("Failed to load students cache:", e);
    }
  }, []);

  // Save to LocalStorage
  const saveStudents = (updatedList: Student[]) => {
    setStudents(updatedList);
    try {
      localStorage.setItem('active_students_roster', JSON.stringify(updatedList));
    } catch (e) {
      console.error("Failed to persist students cache:", e);
    }
  };

  const showNotification = (msg: string, type: 'success' | 'error' | 'info') => {
    setNotification({ msg, type });
    // Auto clear notification
    setTimeout(() => {
      setNotification(prev => (prev?.msg === msg ? null : prev));
    }, 4500);
  };

  const handleClearAll = () => {
    saveStudents([]);
    showNotification('Student template cleared successfully.', 'info');
  };

  // Resolve import choice (Append vs. Replace)
  const handleImportResolve = (parsed: Student[], shouldAppend: boolean) => {
    if (shouldAppend) {
      // Avoid duplicate User IDs
      const existingUserIds = new Set(students.map(s => s.userId.toLowerCase()));
      const filteredNew = parsed.filter(s => !existingUserIds.has(s.userId.toLowerCase()));
      
      const combined = [...students, ...filteredNew];
      saveStudents(combined);
      
      const skippedCount = parsed.length - filteredNew.length;
      if (skippedCount > 0) {
        showNotification(
          `Appended ${filteredNew.length} student(s). Skipped ${skippedCount} items because of matching User IDs.`,
          'success'
        );
      } else {
        showNotification(`Successfully appended ${parsed.length} student(s) to the list.`, 'success');
      }
    } else {
      // Replace Entire list
      saveStudents(parsed);
      showNotification(`Replaced roster with ${parsed.length} newly parsed student(s).`, 'success');
    }
  };

  // Handles raw block of paste uploader rows
  const handleStudentsUploaded = (parsed: Student[]) => {
    if (parsed.length === 0) {
      showNotification('No rows found. Please verify your pasted text layout.', 'error');
      return;
    }

    if (students.length > 0) {
      setPendingStudents(parsed);
    } else {
      handleImportResolve(parsed, false);
    }
  };

  // Add individual student manually
  const handleAddStudent = (newStudent: Student) => {
    // Avoid redundant User IDs
    const exists = students.some(s => s.userId.toLowerCase() === newStudent.userId.toLowerCase());
    if (exists) {
      showNotification(`A student with credentials/email "${newStudent.userId}" is already registered.`, 'error');
      return;
    }
    const combined = [newStudent, ...students];
    saveStudents(combined);
    showNotification(`Added ${newStudent.firstName} successfully.`, 'success');
  };

  // Update inline record
  const handleUpdateStudent = (updatedStudent: Student) => {
    const combined = students.map(s => s.id === updatedStudent.id ? updatedStudent : s);
    saveStudents(combined);
  };

  // Delete individual item
  const handleDeleteStudent = (id: string) => {
    const combined = students.filter(s => s.id !== id);
    saveStudents(combined);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center">
      
      {/* Top Notification Toast banner bar */}
      {notification && (
        <div 
          className={`fixed top-4 right-4 z-50 p-3.5 rounded-lg border shadow-lg flex items-start gap-2.5 max-w-sm w-80 animate-fade-in ${
            notification.type === 'success' 
              ? 'bg-emerald-50 border-emerald-150 text-emerald-800' 
              : notification.type === 'error'
              ? 'bg-red-50 border-red-150 text-red-800'
              : 'bg-blue-50 border-blue-150 text-blue-800'
          }`}
          id="status-toast-alert"
        >
          <div className="shrink-0 mt-0.5">
            {notification.type === 'success' && <CheckCircle2 size={16} />}
            {notification.type === 'error' && <AlertCircle size={16} />}
            {notification.type === 'info' && <Info size={16} />}
          </div>
          <div className="space-y-0.5">
            <p className="text-xs font-semibold">{notification.msg}</p>
          </div>
        </div>
      )}

      {/* Main Container Header */}
      <header className="w-full bg-white border-b border-slate-200 py-4 px-6 md:px-12 flex justify-between items-center shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="bg-blue-600 text-white p-2 rounded">
            <GraduationCap size={20} />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-800 tracking-tight">Roster Smart-Uploader</h1>
            <p className="text-[10px] text-slate-500 font-mono">Excel & Google Sheets copy-paste companion</p>
          </div>
        </div>
        <div className="text-right text-[10px] text-slate-400 font-mono hidden sm:block">
          <span>Active Roster Persistent Cache</span>
        </div>
      </header>

      {/* Main Workspace Frame */}
      <main className="w-full max-w-7xl px-4 py-6 md:py-10 grid grid-cols-1 gap-6 md:px-8">
        
        {/* Paste spreadsheet section */}
        <div className="w-full">
          <PasteArea onParsed={handleStudentsUploaded} />
        </div>

        {/* List & Manual Forms */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
          
          {/* Column A: Manual form */}
          <div className="lg:col-span-1">
            <ManualEntryForm onAddStudent={handleAddStudent} />
          </div>

          {/* Column B: Active roster list */}
          <div className="lg:col-span-3">
            <StudentTable 
              students={students}
              onUpdateStudent={handleUpdateStudent}
              onDeleteStudent={handleDeleteStudent}
              onClearAll={handleClearAll}
              showNotification={showNotification}
            />
          </div>

        </div>

      </main>

      {/* Footer credits info */}
      <footer className="w-full border-t border-slate-200 mt-auto bg-white py-4 text-center text-[11px] text-slate-400 font-medium">
        <div className="max-w-7xl mx-auto px-4">
          <p>© 2026 Roster Smart-Uploader. Built for teachers, educators, and course administration workflows.</p>
        </div>
      </footer>

      {/* Smart Import Choice Dialog Modal */}
      {pendingStudents && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4" id="import-modal-overlay">
          <div className="bg-white rounded-lg border border-slate-200 p-6 max-w-md w-full shadow-xl space-y-4 animate-fade-in">
            <div className="flex items-start gap-4">
              <div className="bg-blue-50 text-blue-600 p-3 rounded-full shrink-0">
                <ClipboardList size={20} />
              </div>
              <div className="space-y-1">
                <h4 className="font-bold text-slate-800 text-sm">Handle Incoming Students?</h4>
                <p className="text-xs text-slate-650 leading-normal">
                  You currently have <span className="font-bold text-slate-800">{students.length} student(s)</span> loaded in your roster. You are importing <span className="font-bold text-blue-600">{pendingStudents.length} row(s)</span>.
                </p>
              </div>
            </div>
            
            <div className="p-3 bg-slate-50 border border-slate-150 rounded text-[11px] text-slate-600 space-y-2 leading-relaxed">
              <p>
                • <strong className="text-slate-800">Append Rows:</strong> Joins incoming records list to your active roster and filters out redundant user ID credentials/emails.
              </p>
              <p>
                • <strong className="text-slate-800">Replace List:</strong> Overwrites your active roster entirely with the newly parsed list.
              </p>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingStudents(null)}
                className="w-full sm:w-auto px-4 py-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 rounded text-xs font-semibold cursor-pointer transition-colors"
              >
                Cancel Import
              </button>
              <button
                type="button"
                onClick={() => {
                  handleImportResolve(pendingStudents, false); // Replace
                  setPendingStudents(null);
                }}
                className="w-full sm:w-auto px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-semibold cursor-pointer transition-colors"
                id="modal-replace-list-btn"
              >
                Replace List
              </button>
              <button
                type="button"
                onClick={() => {
                  handleImportResolve(pendingStudents, true); // Append
                  setPendingStudents(null);
                }}
                className="w-full sm:w-auto px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold cursor-pointer transition-colors"
                id="modal-append-rows-btn"
              >
                Append Rows
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
