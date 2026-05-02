/**
 * منطق صفحة الحضور (attendance.js)
 */

let currentTab = 'دورة مكثفة';
let currentTimeFilter = '';
let sortConfig = { key: 'name', direction: 'asc' };
const todayStr = new Date().toISOString().split('T')[0];

function normalizeArabic(text) {
    if (!text) return '';
    return text.replace(/[أإآا]/g, 'ا').replace(/[ةه]/g, 'ه').replace(/[ىي]/g, 'ي').trim();
}

async function init() {
    await db.init();
    document.getElementById('pageTitle').innerText = `كشف الحضور اليومي - ${todayStr}`;
    renderAttendance();
    
    const timeFilter = document.getElementById('timeFilter');
    if (timeFilter) {
        timeFilter.onchange = (e) => {
            currentTimeFilter = e.target.value;
            renderAttendance();
        };
    }
}

async function renderAttendance() {
    const students = await db.getAllStudents();
    const attendanceData = await db.getAttendanceByDate(todayStr);
    const tbody = document.querySelector('#attendanceTable tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const normalizedCurrentTab = normalizeArabic(currentTab);

    // تصفية الطلاب المتوقع حضورهم اليوم في هذا النشاط
    let filtered = [];
    students.forEach(s => {
        Object.keys(s.registrations || {}).forEach(actName => {
            if (currentTab !== 'الكل' && normalizeArabic(actName) !== normalizedCurrentTab) return;
            
            const reg = s.registrations[actName];
            if (db.isExpectedToday(reg, todayStr)) {
                if (currentTimeFilter && reg.hours !== currentTimeFilter) return;
                filtered.push({ student: s, activity: actName, registration: reg });
            }
        });
    });

    // تطبيق الترتيب
    filtered.sort((a, b) => {
        let valA, valB;
        const studentA = a.student;
        const studentB = b.student;

        if (sortConfig.key === 'status') {
            valA = attendanceData.find(at => at.studentId === studentA.id && at.activity === a.activity)?.status || 'لم يسجل';
            valB = attendanceData.find(at => at.studentId === studentB.id && at.activity === b.activity)?.status || 'لم يسجل';
        } else {
            valA = studentA[sortConfig.key] || '';
            valB = studentB[sortConfig.key] || '';
        }

        if (typeof valA === 'string') {
            return sortConfig.direction === 'asc' ? valA.localeCompare(valB, 'ar') : valB.localeCompare(valA, 'ar');
        } else {
            return sortConfig.direction === 'asc' ? valA - valB : valB - valA;
        }
    });

    filtered.forEach(item => {
        const s = item.student;
        const actName = item.activity;
        const record = attendanceData.find(a => a.studentId === s.id && a.activity === actName);
        const status = record ? record.status : '';
        
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="font-weight:600;">${s.name}</td>
            <td><span style="font-size:0.8rem; color:var(--text-muted);">${actName} | ${item.registration.hours}</span></td>
            <td>
                <span class="status-badge ${getStatusClass(status)}">${status || 'لم يسجل'}</span>
            </td>
            <td>
                <select onchange="markAttendance(${s.id}, this.value, '${actName}')" style="padding:0.3rem; border-radius:5px; border:1px solid #ddd;">
                    <option value="">-- اختر --</option>
                    <option value="حاضر" ${status === 'حاضر' ? 'selected' : ''}>حاضر</option>
                    <option value="غائب" ${status === 'غائب' ? 'selected' : ''}>غائب</option>
                    <option value="متأخر" ${status === 'متأخر' ? 'selected' : ''}>متأخر</option>
                    <option value="استئذان" ${status === 'استئذان' ? 'selected' : ''}>استئذان</option>
                </select>
            </td>
        `;
        tbody.appendChild(tr);
    });

    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:2rem; color:var(--text-muted);">لا يوجد طلاب متوقع حضورهم اليوم لهذا القسم.</td></tr>';
    }
}

async function markAttendance(studentId, status, activity) {
    if (!status) return;
    
    const attendanceRecord = {
        studentId: studentId,
        studentDate: `${studentId}_${todayStr}_${activity}`,
        date: todayStr,
        activity: activity,
        status: status
    };

    await db.markAttendance(attendanceRecord);
    renderAttendance();
}

function getStatusClass(status) {
    if (status === 'حاضر') return 'present';
    if (status === 'غائب') return 'absent';
    if (status === 'متأخر') return 'late';
    if (status === 'استئذان') return 'late'; // نفس اللون تقريباً
    return '';
}

function switchTab(tab) {
    currentTab = tab;
    const buttons = document.querySelectorAll('#activityTabs button');
    buttons.forEach(btn => {
        btn.classList.remove('btn-primary'); btn.classList.add('btn-light');
        if(btn.innerText.trim() === tab.trim()) { btn.classList.add('btn-primary'); btn.classList.remove('btn-light'); }
    });
    renderAttendance();
}

function requestSort(key) {
    if (sortConfig.key === key) sortConfig.direction = sortConfig.direction === 'asc' ? 'desc' : 'asc';
    else { sortConfig.key = key; sortConfig.direction = 'asc'; }
    renderAttendance();
}

window.onload = init;
window.switchTab = switchTab;
window.markAttendance = markAttendance;
window.requestSort = requestSort;
