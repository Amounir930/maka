/**
 * منطق صفحة الطلاب (students.js)
 */

let currentTab = 'دورة مكثفة';
let students = [];
let editingStudentId = null;

async function init() {
    console.log('Initializing Students Page...');
    try {
        await db.init();
        students = await db.getAllStudents();
        console.log(`Fetched ${students.length} students from DB`);
        renderTable();
        setupEventListeners();
    } catch (error) {
        console.error('Failed to initialize Students Page:', error);
    }
}

function setupEventListeners() {
    document.getElementById('addStudentBtn').onclick = () => {
        editingStudentId = null;
        document.getElementById('studentForm').reset();
        document.getElementById('modalTitle').innerText = 'تسجيل طالب جديد';
        document.getElementById('activitiesDetailsContainer').innerHTML = '';
        document.getElementById('studentModal').style.display = 'flex';
    };

    document.getElementById('studentForm').onsubmit = handleFormSubmit;

    document.getElementById('studentSearch').oninput = (e) => {
        renderTable(e.target.value);
    };
    
    document.getElementById('progressForm').onsubmit = handleProgressSubmit;
}

function normalizeArabic(text) {
    if (!text) return '';
    return text.replace(/[أإآا]/g, 'ا').replace(/[ةه]/g, 'ه').replace(/[ىي]/g, 'ي').trim();
}

let sortConfig = { key: 'name', direction: 'asc' };

