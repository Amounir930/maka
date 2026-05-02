/**
 * منطق لوحة التحكم (dashboard.js)
 */

async function init() {
    await db.init();
    const students = await db.getAllStudents();
    const todayStr = new Date().toISOString().split('T')[0];
    const attendance = await db.getAttendanceByDate(todayStr);

    // حساب إجمالي الطلاب المتوقع حضورهم اليوم بناءً على الأنظمة الجديدة
    let expectedCount = 0;
    students.forEach(s => {
        Object.keys(s.registrations || {}).forEach(actName => {
            const reg = s.registrations[actName];
            if (db.isExpectedToday(reg, todayStr)) {
                expectedCount++;
            }
        });
    });

    const actualCount = attendance.filter(a => a.status === 'حاضر').length;
    const rate = expectedCount > 0 ? ((actualCount / expectedCount) * 100).toFixed(1) : 0;

    // تحديث الأرقام الإحصائية
    document.getElementById('totalStudentsStat').innerText = students.length;
    document.getElementById('totalExpectedToday').innerText = expectedCount;
    document.getElementById('actualAttendanceToday').innerText = actualCount;
    document.getElementById('attendanceRateToday').innerText = `${rate}%`;

    renderTodayTable(students, attendance, todayStr);
}

/**
 * عرض جدول الطلاب المقرر حضورهم اليوم
 */
function renderTodayTable(students, attendance, todayStr) {
    const tbody = document.querySelector('#dashboardTable tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    students.forEach(s => {
        Object.keys(s.registrations || {}).forEach(actName => {
            const reg = s.registrations[actName];
            
            // استخدام الوظيفة الذكية من db.js
            if (db.isExpectedToday(reg, todayStr)) {
                const record = attendance.find(a => a.studentId === s.id && a.activity === actName);
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td style="font-weight:600;">${s.name}</td>
                    <td><span class="status-badge" style="background:#f1f5f9; color:var(--primary); font-size:0.8rem;">${actName}</span></td>
                    <td style="color:var(--text-muted);">${reg.hours || '--'}</td>
                    <td>
                        <span class="status-badge ${record ? getStatusClass(record.status) : ''}">
                            ${record ? record.status : 'في انتظار الحضور'}
                        </span>
                    </td>
                `;
                tbody.appendChild(tr);
            }
        });
    });

    if (tbody.innerHTML === '') {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:2rem; color:var(--text-muted);">لا يوجد طلاب مقرر حضورهم اليوم.</td></tr>';
    }
}

function getStatusClass(status) {
    if (status === 'حاضر') return 'present';
    if (status === 'غائب') return 'absent';
    if (status === 'متأخر') return 'late';
    return '';
}

/**
 * فحص سلامة البيانات والاتصال
 */
async function checkDataIntegrity() {
    try {
        const s = await db.getAllStudents();
        const a = await db.performTransaction('attendance', 'readonly', st => st.getAll());
        const p = await db.performTransaction('progress', 'readonly', st => st.getAll());
        
        alert(`✅ اتصال قاعدة البيانات سليم:\n- الطلاب المسجلين: ${s.length}\n- سجلات الحضور: ${a.length}\n- سجلات التقدم: ${p.length}\n\nإذا كانت الأرقام أصفاراً، يرجى الضغط على زر "تهيئة بيانات النظام" لتوليد بيانات تجريبية.`);
    } catch (e) {
        alert('❌ هناك مشكلة في الاتصال بقاعدة البيانات: ' + e.message);
    }
}

/**
 * إعادة ضبط النظام (Seed Data)
 */
async function resetSystem() {
    if (confirm('هل أنت متأكد من مسح كافة البيانات وإنشاء الطلاب التجريبيين بالأنظمة الجديدة؟')) {
        try {
            const btn = event.target;
            const originalText = btn.innerText;
            btn.disabled = true;
            btn.innerText = 'جاري التهيئة...';

            await db.seedData();
            
            alert('تم إعادة ضبط النظام بنجاح بالأنظمة التعليمية الجديدة.');
            location.reload();
        } catch (e) {
            alert('حدث خطأ أثناء إعادة الضبط: ' + e.message);
            console.error(e);
        }
    }
}

window.onload = init;
window.resetSystem = resetSystem;
window.checkDataIntegrity = checkDataIntegrity;
