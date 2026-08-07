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

export const extractSpreadsheetId = (urlOrId: string): string => {
  if (!urlOrId) return DEFAULT_SPREADSHEET_ID;
  const match = urlOrId.match(/\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) {
    return match[1];
  }
  return urlOrId.trim();
};

export const getPersonaFromUrl = (): string => {
  if (typeof window === 'undefined') return 'Gerard';
  const params = new URLSearchParams(window.location.search);
  const persona = params.get('persona') || params.get('hoja') || params.get('sheet');
  if (persona && persona.trim()) {
    return persona.trim();
  }
  return 'Gerard';
};

export const updateUrlPersona = (personaName: string) => {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  url.searchParams.set('persona', personaName);
  window.history.pushState({}, '', url.toString());
};

export const fetchBooksFromGoogleSheet = async (
  spreadsheetId: string = DEFAULT_SPREADSHEET_ID,
  personaName: string = 'Gerard'
): Promise<FetchPersonaResult> => {
  const cleanId = extractSpreadsheetId(spreadsheetId);
  const targetSheet = personaName.trim() || 'Gerard';

  const csvUrls = [
    `https://docs.google.com/spreadsheets/d/${cleanId}/export?format=csv&sheet=${encodeURIComponent(targetSheet)}&_t=${Date.now()}`,
    `https://docs.google.com/spreadsheets/d/${cleanId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(targetSheet)}&_t=${Date.now()}`,
    ...(targetSheet.toLowerCase() === 'gerard' ? [`https://docs.google.com/spreadsheets/d/${cleanId}/export?format=csv&gid=${DEFAULT_GID}&_t=${Date.now()}`] : [])
  ];

  for (const directCsvUrl of csvUrls) {
    try {
      const response = await fetch(directCsvUrl, {
        cache: 'no-store',
        headers: { 'Pragma': 'no-cache' },
      });

      if (response.ok) {
        // Decodificación forzada a UTF-8 para corregir caracteres corruptos (Mojibake)
        const arrayBuffer = await response.arrayBuffer();
        const decoder = new TextDecoder('utf-8');
        let csvText = decoder.decode(arrayBuffer);

        // Sanetizar Mojibake común en caso de codificación doble de Google
        csvText = csvText
          .replace(/Ã¡/g, 'á').replace(/Ã©/g, 'é').replace(/Ã­/g, 'í')
          .replace(/Ã³/g, 'ó').replace(/Ãº/g, 'ú').replace(/Ã±/g, 'ñ')
          .replace(/Ã/g, 'Á').replace(/Ã‰/g, 'É').replace(/ÃÍ/g, 'Í')
          .replace(/Ã³/g, 'Ó').replace(/Ãš/g, 'Ú').replace(/Ã‘/g, 'Ñ')
          .replace(/Â«/g, '«').replace(/Â»/g, '»').replace(/Âº/g, 'º');

        if (csvText && !csvText.includes('<!DOCTYPE html') && !csvText.includes('google-site-verification') && csvText.includes(',')) {
          const workbook = XLSX.read(csvText, { type: 'string' });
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
    } catch (err) {
      console.warn(`Error al intentar cargar URL: ${directCsvUrl}`, err);
    }
  }

  return {
    books: getFallbackBooks(targetSheet),
    success: false,
    message: `No se pudo conectar directamente con la hoja "${targetSheet}". Mostrando catálogo local.`,
    sheetName: targetSheet,
    spreadsheetId: cleanId,
  };
};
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

    const bookMap = new Map<string, { book: Book; duenos: Set<string>; locations: Record<string, string> }>();

    results.forEach((res, idx) => {
      const persona = realPersonas[idx];
      res.books.forEach((b) => {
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

    const sharedBooks = allGroupedBooks.filter((b) => (b.duenos ? b.duenos.length > 1 : false));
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

const getFallbackBooks = (personaName: string): Book[] => {
  const key = personaName.toLowerCase().trim();
  if (SAMPLE_PERSONAS_BOOKS[key]) {
    return SAMPLE_PERSONAS_BOOKS[key];
  }
  return REAL_GERARD_BOOKS.map((b, idx) => ({
    ...b,
    id: `fallback-${key}-${idx}`,
    notas: `Librería de ${personaName} - Libros cargados en esta página.`,
    estanteria: `Estantería de ${personaName}`,
  }));
};