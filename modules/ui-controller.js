/**
 * وحدة التحكم في الواجهة (UI Controller)
 * مسؤولة عن التنقل، التبويبات، والوظائف العامة للجداول
 */

class UIController {
    constructor(app) {
        this.app = app;
    }

    setupNav() {
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                this.app.currentView = e.target.dataset.view;
                document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
                e.target.classList.add('active');
                this.app.render();
            });
        });
    }

    getSortIcon(key) {
        if (this.app.sortConfig.key !== key) return '↕️';
        return this.app.sortConfig.direction === 'asc' ? '🔼' : '🔽';
    }

    setSort(key) {
        if (this.app.sortConfig.key === key) {
            this.app.sortConfig.direction = this.app.sortConfig.direction === 'asc' ? 'desc' : 'asc';
        } else {
            this.app.sortConfig.key = key;
            this.app.sortConfig.direction = 'asc';
        }
        this.app.render();
    }

    switchTab(targetProperty, tabName) {
        this.app[targetProperty] = tabName;
        this.app.render();
    }

    closeAllModals() {
        document.querySelectorAll('.modal').forEach(m => m.style.display = 'none');
    }
}

window.UIController = UIController;
