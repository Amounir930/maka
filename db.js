/**
 * قاعدة بيانات دار مكة (IndexedDB)
 * النسخة: 6
 */

const db = {
    dbName: 'DarMakaDB',
    version: 6,
    db: null,

    async init() {
        if (this.db) return this.db;
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.version);

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                const stores = ['students', 'attendance', 'exams', 'progress', 'payments'];
                stores.forEach(name => {
                    if (!db.objectStoreNames.contains(name)) {
                        if (name === 'attendance') {
                            const s = db.createObjectStore(name, { keyPath: 'studentDate' });
                            s.createIndex('date', 'date', { unique: false });
                            s.createIndex('studentId', 'studentId', { unique: false });
                        } else if (name === 'students') {
                            db.createObjectStore(name, { keyPath: 'id', autoIncrement: true });
                        } else {
                            const s = db.createObjectStore(name, { keyPath: 'id', autoIncrement: true });
                            s.createIndex('studentId', 'studentId', { unique: false });
                            if (name === 'progress') s.createIndex('date', 'date', { unique: false });
                        }
                    }
                });
            };

            request.onsuccess = async (event) => {
                this.db = event.target.result;
                const students = await this.getAllStudents();
                if (students.length === 0) await this.seedData();
                resolve(this.db);
            };

            request.onerror = (event) => reject(event.target.error);
        });
    },

    normalizeArabic(text) {
        if (!text) return '';
        return text.replace(/[أإآا]/g, 'ا').replace(/[ةه]/g, 'ه').replace(/[ىي]/g, 'ي').trim();
    },

    async performTransaction(storeName, mode, operation) {
        try {
            await this.init();
            return new Promise((resolve, reject) => {
                const transaction = this.db.transaction(storeName, mode);
                const store = transaction.objectStore(storeName);
                const request = operation(store);
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            });
        } catch (e) {
            console.error(`Transaction Error [${storeName}]:`, e);
            throw e;
        }
    },

    async addStudent(student) { return this.performTransaction('students', 'readwrite', s => s.add(student)); },
    async getAllStudents() { return this.performTransaction('students', 'readonly', s => s.getAll()); },
    async updateStudent(student) { return this.performTransaction('students', 'readwrite', s => s.put(student)); },
    async deleteStudent(id) {
        const attendance = await this.getAllAttendance();
        for (const r of attendance) if (r.studentId === id) await this.performTransaction('attendance', 'readwrite', s => s.delete(r.studentDate));
        const progress = await this.getStudentProgress(id);
        for (const r of progress) await this.performTransaction('progress', 'readwrite', s => s.delete(r.id));
        const exams = await this.getAllExams();
        for (const r of exams) if (r.studentId === id) await this.performTransaction('exams', 'readwrite', s => s.delete(r.id));
        return this.performTransaction('students', 'readwrite', s => s.delete(id));
    },

    async markAttendance(data) { return this.performTransaction('attendance', 'readwrite', s => s.put(data)); },
    async getAttendanceByDate(date) { return this.performTransaction('attendance', 'readonly', s => s.index('date').getAll(date)); },
    async getAllAttendance() { return this.performTransaction('attendance', 'readonly', s => s.getAll()); },
    
    async addProgress(data) { return this.performTransaction('progress', 'readwrite', s => s.add(data)); },
    async getStudentProgress(id) { return this.performTransaction('progress', 'readonly', s => s.index('studentId').getAll(id)); },
    
    async addExamResult(data) { return this.performTransaction('exams', 'readwrite', s => s.add(data)); },
    async getAllExams() { return this.performTransaction('exams', 'readonly', s => s.getAll()); },
    async deleteExamResult(id) { return this.performTransaction('exams', 'readwrite', s => s.delete(id)); },

    async seedData() {
        await this.clearAllData();
        const dummyStudents = [
            { name: 'أحمد محمد علي', age: 10, phone: '01012345678', activities: ['دورة مكثفة'], isExempt: false, registrations: { 'دورة مكثفة': { system: 'يومي', hours: '09:00 ص - 12:00 م', price: 300, paid: 150, discount: 0 } } },
            { name: 'سارة محمود حسن', age: 8, phone: '01198765432', activities: ['حلقات قرانية'], isExempt: true, registrations: { 'حلقات قرانية': { system: 'يومي', hours: '01:00 م - 03:00 م', price: 0, paid: 0, discount: 0 } } },
            { name: 'يوسف إبراهيم خليل', age: 12, phone: '01234567890', activities: ['علوم شرعية'], isExempt: false, registrations: { 'علوم شرعية': { system: '٣ أيام', subSystem: 'مجموعة أ (سبت-اثنين-أربع)', hours: '07:00 م - 09:00 م', price: 200, paid: 200, discount: 0 } } },
            { name: 'ليلى عبد الرحمن', age: 7, phone: '01555554444', activities: ['نور البيان'], isExempt: false, registrations: { 'نور البيان': { system: 'يومين', subSystem: 'مجموعة ب (أحد-أربعاء)', hours: '05:00 م - 07:00 م', price: 250, paid: 250, discount: 0 } } },
            { name: 'عمر خالد وليد', age: 9, phone: '01000001111', activities: ['دورة مكثفة'], isExempt: false, registrations: { 'دورة مكثفة': { system: '٣ أيام', subSystem: 'مجموعة ب (أحد-ثلاثاء-خميس)', hours: '09:00 ص - 12:00 م', price: 300, paid: 300, discount: 0 } } }
        ];

        for (const s of dummyStudents) {
            const studentId = await this.addStudent(s);
            const today = new Date().toISOString().split('T')[0];
            for (const act of s.activities) {
                const reg = s.registrations[act];
                if (this.isExpectedToday(reg, today)) {
                    await this.markAttendance({ studentId, studentDate: `${studentId}_${today}_${act}`, date: today, activity: act, status: 'حاضر' });
                    await this.addProgress({ studentId, activity: act, date: today, memorized: 'جزء عم', reviewed: 'سورة الفاتحة', nextAssignment: 'سورة البقرة' });
                    await this.addExamResult({ studentId, activity: act, examName: 'اختبار شهري', score: 95, totalScore: 100, date: today });
                }
            }
        }
    },

    async clearAllData() {
        const stores = ['students', 'attendance', 'exams', 'progress', 'payments'];
        for (const name of stores) await this.performTransaction(name, 'readwrite', s => s.clear());
    },

    async getAllExamResults() { return this.getAllExams(); },
    async saveAttendance(data) { return this.markAttendance(data); },

    isExpectedToday(reg, dateString) {
        if (!reg || !reg.system) return false;
        const day = new Date(dateString).getDay();
        switch (reg.system) {
            case 'يومي': return day !== 5;
            case '٣ أيام':
                if (reg.subSystem?.includes('أ')) return [6, 1, 3].includes(day);
                if (reg.subSystem?.includes('ب')) return [0, 2, 4].includes(day);
                return false;
            case 'يومين':
                if (reg.subSystem?.includes('أ')) return [6, 2].includes(day);
                if (reg.subSystem?.includes('ب')) return [0, 3].includes(day);
                if (reg.subSystem?.includes('ج')) return [1, 4].includes(day);
                return false;
            default: return false;
        }
    }
};
