/**
 * المحرك الرئيسي (Main Entry Point)
 * يقوم بالتنسيق بين كافة المودولات
 */

class DarApp {
    constructor() {
        this.currentView = 'dashboard';
        this.currentAttendanceTab = 'دورة مكثفة';
        this.currentResultsTab = 'دورة مكثفة';
        this.currentStudentTab = 'دورة مكثفة';
        this.currentAttendanceTime = '9:00 - 12:00';
        this.editingStudentId = null;
        this.students = [];
        this.sortConfig = { key: 'name', direction: 'asc' };

        // تهيئة المودولات
        this.ui = new UIController(this);
        this.studentsManager = new StudentManager(this);
        this.attendance = new AttendanceManager(this);
        this.results = new ResultsEngine(this);

        this.init();
    }

    async init() {
        await db.init();
        this.ui.setupNav();
        this.setupEventListeners();
        this.render();
    }

    setupEventListeners() {
        document.getElementById('studentForm')?.addEventListener('submit', (e) => this.studentsManager.handleFormSubmit(e));
        
        // حفظ سجل الحفظ والمراجعة
        document.getElementById('progressForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            await db.addProgress({
                studentId: parseInt(formData.get('studentId')),
                memorized: formData.get('memorized'),
                reviewed: formData.get('reviewed'),
                nextAssignment: formData.get('nextAssignment'),
                date: formData.get('date')
            });
            alert('✅ تم حفظ السجل بنجاح');
            this.ui.closeAllModals();
            this.render();
        });

        // حفظ نتيجة اختبار
        document.getElementById('examForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            const studentName = formData.get('studentSearch');
            const student = this.students.find(s => s.name === studentName);
            if (!student) return alert('الطالب غير موجود');
            
            await db.addExamResult({
                studentId: student.id,
                examName: formData.get('examName'),
                score: parseFloat(formData.get('score')),
                totalScore: parseFloat(formData.get('totalScore')),
                date: formData.get('date')
            });
            alert('✅ تم تسجيل النتيجة');
            this.ui.closeAllModals();
            this.render();
        });

        // فتح مودال الإضافة
        document.getElementById('addStudentBtn')?.addEventListener('click', () => {
            this.editingStudentId = null;
            document.getElementById('studentForm').reset();
            document.getElementById('activitiesDetailsContainer').innerHTML = '';
            document.querySelector('#studentModal h2').innerText = 'تسجيل طالب جديد';
            document.getElementById('studentModal').style.display = 'flex';
        });
    }

    async render() {
        const container = document.getElementById('view-container');
        this.students = await db.getAllStudents();

        switch (this.currentView) {
            case 'dashboard': this.renderDashboard(container); break;
            case 'attendance': this.renderAttendance(container); break;
            case 'students': this.renderStudents(container); break;
            case 'followup': this.renderResults(container); break;
            case 'finance': this.renderFinance(container); break;
        }
    }

    async renderDashboard(container) {
        const todayStr = new Date().toISOString().split('T')[0];
        const attendanceData = await db.getAttendanceByDate(todayStr);
        const rows = await this.attendance.getTodayAttendanceRows(attendanceData, new Date().getDay());

        container.innerHTML = `
            <div class="header"><h1>لوحة التحكم</h1></div>
            <div class="card" style="margin-top:2rem;">
                <h3>طلاب مفترض حضورهم اليوم</h3>
                <table>
                    <thead><tr><th>الاسم</th><th>النشاط</th><th>الموعد</th><th>الحالة</th><th>إجراء</th></tr></thead>
                    <tbody>${rows.join('') || '<tr><td colspan="5" style="text-align:center">لا يوجد طلاب اليوم</td></tr>'}</tbody>
                </table>
            </div>
        `;
    }

    renderStudents(container) {
        const tabs = ['دورة مكثفة', 'حلقات قرانية', 'علوم شرعية', 'نور البيان'];
        const searchQuery = this.studentSearchQuery || '';
        let filtered = this.students.filter(s => 
            (s.activities || []).includes(this.currentStudentTab) &&
            s.name.includes(searchQuery)
        );

        container.innerHTML = `
            <header style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem; flex-wrap:wrap; gap:1rem;">
                <h1>قائمة الطلاب</h1>
                <div style="display:flex; gap:1rem; flex:1; max-width:400px;">
                    <input type="text" id="studentSearch" placeholder="🔍 ابحث بالاسم..." value="${searchQuery}" style="width:100%;">
                </div>
                <button class="btn btn-primary" id="addStudentBtn">إضافة طالب جديد</button>
            </header>
            <div style="display:flex; gap:0.5rem; margin-bottom:1rem; overflow-x:auto; padding-bottom:0.5rem;">
                ${tabs.map(t => `<button class="btn ${this.currentStudentTab === t ? 'btn-primary' : 'btn-light'}" onclick="app.ui.switchTab('currentStudentTab', '${t}')">${t}</button>`).join('')}
            </div>
            <div class="card">
                <table>
                    <thead>
                        <tr>
                            <th onclick="app.ui.setSort('name')" style="cursor:pointer;">الاسم ${this.ui.getSortIcon('name')}</th>
                            <th onclick="app.ui.setSort('age')" style="cursor:pointer;">السن ${this.ui.getSortIcon('age')}</th>
                            <th>تليفون ولي الأمر</th>
                            <th>الموعد</th>
                            <th>الحالة المالية</th>
                            <th>عمليات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${filtered.map(s => `
                            <tr>
                                <td>${s.name}</td>
                                <td>${s.age}</td>
                                <td>${s.phone}</td>
                                <td>${s.registrations?.[this.currentStudentTab]?.hours || '--'}</td>
                                <td><span class="status-badge ${this.isPaid(s, this.currentStudentTab) ? 'present' : 'absent'}">${this.isPaid(s, this.currentStudentTab) ? 'مدفوع' : 'جزئي'}</span></td>
                                <td>
                                    <div style="display:flex; gap:0.3rem;">
                                        <button class="btn btn-primary" style="padding:0.3rem 0.6rem; font-size:0.8rem;" onclick="window.editStudent(${s.id})">تعديل</button>
                                        <button class="btn" style="background:#8b5cf6; color:white; padding:0.3rem 0.6rem; font-size:0.8rem;" onclick="window.openProgressModal(${s.id})">سجل الحفظ</button>
                                        <button class="btn btn-danger" style="padding:0.3rem 0.6rem; font-size:0.8rem;" onclick="window.deleteStudent(${s.id})">حذف</button>
                                    </div>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;

        // إصلاح البحث بدون فقدان التركيز
        const searchInput = document.getElementById('studentSearch');
        searchInput.addEventListener('input', (e) => {
            this.studentSearchQuery = e.target.value;
            this.render();
            const input = document.getElementById('studentSearch');
            input.focus();
            input.setSelectionRange(input.value.length, input.value.length);
        });

        // ربط زر الإضافة
        document.getElementById('addStudentBtn')?.addEventListener('click', () => {
            this.editingStudentId = null;
            document.getElementById('studentForm').reset();
            document.getElementById('activitiesDetailsContainer').innerHTML = '';
            document.querySelector('#studentModal h2').innerText = 'تسجيل طالب جديد';
            document.getElementById('studentModal').style.display = 'flex';
        });
    }

    async renderAttendance(container) {
        const tabs = ['دورة مكثفة', 'حلقات قرانية', 'علوم شرعية', 'نور البيان'];
        const todayStr = new Date().toISOString().split('T')[0];
        const attendanceData = await db.getAttendanceByDate(todayStr);
        const dayIndex = new Date().getDay();
        const timeSlots = ['9:00 - 12:00', '1:00 - 3:00', '3:00 - 5:00', '5:00 - 7:00', '7:00 - 9:00'];

        const rows = await this.attendance.getTodayAttendanceRows(attendanceData, dayIndex);
        const filteredRows = rows.filter(r => r.includes(this.currentAttendanceTab) && (this.currentAttendanceTime === '' || r.includes(this.currentAttendanceTime)));

        container.innerHTML = `
            <header><h1>كشف الحضور اليومي - ${todayStr}</h1></header>
            <div style="display:flex; gap:0.5rem; margin-bottom:1rem; overflow-x:auto;">
                ${tabs.map(t => `<button class="btn ${this.currentAttendanceTab === t ? 'btn-primary' : 'btn-light'}" onclick="app.ui.switchTab('currentAttendanceTab', '${t}')">${t}</button>`).join('')}
            </div>
            <div class="card" style="margin-bottom:1rem; background:#f0f7ff;">
                <div class="form-group" style="margin-bottom:0; display:flex; align-items:center; gap:1rem; padding:0.5rem;">
                    <label>🎯 فلتر الموعد:</label>
                    <select onchange="app.ui.switchAttendanceTime(this.value)" style="max-width:250px;">
                        <option value="">-- كل المواعيد --</option>
                        ${timeSlots.map(t => `<option value="${t}" ${this.currentAttendanceTime === t ? 'selected' : ''}>${t}</option>`).join('')}
                    </select>
                </div>
            </div>
            <div class="card">
                <table>
                    <thead><tr><th>الاسم</th><th>النشاط</th><th>الموعد</th><th>الحالة</th><th>إجراء</th></tr></thead>
                    <tbody>${filteredRows.join('') || '<tr><td colspan="5" style="text-align:center">لا يوجد طلاب</td></tr>'}</tbody>
                </table>
            </div>
        `;
    }

    renderResults(container) {
        const tabs = ['دورة مكثفة', 'حلقات قرانية', 'علوم شرعية', 'نور البيان'];
        container.innerHTML = `
            <header style="display:flex; justify-content:space-between; align-items:center;">
                <h1>لوحة شرف ونتائج الطلاب</h1>
                <button class="btn btn-primary" onclick="document.getElementById('examModal').style.display='flex'">+ إضافة نتيجة اختبار</button>
            </header>
            <div style="display:flex; gap:0.5rem; margin-bottom:1rem;">
                ${tabs.map(t => `<button class="btn ${this.currentResultsTab === t ? 'btn-primary' : 'btn-light'}" onclick="app.ui.switchTab('currentResultsTab', '${t}')">${t}</button>`).join('')}
            </div>
            <div id="resultsBoard"></div>
        `;
        this.results.generateRankingBoard('2026-04-01', '2026-05-31', document.getElementById('resultsBoard'));
    }

    renderFinance(container) {
        container.innerHTML = `
            <header><h1>سجل الحسابات والاشتراكات</h1></header>
            <div class="card">
                <table>
                    <thead>
                        <tr>
                            <th>الاسم</th>
                            <th>النشاط الحالي</th>
                            <th>إجمالي المطلوب</th>
                            <th>المدفوع</th>
                            <th>المتبقي</th>
                            <th>الحالة</th>
                            <th>العمليات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${this.students.map(s => {
                            const reg = s.registrations?.[Object.keys(s.registrations)[0]] || { price: 0, paid: 0, discount: 0 };
                            const pending = reg.price - reg.paid - reg.discount;
                            return `
                            <tr>
                                <td>${s.name}</td>
                                <td>${(s.activities || []).join('، ')}</td>
                                <td>${reg.price} ج.م</td>
                                <td>${reg.paid} ج.م</td>
                                <td>${pending} ج.م</td>
                                <td><span class="status-badge ${pending <= 0 ? 'present' : 'absent'}">${pending <= 0 ? 'مسدد' : 'مطلوب'}</span></td>
                                <td><button class="btn btn-primary" onclick="window.payStudent(${s.id})">تسديد</button></td>
                            </tr>`;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }
}

// أزرار التسديد
window.payStudent = async (id) => {
    const student = app.students.find(s => s.id === id);
    const amount = prompt(`أدخل المبلغ المراد تسديده للطالب: ${student.name}`);
    if (amount && !isNaN(amount)) {
        // تسديد لأول نشاط كمثال أو تعديل المنطق لاحقاً
        const activities = student.activities || [];
        if (activities.length === 0) return alert('الطالب غير مشترك في أي نشاط');
        const firstAct = activities[0];
        if (!student.registrations) student.registrations = {};
        if (!student.registrations[firstAct]) student.registrations[firstAct] = { price: 0, paid: 0, discount: 0 };
        student.registrations[firstAct].paid += parseFloat(amount);
        await db.updateStudent(student);
        app.render();
    }
};

const app = new DarApp();
window.app = app;
