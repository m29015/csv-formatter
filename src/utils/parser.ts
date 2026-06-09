import { Student, ParseOptions } from '../types';

/**
 * Clean and normalize a username / user ID / email
 */
export function cleanUserId(userId: string): string {
  if (!userId) return '';
  // Normalizes by removing spaces and lowercasing
  const trimmed = userId.trim().toLowerCase();
  // If it's a full email or contains @, we might preserve it or extract the email username part
  // Let's keep the full identifier but trimmed and cleaned up of any brackets
  return trimmed.replace(/[<>()[\]\\,;:\s"]/g, '');
}

/**
 * Format a name component to Title Case
 */
export function formatNameComponent(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '';
  return trimmed
    .split(/[\s-]+/)
    .map(word => {
      if (!word) return '';
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

/**
 * Formats a full name given first and last name components
 */
export function formatFullName(fn: string, ln: string): string {
  const cleanFn = formatNameComponent(fn);
  const cleanLn = formatNameComponent(ln);
  if (cleanFn && cleanLn) return `${cleanFn} ${cleanLn}`;
  return cleanFn || cleanLn || 'Unknown';
}

/**
 * Clears middle name or initials if they're stuck in a string
 */
export function cleanMiddleNameAndInitial(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 1) return name;
  // If the middle parts look like initials or single letters, skip them
  const filtered = parts.filter((part, idx) => {
    if (idx === 0 || idx === parts.length - 1) return true;
    // Keep it if it doesn't look like an initial (more than 2 chars & no period)
    return part.length > 2 && !part.endsWith('.');
  });
  return filtered.join(' ');
}

/**
 * Scores candidate combinations of first and last name against a user ID/email hint.
 * Helps auto-detect the proper ordering for ambiguous strings.
 * For example, if name is "Jaguar, Jerry" and email is "jag123",
 * Candidate 1 (fn = "Jerry", ln = "Jaguar") is a match because jag starts with j + jag.
 * Candidate 2 (fn = "Jaguar", ln = "Jerry") would be jag + jer which doesn't match.
 */
function scoreCandidate(fn: string, ln: string, userId: string): number {
  if (!userId) return 0;
  const normId = userId.toLowerCase().trim().split('@')[0];
  const normFn = fn.toLowerCase().trim().replace(/[^a-z]/g, '');
  const normLn = ln.toLowerCase().trim().replace(/[^a-z]/g, '');
  
  if (!normId || (!normFn && !normLn)) return 0;
  
  let score = 0;
  const fnInitial = normFn.slice(0, 1);
  
  // Pattern 1: fnInitial + last name prefix (e.g. jdoe, dalva)
  if (fnInitial && normLn) {
    for (let len = Math.min(normLn.length, 6); len >= 2; len--) {
      const combined = fnInitial + normLn.slice(0, len);
      if (normId.startsWith(combined)) {
        score += (10 + len);
        break;
      }
    }
  }
  
  // Pattern 2: fnInitial + divider + last name (e.g. j.doe, j_doe)
  if (fnInitial && normLn && (normId.startsWith(fnInitial + normLn) || normId.startsWith(fnInitial + '.' + normLn) || normId.startsWith(fnInitial + '_' + normLn))) {
    score += 15;
  }

  // Pattern 3: fn + ln (e.g. johndoe, john.doe)
  if (normFn && normLn) {
    if (normId.startsWith(normFn + normLn) || normId.startsWith(normFn + '.' + normLn) || normId.startsWith(normFn + '_' + normLn)) {
      score += 25;
    }
  }

  // Pattern 4: ln + fnInitial (e.g. doej, alvadd)
  if (normLn && fnInitial) {
    for (let len = Math.min(normLn.length, 6); len >= 2; len--) {
      const combined = normLn.slice(0, len) + fnInitial;
      if (normId.startsWith(combined)) {
         score += (8 + len);
         break;
      }
    }
  }

  // Overlap scoring
  if (normFn && normId.includes(normFn.slice(0, 3))) score += 5;
  if (normLn && normId.includes(normLn.slice(0, 3))) score += 5;
  
  return score;
}

/**
 * Smart-splits a full name into a first name and last name
 * Uses an optional user ID hint to intelligently resolve First/Last order
 */
export function splitFullName(fullName: string, userIdHint?: string): { fn: string; ln: string } {
  const clean = fullName.trim();
  if (!clean) return { fn: '', ln: '' };

  const cleanCandidate = (raw: string): string => {
    const p = raw.trim().split(/\s+/).filter(Boolean);
    return p.length > 0 ? p[0] : '';
  };

  // If there's a comma (e.g. "Alvarez, Destiny"), traditionally it's "Last, First"
  if (clean.includes(',')) {
    const commaParts = clean.split(',');
    if (commaParts.length >= 2) {
      const part1 = commaParts[0].trim();
      const part2 = commaParts.slice(1).join(' ').trim();

      // Candidate 1: part2 is first name, part1 is last name ("Last, First")
      const cand1Fn = cleanCandidate(part2);
      const cand1Ln = part1;

      // Candidate 2: part1 is first name, part2 is last name ("First, Last")
      const cand2Fn = cleanCandidate(part1);
      const cand2Ln = part2;

      if (userIdHint) {
        const score1 = scoreCandidate(cand1Fn, cand1Ln, userIdHint);
        const score2 = scoreCandidate(cand2Fn, cand2Ln, userIdHint);
        if (score2 > score1) {
          return { fn: cand2Fn, ln: cand2Ln };
        }
      }

      return { fn: cand1Fn, ln: cand1Ln };
    }
  }

  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return { fn: parts[0], ln: '' };
  }
  
  if (parts.length === 2) {
    const cand1Fn = parts[0];
    const cand1Ln = parts[1];

    const cand2Fn = parts[1];
    const cand2Ln = parts[0];

    if (userIdHint) {
      const score1 = scoreCandidate(cand1Fn, cand1Ln, userIdHint);
      const score2 = scoreCandidate(cand2Fn, cand2Ln, userIdHint);
      if (score2 > score1) {
        return { fn: cand2Fn, ln: cand2Ln };
      }
    }

    return { fn: cand1Fn, ln: cand1Ln };
  }
  
  // Length >= 3 (e.g. "Destiny N. Alvarez")
  const cand1Fn = parts[0]; // First word
  const cand1Ln = parts[parts.length - 1]; // Last word

  const cand2Fn = parts[parts.length - 1];
  const cand2Ln = parts[0];

  if (userIdHint) {
    const score1 = scoreCandidate(cand1Fn, cand1Ln, userIdHint);
    const score2 = scoreCandidate(cand2Fn, cand2Ln, userIdHint);
    if (score2 > score1) {
      return { fn: cand2Fn, ln: cand2Ln };
    }
  }

  return { fn: cand1Fn, ln: cand1Ln };
}

/**
 * Parsers a block of pasted spreadsheet / tabular / raw text into Student array
 */
export function parsePastedText(text: string, options: ParseOptions): Student[] {
  if (!text || !text.trim()) return [];

  // Split into raw lines
  const rawLines = text.split(/\r?\n/);
  const students: Student[] = [];

  // Parse lines into grid of cells
  const parsedRows: string[][] = [];
  
  // Auto-detect delimiter if requested
  let delim = '\t'; // Default tab
  if (options.delimiter === 'comma') {
    delim = ',';
  } else if (options.delimiter === 'semicolon') {
    delim = ';';
  } else if (options.delimiter === 'auto') {
    // Audit first few lines to see if there are more tabs or commas
    let tabs = 0;
    let commas = 0;
    let semicolons = 0;
    for (let i = 0; i < Math.min(rawLines.length, 10); i++) {
      tabs += (rawLines[i].match(/\t/g) || []).length;
      commas += (rawLines[i].match(/,/g) || []).length;
      semicolons += (rawLines[i].match(/;/g) || []).length;
    }
    if (commas > tabs && commas > semicolons) {
      delim = ',';
    } else if (semicolons > tabs && semicolons > commas) {
      delim = ';';
    } else {
      delim = '\t';
    }
  }

  // Pre-process raw rows, filter or parse cells
  rawLines.forEach(line => {
    const trimmed = line.trim();
    if (!trimmed) return;
    
    // Parse CSV / TSV style
    let cells: string[] = [];
    if (delim === ',') {
      // Simple CSV regex that respects quoted strings containing commas
      const matches = trimmed.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || trimmed.split(',');
      cells = matches.map(c => c.trim().replace(/^"|"$/g, ''));
    } else {
      cells = trimmed.split(delim).map(c => c.trim());
    }
    
    if (cells.length > 0 && cells.some(Boolean)) {
      parsedRows.push(cells);
    }
  });

  // Check if we need to filter metadata and skip headers
  let startOffset = 0;
  let matchesHeader = false;

  // Search for the first header-like row matching name or ID/Email
  const scanLimit = Math.min(parsedRows.length, 30);
  for (let r = 0; r < scanLimit; r++) {
    const row = parsedRows[r];
    const normalizedCells = row.map(cell => cell.toLowerCase());
    
    let hasName = false;
    let hasId = false;

    normalizedCells.forEach(cell => {
      const cleaned = cell.replace(/[^a-z0-9]/g, '');
      if (cleaned.includes('first') || cleaned.includes('last') || cleaned.includes('fullname') || cleaned === 'name' || cleaned === 'studentname') {
        hasName = true;
      }
      if (cleaned.includes('id') || cleaned.includes('user') || cleaned.includes('email') || cleaned.includes('mail') || cleaned.includes('login') || cleaned === 'uid') {
        hasId = true;
      }
    });

    if (hasName && hasId) {
      startOffset = r + 1; // Start processing data rows after this header
      matchesHeader = true;
      break;
    }
  }

  // If no header row was detected, but options model specified `hasHeader`, skip row 0
  if (!matchesHeader && options.hasHeader && parsedRows.length > 0) {
    startOffset = 1;
  }

  const dataRows = parsedRows.slice(startOffset);

  dataRows.forEach((row, idx) => {
    let fn = '';
    let ln = '';
    let emailOrUser = '';

    // If we have custom mapping
    const colCount = row.length;
    
    // Extract ID
    if (options.mapUserId >= 0 && options.mapUserId < colCount) {
      emailOrUser = row[options.mapUserId];
    }
    
    // If user specified combined full name column
    if (options.mapFullName >= 0 && options.mapFullName < colCount) {
      const fullName = row[options.mapFullName];
      const split = splitFullName(fullName, emailOrUser);
      fn = split.fn;
      ln = split.ln;
    } else {
      // Otherwise use separate first and last columns
      if (options.mapFirstName >= 0 && options.mapFirstName < colCount) {
        fn = row[options.mapFirstName];
      }
      if (options.mapLastName >= 0 && options.mapLastName < colCount) {
        ln = row[options.mapLastName];
      }
    }

    // Fallbacks if columns are not configured/mapped or left empty
    if (!fn && !ln && !emailOrUser) return; // Skip totally blank line
    
    // If only one column was imported or mapping was default, let's do a basic cell guess
    if (!emailOrUser && colCount > 0) {
      // Look for a cell with @ or alphanumeric username format
      const emailCellIdx = row.findIndex(c => c.includes('@') || /^[a-z0-9\-_]{3,15}$/i.test(c));
      if (emailCellIdx !== -1) {
        emailOrUser = row[emailCellIdx];
      }
    }

    // Ensure we clean names and user IDs
    const cleanFn = formatNameComponent(fn);
    const cleanLn = formatNameComponent(ln);
    let cleanUid = cleanUserId(emailOrUser || `student_${idx + 1}`);

    if (options.appendSTCExtension && cleanUid && !cleanUid.includes('@')) {
      cleanUid = `${cleanUid}@stu.southtexascollege.edu`;
    }

    students.push({
      id: Math.random().toString(36).substring(2, 9),
      firstName: cleanFn,
      lastName: cleanLn,
      userId: cleanUid
    });
  });

  return students;
}
