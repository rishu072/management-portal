const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  next();
});
app.use(express.json({ limit: '10kb' }));
app.use('/api', (req, res, next) => {
  if (req.method !== 'GET') res.on('finish', persist);
  next();
});
app.use(express.static(path.join(__dirname, 'public')));

// ---------------------------------------------------------------------------
// In-memory placeholder data (replace with database queries in production)
// ---------------------------------------------------------------------------
let users = [
  { id: 1, name: 'Elena Rostova', email: 'elena@example.com', role: 'Admin', status: 'Active', joined: '2026-01-14' },
  { id: 2, name: 'Marcus Vance', email: 'marcus@example.com', role: 'Editor', status: 'Active', joined: '2026-02-03' },
  { id: 3, name: 'Priya Nair', email: 'priya@example.com', role: 'Author', status: 'Active', joined: '2026-02-19' },
  { id: 4, name: 'Liam O\'Connor', email: 'liam@example.com', role: 'Viewer', status: 'Inactive', joined: '2026-03-08' },
  { id: 5, name: 'Sofia Chen', email: 'sofia@example.com', role: 'Editor', status: 'Active', joined: '2026-03-22' },
  { id: 6, name: 'Noah Brooks', email: 'noah@example.com', role: 'Author', status: 'Pending', joined: '2026-04-11' },
  { id: 7, name: 'Amara Okafor', email: 'amara@example.com', role: 'Admin', status: 'Active', joined: '2026-05-02' },
  { id: 8, name: 'Lucas Meyer', email: 'lucas@example.com', role: 'Viewer', status: 'Active', joined: '2026-05-18' },
  { id: 9, name: 'Hannah Kim', email: 'hannah@example.com', role: 'Editor', status: 'Inactive', joined: '2026-06-09' },
  { id: 10, name: 'Daniel Silva', email: 'daniel@example.com', role: 'Author', status: 'Active', joined: '2026-07-15' },
  { id: 11, name: 'Chloe Martin', email: 'chloe@example.com', role: 'Viewer', status: 'Pending', joined: '2026-08-27' },
  { id: 12, name: 'Ethan Patel', email: 'ethan@example.com', role: 'Editor', status: 'Active', joined: '2026-09-12' }
];

let contentItems = [
  { id: 101, title: 'Getting Started with Our Platform', category: 'Guide', author: 'Elena Rostova', status: 'Published', updated: '2026-11-28' },
  { id: 102, title: 'Q4 Product Roadmap & Highlights', category: 'Announcement', author: 'Marcus Vance', status: 'Published', updated: '2026-12-01' },
  { id: 103, title: 'Security Best Practices for Teams', category: 'Documentation', author: 'Amara Okafor', status: 'Draft', updated: '2026-12-04' },
  { id: 104, title: 'Design System Color Tokens', category: 'Documentation', author: 'Sofia Chen', status: 'Published', updated: '2026-12-05' },
  { id: 105, title: 'Winter Community Showcase', category: 'Blog', author: 'Priya Nair', status: 'Review', updated: '2026-12-06' }
];

let recentActivity = [
  { id: 1, action: 'Updated site theme settings', user: 'Elena Rostova', time: '12 mins ago', type: 'settings' },
  { id: 2, action: 'Published "Design System Color Tokens"', user: 'Sofia Chen', time: '1 hour ago', type: 'content' },
  { id: 3, action: 'Invited Chloe Martin as Viewer', user: 'Amara Okafor', time: '3 hours ago', type: 'user' },
  { id: 4, action: 'Submitted "Winter Community Showcase" for review', user: 'Priya Nair', time: 'Yesterday', type: 'content' }
];

let siteSettings = {
  siteName: 'NovaPulse Dynamic',
  supportEmail: 'support@novapulse.example.com',
  maintenanceMode: false,
  allowRegistrations: true,
  defaultRole: 'Viewer'
};

let nextUserId = 13;
let nextContentId = 106;

const DB_FILE = path.join(__dirname, 'data.json');

