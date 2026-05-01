// محرك التطبيق - دار مكة

class DarApp {
    constructor() {
        this.currentView = 'dashboard';
        this.students = [];
        this.attendance = [];
        this.init();
    }

    async init() {
        await db.init();
        this.setupEventListeners();
        this.render();
    }

    setupEventListeners() {
        // التنقل بين الصفحات
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                this.currentView = e.target.dataset.view;
                document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
                e.target.classList.add('active');
                this.render();
            });
        });

        // فتح نافذة إضافة طالب
        document.getElementById('addStudentBtn')?.addEventListener('click', () => {
            document.getElementById('studentModal').style.display = 'flex';
        });

        // حفظ الطالب الجديد
        document.getElementById('studentForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            const isExempt = formData.get('isExempt') === 'on';
            
            const student = {
                name: formData.get('name'),
                phone: formData.get('phone'),
                age: formData.get('age'),
                activity: formData.get('activity'),
                system: formData.get('system'),
                subSystem: formData.get('subSystem'),
                price: isExempt ? 0 : parseFloat(formData.get('price')),
                paid: isExempt ? 0 : parseFloat(formData.get('paid') || 0),
                discount: isExempt ? 0 : parseFloat(formData.get('discount') || 0),
                isExempt: isExempt,
                status: isExempt ? 'معفي' : (parseFloat(formData.get('price')) <= parseFloat(formData.get('paid') || 0) + parseFloat(formData.get('discount') || 0) ? 'مدفوع' : 'جزئي')
            };

            await db.addStudent(student);
            e.target.reset();
            document.getElementById('studentModal').style.display = 'none';
            this.render();
        });

        // إغلاق المودال
        window.onclick = (event) => {
            if (event.target.className === 'modal') {
                event.target.style.display = 'none';
            }
        };
    }

    async render() {
        const container = document.getElementById('view-container');
        this.students = await db.getAllStudents();

        switch (this.currentView) {
            case 'dashboard':
                this.renderDashboard(container);
                break;
            case 'attendance':
                this.renderAttendance(container);
                break;
            case 'students':
                this.renderStudents(container);
                break;
            case 'finance':
                this.renderFinance(container);
                break;
            case 'followup':
                this.renderFollowUp(container);
                break;
        }
    }

    renderDashboard(container) {
        const totalPaid = this.students.reduce((sum, s) => sum + (s.paid || 0), 0);
        const totalPending = this.students.reduce((sum, s) => sum + (s.price - (s.paid || 0) - (s.discount || 0)), 0);

        container.innerHTML = `
            <div class="header">
                <h1>لوحة التحكم</h1>
                <p>مرحباً بك في دار مكة لتحفيظ القرآن الكريم</p>
            </div>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem;">
                <div class="card">
                    <h3>إجمالي الطلاب</h3>
                    <p style="font-size: 2rem; color: var(--primary);">${this.students.length}</p>
                </div>
                <div class="card">
                    <h3>المحصلة المالية</h3>
                    <p style="font-size: 2rem; color: var(--success);">${totalPaid} ج.م</p>
                </div>
                <div class="card">
                    <h3>مبالغ متبقية</h3>
                    <p style="font-size: 2rem; color: var(--danger);">${totalPending} ج.م</p>
                </div>
            </div>
            <div class="card" style="margin-top: 2rem;">
                <h3>طلاب مفترض حضورهم اليوم</h3>
                ${this.getTodayAttendanceTable()}
            </div>
        `;
    }

    renderStudents(container) {
        container.innerHTML = `
            <header>
                <h1>قائمة الطلاب</h1>
                <button class="btn btn-primary" id="addStudentBtn">إضافة طالب جديد</button>
            </header>
            <div class="card">
                <table>
                    <thead>
                        <tr>
                            <th>الاسم</th>
                            <th>النشاط</th>
                            <th>نظام الحضور</th>
                            <th>تليفون ولي الأمر</th>
                            <th>الحالة المالية</th>
                            <th>عمليات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${this.students.map(s => `
                            <tr>
                                <td>${s.name}</td>
                                <td>${s.activity}</td>
                                <td>${s.system}</td>
                                <td>${s.phone}</td>
                                <td><span class="status-badge ${s.status === 'مدفوع' ? 'present' : (s.status === 'معفي' ? 'exempt' : 'absent')}">${s.status}</span></td>
                                <td><button class="btn btn-danger" onclick="deleteStudent(${s.id})">حذف</button></td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
        // إعادة ربط حدث الزر بعد الرندر
        document.getElementById('addStudentBtn')?.addEventListener('click', () => {
            document.getElementById('studentModal').style.display = 'flex';
        });
    }

    async renderAttendance(container) {
        const todayStr = new Date().toISOString().split('T')[0];
        const attendanceData = await db.getAttendanceByDate(todayStr);
        const today = new Date().getDay();
        const todayStudents = this.students.filter(s => this.isStudentSupposedToBePresent(s, today));

        container.innerHTML = `
            <header>
                <h1>كشف الحضور اليومي - ${todayStr}</h1>
            </header>
            <div class="card">
                <table>
                    <thead>
                        <tr>
                            <th>اسم الطالب</th>
                            <th>النشاط</th>
                            <th>الحالة</th>
                            <th>إجراء</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${todayStudents.map(s => {
                            const record = attendanceData.find(a => a.studentId === s.id);
                            return `
                            <tr>
                                <td>${s.name}</td>
                                <td>${s.activity}</td>
                                <td><span class="status-badge ${record?.status === 'حاضر' ? 'present' : 'absent'}">${record?.status || 'غائب'}</span></td>
                                <td>
                                    <button class="btn btn-success" onclick="markAttendance(${s.id}, 'حاضر')">حاضر</button>
                                    <button class="btn btn-danger" onclick="markAttendance(${s.id}, 'غائب')">غائب</button>
                                </td>
                            </tr>`;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    renderFinance(container) {
        container.innerHTML = `
            <header>
                <h1>سجل الحسابات والاشتراكات</h1>
            </header>
            <div class="card">
                <table>
                    <thead>
                        <tr>
                            <th>الاسم</th>
                            <th>إجمالي الاشتراك</th>
                            <th>المدفوع</th>
                            <th>الخصم</th>
                            <th>المتبقي</th>
                            <th>الحالة</th>
                            <th>العمليات</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${this.students.map(s => {
                            const pending = s.price - (s.paid || 0) - (s.discount || 0);
                            return `
                            <tr>
                                <td>${s.name}</td>
                                <td>${s.price} ج.م</td>
                                <td>${s.paid} ج.م</td>
                                <td>${s.discount} ج.م</td>
                                <td>${pending} ج.م</td>
                                <td><span class="status-badge ${s.isExempt ? 'exempt' : (pending <= 0 ? 'present' : 'absent')}">${s.isExempt ? 'معفي' : (pending <= 0 ? 'مسدد' : 'مطلوب')}</span></td>
                                <td>
                                    <button class="btn btn-primary" onclick="payStudent(${s.id})">تسديد مبلغ</button>
                                </td>
                            </tr>`;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    renderFollowUp(container) {
        const today = new Date().toISOString().split('T')[0];
        const monthAgo = new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0];

        container.innerHTML = `
            <header>
                <h1>متابعة وتقييم الطلاب</h1>
            </header>
            <div class="card">
                <form id="followUpForm" style="display: grid; grid-template-columns: 2fr 1fr 1fr auto; gap: 1rem; align-items: end;">
                    <div class="form-group">
                        <label>اختر الطالب</label>
                        <select name="studentId" required>
                            <option value="">-- اختر طالب --</option>
                            ${this.students.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label>من تاريخ</label>
                        <input type="date" name="fromDate" value="${monthAgo}" required>
                    </div>
                    <div class="form-group">
                        <label>إلى تاريخ</label>
                        <input type="date" name="toDate" value="${today}" required>
                    </div>
                    <button type="submit" class="btn btn-primary" style="height: 45px;">عرض التقرير</button>
                </form>
            </div>
            <div id="followUpResult"></div>
        `;

        document.getElementById('followUpForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            const studentId = parseInt(formData.get('studentId'));
            const fromDate = formData.get('fromDate');
            const toDate = formData.get('toDate');
            
            const student = this.students.find(s => s.id === studentId);
            const attendance = await db.getStudentAttendance(studentId);
            
            this.generateFollowUpReport(student, attendance, fromDate, toDate);
        });
    }

    generateFollowUpReport(student, attendance, fromDate, toDate) {
        const resultDiv = document.getElementById('followUpResult');
        const rangeDays = this.getDaysInRange(fromDate, toDate);
        
        let supposedDaysCount = 0;
        let attendedDaysCount = 0;
        const reportLines = [];

        rangeDays.forEach(date => {
            const dateStr = date.toISOString().split('T')[0];
            const dayIndex = date.getDay();
            const dayName = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'][dayIndex];

            if (this.isStudentSupposedToBePresent(student, dayIndex)) {
                supposedDaysCount++;
                const record = attendance.find(a => a.date === dateStr);
                const isPresent = record?.status === 'حاضر';
                if (isPresent) attendedDaysCount++;

                reportLines.push(`
                    <tr>
                        <td>${dateStr}</td>
                        <td>${dayName}</td>
                        <td><span class="status-badge ${isPresent ? 'present' : 'absent'}">${isPresent ? 'حاضر' : 'غائب'}</span></td>
                    </tr>
                `);
            }
        });

        const percentage = supposedDaysCount > 0 ? Math.round((attendedDaysCount / supposedDaysCount) * 100) : 0;
        let rating = 'غير محدد';
        let ratingColor = 'var(--text-muted)';

        if (percentage >= 90) { rating = 'امتياز 🌟'; ratingColor = 'var(--success)'; }
        else if (percentage >= 80) { rating = 'جيد جداً 👍'; ratingColor = 'var(--primary)'; }
        else if (percentage >= 65) { rating = 'جيد 🆗'; ratingColor = 'var(--warning)'; }
        else { rating = 'ضعيف (يحتاج متابعة) ⚠️'; ratingColor = 'var(--danger)'; }

        resultDiv.innerHTML = `
            <div class="card" style="display: flex; justify-content: space-between; align-items: center; border-right: 5px solid ${ratingColor};">
                <div>
                    <h3>تقييم الطالب: <span style="color: ${ratingColor};">${rating}</span></h3>
                    <p>نسبة الحضور: <strong>${percentage}%</strong> (${attendedDaysCount} من أصل ${supposedDaysCount} يوم مطلوب)</p>
                </div>
                <div style="text-align: left;">
                    <p><strong>النظام:</strong> ${student.system} ${student.subSystem || ''}</p>
                    <p><strong>النشاط:</strong> ${student.activity}</p>
                </div>
            </div>
            <div class="card">
                <table>
                    <thead>
                        <tr>
                            <th>التاريخ</th>
                            <th>اليوم</th>
                            <th>الحالة</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${reportLines.reverse().join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    getDaysInRange(startDate, endDate) {
        const days = [];
        let current = new Date(startDate);
        const end = new Date(endDate);
        while (current <= end) {
            days.push(new Date(current));
            current.setDate(current.getDate() + 1);
        }
        return days;
    }

    getTodayAttendanceTable() {
        const today = new Date().getDay(); // 0=Sun, 1=Mon... 6=Sat
        const todayStudents = this.students.filter(s => this.isStudentSupposedToBePresent(s, today));

        if (todayStudents.length === 0) return '<p>لا يوجد طلاب مجدولين لليوم.</p>';

        return `
            <table>
                <thead>
                    <tr>
                        <th>الاسم</th>
                        <th>النشاط</th>
                        <th>الموعد</th>
                        <th>الحالة</th>
                    </tr>
                </thead>
                <tbody>
                    ${todayStudents.map(s => `
                        <tr>
                            <td>${s.name}</td>
                            <td>${s.activity}</td>
                            <td>${this.getActivityTime(s.activity)}</td>
                            <td><button class="btn btn-success" onclick="markAttendance(${s.id}, 'حاضر')">تحضير</button></td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    }

    isStudentSupposedToBePresent(student, dayIndex) {
        const system = student.system;
        const subSystem = student.subSystem;

        if (system === 'يومي') return dayIndex !== 5; // كل الأيام عدا الجمعة

        if (system === '3 أيام') {
            if (subSystem === 'سبت-اثنين-أربعاء') return [6, 1, 3].includes(dayIndex);
            if (subSystem === 'أحد-ثلاثاء-خميس') return [0, 2, 4].includes(dayIndex);
        }

        if (system === 'يومين') {
            if (subSystem === 'سبت-ثلاثاء') return [6, 2].includes(dayIndex);
            if (subSystem === 'أحد-أربعاء') return [0, 3].includes(dayIndex);
            if (subSystem === 'اثنين-خميس') return [1, 4].includes(dayIndex);
        }

        if (system === 'يوم واحد') {
            const dayMap = { 'السبت': 6, 'الأحد': 0, 'الاثنين': 1, 'الثلاثاء': 2, 'الأربعاء': 3, 'الخميس': 4 };
            return dayMap[subSystem] === dayIndex;
        }

        return true; // للأنظمة الأخرى مؤقتاً
    }

    getActivityTime(activity) {
        const times = {
            'دورة مكثفة': '9:00 - 12:00',
            'حلقات قرانية': 'حسب الحلقة',
            'علوم شرعية': '7:00 - 9:00',
            'نور بيان': '5:00 - 7:00'
        };
        return times[activity] || '--';
    }
}

const app = new DarApp();

window.deleteStudent = async (id) => {
    if(confirm('هل أنت متأكد من حذف هذا الطالب؟')) {
        await db.deleteStudent(id);
        app.render();
    }
};

window.markAttendance = async (studentId, status) => {
    const todayStr = new Date().toISOString().split('T')[0];
    await db.markAttendance({
        studentDate: `${studentId}_${todayStr}`,
        studentId,
        date: todayStr,
        status
    });
    app.render();
};

window.payStudent = async (id) => {
    const student = app.students.find(s => s.id === id);
    const amount = prompt(`إجمالي المطلوب: ${student.price - student.paid - student.discount} ج.م\nأدخل المبلغ المدفوع حالياً:`);
    
    if (amount && !isNaN(amount)) {
        student.paid += parseFloat(amount);
        student.status = (student.paid + student.discount >= student.price) ? 'مدفوع' : 'جزئي';
        await db.updateStudent(student);
        app.render();
    }
};
