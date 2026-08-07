import * as XLSX from 'xlsx';
import { Book, ExcelImportRow } from '../types/book';

export const exportBooksToExcel = (books: Book[], filename = 'libreria_digital.xlsx') => {
  const exportData = books.map((b) => ({
    ISBN: b.isbn || '',
    'Título': b.titulo || '',
    Editorial: b.editorial || '',
    'Categoría': b.categoria || '',
    Imagen: b.imagen || '',
    URL: b.url || '',
    'Estantería': b.estanteria || '',
    'Ubicación': b.ubicacion || '',
    Estado: b.estado || 'Disponible',
    Notas: b.notas || '',
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportData);
  worksheet['!cols'] = [
    { wch: 16 },
    { wch: 45 },
    { wch: 25 },
    { wch: 35 },
    { wch: 40 },
    { wch: 40 },
    { wch: 18 },
    { wch: 18 },
    { wch: 15 },
    { wch: 30 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Librería');
  XLSX.writeFile(workbook, filename);
};

export const downloadSampleExcelTemplate = () => {
  const sampleRows = [
    {
      ISBN: '9781639731763',
      'Título': 'Throne of Glass box set (en Inglés) - Maas, Sarah J.',
      Editorial: 'Bloomsbury Publishing',
      'Categoría': 'Fantasía Épica/Fantasía Heroica, Fantasía Romántica',
      Imagen: 'https://images.cdn3.buscalibre.com/fit-in/660x660/3e/fe/3efe68aa23dca29a742b7c86d6b950f6.jpg',
      URL: 'https://www.buscalibre.cl/libro-throne-of-glass-box-set/9781639731763/p/54430159',
      'Estantería': 'pieza',
      'Ubicación': 'Balda 1.',
      Estado: 'Disponible',
      Notas: 'Ejemplo de importación de librería',
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Plantilla Libreria');
  XLSX.writeFile(workbook, 'plantilla_libreria_formato.xlsx');
};

export const parseExcelRows = (rawRows: ExcelImportRow[]): Book[] => {
  const parsedBooks: Book[] = rawRows.map((row, index) => {
    // Normalizador de llaves de la fila (limpia espacios extras, tildes y pasa a minúsculas)
    const normalizedRow: Record<string, any> = {};
    Object.keys(row).forEach((key) => {
      const cleanKey = key
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      normalizedRow[cleanKey] = row[key];
    });

    // Búsqueda flexible de valores por múltiples nombres de columna posibles
    const getValue = (...possibleKeys: string[]): string => {
      for (const pk of possibleKeys) {
        const cleanPk = pk.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (normalizedRow[cleanPk] !== undefined && normalizedRow[cleanPk] !== null) {
          const val = String(normalizedRow[cleanPk]).trim();
          if (val !== '') return val;
        }
      }
      return '';
    };

    const rawIsbn = getValue('ISBN', 'isbn', 'codigo', 'barcode');
    const rawTitulo = getValue('Título', 'Titulo', 'titulo', 'title', 'nombre', 'libro', 'titulo / detalle');
    const rawEditorial = getValue('Editorial', 'editorial', 'publisher', 'sello');
    const rawCategoria = getValue('Categoría', 'Categoria', 'categoria', 'categorias', 'category', 'genero');
    const rawImagen = getValue('Imagen', 'Imagen URL', 'imagen', 'image', 'cover', 'foto', 'portada');
    const rawUrl = getValue('URL', 'url', 'link', 'enlace', 'buscalibre');
    const rawEstanteria = getValue('Estantería', 'Estanteria', 'estanteria', 'shelf', 'estante', 'mueble');
    const rawUbicacion = getValue('Ubicación', 'Ubicacion', 'ubicacion', 'location', 'balda', 'posicion');
    const rawEstado = getValue('Estado', 'estado', 'status');
    const rawNotas = getValue('Notas', 'notas', 'comentario', 'observaciones');

    // Derivar autor si el título viene en formato "Título - Autor"
    let title = rawTitulo || 'Sin Título';
    let author = '';
    if (title.includes(' - ')) {
      const parts = title.split(' - ');
      if (parts.length >= 2) {
        author = parts[parts.length - 1].trim();
      }
    }

    return {
      id: `imp-${Date.now()}-${index}-${Math.random().toString(36).substr(2, 5)}`,
      isbn: rawIsbn || `S/N-${index + 1}`,
      titulo: title,
      autor: author,
      editorial: rawEditorial || 'Sin Editorial',
      categoria: rawCategoria || 'Sin Categoría',
      imagen: rawImagen,
      url: rawUrl,
      estanteria: rawEstanteria || 'General',
      ubicacion: rawUbicacion || 'Sin Asignar',
      estado: (['Disponible', 'Leído', 'Prestado', 'Deseado'].includes(rawEstado)
        ? rawEstado
        : 'Disponible') as Book['estado'],
      fechaAgregado: new Date().toISOString().split('T')[0],
      notas: rawNotas,
    };
  });

  return parsedBooks.filter(
    (b) => b.titulo !== 'Sin Título' || b.isbn !== `S/N-1` || b.editorial !== 'Sin Editorial'
  );
};

export const fetchRepoExcelFile = async (): Promise<Book[]> => {
  throw new Error('Carga estática deshabilitada');
};

export const parseExcelFile = (file: File): Promise<Book[]> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const rawRows = XLSX.utils.sheet_to_json<ExcelImportRow>(worksheet, { defval: '' });
        resolve(parseExcelRows(rawRows));
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (error) => reject(error);
    reader.readAsArrayBuffer(file);
  });
};