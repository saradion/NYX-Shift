# NYX Shift

<a id="english"></a>

# NYX Shift (English)

**Smart shift scheduling that builds the best valid work schedule for you.** Tell it how many people each department needs per shift, and it generates a schedule that respects leave, skills, rest hours, overtime limits and fairness between employees, using Google OR-Tools.

Designed for hospitals (nurse scheduling) but built generically (departments, employees, shift types), so it also fits factories, call centers and any shift-based team.

## The problem

A hospital may have 200 nurses and 12 departments. Each department needs a set number of people per shift, and every person has limits: one works only in intensive care, one is on leave, one is close to the overtime cap, one has worked too many nights, and the ER needs experienced staff at night. Building that by hand is slow and error-prone. NYX Shift searches for the **best** valid schedule, not just any valid one.

## Features

**Automatic scheduling**

- Generates a schedule from demand rules (employees per department per shift).
- Never breaks hard rules: approved leave, allowed departments, no overlapping shifts, minimum rest after every shift, monthly hour cap, night-shift cap.
- Optimizes soft goals: less overtime, staying in the home department, and **fair distribution** of night, weekend/holiday shifts and total hours.
- Supports minimum experienced staff and required skills per shift.
- When staff is short, it still produces a schedule, lists every unfilled requirement and explains why in one sentence.
- Manual (locked) shifts are kept when the schedule is regenerated.

**Scenarios**

- Duplicate a schedule, regenerate with different options, and compare the results.

**For employees**

- Personal account: see your own shifts, request leave, raise objections, ask for changes or swaps with colleagues.
- Swaps are re-checked against all rules before the scheduler approves them.
- In-app notifications for published schedules, changed shifts and request decisions.

**For schedulers (admins)**

- Manage departments, skills, shift types (any number, with custom rest time), holidays, employees and global work rules with per-employee overrides.
- Approve or reject leave and requests; publish and archive schedules.
- Audit log of who did what and when.

**Persian-first**

- RTL design, Jalali (Shamsi) calendar everywhere (the database stores standard dates).

**Security**

- Admin-created accounts only (no public signup), temporary passwords with forced change at first login.
- JWT authentication, account lockout after repeated failed logins, offline digit captcha (no third-party service).
- HTTPS through Caddy when run with Docker.

## How it works

1. An admin defines departments, shift types and demand rules.
2. Pressing **Generate** builds a constraint model with OR-Tools CP-SAT: hard rules must hold, and a weighted penalty (missing staff, overtime, unfairness) is minimized.
3. The result is saved as a draft you can inspect, edit, compare with other scenarios, and then publish. Employees are notified.

## Tech stack

| Layer        | Technology                                                                |
| ------------ | ------------------------------------------------------------------------- |
| Backend      | Python 3.12, Django 5.2, Django REST Framework                            |
| Optimization | Google OR-Tools (CP-SAT)                                                  |
| Auth         | SimpleJWT, django-axes, django-simple-captcha                             |
| API docs     | drf-spectacular (Swagger UI)                                              |
| Database     | PostgreSQL (SQLite for local development)                                 |
| Frontend     | HTML, CSS and vanilla JavaScript (ES modules), no framework or build step |
| Deployment   | Docker Compose, Gunicorn, WhiteNoise, Caddy (automatic HTTPS)             |

## Architecture

```
Browser (HTML + CSS + JS)  ──JSON + JWT──►  Django REST API  ──►  SQLite3
                                                  │
                                                  └──►  OR-Tools solver
```

The backend only returns JSON. The frontend is a set of static files served by Django, so both share one address and no CORS setup is needed.

## Project structure

```
├── apps/
│   ├── core/              Jalali dates, permissions, shared helpers
│   ├── accounts/          users, JWT login, captcha
│   ├── department/        departments, skills, shift types, holidays, work rules
│   ├── staff/             employees, leave requests
│   ├── scheduling/        schedules, demand rules, assignments, shortages
│   ├── shift_requests/    objections, change requests, swaps
│   ├── solver/            OR-Tools engine
│   ├── notifications/     in-app notifications
│   └── audit/             audit log
├── frontend/              the web interface (index.html, css/, js/)
├── ozzy/                  Django settings and URLs
├── Dockerfile, docker-compose.yml, Caddyfile
└── .env.example
```