function renderTable(query = '') {
    const tbody = document.querySelector('#studentsTable tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const normalizedCurrentTab = normalizeArabic(currentTab);
    const normalizedQuery = normalizeArabic(query);

    let filtered = students.filter(s => {
        const studentActivities = (s.activities || []).map(a => normalizeArabic(a));
        const matchesTab = currentTab === 'الكل' || studentActivities.includes(normalizedCurrentTab);
        const matchesQuery = query === '' || normalizeArabic(s.name).includes(normalizedQuery);
        return matchesTab && matchesQuery;
    });

    filtered.sort((a, b) => {
        let valA, valB;
        if (sortConfig.key === 'activity') {
            valA = Object.keys(a.registrations || {})[0] || '';
            valB = Object.keys(b.registrations || {})[0] || '';
        } else {
            valA = a[sortConfig.key];
            valB = b[sortConfig.key];
        }
        valA = valA || ''; valB = valB || '';
        if (typeof valA === 'string' || typeof valB === 'string') {
            return sortConfig.direction === 'asc' ? String(valA).localeCompare(String(valB), 'ar') : String(valB).localeCompare(String(valA), 'ar');
        } else {
            return sortConfig.direction === 'asc' ? valA - valB : valB - valA;
        }
    });

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 2rem; color: var(--text-muted);">لا يوجد طلاب يطابقون البحث.</td></tr>`;
        return;
    }

    filtered.forEach(s => {
        const tr = document.createElement('tr');
        const regKey = currentTab === 'الكل' 
            ? Object.keys(s.registrations || {})[0]
            : Object.keys(s.registrations || {}).find(k => normalizeArabic(k) === normalizedCurrentTab);
            
        const reg = s.registrations?.[regKey] || {};
        const price = parseFloat(reg.price || 0);
        const paid = parseFloat(reg.paid || 0);
        const isPaid = (paid >= price && price > 0) || s.isExempt;

        tr.innerHTML = `
            <td style="font-weight:600;">${s.name}</td>
            <td style="text-align:center;">${s.age}</td>
            <td>${s.phone}</td>
            <td><span style="font-size:0.8rem; color:var(--primary);">${regKey || '--'} | ${reg.hours || '--'}</span></td>
            <td><span class="status-badge ${isPaid ? 'present' : 'absent'}">${isPaid ? 'مدفوع' : 'جزئي'}</span></td>
            <td>
                <div style="display:flex; gap:0.3rem; align-items:center;">
                    <button class="btn btn-primary" style="padding:0.3rem 0.6rem; font-size:0.8rem;" onclick="editStudent(${s.id})">تعديل</button>
                    <a href="progress.html?id=${s.id}" class="btn" style="padding:0.3rem 0.6rem; font-size:0.8rem; background:#f1f5f9; color:var(--primary); text-decoration:none; border:1px solid #e2e8f0; border-radius:4px;">رحلة الطالب</a>
                    <button class="btn btn-danger" style="padding:0.3rem 0.6rem; font-size:0.8rem;" onclick="deleteStudent(${s.id})">حذف</button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function requestSort(key) {
    if (sortConfig.key === key) sortConfig.direction = sortConfig.direction === 'asc' ? 'desc' : 'asc';
    else { sortConfig.key = key; sortConfig.direction = 'asc'; }
    renderTable(document.getElementById('studentSearch').value);
}

function switchTab(tab) {
    currentTab = tab;
    const buttons = document.querySelectorAll('#activityTabs button');
    buttons.forEach(btn => {
        btn.classList.remove('btn-primary'); btn.classList.add('btn-light');
        if(btn.innerText.trim() === tab.trim()) { btn.classList.add('btn-primary'); btn.classList.remove('btn-light'); }
    });
    renderTable();
}

async function handleFormSubmit(e) {
    e.preventDefault();
    const submitBtn = e.target.querySelector('button[type="submit"]');
    if (submitBtn.disabled) return;
    
    const formData = new FormData(e.target);
    const name = formData.get('name').trim();
    const isExempt = formData.get('isExempt') === 'on';

    const selectedActivities = [];
    const registrations = {};
    document.querySelectorAll('input[name="activity"]:checked').forEach(cb => {
        const act = cb.value;
        selectedActivities.push(act);
        registrations[act] = {
            hours: formData.get(`hours_${act}`),
            system: formData.get(`system_${act}`),
            subSystem: formData.get(`subSystem_${act}`),
            price: isExempt ? 0 : parseFloat(formData.get(`price_${act}`) || 0),
            paid: isExempt ? 0 : parseFloat(formData.get(`paid_${act}`) || 0),
            discount: isExempt ? 0 : parseFloat(formData.get(`discount_${act}`) || 0),
            initial: formData.get(`initial_${act}`)
        };
    });

    if(selectedActivities.length === 0) return alert('يرجى اختيار نشاط واحد على الأقل');

    submitBtn.disabled = true;
    submitBtn.innerText = 'جاري الحفظ...';

    try {
        const studentData = {
            name, age: formData.get('age'), phone: formData.get('phone'),
            activities: selectedActivities, registrations, isExempt
        };

        if(editingStudentId) {
            studentData.id = editingStudentId;
            await db.updateStudent(studentData);
        } else {
            await db.addStudent(studentData);
        }

        closeModal('studentModal');
        students = await db.getAllStudents();
        renderTable();
    } catch (error) {
        alert(error.message || 'حدث خطأ أثناء الحفظ');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerText = editingStudentId ? 'تعديل البيانات' : 'حفظ البيانات';
    }
}

async function editStudent(id) {
    editingStudentId = id;
    const student = students.find(s => s.id === id);
    if(!student) return;

    const form = document.getElementById('studentForm');
    form.name.value = student.name;
    form.age.value = student.age;
    form.phone.value = student.phone;
    form.isExempt.checked = student.isExempt;

    document.getElementById('modalTitle').innerText = 'تعديل بيانات الطالب';
    document.getElementById('activitiesDetailsContainer').innerHTML = '';
    
    document.querySelectorAll('input[name="activity"]').forEach(cb => {
        const act = cb.value;
        if(student.activities.includes(act)) {
            cb.checked = true;
            toggleActivityFields(cb, true);
            const reg = student.registrations[act];
            setTimeout(() => {
                if(form[`hours_${act}`]) form[`hours_${act}`].value = reg.hours || '';
                if(form[`system_${act}`]) form[`system_${act}`].value = reg.system || '';
                updateSubSystems(act, reg.system); // تحديث الخيارات الفرعية
                if(form[`subSystem_${act}`]) form[`subSystem_${act}`].value = reg.subSystem || '';
                if(form[`price_${act}`]) form[`price_${act}`].value = reg.price || 0;
                if(form[`paid_${act}`]) form[`paid_${act}`].value = reg.paid || 0;
                if(form[`initial_${act}`]) form[`initial_${act}`].value = reg.initial || '';
            }, 10);
        } else {
            cb.checked = false;
        }
    });

    document.getElementById('studentModal').style.display = 'flex';
}

function toggleActivityFields(element, isChecked) {
    let act, checked;
    if (element instanceof HTMLElement) { act = element.value; checked = element.checked; }
    else { act = element; checked = isChecked; }

    const container = document.getElementById('activitiesDetailsContainer');
    if(checked) {
        if (document.getElementById(`details_${act}`)) return;
        const div = document.createElement('div');
        div.id = `details_${act}`;
        div.className = 'activity-card';
        
        let systemOptions = '';
        let timeOptions = '';

        if (act === 'دورة مكثفة') {
            systemOptions = '<option value="يومي">يومي</option><option value="٣ أيام">٣ أيام</option>';
            timeOptions = '<option value="09:00 ص - 12:00 م">09:00 ص - 12:00 م</option>';
        } else if (act === 'حلقات قرانية') {
            systemOptions = '<option value="يومي">يومي (السبت-الخميس)</option>';
            timeOptions = `
                <option value="01:00 م - 03:00 م">الفترة الأولى (1-3 م)</option>
                <option value="03:00 م - 05:00 م">الفترة الثانية (3-5 م)</option>
                <option value="05:00 م - 07:00 م">الفترة الثالثة (5-7 م)</option>
            `;
        } else if (act === 'علوم شرعية') {
            systemOptions = '<option value="٣ أيام">٣ أيام</option>';
            timeOptions = '<option value="07:00 م - 09:00 م">07:00 م - 09:00 م</option>';
        } else if (act === 'نور البيان') {
            systemOptions = '<option value="يومين">يومين</option>';
            timeOptions = '<option value="05:00 م - 07:00 م">05:00 م - 07:00 م</option>';
        }

        div.innerHTML = `
            <h4 style="color:#4f46e5; margin-bottom:1rem; border-bottom:1px solid #eee; padding-bottom:0.5rem;">${act}</h4>
            <div class="grid-row">
                <div class="form-group"><label>الموعد/الفترة</label><select name="hours_${act}">${timeOptions}</select></div>
                <div class="form-group">
                    <label>النظام</label>
                    <select name="system_${act}" onchange="updateSubSystems('${act}', this.value)">
                        <option value="">اختر النظام...</option>
                        ${systemOptions}
                    </select>
                </div>
            </div>
            <div id="subSystemContainer_${act}"></div>
            <div class="grid-row" style="background:#f0fdf4; padding:0.5rem; border-radius:8px; margin-bottom:0.5rem;">
                <div class="form-group"><label>المبلغ</label><input type="number" name="price_${act}" value="300"></div>
                <div class="form-group"><label>المدفوع</label><input type="number" name="paid_${act}" value="0"></div>
            </div>
            ${(act === 'حلقات قرانية' || act === 'دورة مكثفة') ? `
                <div class="form-group" style="margin-top:0.5rem;">
                    <label>سجل الطالب المبدئي</label>
                    <textarea name="initial_${act}" rows="2" placeholder="بدأ بحفظ جزء عم..." style="width:100%; border-radius:4px; border:1px solid #ddd; padding:0.5rem; font-size:0.85rem;"></textarea>
                </div>
            ` : ''}
        `;
        container.appendChild(div);
    } else {
        const div = document.getElementById(`details_${act}`);
        if(div) div.remove();
    }
}

function updateSubSystems(act, system) {
    const container = document.getElementById(`subSystemContainer_${act}`);
    if (!container) return;
    container.innerHTML = '';

    let options = '';
    if (system === '٣ أيام') {
        options = `
            <option value="مجموعة أ (سبت-اثنين-أربع)">مجموعة أ (سبت-اثنين-أربع)</option>
            <option value="مجموعة ب (أحد-ثلاثاء-خميس)">مجموعة ب (أحد-ثلاثاء-خميس)</option>
        `;
    } else if (system === 'يومين') {
        options = `
            <option value="مجموعة أ (سبت-ثلاثاء)">مجموعة أ (سبت-ثلاثاء)</option>
            <option value="مجموعة ب (أحد-أربعاء)">مجموعة ب (أحد-أربعاء)</option>
            <option value="مجموعة ج (اثنين-خميس)">مجموعة ج (اثنين-خميس)</option>
        `;
    } else if (system === 'يوم واحد') {
        options = '<option value="السبت">السبت</option><option value="الأحد">الأحد</option><option value="الاثنين">الاثنين</option><option value="الثلاثاء">الثلاثاء</option><option value="الأربعاء">الأربعاء</option><option value="الخميس">الخميس</option>';
    } else if (system === '٥ أيام' || system === '٤ أيام') {
        options = '<option value="اختياري">حضور يومي (السبت-الخميس)</option>';
    }

    if (options) {
        container.innerHTML = `
            <div class="form-group" style="margin-bottom:1rem;">
                <label>تحديد المجموعة/الأيام</label>
                <select name="subSystem_${act}" required>${options}</select>
            </div>
        `;
    }
}

async function handleProgressSubmit(e) {
    e.preventDefault();
    const formData = new FormData(e.target);
    const pData = {
        studentId: parseInt(formData.get('studentId')),
        date: formData.get('date'),
        memorized: formData.get('memorized'),
        reviewed: formData.get('reviewed'),
        nextAssignment: formData.get('nextAssignment')
    };
    await db.addProgress(pData);
    closeModal('progressModal');
    alert('تم حفظ التقدم بنجاح');
}

async function deleteStudent(id) {
    if(confirm('هل أنت متأكد من حذف الطالب؟')) {
        await db.deleteStudent(id);
        students = await db.getAllStudents();
        renderTable();
    }
}

function closeModal(id) { document.getElementById(id).style.display = 'none'; }

window.onload = init;
window.switchTab = switchTab;
window.editStudent = editStudent;
window.deleteStudent = deleteStudent;
window.toggleActivityFields = toggleActivityFields;
window.updateSubSystems = updateSubSystems;
window.closeModal = closeModal;
window.requestSort = requestSort;
