// 1. MÓDULO DE ALMACENAMIENTO 
const Storage = {
    KEY: "rim_registros",

    getAll() {
        try {
            return JSON.parse(localStorage.getItem(this.KEY) || "[]");
        } catch {
            return [];
        }
    },

    save(registros) {
        localStorage.setItem(this.KEY, JSON.stringify(registros));
    },

    add(registro) {
        const registros = this.getAll();
        registro.id = crypto.randomUUID();
        registro.createdAt = new Date().toISOString();
        registros.unshift(registro);
        this.save(registros);
        return registro;
    },

    update(id, datos) {
        const registros = this.getAll().map(r =>
            r.id === id ? { ...r, ...datos, updatedAt: new Date().toISOString() } : r
        );
        this.save(registros);
    },

    delete(id) {
        this.save(this.getAll().filter(r => r.id !== id));
    },
};

// 2. MÓDULO DE AJUSTES
const Settings = {
    KEY: "rim_settings",

    defaults: {
        username: "Administrador",
        darkMode: false,
        pageSize: 8,
    },

    get() {
        try {
            return { ...this.defaults, ...JSON.parse(localStorage.getItem(this.KEY) || "{}") };
        } catch {
            return { ...this.defaults };
        }
    },

    set(partial) {
        const current = this.get();
        localStorage.setItem(this.KEY, JSON.stringify({ ...current, ...partial }));
    },

    applyDarkMode() {
        const { darkMode } = this.get();
        document.documentElement.classList.toggle("dark", darkMode);
    },

    applyUsername() {
        const { username } = this.get();
        const sidebar = document.getElementById("sidebar-username");
        const avatar = document.getElementById("user-avatar");
        if (sidebar) sidebar.textContent = username;
        if (avatar) avatar.textContent = username.charAt(0).toUpperCase();
    },
};

// 3. MÓDULO DE NOTIFICACIONES (TOASTS)
const Toast = {
    container: null,

    init() {
        this.container = document.getElementById("toast-container");
    },

    show(message, type = "success") {
        if (!this.container) return;

        const icons = { success: "check_circle", error: "error", info: "info", warning: "warning" };
        const colors = {
            success: "bg-green-50 border-green-200 text-green-800",
            error: "bg-red-50 border-red-200 text-red-800",
            info: "bg-blue-50 border-blue-200 text-blue-800",
            warning: "bg-amber-50 border-amber-200 text-amber-800",
        };
        const iconColors = {
            success: "text-green-500", error: "text-red-500", info: "text-blue-500", warning: "text-amber-500"
        };

        const toast = document.createElement("div");
        toast.className = `pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl border shadow-lg max-w-xs w-full font-['Inter'] text-sm font-medium ${colors[type]} translate-x-full opacity-0 transition-all duration-300 ease-out`;
        toast.innerHTML = `
      <span class="material-symbols-outlined text-lg ${iconColors[type]}">${icons[type]}</span>
      <span class="flex-1">${message}</span>
      <button class="opacity-60 hover:opacity-100 transition-opacity ml-1" onclick="this.closest('[class*=pointer]').remove()">
        <span class="material-symbols-outlined text-base">close</span>
      </button>
    `;

        this.container.appendChild(toast);

        // Animación de entrada
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                toast.classList.remove("translate-x-full", "opacity-0");
            });
        });

        // Desaparece después de 3.5 segundos
        setTimeout(() => {
            toast.classList.add("translate-x-full", "opacity-0");
            setTimeout(() => toast.remove(), 300);
        }, 3500);
    },
};

