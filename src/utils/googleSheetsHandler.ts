import * as XLSX from 'xlsx';
import { Book, ExcelImportRow } from '../types/book';
import { parseExcelRows } from './excelHandler';
import { SAMPLE_PERSONAS_BOOKS, REAL_GERARD_BOOKS } from './sampleData';

export const DEFAULT_SPREADSHEET_ID = '12tJ-30jLzlGRlBqpBobMwmiZUdSAKj16';
export const DEFAULT_GID = '735377481';
export const DEFAULT_PERSONAS = ['Gerard', 'Cami', 'Estefi', 'Melanie', 'Thania', 'Valeska', 'En común'];

export interface FetchPersonaResult {
  books: Book[];
  success: boolean;
  isPrivate?: boolean;
  message?: string;
  sheetName: string;
  spreadsheetId: string;
}

/**
 * Extract spreadsheet ID from Google Sheet URL or return standard ID
 */
export const extractSpreadsheetId = (urlOrId: string): string => {
  if (!urlOrId) return DEFAULT_SPREADSHEET_ID;
  const match = urlOrId.match(/\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) {
    return match[1];
  }
  return urlOrId.trim();
};

/**
 * Get current persona/page name from browser URL query params (?persona=Name or ?hoja=Name or ?sheet=Name)
 */
export const getPersonaFromUrl = (): string => {
  if (typeof window === 'undefined') return 'Gerard';
  const params = new URLSearchParams(window.location.search);
  const persona = params.get('persona') || params.get('hoja') || params.get('sheet');
  if (persona && persona.trim()) {
    return persona.trim();
  }
  return 'Gerard';
};

/**
 * Update browser URL query parameter with selected persona without full page reload
 */
export const updateUrlPersona = (personaName: string) => {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  url.searchParams.set('persona', personaName);
  window.history.pushState({}, '', url.toString());
};

/**
 * Fetch books for a given persona / page name from Google Sheets backend API
 */
export const fetchBooksFromGoogleSheet = async (
  spreadsheetId: string = DEFAULT_SPREADSHEET_ID,
  personaName: string = 'Gerard'
): Promise<FetchPersonaResult> => {
  const cleanId = extractSpreadsheetId(spreadsheetId);
  const targetSheet = personaName.trim() || 'Gerard';

  try {
    const apiUrl = `/api/google-sheet?spreadsheetId=${encodeURIComponent(cleanId)}&sheet=${encodeURIComponent(targetSheet)}&_t=${Date.now()}`;
    const response = await fetch(apiUrl, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
      },
    });

    if (response.ok) {
      const csvText = await response.text();
      
      if (csvText && !csvText.includes('<!DOCTYPE html')) {
        const encoder = new TextEncoder();
        const dataBuffer = encoder.encode(csvText);
        const workbook = XLSX.read(dataBuffer, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const rawRows = XLSX.utils.sheet_to_json<ExcelImportRow>(worksheet, { defval: '' });

        const books = parseExcelRows(rawRows);

        if (books && books.length > 0) {
          return {
            books,
            success: true,
            sheetName: targetSheet,
            spreadsheetId: cleanId,
          };
        }
      }
    }

    if (response.status === 403) {
      const errorJson = await response.json().catch(() => ({}));
      return {
        books: getFallbackBooks(targetSheet),
        success: false,
        isPrivate: true,
        message: errorJson.message || 'El Google Sheet no tiene permisos públicos de lectura ("Cualquier persona con el enlace puede ver").',
        sheetName: targetSheet,
        spreadsheetId: cleanId,
      };
    }

  } catch (err) {
    console.warn(`Error fetching Google Sheet for persona "${targetSheet}":`, err);
  }

  // Fallback to sample books for the requested persona if private or offline
  return {
    books: getFallbackBooks(targetSheet),
    success: false,
    message: `No se pudo conectar directamente con la hoja "${targetSheet}". Mostrando catálogo local.`,
    sheetName: targetSheet,
    spreadsheetId: cleanId,
  };
};