## Getting started

### Local (SQLite, easiest)

```bat
git clone git clone https://github.com/saradion/NYX-Shift
cd NYX-Shift
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

Edit `.env` (set a real `SECRET_KEY`, keep `USE_SQLITE=True`), then:

```bat
python manage.py makemigrations accounts department staff audit notif schedule shiftreq
python manage.py migrate
python manage.py seed_demo
python manage.py createsuperuser
python manage.py runserver
```

- App: `http://127.0.0.1:8000/static/index.html`
- API documentation (Swagger): `http://127.0.0.1:8000/api/docs/`
- Admin panel: `http://127.0.0.1:8000/admin/`

`seed_demo` creates demo employees, demand rules and an empty draft schedule. Use them for testing only.

### Docker (PostgreSQL + HTTPS)

```bat
copy .env.example .env
docker compose up --build -d
docker compose exec web python manage.py createsuperuser
docker compose exec web python manage.py seed_demo
```

Open `https://localhost/static/index.html`.

## Using it

1. Log in as the admin.
2. Create departments, shift types and demand rules, then add employees.
3. Create a schedule for a period and press **Generate**.
4. Review shifts and shortages, then **Publish**.
5. Employees log in to see their shifts and send requests.

## Roadmap

- [ ] Employee preferences (days off, extra availability) fed into the solver, balanced fairly
- [ ] Open-shift board with automatic assignment shortly before a shift starts
- [ ] Carry-over: rest rules across month boundaries
- [ ] Background solving (Celery + Redis)
- [ ] Replacement suggestions for absent staff and conflict reports
- [ ] Visual schedule calendar, Excel and PDF export
- [ ] Automated tests

## Contributing

Issues and pull requests are welcome. Please open an issue first to discuss larger changes.

---

<a id="فارسی"></a>

<div dir="rtl" align="right">

# NYX Shift (فارسی)

**برنامه‌ریزی هوشمند شیفت که بهترین برنامه‌ی معتبر را برای شما می‌سازد.** فقط بگویید هر بخش در هر شیفت به چند نفر نیاز دارد؛ سیستم با OR-Tools گوگل برنامه‌ای می‌سازد که مرخصی‌ها، مهارت‌ها، ساعت استراحت، سقف اضافه‌کاری و عدالت بین کارکنان را رعایت کند.

این برنامه برای بیمارستان (برنامه‌ریزی پرستاران) طراحی شده، اما ساختار آن عمومی است (بخش، کارمند، نوع شیفت) و برای کارخانه ها، مرکز تماس و هر تیم شیفتی دیگری هم مناسب است.

## چه مشکلی را حل می‌کند؟

یک بیمارستان ممکن است ۲۰۰ پرستار و ۱۲ بخش داشته باشد. هر بخش در هر شیفت تعداد مشخصی نیرو لازم دارد و هر نفر محدودیت‌هایی دارد: یکی فقط در مراقبت‌های ویژه کار می‌کند، یکی مرخصی دارد، یکی به سقف اضافه‌کاری نزدیک است، یکی شیفت شب زیاد داشته و اورژانس در شب به نیروی باتجربه نیاز دارد. ساختن دستی چنین برنامه‌ای کند و پرخطاست. NYX Shift این کار را ساده تر میکند.

## امکانات

**تولید خودکار برنامه**