try {
  const saved = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  users = saved.users ?? users;
  contentItems = saved.contentItems ?? contentItems;
  recentActivity = saved.recentActivity ?? recentActivity;
  siteSettings = saved.siteSettings ?? siteSettings;
  nextUserId = saved.nextUserId ?? nextUserId;
  nextContentId = saved.nextContentId ?? nextContentId;
} catch {}

function persist() {
  recentActivity.length = Math.min(recentActivity.length, 50);
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify({ users, contentItems, recentActivity, siteSettings, nextUserId, nextContentId }));
  } catch {}
}

function logEvent(action, user, type) {
  recentActivity.unshift({ id: Date.now(), action, user, at: new Date().toISOString(), type });
}

// Validation helper for user payloads
function validateUser(body, excludeId) {
  const errors = {};
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const role = body.role;
  const status = body.status;

  if (name.length < 2) {
    errors.name = 'Name must be at least 2 characters.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Please enter a valid email address.';
  } else if (users.some((u) => u.id !== excludeId && u.email.toLowerCase() === email.toLowerCase())) {
    errors.email = 'This email is already in use.';
  }
  if (!['Admin', 'Editor', 'Author', 'Viewer'].includes(role)) {
    errors.role = 'Invalid role selected.';
  }
  if (!['Active', 'Pending', 'Inactive'].includes(status)) {
    errors.status = 'Invalid status selected.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    clean: { name, email, role, status }
  };
}

// Validation helper for content payloads
function validateContent(body) {
  const errors = {};
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const author = typeof body.author === 'string' ? body.author.trim() : '';
  const status = body.status;

  if (title.length < 3) {
    errors.title = 'Title must be at least 3 characters.';
  }
  if (!category) {
    errors.category = 'Category is required.';
  }
  if (!author) {
    errors.author = 'Author is required.';
  }
  if (!['Published', 'Draft', 'Review'].includes(status)) {
    errors.status = 'Invalid status selected.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    clean: { title, category, author, status }
  };
}

// ---------------------------------------------------------------------------
// API Routes
// ---------------------------------------------------------------------------

// Overview metrics + chart series
app.get('/api/overview', (req, res) => {
  const activeUsers = users.filter((u) => u.status === 'Active').length;
  const publishedCount = contentItems.filter((c) => c.status === 'Published').length;

  res.json({
    stats: {
      totalUsers: users.length,
      activeSessions: activeUsers * 18 + 42, // simulated live sessions
      publishedContent: publishedCount,
      recentEvents: recentActivity.length,
      newUsersLast30Days: users.filter((u) => Date.now() - new Date(u.joined) < 30 * 864e5).length
    },
    maintenanceMode: siteSettings.maintenanceMode,
    weeklyTraffic: [
      { day: 'Mon', visits: 420, signups: 18 },
      { day: 'Tue', visits: 580, signups: 24 },
      { day: 'Wed', visits: 510, signups: 21 },
      { day: 'Thu', visits: 740, signups: 35 },
      { day: 'Fri', visits: 890, signups: 42 },
      { day: 'Sat', visits: 630, signups: 29 },
      { day: 'Sun', visits: 780, signups: 38 }
    ],
    recentActivity: recentActivity.slice(0, 6)
  });
});

// Users CRUD
app.get('/api/users', (req, res) => {
  res.json(users);
});

app.post('/api/users', (req, res) => {
  const check = validateUser(req.body);
  if (!check.valid) {
    return res.status(400).json({ errors: check.errors });
  }
  const newUser = {
    id: nextUserId++,
    ...check.clean,
    joined: new Date().toISOString().slice(0, 10)
  };
  users.unshift(newUser);
  recentActivity.unshift({
    id: Date.now(),
    action: `Added user ${newUser.name}`,
    user: 'Admin',
    at: new Date().toISOString(),
    type: 'user'
  });
  res.status(201).json(newUser);
});

