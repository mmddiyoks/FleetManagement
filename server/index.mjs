import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import cors from 'cors';
import express from 'express';
import jwt from 'jsonwebtoken';
import { createApp } from 'json-server/lib/app.js';
import { JSONFilePreset } from 'lowdb/node';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbFile = path.join(__dirname, 'db.json');
const port = Number(process.env.PORT ?? 3000);
const jwtSecret = process.env.JWT_SECRET ?? 'fleet-management-demo-secret';
const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
const mobilePattern = /^09\d{9}$/;
const usernamePattern = /^[A-Za-z0-9_.-]{3,30}$/;
const sections = ['tracking', 'users', 'roles', 'vehicles', 'drivers', 'workers', 'shifts'];
const actions = ['view', 'create', 'edit', 'delete'];
const vehicleStatuses = new Set(['moving', 'stopped', 'offline']);
const shiftStatuses = new Set(['scheduled', 'active', 'completed']);

const defaultData = {
  roles: [],
  organizations: [],
  users: [],
  vehicles: [],
  drivers: [],
  workers: [],
  shifts: [],
  positions: []
};

const db = await JSONFilePreset(dbFile, defaultData);
normalizeDb();

const rawDbApp = createApp(db);
const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.post('/api/auth/login', async (req, res) => {
  const username = asString(req.body?.username).toLowerCase();
  const password = asString(req.body?.password);
  if (!username || !password) {
    return res.status(400).json({ message: 'نام کاربری و گذرواژه الزامی است.' });
  }

  const user = getCollection('users').find(
    (item) => item.username.toLowerCase() === username && item.isActive !== false
  );

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: 'نام کاربری یا گذرواژه صحیح نیست.' });
  }

  return res.json({
    token: signToken(user.id),
    user: buildSessionUser(user)
  });
});

app.get('/api/auth/me', authenticate, (req, res) => {
  res.json({ user: buildSessionUser(req.currentUser) });
});

app.get('/api/organizations', authenticate, (_req, res) => {
  res.json(sortByName(getCollection('organizations')));
});

app.get('/api/tracking/vehicles', authenticate, requirePermission('tracking', 'view'), (_req, res) => {
  const organizationsMap = new Map(getCollection('organizations').map((item) => [item.id, item]));
  const driversMap = new Map(
    getCollection('drivers').map((driver) => [driver.id, `${driver.firstName} ${driver.lastName}`.trim()])
  );
  const shifts = getCollection('shifts');
  const positions = getCollection('positions');
  const groupedPositions = positions.reduce((acc, item) => {
    if (!acc[item.vehicleId]) {
      acc[item.vehicleId] = [];
    }
    acc[item.vehicleId].push(item);
    return acc;
  }, {});

  const result = sortByField(getCollection('vehicles'), 'vehicleCode').map((vehicle) => {
    const history = [...(groupedPositions[vehicle.id] ?? [])].sort(compareByDate('recordedAt'));
    const latestPosition = history.at(-1) ?? null;
    const activeShift = shifts.find((shift) => shift.vehicleId === vehicle.id && shift.status === 'active');
    const organization = organizationsMap.get(vehicle.organizationId);

    return {
      ...vehicle,
      organizationName: organization?.name ?? '-',
      latestPosition,
      recentPositions: history.slice(-6),
      activeShift: activeShift
        ? {
            ...activeShift,
            driverName: driversMap.get(activeShift.driverId) ?? '-'
          }
        : null
    };
  });

  res.json(result);
});

registerCrudRoutes({
  resource: 'users',
  section: 'users',
  displayName: 'کاربر',
  searchFields: [
    (item) => item.firstName,
    (item) => item.lastName,
    (item) => item.username,
    (item) => item.mobile
  ],
  serialize: sanitizeUser,
  parseCreate: (body) => validateUser(body),
  parseUpdate: (body, current) => validateUser(body, current),
  beforeDelete: (_current, req) => {
    if (_current.id === req.currentUser.id) {
      return fail(400, 'حذف کاربر واردشده مجاز نیست.');
    }
    return null;
  }
});

registerCrudRoutes({
  resource: 'roles',
  section: 'roles',
  displayName: 'نقش',
  searchFields: [(item) => item.name],
  sort: (a, b) => a.name.localeCompare(b.name, 'fa'),
  parseCreate: (body) => validateRole(body),
  parseUpdate: (body, current) => validateRole(body, current),
  beforeDelete: (current) => {
    const used = getCollection('users').some((user) => user.roleId === current.id);
    if (used) {
      return fail(409, 'این نقش به کاربران اختصاص داده شده و قابل حذف نیست.');
    }
    return null;
  }
});

