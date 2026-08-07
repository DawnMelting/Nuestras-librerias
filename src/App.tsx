import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Book, ViewMode, FilterState } from './types/book';
import {
  DEFAULT_SPREADSHEET_ID,
  DEFAULT_PERSONAS,
  getPersonaFromUrl,
  updateUrlPersona,
  fetchBooksFromGoogleSheet,
  fetchCommonBooksAllPersonas,
} from './utils/googleSheetsHandler';
import { Navbar } from './components/Navbar';
import { StatsDashboard } from './components/StatsDashboard';
import { BookCard } from './components/BookCard';
import { BookTable } from './components/BookTable';
import { ShelfView } from './components/ShelfView';
import { BookDetailModal } from './components/BookDetailModal';
import { ExportModal } from './components/ExportModal';
import { BookOpen, RefreshCw, CheckCircle2, AlertTriangle, ExternalLink, Users, Share2 } from 'lucide-react';

const STORAGE_KEY = 'digital_library_books_v2';

const getEmptyFilters = (): FilterState => ({
  query: '',
  categorias: [],
  autores: [],
  editoriales: [],
  estanterias: [],
  estados: [],
  usuarios: [],
});

export default function App() {
  // Drive & Persona state
  const [spreadsheetId] = useState<string>(DEFAULT_SPREADSHEET_ID);
  const [personas] = useState<string[]>(DEFAULT_PERSONAS);
  const [activePersona, setActivePersona] = useState<string>(() => getPersonaFromUrl());
  const [isPrivateSheet, setIsPrivateSheet] = useState<boolean>(false);

  // Books state
  const [books, setBooks] = useState<Book[]>([]);
  const [isSyncingDrive, setIsSyncingDrive] = useState<boolean>(false);

  // View & Filter states
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      return 'table';
    }
    return 'grid';
  });

  const [filters, setFilters] = useState<FilterState>(getEmptyFilters());

  // UI Modals & Feedback
  const [toast, setToast] = useState<string | null>(null);
  const [isExportOpen, setIsExportOpen] = useState<boolean>(false);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const isEnComun =
    activePersona.toLowerCase().trim() === 'en común' || activePersona.toLowerCase().trim() === 'en comun';

  const allUsuarios = useMemo(() => {
    return personas.filter(
      (p) => p.toLowerCase().trim() !== 'en común' && p.toLowerCase().trim() !== 'en comun'
    );
  }, [personas]);

  // Tracks the most recently issued load request so late-arriving (stale)
  // responses from a previous sync/persona-switch can't overwrite newer data.
  const loadRequestIdRef = useRef(0);

  // Load books for the selected persona
  const loadPersonaBooks = useCallback(
    async (targetPersona: string, showNotification = false) => {
      const requestId = ++loadRequestIdRef.current;
      setIsSyncingDrive(true);
      try {
        const isCommonMode =
          targetPersona.toLowerCase().trim() === 'en común' || targetPersona.toLowerCase().trim() === 'en comun';

        const result = isCommonMode
          ? await fetchCommonBooksAllPersonas(spreadsheetId, personas)
          : await fetchBooksFromGoogleSheet(spreadsheetId, targetPersona);

        // A newer request was started while this one was in flight; ignore this result.
        if (loadRequestIdRef.current !== requestId) return;

        setBooks(result.books);
        setIsPrivateSheet(!!result.isPrivate);

        if (showNotification) {
          if (result.success) {
            showToast(
              isCommonMode
                ? `Consolidados ${result.books.length} libros en común entre usuarios`
                : `Librería de ${targetPersona} cargada (${result.books.length} libros)`
            );
          } else if (result.isPrivate) {
            showToast(`Mostrando copia local para ${targetPersona}. Configura el Drive para ver cambios en vivo.`);
          } else {
            showToast(`Cargado catálogo de ${targetPersona}`);
          }
        }
      } catch (err) {
        console.error(`Error loading persona ${targetPersona}:`, err);
      } finally {
        if (loadRequestIdRef.current === requestId) {
          setIsSyncingDrive(false);
        }
      }
    },
    [spreadsheetId, personas]
  );

  // Handle selecting a different persona
  const handleSelectPersona = (newPersona: string) => {
    const isSamePersona = newPersona.toLowerCase().trim() === activePersona.toLowerCase().trim();
    setActivePersona(newPersona);
    updateUrlPersona(newPersona);
    // Filters (e.g. the "Usuarios" filter used in "En común") are scoped to the
    // previous library's data and don't carry meaning in another persona's library —
    // leaving them applied made the new library appear empty/incorrect. Reset on
    // real persona changes only, so re-clicking the current tab keeps filters intact.
    if (!isSamePersona) {
      setFilters(getEmptyFilters());
    }
    loadPersonaBooks(newPersona, true);
  };

  // Share direct URL for current persona
  const handleSharePersonaUrl = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('persona', activePersona);
    navigator.clipboard.writeText(url.toString());
    showToast(`Enlace copiado: ${url.toString()}`);
  };

  // Listen for browser navigation (Back/Forward buttons)
  useEffect(() => {
    const handlePopState = () => {
      const currentInUrl = getPersonaFromUrl();
      if (currentInUrl && currentInUrl !== activePersona) {
        setActivePersona(currentInUrl);
        setFilters(getEmptyFilters());
        loadPersonaBooks(currentInUrl, false);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [activePersona, loadPersonaBooks]);

  // Initial load
  useEffect(() => {
    const initialPersona = getPersonaFromUrl();
    setActivePersona(initialPersona);
    loadPersonaBooks(initialPersona, false);
  }, [loadPersonaBooks]);

  // Sync state to local storage as fallback
  useEffect(() => {
    try {
      if (books && books.length > 0) {
        localStorage.setItem(`${STORAGE_KEY}_${activePersona}`, JSON.stringify(books));
      }
    } catch (e) {
      console.error('Error saving library to local storage:', e);
    }
  }, [books, activePersona]);

  // Derived filter options
  const categories = useMemo(() => {
    const set = new Set<string>();
    books.forEach((b) => {
      if (b.categoria) {
        b.categoria.split(',').forEach((c) => set.add(c.trim()));
      }
    });
    return Array.from(set).sort();
  }, [books]);

  const autores = useMemo(() => {
    const set = new Set<string>();
    books.forEach((b) => {
      if (b.autor) {
        b.autor.split(',').forEach((a) => {
          const trimmed = a.trim();
          if (trimmed) set.add(trimmed);
        });
      }
    });
    return Array.from(set).sort();
  }, [books]);

  const editorials = useMemo(() => {
    const set = new Set<string>();
    books.forEach((b) => {
      if (b.editorial) set.add(b.editorial);
    });
    return Array.from(set).sort();
  }, [books]);

  const estanterias = useMemo(() => {
    const set = new Set<string>();
    books.forEach((b) => {
      if (b.estanteria) set.add(b.estanteria);
    });
    return Array.from(set).sort();
  }, [books]);

  // Filtered books list
  const filteredBooks = useMemo(() => {
    return books.filter((b) => {
      if (filters.query) {
        const q = filters.query.toLowerCase().trim();
        const matchesQuery =
          b.titulo.toLowerCase().includes(q) ||
          b.isbn.toLowerCase().includes(q) ||
          (b.autor && b.autor.toLowerCase().includes(q)) ||
          b.editorial.toLowerCase().includes(q) ||
          b.categoria.toLowerCase().includes(q) ||
          b.estanteria.toLowerCase().includes(q) ||
          b.ubicacion.toLowerCase().includes(q);
        if (!matchesQuery) return false;
      }

      if (filters.categorias && filters.categorias.length > 0) {
        const bookCats = b.categoria ? b.categoria.split(',').map((c) => c.toLowerCase().trim()) : [];
        const matchesCategory = filters.categorias.some((selectedCat) => {
          const sc = selectedCat.toLowerCase().trim();
          return bookCats.includes(sc) || (b.categoria && b.categoria.toLowerCase().includes(sc));
        });
        if (!matchesCategory) return false;
      }

      if (filters.autores && filters.autores.length > 0) {
        const matchesAutor = filters.autores.some((selAutor) => {
          if (!b.autor) return false;
          const bookAutores = b.autor.split(',').map((a) => a.toLowerCase().trim());
          const target = selAutor.toLowerCase().trim();
          return bookAutores.includes(target) || b.autor.toLowerCase().includes(target);
        });
        if (!matchesAutor) return false;
      }

      if (filters.editoriales && filters.editoriales.length > 0) {
        const matchesEditorial = filters.editoriales.some(
          (ed) => b.editorial && b.editorial.toLowerCase().trim() === ed.toLowerCase().trim()
        );
        if (!matchesEditorial) return false;
      }

      if (filters.estanterias && filters.estanterias.length > 0) {
        const matchesEstanteria = filters.estanterias.some(
          (est) => b.estanteria && b.estanteria.toLowerCase().trim() === est.toLowerCase().trim()
        );
        if (!matchesEstanteria) return false;
      }

      if (filters.estados && filters.estados.length > 0) {
        const matchesEstado = filters.estados.some((est) => b.estado === est);
        if (!matchesEstado) return false;
      }

      if (filters.usuarios && filters.usuarios.length > 0) {
        const matchesUsuario = filters.usuarios.some((selectedUser) => {
          if (!b.duenos) return false;
          return b.duenos.some((d) => d.toLowerCase().trim() === selectedUser.toLowerCase().trim());
        });
        if (!matchesUsuario) return false;
      }

      return true;
    });
  }, [books, filters]);

  const handleToggleCategory = (cat: string) => {
    setFilters((prev) => {
      const current = prev.categorias || [];
      const exists = current.includes(cat);
      return {
        ...prev,
        categorias: exists ? current.filter((c) => c !== cat) : [...current, cat],
      };
    });
  };

  const handleToggleAutor = (autor: string) => {
    setFilters((prev) => {
      const current = prev.autores || [];
      const exists = current.includes(autor);
      return {
        ...prev,
        autores: exists ? current.filter((a) => a !== autor) : [...current, autor],
      };
    });
  };

  const handleToggleUsuario = (usuario: string) => {
    setFilters((prev) => {
      const current = prev.usuarios || [];
      const exists = current.includes(usuario);
      return {
        ...prev,
        usuarios: exists ? current.filter((u) => u !== usuario) : [...current, usuario],
      };
    });
  };

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900 font-sans flex flex-col">
      
      {/* Toast Feedback */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl text-xs font-semibold flex items-center space-x-2 border border-slate-700 animate-in fade-in slide-in-from-bottom-5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Main Navbar */}
      <Navbar
        viewMode={viewMode}
        setViewMode={setViewMode}
        filters={filters}
        setFilters={setFilters}
        onOpenExport={() => setIsExportOpen(true)}
        totalBooks={books.length}
        onSyncDrive={() => loadPersonaBooks(activePersona, true)}
        isSyncingDrive={isSyncingDrive}
        activePersona={activePersona}
        personas={personas}
        onSelectPersona={handleSelectPersona}
        onSharePersonaUrl={handleSharePersonaUrl}
        spreadsheetId={spreadsheetId}
      />

      {/* Private Sheet Notice Bar */}
      {isPrivateSheet && (
        <div className="bg-amber-500/10 border-b border-amber-200 py-2.5 px-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 text-xs text-amber-900">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Mostrando datos locales de <strong>{activePersona}</strong>. Para conectar en vivo con tu Google Sheet, asegúrate de activar la opción <strong>"Cualquier persona con el enlace puede ver"</strong>.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        
        {/* Personas Switcher Quick Bar */}
        <div className="bg-white rounded-2xl p-4 mb-6 border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-bold text-xs">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs text-slate-500 font-medium">Librería actual:</span>
              <h2 className="text-sm font-bold text-slate-900 leading-tight">
                Librería de {activePersona}
              </h2>
            </div>
          </div>

          {/* Quick Tabs for Personas */}
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-1 sm:pb-0">
            {personas.map((persona) => {
              const isActive = activePersona.toLowerCase() === persona.toLowerCase();
              const isCommonTab = persona.toLowerCase().trim() === 'en común' || persona.toLowerCase().trim() === 'en comun';

              return (
                <button
                  key={persona}
                  onClick={() => handleSelectPersona(persona)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1 ${
                    isActive
                      ? isCommonTab
                        ? 'bg-indigo-600 text-white shadow-xs font-bold'
                        : 'bg-amber-600 text-white shadow-xs'
                      : isCommonTab
                      ? 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200/80 font-bold'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {isCommonTab && <Users className="w-3.5 h-3.5" />}
                  <span>{persona}</span>
                </button>
              );
            })}
            <button
              onClick={handleSharePersonaUrl}
              className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition-colors"
              title={`Compartir URL de la librería de ${activePersona}`}
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Statistics & Filter Bar */}
        <StatsDashboard
          books={books}
          categories={categories}
          autores={autores}
          editorials={editorials}
          estanterias={estanterias}
          filters={filters}
          setFilters={setFilters}
          isEnComun={isEnComun}
          allUsuarios={allUsuarios}
        />

        {/* View Layout Render */}
        {filteredBooks.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-slate-200 shadow-2xs max-w-md mx-auto my-10 space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
              <BookOpen className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                No se encontraron libros en {isEnComun ? 'el catálogo en común' : `la librería de ${activePersona}`}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {filters.query || filters.categorias.length > 0 || filters.autores.length > 0 || filters.editoriales.length > 0 || filters.estanterias.length > 0 || filters.estados.length > 0 || (filters.usuarios && filters.usuarios.length > 0)
                  ? 'Intenta borrar algunos filtros de búsqueda para ver más resultados.'
                  : 'No hay libros compartidos por 2 o más usuarios en las páginas del Google Sheet.'}
              </p>
            </div>
            <div className="flex justify-center gap-2 pt-2">
              <button
                onClick={() => loadPersonaBooks(activePersona, true)}
                disabled={isSyncingDrive}
                className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncingDrive ? 'animate-spin' : ''}`} />
                <span>Sincronizar Google Drive</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {viewMode === 'grid' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {filteredBooks.map((book) => (
                  <BookCard
                    key={book.id}
                    book={book}
                    onSelectBook={(b) => setSelectedBook(b)}
                    onToggleCategory={handleToggleCategory}
                    onToggleAutor={handleToggleAutor}
                    onToggleUsuario={handleToggleUsuario}
                    isEnComun={isEnComun}
                  />
                ))}
              </div>
            )}

            {viewMode === 'table' && (
              <BookTable
                books={filteredBooks}
                onSelectBook={(b) => setSelectedBook(b)}
                onToggleCategory={handleToggleCategory}
                onToggleAutor={handleToggleAutor}
                onToggleUsuario={handleToggleUsuario}
                isEnComun={isEnComun}
              />
            )}

            {viewMode === 'shelf' && (
              <ShelfView
                books={filteredBooks}
                onSelectBook={(b) => setSelectedBook(b)}
              />
            )}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-4 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>
            Librería Digital • Sincronizado con Google Drive (<strong className="text-slate-700">{activePersona}</strong>)
          </p>
          <div className="flex items-center space-x-4">
            <button
              onClick={() => loadPersonaBooks(activePersona, true)}
              disabled={isSyncingDrive}
              className="hover:text-slate-800 flex items-center gap-1 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RefreshCw className={`w-3 h-3 ${isSyncingDrive ? 'animate-spin' : ''}`} /> Sincronizar Drive
            </button>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <BookDetailModal
        book={selectedBook}
        onClose={() => setSelectedBook(null)}
        isEnComun={isEnComun}
      />

      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        books={books}
      />
    </div>
  );
}
