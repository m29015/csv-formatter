export interface Student {
  id: string;
  firstName: string;
  lastName: string;
  userId: string;
}

export interface ParseOptions {
  format: 'raw-line' | 'csv-tsv';
  delimiter: 'auto' | 'comma' | 'tab' | 'semicolon';
  mapFirstName: number; // Column index (0-based)
  mapLastName: number;
  mapUserId: number;
  mapFullName: number; // Index of combined full name field (if used)
  hasHeader: boolean;
  appendSTCExtension?: boolean; // Append @stu.southtexascollege.edu domain if no domain is present
}
