# سامانه مدیریت و ردیابی ناوگان

پنل تحت وب مدیریت ناوگان برای پایش لحظه‌ای خودروها، مدیریت کاربران و نقش‌ها، و نگه‌داری اطلاعات عملیاتی مانند خودرو، راننده، کارگر و شیفت.

این پروژه با `Angular 21` برای فرانت‌اند و یک `Mock API` مبتنی بر `Express + lowdb` برای بک‌اند توسعه داده شده و برای دمو، توسعه داخلی و ارائه اولیه بسیار مناسب است.

## نمای کلی

در این پروژه می‌توانید:

- موقعیت خودروها را روی نقشه مشاهده کنید
- وضعیت خودروها را بر اساس `درحال حرکت`، `متوقف` و `قطع` فیلتر کنید
- مسیر اخیر خودرو را با انیمیشن روی نقشه ببینید
- کاربران، نقش‌ها، خودروها، رانندگان، کارگران و شیفت‌ها را مدیریت کنید
- برای هر نقش، ماتریس دسترسی `view/create/edit/delete` تعریف کنید
- تاریخ و زمان را به‌صورت جلالی در رابط کاربری نمایش دهید
- از رابط کاربری `RTL` با طراحی مدرن و responsive استفاده کنید

## امکانات اصلی

- احراز هویت با `JWT`
- نگه‌داری نشست کاربر در `localStorage`
- کنترل دسترسی مبتنی بر نقش
- مدیریت کامل ماژول‌های:
  - کاربران
  - نقش‌ها
  - خودروها
  - رانندگان
  - کارگران
  - شیفت‌ها
- ردیابی ناوگان روی نقشه با `OpenLayers`
- نمایش آخرین موقعیت، سرعت، شیفت فعال و مسیر اخیر هر خودرو
- رابط کاربری با `Tailwind CSS v4`
- استفاده از آیکن‌های `Iconsax`
- بک‌اند سبک و قابل‌ویرایش با `lowdb` و فایل `server/db.json`

## تکنولوژی‌ها

- `Angular 21`
- `TypeScript`
- `Tailwind CSS 4`
- `OpenLayers`
- `@ng-icons/core`
- `@ng-icons/iconsax`
- `Express`
- `lowdb`
- `json-server`
- `JWT`
- `bcryptjs`

## پیش‌نیازها

برای اجرای پروژه این موارد را داشته باشید:

- `Node.js 20+`
- `npm 10+`

## راه‌اندازی پروژه

### 1. نصب وابستگی‌ها

```bash
npm install
```

### 2. اجرای هم‌زمان فرانت‌اند و API

```bash
npm run dev
```

بعد از اجرا:

- فرانت‌اند: `http://localhost:4200`
- API: `http://localhost:3000`

فرانت‌اند از طریق فایل `proxy.conf.json` درخواست‌های `/api` را به سرور `3000` پراکسی می‌کند.

### 3. اجرای فقط فرانت‌اند

```bash
npm run start
```

### 4. اجرای فقط API

```bash
npm run api
```

## اطلاعات ورود آزمایشی

برای ورود به پنل می‌توانید از کاربر پیش‌فرض زیر استفاده کنید:

- `username`: `admin`
- `password`: `Admin1234`

این داده در فایل [server/db.json](/D:/projects/FleetManagement/server/db.json) seed شده است.

## اسکریپت‌های پروژه

- `npm run dev`: اجرای هم‌زمان فرانت‌اند و API
- `npm run start`: اجرای Angular dev server
- `npm run api`: اجرای Mock API
- `npm run build`: ساخت نسخه production
- `npm run watch`: build در حالت watch
- `npm run test`: اجرای تست‌ها

## ساختار پروژه

```text
FleetManagement/
├─ src/
│  ├─ app/
│  │  ├─ core/
│  │  │  ├─ api.service.ts
│  │  │  ├─ auth.service.ts
│  │  │  ├─ models.ts
│  │  │  └─ validators.ts
│  │  ├─ features/
│  │  │  ├─ auth/
│  │  │  ├─ management/
│  │  │  └─ tracking/
│  │  ├─ layout/
│  │  ├─ app.routes.ts
│  │  └─ jalali-date-pipe.ts
│  └─ styles.css
├─ server/
│  ├─ db.json
│  └─ index.mjs
├─ assets/
├─ public/
└─ package.json
```

## بخش‌های اصلی پروژه

### 1. احراز هویت

فایل [src/app/core/auth.service.ts](/D:/projects/FleetManagement/src/app/core/auth.service.ts) مسئول:

- ورود کاربر
- دریافت اطلاعات کاربر جاری
- ذخیره نشست
- مدیریت logout
- اعمال guardهای احراز هویت و سطح دسترسی

