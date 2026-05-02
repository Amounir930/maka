/**
 * مدير الحضور والغياب (Attendance Manager)
 * مسؤول عن الكشوف اليومية والتحضير
 */

class AttendanceManager {
    constructor(app) {
        this.app = app;
    }

    async markAttendance(studentId, status, activity) {
        const todayStr = new Date().toISOString().split('T')[0];
        await db.markAttendance({
            studentDate: `${studentId}_${activity}_${todayStr}`,
            studentId,
            activity,
            date: todayStr,
            status
        });
        this.app.render();
    }

    isRegistrationSupposedToBePresent(reg, dayIndex) {
        if (dayIndex === 5) return false; // الجمعة إجازة
        const { system, subSystem } = reg;
        if (system === 'يومي') return true;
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
        return true;
    }

    async getTodayAttendanceRows(attendanceData, dayIndex) {
        let rows = [];
        this.app.students.forEach(s => {
            Object.keys(s.registrations || {}).forEach(act => {
                const reg = s.registrations[act];
                if (this.isRegistrationSupposedToBePresent(reg, dayIndex)) {
                    const record = attendanceData.find(a => a.studentId === s.id && a.activity === act);
                    const statusClass = record?.status === 'حاضر' ? 'present' : (record?.status === 'متأخر' ? 'late' : 'absent');
                    rows.push(`
                        <tr>
                            <td>${s.name}</td>
                            <td>${act}</td>
                            <td>${reg.hours}</td>
                            <td><span class="status-badge ${statusClass}">${record?.status || 'غائب'}</span></td>
                            <td>
                                <div style="display:flex; gap:0.3rem;">
                                    <button class="btn btn-success" style="padding:0.3rem 0.6rem; font-size:0.8rem;" onclick="app.attendance.markAttendance(${s.id}, 'حاضر', '${act}')">حاضر</button>
                                    <button class="btn btn-warning" style="padding:0.3rem 0.6rem; font-size:0.8rem; color:white;" onclick="app.attendance.markAttendance(${s.id}, 'متأخر', '${act}')">متأخر</button>
                                    <button class="btn btn-danger" style="padding:0.3rem 0.6rem; font-size:0.8rem;" onclick="app.attendance.markAttendance(${s.id}, 'غائب', '${act}')">غائب</button>
                                </div>
                            </td>
                        </tr>
                    `);
                }
            });
        });
        return rows;
    }
}

window.AttendanceManager = AttendanceManager;