registerCrudRoutes({
  resource: 'vehicles',
  section: 'vehicles',
  displayName: 'خودرو',
  searchFields: [
    (item) => item.vehicleCode,
    (item) => item.plateNumber,
    (item) => item.usageType,
    (item) => organizationName(item.organizationId)
  ],
  sort: (a, b) => a.vehicleCode.localeCompare(b.vehicleCode, 'en'),
  parseCreate: (body) => validateVehicle(body),
  parseUpdate: (body, current) => validateVehicle(body, current),
  beforeDelete: (current) => {
    const hasShift = getCollection('shifts').some((item) => item.vehicleId === current.id);
    const hasPosition = getCollection('positions').some((item) => item.vehicleId === current.id);
    if (hasShift || hasPosition) {
      return fail(409, 'برای این خودرو سابقه شیفت یا موقعیت ثبت شده است و قابل حذف نیست.');
    }
    return null;
  }
});

registerCrudRoutes({
  resource: 'drivers',
  section: 'drivers',
  displayName: 'راننده',
  searchFields: [
    (item) => item.firstName,
    (item) => item.lastName,
    (item) => item.mobile,
    (item) => item.licenseNumber
  ],
  parseCreate: (body) => validateDriver(body),
  parseUpdate: (body, current) => validateDriver(body, current),
  beforeDelete: (current) => {
    const hasShift = getCollection('shifts').some((item) => item.driverId === current.id);
    if (hasShift) {
      return fail(409, 'برای این راننده شیفت ثبت شده است و قابل حذف نیست.');
    }
    return null;
  }
});

registerCrudRoutes({
  resource: 'workers',
  section: 'workers',
  displayName: 'کارگر',
  searchFields: [(item) => item.firstName, (item) => item.lastName, (item) => item.mobile, (item) => item.jobTitle],
  parseCreate: (body) => validateWorker(body),
  parseUpdate: (body, current) => validateWorker(body, current)
});

registerCrudRoutes({
  resource: 'shifts',
  section: 'shifts',
  displayName: 'شیفت',
  searchFields: [
    (item) => driverName(item.driverId),
    (item) => vehicleCode(item.vehicleId),
    (item) => item.status,
    (item) => item.startAt,
    (item) => item.endAt
  ],
  sort: compareByDate('startAt'),
  parseCreate: (body) => validateShift(body),
  parseUpdate: (body, current) => validateShift(body, current)
});

registerCrudRoutes({
  resource: 'positions',
  section: 'tracking',
  displayName: 'موقعیت',
  searchFields: [(item) => vehicleCode(item.vehicleId), (item) => item.recordedAt],
  sort: compareByDate('recordedAt'),
  parseCreate: (body) => validatePosition(body),
  parseUpdate: (body, current) => validatePosition(body, current)
});

app.use('/api/_db', authenticate, requirePermission('roles', 'view'), rawDbApp.attach);

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ message: 'خطای پیش‌بینی‌نشده در سرور رخ داده است.' });
});

app.listen(port, () => {
  console.log(`Mock API listening on http://localhost:${port}`);
});

function registerCrudRoutes(options) {
  const {
    resource,
    section,
    displayName,
    searchFields = [],
    serialize = identity,
    parseCreate,
    parseUpdate,
    beforeDelete,
    sort
  } = options;

  app.get(`/api/${resource}`, authenticate, requirePermission(section, 'view'), (req, res) => {
    const items = applyQueryOptions(getCollection(resource), req.query, searchFields, sort);
    res.json(items.map((item) => serialize(item)));
  });

  app.get(`/api/${resource}/:id`, authenticate, requirePermission(section, 'view'), (req, res) => {
    const current = findById(resource, req.params.id);
    if (!current) {
      return res.status(404).json({ message: `${displayName} پیدا نشد.` });
    }
    return res.json(serialize(current));
  });

  app.post(`/api/${resource}`, authenticate, requirePermission(section, 'create'), async (req, res) => {
    const result = await parseCreate(req.body);
    if (!result.ok) {
      return sendFailure(res, result);
    }

    const entity = {
      id: createId(resource.slice(0, -1)),
      ...result.payload
    };

    getCollection(resource).push(entity);
    await db.write();
    return res.status(201).json(serialize(entity));
  });

  app.patch(`/api/${resource}/:id`, authenticate, requirePermission(section, 'edit'), async (req, res) => {
    const current = findById(resource, req.params.id);
    if (!current) {
      return res.status(404).json({ message: `${displayName} پیدا نشد.` });
    }

    const result = await parseUpdate(req.body, current);
    if (!result.ok) {
      return sendFailure(res, result);
    }

    Object.assign(current, result.payload);
    await db.write();
    return res.json(serialize(current));
  });

  app.delete(`/api/${resource}/:id`, authenticate, requirePermission(section, 'delete'), async (req, res) => {
    const collection = getCollection(resource);
    const current = collection.find((item) => item.id === req.params.id);
    if (!current) {
      return res.status(404).json({ message: `${displayName} پیدا نشد.` });
    }

    if (beforeDelete) {
      const error = beforeDelete(current, req);
      if (error) {
        return sendFailure(res, error);
      }
    }

    const index = collection.findIndex((item) => item.id === current.id);
    collection.splice(index, 1);
    await db.write();
    return res.status(204).end();
  });
}