// 4. MÓDULO DE RENDERIZADO DE TABLA
const Table = {
    currentPage: 1,
    sortField: "createdAt",
    sortDir: "desc",
    searchQuery: "",

    formatDate(dateStr) {
        if (!dateStr) return "—";
        try {
            return new Intl.DateTimeFormat("es-PE", { day: "2-digit", month: "short", year: "numeric" }).format(
                new Date(dateStr + "T00:00:00")
            );
        } catch {
            return dateStr;
        }
    },

    getFiltered() {
        const all = Storage.getAll();
        const q = this.searchQuery.toLowerCase().trim();
        if (!q) return all;
        return all.filter(r =>
            r.nombre?.toLowerCase().includes(q) ||
            r.descripcion?.toLowerCase().includes(q)
        );
    },

    getSorted(arr) {
        return [...arr].sort((a, b) => {
            const av = (a[this.sortField] || "").toString().toLowerCase();
            const bv = (b[this.sortField] || "").toString().toLowerCase();
            return this.sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
        });
    },

    render() {
        const tbody = document.getElementById("tabla-body");
        const emptyState = document.getElementById("empty-state");
        const paginationInfo = document.getElementById("pagination-info");
        const btnPrev = document.getElementById("btn-prev");
        const btnNext = document.getElementById("btn-next");
        if (!tbody) return;

        const pageSize = Settings.get().pageSize;
        const filtered = this.getSorted(this.getFiltered());
        const total = filtered.length;
        const totalPages = Math.max(1, Math.ceil(total / pageSize));
        if (this.currentPage > totalPages) this.currentPage = totalPages;

        const start = (this.currentPage - 1) * pageSize;
        const page = filtered.slice(start, start + pageSize);

        // Estado vacío
        if (total === 0) {
            tbody.innerHTML = "";
            emptyState?.classList.remove("hidden");
            emptyState?.classList.add("flex");
        } else {
            emptyState?.classList.add("hidden");
            emptyState?.classList.remove("flex");
        }

        // Filas de la tabla
        tbody.innerHTML = page
            .map((r, i) => `
        <tr class="group hover:bg-surface-container/60 transition-colors duration-150 animate-row" style="animation-delay:${i * 30}ms">
          <td class="px-6 py-5">
            <span class="font-bold text-on-surface text-sm">${escapeHtml(r.nombre)}</span>
          </td>
          <td class="px-6 py-5 text-on-surface-variant text-sm max-w-xs">
            <span class="line-clamp-2">${escapeHtml(r.descripcion)}</span>
          </td>
          <td class="px-6 py-5 text-on-surface-variant text-sm font-medium whitespace-nowrap">
            ${this.formatDate(r.fecha)}
          </td>
          <td class="px-6 py-5 text-right">
            <div class="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
              <button
                class="p-2 text-primary hover:bg-primary/10 rounded-lg transition-all"
                onclick="Modal.open('${r.id}')"
                title="Editar">
                <span class="material-symbols-outlined text-base">edit</span>
              </button>
              <button
                class="p-2 text-error hover:bg-error/10 rounded-lg transition-all"
                onclick="App.deleteRecord('${r.id}', this)"
                title="Eliminar">
                <span class="material-symbols-outlined text-base">delete_outline</span>
              </button>
            </div>
          </td>
        </tr>
      `)
            .join("");

        // Info de paginación y estado de botones
        if (paginationInfo) {
            paginationInfo.textContent = total === 0
                ? "Sin registros"
                : `Mostrando ${start + 1}–${Math.min(start + pageSize, total)} de ${total} registros`;
        }
        if (btnPrev) {
            btnPrev.disabled = this.currentPage <= 1;
        }
        if (btnNext) {
            btnNext.disabled = this.currentPage >= totalPages;
        }

        // Actualizar contador total
        const totalEl = document.getElementById("total-count");
        if (totalEl) totalEl.textContent = Storage.getAll().length.toLocaleString("es");

        // Actualizar estadísticas
        this.updateStats();
    },

    updateStats() {
        const all = Storage.getAll();
        const now = new Date();
        const thisMonth = all.filter(r => {
            const d = new Date(r.createdAt || r.fecha);
            return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        }).length;
        const statMonth = document.getElementById("stat-month");
        if (statMonth) statMonth.textContent = `+${thisMonth} este mes`;

        const lastSync = document.getElementById("last-sync");
        if (lastSync) lastSync.textContent = "Ahora";
    },

    setSort(field) {
        if (this.sortField === field) {
            this.sortDir = this.sortDir === "asc" ? "desc" : "asc";
        } else {
            this.sortField = field;
            this.sortDir = "asc";
        }
        this.render();
    },
};

