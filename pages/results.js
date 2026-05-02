let currentTab = 'دورة مكثفة';
let students = [];
let sortConfig = { key: 'name', direction: 'asc' };

function normalizeArabic(text) {
    if (!text) return '';
    return text.replace(/[أإآا]/g, 'ا').replace(/[ةه]/g, 'ه').replace(/[ىي]/g, 'ي').trim();
}

async function init() {
    await db.init();
    students = await db.getAllStudents();
    updateStudentList();
    renderResults();

    document.getElementById('addResultBtn').onclick = () => {
        document.getElementById('examForm').reset();
        document.getElementById('examForm').date.value = new Date().toISOString().split('T')[0];
        document.getElementById('examModal').style.display = 'flex';
    };

    document.getElementById('examForm').onsubmit = handleExamSubmit;

    document.querySelector('input[name="studentSearch"]').oninput = (e) => {
        const student = students.find(s => s.name === e.target.value);
        const select = document.getElementById('modalActivitySelect');
        select.innerHTML = '';
        if (student && student.activities) {
            student.activities.forEach(act => {
                const selected = (currentTab !== 'الكل' && act === currentTab) ? 'selected' : '';
                select.innerHTML += `<option value="${act}" ${selected}>${act}</option>`;
            });
        }
    };
}

function updateStudentList() {
    const list = document.getElementById('studentsList');
    list.innerHTML = students.map(s => `<option value="${s.name}">`).join('');
}

