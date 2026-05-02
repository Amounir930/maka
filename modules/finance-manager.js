/**
 * مدير الحسابات والاشتراكات (Finance Manager)
 * مسؤول عن عرض الحالة المالية وتسديد الرسوم
 */

class FinanceManager {
    constructor(app) {
        this.app = app;
    }

    render(container) {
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
                        ${this.app.students.map(s => {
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

    async payStudent(id) {
        const student = this.app.students.find(s => s.id === id);
        const amount = prompt(`أدخل المبلغ المراد تسديده للطالب: ${student.name}`);
        if (amount && !isNaN(amount)) {
            const activities = student.activities || [];
            if (activities.length === 0) return alert('الطالب غير مشترك في أي نشاط');
            const firstAct = activities[0];
            if (!student.registrations) student.registrations = {};
            if (!student.registrations[firstAct]) student.registrations[firstAct] = { price: 0, paid: 0, discount: 0 };
            student.registrations[firstAct].paid += parseFloat(amount);
            await db.updateStudent(student);
            this.app.render();
        }
    }
}

window.FinanceManager = FinanceManager;
