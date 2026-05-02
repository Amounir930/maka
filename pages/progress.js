/**
 * منطق سجل التقدم اليومي (progress.js)
 */

let currentTab = 'الكل';
let students = [];

function normalizeArabic(text) {
    if (!text) return '';
    return text.replace(/[أإآا]/g, 'ا').replace(/[ةه]/g, 'ه').replace(/[ىي]/g, 'ي').trim();
}

let sortConfig = { key: 'date', direction: 'desc' };

async function init() {
    await db.init();
    await db.cleanupOrphans();
    students = await db.getAllStudents();
    updateDatalists();
    updateStudentFilter();

    // التحقق من وجود ID في الرابط (للقادمين من صفحة الطلاب)
    const urlParams = new URLSearchParams(window.location.search);
    const studentId = urlParams.get('id');
    if (studentId) {
        const filter = document.getElementById('studentFilter');
        if (filter) filter.value = studentId;
    }

    renderProgressTable();
    setupEventListeners();
}

function setupEventListeners() {
    document.getElementById('addProgressBtn').onclick = () => {
        document.getElementById('progressForm').reset();
        document.getElementById('progressForm').date.value = new Date().toISOString().split('T')[0];
        document.getElementById('progressModal').style.display = 'flex';
    };

    document.getElementById('progressForm').onsubmit = handleProgressSubmit;
    
    document.querySelector('input[name="studentSearch"]').oninput = (e) => {
        const student = students.find(s => s.name === e.target.value);
        const select = document.getElementById('modalActivitySelect');
        select.innerHTML = '';
        if (student && student.activities) {
            student.activities.forEach(act => {
                select.innerHTML += `<option value="${act}">${act}</option>`;
            });
        }
    };
}

function updateStudentFilter() {
    const filter = document.getElementById('studentFilter');
    if (!filter) return;
    filter.innerHTML = '<option value="الكل">جميع الطلاب</option>';
    students.forEach(s => {
        filter.innerHTML += `<option value="${s.id}">${s.name}</option>`;
    });
}

function updateDatalists() {
    const list = document.getElementById('studentsList');
    if (!list) return;
    list.innerHTML = students.map(s => `<option value="${s.name}">`).join('');
}

async function renderProgressTable() {
    const tbody = document.querySelector('#progressTable tbody');
    if (!tbody) return;
    const allProgress = await db.performTransaction('progress', 'readonly', store => store.getAll());
    const selectedStudentId = document.getElementById('studentFilter').value;
    const summaryContainer = document.getElementById('studentSummary');
    
    tbody.innerHTML = '';
    if (summaryContainer) summaryContainer.innerHTML = '';
    
    const normalizedCurrentTab = normalizeArabic(currentTab);
    
    // 1. عرض ملخص الرحلة إذا تم اختيار طالب محدد
    if (selectedStudentId !== 'الكل') {
        const student = students.find(s => s.id.toString() === selectedStudentId);
        if (student && summaryContainer) {
            const regKey = currentTab === 'الكل' ? Object.keys(student.registrations || {})[0] : currentTab;
            const initialNotes = student.registrations?.[regKey]?.initial || 'لا توجد ملاحظات مبدئية مسجلة.';
            
            summaryContainer.innerHTML = `
                <div class="card" style="background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%); border: 1px solid #bae6fd; padding: 1.2rem; margin-bottom: 1.5rem;">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                        <div>
                            <h2 style="color: #0369a1; margin-bottom: 0.5rem;">رحلة الطالب: ${student.name}</h2>
                            <p style="font-size: 0.9rem; color: #075985;"><b>نقطة الانطلاق:</b> ${initialNotes}</p>
                        </div>
                        <div style="text-align: right; font-size: 0.85rem; color: #075985;">
                            <div>العمر: ${student.age} سنة</div>
                            <div>القسم الحالي: ${regKey || 'غير محدد'}</div>
                        </div>
                    </div>
                </div>
            `;
        }
    }

    let filteredProgress = allProgress.filter(p => {
        const matchesTab = currentTab === 'الكل' || normalizeArabic(p.activity) === normalizedCurrentTab;
        const matchesStudent = selectedStudentId === 'الكل' || p.studentId.toString() === selectedStudentId;
        const studentExists = students.some(s => s.id === p.studentId);
        return matchesTab && matchesStudent && studentExists;
    });

    // تطبيق الترتيب الذكي
    filteredProgress.sort((a, b) => {
        let valA, valB;
        if (sortConfig.key === 'studentId') {
            valA = (students.find(s => s.id === a.studentId)?.name || '');
            valB = (students.find(s => s.id === b.studentId)?.name || '');
        } else {
            valA = a[sortConfig.key];
            valB = b[sortConfig.key];
        }

        if (valA === undefined || valA === null) valA = '';
        if (valB === undefined || valB === null) valB = '';

        if (typeof valA === 'string' || typeof valB === 'string') {
            return sortConfig.direction === 'asc' 
                ? String(valA).localeCompare(String(valB), 'ar') 
                : String(valB).localeCompare(String(valA), 'ar');
        } else {
            return sortConfig.direction === 'asc' ? valA - valB : valB - valA;
        }
    });

    if (filteredProgress.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:2rem; color:var(--text-muted);">لا يوجد سجلات تقدم متاحة حالياً.</td></tr>';
        return;
    }

    filteredProgress.forEach(p => {
        const student = students.find(s => s.id === p.studentId);
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="color:var(--text-muted); font-size:0.85rem;">${p.date}</td>
            <td style="font-weight:600;">${student ? student.name : 'غير معروف'}</td>
            <td><span class="status-badge" style="background:#f1f5f9; color:var(--primary);">${p.activity}</span></td>
            <td>${p.memorized}</td>
            <td style="color:var(--text-muted); font-style:italic;">${p.nextAssignment || '--'}</td>
        `;
        tbody.appendChild(tr);
    });
}

function requestSort(key) {
    if (sortConfig.key === key) {
        sortConfig.direction = sortConfig.direction === 'asc' ? 'desc' : 'asc';
    } else {
        sortConfig.key = key;
        sortConfig.direction = 'asc';
    }
    renderProgressTable();
}

async function handleProgressSubmit(e) {
    e.preventDefault();
    const formData = new FormData(e.target);
    const studentName = formData.get('studentSearch');
    const student = students.find(s => normalizeArabic(s.name) === normalizeArabic(studentName));

    if (!student) {
        alert('خطأ: لم يتم العثور على الطالب');
        return;
    }

    const progressData = {
        studentId: student.id,
        activity: formData.get('activity'),
        date: formData.get('date'),
        memorized: formData.get('memorized'),
        nextAssignment: formData.get('nextAssignment')
    };

    try {
        await db.addProgress(progressData);
        alert('✅ تم حفظ التقدم');
        closeModal('progressModal');
        renderProgressTable();
    } catch (error) {
        console.error(error);
        alert('حدث خطأ أثناء الحفظ');
    }
}

function switchTab(tab) {
    currentTab = tab;
    const buttons = document.querySelectorAll('#activityTabs button');
    buttons.forEach(btn => {
        btn.classList.remove('btn-primary');
        btn.classList.add('btn-light');
        if (btn.innerText.trim() === tab.trim()) {
            btn.classList.add('btn-primary');
            btn.classList.remove('btn-light');
        }
    });
    renderProgressTable();
}

function closeModal(id) {
    document.getElementById(id).style.display = 'none';
}

window.onload = init;
window.switchTab = switchTab;
window.closeModal = closeModal;