### 2. لایه مدیریت

صفحه [src/app/features/management/management-page.component.ts](/D:/projects/FleetManagement/src/app/features/management/management-page.component.ts) به‌صورت generic پیاده‌سازی شده و از طریق فایل [src/app/features/management/resource-config.ts](/D:/projects/FleetManagement/src/app/features/management/resource-config.ts) برای هر resource پیکربندی می‌شود.

یعنی فرم‌ها، ستون‌ها، جستجو و payload هر ماژول از یک نقطه مرکزی کنترل می‌شود.

### 3. صفحه ردیابی

صفحه [src/app/features/tracking/tracking-page.component.ts](/D:/projects/FleetManagement/src/app/features/tracking/tracking-page.component.ts) شامل:

- نقشه OpenLayers
- لیست خودروها با جستجو و فیلتر
- کارت اطلاعات خودرو
- تب‌های `خودروها` و `لایه‌ها`
- پنل responsive برای موبایل
- نمایش مسیر منحنی انیمیشنی خودرو

### 4. شِل و ناوبری

کامپوننت [src/app/layout/shell.component.ts](/D:/projects/FleetManagement/src/app/layout/shell.component.ts) مسئول:

- سایدبار سمت راست
- هدر اصلی
- نمایش تاریخ و ساعت جلالی
- کنترل باز و بسته شدن سایدبار
- اعمال padding برای صفحات غیرنقشه

### 5. Mock API

فایل [server/index.mjs](/D:/projects/FleetManagement/server/index.mjs) یک API سبک برای توسعه محلی فراهم می‌کند.

امکانات آن:

- `POST /api/auth/login`
- `GET /api/auth/me`
- CRUD برای:
  - `users`
  - `roles`
  - `vehicles`
  - `drivers`
  - `workers`
  - `shifts`
  - `positions`
- endpoint اختصاصی:
  - `GET /api/tracking/vehicles`

## داده‌های نمونه داخل پروژه

فایل [server/db.json](/D:/projects/FleetManagement/server/db.json) شامل داده‌های آماده زیر است:

- نقش‌ها
- سازمان‌ها
- کاربر مدیر
- خودروها
- رانندگان
- کارگران
- شیفت‌ها
- موقعیت‌های ثبت‌شده خودروها

این یعنی بعد از اجرای پروژه، بدون نیاز به seed جداگانه می‌توانید مستقیم وارد سیستم شوید و دمو را ببینید.

## استایل و طراحی

در فایل [src/styles.css](/D:/projects/FleetManagement/src/styles.css) رنگ‌های اصلی پروژه به‌صورت design token تعریف شده‌اند، از جمله:

- `--brand-50`
- `--brand-100`
- `--brand-500`
- `--brand-600`
- `--brand-700`
- `--ink-900`
- `--surface`
- `--line`
- `--success-500`
- `--warning-500`
- `--danger-500`
- `--shadow-soft`

این مقادیر به Tailwind نیز متصل شده‌اند تا بتوانید در کلاس‌ها مستقیماً از آن‌ها استفاده کنید.

## تاریخ جلالی

برای نمایش تاریخ و زمان جلالی از pipe اختصاصی پروژه استفاده شده است:

- [src/app/jalali-date-pipe.ts](/D:/projects/FleetManagement/src/app/jalali-date-pipe.ts)

این pipe برای نمایش:

- تاریخ کامل
- زمان
- تاریخ و زمان
- روز هفته + زمان

استفاده می‌شود.

## نکات توسعه

- جهت صفحه `RTL` است
- سایدبار برای زبان فارسی در سمت راست قرار دارد
- داده‌های API در فایل `server/db.json` ذخیره می‌شوند
- اگر بخواهید secret یا port را تغییر دهید، می‌توانید از این متغیرها استفاده کنید:
  - `PORT`
  - `JWT_SECRET`

نمونه:

```bash
PORT=4000 JWT_SECRET=my-secret npm run api
```

## Build و تست

### ساخت نسخه production

```bash
npm run build
```

خروجی داخل پوشه `dist/` تولید می‌شود.

### اجرای تست‌ها

```bash
npm run test
```

## پیشنهاد برای توسعه بعدی

- افزودن لایه‌های واقعی نقشه در تب `لایه‌ها`
- اتصال به API واقعی به‌جای Mock API
- افزودن dashboard آماری
- افزودن pagination و server-side filtering
- ثبت لاگ رویدادها و audit trail
- افزودن تست‌های واحد و integration بیشتر

## لایسنس

در حال حاضر لایسنس مشخصی برای این مخزن تعریف نشده است. در صورت نیاز می‌توانید `MIT` یا لایسنس سازمانی موردنظر خودتان را اضافه کنید.
