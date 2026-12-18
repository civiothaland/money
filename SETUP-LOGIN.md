# ตั้งค่าระบบล็อกอินด้วยอีเมล (ไม่ต้องใช้ SQL)

ใส่อีเมล → ได้รหัสยืนยันทางอีเมล → ใส่รหัส → เข้าใช้งาน
เครื่องที่ล็อกอินแล้วจะจำไว้ เปิดครั้งต่อไปเข้าได้เลย จนกว่าจะกด "ออกจากระบบ"

ต้องมีหลังบ้านเล็กๆ เพราะการส่งอีเมลทำจากหน้าเว็บล้วนๆ ไม่ได้ ใช้ Supabase (ฟรี)
**ไม่ต้องเขียน SQL และไม่ต้องสร้างตาราง** ตั้งค่าแค่ 3 ข้อนี้ ประมาณ 5 นาที

## 1) สร้างโปรเจกต์ แล้วเอาคีย์มาใส่
1. สมัคร/เข้า https://supabase.com → New project
2. Project Settings → API คัดลอก **Project URL** กับ **anon public key**
3. เปิด `auth-config.js` ใส่ลงใน `url` และ `anonKey` (ปล่อย `sync: false` ไว้)
   ไฟล์ single-file.html ให้แก้ค่าที่บรรทัด `window.AUTH_CONFIG` ใกล้ส่วนหัวไฟล์

## 2) ให้อีเมลส่ง "รหัส" (ไม่ใช่ลิงก์)
Authentication → Emails → Templates แก้ **สองแม่แบบ** คือ `Confirm signup` และ `Magic Link`
ให้มี `{{ .Token }}` เช่น

```html
<h2>รหัสยืนยันเข้าสู่ระบบ</h2>
<p style="font-size:28px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
<p>ถ้าคุณไม่ได้ขอ ให้ข้ามอีเมลนี้ไปได้เลย</p>
```

## 3) (ก่อนให้คนอื่นใช้) ตั้งตัวส่งอีเมลของตัวเอง
ตัวส่งเริ่มต้นของ Supabase จำกัดจำนวนอีเมลต่อชั่วโมงต่ำมาก
Authentication → Emails → SMTP Settings ใส่ SMTP ของ Resend / Brevo / SendGrid ฯลฯ
ถ้าอัปเว็บขึ้นออนไลน์ ใส่ที่อยู่เว็บที่ Authentication → URL Configuration → Site URL ด้วย

---

## ตัวเลือก B: ซิงก์ข้อมูลข้ามเครื่อง (ต้องใช้ SQL 1 ก้อน)
โหมดปกติ ข้อมูลรายรับรายจ่ายเก็บในเครื่องนั้นๆ ล็อกอินเครื่องอื่นจะไม่เห็นข้อมูลชุดเดิม
ถ้าอยากให้ข้อมูลตามบัญชีไปทุกเครื่อง: ตั้ง `sync: true` ใน `auth-config.js` แล้วรันสิ่งนี้ที่ SQL Editor ครั้งเดียว

```sql
create table if not exists public.user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  rev bigint not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.user_data enable row level security;
create policy "select own" on public.user_data for select using (auth.uid() = user_id);
create policy "insert own" on public.user_data for insert with check (auth.uid() = user_id);
create policy "update own" on public.user_data for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "delete own" on public.user_data for delete using (auth.uid() = user_id);
```
ถ้าสองฝั่งมีข้อมูลคนละชุด ระบบถามให้เลือกและสำรองข้อมูลเครื่องไว้ให้ก่อน
และการออกจากระบบจะล้างข้อมูลในเครื่องนั้น (ข้อมูลยังอยู่ในบัญชี)

## ข้อควรรู้เมื่อปิดซิงก์
- ข้อมูลอยู่ในเบราว์เซอร์ของแต่ละเครื่อง ใช้ปุ่มสำรองข้อมูลของแอปเป็นระยะ
- ถ้าหลายอีเมลใช้เครื่องเดียวกัน จะเห็นข้อมูลชุดเดียวกัน (ล็อกอินเป็นแค่ประตูเข้า ไม่ได้แยกข้อมูล)
