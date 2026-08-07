import React, { useState } from 'react';
import { X, ExternalLink, RefreshCw, Key, CheckCircle2, AlertTriangle, Users, Copy, Layers } from 'lucide-react';
import { DEFAULT_SPREADSHEET_ID, DEFAULT_PERSONAS, extractSpreadsheetId } from '../utils/googleSheetsHandler';

interface DriveConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  spreadsheetId: string;
  setSpreadsheetId: (id: string) => void;
  personas: string[];
  setPersonas: React.Dispatch<React.SetStateAction<string[]>>;
  activePersona: string;
  onSelectPersona: (persona: string) => void;
  onSync: () => void;
  isSyncing: boolean;
  isPrivateSheet?: boolean;
}

export const DriveConfigModal: React.FC<DriveConfigModalProps> = ({
  isOpen,
  onClose,
  spreadsheetId,
  setSpreadsheetId,
  personas,
  setPersonas,
  activePersona,
  onSelectPersona,
  onSync,
  isSyncing,
  isPrivateSheet,
}) => {
  const [inputUrlOrId, setInputUrlOrId] = useState(spreadsheetId || DEFAULT_SPREADSHEET_ID);
  const [newPersonaInput, setNewPersonaInput] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  if (!isOpen) return null;

  const currentSheetId = extractSpreadsheetId(inputUrlOrId);
  const fullDriveUrl = `https://docs.google.com/spreadsheets/d/${currentSheetId}/edit`;

  const handleSaveSpreadsheet = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = extractSpreadsheetId(inputUrlOrId);
    setSpreadsheetId(clean);
    onSync();
  };

  const handleAddPersona = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newPersonaInput.trim();
    if (name && !personas.includes(name)) {
      const updated = [...personas, name];
      setPersonas(updated);
      setNewPersonaInput('');
      onSelectPersona(name);
    }
  };

  const handleRemovePersona = (name: string) => {
    if (personas.length <= 1) return;
    const updated = personas.filter((p) => p !== name);
    setPersonas(updated);
    if (activePersona === name) {
      onSelectPersona(updated[0]);
    }
  };

  const handleCopyPersonaUrl = (personaName: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set('persona', personaName);
    navigator.clipboard.writeText(url.toString());
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full p-6 relative my-8 space-y-6">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Configuración de Google Drive & Personas</h2>
              <p className="text-xs text-slate-500">
                Sincronización directa con las distintas hojas (personas) del Google Sheet
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Banner */}
        {isPrivateSheet ? (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex gap-3 text-amber-900 text-xs">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Acceso a Google Sheet Restringido</p>
              <p>
                Para que la aplicación lea automáticamente las distintas páginas (personas), asegúrate de dar permisos de lectura pública a la hoja:
              </p>
              <ol className="list-decimal list-inside space-y-0.5 pt-1 text-amber-800">
                <li>Abre el documento en Google Drive.</li>
                <li>Haz clic en el botón verde <strong>Compartir</strong> (arriba a la derecha).</li>
                <li>Cambia el acceso general a <strong>"Cualquier persona con el enlace puede ver"</strong>.</li>
              </ol>
            </div>
          </div>
        ) : (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between text-xs text-emerald-900">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Conectado a Google Drive • ID: <code className="bg-emerald-100 px-1.5 py-0.5 rounded text-emerald-800 font-mono">{currentSheetId}</code></span>
            </div>
            <a
              href={fullDriveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-emerald-700 hover:text-emerald-900 font-semibold"
            >
              <span>Abrir Drive</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}

        {/* Spreadsheet URL / ID Input Form */}
        <form onSubmit={handleSaveSpreadsheet} className="space-y-3">
          <label className="block text-xs font-semibold text-slate-700">
            Enlace o ID de Google Spreadsheet:
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={inputUrlOrId}
              onChange={(e) => setInputUrlOrId(e.target.value)}
              placeholder="https://docs.google.com/spreadsheets/d/12tJ-30jLzlGRlBqpBobMwmiZUdSAKj16/..."
              className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
            />
            <button
              type="submit"
              disabled={isSyncing}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>Guardar y Probar</span>
            </button>
          </div>
        </form>

        {/* Personas / Pages Management */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-slate-500" />
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Páginas de Personas / Librerías en el Documento
              </h3>
            </div>
            {copiedLink && (
              <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Enlace copiado al portapapeles
              </span>
            )}
          </div>

          <p className="text-xs text-slate-500">
            Cada nombre corresponde a la pestaña de una persona en el Excel/Google Sheet. Haz clic en una persona para seleccionar o compartir su URL personalizada:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {personas.map((persona) => {
              const isActive = activePersona.toLowerCase() === persona.toLowerCase();
              return (
                <div
                  key={persona}
                  className={`p-3 rounded-xl border flex items-center justify-between transition-all ${
                    isActive
                      ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-400/20'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <button
                    onClick={() => {
                      onSelectPersona(persona);
                    }}
                    className="flex-1 text-left flex items-center gap-2"
                  >
                    <div
                      className={`w-2.5 h-2.5 rounded-full ${
                        isActive ? 'bg-amber-500' : 'bg-slate-300'
                      }`}
                    />
                    <span className={`text-xs font-bold ${isActive ? 'text-amber-900' : 'text-slate-800'}`}>
                      Librería de {persona}
                    </span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleCopyPersonaUrl(persona)}
                      title={`Copiar URL de la librería de ${persona}`}
                      className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-100/50 rounded-lg transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {personas.length > 1 && (
                      <button
                        onClick={() => handleRemovePersona(persona)}
                        title="Quitar de la lista"
                        className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Add New Persona Tab Form */}
          <form onSubmit={handleAddPersona} className="flex gap-2 pt-1">
            <input
              type="text"
              value={newPersonaInput}
              onChange={(e) => setNewPersonaInput(e.target.value)}
              placeholder="Nombre de la nueva persona o página (ej. Juan, Ana...)"
              className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
            />
            <button
              type="submit"
              disabled={!newPersonaInput.trim()}
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-40"
            >
              + Agregar Persona
            </button>
          </form>
        </div>

        {/* Footer */}
        <div className="flex justify-end pt-3 border-t border-slate-100">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
          >
            Cerrar
          </button>
        </div>

      </div>
    </div>
  );
};