function normalizeDb() {
  for (const key of Object.keys(defaultData)) {
    if (!Array.isArray(db.data[key])) {
      db.data[key] = [];
    }
  }

  for (const role of getCollection('roles')) {
    role.permissions = normalizePermissions(role.permissions);
  }
}

function buildSessionUser(user) {
  const role = findById('roles', user.roleId);
  return {
    ...sanitizeUser(user),
    role: role ? { ...role, permissions: normalizePermissions(role.permissions) } : null
  };
}

function sanitizeUser(user) {
  const { passwordHash, ...safeUser } = user;
  return safeUser;
}

function applyQueryOptions(collection, query, searchFields, customSort) {
  let items = [...collection];
  const q = asString(query.q).toLowerCase();

  for (const [key, value] of Object.entries(query)) {
    if (['q', '_sort', '_order'].includes(key) || value == null || value === '') {
      continue;
    }

    items = items.filter((item) => String(item[key] ?? '') === String(value));
  }

  if (q) {
    items = items.filter((item) =>
      searchFields.some((getter) => String(getter(item) ?? '').toLowerCase().includes(q))
    );
  }

  if (query._sort) {
    const field = asString(query._sort);
    const order = asString(query._order) === 'desc' ? -1 : 1;
    items.sort((a, b) => compareLoose(a[field], b[field]) * order);
    return items;
  }

  if (customSort) {
    items.sort(customSort);
  }

  return items;
}

function compareByDate(field) {
  return (a, b) => new Date(a[field]).getTime() - new Date(b[field]).getTime();
}

function sortByField(collection, field) {
  return [...collection].sort((a, b) => compareLoose(a[field], b[field]));
}

function sortByName(collection) {
  return sortByField(collection, 'name');
}

function compareLoose(a, b) {
  if (a == null && b == null) {
    return 0;
  }
  if (a == null) {
    return -1;
  }
  if (b == null) {
    return 1;
  }
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }
  return String(a).localeCompare(String(b), 'fa');
}

function getCollection(name) {
  if (!Array.isArray(db.data[name])) {
    db.data[name] = [];
  }
  return db.data[name];
}

function findById(collection, id) {
  return getCollection(collection).find((item) => item.id === id);
}

function organizationName(id) {
  return findById('organizations', id)?.name ?? '';
}

function driverName(id) {
  const driver = findById('drivers', id);
  return driver ? `${driver.firstName} ${driver.lastName}`.trim() : '';
}

function vehicleCode(id) {
  return findById('vehicles', id)?.vehicleCode ?? '';
}

function authenticate(req, res, next) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : '';

  if (!token) {
    return res.status(401).json({ message: 'نشست کاربری نامعتبر است.' });
  }

  try {
    const payload = jwt.verify(token, jwtSecret);
    const currentUser = findById('users', payload.sub);
    if (!currentUser || currentUser.isActive === false) {
      return res.status(401).json({ message: 'کاربر معتبر نیست.' });
    }
    req.currentUser = currentUser;
    return next();
  } catch {
    return res.status(401).json({ message: 'نشست کاربری منقضی شده است.' });
  }
}

function requirePermission(section, action) {
  return (req, res, next) => {
    const role = findById('roles', req.currentUser.roleId);
    const permissions = normalizePermissions(role?.permissions);
    if (!permissions[section]?.[action]) {
      return res.status(403).json({ message: 'شما به این بخش دسترسی ندارید.' });
    }
    return next();
  };
}

function signToken(userId) {
  return jwt.sign({ sub: userId }, jwtSecret, { expiresIn: '12h' });
}

