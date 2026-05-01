// تعريف قاعدة البيانات كمتغير عام لتعمل بدون سيرفر
var db;

const DB_NAME = 'DarManagerDB';
const DB_VERSION = 1;

class Database {
    constructor() {
        this.db = null;
    }

    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = (event) => {
                console.error('Error opening DB:', event);
                reject('فشل في فتح قاعدة البيانات');
            };

            request.onsuccess = (event) => {
                this.db = event.target.result;
                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;

                // مخزن الطلاب
                if (!db.objectStoreNames.contains('students')) {
                    const studentStore = db.createObjectStore('students', { keyPath: 'id', autoIncrement: true });
                    studentStore.createIndex('name', 'name', { unique: false });
                    studentStore.createIndex('activity', 'activity', { unique: false });
                }

                // مخزن الحضور
                if (!db.objectStoreNames.contains('attendance')) {
                    const attendanceStore = db.createObjectStore('attendance', { keyPath: 'studentDate' });
                    attendanceStore.createIndex('date', 'date', { unique: false });
                    attendanceStore.createIndex('studentId', 'studentId', { unique: false });
                }

                // مخزن المالية
                if (!db.objectStoreNames.contains('payments')) {
                    const paymentStore = db.createObjectStore('payments', { keyPath: 'id', autoIncrement: true });
                    paymentStore.createIndex('studentId', 'studentId', { unique: false });
                }
            };
        });
    }

    // عمليات الطلاب
    async addStudent(student) {
        return this.performTransaction('students', 'readwrite', (store) => store.add(student));
    }

    async getAllStudents() {
        return this.performTransaction('students', 'readonly', (store) => store.getAll());
    }

    async updateStudent(student) {
        return this.performTransaction('students', 'readwrite', (store) => store.put(student));
    }

    async deleteStudent(id) {
        return this.performTransaction('students', 'readwrite', (store) => store.delete(id));
    }

    // عمليات الحضور
    async markAttendance(attendance) {
        return this.performTransaction('attendance', 'readwrite', (store) => store.put(attendance));
    }

    async getAttendanceByDate(date) {
        return this.performTransaction('attendance', 'readonly', (store) => {
            const index = store.index('date');
            return index.getAll(date);
        });
    }

    async getStudentAttendance(studentId) {
        return this.performTransaction('attendance', 'readonly', (store) => {
            const index = store.index('studentId');
            return index.getAll(studentId);
        });
    }

    // أداة مساعدة لتنفيذ العمليات
    async performTransaction(storeName, mode, operation) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(storeName, mode);
            const store = transaction.objectStore(storeName);
            const request = operation(store);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }
}

db = new Database();
