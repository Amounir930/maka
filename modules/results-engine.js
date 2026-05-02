/**
 * محرك النتائج والترتيب (Results Engine)
 * مسؤول عن الحسابات الأكاديمية ولوحة الشرف
 */

class ResultsEngine {
    constructor(app) {
        this.app = app;
    }

    getDaysInRange(startDate, endDate) {
        const days = [];
        let current = new Date(startDate + 'T00:00:00');
        const end = new Date(endDate + 'T00:00:00');
        while (current <= end) {
            days.push(new Date(current));
            current.setDate(current.getDate() + 1);
        }
        return days;
    }

    async generateRankingBoard(fromDate, toDate, resultsDiv) {
        resultsDiv.innerHTML = '<p style="text-align: center;">جاري حساب النتائج والترتيب...</p>';
        const allExams = await db.getAllExams();
        const rangeDays = this.getDaysInRange(fromDate, toDate);
        const rankings = [];

        const currentTabStudents = this.app.students.filter(s => (s.activities || []).includes(this.app.currentResultsTab));

        for (const student of currentTabStudents) {
            const reg = student.registrations?.[this.app.currentResultsTab];
            if (!reg) continue;

            const studentAttendance = await db.getStudentAttendance(student.id);
            const studentExams = allExams.filter(e => e.studentId === student.id && e.date >= fromDate && e.date <= toDate);

            let supposedCount = 0;
            let attendedCount = 0;
            rangeDays.forEach(date => {
                if (this.app.attendance.isRegistrationSupposedToBePresent(reg, date.getDay())) {
                    supposedCount++;
                    if (studentAttendance.find(a => a.date === date.toISOString().split('T')[0] && a.activity === this.app.currentResultsTab && (a.status === 'حاضر' || a.status === 'متأخر'))) {
                        attendedCount++;
                    }
                }
            });

            const attendanceScore = supposedCount > 0 ? (attendedCount / supposedCount) * 100 : 0;
            let totalExamsScore = 0;
            studentExams.forEach(e => totalExamsScore += (parseFloat(e.score) / parseFloat(e.totalScore)) * 100);
            const averageExamScore = studentExams.length > 0 ? totalExamsScore / studentExams.length : 0;
            const finalScore = (attendanceScore * 0.4) + (averageExamScore * 0.6);

            rankings.push({ student, attendanceScore, averageExamScore, finalScore, examsCount: studentExams.length });
        }

        rankings.sort((a, b) => b.finalScore - a.finalScore);
        this.renderRankingTable(rankings, resultsDiv);
    }

    renderRankingTable(rankings, container) {
        container.innerHTML = `
            <div class="card">
                <table>
                    <thead>
                        <tr>
                            <th>الترتيب</th>
                            <th>اسم الطالب</th>
                            <th>الحضور %</th>
                            <th>الاختبارات %</th>
                            <th>النتيجة النهائية</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rankings.map((r, i) => `
                            <tr style="${i < 3 ? 'background: #fffbeb; font-weight: bold;' : ''}">
                                <td>${i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : i + 1))}</td>
                                <td>${r.student.name}</td>
                                <td>${Math.round(r.attendanceScore)}%</td>
                                <td>${Math.round(r.averageExamScore)}%</td>
                                <td>
                                    <div style="background:#e2e8f0; border-radius:10px; height:8px; width:80px; overflow:hidden; display:inline-block; margin-left:10px;">
                                        <div style="background:var(--primary); height:100%; width:${r.finalScore}%"></div>
                                    </div>
                                    ${Math.round(r.finalScore)}%
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }
}

window.ResultsEngine = ResultsEngine;
