import { state, saveData } from './state.js';
import { renderAll } from './main.js';

export function switchTab(tabName) {
  ['combat', 'chars', 'dice'].forEach(t => {
    const sec = document.getElementById(`tab-${t}`);
    const btn = document.getElementById(`tab-${t}-btn`);
    if (t === tabName) {
      sec.classList.remove('hidden');
      btn.className = "px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-all flex items-center gap-2 bg-red-600 text-white shadow";
    } else {
      sec.classList.add('hidden');
      btn.className = "px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-all flex items-center gap-2 text-zinc-400 hover:text-white hover:bg-zinc-800";
    }
  });
}

export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  
  const isError = type === 'error';
  toast.className = `px-4 py-2.5 rounded-xl border text-xs font-bold shadow-2xl transition-all duration-300 pointer-events-auto flex items-center gap-2 ${isError ? 'bg-red-950 border-red-700 text-red-200' : 'bg-zinc-900 border-zinc-700 text-zinc-100'}`;
  toast.innerHTML = `<i class="fa-solid ${isError ? 'fa-circle-exclamation text-red-500' : 'fa-circle-check text-emerald-500'}"></i> ${escapeHtml(message)}`;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

export function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

export function exportData() {
  const jsonStr = JSON.stringify(state, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ecos_de_gaia_backup_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast("Backup exportado com sucesso!");
}

export function importData(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const imported = JSON.parse(e.target.result);
      if (imported && Array.isArray(imported.characters)) {
        Object.assign(state, imported);
        saveData();
        renderAll();
        showToast("Dados importados com sucesso!");
      } else {
        showToast("Arquivo JSON inválido.", "error");
      }
    } catch (err) {
      showToast("Erro ao ler o arquivo.", "error");
    }
  };
  reader.readAsText(file);
}