function validateUser(body, current = null) {
  const firstName = asString(body.firstName);
  const lastName = asString(body.lastName);
  const username = asString(body.username).toLowerCase();
  const mobile = asString(body.mobile);
  const roleId = asString(body.roleId);
  const password = asString(body.password);
  const isActive = body.isActive !== false;

  if (!firstName) {
    return fail(400, 'نام کاربر الزامی است.');
  }
  if (!lastName) {
    return fail(400, 'نام خانوادگی کاربر الزامی است.');
  }
  if (!usernamePattern.test(username)) {
    return fail(400, 'نام کاربری باید بین 3 تا 30 کاراکتر و شامل حروف انگلیسی، عدد یا نقطه باشد.');
  }
  if (!mobilePattern.test(mobile)) {
    return fail(400, 'شماره موبایل باید با فرمت 11 رقمی ایران وارد شود.');
  }
  if (!roleId || !findById('roles', roleId)) {
    return fail(400, 'نقش انتخاب‌شده معتبر نیست.');
  }

  const users = getCollection('users');
  const duplicateUsername = users.some(
    (item) => item.username.toLowerCase() === username && item.id !== current?.id
  );
  if (duplicateUsername) {
    return fail(409, 'این نام کاربری قبلا ثبت شده است.');
  }

  const duplicateMobile = users.some((item) => item.mobile === mobile && item.id !== current?.id);
  if (duplicateMobile) {
    return fail(409, 'این شماره موبایل قبلا ثبت شده است.');
  }

  if (!current && !password) {
    return fail(400, 'گذرواژه برای کاربر جدید الزامی است.');
  }
  if (password && !passwordPattern.test(password)) {
    return fail(400, 'گذرواژه باید حداقل 8 کاراکتر و شامل حروف بزرگ، کوچک و عدد باشد.');
  }

  const payload = {
    firstName,
    lastName,
    username,
    mobile,
    roleId,
    isActive
  };

  if (password) {
    payload.passwordHash = bcrypt.hashSync(password, 10);
  }

  return ok(payload);
}

function validateRole(body, current = null) {
  const name = asString(body.name);
  if (!name) {
    return fail(400, 'نام نقش الزامی است.');
  }

  const duplicate = getCollection('roles').some(
    (item) => item.name.toLowerCase() === name.toLowerCase() && item.id !== current?.id
  );
  if (duplicate) {
    return fail(409, 'نقشی با این نام قبلا ثبت شده است.');
  }

  return ok({
    name,
    permissions: normalizePermissions(body.permissions)
  });
}

function validateVehicle(body, current = null) {
  const vehicleCode = asString(body.vehicleCode).toUpperCase();
  const plateNumber = asString(body.plateNumber);
  const organizationId = asString(body.organizationId);
  const usageType = asString(body.usageType);
  const status = asString(body.status);

  if (!vehicleCode) {
    return fail(400, 'کد خودرو الزامی است.');
  }
  if (!plateNumber) {
    return fail(400, 'پلاک خودرو الزامی است.');
  }
  if (!organizationId || !findById('organizations', organizationId)) {
    return fail(400, 'سازمان انتخاب‌شده معتبر نیست.');
  }
  if (!usageType) {
    return fail(400, 'کاربری خودرو الزامی است.');
  }
  if (!vehicleStatuses.has(status)) {
    return fail(400, 'وضعیت خودرو معتبر نیست.');
  }

  const duplicate = getCollection('vehicles').some(
    (item) => item.vehicleCode.toUpperCase() === vehicleCode && item.id !== current?.id
  );
  if (duplicate) {
    return fail(409, 'این کد خودرو قبلا ثبت شده است.');
  }

  return ok({
    vehicleCode,
    plateNumber,
    organizationId,
    usageType,
    status
  });
}

function validateDriver(body, current = null) {
  const firstName = asString(body.firstName);
  const lastName = asString(body.lastName);
  const mobile = asString(body.mobile);
  const licenseNumber = asString(body.licenseNumber);
  const isActive = body.isActive !== false;

  if (!firstName || !lastName) {
    return fail(400, 'نام و نام خانوادگی راننده الزامی است.');
  }
  if (!mobilePattern.test(mobile)) {
    return fail(400, 'شماره موبایل راننده معتبر نیست.');
  }
  if (!licenseNumber) {
    return fail(400, 'شماره گواهینامه الزامی است.');
  }

  const drivers = getCollection('drivers');
  if (drivers.some((item) => item.mobile === mobile && item.id !== current?.id)) {
    return fail(409, 'این شماره موبایل قبلا برای راننده دیگری ثبت شده است.');
  }
  if (
    drivers.some(
      (item) => item.licenseNumber.toLowerCase() === licenseNumber.toLowerCase() && item.id !== current?.id
    )
  ) {
    return fail(409, 'این شماره گواهینامه قبلا ثبت شده است.');
  }

  return ok({
    firstName,
    lastName,
    mobile,
    licenseNumber,
    isActive
  });
}