async function renderResults() {
    const container = document.getElementById('resultsBoard');
    if (!container) return;
    
    try {
        students = await db.getAllStudents();
        const allResults = await db.getAllExamResults();
        const allAttendance = await db.performTransaction('attendance', 'readonly', (store) => store.getAll());
        
        const normalizedCurrentTab = normalizeArabic(currentTab);

        const activityStudents = students.filter(s => {
            if (currentTab === 'الكل') return true;
            return (s.activities || []).map(a => normalizeArabic(a)).includes(normalizedCurrentTab);
        });

        if (activityStudents.length === 0) {
            container.innerHTML = `
                <div style="text-align:center; padding: 3rem; color: var(--text-muted); background: #f8fafc; border-radius: 12px; border: 2px dashed #e2e8f0;">
                    <p style="font-size: 1.1rem; margin-bottom: 0.5rem;">لا يوجد طلاب مسجلون في قسم (${currentTab}) حالياً.</p>
                </div>
            `;
            return;
        }

        let performanceData = activityStudents.map(s => {
            const studentAttendance = allAttendance.filter(a => {
                const matchId = a.studentId === s.id;
                const matchTab = currentTab === 'الكل' || normalizeArabic(a.activity) === normalizedCurrentTab;
                return matchId && matchTab;
            });
            const totalDays = studentAttendance.length;
            const presentDays = studentAttendance.filter(a => a.status === 'حاضر' || a.status === 'متأخر').length;
            const attendanceRate = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

            const studentExams = allResults.filter(r => {
                const matchId = r.studentId === s.id;
                const matchTab = currentTab === 'الكل' || normalizeArabic(r.activity) === normalizedCurrentTab;
                return matchId && matchTab;
            });
            const avgScore = studentExams.length > 0 
                ? parseFloat((studentExams.reduce((sum, r) => sum + (r.score / r.totalScore), 0) / studentExams.length * 100).toFixed(1))
                : 0;

            const finalGrade = parseFloat((avgScore * 0.5 + attendanceRate * 0.5).toFixed(1));

            return { student: s, attendanceRate, avgScore, finalGrade, examCount: studentExams.length };
        });

        // تطبيق الترتيب
        performanceData.sort((a, b) => {
            let valA, valB;
            if (sortConfig.key === 'name') {
                valA = a.student.name;
                valB = b.student.name;
            } else {
                valA = a[sortConfig.key];
                valB = b[sortConfig.key];
            }

            if (typeof valA === 'string') {
                return sortConfig.direction === 'asc' 
                    ? valA.localeCompare(valB, 'ar') 
                    : valB.localeCompare(valA, 'ar');
            } else {
                return sortConfig.direction === 'asc' ? valA - valB : valB - valA;
            }
        });

        container.innerHTML = `
            <h3 style="margin-bottom: 1rem; font-size: 1.1rem; color: var(--text-main);">مصفوفة الأداء الأكاديمي والتقييم الآلي</h3>
            <table class="compact-table">
                <thead>
                    <tr>
                        <th onclick="requestSort('name')" style="cursor:pointer;">اسم الطالب ↕</th>
                        <th onclick="requestSort('attendanceRate')" style="cursor:pointer; text-align:center;">نسبة الحضور ↕</th>
                        <th onclick="requestSort('avgScore')" style="cursor:pointer; text-align:center;">متوسط الاختبارات ↕</th>
                        <th onclick="requestSort('finalGrade')" style="cursor:pointer; text-align:center;">التقييم العام ↕</th>
                        <th>إجراء</th>
                    </tr>
                </thead>
                <tbody>
                    ${performanceData.map(p => {
                        const gradeColor = p.finalGrade >= 90 ? '#10b981' : (p.finalGrade >= 75 ? '#4f46e5' : '#ef4444');
                        return `
                            <tr>
                                <td style="font-weight:600;">${p.student.name}</td>
                                <td style="text-align:center; font-weight:bold; color:#f59e0b;">${p.attendanceRate}%</td>
                                <td style="text-align:center; font-weight:bold; color:var(--primary);">${p.avgScore}%</td>
                                <td style="text-align:center;">
                                    <span class="status-badge" style="background:${gradeColor}15; color:${gradeColor}; border:1px solid ${gradeColor}30; font-weight:800;">
                                        ${p.finalGrade}%
                                    </span>
                                </td>
                                <td>
                                    <button class="btn btn-primary" style="padding:0.3rem 0.6rem; font-size:0.8rem;" onclick="quickAddResult('${p.student.name}')">رصد درجة</button>
                                </td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>

            <div style="margin-top: 1.5rem; padding: 1rem; background: #fffbeb; border-radius: 8px; border: 1px solid #fef3c7; font-size: 0.85rem; color: #92400e;">
                تنبيه: التقييم العام يتم احتسابه تلقائياً بنسبة (50% متوسط الاختبارات + 50% نسبة الحضور الفعلي).
            </div>
        `;

    } catch (e) {
        console.error('Error rendering performance matrix:', e);
        container.innerHTML = '<p style="color:red; text-align:center;">حدث خطأ أثناء تحميل البيانات</p>';
    }
}

function requestSort(key) {
    if (sortConfig.key === key) {
        sortConfig.direction = sortConfig.direction === 'asc' ? 'desc' : 'asc';
    } else {
        sortConfig.key = key;
        sortConfig.direction = 'asc';
    }
    renderResults();
}

function quickAddResult(studentName) {
    document.getElementById('examForm').reset();
    document.getElementById('examForm').date.value = new Date().toISOString().split('T')[0];
    document.getElementById('examForm').studentSearch.value = studentName;
    const event = new Event('input', { bubbles: true });
    document.querySelector('input[name="studentSearch"]').dispatchEvent(event);
    document.getElementById('examModal').style.display = 'flex';
}

async function handleExamSubmit(e) {
    e.preventDefault();
    const formData = new FormData(e.target);
    const studentName = formData.get('studentSearch');
    const student = students.find(s => normalizeArabic(s.name) === normalizeArabic(studentName));

    if (!student) {
        alert('خطأ: لم يتم العثور على اسم الطالب.');
        return;
    }

    const resultData = {
        studentId: student.id,
        activity: formData.get('activity'),
        examName: formData.get('examName'),
        score: parseFloat(formData.get('score')),
        totalScore: 100,
        date: formData.get('date')
    };

    try {
        await db.addExamResult(resultData);
        alert('✅ تم اعتماد نتيجة الاختبار وحفظها بنجاح.');
        closeModal('examModal');
        renderResults();
    } catch (error) {
        console.error('فشل في حفظ النتيجة:', error);
        alert('حدث خطأ أثناء محاولة الحفظ.');
    }
}

function switchTab(tab) {
    currentTab = tab;
    const buttons = document.querySelectorAll('#activityTabs button');
    buttons.forEach(btn => {
        btn.classList.remove('btn-primary');
        btn.classList.add('btn-light');
        if(btn.innerText.trim() === tab.trim()) {
            btn.classList.add('btn-primary');
            btn.classList.remove('btn-light');
        }
    });
    renderResults();
}

function closeModal(id) {
    document.getElementById(id).style.display = 'none';
}

window.onload = init;
window.switchTab = switchTab;
window.closeModal = closeModal;
window.requestSort = requestSort;