// 5. MÓDULO DE MODAL DE EDICIÓN
const Modal = {
    open(id) {
        const registros = Storage.getAll();
        const registro = registros.find(r => r.id === id);
        if (!registro) return;

        document.getElementById("edit-id").value = id;
        document.getElementById("edit-nombre").value = registro.nombre || "";
        document.getElementById("edit-descripcion").value = registro.descripcion || "";
        document.getElementById("edit-fecha").value = registro.fecha || "";

        const modal = document.getElementById("edit-modal");
        modal.classList.remove("hidden");
        modal.classList.add("flex");
        requestAnimationFrame(() => modal.querySelector(".animate-modal")?.classList.add("modal-in"));
    },

    close() {
        const modal = document.getElementById("edit-modal");
        modal.classList.add("hidden");
        modal.classList.remove("flex");
    },

    save(e) {
        e.preventDefault();
        const id = document.getElementById("edit-id").value;
        const nombre = document.getElementById("edit-nombre").value.trim();
        const descripcion = document.getElementById("edit-descripcion").value.trim();
        const fecha = document.getElementById("edit-fecha").value;

        if (!nombre || !descripcion || !fecha) {
            Toast.show("Completa todos los campos.", "warning");
            return;
        }

        Storage.update(id, { nombre, descripcion, fecha });
        Table.render();
        Modal.close();
        Toast.show("Registro actualizado correctamente.", "success");
    },
};

// 6. MÓDULO PRINCIPAL DE LA APLICACIÓN
const App = {
    init() {
        Settings.applyDarkMode();
        Settings.applyUsername();
        Toast.init();
        this.bindForm();
        this.bindSearch();
        this.bindSort();
        this.bindModal();
        this.bindPagination();
        Table.render();

        // Sync last-sync time
        setInterval(() => {
            const el = document.getElementById("last-sync");
            if (el) el.textContent = "Ahora";
        }, 60000);
    },

    bindForm() {
        const form = document.getElementById("registro-form");
        if (!form) return;
        form.addEventListener("submit", (e) => {
            e.preventDefault();
            const nombre = document.getElementById("form-nombre").value.trim();
            const descripcion = document.getElementById("form-descripcion").value.trim();
            const fecha = document.getElementById("form-fecha").value;

            if (!nombre || !descripcion || !fecha) {
                Toast.show("Completa todos los campos obligatorios.", "warning");
                return;
            }

            Storage.add({ nombre, descripcion, fecha });
            Table.render();
            form.reset();
            Toast.show("Registro guardado exitosamente ✓", "success");
        });
    },

    bindSearch() {
        const input = document.getElementById("search-input");
        if (!input) return;
        let debounceTimer;
        input.addEventListener("input", (e) => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                Table.searchQuery = e.target.value;
                Table.currentPage = 1;
                Table.render();
            }, 250);
        });
    },

    bindSort() {
        document.querySelectorAll("[data-sort]").forEach(th => {
            th.addEventListener("click", () => Table.setSort(th.dataset.sort));
        });
    },

    bindModal() {
        document.getElementById("close-modal")?.addEventListener("click", Modal.close);
        document.getElementById("cancel-edit")?.addEventListener("click", Modal.close);
        document.getElementById("modal-backdrop")?.addEventListener("click", Modal.close);
        document.getElementById("edit-form")?.addEventListener("submit", Modal.save);
    },

    bindPagination() {
        document.getElementById("btn-prev")?.addEventListener("click", () => {
            if (Table.currentPage > 1) { Table.currentPage--; Table.render(); }
        });
        document.getElementById("btn-next")?.addEventListener("click", () => {
            Table.currentPage++;
            Table.render();
        });
    },

    deleteRecord(id, btn) {
        // Animación de salida antes de borrar
        const row = btn.closest("tr");
        if (row) {
            row.classList.add("opacity-0", "scale-95", "transition-all", "duration-200");
            setTimeout(() => {
                Storage.delete(id);
                Table.render();
                Toast.show("Registro eliminado.", "info");
            }, 200);
        } else {
            Storage.delete(id);
            Table.render();
            Toast.show("Registro eliminado.", "info");
        }
    },
};

// 7. FUNCIONES AUXILIARES
function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

// Exponer módulos necesarios globalmente
window.Modal = Modal;
window.App = App;

// INIT
document.addEventListener("DOMContentLoaded", () => App.init());