- ساخت برنامه از روی قوانین نیازمندی (تعداد نیرو در هر بخش و هر شیفت).
- قوانین سخت که هرگز نقض نمی‌شوند: مرخصی تأییدشده، بخش‌های مجاز، نبودن شیفت هم‌پوشان، حداقل استراحت بعد از هر شیفت، سقف ساعت ماهانه و سقف شیفت شب.
- بهینه‌سازی اهداف نرم: اضافه‌کاری کمتر، ماندن در بخش اصلی و **توزیع عادلانه** شیفت شب، شیفت تعطیل و مجموع ساعت.
- پشتیبانی از حداقل نیروی باتجربه و مهارت لازم در هر شیفت.
- اگر نیرو کم باشد، باز هم برنامه می‌دهد، هر نیازمندی پرنشده را فهرست می‌کند و دلیلش را در یک جمله توضیح می‌دهد.
- شیفت‌های دستی (قفل‌شده) هنگام تولید دوباره‌ی برنامه حفظ می‌شوند.

**برای کارکنان**

- حساب شخصی: دیدن شیفت‌های خود، درخواست مرخصی، اعتراض، درخواست تغییر یا جابه‌جایی با همکار.
- جابه‌جایی‌ها پیش از تأیید مسئول برنامه، دوباره با همه‌ی قوانین سنجیده می‌شوند.
- اعلان درون‌برنامه‌ای برای انتشار برنامه، تغییر شیفت و تصمیم درباره‌ی درخواست‌ها.

**برای مسئول برنامه‌ریزی (مدیر/ادمین)**

- مدیریت بخش‌ها، مهارت‌ها، انواع شیفت (هر تعداد و با زمان استراحت دلخواه)، تعطیلات، کارکنان و قوانین کاری سراسری با امکان استثنا برای هر نفر.
- تأیید یا رد مرخصی و درخواست‌ها؛ انتشار و بایگانی برنامه‌ها.
- گزارش حسابرسی از اینکه چه کسی چه کاری و کی انجام داده است.

**فارسی و راست‌به‌چپ**

- رابط کاملاً فارسی و راست‌به‌چپ با تقویم شمسی در همه‌جا (دیتابیس تاریخ استاندارد را ذخیره می‌کند).

**امنیت**

- حساب‌ها فقط توسط مدیر ساخته می‌شوند (بدون ثبت‌نام عمومی)، رمز موقت با تغییر اجباری در اولین ورود.
- احراز هویت JWT، قفل‌شدن حساب پس از چند ورود ناموفق و کپچای آفلاین (بدون سرویس خارجی).
- HTTPS با Caddy هنگام اجرا در داکر.

## چطور کار می‌کند؟

۱. مدیر بخش‌ها، انواع شیفت و قوانین نیازمندی را تعریف می‌کند.
۲. با زدن **تولید خودکار**، یک مدل محدودیت با OR-Tools CP-SAT ساخته می‌شود: قوانین سخت باید برقرار باشند و جریمه‌ی وزنی (کمبود نیرو، اضافه‌کاری، بی‌عدالتی) کمینه می‌شود.
۳. نتیجه به‌صورت پیش‌نویس ذخیره می‌شود؛ می‌توانید آن را بررسی، ویرایش و با سناریوهای دیگر مقایسه کنید و سپس منتشر کنید. کارکنان خبردار می‌شوند.

## فناوری‌ها

| لایه        | فناوری                                                                |
| ----------- | --------------------------------------------------------------------- |
| بک‌اند      | Python 3.12، Django 5.2، Django REST Framework                        |
| بهینه‌سازی  | Google OR-Tools (CP-SAT)                                              |
| احراز هویت  | SimpleJWT، django-axes، django-simple-captcha                         |
| مستندات API | drf-spectacular (Swagger UI)                                          |
| پایگاه داده | PostgreSQL (و SQLite برای توسعه‌ی محلی)                               |
| فرانت‌اند   | HTML، CSS و JavaScript خالص (ماژول‌های ES) بدون فریم‌ورک و ابزار بیلد |
| استقرار     | Docker Compose، Gunicorn، WhiteNoise، Caddy (HTTPS خودکار)            |

## معماری

</div>

```
Browser (HTML + CSS + JS)  ──JSON + JWT──►  Django REST API  ──►  SQLite3
                                                  │
                                                  └──►  OR-Tools solver
```