app.put('/api/users/:id', (req, res) => {
  const id = Number(req.params.id);
  const idx = users.findIndex((u) => u.id === id);
  if (idx === -1) {
    return res.status(404).json({ message: 'User not found.' });
  }
  const check = validateUser(req.body, id);
  if (!check.valid) {
    return res.status(400).json({ errors: check.errors });
  }
  users[idx] = { ...users[idx], ...check.clean };
  recentActivity.unshift({
    id: Date.now(),
    action: `Updated user ${users[idx].name}`,
    user: 'Admin',
    at: new Date().toISOString(),
    type: 'user'
  });
  res.json(users[idx]);
});

app.delete('/api/users/:id', (req, res) => {
  const id = Number(req.params.id);
  const idx = users.findIndex((u) => u.id === id);
  if (idx === -1) {
    return res.status(404).json({ message: 'User not found.' });
  }
  const [removed] = users.splice(idx, 1);
  recentActivity.unshift({
    id: Date.now(),
    action: `Removed user ${removed.name}`,
    user: 'Admin',
    at: new Date().toISOString(),
    type: 'user'
  });
  res.json({ deleted: true });
});

// Content CRUD
app.get('/api/content', (req, res) => {
  res.json(contentItems);
});

app.post('/api/content', (req, res) => {
  const check = validateContent(req.body);
  if (!check.valid) {
    return res.status(400).json({ errors: check.errors });
  }
  const item = {
    id: nextContentId++,
    ...check.clean,
    updated: new Date().toISOString().slice(0, 10)
  };
  contentItems.unshift(item);
  recentActivity.unshift({
    id: Date.now(),
    action: `Created "${item.title}"`,
    user: item.author,
    at: new Date().toISOString(),
    type: 'content'
  });
  res.status(201).json(item);
});

app.put('/api/content/:id', (req, res) => {
  const id = Number(req.params.id);
  const idx = contentItems.findIndex((c) => c.id === id);
  if (idx === -1) {
    return res.status(404).json({ message: 'Content item not found.' });
  }
  const check = validateContent(req.body);
  if (!check.valid) {
    return res.status(400).json({ errors: check.errors });
  }
  contentItems[idx] = {
    ...contentItems[idx],
    ...check.clean,
    updated: new Date().toISOString().slice(0, 10)
  };
  logEvent(`Updated "${contentItems[idx].title}"`, contentItems[idx].author, 'content');
  res.json(contentItems[idx]);
});

app.delete('/api/content/:id', (req, res) => {
  const id = Number(req.params.id);
  const idx = contentItems.findIndex((c) => c.id === id);
  if (idx === -1) {
    return res.status(404).json({ message: 'Content item not found.' });
  }
  const [removed] = contentItems.splice(idx, 1);
  logEvent(`Deleted "${removed.title}"`, 'Admin', 'content');
  res.json({ deleted: true });
});

// Settings
app.get('/api/settings', (req, res) => {
  res.json(siteSettings);
});

app.put('/api/settings', (req, res) => {
  const siteName = typeof req.body.siteName === 'string' ? req.body.siteName.trim() : '';
  const supportEmail = typeof req.body.supportEmail === 'string' ? req.body.supportEmail.trim() : '';
  if (siteName.length < 2) {
    return res.status(400).json({ errors: { siteName: 'Site name must be at least 2 characters.' } });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) {
    return res.status(400).json({ errors: { supportEmail: 'Please enter a valid support email.' } });
  }
  siteSettings = {
    siteName,
    supportEmail,
    maintenanceMode: Boolean(req.body.maintenanceMode),
    allowRegistrations: Boolean(req.body.allowRegistrations),
    defaultRole: ['Viewer', 'Author'].includes(req.body.defaultRole) ? req.body.defaultRole : 'Viewer'
  };
  recentActivity.unshift({
    id: Date.now(),
    action: 'Updated site configuration',
    user: 'Admin',
    at: new Date().toISOString(),
    type: 'settings'
  });
  res.json(siteSettings);
});

// Fallback to index.html for unknown non-API routes
app.use('/api', (req, res) => res.status(404).json({ message: 'Not found.' }));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use((err, req, res, next) => {
  res.status(err.status || 500).json({ message: err.status === 400 ? 'Invalid JSON.' : 'Server error.' });
});

app.listen(PORT, () => {
  console.log(`Admin dashboard running at http://localhost:${PORT}`);
});
