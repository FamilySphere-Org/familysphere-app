# ملاحظات بيئة التطوير (Base44)

هذه ملاحظات تشغيل غير بديهية. التفاصيل الكاملة في `README.md`.

## التشغيل

```bash
docker compose -f docker-compose.base44.yml up -d
```

- `web`: Vite على المنفذ الداخلي 5173، منشور على 3000.
- `api`: Express على 4000، غير منشور علنًا؛ الواجهة تمرّره عبر `/api`.
- SQLite في الحجم `api_data` على `/data/rifd.db`.
- الاعتماديات تُثبَّت بـ `npm ci` عند إقلاع كل خدمة، من `package-lock.json` المحلي لكل تطبيق (لا workspaces).

## نقاط مهمة

- قاعدة البيانات تستخدم `node:sqlite` المدمجة (Node 22). لا تثبّت `better-sqlite3` ولا أي وحدة أصلية.
- Node يطبع تحذيرًا تجريبيًا لـ SQLite عند الإقلاع؛ هذا متوقع وليس خطأ.
- `JWT_SECRET` إلزامي. في البيئة يُحقن من `/run/base44/app.env` (سر تطوير مولّد). لا تضعه في `.env.base44-defaults`.
- `.env.base44-defaults` يحتوي قيم تطوير غير سرية فقط، ويُقرأ قبل `/run/base44/app.env` حتى تفوز أسرار المنصة.
- الواجهة تستخدم وكيل Vite مع `xfwd: true` لتمرير IP العميل إلى Express (تحديد المعدّل).
- التحقق من الطلبات المتغيّرة يتطلب ترويسة `x-rifd-client: web`؛ أي عميل جديد يجب أن يرسلها.
- نص المحادثات لا يُخزَّن على الخادم في سجل التدقيق، لكنه **يُزامَن** إلى `sync_records` عند تسجيل الدخول. لا تعِد صياغة النصوص بما يوحي بغير ذلك.
- مزوّد `demo` مسجَّل افتراضيًا (`DEMO_PROVIDER=true`). المزوّد السحابي لا يظهر «مُختبرًا» إلا بعد `POST /api/providers/:id/test` ناجح من حساب مدير.
- الزائر لا يستطيع استخدام مزوّد سحابي (401 `PROVIDER_REQUIRES_AUTH`).
- الدفع معطّل ما لم يوجد `STRIPE_SECRET_KEY` وسعر Stripe مضبوط في محرّر الخطط. لا تخترع أسعارًا.
- أول مستخدم مسجَّل يصبح مديرًا إن لم يُضبط `ADMIN_EMAIL`. عند النشر العام اضبط `ADMIN_EMAIL` أولًا.
- PWA: Service Worker يُبنى فقط مع `npm run build` (وليس في خادم التطوير). الملفات: `dist/sw.js` و`dist/manifest.webmanifest`.

## الاختبارات

```bash
docker compose -f docker-compose.base44.yml exec -T api npm test
docker compose -f docker-compose.base44.yml exec -T web npm test
```

أو بحاوية منفصلة عند توقف الخدمات:

```bash
docker run --rm -v "$PWD":/app -w /app/apps/api node:22 npx vitest run
docker run --rm -v "$PWD":/app -w /app/apps/web node:22 npx vitest run
```

## البناء

```bash
docker run --rm -v "$PWD":/app -w /app/apps/api node:22 npm run build
docker run --rm -v "$PWD":/app -w /app/apps/web node:22 npm run build
```

`apps/web/scripts/make-icons.mjs` يعيد توليد الأيقونات (يتطلب `sharp` المثبّت في devDependencies).
