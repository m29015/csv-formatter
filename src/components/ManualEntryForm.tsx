import { useState } from 'react';
import { Plus, User, Mail } from 'lucide-react';
import { Student } from '../types';
import { cleanUserId, splitFullName, formatNameComponent } from '../utils/parser';

interface ManualEntryFormProps {
  onAddStudent: (student: Student) => void;
}

export default function ManualEntryForm({ onAddStudent }: ManualEntryFormProps) {
  const [fullNameInput, setFullNameInput] = useState('');
  const [userIdInput, setUserIdInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullNameInput.trim()) return;

    // Parse full name to first and last name
    const cleanedUid = cleanUserId(userIdInput);
    const { fn, ln } = splitFullName(fullNameInput, cleanedUid);

    onAddStudent({
      id: Math.random().toString(36).substring(2, 9),
      firstName: formatNameComponent(fn),
      lastName: formatNameComponent(ln),
      userId: cleanedUid || `usr_${Math.random().toString(36).substring(2, 6)}`
    });

    setFullNameInput('');
    setUserIdInput('');
  };

  return (
    <div className="bg-white rounded border border-slate-200 p-5 shadow-xs" id="manual-student-form">
      <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-1.5" id="form-heading">
        <Plus size={16} className="text-blue-500" />
        Quick Add Student
      </h3>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            Student Full Name
          </label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 pointer-events-none">
              <User size={14} />
            </span>
            <input
              type="text"
              required
              id="input-full-name"
              placeholder="e.g. Jaguar, Jerry or Jerry Jaguar"
              value={fullNameInput}
              onChange={(e) => setFullNameInput(e.target.value)}
              className="w-full text-xs pl-9 pr-3 py-2 border border-slate-200 rounded focus:border-blue-500 focus:outline-hidden transition-colors"
            />
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Accepts both <code className="bg-slate-100 px-1 rounded">Last, First</code> or <code className="bg-slate-100 px-1 rounded">First Last</code> formats.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            User ID / Username / Email
          </label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 pointer-events-none">
              <Mail size={14} />
            </span>
            <input
               type="text"
               id="input-user-id"
               placeholder="e.g. jag123 or jag123@stu.college.edu"
               value={userIdInput}
               onChange={(e) => setUserIdInput(e.target.value)}
               className="w-full text-xs pl-9 pr-3 py-2 border border-slate-200 rounded focus:border-blue-500 focus:outline-hidden transition-colors"
             />
          </div>
        </div>

        <button
          type="submit"
          id="btn-add-student-manually"
          className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <Plus size={14} /> Add Student Record
        </button>
      </form>
    </div>
  );
}
