/**
 * مدير شؤون الطلاب (Student Manager)
 * مسؤول عن التسجيل، التعديل، والتحقق من البيانات
 */

class StudentManager {
    constructor(app) {
        this.app = app;
    }

    async handleFormSubmit(e) {
        e.preventDefault();
        const formData = new FormData(e.target);
        const isExempt = formData.get('isExempt') === 'on';
        const name = formData.get('name').trim();

        if (!this.app.editingStudentId && this.app.students.find(s => s.name === name)) {
            alert('⚠️ عذراً، هذا الاسم مسجل مسبقاً.');
            return;
        }

        const registrations = {};
        const selectedActivities = [];
        document.querySelectorAll('input[name="activity"]:checked').forEach(cb => {
            const act = cb.value;
            selectedActivities.push(act);
            registrations[act] = {
                hours: formData.get(`hours_${act}`),
                system: formData.get(`system_${act}`),
                subSystem: formData.get(`sub_${act}`),
                price: isExempt ? 0 : parseFloat(formData.get(`price_${act}`) || 0),
                paid: isExempt ? 0 : parseFloat(formData.get(`paid_${act}`) || 0),
                discount: isExempt ? 0 : parseFloat(formData.get(`discount_${act}`) || 0)
            };
        });

        if (selectedActivities.length === 0) {
            alert('يرجى اختيار نشاط واحد على الأقل');
            return;
        }

        const initialProgress = formData.get('initialProgress');

        const studentData = {
            name,
            phone: formData.get('phone'),
            age: formData.get('age'),
            activities: selectedActivities,
            registrations,
            isExempt
        };

        if (this.app.editingStudentId) {
            studentData.id = this.app.editingStudentId;
            await db.updateStudent(studentData);
        } else {
            const studentId = Date.now();
            studentData.id = studentId;
            await db.addStudent(studentData);

            // إضافة السجل المبدئي كأول سجل أكاديمي
            if (initialProgress && initialProgress.trim() !== '') {
                // تحديد النشاط المرتبط بالسجل (الأولوية للدورة المكثفة ثم حلقات القرآن)
                let relatedActivity = 'عام';
                if (selectedActivities.includes('دورة مكثفة')) relatedActivity = 'دورة مكثفة';
                else if (selectedActivities.includes('حلقات قرانية')) relatedActivity = 'حلقات قرانية';
                else if (selectedActivities.length > 0) relatedActivity = selectedActivities[0];

                await db.addProgress({
                    studentId: studentId,
                    activity: relatedActivity,
                    memorized: initialProgress,
                    reviewed: 'سجل مبدئي عند التسجيل',
                    nextAssignment: '--',
                    date: new Date().toISOString().split('T')[0]
                });
            }
        }

        e.target.reset();
        document.getElementById('activitiesDetailsContainer').innerHTML = '';
        this.app.ui.closeAllModals();
        this.app.render();
    }

    toggleActivityFields(checkbox) {
        const container = document.getElementById('activitiesDetailsContainer');
        const act = checkbox.value;
        const id = `fields_${act.replace(/\s+/g, '_')}`;

        if (checkbox.checked) {
            const div = document.createElement('div');
            div.id = id;
            div.className = 'activity-card';
            div.innerHTML = `
                <h4 style="color:#4f46e5; margin-bottom:1rem; border-bottom:1px solid #eee; padding-bottom:0.5rem;">⚙️ إعدادات: ${act}</h4>
                <div class="grid-row" style="margin-bottom:1rem;">
                    <div class="form-group">
                        <label>الموعد (الفترة)</label>
                        <select name="hours_${act}">
                            <option value="9:00 - 12:00">9:00 ص - 12:00 م</option>
                            <option value="1:00 - 3:00">1:00 م - 3:00 م</option>
                            <option value="3:00 - 5:00">3:00 م - 5:00 م</option>
                            <option value="5:00 - 7:00">5:00 م - 7:00 م</option>
                            <option value="7:00 - 9:00">7:00 م - 9:00 م</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>نظام الحضور</label>
                        <select name="system_${act}" onchange="app.studentsManager.updateSubSystems('${act}', this.value)">
                            <option value="يومي">حضور كلي (يومي)</option>
                            <option value="3 أيام">3 أيام في الأسبوع</option>
                            <option value="يومين">يومين في الأسبوع</option>
                            <option value="يوم واحد">يوم واحد في الأسبوع</option>
                        </select>
                    </div>
                </div>
                <div id="sub_container_${act.replace(/\s+/g, '_')}" class="form-group" style="display:none; margin-bottom:1rem;">
                    <label>تحديد المواعيد</label>
                    <select name="sub_${act}"></select>
                </div>
                <div class="grid-row" style="background:#f0fdf4; padding:1rem; border-radius:10px; border:1px solid #dcfce7;">
                    <div class="form-group">
                        <label style="font-size:0.8rem">قيمة الاشتراك</label>
                        <input type="number" name="price_${act}" value="300">
                    </div>
                    <div class="form-group">
                        <label style="font-size:0.8rem">المبلغ المدفوع</label>
                        <input type="number" name="paid_${act}" value="0">
                    </div>
                </div>
            `;
            container.appendChild(div);
        } else {
            document.getElementById(id)?.remove();
        }
    }

    updateSubSystems(act, val) {
        const subDiv = document.getElementById(`sub_container_${act.replace(/\s+/g, '_')}`);
        const subSelect = subDiv.querySelector('select');
        subDiv.style.display = 'block';
        subSelect.innerHTML = '';

        if (val === '3 أيام') {
            subSelect.innerHTML = '<option value="سبت-اثنين-أربعاء">سبت-اثنين-أربعاء</option><option value="أحد-ثلاثاء-خميس">أحد-ثلاثاء-خميس</option>';
        } else if (val === 'يومين') {
            subSelect.innerHTML = '<option value="سبت-ثلاثاء">سبت-ثلاثاء</option><option value="أحد-أربعاء">أحد-أربعاء</option><option value="اثنين-خميس">اثنين-خميس</option>';
        } else if (val === 'يوم واحد') {
            ['السبت','الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس'].forEach(d => subSelect.innerHTML += `<option value="${d}">${d}</option>`);
        } else {
            subDiv.style.display = 'none';
        }
    }

    editStudent(id) {
        const s = this.app.students.find(student => student.id === id);
        this.app.editingStudentId = id;
        const form = document.getElementById('studentForm');
        form.name.value = s.name;
        form.phone.value = s.phone;
        form.age.value = s.age;
        form.isExempt.checked = s.isExempt;
        document.getElementById('activitiesDetailsContainer').innerHTML = '';

        document.querySelectorAll('input[name="activity"]').forEach(cb => {
            const act = cb.value;
            if (s.activities.includes(act)) {
                cb.checked = true;
                this.toggleActivityFields(cb);
                const reg = s.registrations[act];
                setTimeout(() => {
                    form[`hours_${act}`].value = reg.hours;
                    form[`system_${act}`].value = reg.system;
                    this.updateSubSystems(act, reg.system);
                    if (form[`sub_${act}`]) form[`sub_${act}`].value = reg.subSystem;
                    form[`price_${act}`].value = reg.price;
                    form[`paid_${act}`].value = reg.paid;
                    form[`discount_${act}`].value = reg.discount;
                }, 10);
            } else {
                cb.checked = false;
            }
        });
        document.querySelector('#studentModal h2').innerText = 'تعديل بيانات الطالب';
        document.getElementById('studentModal').style.display = 'flex';
    }
}

window.StudentManager = StudentManager;