function validateWorker(body, current = null) {
  const firstName = asString(body.firstName);
  const lastName = asString(body.lastName);
  const mobile = asString(body.mobile);
  const jobTitle = asString(body.jobTitle);
  const isActive = body.isActive !== false;

  if (!firstName || !lastName) {
    return fail(400, 'نام و نام خانوادگی کارگر الزامی است.');
  }
  if (!mobilePattern.test(mobile)) {
    return fail(400, 'شماره موبایل کارگر معتبر نیست.');
  }
  if (!jobTitle) {
    return fail(400, 'عنوان شغلی الزامی است.');
  }

  const workers = getCollection('workers');
  if (workers.some((item) => item.mobile === mobile && item.id !== current?.id)) {
    return fail(409, 'این شماره موبایل قبلا برای کارگر دیگری ثبت شده است.');
  }

  return ok({
    firstName,
    lastName,
    mobile,
    jobTitle,
    isActive
  });
}

function validateShift(body) {
  const driverId = asString(body.driverId);
  const vehicleId = asString(body.vehicleId);
  const startAt = asString(body.startAt);
  const endAt = asString(body.endAt);
  const status = asString(body.status);

  if (!findById('drivers', driverId)) {
    return fail(400, 'راننده انتخاب‌شده معتبر نیست.');
  }
  if (!findById('vehicles', vehicleId)) {
    return fail(400, 'خودروی انتخاب‌شده معتبر نیست.');
  }
  if (!startAt || Number.isNaN(new Date(startAt).getTime())) {
    return fail(400, 'زمان شروع شیفت معتبر نیست.');
  }
  if (!endAt || Number.isNaN(new Date(endAt).getTime())) {
    return fail(400, 'زمان پایان شیفت معتبر نیست.');
  }
  if (new Date(startAt).getTime() >= new Date(endAt).getTime()) {
    return fail(400, 'زمان پایان باید بعد از زمان شروع باشد.');
  }
  if (!shiftStatuses.has(status)) {
    return fail(400, 'وضعیت شیفت معتبر نیست.');
  }

  return ok({
    driverId,
    vehicleId,
    startAt,
    endAt,
    status
  });
}

function validatePosition(body) {
  const vehicleId = asString(body.vehicleId);
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  const speed = Number(body.speed ?? 0);
  const heading = Number(body.heading ?? 0);
  const recordedAt = asString(body.recordedAt);

  if (!findById('vehicles', vehicleId)) {
    return fail(400, 'خودروی انتخاب‌شده معتبر نیست.');
  }
  if (Number.isNaN(latitude) || latitude < -90 || latitude > 90) {
    return fail(400, 'عرض جغرافیایی معتبر نیست.');
  }
  if (Number.isNaN(longitude) || longitude < -180 || longitude > 180) {
    return fail(400, 'طول جغرافیایی معتبر نیست.');
  }
  if (Number.isNaN(speed) || speed < 0) {
    return fail(400, 'سرعت معتبر نیست.');
  }
  if (Number.isNaN(heading) || heading < 0 || heading > 360) {
    return fail(400, 'جهت حرکت باید بین 0 تا 360 باشد.');
  }
  if (!recordedAt || Number.isNaN(new Date(recordedAt).getTime())) {
    return fail(400, 'زمان ثبت موقعیت معتبر نیست.');
  }

  return ok({
    vehicleId,
    latitude,
    longitude,
    speed,
    heading,
    recordedAt
  });
}

function normalizePermissions(input) {
  const permissions = Object.fromEntries(
    sections.map((section) => [
      section,
      Object.fromEntries(actions.map((action) => [action, Boolean(input?.[section]?.[action])]))
    ])
  );
  return permissions;
}

function createId(prefix) {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}

function asString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function ok(payload) {
  return { ok: true, payload };
}

function fail(status, message) {
  return { ok: false, status, message };
}

function sendFailure(res, result) {
  return res.status(result.status).json({ message: result.message });
}

function identity(value) {
  return value;
}