/**
 * Fetch and aggregate books across all personas to find books held "En común"
 */
export const fetchCommonBooksAllPersonas = async (
  spreadsheetId: string = DEFAULT_SPREADSHEET_ID,
  personasList: string[] = DEFAULT_PERSONAS
): Promise<FetchPersonaResult> => {
  const cleanId = extractSpreadsheetId(spreadsheetId);
  const realPersonas = personasList.filter(
    (p) => p.toLowerCase().trim() !== 'en común' && p.toLowerCase().trim() !== 'en comun'
  );

  try {
    const results = await Promise.all(
      realPersonas.map((p) => fetchBooksFromGoogleSheet(cleanId, p))
    );

    // Map to group books by ISBN or normalized Title + Author
    const bookMap = new Map<string, { book: Book; duenos: Set<string>; locations: Record<string, string> }>();

    results.forEach((res, idx) => {
      const persona = realPersonas[idx];
      res.books.forEach((b) => {
        // Normalize key: clean ISBN if available and >= 6 digits, or title + author
        const cleanIsbn = (b.isbn || '').replace(/[^0-9X]/gi, '');
        const key =
          cleanIsbn.length >= 6
            ? `isbn:${cleanIsbn}`
            : `title:${(b.titulo || '').toLowerCase().trim()}|author:${(b.autor || '').toLowerCase().trim()}`;

        if (!bookMap.has(key)) {
          bookMap.set(key, {
            book: { ...b },
            duenos: new Set<string>([persona]),
            locations: {
              [persona]: `${b.estanteria || 'Estantería'} ${b.ubicacion ? `(${b.ubicacion})` : ''}`.trim(),
            },
          });
        } else {
          const entry = bookMap.get(key)!;
          entry.duenos.add(persona);
          entry.locations[persona] = `${b.estanteria || 'Estantería'} ${b.ubicacion ? `(${b.ubicacion})` : ''}`.trim();
          // Retain best cover image or URL if current missing
          if (!entry.book.imagen && b.imagen) entry.book.imagen = b.imagen;
          if (!entry.book.url && b.url) entry.book.url = b.url;
          if (!entry.book.autor && b.autor) entry.book.autor = b.autor;
        }
      });
    });

    const allGroupedBooks: Book[] = [];
    bookMap.forEach((entry, key) => {
      const duenosArr = Array.from(entry.duenos);
      allGroupedBooks.push({
        ...entry.book,
        id: `comun-${key}`,
        duenos: duenosArr,
      });
    });

    // Filter to books owned by 2 or more personas for "En común"
    const sharedBooks = allGroupedBooks.filter((b) => (b.duenos ? b.duenos.length > 1 : false));

    // If there are shared books, return them sorted by number of owners descending
    const finalBooks = sharedBooks.length > 0 ? sharedBooks : allGroupedBooks;
    finalBooks.sort((a, b) => (b.duenos?.length || 0) - (a.duenos?.length || 0));

    return {
      books: finalBooks,
      success: true,
      sheetName: 'En común',
      spreadsheetId: cleanId,
    };
  } catch (err) {
    console.error('Error fetching common books across personas:', err);
    return {
      books: [],
      success: false,
      message: 'Error al consolidar libros en común.',
      sheetName: 'En común',
      spreadsheetId: cleanId,
    };
  }
};

/**
 * Fallback local books generator when offline or permissions required
 */
const getFallbackBooks = (personaName: string): Book[] => {
  const key = personaName.toLowerCase().trim();
  if (SAMPLE_PERSONAS_BOOKS[key]) {
    return SAMPLE_PERSONAS_BOOKS[key];
  }
  // Custom fallback generator for any new persona
  return REAL_GERARD_BOOKS.map((b, idx) => ({
    ...b,
    id: `fallback-${key}-${idx}`,
    notas: `Librería de ${personaName} - Libros cargados en esta página.`,
    estanteria: `Estantería de ${personaName}`,
  }));
};
