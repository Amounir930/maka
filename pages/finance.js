let currentTab = 'الكل';
let sortConfig = { key: 'name', direction: 'asc' };

function normalizeArabic(text) {
    if (!text) return '';
    return text.replace(/[أإآا]/g, 'ا').replace(/[ةه]/g, 'ه').replace(/[ىي]/g, 'ي').trim();
}

async function init() {
    await db.init();
    renderFinance();
}

async function renderFinance() {
    const tbody = document.querySelector('#financeTable tbody');
    if (!tbody) return;
    const students = await db.getAllStudents();
    tbody.innerHTML = '';

    let financeData = [];
    let totalRequired = 0;
    let totalPaid = 0;
    let totalRemaining = 0;

    if (currentTab === 'الكل') {
        // تجميع حسب الطالب
        students.forEach(s => {
            const activeActivities = Object.keys(s.registrations || {});
            if (activeActivities.length === 0) return;

            let studentPrice = 0;
            let studentPaid = 0;
            let studentActivitiesList = [];

            activeActivities.forEach(act => {
                const reg = s.registrations[act] || { price: 0, paid: 0 };
                studentPrice += parseFloat(reg.price || 0);
                studentPaid += parseFloat(reg.paid || 0);
                studentActivitiesList.push(act);
            });

            const remaining = studentPrice - studentPaid;
            const status = remaining <= 0 ? 'خالص' : (studentPaid > 0 ? 'جزئي' : 'لم يسدد');

            financeData.push({
                studentId: s.id,
                name: s.name,
                activity: studentActivitiesList.join(' + '),
                price: studentPrice,
                paid: studentPaid,
                remaining,
                status
            });

            totalRequired += studentPrice;
            totalPaid += studentPaid;
            totalRemaining += remaining;
        });
    } else {
        // تصفية حسب القسم المختار
        students.forEach(s => {
            const regKey = Object.keys(s.registrations || {}).find(k => normalizeArabic(k) === normalizeArabic(currentTab));
            if (!regKey) return;
            
            const reg = s.registrations[regKey];
            const price = parseFloat(reg.price || 0);
            const paid = parseFloat(reg.paid || 0);
            const remaining = price - paid;
            const status = remaining <= 0 ? 'خالص' : (paid > 0 ? 'جزئي' : 'لم يسدد');

            financeData.push({
                studentId: s.id,
                name: s.name,
                activity: regKey,
                price,
                paid,
                remaining,
                status
            });

            totalRequired += price;
            totalPaid += paid;
            totalRemaining += remaining;
        });
    }

    // تحديث الإحصائيات في الأعلى
    document.getElementById('statTotalStudents').innerText = financeData.length;
    document.getElementById('statTotalRequired').innerText = `${totalRequired} ج.م`;
    document.getElementById('statTotalPaid').innerText = `${totalPaid} ج.م`;
    document.getElementById('statTotalRemaining').innerText = `${totalRemaining} ج.م`;

    // تطبيق الترتيب
    financeData.sort((a, b) => {
        let valA = a[sortConfig.key];
        let valB = b[sortConfig.key];

        if (typeof valA === 'string') {
            return sortConfig.direction === 'asc' 
                ? valA.localeCompare(valB, 'ar') 
                : valB.localeCompare(valA, 'ar');
        } else {
            return sortConfig.direction === 'asc' ? valA - valB : valB - valA;
        }
    });

    financeData.forEach(item => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="font-weight:600;">${item.name}</td>
            <td><span class="status-badge" style="background:#f1f5f9; color:var(--primary); font-size:0.8rem;">${item.activity}</span></td>
            <td>${item.price} ج.م</td>
            <td style="color:#10b981; font-weight:bold;">${item.paid} ج.م</td>
            <td style="color:#ef4444; font-weight:bold;">${item.remaining} ج.م</td>
            <td>
                <span class="status-badge ${item.status === 'خالص' ? 'present' : (item.status === 'جزئي' ? 'late' : 'absent')}">
                    ${item.status}
                </span>
            </td>
            <td>
                <button class="btn btn-primary" style="padding:0.3rem 0.6rem; font-size:0.8rem;" onclick="openPaymentModal(${item.studentId}, '${item.activity}')">تسديد</button>
            </td>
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
    renderFinance();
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
    renderFinance();
}

// وظائف تسديد وهمية حالياً
function openPaymentModal(id, act) {
    const amount = prompt(`إدخال مبلغ التحصيل لـ (${act}):`);
    if (amount) {
        alert('تم تسجيل العملية بنجاح (سيتم ربطها بقاعدة البيانات في التحديث القادم)');
    }
}

window.onload = init;
window.switchTab = switchTab;
window.requestSort = requestSort;
window.openPaymentModal = openPaymentModal;
