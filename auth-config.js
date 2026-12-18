/* ตั้งค่าระบบล็อกอิน (ดูวิธีหาค่าทั้งสองใน SETUP-LOGIN.md ข้อ 1)
   ค่าทั้งสองนี้เป็นค่าสาธารณะ ใส่ในเว็บได้ ความปลอดภัยของข้อมูลคุมด้วยกฎ (RLS) ที่ฝั่ง Supabase
   ห้ามใส่ค่า service_role เด็ดขาด */
window.AUTH_CONFIG = {
  url: '',      // เช่น 'https://abcdxyz.supabase.co'
  anonKey: '',  // คีย์ anon public
  sync: false   // false = ล็อกอินอย่างเดียว ไม่ต้องใช้ SQL / true = ซิงก์ข้อมูลขึ้นบัญชีด้วย (ต้องรัน SQL ตาม SETUP-LOGIN.md ข้อ B)
};