<div dir="rtl" align="right">

بک‌اند فقط JSON برمی‌گرداند. فرانت‌اند مجموعه‌ای از فایل‌های ثابت است که خود جنگو سرو می‌کند؛ پس هر دو یک آدرس دارند و نیازی به تنظیم CORS نیست.

## ساختار پروژه

</div>

```
├── apps/
│   ├── core/              تاریخ شمسی، دسترسی‌ها، ابزارهای مشترک
│   ├── accounts/          کاربران، ورود JWT، کپچا
│   ├── department/        بخش‌ها، مهارت‌ها، انواع شیفت، تعطیلات، قوانین کاری
│   ├── staff/             کارکنان، درخواست مرخصی
│   ├── scheduling/        برنامه‌ها، نیازمندی‌ها، شیفت‌ها، کمبودها
│   ├── shift_requests/    اعتراض، تغییر، جابه‌جایی
│   ├── solver/            موتور OR-Tools
│   ├── notifications/     اعلان‌ها
│   └── audit/             گزارش حسابرسی
├── frontend/              رابط وب (index.html، css/، js/)
├── ozzy/                  تنظیمات و آدرس‌های جنگو
├── Dockerfile, docker-compose.yml, Caddyfile
└── .env.example
```

<div dir="rtl" align="right">

## شروع سریع

### محلی (SQLite، ساده‌ترین حالت)

</div>

```bat
git clone git clone https://github.com/saradion/NYX-Shift
cd NYX-Shift
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

<div dir="rtl" align="right">

فایل `.env` را ویرایش کنید (یک `SECRET_KEY` واقعی بگذارید و `USE_SQLITE=True` را نگه دارید)، سپس:

</div>

```bat
python manage.py makemigrations accounts department staff audit notif schedule shiftreq
python manage.py migrate
python manage.py seed_demo
python manage.py createsuperuser
python manage.py runserver
```

<div dir="rtl" align="right">

- برنامه: `http://127.0.0.1:8000/static/index.html`
- مستندات API (Swagger): `http://127.0.0.1:8000/api/docs/`
- پنل مدیریت: `http://127.0.0.1:8000/admin/`

دستور `seed_demo` کارکنان نمونه، قوانین نیازمندی و یک برنامه‌ی پیش‌نویس خالی می‌سازد. فقط برای آزمایش استفاده کنید.

### داکر (PostgreSQL و HTTPS)

</div>

```bat
copy .env.example .env
docker compose up --build -d
docker compose exec web python manage.py createsuperuser
docker compose exec web python manage.py seed_demo
```

<div dir="rtl" align="right">

سپس `https://localhost/static/index.html` را باز کنید.

## نحوه‌ی استفاده

۱. با حساب مدیر وارد شوید.
۲. بخش‌ها، انواع شیفت و قوانین نیازمندی را بسازید و کارکنان را اضافه کنید.
۳. برای یک بازه برنامه بسازید و **تولید خودکار** را بزنید.
۴. شیفت‌ها و کمبودها را بررسی و سپس **انتشار** دهید.
۵. کارکنان وارد می‌شوند، شیفت‌هایشان را می‌بینند و درخواست می‌فرستند.

## نقشه‌ی راه

- [ ] ترجیحات کارکنان (روز مرخصی، آمادگی برای کار اضافه) به‌عنوان ورودی حل‌کننده، با توزیع عادلانه
- [ ] تابلوی شیفت‌های باز با تخصیص خودکار کمی پیش از شروع شیفت
- [ ] انتقال از ماه قبل: رعایت قوانین استراحت در مرز دو ماه
- [ ] حل‌کردن در پس‌زمینه (Celery و Redis)
- [ ] پیشنهاد جایگزین برای غیبت و گزارش تعارض‌ها
- [ ] تقویم بصری برنامه، خروجی Excel و PDF
- [ ] تست‌های خودکار

</div>
